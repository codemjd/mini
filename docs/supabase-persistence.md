# Supabase campaign persistence

## Purpose

Supabase stores campaign progress; the deterministic simulation engine remains authoritative for calculating world state. Model output must never write the world snapshot directly.

## Tables

- `campaigns`: owner, scenario, simulation date, current tick, last completed tick and status.
- `campaign_events`: ordered event log, per-campaign sequence number and idempotency key.
- `campaign_snapshots`: versioned JSON world snapshots and a caller-supplied state checksum.

All three tables have Row Level Security enabled. Campaign ownership is enforced through the existing owner policies. Migration `20270101202448_least_privilege_campaign_table_grants` removes all direct table privileges from `anon`; authenticated users receive only SELECT/INSERT/UPDATE on campaigns and SELECT/INSERT on events and snapshots. Migration `20270101202448_least_privilege_campaign_table_grants` removes all direct table privileges from `anon`; authenticated users receive only SELECT/INSERT/UPDATE on campaigns and SELECT/INSERT on events and snapshots. Append-oriented records cannot be changed or deleted through table grants.

## Atomic monthly commit

Migration `20270101201943_atomic_campaign_tick_commit` adds:

`public.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text)`

The function runs as SECURITY INVOKER, has an empty search_path, and is executable by authenticated users only. It locks the campaign row, checks ownership and expected tick, requires the next calendar month, appends the event batch, inserts the corresponding snapshot and commit marker, and advances the campaign cursor in the same transaction.

A retry with the same commit key, tick, date, snapshot identity and checksum returns an idempotent success, including retries after later ticks have been committed. Reusing the key with a different commit fails. The later hardening migration `20270101202908_harden_campaign_tick_replay_checks` also requires each event payload to carry the same tick/date as the batch. Conflicting tick numbers and snapshot tick/date mismatches fail before the cursor advances.

## Client boundary

`src/persistence/supabaseCampaignStore.ts` defines a narrow RPC adapter. It validates tick/date/event consistency before sending the request and validates the response. It accepts a Supabase-compatible RPC client without hard-coupling the deterministic engine to an SDK package.

## Important limits

- No user authentication screens or live Supabase browser client are wired yet.
- The checksum is supplied by the caller; this migration stores and compares it but does not calculate a cryptographic digest inside PostgreSQL.
- The RPC has been installed and its role grants verified. End-to-end writes under a real authenticated campaign owner still need integration testing.
- Campaign snapshots are JSON state payloads, not an independently verified historical dataset.
