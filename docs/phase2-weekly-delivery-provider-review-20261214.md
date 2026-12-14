# D9-E3 weekly delivery provider review — 2026-12-14
Status: planning only; no account, DNS, provider credentials, scheduler, worker grant, delivery, DB migration or TEST deployment.
## Capacity and provider candidates
Pilot up to six recipients, one report per week: 24–30 intended emails per month (four/five weekly sends); even a conservative two-attempt ceiling is 48–60 requests. Provider quotas are not spend authorization.
- Resend: published Free 3,000 emails/month and 100/day; verified sending domain required for normal recipient delivery. Email API idempotency key protection for 24 hours. Prefer as first technical candidate if an authorized domain is already available. No domain purchase or DNS change approved.
  - https://resend.com/pricing
  - https://resend.com/agents
  - https://resend.com/features/email-api
- Brevo: published Free 300 sends/day; account/sender activation, authentication and deliverability requirements still apply. Current batch documentation describes duplicate-key handling within 30 minutes; verify the exact endpoint before relying on it (older changelog mentions 15 minutes). Avoid batch recipients for Pilot; evaluate one recipient per request.
  - https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan
  - https://help.brevo.com/hc/en-us/articles/17286219877778-FAQs-About-domain-authentication-Brevo-code-DKIM-DMARC
  - https://developers.brevo.com/docs/heterogenous-versions-batch-emails
- Official Supabase Cron/Edge Function docs support scheduled server-side invocation and protected secrets; do not expose provider credentials or secret keys in GitHub Pages.
  - https://supabase.com/docs/guides/cron
  - https://supabase.com/docs/guides/functions/schedule-functions
## Recommended design for later approval
Keep GitHub Pages + Supabase; no Vercel. Browser performs consent/settings and report preview only. Private server worker uses one verified recipient, fresh membership/consent and exact immutable weekly payload, and a deterministic per-user/week idempotency key. No automatic retry of unknown provider outcome, even within provider TTL. Delivery API acceptance is distinct from recipient delivery. Reconcile authenticated provider response/event; record unknown outcome, no duplicate sends. Keep no provider secret in repo, no bulk To/CC, no individual ledger/positions or personal research exports. Prefer common report summary and authenticated application link instead of private information. Explicit opt-in and easy opt-out; minimize external data retention; inspect terms, privacy and data location, noncommercial sending policy and sender requirements at activation.
## Required approval / release gates
1. Confirm intended Korean weekday/time, catch-up window, approved sending domain/address and provider (including any domain cost). No charge or signup initiated.
2. Verify membership authority from actual private member registry and verified recipient source; ensure unsubscribe/opt-out race semantics, and no deliverable addresses in client storage.
3. Full trusted ingestion validates JS canonical contentHash and DB UTF-8 byte hash; immutable latest report, actual source verification, fresh review and database authorization. Current isolated fixture only binds bytes and metadata; synthetic member gate is not real member authority.
4. Isolated provider simulation, concurrent reservation/claim, signed callback/reconciliation and uncertain-result recovery before any test send. External delivery cannot be atomic with DB opt-out; define last authorized decision boundary and policy.
5. Explicit user approval before actual Supabase migration, worker/cron deployment, secrets, real test recipient or TEST activation. Keep mail disabled until approved.
