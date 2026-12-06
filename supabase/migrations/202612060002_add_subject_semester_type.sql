-- Tag subjects as ongoing semester or previous semester
alter table public.subjects
  add column if not exists semester_type text not null default 'ongoing';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_subjects_semester_type'
  ) then
    alter table public.subjects
      add constraint chk_subjects_semester_type check (semester_type in ('ongoing', 'previous'));
  end if;
end $$;

create index if not exists idx_subjects_semester_active
  on public.subjects (semester_type, is_active, sort_order, name);
