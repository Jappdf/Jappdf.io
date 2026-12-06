-- Private Supabase Storage bucket for academic PDFs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'materials',
  'materials',
  false,
  52428800,
  array['application/pdf']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = array['application/pdf'];

-- Storage RLS policies: NEVER expose private PDFs to anonymous bucket listing/reading.
-- Public students receive short-lived signed URLs from the get-pdf-url Edge Function.

drop policy if exists "Active admins can read private material objects" on storage.objects;
drop policy if exists "Active admins can upload private material objects" on storage.objects;
drop policy if exists "Active admins can update private material objects" on storage.objects;
drop policy if exists "Active admins can delete private material objects" on storage.objects;

create policy "Active admins can read private material objects"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'materials'
    and public.is_active_admin()
  );

create policy "Active admins can upload private material objects"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'materials'
    and public.is_active_admin()
  );

create policy "Active admins can update private material objects"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'materials'
    and public.is_active_admin()
  )
  with check (
    bucket_id = 'materials'
    and public.is_active_admin()
  );

create policy "Active admins can delete private material objects"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'materials'
    and public.is_active_admin()
  );
