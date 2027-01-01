-- Historical data provenance, GIS staging, and scenario release registry.
-- PostGIS is installed in a dedicated non-public schema.
create extension if not exists postgis with schema extensions;

create table public.historical_sources (
  id uuid primary key default gen_random_uuid(),
  source_key text not null unique,
  title text not null,
  publisher text,
  source_url text not null check (source_url ~ '^https?://'),
  publication_year smallint,
  data_year_from smallint,
  data_year_to smallint,
  license_id text not null,
  license_url text,
  commercial_use_allowed boolean not null default false,
  attribution_text text,
  source_checksum_sha256 text check (
    source_checksum_sha256 is null or source_checksum_sha256 ~ '^[0-9a-f]{64}$'
  ),
  review_status text not null default 'candidate'
    check (review_status in ('candidate','verified','rejected')),
  review_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (data_year_to is null or data_year_from is null or data_year_to >= data_year_from)
);

create table public.historical_entities (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.historical_sources(id) on delete restrict,
  source_feature_key text not null,
  entity_type text not null check (
    entity_type in ('country','territory','province','municipality','city','other')
  ),
  canonical_key text not null,
  name_en text not null,
  name_ar text,
  name_native text,
  parent_entity_id uuid references public.historical_entities(id) on delete restrict,
  valid_from date not null,
  valid_to date,
  review_status text not null default 'candidate'
    check (review_status in ('candidate','verified','rejected')),
  confidence numeric(4,3) not null default 0.500
    check (confidence >= 0 and confidence <= 1),
  attributes jsonb not null default '{}'::jsonb
    check (jsonb_typeof(attributes) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_id, source_feature_key),
  check (valid_to is null or valid_to > valid_from)
);

create index historical_entities_canonical_key_idx
  on public.historical_entities (canonical_key, valid_from, valid_to);
create index historical_entities_parent_idx
  on public.historical_entities (parent_entity_id);

create table public.historical_boundaries (
  id uuid primary key default gen_random_uuid(),
  boundary_key text not null,
  entity_id uuid not null references public.historical_entities(id) on delete restrict,
  source_id uuid not null references public.historical_sources(id) on delete restrict,
  source_feature_key text not null,
  valid_from date not null,
  valid_to date,
  source_vintage_year smallint,
  temporal_basis text not null check (
    temporal_basis in (
      'dated_snapshot',
      'documented_change_history',
      'nearest_snapshot',
      'modern_substitute',
      'generated'
    )
  ),
  precision_status text not null check (
    precision_status in ('surveyed','reconstructed','generalized','approximate','unknown')
  ),
  review_status text not null default 'candidate'
    check (review_status in ('candidate','verified','rejected')),
  confidence numeric(4,3) not null default 0.500
    check (confidence >= 0 and confidence <= 1),
  geometry_geojson jsonb not null check (
    jsonb_typeof(geometry_geojson) = 'object'
    and geometry_geojson ->> 'type' in ('Polygon','MultiPolygon')
    and jsonb_typeof(geometry_geojson -> 'coordinates') = 'array'
  ),
  geom extensions.geometry(MultiPolygon,4326) not null,
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, entity_id),
  check (valid_to is null or valid_to > valid_from),
  check (
    extensions.st_srid(geom) = 4326
    and extensions.st_isvalid(geom)
    and extensions.st_geometrytype(geom) = 'ST_MultiPolygon'
  )
);

create index historical_boundaries_entity_validity_idx
  on public.historical_boundaries (entity_id, valid_from, valid_to);
create index historical_boundaries_geom_gist_idx
  on public.historical_boundaries using gist (geom);
create unique index historical_boundaries_source_period_uidx
  on public.historical_boundaries (
    entity_id, source_id, boundary_key, valid_from,
    coalesce(valid_to, 'infinity'::date)
  );

create table public.scenario_releases (
  id uuid primary key default gen_random_uuid(),
  release_key text not null unique,
  scenario_key text not null check (scenario_key = 'europe_1936'),
  scenario_date date not null check (scenario_date = date '1936-01-01'),
  state_schema_version integer not null default 2 check (state_schema_version = 2),
  status text not null default 'draft'
    check (status in ('draft','published','retired','rejected')),
  release_checksum_sha256 text check (
    release_checksum_sha256 is null or release_checksum_sha256 ~ '^[0-9a-f]{64}$'
  ),
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  check (status <> 'published' or (release_checksum_sha256 is not null and published_at is not null))
);

create unique index scenario_releases_one_published_per_date_uidx
  on public.scenario_releases (scenario_key, scenario_date)
  where status = 'published';

create table public.scenario_release_members (
  release_id uuid not null references public.scenario_releases(id) on delete cascade,
  entity_id uuid not null references public.historical_entities(id) on delete restrict,
  boundary_id uuid,
  member_role text not null check (
    member_role in ('playable_country','province','reference_city','territory')
  ),
  created_at timestamptz not null default now(),
  primary key (release_id, entity_id, member_role),
  foreign key (boundary_id, entity_id)
    references public.historical_boundaries(id, entity_id)
    on delete restrict
);

create index scenario_release_members_entity_idx
  on public.scenario_release_members (entity_id);
create index scenario_release_members_boundary_idx
  on public.scenario_release_members (boundary_id);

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
  if new.status <> 'published' then
    return new;
  end if;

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
         or e.valid_from > new.scenario_date
         or (e.valid_to is not null and e.valid_to <= new.scenario_date)
         or es.review_status <> 'verified'
         or not es.commercial_use_allowed
         or (
           m.member_role in ('playable_country','province')
           and (
             b.id is null
             or b.review_status <> 'verified'
             or b.valid_from > new.scenario_date
             or (b.valid_to is not null and b.valid_to <= new.scenario_date)
             or b.temporal_basis not in ('dated_snapshot','documented_change_history')
             or b.precision_status not in ('surveyed','reconstructed','generalized')
             or bs.review_status <> 'verified'
             or not bs.commercial_use_allowed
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
  left join public.historical_sources bs
    on bs.id = b.source_id
  where m.release_id = new.id;

  if coalesce(v_country_count,0) < 1 then
    raise exception 'release_has_no_playable_country' using errcode = '23514';
  end if;
  if coalesce(v_province_count,0) < 150 then
    raise exception 'release_requires_at_least_150_verified_provinces'
      using errcode = '23514';
  end if;
  if coalesce(v_invalid_count,0) > 0 then
    raise exception 'release_contains_unverified_or_noncommercial_records'
      using errcode = '23514';
  end if;

  new.published_at := coalesce(new.published_at, now());
  return new;
end;
$function$;

revoke all on function private.guard_scenario_release_publish() from public;
revoke all on function private.guard_scenario_release_publish() from anon;
revoke all on function private.guard_scenario_release_publish() from authenticated;

create trigger scenario_release_publish_guard
before insert or update of status on public.scenario_releases
for each row execute function private.guard_scenario_release_publish();

alter table public.historical_sources enable row level security;
alter table public.historical_entities enable row level security;
alter table public.historical_boundaries enable row level security;
alter table public.scenario_releases enable row level security;
alter table public.scenario_release_members enable row level security;

revoke all on table public.historical_sources from public, anon, authenticated;
revoke all on table public.historical_entities from public, anon, authenticated;
revoke all on table public.historical_boundaries from public, anon, authenticated;
revoke all on table public.scenario_releases from public, anon, authenticated;
revoke all on table public.scenario_release_members from public, anon, authenticated;

grant select on table public.historical_sources to authenticated;
grant select on table public.historical_entities to authenticated;
grant select on table public.historical_boundaries to authenticated;
grant select on table public.scenario_releases to authenticated;
grant select on table public.scenario_release_members to authenticated;

grant all on table public.historical_sources to service_role;
grant all on table public.historical_entities to service_role;
grant all on table public.historical_boundaries to service_role;
grant all on table public.scenario_releases to service_role;
grant all on table public.scenario_release_members to service_role;

create policy "authenticated read approved commercial sources"
  on public.historical_sources for select to authenticated
  using (review_status = 'verified' and commercial_use_allowed);

create policy "authenticated read entities in published releases"
  on public.historical_entities for select to authenticated
  using (exists (
    select 1
    from public.scenario_release_members m
    join public.scenario_releases r on r.id = m.release_id
    where m.entity_id = historical_entities.id and r.status = 'published'
  ));

create policy "authenticated read boundaries in published releases"
  on public.historical_boundaries for select to authenticated
  using (exists (
    select 1
    from public.scenario_release_members m
    join public.scenario_releases r on r.id = m.release_id
    where m.boundary_id = historical_boundaries.id and r.status = 'published'
  ));

create policy "authenticated read published scenario releases"
  on public.scenario_releases for select to authenticated
  using (status = 'published');

create policy "authenticated read members of published releases"
  on public.scenario_release_members for select to authenticated
  using (exists (
    select 1 from public.scenario_releases r
    where r.id = scenario_release_members.release_id and r.status = 'published'
  ));
