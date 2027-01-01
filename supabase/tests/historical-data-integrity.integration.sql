-- Manual Supabase/Postgres integration assertions for the historical GIS release pipeline.
-- Run with an administrative database connection. The outer transaction is rolled back.

begin;

do $historical_tests$
declare
  v_release_id uuid;
  v_source_id uuid;
  v_entity_id uuid;
  v_boundary_id uuid;
  v_result jsonb;
  v_source_key text;
  v_feature jsonb;
begin
  -- Empty releases must not be published.
  begin
    insert into public.scenario_releases (
      release_key, scenario_key, scenario_date, state_schema_version, status
    ) values (
      'test-empty-release-' || gen_random_uuid()::text,
      'europe_1936', date '1936-01-01', 2, 'draft'
    ) returning id into v_release_id;

    update public.scenario_releases
       set status = 'published',
           release_checksum_sha256 = repeat('a',64)
     where id = v_release_id;

    raise exception 'test_failed_empty_release_was_published';
  exception
    when check_violation then
      raise notice 'PASS: empty release publication rejected';
  end;

  -- PostGIS must reject invalid/self-intersecting polygons.
  v_source_key := 'TEST-GEOMETRY-' || gen_random_uuid()::text;
  insert into public.historical_sources (
    source_key, title, source_url, license_id, data_year_from, data_year_to,
    commercial_use_allowed, attribution_text, source_checksum_sha256, review_status
  ) values (
    v_source_key, 'Temporary geometry validator test',
    'https://example.invalid/geometry-test', 'CC-BY-4.0',
    1936, 1936, true, 'Temporary test attribution', repeat('b',64), 'candidate'
  ) returning id into v_source_id;

  insert into public.historical_entities (
    source_id, source_feature_key, entity_type, canonical_key, name_en,
    valid_from, review_status, confidence
  ) values (
    v_source_id, 'feature-test', 'province', 'test-entity', 'Test Province',
    date '1936-01-01', 'candidate', 0.9
  ) returning id into v_entity_id;

  begin
    insert into public.historical_boundaries (
      boundary_key, entity_id, source_id, source_feature_key,
      valid_from, source_vintage_year, temporal_basis, precision_status,
      review_status, confidence, geometry_geojson, geom
    ) values (
      'invalid-bowtie', v_entity_id, v_source_id, 'feature-test',
      date '1936-01-01', 1936, 'dated_snapshot', 'surveyed',
      'candidate', 0.9,
      '{"type":"Polygon","coordinates":[[[0,0],[1,1],[0,1],[1,0],[0,0]]]}',
      extensions.st_multi(
        extensions.st_setsrid(
          extensions.st_geomfromgeojson(
            '{"type":"Polygon","coordinates":[[[0,0],[1,1],[0,1],[1,0],[0,0]]]}'
          ), 4326
        )
      )::extensions.geometry(MultiPolygon,4326)
    );

    raise exception 'test_failed_invalid_geometry_was_inserted';
  exception
    when invalid_parameter_value then
      raise notice 'PASS: self-intersecting polygon rejected by PostGIS trigger';
  end;

  delete from public.historical_entities where id = v_entity_id;
  delete from public.historical_sources where id = v_source_id;

  -- Simulate the service-role JWT claim and test one valid transactional batch.
  perform set_config('request.jwt.claim.role','service_role',true);
  v_source_key := 'TEST-IMPORT-' || gen_random_uuid()::text;
  insert into public.historical_sources (
    source_key, title, source_url, license_id, data_year_from, data_year_to,
    commercial_use_allowed, attribution_text, source_checksum_sha256, review_status
  ) values (
    v_source_key, 'Temporary GeoJSON import integration test',
    'https://example.invalid/import-test', 'CC-BY-4.0',
    1936, 1936, true, 'Temporary test attribution', repeat('c',64), 'verified'
  ) returning id into v_source_id;

  v_feature := jsonb_build_object(
    'type','Feature',
    'properties',jsonb_build_object(
      'sourceKey',v_source_key,
      'sourceFeatureKey','test-feature-001',
      'entityKey','test-entity-001',
      'entityType','province',
      'canonicalName','Temporary Test Province',
      'validFrom','1936-01-01',
      'validTo',null,
      'sourceVintageYear',1936,
      'temporalBasis','dated_snapshot',
      'precisionStatus','surveyed',
      'reviewStatus','verified',
      'confidence',0.95
    ),
    'geometry',jsonb_build_object(
      'type','Polygon',
      'coordinates',jsonb_build_array(
        jsonb_build_array(
          jsonb_build_array(10,40),
          jsonb_build_array(11,40),
          jsonb_build_array(11,41),
          jsonb_build_array(10,41),
          jsonb_build_array(10,40)
        )
      )
    )
  );

  begin
    v_result := public.import_historical_geojson_batch(v_source_id,jsonb_build_array(v_feature));
  exception when others then
    delete from public.historical_sources where id = v_source_id;
    raise;
  end;

  if (v_result ->> 'imported_candidates')::integer <> 1
     or v_result ->> 'review_status' <> 'candidate' then
    raise exception 'test_failed_import_result_invalid: %', v_result;
  end if;

  select id into v_entity_id
  from public.historical_entities
  where source_id=v_source_id and source_feature_key='test-feature-001';

  select id into v_boundary_id
  from public.historical_boundaries
  where entity_id=v_entity_id;

  if v_entity_id is null or v_boundary_id is null then
    raise exception 'test_failed_entity_or_boundary_missing';
  end if;

  if not exists (
    select 1 from public.historical_boundaries
    where id=v_boundary_id
      and review_status='candidate'
      and extensions.st_isvalid(geom)
      and extensions.st_srid(geom)=4326
  ) then
    raise exception 'test_failed_postgis_geometry_or_candidate_status';
  end if;

  delete from public.historical_boundaries where id=v_boundary_id;
  delete from public.historical_entities where id=v_entity_id;
  delete from public.historical_sources where id=v_source_id;

  raise notice 'PASS: secure batch import created a valid candidate and left no approved data';
end;
$historical_tests$;

rollback;
