-- ScribbleSense: tables, Row Level Security and private image storage.
-- Data minimisation (UK GDPR / ICO Children's Code): first name, age, hand,
-- task images, metrics and AI results only. No raw stroke data, no surnames.

create table public.children (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 50),
  age smallint not null check (age between 6 and 12),
  writing_hand text not null check (writing_hand in ('left', 'right')),
  consent_given_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  duration_seconds integer check (duration_seconds >= 0),
  overall_level text check (overall_level in ('Typical', 'Some areas to watch', 'Recommend specialist review')),
  aggregate_metrics jsonb,
  created_at timestamptz not null default now()
);

create table public.task_samples (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  assessment_id uuid not null references public.assessments (id) on delete cascade,
  task_id text not null,
  skipped boolean not null default false,
  image_path text,           -- path inside the private 'task-images' bucket
  metrics jsonb,
  created_at timestamptz not null default now()
);

create table public.ai_results (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  assessment_id uuid not null unique references public.assessments (id) on delete cascade,
  model text not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);

create index on public.children (owner_id);
create index on public.assessments (child_id);
create index on public.task_samples (assessment_id);

alter table public.children enable row level security;
alter table public.assessments enable row level security;
alter table public.task_samples enable row level security;
alter table public.ai_results enable row level security;

-- Each adult sees and changes only their own rows.
create policy "own children" on public.children
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "own assessments" on public.assessments
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.children c where c.id = child_id and c.owner_id = (select auth.uid()))
  );

create policy "own task samples" on public.task_samples
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.assessments a where a.id = assessment_id and a.owner_id = (select auth.uid()))
  );

create policy "own ai results" on public.ai_results
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.assessments a where a.id = assessment_id and a.owner_id = (select auth.uid()))
  );

-- Private bucket for task images. Path convention: <owner uid>/<assessment id>/<task id>.png
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('task-images', 'task-images', false, 5242880, array['image/png'])
on conflict (id) do nothing;

create policy "own images read" on storage.objects
  for select to authenticated
  using (bucket_id = 'task-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own images insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'task-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own images delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'task-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
