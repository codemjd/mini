-- Only the atomic tick RPC may write campaign history or advance a campaign.
-- The SECURITY DEFINER function is narrowly scoped, owner-checked, and uses an
-- empty search_path with fully-qualified table references.

drop policy if exists "owners manage their campaigns" on public.campaigns;
drop policy if exists "owners create initial campaigns" on public.campaigns;
drop policy if exists "owners read their campaigns" on public.campaigns;
create policy "owners read their campaigns"
  on public.campaigns
  for select
  to authenticated
  using (owner_id = (select auth.uid()));
create policy "owners create initial campaigns"
  on public.campaigns
  for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and scenario_key = 'europe_1936'
    and current_sim_date = date '1936-01-01'
    and current_tick = 0
    and last_completed_tick = 0
    and status = 'active'
    and length(btrim(title)) between 1 and 100
  );

drop policy if exists "owners append campaign events" on public.campaign_events;
drop policy if exists "owners append campaign snapshots" on public.campaign_snapshots;

revoke all on table public.campaigns from anon;
revoke all on table public.campaign_events from anon;
revoke all on table public.campaign_snapshots from anon;

revoke all on table public.campaigns from authenticated;
revoke all on table public.campaign_events from authenticated;
revoke all on table public.campaign_snapshots from authenticated;

grant select, insert on table public.campaigns to authenticated;
grant select on table public.campaign_events to authenticated;
grant select on table public.campaign_snapshots to authenticated;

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
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_campaign public.campaigns%rowtype;
  v_next_tick integer;
  v_expected_date date;
  v_sequence bigint;
  v_event jsonb;
  v_event_key text;
  v_event_type text;
  v_payload jsonb;
  v_existing_checksum text;
  v_existing_date text;
  v_existing_tick integer;
  v_event_count integer := 0;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;

  if p_campaign_id is null
     or p_expected_tick is null or p_expected_tick < 0 or p_expected_tick >= 2147483647
     or p_next_date is null
     or p_commit_key is null or length(btrim(p_commit_key)) not between 1 and 200
     or p_events is null or jsonb_typeof(p_events) <> 'array'
     or jsonb_array_length(p_events) > 100
     or p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object'
     or p_checksum is null or length(btrim(p_checksum)) not between 1 and 200 then
    raise exception 'invalid_tick_commit_input' using errcode = '22023';
  end if;

  select *
    into v_campaign
    from public.campaigns
   where id = p_campaign_id
   for update;

  if not found or v_campaign.owner_id <> auth.uid() then
    raise exception 'campaign_not_found_or_not_owned' using errcode = '42501';
  end if;

  select payload ->> 'checksum', payload ->> 'date', tick_index
    into v_existing_checksum, v_existing_date, v_existing_tick
    from public.campaign_events
   where campaign_id = p_campaign_id
     and idempotency_key = p_commit_key
     and event_type = 'simulation.tick_committed';

  if found then
    if v_existing_checksum is distinct from p_checksum
       or v_existing_date is distinct from p_next_date::text
       or v_existing_tick <> p_expected_tick + 1
       or p_snapshot ->> 'tick' is distinct from v_existing_tick::text
       or p_snapshot ->> 'date' is distinct from v_existing_date then
      raise exception 'idempotency_key_reused_with_different_commit'
        using errcode = '23505';
    end if;
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'tick', v_existing_tick,
      'date', v_existing_date
    );
  end if;

  if v_campaign.status <> 'active' then
    raise exception 'campaign_not_active' using errcode = '55000';
  end if;

  if v_campaign.current_tick <> p_expected_tick then
    raise exception 'tick_conflict' using errcode = '40001';
  end if;

  v_next_tick := v_campaign.current_tick + 1;
  v_expected_date := (v_campaign.current_sim_date + interval '1 month')::date;

  if p_next_date <> v_expected_date then
    raise exception 'invalid_next_simulation_date' using errcode = '22023';
  end if;

  if p_snapshot ->> 'tick' is distinct from v_next_tick::text
     or p_snapshot ->> 'date' is distinct from p_next_date::text then
    raise exception 'snapshot_tick_or_date_mismatch' using errcode = '22023';
  end if;

  if exists (
    select 1
      from public.campaign_snapshots
     where campaign_id = p_campaign_id
       and tick_index = v_next_tick
  ) then
    raise exception 'snapshot_already_exists_for_tick' using errcode = '23505';
  end if;

  select coalesce(max(sequence_no), 0) + 1
    into v_sequence
    from public.campaign_events
   where campaign_id = p_campaign_id;

  for v_event in
    select value from jsonb_array_elements(p_events)
  loop
    v_event_key := v_event ->> 'idempotency_key';
    v_event_type := v_event ->> 'event_type';
    v_payload := coalesce(v_event -> 'payload', '{}'::jsonb);

    if v_event_key is null
       or length(btrim(v_event_key)) not between 1 and 200
       or v_event_type is null
       or length(btrim(v_event_type)) not between 1 and 120
       or v_event_type = 'simulation.tick_committed'
       or jsonb_typeof(v_payload) <> 'object'
       or v_payload ->> 'event_tick' is distinct from v_next_tick::text
       or v_payload ->> 'event_date' is distinct from p_next_date::text then
      raise exception 'invalid_event_in_tick_commit' using errcode = '22023';
    end if;

    insert into public.campaign_events (
      campaign_id, tick_index, sequence_no, event_type, payload, idempotency_key
    ) values (
      p_campaign_id, v_next_tick, v_sequence, v_event_type, v_payload, v_event_key
    );

    v_sequence := v_sequence + 1;
    v_event_count := v_event_count + 1;
  end loop;

  insert into public.campaign_snapshots (
    campaign_id, tick_index, state_version, state, checksum
  ) values (
    p_campaign_id, v_next_tick, 1, p_snapshot, p_checksum
  );

  insert into public.campaign_events (
    campaign_id, tick_index, sequence_no, event_type, payload, idempotency_key
  ) values (
    p_campaign_id,
    v_next_tick,
    v_sequence,
    'simulation.tick_committed',
    jsonb_build_object(
      'checksum', p_checksum,
      'date', p_next_date,
      'event_count', v_event_count
    ),
    p_commit_key
  );

  update public.campaigns
     set current_sim_date = p_next_date,
         current_tick = v_next_tick,
         last_completed_tick = v_next_tick,
         updated_at = now()
   where id = p_campaign_id;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'tick', v_next_tick,
    'date', p_next_date,
    'event_count', v_event_count
  );
end;
$function$;

revoke all on function public.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text) from public;
revoke all on function public.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text) from anon;
grant execute on function public.commit_campaign_tick(uuid, integer, date, text, jsonb, jsonb, text) to authenticated;
