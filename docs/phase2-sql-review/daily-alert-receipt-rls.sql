-- Candidate only, NOT an applied migration. 25-79~85.
-- No server-side alert producer or email delivery. Caller must identify important notices
-- before claiming. A unique server date/user makes concurrent popup claims atomic.
create table public.investlab_daily_alert_receipts (
 user_id uuid not null default auth.uid(),
 day_kst date not null default ((statement_timestamp() at time zone 'Asia/Seoul')::date),
 claimed_at timestamptz not null default statement_timestamp(),
 claim_marker boolean not null default true check (claim_marker),
 acknowledged boolean not null default false,
 primary key (user_id,day_kst)
);
alter table public.investlab_daily_alert_receipts enable row level security;
alter table public.investlab_daily_alert_receipts force row level security;
revoke all on public.investlab_daily_alert_receipts from public,anon,authenticated,service_role;
grant select on public.investlab_daily_alert_receipts to authenticated;
grant insert (claim_marker) on public.investlab_daily_alert_receipts to authenticated;
grant update (acknowledged) on public.investlab_daily_alert_receipts to authenticated;
create policy daily_receipt_read_own on public.investlab_daily_alert_receipts
 for select to authenticated using (
  user_id=(select auth.uid()) and (select investlab_members_private.active_member_session())
 );
create policy daily_receipt_claim_own on public.investlab_daily_alert_receipts
 for insert to authenticated with check (
  user_id=(select auth.uid()) and (select investlab_members_private.active_member_session())
  and day_kst=(statement_timestamp() at time zone 'Asia/Seoul')::date and not acknowledged
 );
create policy daily_receipt_ack_own on public.investlab_daily_alert_receipts
 for update to authenticated using (
  user_id=(select auth.uid()) and (select investlab_members_private.active_member_session())
  and day_kst=(statement_timestamp() at time zone 'Asia/Seoul')::date
 ) with check (
  user_id=(select auth.uid()) and (select investlab_members_private.active_member_session())
  and day_kst=(statement_timestamp() at time zone 'Asia/Seoul')::date and acknowledged
 );
create function public.investlab_claim_daily_alert_v1() returns boolean
 language sql security invoker set search_path='' as $$
  with inserted as (
    insert into public.investlab_daily_alert_receipts(claim_marker) values (true)
    on conflict (user_id,day_kst) do nothing returning 1
  )
  select exists(select 1 from inserted)
 $$;
revoke all on function public.investlab_claim_daily_alert_v1() from public,anon,authenticated,service_role;
grant execute on function public.investlab_claim_daily_alert_v1() to authenticated;
-- Receipt is a claim, not proof that a popup was visually rendered.
-- A lost response suppresses duplicates instead of retrying a visual popup.
