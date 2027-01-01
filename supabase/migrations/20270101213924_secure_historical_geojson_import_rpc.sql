create or replace function private.import_historical_geojson_batch(
  p_source_id uuid,
  p_features jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_source public.historical_sources%rowtype;
  v_feature jsonb;
  v_properties jsonb;
  v_feature_key text;
  v_entity_key text;
  v_entity_id uuid;
  v_entity_type text;
  v_valid_from date;
  v_valid_to date;
  v_vintage integer;
  v_temporal_basis text;
  v_precision text;
  v_confidence numeric;
  v_name_en text;
  v_name_ar text;
  v_name_native text;
  v_geometry jsonb;
  v_count integer := 0;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_source_id is null
     or p_features is null
     or jsonb_typeof(p_features) <> 'array'
     or jsonb_array_length(p_features) < 1
     or jsonb_array_length(p_features) > 250 then
    raise exception 'invalid_historical_import_batch' using errcode = '22023';
  end if;

  select *
    into v_source
    from public.historical_sources
   where id = p_source_id
   for share;

  if not found
     or v_source.review_status <> 'verified'
     or not v_source.commercial_use_allowed
     or v_source.source_checksum_sha256 is null
     or v_source.data_year_from is null
     or v_source.data_year_to is null
     or v_source.data_year_from > 1936
     or v_source.data_year_to < 1936 then
    raise exception 'source_not_cleared_for_1936_commercial_import'
      using errcode = '42501';
  end if;

  if (
    v_source.license_id ilike '%CC BY%'
    or v_source.license_id ilike '%CC-BY%'
    or v_source.license_id ilike '%ODbL%'
  ) and coalesce(btrim(v_source.attribution_text),'') = '' then
    raise exception 'source_attribution_missing' using errcode = '22023';
  end if;

  for v_feature in select value from jsonb_array_elements(p_features)
  loop
    if jsonb_typeof(v_feature) <> 'object'
       or v_feature ->> 'type' <> 'Feature'
       or jsonb_typeof(v_feature -> 'properties') <> 'object'
       or jsonb_typeof(v_feature -> 'geometry') <> 'object' then
      raise exception 'invalid_geojson_feature' using errcode = '22023';
    end if;

    v_properties := v_feature -> 'properties';
    v_feature_key := nullif(btrim(v_properties ->> 'sourceFeatureKey'),'');
    v_entity_key := nullif(btrim(v_properties ->> 'entityKey'),'');
    v_entity_type := v_properties ->> 'entityType';
    v_name_en := nullif(btrim(v_properties ->> 'canonicalName'),'');
    v_name_ar := nullif(btrim(v_properties ->> 'nameAr'),'');
    v_name_native := nullif(btrim(v_properties ->> 'nameNative'),'');
    v_valid_from := nullif(v_properties ->> 'validFrom','')::date;
    v_valid_to := nullif(v_properties ->> 'validTo','')::date;
    v_vintage := nullif(v_properties ->> 'sourceVintageYear','')::integer;
    v_temporal_basis := v_properties ->> 'temporalBasis';
    v_precision := v_properties ->> 'precisionStatus';
    v_confidence := nullif(v_properties ->> 'confidence','')::numeric;
    v_geometry := v_feature -> 'geometry';

    if v_feature_key is null
       or v_entity_key is null
       or v_name_en is null
       or v_valid_from is null
       or v_valid_from > date '1936-01-01'
       or (v_valid_to is not null and v_valid_to <= date '1936-01-01')
       or v_entity_type not in ('country','territory','province','municipality','city','other')
       or v_temporal_basis not in ('dated_snapshot','documented_change_history')
       or v_precision not in ('surveyed','reconstructed','generalized')
       or v_confidence is null or v_confidence < 0 or v_confidence > 1
       or v_vintage is null
       or v_vintage < v_source.data_year_from
       or v_vintage > v_source.data_year_to
       or (v_temporal_basis = 'dated_snapshot' and v_vintage <> 1936)
       or v_geometry ->> 'type' not in ('Polygon','MultiPolygon')
       or jsonb_typeof(v_geometry -> 'coordinates') <> 'array' then
      raise exception 'historical_feature_metadata_not_importable'
        using errcode = '22023';
    end if;

    insert into public.historical_entities (
      source_id, source_feature_key, entity_type, canonical_key,
      name_en, name_ar, name_native, valid_from, valid_to,
      review_status, confidence, attributes
    ) values (
      p_source_id, v_feature_key, v_entity_type, v_entity_key,
      v_name_en, v_name_ar, v_name_native, v_valid_from, v_valid_to,
      'candidate', v_confidence,
      jsonb_build_object('imported_properties', v_properties)
    )
    returning id into v_entity_id;

    insert into public.historical_boundaries (
      boundary_key, entity_id, source_id, source_feature_key,
      valid_from, valid_to, source_vintage_year,
      temporal_basis, precision_status, review_status,
      confidence, geometry_geojson, geom, metadata
    ) values (
      v_feature_key, v_entity_id, p_source_id, v_feature_key,
      v_valid_from, v_valid_to, v_vintage,
      v_temporal_basis, v_precision, 'candidate',
      v_confidence, v_geometry,
      extensions.st_multi(
        extensions.st_setsrid(extensions.st_geomfromgeojson(v_geometry::text),4326)
      )::extensions.geometry(MultiPolygon,4326),
      jsonb_build_object('imported_properties', v_properties)
    );

    v_count := v_count + 1;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'source_id', p_source_id,
    'imported_candidates', v_count,
    'review_status', 'candidate',
    'scenario_date', '1936-01-01'
  );
end;
$function$;

revoke all on function private.import_historical_geojson_batch(uuid,jsonb) from public;
revoke all on function private.import_historical_geojson_batch(uuid,jsonb) from anon;
revoke all on function private.import_historical_geojson_batch(uuid,jsonb) from authenticated;
grant usage on schema private to service_role;
grant execute on function private.import_historical_geojson_batch(uuid,jsonb) to service_role;

create or replace function public.import_historical_geojson_batch(
  p_source_id uuid,
  p_features jsonb
)
returns jsonb
language sql
security invoker
set search_path = ''
as $wrapper$
  select private.import_historical_geojson_batch(p_source_id,p_features);
$wrapper$;

revoke all on function public.import_historical_geojson_batch(uuid,jsonb) from public;
revoke all on function public.import_historical_geojson_batch(uuid,jsonb) from anon;
revoke all on function public.import_historical_geojson_batch(uuid,jsonb) from authenticated;
grant execute on function public.import_historical_geojson_batch(uuid,jsonb) to service_role;
