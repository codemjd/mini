# Historical data import pipeline

## 1. Maddison Project Database 2023

Official record: https://doi.org/10.34894/INZBF2

- Extract only observations for year 1936.
- Preserve the source country code and original units.
- The dataset provides GDP per capita and population, not a directly interchangeable national-accounts table.
- If total GDP is derived, calculate it explicitly from GDP per capita × population after converting population units to persons. Mark the result as derived and preserve the formula and input record IDs.
- Attribution and the dataset citation are mandatory; consult the source sheet for original references, especially for small country subsets.

## 2. COW National Material Capabilities v7

Official record: https://correlatesofwar.org/data-sets/national-material-capabilities/

- The dataset contains six capability indicators and CINC for 1816–2022.
- Read the v7 codebook before mapping units or interpreting values.
- Preserve COW state identifiers and any quality flags.
- The provider warns that data quality and cross-time comparability vary substantially.
- Do not commit the raw COW archive or redistribute its component data unless the current terms and required written permissions explicitly allow it. The public repository should contain a link, mapping code, and only permitted derived material.

## 3. Historical boundaries

- CShapes 2.0 is a country-border dataset, not a provincial dataset; its CC BY-NC-SA 4.0 terms are not automatically compatible with commercial distribution.
- MPIDR Europe Historical GIS has reference years including 1930, not a ready-made 1936 snapshot. Inspect each archive's terms and metadata.
- Any 1930 baseline must be accompanied by a country-specific 1930–1936 change log and independent historical verification.

## 4. Merge keys

Never join historical records on display names alone. Use the internal entity ID plus source-specific identifiers and validity dates. A modern ISO code is optional metadata, not the primary historical key.

## 5. Release gate

A data record can be marked approved only when its source, units, entity match, date validity, license status, and quality review are documented.

## 6. Geospatial staging in Supabase

PostGIS is installed in the dedicated extensions schema. The application stores both the source GeoJSON and a validated PostGIS MultiPolygon in SRID 4326.

### Tables

- historical_sources: publisher, URL, source year coverage, license, commercial-use permission, attribution, SHA-256, review status.
- historical_entities: canonical entity keys, names, entity type, parent relationship, source feature ID, and temporal validity.
- historical_boundaries: GeoJSON, PostGIS geometry, source vintage, temporal basis, precision, confidence, and review status.
- scenario_releases: immutable releases for the 1936 scenario and world-state schema version.
- scenario_release_members: explicit membership of playable countries, provinces, reference cities, and territories in a release.

### Import rules

1. Hash the downloaded source archive before extraction and record the 64-character SHA-256 value.
2. Register its license and redistribution rights before loading any feature. A link to a project page is not a license grant.
3. Preserve the source's native feature ID and original names; map them to a canonical key through a versioned concordance.
4. Insert candidate rows through a trusted server-side importer. Browser users have read-only access to reviewed and published data.
5. The database derives PostGIS geometry from the source GeoJSON and rejects non-polygon or invalid geometry.
6. Verify temporal basis and scenario validity independently of geometric validity.
7. Do not mark a boundary verified merely because it parses or passes PostGIS checks.
8. Publishing a release requires a SHA-256 release digest, commercial source permission, source years covering 1936, attribution where required, confidence of at least 0.75, and at least 150 reviewed province records.
9. Published/retired releases and their referenced source records are immutable. Publish a new release for corrections.

No source archive or historical province data has been imported as part of this schema setup. All current staging and release tables remain empty.


## 7. Secure GeoJSON importer

Supabase Edge Function: import-historical-geojson

- Endpoint: https://vqkkwptbvzlgxbwvtscz.supabase.co/functions/v1/import-historical-geojson
- The gateway JWT check is disabled so browser CORS preflight can reach the handler. The handler itself verifies the caller's user JWT with Supabase Auth and then enforces the server-controlled importer claim.
- The caller must be an authenticated user whose app_metadata contains historical_data_importer = true. This claim must be granted by a trusted administrator; it cannot be self-assigned through the app's public profile.
- The function verifies the user session itself with the project's anon key plus the Authorization bearer token, then uses the server-side service-role key from the Edge Runtime environment only. The key is never sent to the browser or written into the repository.
- Allowed browser origins are the published GitHub Pages app and local Vite development.
- The request is limited to 5 MiB and 250 features per batch.
- The source must already be registered, reviewed, commercially permitted, and explicitly cover 1936. A source SHA-256 and required attribution must be present.
- The importer validates unique entity/source-feature keys, time validity, source vintage, temporal basis, precision, and closed WGS84 Polygon/MultiPolygon rings.
- The database writes each batch transactionally. If any row fails, the transaction is rolled back.
- Imported entities and boundaries are always created as candidate records. Import permission does not imply historical approval or publication.
- The RPC accepts service_role only; anon and authenticated roles cannot call it directly.

Request body shape:

```json
{
  "sourceKey": "REGISTERED_SOURCE_KEY",
  "featureCollection": {
    "type": "FeatureCollection",
    "features": []
  }
}
```

Before enabling a reviewer/importer account, a trusted administrator must set the app_metadata claim in Supabase Auth. Do not place a service-role key or an importer secret in any VITE_ variable.


## 8. Manual database integration test

A rollback-only integration test is stored at:

supabase/tests/historical-data-integrity.integration.sql

Run it with an administrative Postgres connection after applying the historical migrations. It verifies:

- An empty 1936 release cannot be published.
- A self-intersecting polygon is rejected by the PostGIS trigger.
- A valid, commercially approved test source can stage one candidate feature through the service-only batch RPC.
- The resulting geometry is valid WGS84 and remains candidate, not approved.
- The complete test transaction is rolled back so no fixture rows remain.

This test exercises database guards directly. The authenticated Edge Function still separately checks the caller JWT and the app_metadata.historical_data_importer role before it uses the service key.
