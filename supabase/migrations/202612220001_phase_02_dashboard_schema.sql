-- Clerk organization IDs are text (for example, org_123), so keep them as
-- text throughout the database rather than trying to coerce them to UUIDs.
create table public.organizations (
  id text primary key,
  name text,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  repository_url text not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique (organization_id, repository_url)
);

create table public.analyses (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued', 'running', 'completed', 'failed')),
  commit_sha text,
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.files (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  analysis_id uuid not null references public.analyses(id) on delete cascade,
  path text not null,
  folder text not null default '',
  line_count integer not null default 0 check (line_count >= 0),
  content_hash text,
  created_at timestamptz not null default now(),
  unique (analysis_id, path)
);

create table public.edges (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  analysis_id uuid not null references public.analyses(id) on delete cascade,
  source_file_id uuid not null references public.files(id) on delete cascade,
  target_file_id uuid not null references public.files(id) on delete cascade,
  kind text not null check (kind in ('import', 're-export', 'dynamic-import', 'require')),
  created_at timestamptz not null default now(),
  unique (analysis_id, source_file_id, target_file_id, kind)
);

create table public.routes (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  analysis_id uuid not null references public.analyses(id) on delete cascade,
  file_id uuid not null references public.files(id) on delete cascade,
  method text not null,
  path text not null,
  created_at timestamptz not null default now(),
  unique (analysis_id, method, path)
);

create table public.explanations (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  analysis_id uuid not null references public.analyses(id) on delete cascade,
  file_id uuid not null references public.files(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  unique (analysis_id, file_id)
);

create table public.file_roles (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  analysis_id uuid not null references public.analyses(id) on delete cascade,
  file_id uuid not null references public.files(id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now(),
  unique (analysis_id, file_id)
);

create table public.insights (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  analysis_id uuid not null references public.analyses(id) on delete cascade,
  kind text not null,
  title text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Restrict all data access to the active Clerk organization claim. Clerk's
-- Supabase JWT template exposes this as org_id.
alter table public.organizations enable row level security;
alter table public.projects enable row level security;
alter table public.analyses enable row level security;
alter table public.files enable row level security;
alter table public.edges enable row level security;
alter table public.routes enable row level security;
alter table public.explanations enable row level security;
alter table public.file_roles enable row level security;
alter table public.insights enable row level security;

create policy "Active organization can access its row" on public.organizations
  for all to authenticated using (id = (select auth.jwt() ->> 'org_id'))
  with check (id = (select auth.jwt() ->> 'org_id'));
create policy "Active organization owns projects" on public.projects
  for all to authenticated using (organization_id = (select auth.jwt() ->> 'org_id'))
  with check (organization_id = (select auth.jwt() ->> 'org_id'));
create policy "Active organization owns analyses" on public.analyses
  for all to authenticated using (organization_id = (select auth.jwt() ->> 'org_id'))
  with check (organization_id = (select auth.jwt() ->> 'org_id'));
create policy "Active organization owns files" on public.files
  for all to authenticated using (organization_id = (select auth.jwt() ->> 'org_id'))
  with check (organization_id = (select auth.jwt() ->> 'org_id'));
create policy "Active organization owns edges" on public.edges
  for all to authenticated using (organization_id = (select auth.jwt() ->> 'org_id'))
  with check (organization_id = (select auth.jwt() ->> 'org_id'));
create policy "Active organization owns routes" on public.routes
  for all to authenticated using (organization_id = (select auth.jwt() ->> 'org_id'))
  with check (organization_id = (select auth.jwt() ->> 'org_id'));
create policy "Active organization owns explanations" on public.explanations
  for all to authenticated using (organization_id = (select auth.jwt() ->> 'org_id'))
  with check (organization_id = (select auth.jwt() ->> 'org_id'));
create policy "Active organization owns file roles" on public.file_roles
  for all to authenticated using (organization_id = (select auth.jwt() ->> 'org_id'))
  with check (organization_id = (select auth.jwt() ->> 'org_id'));
create policy "Active organization owns insights" on public.insights
  for all to authenticated using (organization_id = (select auth.jwt() ->> 'org_id'))
  with check (organization_id = (select auth.jwt() ->> 'org_id'));

create index projects_organization_id_idx on public.projects (organization_id);
create index analyses_organization_created_idx on public.analyses (organization_id, created_at desc);
create index files_analysis_id_idx on public.files (analysis_id);
create index edges_analysis_id_idx on public.edges (analysis_id);
create index routes_analysis_id_idx on public.routes (analysis_id);
create index explanations_analysis_id_idx on public.explanations (analysis_id);
create index file_roles_analysis_id_idx on public.file_roles (analysis_id);
create index insights_analysis_id_idx on public.insights (analysis_id);

-- Grant only signed-in clients access; RLS still limits every row to the
-- organization in the Clerk JWT.
grant select, insert, update, delete on
  public.organizations,
  public.projects,
  public.analyses,
  public.files,
  public.edges,
  public.routes,
  public.explanations,
  public.file_roles,
  public.insights
to authenticated;

-- Demo records for two isolated workspaces. Replace these IDs with Clerk
-- organization IDs when using the seed locally with real accounts.
insert into public.organizations (id, name) values
  ('org_demo_alpha', 'Demo Alpha'),
  ('org_demo_beta', 'Demo Beta');

insert into public.projects (id, organization_id, repository_url, name) values
  ('10000000-0000-4000-8000-000000000001', 'org_demo_alpha', 'https://github.com/example/cartograph-web', 'cartograph-web'),
  ('10000000-0000-4000-8000-000000000002', 'org_demo_beta', 'https://github.com/example/platform-api', 'platform-api');

insert into public.analyses (id, organization_id, project_id, status, created_at) values
  ('20000000-0000-4000-8000-000000000001', 'org_demo_alpha', '10000000-0000-4000-8000-000000000001', 'completed', now() - interval '2 days'),
  ('20000000-0000-4000-8000-000000000002', 'org_demo_alpha', '10000000-0000-4000-8000-000000000001', 'running', now() - interval '5 minutes'),
  ('20000000-0000-4000-8000-000000000003', 'org_demo_beta', '10000000-0000-4000-8000-000000000002', 'completed', now() - interval '1 day');
