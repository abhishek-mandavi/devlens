alter table public.analyses
  add column stage text not null default 'queued'
    check (stage in ('queued', 'fetching', 'selecting', 'parsing', 'storing', 'completed', 'failed')),
  add column stage_message text not null default 'Waiting to start',
  add column failed_stage text,
  add column parser_version integer,
  add column parser_adapter text,
  add column files_found integer not null default 0 check (files_found >= 0),
  add column files_parsed integer not null default 0 check (files_parsed >= 0),
  add column files_skipped integer not null default 0 check (files_skipped >= 0),
  add column imports_seen integer not null default 0 check (imports_seen >= 0),
  add column imports_resolved integer not null default 0 check (imports_resolved >= 0),
  add column imports_external integer not null default 0 check (imports_external >= 0),
  add column imports_excluded integer not null default 0 check (imports_excluded >= 0),
  add column imports_unresolved integer not null default 0 check (imports_unresolved >= 0);

update public.analyses
set stage = case status
  when 'completed' then 'completed'
  when 'failed' then 'failed'
  when 'running' then 'parsing'
  else 'queued'
end,
stage_message = case status
  when 'completed' then 'Analysis complete'
  when 'failed' then coalesce(error_message, 'Analysis failed')
  when 'running' then 'Analysis was already running when ingestion fields were added'
  else 'Waiting to start'
end;

alter table public.files
  add column language text not null default 'typescript' check (language in ('typescript', 'javascript')),
  add column module_kind text not null default 'module' check (module_kind in ('module', 'script')),
  add column framework_role text,
  add column fan_in integer not null default 0 check (fan_in >= 0),
  add column fan_out integer not null default 0 check (fan_out >= 0);

create table public.import_coverage (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  analysis_id uuid not null references public.analyses(id) on delete cascade,
  source_file_id uuid not null references public.files(id) on delete cascade,
  target_file_id uuid references public.files(id) on delete set null,
  specifier text not null,
  kind text not null check (kind in ('import', 're-export', 'dynamic-import')),
  status text not null check (status in ('resolved', 'external', 'excluded', 'unresolved')),
  reason text,
  created_at timestamptz not null default now()
);

create table public.analysis_skipped_files (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  analysis_id uuid not null references public.analyses(id) on delete cascade,
  path text not null,
  reason text not null,
  details text,
  created_at timestamptz not null default now(),
  unique (analysis_id, path)
);

alter table public.import_coverage enable row level security;
alter table public.analysis_skipped_files enable row level security;

create policy "Active organization owns import coverage" on public.import_coverage
  for all to authenticated using (organization_id = (select auth.jwt() ->> 'org_id'))
  with check (organization_id = (select auth.jwt() ->> 'org_id'));
create policy "Active organization owns skipped files" on public.analysis_skipped_files
  for all to authenticated using (organization_id = (select auth.jwt() ->> 'org_id'))
  with check (organization_id = (select auth.jwt() ->> 'org_id'));

create index import_coverage_analysis_id_idx on public.import_coverage (analysis_id);
create index analysis_skipped_files_analysis_id_idx on public.analysis_skipped_files (analysis_id);

-- Remove the two demo workspaces and all their cascaded sample analyses.
delete from public.organizations where id in ('org_demo_alpha', 'org_demo_beta');

create unique index analyses_one_per_project_idx on public.analyses (project_id);

grant select, insert, update, delete on public.import_coverage, public.analysis_skipped_files to authenticated;

-- The topic pattern is registered through this private-channel RLS policy.
-- Each analysis has its own analysis:<uuid>:progress channel.
create policy "Organization members can receive analysis progress"
  on realtime.messages
  for select to authenticated
  using (
    (select realtime.topic()) like 'analysis:%:progress'
    and exists (
      select 1
      from public.analyses as analysis
      where analysis.id::text = split_part((select realtime.topic()), ':', 2)
        and analysis.organization_id = (select auth.jwt() ->> 'org_id')
    )
  );

create or replace function public.publish_analysis_progress()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.stage is distinct from old.stage
     or new.stage_message is distinct from old.stage_message then
    perform realtime.send(
      jsonb_build_object('stage', new.stage, 'message', new.stage_message),
      'progress',
      'analysis:' || new.id::text || ':progress',
      true
    );
  end if;
  return new;
end;
$$;

create trigger analyses_publish_progress
  after update of stage, stage_message on public.analyses
  for each row execute function public.publish_analysis_progress();

revoke all on function public.publish_analysis_progress() from public, anon, authenticated;
