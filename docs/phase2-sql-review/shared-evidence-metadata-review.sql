-- D9-A3 review only: attachment metadata, not Storage configuration or migration.
-- No file access granted. No private account or ledger references.
create table public.investlab_shared_evidence_review (
 id uuid primary key,
 entry_id uuid not null references public.investlab_shared_research_entries(id) on delete restrict,
 author_id uuid not null default auth.uid(),
 label text not null default '' check(length(label)<=160),
 observed_date date not null check(observed_date>=date '1990-01-01'),
 kind text not null check(kind in ('url','file','ai_exchange')),
 source_url text,
 file_name text,
 mime text,
 byte_size integer,
 sha256 text,
 question text,
 answer text,
 created_at timestamptz not null default clock_timestamp(),
 check(
  (kind='url' and source_url is not null and length(source_url)<=2048 and source_url ~ '^https://[A-Za-z0-9.-]+/[^#[:space:]]*$'
   and (position('?' in source_url)=0 or source_url ~ '^https://www[.]youtube[.]com/watch[?]v=[A-Za-z0-9_-]{11}$')
   and file_name is null and mime is null and byte_size is null and sha256 is null and question is null and answer is null)
  or
  (kind='file' and source_url is null and file_name is not null and length(file_name) between 1 and 180
   and file_name !~ '[\\/[:cntrl:]]' and mime is not null and mime in ('application/pdf','image/jpeg','image/png','image/webp')
   and byte_size is not null and byte_size between 1 and 10485760 and sha256 is not null and sha256 ~ '^[a-f0-9]{64}$'
   and question is null and answer is null)
  or
  (kind='ai_exchange' and source_url is null and file_name is null and mime is null and byte_size is null and sha256 is null
   and question is not null and length(btrim(question)) between 1 and 10000 and length(question)<=10000
   and answer is not null and length(btrim(answer)) between 1 and 30000 and length(answer)<=30000)
 )
);
create index shared_evidence_entry_idx on public.investlab_shared_evidence_review(entry_id,created_at,id);
create unique index shared_evidence_url_unique on public.investlab_shared_evidence_review(entry_id,source_url) where kind='url';
create unique index shared_evidence_digest_unique on public.investlab_shared_evidence_review(entry_id,sha256) where kind='file';
alter table public.investlab_shared_evidence_review enable row level security;
alter table public.investlab_shared_evidence_review force row level security;
revoke all on public.investlab_shared_evidence_review from public,anon,authenticated,service_role;
-- File metadata remains visible to its author only until a trusted verification workflow exists.
grant select on public.investlab_shared_evidence_review to authenticated;
create policy shared_evidence_read on public.investlab_shared_evidence_review for select to authenticated using (
 (select auth.uid()) is not null and (select investlab_members_private.active_member_session())
 and (kind<>'file' or author_id=(select auth.uid()))
 and exists(select 1 from public.investlab_shared_research_entries e where e.id=entry_id)
);
-- Intentionally no browser INSERT/UPDATE/DELETE, no bucket, no signed links, no privileged RPC.
-- Next: reviewed writer with explicit consent, transactional per-entry quotas, immutable request replay,
-- canonical URL validation, trusted digest and malware/format checks before any binary publication.
