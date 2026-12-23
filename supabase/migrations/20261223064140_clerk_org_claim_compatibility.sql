-- Clerk's current session tokens store the active organization under o.id.
-- Keep org_id as a fallback for older Clerk token formats.
-- Every policy still compares rows to a signed claim from the active token.

drop policy if exists "Active organization can access its row" on public.organizations;
create policy "Active organization can access its row" on public.organizations
  for all to authenticated
  using (id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')))
  with check (id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')));

drop policy if exists "Active organization owns projects" on public.projects;
create policy "Active organization owns projects" on public.projects
  for all to authenticated
  using (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')))
  with check (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')));

drop policy if exists "Active organization owns analyses" on public.analyses;
create policy "Active organization owns analyses" on public.analyses
  for all to authenticated
  using (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')))
  with check (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')));

drop policy if exists "Active organization owns files" on public.files;
create policy "Active organization owns files" on public.files
  for all to authenticated
  using (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')))
  with check (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')));

drop policy if exists "Active organization owns edges" on public.edges;
create policy "Active organization owns edges" on public.edges
  for all to authenticated
  using (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')))
  with check (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')));

drop policy if exists "Active organization owns routes" on public.routes;
create policy "Active organization owns routes" on public.routes
  for all to authenticated
  using (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')))
  with check (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')));

drop policy if exists "Active organization owns explanations" on public.explanations;
create policy "Active organization owns explanations" on public.explanations
  for all to authenticated
  using (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')))
  with check (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')));

drop policy if exists "Active organization owns file roles" on public.file_roles;
create policy "Active organization owns file roles" on public.file_roles
  for all to authenticated
  using (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')))
  with check (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')));

drop policy if exists "Active organization owns insights" on public.insights;
create policy "Active organization owns insights" on public.insights
  for all to authenticated
  using (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')))
  with check (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')));

drop policy if exists "Active organization owns import coverage" on public.import_coverage;
create policy "Active organization owns import coverage" on public.import_coverage
  for all to authenticated
  using (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')))
  with check (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')));

drop policy if exists "Active organization owns skipped files" on public.analysis_skipped_files;
create policy "Active organization owns skipped files" on public.analysis_skipped_files
  for all to authenticated
  using (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')))
  with check (organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id')));

drop policy if exists "Organization members can receive analysis progress" on realtime.messages;
create policy "Organization members can receive analysis progress"
  on realtime.messages
  for select to authenticated
  using (
    (select realtime.topic()) like 'analysis:%:progress'
    and exists (
      select 1
      from public.analyses as analysis
      where analysis.id::text = split_part((select realtime.topic()), ':', 2)
        and analysis.organization_id = (select coalesce(auth.jwt() -> 'o' ->> 'id', auth.jwt() ->> 'org_id'))
    )
  );
