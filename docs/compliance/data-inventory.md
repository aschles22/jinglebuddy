# JingleBuddy Data Inventory

- Status: **PROPOSED / IN PROGRESS** — SEC-001, [Issue #44](https://github.com/aschles22/jinglebuddy/issues/44).
- Snapshot reviewed: authenticated parent foundation on `feat/135-authenticated-parent-shell`, 2026-12-30.
- This is a technical planning inventory, not a legal determination or approved retention policy.
- Update this document whenever a field, vendor, storage location, or data flow changes.

## Purpose and guardrails

Record what the current prototype actually handles, what future categories are being considered, where data flows, and the retention/deletion questions that must be resolved before launch.

Only adults are intended to own accounts and settings. Child profiles should remain non-identifying. The product direction excludes child-facing ads, trackers, social features, chat, and retail links. A parent PIN is a server-verified step-up credential after adult sign-in. It is not a login password, and current ordinary parent operations do not yet enforce that step-up.

**Important prototype warning:** the UI accepts mission titles and can persist mission content in browser storage. Do not enter real names, household details, child information, credentials, or other sensitive content into this public prototype. “Fictional sample data” describes the seeded fixtures; it does not technically prevent a visitor from typing real information.

## A. Current prototype data and runtime state

**Persistence distinction:** the original demo mission progress is not merely in-memory. `lib/persist.ts` reads and writes the `jinglebuddy.prototype.v1` browser `localStorage` record. Separately, the authenticated parent foundation now uses Supabase for adult identity/session and household-membership access; that server-backed path is described below and does not turn the legacy demo mission store into production mission persistence. The persisted shape includes `missions[]`, `ledger[]`, `unlocked[]`, `unlockedGate`, and `savedAt`. The `missions[]` schema includes `note`, but the visible parent create/edit UI does not collect it and current create actions leave it blank. `unlocked[]` stores North Pole zone identifiers; `unlockedGate` is written but is not restored as the active parent-gate state. These distinctions describe the reviewed prototype only, not production security or persistence.

### A1. Seeded fixture data

| Field | Source | Purpose | Location / exposure | Current retention | Deletion path |
| --- | --- | --- | --- | --- | --- |
| Household ID (`household.id`) | `lib/mock-household.ts` — `household_demo_01` | Associates demo state in client-side rules | Source fixture bundled to client; copied into in-memory state | Until page/app state ends; source remains in repository | Remove/change fixture in source |
| Parent display name (`parentName`) | `lib/mock-household.ts` — “Jordan Demo” | Demo realism; not currently shown as an account identity | Source fixture bundled to client | Source-controlled; not user-account data | Change/remove fixture |
| Child IDs | `lib/mock-household.ts` — `child-1`, `child-2` | Identifies demo profiles and mission assignment | Source fixture bundled to client; referenced in state and localStorage mission/ledger records | Stored records remain until localStorage is cleared | Start over / clear site data |
| Child nicknames | `lib/mock-household.ts` — “Sparkle Elf”, “Dasher 1” | Child picker and mission display | Source fixture bundled to client | Source-controlled; copied into in-memory state | Change/remove fixture |
| Child avatar keys | `lib/mock-household.ts` — `elf`, `reindeer` | Selects local avatar artwork | Source fixture bundled to client | Source-controlled | Change/remove fixture |
| Parent PIN | Server-side verifier in `private.parent_pins`; UI on authenticated Parent home | Step-up check after adult sign-in; not a login password | PIN entered in the browser is sent only to `/api/parent/pin/*`; verifier stays server-side | Until replaced through trusted-device recovery | Recovery flow or account deletion (deletion not yet implemented) |

### A2. Browser localStorage — actual durable prototype persistence

Source: `lib/persist.ts`; read/written by `components/game.tsx`.

| Stored field | Contents | Purpose | Storage | Retention today | Deletion path |
| --- | --- | --- | --- | --- | --- |
| Storage key | `jinglebuddy.prototype.v1` | Namespaces prototype record | Browser localStorage, per origin/browser profile | Until explicit removal or browser/site data clearing; no expiry | Parent Dashboard “Start over” calls `clearPersisted()`; browser site-data controls |
| `missions[]` | `id`, `title`, `note`, `points`, `status`, `childId`, `attempts`, `updatedByParent` | Saves mission loop progress | JSON in localStorage | No TTL; remains across reloads on that browser profile | Same as storage key |
| `ledger[]` | `missionId`, `childId`, `points`, `date` | Saves approved point grants | JSON in localStorage | No TTL | Same as storage key |
| `unlocked[]` | North Pole zone identifiers | Saves progression | JSON in localStorage | No TTL | Same as storage key |
| `unlockedGate` | Boolean written in saved shape; currently not restored as the active gate state | Legacy/convenience field in persistence shape | JSON in localStorage | No TTL while key exists | Same as storage key |
| `savedAt` | ISO timestamp generated at save time | Records last save time; no automatic expiry currently uses it | JSON in localStorage | Replaced on each save; otherwise retained with record | Same as storage key |

**Security and privacy properties:** localStorage is device/browser-profile scoped, not encrypted by this application, not synchronized, and readable by same-origin JavaScript. Anyone with access to the same browser profile may be able to view or alter it. It must not be treated as a secure store for credentials, real child data, or production household records. The application validates only that the three collection fields are arrays before loading; it does not deeply validate each stored object.

**Retention proposal for the prototype (PROPOSED):** retain only fictional demo progress on the same browser profile until the user selects “Start over” or clears browser/site data; do not add a remote copy or account linkage. There is currently no automatic expiry, so the prototype must continue to display its local-only/demo warning. Before production, replace this with a field-specific retention and deletion schedule approved through counsel and security review; do not carry the prototype's indefinite localStorage behavior into production by default.

### A3. Transient client-side state and user inputs

These values are held in React/component memory and are not intentionally written to localStorage unless they become part of mission state. The current parent UI collects mission titles and points; the persisted mission schema also has a `note` field, but the visible create/edit UI does not currently expose a note input and create actions leave it blank. Do not describe notes as visitor-entered content unless a collection path is added.

| Field/category | Source | Purpose | Storage / exposure | Retention |
| --- | --- | --- | --- | --- |
| Current test date (`today`) | `components/game.tsx` | Demo seasonal map calculations | Browser memory | Current: page/app state only. **Proposal: do not persist; discard at page lifecycle end.** |
| Parent PIN entry | Authenticated Parent home PIN form | Step-up establishment and verification | Browser memory until submit; never written to localStorage | Discarded after submit. **Never persist entered PIN.** |
| Parent gate unlocked state | `components/game.tsx` | Controls prototype dashboard display | Browser memory; reset on app start | Current: until page reload or state reset. **Proposal: keep transient only; production re-auth/session design must be reviewed separately.** |
| Error text and celebration zone IDs | `components/game.tsx` | UI feedback | Browser memory | Until cleared or page lifecycle ends |
| Mission form/edit values and selected child IDs | `app/parent/page.tsx` | Create/edit/assign demo missions | Browser memory; successful mission records are subsequently persisted | Form lifetime; mission values persist via A2 |
| Selected child profile | `app/kid/page.tsx` | Chooses which demo missions to display | Browser memory | Until component/page lifecycle ends |
| Confirmation/input values | Parent and kid components | UI interaction | Browser memory | Until component/page lifecycle ends |

Browser APIs used by the prototype include localStorage, `crypto.randomUUID()` for client-side demo mission IDs, `Date` for save timestamps, `window.confirm()`, and a 30-second UI timeout. `savePersisted()` catches storage write errors without surfacing them to the UI; the app can therefore appear to continue normally even when a save fails, and progress may be lost on reload. The app now also has server-side Supabase-backed adult authentication/session and parent-device/household access paths; these do not make the legacy demo mission loop a server-backed production feature.

### A4. Supabase-backed adult and household access — implemented foundation, production finalization in progress

Supabase is the selected backend and adult-authentication provider, not merely a proposed vendor. The application source includes Supabase Auth/session integration and server-side parent access paths. The production Supabase project/configuration and launch hardening are still being finalized; this inventory is not evidence that production is ready or that all privacy/security gates have passed.

| Data / field | Source and purpose | Location / access | Current status / retention |
| --- | --- | --- | --- |
| Adult email and Supabase Auth user identifier | Adult sign-in and account identity | Supabase Auth; server-side application session resolution | Integrated in the authenticated parent foundation. Provider retention and account-deletion behavior must be confirmed for the production project. |
| Application session and authentication metadata | Maintain and validate the signed-in adult session | Supabase Auth plus the application's server-managed session/cookie lifecycle | Server-side validation is implemented. Final production cookie, session, monitoring and revocation configuration remains a release gate. |
| Household membership (`household_members.user_id`, `status`, `household_id`) | Discover the signed-in adult's active household memberships | Queried server-side using the adult's cookie-backed Supabase client and the household-membership RLS policy. The parent households endpoint returns only distinct opaque household IDs and generic display labels; it does not accept a client-supplied adult or household identifier. | Implemented in the parent application. Query is limited to the verified adult and `status = active`. Membership retention/deletion and production RLS verification remain open. |
| Parent-device credential and device registry references | Validate that the current browser is a trusted parent device and support device management/revocation | Device credential is read server-side from cookies and checked against the Supabase device registry using a server-only service-role client. The service-role key is not exposed to the browser. | Implemented foundation; credential lifecycle, production secrets/configuration, operational monitoring and independent security verification remain release work. |

**Environment and vendor boundary:** Supabase is selected and already integrated into the application. Existing engineering tickets track the concrete environment/schema/auth setup. Production project configuration and finalization remain in progress. Confirm the exact production project, region, access controls, backup/restore, DPA/terms, subprocessors, retention, deletion and incident-response settings before real household/child data or public launch. Do not infer those items from the presence of working application code.

## B. Current vendor and external data-flow inventory

| Provider / dependency | Current role | Data or access | Current status / review |
| --- | --- | --- | --- |
| GitHub (`aschles22/jinglebuddy`) | Public source repository, issue/PR collaboration | Public source, documentation, issue content, contributor account metadata | In use; repository is public. Never commit secrets or real family/child data. |
| Google Fonts build source via `next/font/google` (Fraunces) | Build-time font retrieval; Next.js self-hosts generated font assets with the app | Build environment makes a request to Google Fonts during build; visitor runtime font delivery is from the app's generated assets | Imported in both `components/fonts.ts` and `components/landing-splash.tsx`; confirm build/deployment data flow and applicable terms before selecting production hosting. No Google Analytics implied. |
| Next.js / React / npm dependencies | App framework and build tooling | App code and build inputs; no separate product account data flow identified in current source | In use; dependency inventory and updates managed through package files. |
| Production hosting / CDN | Would serve app and may produce request/security logs | Visitor IP, request metadata, user agent, timestamps may be processed depending on provider/configuration | Provider not selected/verified in this inventory. |
| Supabase | Selected database and adult authentication provider; currently integrated into the authenticated parent foundation | Adult account identifiers, authentication/session metadata, active household membership selectors, and parent-device registry/credential validation | In use in application source and configured environments. Production project/configuration finalization and vendor/privacy/security review remain in progress; see A4. |
| Email / support provider | Adult magic-link sign-in; local DEV security notices | Adult email and non-secret security summaries | Magic links use local Mailpit. Security-event email uses the same local inbox in DEV. Real delivery remains gated on #80. |
| Payment provider (e.g. Stripe) | Potential adult-only billing | Adult billing identifiers and transaction metadata; avoid storing card data directly | Not selected or in use. |
| Analytics / crash reporting | None currently identified in app source | Would require a separate data-flow and necessity review | Not selected; no analytics implementation authorized. |

No runtime analytics, payment, external AI, or retailer integration was identified in the inspected application files. Supabase-backed adult authentication/session, household membership lookup, and parent-device registry access are present as described in A4. This statement is limited to the reviewed source snapshot and must be rechecked against deployment configuration before production rollout.

## C. Future data categories — PROPOSED, not approved

**First-slice scope boundary:** the approved first product slice is the parent-assigned mission → child submission → parent approval → points → North Pole progression loop. Wishlist content, guest/view-only sharing, share links, referrals, Santa tracking, offline sync, billing/payments, affiliate commerce, analytics/tracking, and other advanced seasonal features are outside that first slice. Rows below are an inventory of possible future data only; they do not approve those features, make them launch prerequisites for the mission-loop slice, or authorize implementation. Revisit each category only if the founder separately approves the corresponding feature.

All retention periods below are **questions/proposals only**, not policy. Several rows concern features outside the approved first slice. They are conditional planning scenarios, not commitments or current launch gates. Decide necessity, lawful basis, notices, vendor terms, and deletion behavior with qualified counsel and security review only if a feature is separately approved.

| Category / fields | Purpose | Candidate storage / recipient | Retention proposal | Legal/privacy question for counsel | Deletion path to design |
| --- | --- | --- | --- | --- | --- |
| Adult account: email, auth provider subject, credential metadata, household membership | Adult sign-in and recovery | Supabase Auth or selected provider | Account lifetime; delete on verified request subject to legal holds | Lawful basis, notices, account recovery, international transfers | Account closure plus verified cascade |
| Household and adult membership IDs, invitations, acceptance/revocation timestamps | Shared household administration; equal parent-admin model initially | App database | Membership lifetime plus minimal security/audit period | Notice and retention for membership changes; dispute/recovery obligations | Revoke sessions/invitations; delete or de-identify records |
| Child profile: non-identifying nickname, avatar, opaque ID | Kid Mode selection and mission assignment | App database under household boundary | Seasonal retention proposal; exact wipe schedule undecided | Whether/how child-directed service obligations apply even with non-identifying profiles | Parent-initiated profile deletion and cascade |
| Missions: title, optional note, points, status, child reference, attempts, timestamps | Core mission loop | App database | Season + proposed 60 days, subject to counsel | User-generated text may contain personal information; data minimization | Parent deletion and household/season wipe |
| Point ledger and progression | Award integrity and unlocks | App database | Shortest period needed for integrity; audit retention unresolved | Whether append-only history is necessary or proportionate | Defined wipe/de-identification process |
| Device/session: opaque device ID, cookie/session ID, IP, user agent, login events | Session continuity, abuse prevention, device revocation | Auth provider, hosting and app logs | Provisional raw-log window ≤30 days; session expiry TBD | Legal basis, cookies/consent, security-log retention, jurisdiction | Revoke sessions/devices; log rotation/deletion |
| Parent PIN/re-authentication factors | Sensitive parent actions | Server-side verifier/identity provider; never plaintext | Credential lifetime; security logs separately limited | Appropriate authentication and recovery safeguards | Replace/revoke factor and sessions |
| Guest share link: high-entropy token hash, scope, expiry, revocation metadata, access logs | Parent-approved view-only wishlist access | App database; token presented by guest browser | Short expiry (candidate ≤30 days) and immediate revocation | Notice/consent and disclosure to invited third party | Revoke token, expire, remove shared scope and logs per schedule |
| Child-authored wishlist wish: text/category and optional media if ever approved | Record a child's general wish | Future app database; adult-facing matching boundary | Short seasonal retention proposal; not decided | Child-entered content, media risks, consent/notice and third-party processing | Parent deletion and seasonal wipe |
| Adult-curated product candidates, retailer IDs, affiliate URLs/click attribution | Optional adult-controlled shopping research/affiliate program | App database and selected retailer/affiliate providers | Minimize attribution retention; program/tax terms require review | Affiliate disclosure, retailer terms, data sharing, child-safety boundaries | Remove candidates/links and applicable attribution data |
| Referral tokens/codes and referral event metadata | Adult-to-adult family discovery only | App database or referral provider if approved | Short attribution window; TBD | Tracking/consent and disclosure obligations | Expire/revoke and delete event data |
| Support requests/attachments | Adult support | Selected support/email provider | Candidate 12 months, subject to need/legal advice | Vendor role, sensitive content, cross-border processing | Verified deletion across mailbox/ticket attachments |
| Payment/customer/transaction references | Adult-only billing if introduced | Selected payment processor | Processor and statutory schedule; no card data stored by app | Controller/processor roles, tax retention and notices | Account closure plus legally required retained records |
| Backups | Recovery | Hosting/database provider | Candidate rolling ≤35 days; TBD | Backup deletion and restore-to-purge obligations | Restore runbook that reapplies deletions |
| Analytics/crash events, if ever approved | Operational/product metrics | No vendor selected | Shortest useful window; TBD | Necessity, consent, identifiers, child data exclusion | Event deletion/aggregation and provider controls |

## D. Counsel questions — do not answer in this repository

1. What obligations apply in the United States (including COPPA) given adult-owned accounts, child-facing Kid Mode, and child-entered mission/wishlist text?
2. What additional obligations apply in relevant jurisdictions (including GDPR and child-specific rules, UK requirements, and Australian requirements) based on launch markets and age range?
3. What notices, verifiable parental consent, consent records, rights workflows, and age/market controls are required?
4. What lawful basis and retention schedule apply to adult accounts, child profiles, missions, logs, guest sharing, referrals, affiliate attribution, payments, and backups?
5. How should seasonal deletion interact with tax/payment records, security logs, support records, and backup restoration?
6. What disclosures/notices are required when a parent shares selected wishlist information with a grandparent or other guest?
7. What are the obligations and contract requirements for each selected processor, subprocessor, retailer, affiliate network, hosting provider, and support provider?

## E. Change control and evidence

- Keep this document aligned with actual code and deployment configuration, not only intended design.
- Every new field and vendor must have a purpose, minimization rationale, location, recipients, retention proposal, legal question, and deletion path.
- Do not mark a legal question resolved without qualified counsel's written advice.
- Do not mark a security control implemented without testable technical evidence.
- No real household/child data, credentials, or secrets belong in fixtures, source, issues, or this public repository.
