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
| `/parent` | Authenticated parent workspace | Adult sign-in, application session, household membership, and trusted parent device. The retired client-side `1234` gate is gone. PIN verification is a separate step-up and is not currently required merely to open Parent home. |
| `/faq` | Help for grown-ups | Open |

**Not real security:** role checks run in the browser and can be bypassed. There is no identity, server authorization, or cross-device sync. Prototype progress is stored in browser localStorage under `jinglebuddy.prototype.v1`; there are no production cookies.

## 2. Approved architecture and product decisions

All decisions below are **design direction only**. They do not authorize implementation.

1. **Adult-only accounts:** only adults have accounts. Children have non-identifying profiles, not login identities, email accounts, or independent sessions.
2. **Provider and parent sign-in:** Supabase Auth with Postgres is the selected provider direction. Parents sign in using an emailed **magic link**. No child-originated sign-in. Actual project creation/configuration, provider settings, email delivery setup, schema and RLS remain unimplemented and require a separate scoped implementation approval.
3. **Device scope:** support both shared family devices and child-owned devices. Every device must be paired to the household by an authenticated adult. A child cannot create an account or independently pair a device. Parents need a device inventory and individual revocation.
4. **Unlinked device:** a visitor tapping Kid Mode on an unlinked device sees “Ask a grown-up to set this up.” An adult must authenticate and complete pairing.
5. **Linked device:** Kid Mode opens to the child picker. This does not make the child an authenticated user or grant parent privileges.
6. **Parent capabilities and Q4 recovery:** adult-only operations require a valid adult session and server-side authorization. The founder approved retaining a separate parent PIN as an additional gate when switching from Kid Mode to parent capabilities. PIN verification and authorization must be server-verified. PIN reset/recovery requires adult verification; an emailed magic link alone must not silently bypass that separate verification requirement. Children cannot initiate or complete adult recovery. Adult account recovery and PIN recovery remain distinct. Suspected compromise must support explicit revocation of affected adult sessions and household-device credentials, with fresh adult authentication and re-pairing as appropriate. Exact PIN storage, attempt controls, lockout, re-authentication frequency, and audit requirements remain open under Q9. Future research into whether the PIN could later be removed or replaced is tracked in [Issue #69](https://github.com/aschles22/jinglebuddy/issues/69); no alternate flow is approved or implemented.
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

### 3.1 Q5 — Approved strict-minimization and counsel-gated baseline

The founder approved this documentation/design baseline on 2026-12-29. It is not a legal determination, compliance certification, completed privacy review, or authorization to introduce production data.

- **Data minimization:** collect only data demonstrated to be necessary for the approved first product slice. Continue using non-identifying child nicknames and simple avatars; do not introduce child-facing advertising, behavioral tracking, social features, chat, or retail links.
- **Cookie categories:** distinguish strictly necessary cookies from optional categories in documentation and any future notice. Strictly necessary cookies may support authenticated adult sessions, the separately scoped household-device link, and security protections where genuinely required. No advertising, cross-site tracking, or non-essential analytics cookies. Optional categories remain absent/off by default unless separately reviewed and approved; do not imply that a consent banner alone makes a processing activity appropriate.
- **Processor and data-flow inventory:** before real data is introduced, map the data handled by Supabase Auth/Postgres and its backups/logs; the adult magic-link email/SMTP delivery path; hosting/platform services and their operational/security logs; and every future processor/subprocessor. Record data categories, purpose, location/region, access, subprocessors, retention, deletion mechanism, and relevant transfer boundaries. Verify actual vendor behavior and contract terms against current official documentation rather than assuming defaults.
- **Retention and deletion:** define a purpose-based retention schedule for each data category and processor before production use. Document deletion from primary records, derived records, email systems where applicable, operational/security logs, and backups separately. State which copies can be deleted immediately, which persist until a documented backup/log expiry, who can initiate deletion, and how completion is verified. Do not promise immediate erasure from immutable or rotating backups without evidence.
- **Counsel-gated legal questions:** qualified external counsel must assess applicability and requirements under COPPA, GDPR, UK children's privacy requirements, and Australian child-privacy requirements, including age scope, parental notice/consent and verifiable consent where applicable, children's notices, lawful basis, data-subject rights, cookies/analytics, retention, processors, international transfers, and launch geography. Do not self-certify compliance or infer that every regime applies in every market.
- **Launch boundary:** no production tracking, cookie-consent implementation, real child/household data, processor configuration, retention/deletion implementation, or launch approval follows from this design decision. Legal review and separately scoped implementation approval remain required.

## 4. Decision status and unresolved questions

| ID | Status | Decision / remaining work |
| --- | --- | --- |
| Q1 — Device scope and pairing | **APPROVED** | Both shared family and child-owned devices; adult pairing and parent-controlled individual revocation. |
| Q2 — Session/device duration | **APPROVED** | Policy targets and lifecycle behavior are defined in section 2.8. |
| Q3 — Visitor flows | **APPROVED** | Explicit For Grown-Ups / Kid Mode entry split and deterministic server-resolved routing across all nine journeys; see sections 4 and 5. |
| Q4 — Account/PIN recovery | **APPROVED — PIN RETAINED** | Retain a separate parent PIN for the initial flow; server-verified PIN gate and adult-verified reset/recovery; email magic link alone cannot bypass PIN recovery verification; explicit session/device revocation for suspected compromise. |
| Q5 — Privacy and consent | **BASELINE APPROVED — COUNSEL REVIEW OPEN** | Strict-minimization and counsel-gated baseline recorded in section 3.1. Jurisdiction-specific legal conclusions, applicability, consent/notice obligations, and final retention/processor requirements require qualified counsel. |
| Q6 — Supabase/Postgres configuration | **PARTIALLY DECIDED** | Supabase Auth + Postgres selected as provider direction. Project/environment setup, plan, region, schema, RLS policy matrix, backups, and operational configuration remain open. |
| Q7 — Parent sign-in method | **APPROVED** | Emailed magic link for adult parent accounts. No child email or child-originated sign-in. |
| Q8 — Kid Mode session restriction | **OPEN** | Define the exact server-side authorization model and how the restricted device credential/mode prevents parent access, including direct API requests and session isolation. |
| Q9 — Parent PIN design | **OPEN** | Server-side hash/storage, rate limits, lockout/abuse controls, re-authentication frequency, reset/recovery, and audit requirements. |

## 5. Q3 — Approved entry split and server-driven visitor journeys

The homepage retains the approved two-gift entry points: **For Grown-Ups** and **Kid Mode**. The entry choice expresses intent; it is not proof of authorization. The server resolves authoritative adult-session and household-device state before granting protected access.

### Conceptual server-resolved states

These are application-level routing states, not Supabase session types:

- `UNLINKED`: no valid household-device credential is presented.
- `DEVICE_LINKED_ADULT_SIGNED_OUT`: device link is valid, but no valid adult session is present.
- `ADULT_AUTHENTICATED`: adult identity/session is valid and authorized for the household.
- `KID_MODE`: valid linked device is operating within restricted child-facing capabilities.
- `DEVICE_EXPIRED`: device-link lifetime has elapsed.
- `DEVICE_REVOKED`: device link has been explicitly revoked.
- `SESSION_EXPIRED`: adult session is expired, inactive beyond policy, or otherwise invalid.

The server must derive these states from authoritative credentials and records. Client flags, URL parameters, cached UI state, and browser history cannot grant access. If authorization cannot be verified (including service/network failure), protected access fails closed.

### Nine required journeys

1. **First-visit parent:** choose For Grown-Ups → request adult magic link → complete adult authentication → create/join household as applicable → explicitly pair the device → enter parent experience. Pairing is an adult action.
2. **First-visit unlinked child:** choose Kid Mode → server resolves `UNLINKED` → show “Ask a grown-up to set this up.” No child account, self-registration, or self-pairing.
3. **Returning adult on a linked device:** choose For Grown-Ups → server validates adult session, household membership, and device context → enter parent dashboard only when adult authorization is valid; otherwise continue through adult magic-link authentication.
4. **Returning child on a linked device:** choose Kid Mode → server validates device credential, expiry, revocation, and household status → enter restricted Kid Mode and child picker. A device link alone never grants parent privileges.
5. **Expired/revoked session or device:** distinguish `SESSION_EXPIRED`, `DEVICE_EXPIRED`, `DEVICE_REVOKED`, and `SESSION_REVOKED`. Require adult re-authentication and/or re-pairing as appropriate; never silently elevate access or treat a revoked credential as valid.
6. **Cleared cookies:** missing device credential resolves to `UNLINKED`; an adult must authenticate and pair again. Do not attempt to infer or restore a device identity from client storage.
7. **Multi-child picker:** show only child profiles belonging to the validated household. Validate the selected child and household relationship server-side on every protected request; never trust a client-supplied child ID.
8. **Kid-to-parent switch:** require adult authentication/re-authentication before parent capabilities are exposed. Kid Mode state or a device-link cookie cannot satisfy adult authorization. Require the retained, server-verified parent PIN as the additional gate; exact implementation remains Q9.
9. **Sign-out/device removal:** current-device adult sign-out ends the adult session while the device link may remain valid for restricted Kid Mode. Removing/revoking a device invalidates that link server-side. Sign-out-everywhere revokes adult sessions and a device link must not restore adult access. Device removal and adult sign-out are distinct actions.

### Cross-journey requirements

- Server-side authorization on every protected route and operation, including direct API requests.
- No trust in client-supplied role, household, child, or permission claims.
- No redirect loops for missing, invalid, expired, or revoked credentials.
- Authorization failures and unavailable verification fail closed.
- Browser back/forward navigation and cached pages must not restore access after sign-out or revocation; sensitive responses must be handled with appropriate cache controls.
- Keep adult-session expiry distinct from device-link expiry and revocation.
- State transitions must preserve the Q1 adult-pairing and Q2 session/device-link lifecycle decisions.
- This is approved routing and UX architecture only; implementation details, server authorization design, and security validation remain separate work.

## 6. Suggested next decisions

Q8 → Q9 → Q6 remaining configuration details. Q5's documentation baseline is approved; obtain qualified counsel review of jurisdictional applicability and launch requirements before production data processing. Future PIN-removal/alternative-flow research is tracked separately in Issue #69. Revisit dependencies as needed; do not treat this order as implementation authorization.
