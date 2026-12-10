-- REVIEW ONLY: disposable PostgreSQL fixture, never apply to existing Supabase without approval.
begin;
create table public.investlab_kc_members_v1(
 user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.investlab_kc_notes_v1(
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 note_id uuid not null default gen_random_uuid(),
 note_slot smallint not null check(note_slot between 1 and 100),
 created_at timestamptz not null default now(),
 primary key(owner_id,note_id), unique(owner_id,note_slot)
);
create table public.investlab_kc_versions_v1(
 owner_id uuid not null default auth.uid(),
 note_id uuid not null,
 version smallint not null check(version between 1 and 100),
 version_slot smallint not null check(version_slot between 1 and 100),
 previous_version smallint generated always as (case when version>1 then (version-1)::smallint else null end) stored,
 created_at timestamptz not null default now(),
 kind text not null check(kind in ('news','video','post','idea','question','ai_response','research_note')),
 topic text not null check(topic in ('liquidity','rates','credit','earnings','market','technology','other')),
 tickers text[] not null default '{}' check(cardinality(tickers)<=8 and array_position(tickers,null) is null and tickers <@ array['NDX','SPX','MSFT','GOOGL','AMZN','META','TSLA','SPCX']::text[]),
 title text not null check(char_length(title)<=160 and char_length(btrim(title))>=1),
 body text not null check(char_length(body)<=5000 and char_length(btrim(body))>=1),
 source_url text not null default '' check(char_length(source_url)<=2048 and (source_url='' or source_url ~ '^https://[^[:space:]]+$')),
 author text not null default '' check(char_length(author)<=120),
 published_date date, observed_date date, expires_date date,
 evidence text not null default '' check(char_length(evidence)<=2000),
 counterargument text not null default '' check(char_length(counterargument)<=2000),
 related_note_id uuid, related_version smallint, request_id uuid,
 review_status text generated always as ('unverified'::text) stored,
 model_eligible boolean generated always as (false) stored,
 primary key(owner_id,note_id,version), unique(owner_id,version_slot),
 foreign key(owner_id,note_id) references public.investlab_kc_notes_v1(owner_id,note_id) on delete cascade,
 foreign key(owner_id,note_id,previous_version) references public.investlab_kc_versions_v1(owner_id,note_id,version) on delete cascade,
 foreign key(owner_id,related_note_id,related_version) references public.investlab_kc_versions_v1(owner_id,note_id,version) deferrable initially deferred,
 check(expires_date is null or published_date is null or expires_date>=published_date),
 check((related_note_id is null and related_version is null and request_id is null) or
       (related_note_id is not null and related_note_id<>note_id and related_version is not null and request_id is not null and kind='ai_response'))
);
create table public.investlab_kc_shares_v1(
 owner_id uuid not null default auth.uid() references public.investlab_kc_members_v1(user_id) on delete cascade,
 recipient_id uuid not null references public.investlab_kc_members_v1(user_id) on delete cascade,
 note_id uuid not null,
 version smallint not null,
 share_slot smallint not null check(share_slot between 1 and 500),
 created_at timestamptz not null default now(),
 title text not null check(char_length(title)<=160 and char_length(btrim(title))>=1),
 summary text not null check(char_length(summary)<=2000 and char_length(btrim(summary))>=1),
 topic text not null check(topic in ('liquidity','rates','credit','earnings','market','technology','other')),
 tickers text[] not null default '{}' check(cardinality(tickers)<=8 and array_position(tickers,null) is null and tickers <@ array['NDX','SPX','MSFT','GOOGL','AMZN','META','TSLA','SPCX']::text[]),
 review_status text generated always as ('unverified'::text) stored,
 model_eligible boolean generated always as (false) stored,
 primary key(owner_id,note_id,version,recipient_id), unique(owner_id,share_slot),
 foreign key(owner_id,note_id,version) references public.investlab_kc_versions_v1(owner_id,note_id,version) on delete cascade,
 check(owner_id<>recipient_id)
);
create index investlab_kc_shares_recipient_idx on public.investlab_kc_shares_v1(recipient_id);
-- Explicit grants only. No client enrollment, service role, UPDATE, private version DELETE or anonymous access.
alter table public.investlab_kc_members_v1 enable row level security;
alter table public.investlab_kc_members_v1 force row level security;
revoke all on public.investlab_kc_members_v1 from public,anon,authenticated,service_role;
grant select on public.investlab_kc_members_v1 to authenticated;
alter table public.investlab_kc_notes_v1 enable row level security;
alter table public.investlab_kc_notes_v1 force row level security;
revoke all on public.investlab_kc_notes_v1 from public,anon,authenticated,service_role;
grant select on public.investlab_kc_notes_v1 to authenticated;
alter table public.investlab_kc_versions_v1 enable row level security;
alter table public.investlab_kc_versions_v1 force row level security;
revoke all on public.investlab_kc_versions_v1 from public,anon,authenticated,service_role;
grant select on public.investlab_kc_versions_v1 to authenticated;
alter table public.investlab_kc_shares_v1 enable row level security;
alter table public.investlab_kc_shares_v1 force row level security;
revoke all on public.investlab_kc_shares_v1 from public,anon,authenticated,service_role;
grant select on public.investlab_kc_shares_v1 to authenticated;
grant insert(note_slot),delete on public.investlab_kc_notes_v1 to authenticated;
grant insert(note_id,version,version_slot,kind,topic,tickers,title,body,source_url,author,published_date,observed_date,expires_date,evidence,counterargument,related_note_id,related_version,request_id) on public.investlab_kc_versions_v1 to authenticated;
grant insert(recipient_id,note_id,version,share_slot,title,summary,topic,tickers),delete on public.investlab_kc_shares_v1 to authenticated;
create policy kc_member_self on public.investlab_kc_members_v1 for select to authenticated
 using (user_id=(select auth.uid()) and (select auth.jwt()->'is_anonymous')='false'::jsonb);
create policy kc_notes_read on public.investlab_kc_notes_v1 for select to authenticated using (owner_id=(select auth.uid()) and exists(select 1 from public.investlab_kc_members_v1 m where m.user_id=(select auth.uid())));
create policy kc_notes_insert on public.investlab_kc_notes_v1 for insert to authenticated with check (owner_id=(select auth.uid()) and exists(select 1 from public.investlab_kc_members_v1 m where m.user_id=(select auth.uid())));
create policy kc_notes_delete on public.investlab_kc_notes_v1 for delete to authenticated using (owner_id=(select auth.uid()) and exists(select 1 from public.investlab_kc_members_v1 m where m.user_id=(select auth.uid())));
create policy kc_versions_read on public.investlab_kc_versions_v1 for select to authenticated using (owner_id=(select auth.uid()) and exists(select 1 from public.investlab_kc_members_v1 m where m.user_id=(select auth.uid())));
create policy kc_versions_insert on public.investlab_kc_versions_v1 for insert to authenticated with check (owner_id=(select auth.uid()) and exists(select 1 from public.investlab_kc_members_v1 m where m.user_id=(select auth.uid())));
create policy kc_shares_read on public.investlab_kc_shares_v1 for select to authenticated using ((owner_id=(select auth.uid()) or recipient_id=(select auth.uid())) and exists(select 1 from public.investlab_kc_members_v1 m where m.user_id=(select auth.uid())));
create policy kc_shares_insert on public.investlab_kc_shares_v1 for insert to authenticated with check (owner_id=(select auth.uid()) and exists(select 1 from public.investlab_kc_members_v1 m where m.user_id=(select auth.uid())));
create policy kc_shares_delete on public.investlab_kc_shares_v1 for delete to authenticated using (owner_id=(select auth.uid()) and exists(select 1 from public.investlab_kc_members_v1 m where m.user_id=(select auth.uid())));
commit;
