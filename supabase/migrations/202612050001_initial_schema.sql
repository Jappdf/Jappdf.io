-- jappdf initial database schema, constraints, indexes, triggers, and RLS policies

create extension if not exists "pgcrypto";

-- 1. Enums
do $$
begin
  if not exists (select 1 from pg_type where typname = 'admin_role_type') then
    create type public.admin_role_type as enum ('OWNER', 'ADMIN');
  end if;
  if not exists (select 1 from pg_type where typname = 'material_category_type') then
    create type public.material_category_type as enum ('notes', 'answers');
  end if;
  if not exists (select 1 from pg_type where typname = 'material_status_type') then
    create type public.material_status_type as enum ('draft', 'published');
  end if;
  if not exists (select 1 from pg_type where typname = 'invitation_status_type') then
    create type public.invitation_status_type as enum ('pending', 'accepted', 'revoked', 'expired');
  end if;
end $$;

-- 2. Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 3. Tables

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.admin_role_type not null default 'ADMIN',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_admin_roles_updated_at
  before update on public.admin_roles
  for each row execute function public.set_updated_at();

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subjects_active_order
  on public.subjects (is_active, sort_order, name);

create trigger trg_subjects_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) > 0),
  subject_id uuid not null references public.subjects(id) on delete restrict,
  category public.material_category_type not null,
  file_path text,
  original_filename text,
  file_size bigint check (file_size is null or file_size > 0),
  mime_type text check (mime_type is null or mime_type = 'application/pdf'),
  status public.material_status_type not null default 'draft',
  published_at timestamptz,
  uploaded_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- Published materials MUST have a verified PDF and published_at timestamp
  constraint chk_published_requires_pdf check (
    status <> 'published'
    or (
      file_path is not null
      and char_length(trim(file_path)) > 0
      and file_size is not null
      and file_size > 0
      and mime_type = 'application/pdf'
      and published_at is not null
    )
  )
);

create index if not exists idx_materials_subject_status
  on public.materials (subject_id, status)
  where deleted_at is null;

create index if not exists idx_materials_published_at
  on public.materials (published_at desc)
  where status = 'published' and deleted_at is null;

create trigger trg_materials_updated_at
  before update on public.materials
  for each row execute function public.set_updated_at();

-- Prevent deleting a subject if non-deleted materials exist
create or replace function public.prevent_subject_delete_with_materials()
returns trigger
language plpgsql
as $$
begin
  if exists (
    select 1 from public.materials
    where subject_id = old.id and deleted_at is null
  ) then
    raise exception 'Cannot delete subject containing materials. Deactivate the subject instead.';
  end if;
  return old;
end;
$$;

create trigger trg_prevent_subject_delete_with_materials
  before delete on public.subjects
  for each row execute function public.prevent_subject_delete_with_materials();

create table if not exists public.admin_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role public.admin_role_type not null default 'ADMIN' check (role = 'ADMIN'),
  token_hash text not null unique,
  status public.invitation_status_type not null default 'pending',
  expires_at timestamptz not null,
  invited_by uuid not null references auth.users(id) on delete restrict,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_admin_invitations_email_pending
  on public.admin_invitations (lower(email))
  where status = 'pending';

create trigger trg_admin_invitations_updated_at
  before update on public.admin_invitations
  for each row execute function public.set_updated_at();

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(user_id) on delete set null,
  action text not null check (char_length(trim(action)) > 0),
  entity_type text not null check (char_length(trim(entity_type)) > 0),
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_logs_created_at
  on public.activity_logs (created_at desc);

-- Append-only enforcement on activity_logs (blocks UPDATE and DELETE)
create or replace function public.block_activity_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'activity_logs is append-only; updates and deletions are prohibited.';
end;
$$;

create trigger trg_activity_logs_no_update
  before update on public.activity_logs
  for each row execute function public.block_activity_log_mutation();

create trigger trg_activity_logs_no_delete
  before delete on public.activity_logs
  for each row execute function public.block_activity_log_mutation();

-- 4. Security Definer Helper Functions (never trust client-supplied roles)

create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_roles ar
    where ar.user_id = auth.uid()
      and ar.is_active = true
      and ar.role in ('OWNER', 'ADMIN')
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_roles ar
    where ar.user_id = auth.uid()
      and ar.is_active = true
      and ar.role = 'OWNER'
  );
$$;

-- 5. Enable Row Level Security on every table

alter table public.profiles enable row level security;
alter table public.admin_roles enable row level security;
alter table public.subjects enable row level security;
alter table public.materials enable row level security;
alter table public.admin_invitations enable row level security;
alter table public.activity_logs enable row level security;

-- profiles policies
create policy "Active admins can view profiles"
  on public.profiles for select
  to authenticated
  using (public.is_active_admin() or user_id = auth.uid());

create policy "Users can update own display name"
  on public.profiles for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- admin_roles policies (reads only; mutations via service-role Edge Functions)
create policy "Users can view own admin role or OWNER can view all"
  on public.admin_roles for select
  to authenticated
  using (user_id = auth.uid() or public.is_owner());

-- subjects policies
create policy "Public can read active subjects"
  on public.subjects for select
  to anon, authenticated
  using (is_active = true or public.is_active_admin());

create policy "Active admins can insert subjects"
  on public.subjects for insert
  to authenticated
  with check (public.is_active_admin());

create policy "Active admins can update subjects"
  on public.subjects for update
  to authenticated
  using (public.is_active_admin())
  with check (public.is_active_admin());

create policy "Active admins can delete empty subjects"
  on public.subjects for delete
  to authenticated
  using (public.is_active_admin());

-- materials policies
create policy "Public can read published non-deleted materials in active subjects"
  on public.materials for select
  to anon, authenticated
  using (
    (
      status = 'published'
      and deleted_at is null
      and exists (
        select 1 from public.subjects s
        where s.id = materials.subject_id
          and s.is_active = true
      )
    )
    or public.is_active_admin()
  );

create policy "Active admins can insert materials"
  on public.materials for insert
  to authenticated
  with check (public.is_active_admin());

create policy "Active admins can update materials"
  on public.materials for update
  to authenticated
  using (public.is_active_admin())
  with check (public.is_active_admin());

create policy "Active admins can delete materials"
  on public.materials for delete
  to authenticated
  using (public.is_active_admin());

-- admin_invitations policies (OWNER reads; mutations via Edge Functions)
create policy "OWNER can read invitations"
  on public.admin_invitations for select
  to authenticated
  using (public.is_owner());

-- activity_logs policies (append-only: SELECT & INSERT for active admins, NO UPDATE/DELETE)
create policy "Active admins can read activity logs"
  on public.activity_logs for select
  to authenticated
  using (public.is_active_admin());

create policy "Active admins can append own activity logs"
  on public.activity_logs for insert
  to authenticated
  with check (public.is_active_admin() and actor_id = auth.uid());

-- Explicit schema & table grants (works even when "Grant API access to new tables automatically" is disabled)
grant usage on schema public to anon, authenticated;

grant select on public.subjects to anon, authenticated;
grant insert, update, delete on public.subjects to authenticated;

grant select on public.materials to anon, authenticated;
grant insert, update, delete on public.materials to authenticated;

grant select, update on public.profiles to authenticated;
grant select on public.admin_roles to authenticated;
grant select on public.admin_invitations to authenticated;
grant select, insert on public.activity_logs to authenticated;

grant execute on function public.is_active_admin() to anon, authenticated;
grant execute on function public.is_owner() to anon, authenticated;

-- Explicitly revoke UPDATE and DELETE on activity_logs from anon and authenticated
revoke update, delete on public.activity_logs from anon, authenticated;
