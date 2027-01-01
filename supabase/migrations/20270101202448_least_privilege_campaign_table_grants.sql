-- Restrict campaign persistence table grants to the operations used by
-- authenticated campaign owners and the atomic tick RPC.
revoke all on table public.campaigns from anon;
revoke all on table public.campaign_events from anon;
revoke all on table public.campaign_snapshots from anon;

revoke all on table public.campaigns from authenticated;
revoke all on table public.campaign_events from authenticated;
revoke all on table public.campaign_snapshots from authenticated;

grant select, insert, update on table public.campaigns to authenticated;
grant select, insert on table public.campaign_events to authenticated;
grant select, insert on table public.campaign_snapshots to authenticated;
