# Sign-in, device and session architecture: working brief

Snapshot date: 2026-12-29 · Tracking issue: #52 · Owner: Aaron (founder)

## Working instructions

- Work through unresolved questions one at a time. Aaron is the founder and final decision-maker.
- Separate approved decisions, proposals, and unresolved questions. A recommendation is not approval.
- Verify vendor behaviour against current official documentation before making implementation claims.
- Do not give legal determinations; identify questions for qualified counsel.
- Never put secrets or real household or child data in prompts or files. The repository is public.
- This is an architecture/research brief. **It does not authorize production authentication, database schema, RLS, cookie/session code, dependencies, provider configuration, or real household/child data.**
- Follow `AGENTS.md`. If code is later separately authorized, read the installed Next.js documentation before proposing code structure.

## 1. Current project state

**Stage:** local prototype with fictional data. Not deployed for public use and not approved for launch.

**Stack:** Next.js 16.5.3 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, Vitest, Playwright, GitHub Actions. No database, backend API, or auth library in the prototype.

| Route | What it does | Access today |
| --- | --- | --- |
| `/` | Two-gift homepage: For Grown-Ups, Kid Mode | Open |
| `/kid` | Child picker, that child's missions, North Pole map | Open |
| `/parent` | PIN screen, then parent dashboard | Client-side PIN `1234` |
| `/faq` | Help for grown-ups | Open |

**Not real security:** role checks run in the browser and can be bypassed. There is no identity, server authorization, or cross-device sync. Prototype progress is stored in browser localStorage under `jinglebuddy.prototype.v1`; there are no production cookies.

## 2. Approved architecture and product decisions

All decisions below are **design direction only**. They do not authorize implementation.

1. **Adult-only accounts:** only adults have accounts. Children have non-identifying profiles, not login identities, email accounts, or independent sessions.
2. **Provider and parent sign-in:** Supabase Auth with Postgres is the selected provider direction. Parents sign in using an emailed **magic link**. No child-originated sign-in. Actual project creation/configuration, provider settings, email delivery setup, schema and RLS remain unimplemented and require a separate scoped implementation approval.
3. **Device scope:** support both shared family devices and child-owned devices. Every device must be paired to the household by an authenticated adult. A child cannot create an account or independently pair a device. Parents need a device inventory and individual revocation.
4. **Unlinked device:** a visitor tapping Kid Mode on an unlinked device sees “Ask a grown-up to set this up.” An adult must authenticate and complete pairing.
5. **Linked device:** Kid Mode opens to the child picker. This does not make the child an authenticated user or grant parent privileges.
6. **Parent capabilities:** adult-only operations require a valid adult session and server-side authorization. Leaving Kid Mode / entering parent capabilities requires adult re-authentication using the separately designed parent PIN flow; PIN storage, attempt controls and exact prompting rules remain unresolved under Q9.
7. **Household membership:** parents in the same household have equal administrative permissions initially; no owner/admin hierarchy or granular caregiver roles in the first version. Guests are a separate future, view-only concept.
8. **Session and device-link lifecycle (Q2, approved by Aaron, 2026-12-29):**

   | Control | Approved policy target |
   | --- | --- |
   | Adult access token | Short-lived; target one-hour lifetime |
   | Adult session refresh | Rotating refresh/session credentials |
   | Adult inactivity limit | 12 hours |
   | Adult absolute maximum | 7 days |
   | Household-device link | Separate opaque, server-validated device credential in a secure, server-set cookie |
   | Device-link rolling expiry | 30 days |
   | Device-link absolute maximum | 90 days, then adult re-pairing |
   | Individual device revocation | Immediate server-side revocation |
   | Cookie cleared | Treat device as unlinked; adult must authenticate and pair again |

   Additional lifecycle rules:
   - The household-device credential is separate from the parent's Supabase refresh token. It must not be a copied refresh token and must not itself grant adult privileges.
   - A current-device sign-out ends adult access. The household-device link may remain valid until separately expired or revoked, allowing Kid Mode to remain available subject to its restricted server-side permissions.
   - “Sign out everywhere” revokes all adult sessions. A still-linked device must not silently recreate or restore adult access.
   - A lost device is blocked after a parent revokes its device credential; the server must check revocation on relevant requests.
   - Cookie expiration in the browser is not sufficient by itself. The server must enforce expiry and revocation.
   - These are approved policy targets, not Supabase defaults and not implemented controls. The exact Supabase session settings, cookie mechanics, credential storage/rotation, and authorization checks need technical design and validation.

## 3. Security and privacy constraints

- Parent-first. No child-facing ads, trackers, social features, chat, or retail links.
- Child profiles use non-identifying nicknames and avatars.
- Never trust client-supplied role, household ID, child ID, or permission assertions.
- Kid Mode must be restricted server-side for every operation, not merely hidden or disabled in the UI.
- Household isolation must be enforced by server authorization and tested database RLS. Service-role credentials must remain server-only.
- Do not place secrets, real family data, child data, or production tokens in this public repository.
- Children's privacy law, consent, notice, retention, and cookie requirements need qualified legal advice before launch.
- Review `docs/compliance/data-inventory.md`, `authorization-threat-model.md`, and `privacy-review-checklist.md` before any production implementation.

## 4. Decision status and unresolved questions

| ID | Status | Decision / remaining work |
| --- | --- | --- |
| Q1 — Device scope and pairing | **APPROVED** | Both shared family and child-owned devices; adult pairing and parent-controlled individual revocation. |
| Q2 — Session/device duration | **APPROVED** | Policy targets and lifecycle behavior are defined in section 2.8. |
| Q3 — Visitor flows | **OPEN** | Define first-time, returning, expired, signed-out, unlinked, linked, and recovery entry flows for parents and children. |
| Q4 — Account/PIN recovery | **OPEN** | Magic-link email access/recovery, changed/lost email, adult verification, parent PIN reset, and protection against child-triggered recovery. |
| Q5 — Privacy and consent | **OPEN — COUNSEL REQUIRED** | Cookie consent/notice, child privacy, parent notice/consent, retention, deletion, jurisdiction and vendor data-flow questions. |
| Q6 — Supabase/Postgres configuration | **PARTIALLY DECIDED** | Supabase Auth + Postgres selected as provider direction. Project/environment setup, plan, region, schema, RLS policy matrix, backups, and operational configuration remain open. |
| Q7 — Parent sign-in method | **APPROVED** | Emailed magic link for adult parent accounts. No child email or child-originated sign-in. |
| Q8 — Kid Mode session restriction | **OPEN** | Define the exact server-side authorization model and how the restricted device credential/mode prevents parent access, including direct API requests and session isolation. |
| Q9 — Parent PIN design | **OPEN** | Server-side hash/storage, rate limits, lockout/abuse controls, re-authentication frequency, reset/recovery, and audit requirements. |

## 5. Visitor-flow outline (approved portions only)

- **First-time parent, unlinked device:** parent chooses For Grown-Ups → requests a magic link to the adult email → completes adult authentication → completes adult-controlled device pairing → enters parent experience. Exact screens, callback handling, and edge cases remain part of Q3 and implementation design.
- **First-time child / unlinked device:** taps Kid Mode → sees “Ask a grown-up to set this up” → cannot self-register or self-pair.
- **Returning child / linked device:** taps Kid Mode → server validates the household-device link and its expiry/revocation → opens child picker in restricted Kid Mode. The server must reject parent-only operations.
- **Returning parent:** requests/completes adult magic-link authentication as needed; adult session is subject to the 12-hour inactivity and seven-day absolute limits. Exact returning-session UX is part of Q3.
- **Cleared cookie / expired or revoked device:** device is treated as unlinked → adult authentication and pairing required before Kid Mode can be used.
- **Lost device:** parent revokes that individual device from another authorized adult session; server rejects the revoked credential.
- **Parent sign-out:** current adult session ends; device link may remain. Sign-out-everywhere revokes all adult sessions and does not silently restore them from the device link.

## 6. Suggested next decisions

Q3 → Q4 → Q8 → Q9 → Q6 remaining configuration details → Q5 counsel review and launch requirements. Revisit dependencies as needed; do not treat this order as implementation authorization.
