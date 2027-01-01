-- Keep the elevated implementation out of PostgREST's public schema.
-- Only the narrow SECURITY INVOKER wrapper remains in public.
create schema if not exists private authorization postgres;
revoke all on schema private from public;
revoke all on schema private from anon;
grant usage on schema private to authenticated;

alter function public.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text)
  set schema private;

revoke all on function private.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text)
  from public;
revoke all on function private.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text)
  from anon;
grant execute on function private.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text)
  to authenticated;

create or replace function public.commit_campaign_tick(
  p_campaign_id uuid,
  p_expected_tick integer,
  p_next_date date,
  p_commit_key text,
  p_events jsonb,
  p_snapshot jsonb,
  p_checksum text
)
returns jsonb
language sql
security invoker
set search_path = ''
as $wrapper$
  select private.commit_campaign_tick(
    p_campaign_id,
    p_expected_tick,
    p_next_date,
    p_commit_key,
    p_events,
    p_snapshot,
    p_checksum
  );
$wrapper$;

revoke all on function public.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text)
  from public;
revoke all on function public.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text)
  from anon;
grant execute on function public.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text)
  to authenticated;
