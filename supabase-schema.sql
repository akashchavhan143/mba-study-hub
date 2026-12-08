create extension if not exists pgcrypto;

create table if not exists semesters (id uuid primary key default gen_random_uuid(), name text not null, code text, description text, display_order int default 0, is_active boolean default true, created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists subjects (id uuid primary key default gen_random_uuid(), semester_id uuid not null references semesters(id) on delete cascade, code text not null, name text not null, description text, note text, icon text, display_order int default 0, is_active boolean default true, created_at timestamptz default now(), updated_at timestamptz default now());
alter table subjects add column if not exists note text;
create table if not exists units (id uuid primary key default gen_random_uuid(), subject_id uuid not null references subjects(id) on delete cascade, unit_number int not null, title text not null, description text, topics text[] not null default '{}', display_order int default 0, created_at timestamptz default now(), updated_at timestamptz default now());
alter table units add column if not exists topics text[] not null default '{}';

-- Move existing topic rows onto their units before removing the old topic table.
do $$
begin
  if to_regclass('public.topics') is not null then
    execute 'update units u set topics = coalesce((select array_agg(t.title order by t.display_order, t.created_at) from topics t where t.unit_id = u.id), ''{}'') where cardinality(u.topics) = 0';
    if to_regclass('public.questions') is not null and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'questions' and column_name = 'topic_id') then
      execute 'alter table public.questions add column if not exists unit_id uuid references public.units(id) on delete cascade';
      execute 'alter table public.questions add column if not exists topic text';
      execute 'update public.questions q set unit_id = t.unit_id, topic = t.title from public.topics t where q.topic_id = t.id and (q.unit_id is null or q.topic is null)';
      execute 'alter table public.questions alter column topic_id drop not null';
    end if;
    if to_regclass('public.notes') is not null and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'notes' and column_name = 'topic_id') then
      execute 'alter table public.notes add column if not exists unit_id uuid references public.units(id) on delete cascade';
      execute 'alter table public.notes add column if not exists topic text';
      execute 'update public.notes n set unit_id = t.unit_id, topic = t.title from public.topics t where n.topic_id = t.id and (n.unit_id is null or n.topic is null)';
      execute 'alter table public.notes alter column topic_id drop not null';
    end if;
    execute 'drop table public.topics cascade';
  end if;
end $$;

create table if not exists notes (id uuid primary key default gen_random_uuid(), unit_id uuid references units(id) on delete cascade, topic text, content text not null, display_order int default 0, created_at timestamptz default now(), updated_at timestamptz default now());
alter table notes add column if not exists unit_id uuid references units(id) on delete cascade;
alter table notes add column if not exists topic text;

-- One administrator-authored Markdown short note per unit. Semester and subject
-- are resolved through units.subject_id and subjects.semester_id.
create table if not exists unit_short_notes (
  unit_id uuid primary key references public.units(id) on delete cascade,
  content text not null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists questions (id uuid primary key default gen_random_uuid(), unit_id uuid not null references units(id) on delete cascade, topic text not null, question text not null, question_type text default 'DESCRIPTIVE', answer text, difficulty text default 'MEDIUM', marks int, created_at timestamptz default now(), updated_at timestamptz default now());
alter table questions add column if not exists unit_id uuid references units(id) on delete cascade;
alter table questions add column if not exists topic text;

create table if not exists study_resources (id uuid primary key default gen_random_uuid(), unit_id uuid not null references units(id) on delete cascade, resource_type text not null check (resource_type in ('NOTE','FORMULA','EXAMPLE','NUMERICAL')), title text not null, content text not null, display_order int default 0, created_at timestamptz default now(), updated_at timestamptz default now());

-- Uploaded files are separate from text resources and legacy notes.
create table if not exists study_notes (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  unit_id uuid references public.units(id) on delete cascade,
  title text not null,
  description text,
  file_name text not null,
  storage_path text not null unique,
  mime_type text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 20971520),
  status text not null default 'APPROVED' check (status in ('PENDING','APPROVED','REJECTED')),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add hierarchy levels to existing file records and keep lower levels optional.
alter table public.study_notes add column if not exists semester_id uuid references public.semesters(id) on delete cascade;
alter table public.study_notes add column if not exists subject_id uuid references public.subjects(id) on delete cascade;
update public.study_notes sn
set subject_id = coalesce(sn.subject_id, u.subject_id),
    semester_id = coalesce(sn.semester_id, s.semester_id)
from public.units u
join public.subjects s on s.id = u.subject_id
where sn.unit_id = u.id and (sn.subject_id is null or sn.semester_id is null);
alter table public.study_notes alter column unit_id drop not null;
alter table public.study_notes alter column semester_id set not null;

create index if not exists idx_study_notes_unit_status on study_notes(unit_id, status);
create index if not exists idx_study_notes_semester_subject on study_notes(semester_id, subject_id);
create index if not exists idx_study_notes_created_at on study_notes(created_at desc);
create table if not exists user_roles (user_id uuid primary key references auth.users(id) on delete cascade, role text not null default 'user' check (role in ('user','admin')), created_at timestamptz not null default now());
insert into user_roles(user_id, role) select id, 'user' from auth.users on conflict (user_id) do nothing;

-- Safe client-readable profile projection for the admin user directory.
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  display_name text,
  phone_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.sync_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.user_profiles(user_id, email, display_name, phone_number, created_at, updated_at)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), ''),
    nullif(new.raw_user_meta_data->>'phone_number', ''),
    coalesce(new.created_at, now()),
    now()
  )
  on conflict (user_id) do update set
    email = excluded.email,
    display_name = excluded.display_name,
    phone_number = excluded.phone_number,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists sync_user_profile on auth.users;
create trigger sync_user_profile after insert or update on auth.users
for each row execute function public.sync_user_profile();

insert into public.user_profiles(user_id, email, display_name, phone_number, created_at, updated_at)
select id, coalesce(email, ''), nullif(coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name'), ''),
  nullif(raw_user_meta_data->>'phone_number', ''), coalesce(created_at, now()), now()
from auth.users
on conflict (user_id) do update set
  email = excluded.email,
  display_name = excluded.display_name,
  phone_number = excluded.phone_number,
  updated_at = now();

alter table study_resources add column if not exists status text not null default 'APPROVED' check (status in ('PENDING','APPROVED','REJECTED'));
alter table study_resources add column if not exists submitted_by uuid references auth.users(id) on delete set null;
alter table study_resources add column if not exists rejection_reason text;
alter table study_resources add column if not exists reviewed_by uuid references auth.users(id) on delete set null;
alter table study_resources add column if not exists reviewed_at timestamptz;
alter table questions add column if not exists status text not null default 'APPROVED' check (status in ('PENDING','APPROVED','REJECTED'));
alter table questions add column if not exists submitted_by uuid references auth.users(id) on delete set null;
alter table questions add column if not exists rejection_reason text;
alter table questions add column if not exists reviewed_by uuid references auth.users(id) on delete set null;
alter table questions add column if not exists reviewed_at timestamptz;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.assign_default_user_role()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.user_roles(user_id, role) values (new.id, 'user') on conflict (user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists assign_default_user_role on auth.users;
create trigger assign_default_user_role after insert on auth.users
for each row execute function public.assign_default_user_role();

create index if not exists idx_subjects_semester on subjects(semester_id);
create index if not exists idx_units_subject on units(subject_id);
create index if not exists idx_questions_unit on questions(unit_id);
create index if not exists idx_study_resources_unit on study_resources(unit_id, resource_type);
create index if not exists idx_resources_status on study_resources(status);
create index if not exists idx_questions_status on questions(status);
create index if not exists idx_resources_submitter on study_resources(submitted_by);
create index if not exists idx_questions_submitter on questions(submitted_by);

grant select on public.semesters, public.subjects, public.units, public.study_resources, public.questions to anon, authenticated;
grant insert, update, delete on public.semesters, public.subjects, public.units, public.study_resources, public.questions to authenticated;
grant select, insert, update, delete on public.study_notes to authenticated;
grant select, insert, update, delete on public.notes to authenticated;
grant select on public.unit_short_notes to anon, authenticated;
grant insert, update, delete on public.unit_short_notes to authenticated;

-- Bootstrap an administrator after signing up, from the SQL Editor:
-- update public.user_roles ur set role = 'admin'
-- from auth.users u where u.id = ur.user_id and u.email = 'admin@example.com';

alter table semesters enable row level security;
alter table subjects enable row level security;
alter table units enable row level security;
alter table notes enable row level security;
alter table unit_short_notes enable row level security;
alter table user_roles enable row level security;
alter table user_profiles enable row level security;
alter table study_resources enable row level security;
alter table study_notes enable row level security;
alter table questions enable row level security;

drop policy if exists public_read on semesters;
create policy public_read on semesters for select to anon, authenticated using (true);
drop policy if exists public_read on subjects;
create policy public_read on subjects for select to anon, authenticated using (true);
drop policy if exists public_read on units;
create policy public_read on units for select to anon, authenticated using (true);
drop policy if exists authenticated_manage on semesters;
drop policy if exists authenticated_manage on subjects;
drop policy if exists authenticated_manage on units;
drop policy if exists admin_manage on semesters;
drop policy if exists admin_manage on subjects;
drop policy if exists admin_manage on units;
create policy admin_manage on semesters for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_manage on subjects for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_manage on units for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- The legacy notes table is not used by the app; keep it admin-only.
drop policy if exists public_read on notes;
drop policy if exists authenticated_manage on notes;
drop policy if exists admin_manage on notes;
create policy admin_manage on notes for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists short_notes_public_read on unit_short_notes;
drop policy if exists short_notes_admin_manage on unit_short_notes;
create policy short_notes_public_read on unit_short_notes for select to anon, authenticated using (true);
create policy short_notes_admin_manage on unit_short_notes for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists public_read on user_roles;
drop policy if exists authenticated_manage on user_roles;
drop policy if exists user_roles_admin_manage on user_roles;
drop policy if exists user_roles_read_self on user_roles;
drop policy if exists user_roles_admin_manage on user_roles;
create policy user_roles_read_self on user_roles for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy user_roles_admin_manage on user_roles for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.user_roles to authenticated;

drop policy if exists user_profiles_read_self_or_admin on public.user_profiles;
create policy user_profiles_read_self_or_admin on public.user_profiles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
grant select on public.user_profiles to authenticated;

drop policy if exists public_read on study_resources;
drop policy if exists authenticated_manage on study_resources;
drop policy if exists content_read on study_resources;
drop policy if exists content_submit on study_resources;
drop policy if exists owner_update_pending on study_resources;
drop policy if exists owner_delete_pending on study_resources;
drop policy if exists content_admin_manage on study_resources;
drop policy if exists admin_manage on study_resources;
create policy content_read on study_resources for select to anon, authenticated
  using (status = 'APPROVED' or submitted_by = auth.uid() or public.is_admin());
create policy content_submit on study_resources for insert to authenticated
  with check (public.is_admin() or (submitted_by = auth.uid() and status = 'PENDING' and rejection_reason is null and reviewed_by is null and reviewed_at is null));
create policy owner_update_pending on study_resources for update to authenticated
  using (submitted_by = auth.uid() and status = 'PENDING')
  with check (submitted_by = auth.uid() and status = 'PENDING' and rejection_reason is null and reviewed_by is null and reviewed_at is null);
create policy owner_delete_pending on study_resources for delete to authenticated
  using (submitted_by = auth.uid() and status = 'PENDING');
create policy content_admin_manage on study_resources for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists public_read on questions;
drop policy if exists authenticated_manage on questions;
drop policy if exists content_read on questions;
drop policy if exists content_submit on questions;
drop policy if exists owner_update_pending on questions;
drop policy if exists owner_delete_pending on questions;
drop policy if exists content_admin_manage on questions;
drop policy if exists admin_manage on questions;
create policy content_read on questions for select to anon, authenticated
  using (status = 'APPROVED' or submitted_by = auth.uid() or public.is_admin());
create policy content_submit on questions for insert to authenticated
  with check (public.is_admin() or (submitted_by = auth.uid() and status = 'PENDING' and rejection_reason is null and reviewed_by is null and reviewed_at is null));
create policy owner_update_pending on questions for update to authenticated
  using (submitted_by = auth.uid() and status = 'PENDING')
  with check (submitted_by = auth.uid() and status = 'PENDING' and rejection_reason is null and reviewed_by is null and reviewed_at is null);
create policy owner_delete_pending on questions for delete to authenticated
  using (submitted_by = auth.uid() and status = 'PENDING');
create policy content_admin_manage on questions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists study_notes_read_approved on public.study_notes;
drop policy if exists study_notes_admin_manage on public.study_notes;
create policy study_notes_read_approved on public.study_notes for select to authenticated
  using (status = 'APPROVED' or public.is_admin());
create policy study_notes_admin_manage on public.study_notes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Private bucket: enforce file size and allowed MIME types at the storage layer too.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'study-materials',
  'study-materials',
  false,
  20971520,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists study_materials_read_approved on storage.objects;
drop policy if exists study_materials_admin_insert on storage.objects;
drop policy if exists study_materials_admin_update on storage.objects;
drop policy if exists study_materials_admin_delete on storage.objects;
create policy study_materials_read_approved on storage.objects for select to authenticated
  using (
    bucket_id = 'study-materials'
    and (
      public.is_admin()
      or exists (
        select 1 from public.study_notes sn
        where sn.storage_path = name and sn.status = 'APPROVED'
      )
    )
  );
create policy study_materials_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'study-materials' and public.is_admin());
create policy study_materials_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'study-materials' and public.is_admin())
  with check (bucket_id = 'study-materials' and public.is_admin());
create policy study_materials_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'study-materials' and public.is_admin());
