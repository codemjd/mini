-- Harden the temporal, spatial and immutability rules for historical releases.

create or replace function private.sync_historical_boundary_geom()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_geometry extensions.geometry;
begin
  v_geometry := extensions.st_setsrid(
    extensions.st_geomfromgeojson(new.geometry_geojson::text), 4326
  );

  if extensions.st_geometrytype(v_geometry) not in ('ST_Polygon','ST_MultiPolygon') then
    raise exception 'historical_boundary_must_be_polygon_or_multipolygon'
      using errcode = '22023';
  end if;

  new.geom := extensions.st_multi(v_geometry)::extensions.geometry(MultiPolygon,4326);
  if not extensions.st_isvalid(new.geom) then
    raise exception 'historical_boundary_geometry_is_invalid' using errcode = '22023';
  end if;
  return new;
end;
$function$;

revoke all on function private.sync_historical_boundary_geom() from public;
revoke all on function private.sync_historical_boundary_geom() from anon;
revoke all on function private.sync_historical_boundary_geom() from authenticated;

create trigger historical_boundary_geometry_sync
before insert or update of geometry_geojson, geom
on public.historical_boundaries
for each row execute function private.sync_historical_boundary_geom();

create or replace function private.guard_scenario_release_publish()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_country_count integer;
  v_province_count integer;
  v_invalid_count integer;
begin
  if new.status <> 'published' then return new; end if;

  if new.release_checksum_sha256 is null
     or new.release_checksum_sha256 !~ '^[0-9a-f]{64}$'
     or new.scenario_date <> date '1936-01-01'
     or new.state_schema_version <> 2 then
    raise exception 'release_manifest_or_schema_invalid' using errcode = '22023';
  end if;

  select
    count(*) filter (where m.member_role = 'playable_country'),
    count(*) filter (where m.member_role = 'province'),
    count(*) filter (
      where e.review_status <> 'verified'
         or e.confidence < 0.750
         or e.valid_from > new.scenario_date
         or (e.valid_to is not null and e.valid_to <= new.scenario_date)
         or es.review_status <> 'verified'
         or not es.commercial_use_allowed
         or es.source_checksum_sha256 is null
         or es.data_year_from is null
         or es.data_year_to is null
         or es.data_year_from > 1936
         or es.data_year_to < 1936
         or (
           (es.license_id ilike '%CC BY%' or es.license_id ilike '%CC-BY%' or es.license_id ilike '%ODbL%')
           and coalesce(btrim(es.attribution_text),'') = ''
         )
         or (m.member_role = 'playable_country' and e.entity_type not in ('country','territory'))
         or (m.member_role = 'province' and e.entity_type <> 'province')
         or (
           m.member_role in ('playable_country','province')
           and (
             b.id is null
             or b.review_status <> 'verified'
             or b.confidence < 0.750
             or b.valid_from > new.scenario_date
             or (b.valid_to is not null and b.valid_to <= new.scenario_date)
             or b.temporal_basis not in ('dated_snapshot','documented_change_history')
             or b.precision_status not in ('surveyed','reconstructed','generalized')
             or (b.temporal_basis = 'dated_snapshot' and b.source_vintage_year <> 1936)
             or b.source_vintage_year is null
             or bs.review_status <> 'verified'
             or not bs.commercial_use_allowed
             or bs.source_checksum_sha256 is null
             or bs.data_year_from is null
             or bs.data_year_to is null
             or bs.data_year_from > 1936
             or bs.data_year_to < 1936
             or (
               (bs.license_id ilike '%CC BY%' or bs.license_id ilike '%CC-BY%' or bs.license_id ilike '%ODbL%')
               and coalesce(btrim(bs.attribution_text),'') = ''
             )
             or b.geom is null
             or not extensions.st_isvalid(b.geom)
           )
         )
    )
  into v_country_count, v_province_count, v_invalid_count
  from public.scenario_release_members m
  join public.historical_entities e on e.id = m.entity_id
  join public.historical_sources es on es.id = e.source_id
  left join public.historical_boundaries b
    on b.id = m.boundary_id and b.entity_id = m.entity_id
  left join public.historical_sources bs on bs.id = b.source_id
  where m.release_id = new.id;

  if coalesce(v_country_count,0) < 1 then
    raise exception 'release_has_no_playable_country' using errcode = '23514';
  end if;
  if coalesce(v_province_count,0) < 150 then
    raise exception 'release_requires_at_least_150_verified_provinces' using errcode = '23514';
  end if;
  if coalesce(v_invalid_count,0) > 0 then
    raise exception 'release_contains_unverified_noncommercial_or_undated_records'
      using errcode = '23514';
  end if;

  new.published_at := coalesce(new.published_at, now());
  return new;
end;
$function$;

drop policy if exists "authenticated read entities in published releases"
  on public.historical_entities;
create policy "authenticated read entities in published releases"
  on public.historical_entities for select to authenticated
  using (exists (
    select 1 from public.scenario_release_members m
    join public.scenario_releases r on r.id = m.release_id
    where m.entity_id = historical_entities.id and r.status in ('published','retired')
  ));

drop policy if exists "authenticated read boundaries in published releases"
  on public.historical_boundaries;
create policy "authenticated read boundaries in published releases"
  on public.historical_boundaries for select to authenticated
  using (exists (
    select 1 from public.scenario_release_members m
    join public.scenario_releases r on r.id = m.release_id
    where m.boundary_id = historical_boundaries.id and r.status in ('published','retired')
  ));

drop policy if exists "authenticated read published scenario releases"
  on public.scenario_releases;
create policy "authenticated read published scenario releases"
  on public.scenario_releases for select to authenticated
  using (status in ('published','retired'));

drop policy if exists "authenticated read members of published releases"
  on public.scenario_release_members;
create policy "authenticated read members of published releases"
  on public.scenario_release_members for select to authenticated
  using (exists (
    select 1 from public.scenario_releases r
    where r.id = scenario_release_members.release_id and r.status in ('published','retired')
  ));

create or replace function private.prevent_published_history_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_frozen boolean := false;
begin
  if tg_table_name = 'historical_sources' then
    select exists (
      select 1
      from public.historical_entities e
      join public.scenario_release_members m on m.entity_id = e.id
      join public.scenario_releases r on r.id = m.release_id
      where e.source_id = old.id and r.status in ('published','retired')
      union all
      select 1
      from public.historical_boundaries b
      join public.scenario_release_members m on m.boundary_id = b.id
      join public.scenario_releases r on r.id = m.release_id
      where b.source_id = old.id and r.status in ('published','retired')
    ) into v_frozen;
  elsif tg_table_name = 'historical_entities' then
    select exists (
      select 1 from public.scenario_release_members m
      join public.scenario_releases r on r.id = m.release_id
      where m.entity_id = old.id and r.status in ('published','retired')
    ) into v_frozen;
  elsif tg_table_name = 'historical_boundaries' then
    select exists (
      select 1 from public.scenario_release_members m
      join public.scenario_releases r on r.id = m.release_id
      where m.boundary_id = old.id and r.status in ('published','retired')
    ) into v_frozen;
  elsif tg_table_name = 'scenario_release_members' then
    select exists (
      select 1 from public.scenario_releases r
      where r.id = old.release_id and r.status in ('published','retired')
    ) into v_frozen;
  end if;

  if v_frozen then
    raise exception 'published_historical_release_records_are_immutable'
      using errcode = '55000';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

revoke all on function private.prevent_published_history_mutation() from public;
revoke all on function private.prevent_published_history_mutation() from anon;
revoke all on function private.prevent_published_history_mutation() from authenticated;

create trigger historical_sources_immutable_after_release
before update or delete on public.historical_sources
for each row execute function private.prevent_published_history_mutation();

create trigger historical_entities_immutable_after_release
before update or delete on public.historical_entities
for each row execute function private.prevent_published_history_mutation();

create trigger historical_boundaries_immutable_after_release
before update or delete on public.historical_boundaries
for each row execute function private.prevent_published_history_mutation();

create trigger scenario_release_members_immutable_after_release
before update or delete on public.scenario_release_members
for each row execute function private.prevent_published_history_mutation();

create or replace function private.prevent_published_release_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if old.status in ('published','retired') then
    if tg_op = 'UPDATE'
       and old.status = 'published'
       and new.status = 'retired'
       and (to_jsonb(new) - 'status') = (to_jsonb(old) - 'status') then
      return new;
    end if;
    raise exception 'published_historical_releases_are_immutable'
      using errcode = '55000';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

revoke all on function private.prevent_published_release_mutation() from public;
revoke all on function private.prevent_published_release_mutation() from anon;
revoke all on function private.prevent_published_release_mutation() from authenticated;

create trigger scenario_releases_immutable_after_publish
before update or delete on public.scenario_releases
for each row execute function private.prevent_published_release_mutation();
