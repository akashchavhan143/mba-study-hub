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

create table if not exists questions (id uuid primary key default gen_random_uuid(), unit_id uuid not null references units(id) on delete cascade, topic text not null, question text not null, question_type text default 'DESCRIPTIVE', answer text, difficulty text default 'MEDIUM', marks int, created_at timestamptz default now(), updated_at timestamptz default now());
alter table questions add column if not exists unit_id uuid references units(id) on delete cascade;
alter table questions add column if not exists topic text;

create table if not exists study_resources (id uuid primary key default gen_random_uuid(), unit_id uuid not null references units(id) on delete cascade, resource_type text not null check (resource_type in ('NOTE','FORMULA','EXAMPLE','NUMERICAL')), title text not null, content text not null, display_order int default 0, created_at timestamptz default now(), updated_at timestamptz default now());
create index if not exists idx_subjects_semester on subjects(semester_id);
create index if not exists idx_units_subject on units(subject_id);
create index if not exists idx_questions_unit on questions(unit_id);
create index if not exists idx_study_resources_unit on study_resources(unit_id, resource_type);
-- Public users can read the catalog. Any signed-in account can manage it from Admin.
do $$
declare table_name text;
begin
  foreach table_name in array array['semesters','subjects','units','notes','questions','study_resources'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('drop policy if exists public_read on public.%I', table_name);
    execute format('create policy public_read on public.%I for select to anon, authenticated using (true)', table_name);
    execute format('drop policy if exists authenticated_manage on public.%I', table_name);
    execute format('create policy authenticated_manage on public.%I for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null)', table_name);
  end loop;
end $$;
