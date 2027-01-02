# 1936 production validation and observability plan

Last reviewed: 2027-01-02

This document records the next engineering work for the React + TypeScript + PixiJS + Supabase implementation. It does not claim that unimplemented tools are installed or that uncollected analytics are active.

## 1. Browser and mobile regression testing

Recommended tool: Playwright.

### Initial critical-path coverage
- Authentication: sign-in, sign-up feedback, session restore, logout.
- Campaign list: loading, empty, populated, error, refresh.
- Historical readiness: zero-data state, database query failure, counts rendered from real rows.
- Published map: no published release, valid published release, missing member geometry, invalid GeoJSON, renderer error.
- Responsive layouts: 320px, 360px, 390px, 768px, 1024px and desktop.
- Accessibility: keyboard focus, form labels, alert/status semantics, reduced-motion preference, minimum touch target checks.
- Offline behavior: app shell loads; Supabase-dependent data is not falsely shown as current; world progression remains paused.

### Acceptance
- No test fixture may masquerade as production historical geography.
- Every seeded test record must be isolated and removed after the test.
- Use deterministic fixtures only in test scope.
- Capture screenshots at mobile and desktop breakpoints; compare only after stabilizing fonts and viewport.

## 2. PostHog instrumentation plan

Project configuration is available in the connected PostHog workspace, but the application SDK is not yet installed or verified. Do not claim telemetry is active until the SDK is built, deployed and a test event is received.

### Configuration
- Install the current `posthog-js` SDK with the repository package manager.
- Read the public project token and ingestion host from build-time environment variables; never hard-code either value in source.
- Required variable names: `VITE_POSTHOG_PROJECT_TOKEN` and `VITE_POSTHOG_HOST`.
- Keep local values in `.env.local` (ignored by Git); configure the same variables in the GitHub Pages build environment before deployment.
- Initialize exactly once at the React entry point.
- Identify authenticated users with the stable Supabase user UUID, never email or display name; call reset on logout.
- Start with manual event capture only. Do not enable broad autocapture or session replay until a separate privacy review and consent decision.
- Keep session recording disabled by default.

### Proposed event taxonomy
| Event | When | Properties |
|---|---|---|
| `app_opened` | App boot completed | app_version, build_channel |
| `auth_completed` | Successful sign-in or sign-up | auth_method, result |
| `campaign_list_viewed` | Campaign dashboard loaded | campaign_count |
| `campaign_opened` | A saved campaign is opened | scenario_key, tick_index |
| `historical_readiness_viewed` | Readiness panel rendered | release_count, approved_source_count |
| `historical_map_empty_state` | No published 1936 release exists | scenario_key |
| `historical_map_render_failed` | Renderer reports a recoverable failure | error_code, renderer_version |
| `campaign_save_failed` | Atomic save fails | error_code, retryable |
| `simulation_tick_committed` | Server confirms a monthly tick | scenario_key, tick_index |

Never send passwords, auth tokens, raw email addresses, user-entered text, full GeoJSON, or private campaign contents as event properties.

### Verification
1. Build and deploy with environment variables configured.
2. Open the app in a normal browser and complete one safe action.
3. Confirm the expected event appears in PostHog Activity → Events.
4. Only then mark instrumentation active.

## 3. Historical GIS production pipeline

Recommended toolchain: QGIS + GDAL/OGR + PostGIS.

1. Acquire the original source archive and preserve it unchanged.
2. Record provider, DOI/URL, license, download date, source vintage, temporal coverage and SHA-256.
3. Inspect archive contents and per-file licensing.
4. Normalize geometry to WGS84 (EPSG:4326) without changing source geometry silently.
5. Validate Polygon/MultiPolygon topology, closure, invalid rings, duplicates and self-intersections.
6. Check administrative level, stable identifiers, parent/owner links and date validity.
7. Record any reconstruction or generalization as explicit precision metadata.
8. Import only as candidate records; do not publish automatically.
9. Human-review source attribution, topology, temporal evidence and redistribution rights.
10. Publish a new immutable scenario release only after all release gates pass.

### Source status
- France TRF-GIS: high-priority annual candidate; actual 1936 files still require download, hash and geometry review.
- Italy Istat: 1936 census-date provincial candidate; reconstructed/statistical geography must retain its uncertainty label.
- No source is currently approved as a complete Europe-wide 1936 province layer.
- No actual 1936 boundary file has been imported into production Supabase.

## 4. Current implementation constraints
- The live renderer consumes published, validated scenario geometry only.
- Campaign creation remains disabled until the 1936 geography release is ready.
- Supabase/PostGIS contains the schema and import controls, not a populated production historical map.
- Any new test or analytics code must preserve the above constraints.
