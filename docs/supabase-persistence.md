# Supabase campaign persistence

## Purpose

Supabase stores campaign progress; the deterministic simulation engine remains authoritative for calculating world state. Model output must never write the world snapshot directly.

## Tables and access boundary

- `campaigns`: owner, scenario, simulation date, current tick, last completed tick and status.
- `campaign_events`: ordered event log, per-campaign sequence number and idempotency key.
- `campaign_snapshots`: versioned JSON world snapshots and a caller-supplied state checksum.

All three tables have Row Level Security enabled.

- `anon` has no direct table privileges.
- `authenticated` can read owned campaigns and create an initial campaign only; the insert policy fixes the initial scenario, date, tick, status and title length.
- `authenticated` can read owned events and snapshots, but has no direct insert, update or delete privileges on either history table.
- Authenticated users cannot directly update or delete campaign rows. Progress is advanced only by the atomic tick RPC.

Migration `20270101202448_least_privilege_campaign_table_grants` applies the base least-privilege grants. Migration `20270101203230_close_direct_campaign_history_writes` removes direct history writes, constrains campaign creation, and makes the tick RPC the only application write path for campaign progress. Migration `20270101203356_hide_privileged_campaign_commit` moves the SECURITY DEFINER implementation into the non-public `private` schema and leaves only a SECURITY INVOKER wrapper in `public`, eliminating the Supabase linter warning for an exposed privileged function. Migration `20270101203522_versioned_campaign_snapshots` requires world-state schema version 2, stores it in `campaign_snapshots.state_version`, and verifies the entire snapshot on an idempotent retry.

## Atomic monthly commit

Migration `20270101201943_atomic_campaign_tick_commit` adds:

`public.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text)`

The public `commit_campaign_tick` entry point is SECURITY INVOKER. It delegates to `private.commit_campaign_tick`, the only SECURITY DEFINER implementation; that helper is owned by the database migration owner, has an empty `search_path`, and references tables with schema-qualified names. The private schema is not part of the exposed REST schema. The helper is executable by authenticated users only. Before writing, it checks `auth.uid()`, locks the campaign row, and verifies the caller owns the campaign. It rejects inactive campaigns, stale tick numbers, invalid calendar transitions, unsupported snapshot schema versions, mismatched snapshots and malformed event batches.

Migration `20270101202908_harden_campaign_tick_replay_checks` requires each event payload to carry the same tick/date as the batch. A retry succeeds only when the commit key, expected tick, date, snapshot identity and checksum all match the original committed tick, including retries after later ticks have been committed.

The helper writes the event batch, a snapshot tagged with the state's `schemaVersion`, and a commit marker, then advances the campaign cursor in one database transaction. Any failure rolls the entire transaction back. A retry also compares the stored JSON snapshot itself against the retry payload.

## Client boundary

`src/persistence/supabaseCampaignStore.ts` defines a narrow RPC adapter. It validates tick/date/event consistency before sending the request and validates the response. It accepts a Supabase-compatible RPC client without hard-coupling the deterministic engine to an SDK package.

## Important limits

- No user authentication screens or live Supabase browser client are wired yet.
- The checksum is supplied by the caller; PostgreSQL stores and compares it but does not calculate the cryptographic digest.
- The RPC and grants have been installed and inspected. End-to-end writes under a real authenticated campaign owner still need integration testing.
- Campaign snapshots are JSON world-state payloads, not an independently verified historical dataset.


## Historical GIS import boundary

Migration 20270101213924_secure_historical_geojson_import_rpc adds an atomic import function.

- The public RPC wrapper is SECURITY INVOKER and executable only by service_role.
- Its implementation lives in the non-public private schema as SECURITY DEFINER with an empty search_path.
- The Edge Function import-historical-geojson requires a valid JWT and app_metadata.historical_data_importer=true.
- The Edge Function uses the service-role secret only in the server runtime; it never exposes it to the browser or repository.
- It checks the source registry, commercial permission, source years, checksum and attribution before importing.
- Imports are limited to 5 MiB and 250 features per batch. Duplicate entity/source feature keys and unsupported temporal or geometry metadata are rejected.
- Database writes are transactional: a failed feature rolls back the batch.
- Imported entities and boundaries are assigned review_status=candidate. A separate reviewer must verify them before they can be included in a published release.
- The browser roles anon and authenticated cannot execute the import RPC.

To authorize a trusted data reviewer, an administrator must set the app_metadata claim historical_data_importer=true for that Auth user. This is server-controlled metadata and must never be accepted from user-editable metadata or a browser form.
