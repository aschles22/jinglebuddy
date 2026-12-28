# JingleBuddy Data Inventory

- Status: **PROPOSED** — kickoff document for SEC-001 (Issue #44). Not a legal determination.
- Date: 2026-12-28
- Owner: CTO role (GitHub Copilot). CEO approval required before any real persistence, auth, or child data.
- Policy: follow [`governance/AI-RECOMMENDATION-EXPORT-POLICY.md`](../../governance/AI-RECOMMENDATION-EXPORT-POLICY.md). All retention proposals are PROPOSED until counsel review and CEO approval.

## Purpose

Field-by-field and vendor-by-vendor record of every category of data the product holds or will hold, with purpose, storage, retention, legal-basis question, and deletion path. Per `AGENTS.md` section 10, this must exist **before** real persistence is introduced.

## Ground rule

Only adults register and own accounts. Child profiles use non-identifying nicknames, cartoon avatars, and points. **No child emails, passwords, real names, birth dates, photos, or voice recordings in the initial product.** Any future field violating this rule requires security review plus CEO approval before implementation.

## Part A — Currently held by the local prototype (in-memory only, no persistence)

| Field | Origin | Purpose | Storage today | Retention proposal | Deletion path |
| --- | --- | --- | --- | --- | --- |
| Parent display name (`parentName`) | `lib/mock-household.ts` — fictional "Jordan Demo" | Prototype UI realism | Browser memory / source fixtures only | N/A (never persisted) | N/A |
| Child nickname | `lib/mock-household.ts` — fictional | Kid Mode display | Browser memory only | N/A (never persisted) | N/A |
| Child avatar choice | `lib/mock-household.ts` — fictional | Kid Mode display | Browser memory only | N/A (never persisted) | N/A |
| Parent PIN | `components/parent-gate.tsx` — hardcoded `1234`, visible on purpose | Interface gate mock only | Source code | N/A; **must be replaced by hashed, rate-limited server-side auth before any real use** | N/A |
| Mission state, point ledger, unlocked zones | `lib/mission-loop.ts` — pure functions | Prototype logic | Client memory; lost on reload | N/A (never persisted) | N/A |

**Assessment:** the current prototype stores nothing durable and collects nothing from real users. No third-party scripts, analytics, or fonts beyond Next.js Google Font self-hosting are in play on the landing page. This is the clean baseline to protect.

## Part B — Planned categories (PROPOSED, not approved)

| Category | Expected fields | Purpose | Planned storage | Retention proposal | Legal basis question (for counsel) | Deletion path |
| --- | --- | --- | --- | --- | --- | --- |
| Parent account | email, password/credential, household id | Auth, billing, account recovery | Supabase Auth (parent-only) | Account lifetime; delete on request | GDPR lawful basis for account data; COPPA applicability despite adult-only registration | Account deletion → cascade |
| Child profile (non-identifying) | nickname, avatar, points | Kid Mode, progression | App DB, linked to household only | Season + 60 days proposed (see wipe review below) | Does a non-identifying nickname still create a COPPA/GDPR-K obligation? | Parent-triggered profile deletion |
| Mission records | title, note, points, status, child ref, timestamps | Core loop | App DB (RLS household isolation) | Same as season wipe proposal | Retention vs tax/payment record interaction | Cascade delete or season wipe |
| Point ledger / grants | missionId, childId, points, date | Zone unlocks | App DB (append-only proposed) | Season wipe; immutable audit copy question | Is an append-only ledger a retention obligation? | Wipe schedule |
| Share links | random token, scope, expiry, revocation flag | Relative wishlist access | App DB | Expire automatically (propose ≤ season end + 30d) | Data shared with third parties (relatives) — notice/consent question | Revoke + expire |
| Parent IP / device / session identifiers | IP, user agent, session token | Security, abuse prevention | Hosting/Supabase logs | Propose ≤ 30 days raw logs | Legitimate interest assessment; EU hosting question | Log rotation |
| Payments | Stripe customer id, transaction refs; **no card data stored by us** | Revenue | Stripe (vendor) | Per Stripe/tax law | Stripe as processor; DPA review | Stripe deletion requests |
| Support artifacts | emails, screenshots parent volunteers | Support | Email/provider TBD | Propose 12 months | Vendor inventory needed | Delete on request |
| Analytics (if any) | privacy-minimized, parent-facing | Product metrics | TBD (evaluation pending) | TBD | Cookie/consent rules per jurisdiction | N/A until chosen |
| Backups | DB snapshots | Disaster recovery | Hosting TBD | Propose ≤ 35 days rolling | Backups must honor deletion (test restore) | Documented restore+purge runbook |

## Vendor inventory (to complete as vendors are selected)

| Vendor | Role | Data processed | DPA / terms reviewed? | Status |
| --- | --- | --- | --- | --- |
| GitHub (aschles22/jinglebuddy) | Source control, public repo | Developer identity, issue content | Public platform terms | In use |
| Vercel or Cloudflare (TBD) | Hosting | Requests, IPs, logs | **NOT REVIEWED** | Open question |
| Supabase (TBD) | DB, Auth | Parent accounts, mission data | **NOT REVIEWED** | Open question |
| Stripe (TBD) | Payments | Payment data (adult-only) | **NOT REVIEWED** | Open question |

## Open questions requiring qualified counsel (do not answer in-repo)

1. COPPA applicability given adult-only registration and non-identifying child profiles.
2. GDPR-K / UK / Australian obligations for the child profile category.
3. A 60-day post-Christmas wipe vs statutory retention, tax/payment records, backups, and service logs.
4. Consent/notice text for parent accounts and relative share links.
5. Whether relative-visible share links constitute third-party disclosure requiring notice.

## Change control

Update this inventory whenever a new field, vendor, or data flow is proposed. Material additions require security review plus CEO approval per `AGENTS.md` decision authority rules.