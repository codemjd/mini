create index if not exists historical_boundaries_source_id_idx
  on public.historical_boundaries (source_id);

create index if not exists scenario_release_members_boundary_entity_idx
  on public.scenario_release_members (boundary_id, entity_id);

create index if not exists scenario_releases_approved_by_idx
  on public.scenario_releases (approved_by);

create index if not exists scenario_releases_created_by_idx
  on public.scenario_releases (created_by);
