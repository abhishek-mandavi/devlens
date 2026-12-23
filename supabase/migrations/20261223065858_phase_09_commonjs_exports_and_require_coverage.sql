alter table public.files
  add column commonjs_exports text[] not null default '{}';

alter table public.import_coverage
  drop constraint if exists import_coverage_kind_check;

alter table public.import_coverage
  add constraint import_coverage_kind_check
  check (kind in ('import', 're-export', 'dynamic-import', 'require'));
