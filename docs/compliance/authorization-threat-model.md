# JingleBuddy Authorization & Security Threat Model

- Status: **PROPOSED / IN PROGRESS** — SEC-001, [Issue #44](https://github.com/aschles22/jinglebuddy/issues/44).
- Snapshot reviewed: Chunk 2 authenticated parent experience on `cursor/chunk2-parent-experience-a8af`, 2026-12-31.
- Method: STRIDE, with implemented local/DEV controls separated from outstanding production security gates.
- This is not a completed security review, penetration test, legal opinion, production-readiness claim, or authorization to implement production systems.

## 1. System and trust boundaries

### Current local/DEV application

- Browser-delivered Next.js application.
- Adult authentication uses Supabase Auth magic links, PKCE, and cookie-backed sessions. A separate server-managed `jb_as` application session enforces inactivity and absolute lifetime.
- Parent access requires adult identity, application session, active household membership, and a trusted parent-device credential. The retired client-only `1234` gate is gone.
- Adult authentication proves identity. Device trust proves this browser is a paired household device. PIN verification creates a short-lived step-up. These are independent controls.
- Founder-approved PIN step-up is enforced locally for parent/child device approval, device revocation, PIN recovery approval, mission point award, and sign-out-everywhere. The window is 5 minutes. See [parent PIN step-up action matrix](../architecture/parent-pin-step-up-action-matrix.md).
- Pairing QR codes use the native device camera and a fragment-carried one-time token. In-app camera scanning is not implemented.
- Household pairing, revocation, and PIN recovery events are recorded server-side. Trusted parent devices can list and mark in-app notifications. Local DEV security emails go to Mailpit. Real email delivery remains gated on #80. Push is out of scope.
- Cookie-authenticated browser mutations require a matching `Origin` header and fail closed when it is missing or wrong. Local DEV accepts both `http://127.0.0.1:3000` and `http://localhost:3000`. See [CSRF Origin policy](../architecture/csrf-origin-policy.md).
- Parent mission list/create/assign/review run on the server after those parent checks. Those handlers use the service-role client. **`service_role` bypasses RLS**, so the application checks are the security boundary for those routes.
- Kid Mode submission and mission reads are server endpoints gated by a household device credential. Unpaired `/kid` shows pairing only. The leftover prototype localStorage record is cleared and is no longer rewritten.
- Fictional household/profile fixtures remain in the repository. Real household or child data is not authorized.

**Current risk posture:** local/DEV foundation paths exist for adult auth, sessions, membership, device trust, PIN establishment/verification, and parent mission APIs. Production configuration, complete authorization coverage, independent security review, privacy/vendor review, retention/deletion, hosted secrets handling, and operational controls remain open. Do not treat the current app as production-ready or put real household/child data into it.

### Implemented local/DEV controls versus outstanding production gates

| Area | Implemented in local/DEV | Outstanding production gate |
| --- | --- | --- |
| Adult identity and session | Magic-link Auth, `getUser()`, `jb_as` registry, refresh proxy, sign-out and sign-out-everywhere | Hosted Auth/email configuration, production cookie/HTTPS settings, independent review |
| Household membership | Server lookup through the caller's RLS-scoped client | Complete onboarding/invitation flows and production review |
| Device trust | Pairing, claim, inventory, rename, revoke, Kid Mode credential checks | Notification delivery, complete child-device inventory UI, production review |
| Parent PIN | Server-side scrypt verifier, rate limits, trusted-device recovery, founder-approved step-up on designated sensitive operations | Production review of the 5-minute step-up window and cookie settings |
| Device pairing QR | Local `qrcode` generation, native camera handoff, fragment token, no-referrer approval page | Physical-device evidence, production HTTPS origin review |
| Notifications | Household-scoped event records, in-app list, local Mailpit security email | Real SMTP delivery (#80), retention, and production review |
| CSRF | Shared fail-closed Origin helper on cookie-authenticated mutations | Production origin configuration and independent review |
| Database RLS | Local pgTAP RLS and privilege tests; narrow `service_role` grants for parent mission tables | Live hosted catalog review; `service_role` remains a privileged bypass |
| Parent missions | Server routes with adult/session/membership/device checks; atomic approval + ledger; concurrent approval awards once | Hosted review and production gates remain open |
| Privacy / launch | Planning docs only | Counsel, deletion, vendor, accessibility, and founder launch approval |

### Actors and boundaries

The table includes possible future actors for architecture completeness. View-only guests and share-link access are not part of the approved first mission-loop slice and are not authorized for implementation.

| Actor / component | Intended access | Trust boundary / concern |
| --- | --- | --- |
| Parent account | Adult authentication; household administration | Authenticated adult identity must be established server-side |
| Second parent in same household | Equal administrative permissions initially | Same household authorization; no owner/admin hierarchy in first version |
| Kid Mode on household-linked device | Restricted child experience; submit assigned mission only | Device/session is not a child account; server must constrain every action |
| View-only guest | Only specifically shared wishlist content | Separate from parent membership; no household administration |
| Unlinked device visitor | Public entry/help only until adult links/authenticates device | Must not infer household from client state |
| App server / database | Validates identity, household scope, role and state transitions | Must not trust client-supplied role, household ID, child ID or permissions |
| Database RLS | Defense-in-depth tenant isolation | Policies must be tested under real user/session contexts; `service_role` bypass is highly privileged |
| Hosting/auth providers | Process requests, sessions and logs | Vendor configuration, data residency, access and retention require review |

### Trust-boundary invariants to preserve

1. Adults own accounts; child profiles do not authenticate independently.
2. Parents within a household have equal administrative permissions initially.
3. View-only guests are not household admins and receive only parent-authorized content.
4. Parent-to-parent referrals do not create accounts, link devices, or grant household access.
5. Kid Mode cannot approve missions, change household settings, manage adults, or access another household.
6. Parent PIN is a short-lived step-up only after adult identity, session, membership, and device trust. It never replaces those checks, and it is not a boundary for operations that do not enforce it.
7. No child-facing advertising, behavioral tracking, chat, social discovery, or retailer links.

## 2. Assets and security objectives

- Adult account credentials, recovery channels, sessions and household membership.
- Child profile nicknames/avatars and child-authored mission or future wishlist content.
- Mission definitions, completion submissions, approval state, point grants and progression.
- Household membership/invitation state and linked-device inventory.
- Parent-approved guest shares and any future share tokens.
- Future payment and affiliate attribution metadata, if separately approved.
- Public repository, build/deployment configuration, signing keys, secrets and provider credentials.

Security objectives: confidentiality between households; least privilege within a household; integrity of mission approvals and point grants; revocable access; limited collection/retention; reliable deletion; and no exposure of secrets or real child data.

## 3. STRIDE analysis

| STRIDE | Threat scenarios | Current posture / planned controls | Required validation |
| --- | --- | --- | --- |
| Spoofing | Attacker claims parent role; child device impersonates a parent; stolen/replayed session; guest pretends to be another invitee | Local/DEV adult Auth, application sessions, device credentials, and fail-closed Origin checks are implemented. PIN step-up exists but is not yet enforced on ordinary parent operations. Guest identity remains unimplemented. | Production session lifecycle review; stolen/replayed/expired-session tests in the hosted environment; founder step-up policy. |
| Tampering | Client edits localStorage, mission points/status, child IDs, household IDs, or submits forged actions; link scope/token is altered | Parent mission APIs derive household from verified context and reject unverified selectors. Kid Mode sample UI remains client-controlled. Approval and points insert are not yet one database transaction. | Negative tests for forged payloads, cross-household IDs, and service-role exposure. Chunk 3 atomic approval/ledger tests. |
| Repudiation | Adult disputes an approval, invitation, revocation, device removal, or guest share; attacker denies a sensitive action | Local recovery and device flows keep limited server records. There is no production audit program. | Define proportionate audit events, retention, and counsel input where required. |
| Information disclosure | Shared browser exposes leftover localStorage; XSS reads same-origin data; IDOR/cross-household query; logs leak content; guest link forwarded or preview crawler consumes it | Parent APIs return household-scoped data after server checks. Kid Mode loads server household data only after device validation. Service-role credentials must stay server-only. | Cross-household tests, shared-device behavior, log/referrer review, and confirmation that client bundles never contain the service-role key. |
| Denial of service | Login/session endpoints, invitation/share tokens or seasonal traffic are brute-forced or flooded; resource exhaustion | Local PIN rate limits exist. Production abuse controls are not established. | Load/abuse test auth, pairing, mission submissions, and recovery before production exposure. |
| Elevation of privilege | Kid Mode approves/deletes/edits parent-only actions; guest becomes parent; one household accesses another; parent PIN bypass; service role bypasses RLS | Parent routes require adult session, membership, and device trust. Kid Mode credentials cannot call parent routes. `service_role` bypasses RLS, so missing application checks would be privilege escalation. | Test every role/action combination and each missing parent-context condition. Verify the service-role key is server-only. |

## 4. Priority threat scenarios and required design work

### A. Shared device and remaining client prototype state

- Leftover prototype localStorage is cleared on load and is not rewritten.
- Authenticated parent pages rely on HttpOnly cookies; XSS remains a residual browser risk.
- **Required posture:** keep fictional-data labeling; do not store secrets or real family data.

### B. Household isolation and database authorization

- Every server action/query must derive the authenticated adult from a verified session, then authorize the target household and resource.
- Do not accept a client-supplied `role`, `householdId`, or membership assertion as proof.
- RLS must deny cross-household reads/writes even if an application query is incorrectly scoped.
- Parent mission handlers currently use `service_role`, which bypasses RLS. Those handlers must keep adult session, membership, and trusted-device checks, and must ignore forged client household/child identifiers except as untrusted selectors.
- The service-role credential must never be exposed to browsers.

### C. Kid Mode and device lifecycle

- Kid Mode is a restricted mode on a household-linked device, not a child login.
- Child-device pairing research on [Issue #59](https://github.com/aschles22/jinglebuddy/issues/59) is closed. Implementation remains tracked in [#122](https://github.com/aschles22/jinglebuddy/issues/122), [#123](https://github.com/aschles22/jinglebuddy/issues/123), [#124](https://github.com/aschles22/jinglebuddy/issues/124), and [#149](https://github.com/aschles22/jinglebuddy/issues/149).
- Device session must not silently become an adult session; child actions must be limited server-side to assigned mission submission.

### D. Guest wishlist access and referrals (future, separately scoped; outside the approved first slice)

- No guest access, share-link flow, wishlist sharing, or referral tracking is implemented or authorized by this threat model.

### E. Future wishlist matching and affiliate commerce (research only)

- No child-facing shopping catalog, affiliate link, sponsored ranking, or purchase prompt is authorized.

## 5. Technical review questions

1. What are the authoritative server-side identity and authorization checks for every read/write operation?
2. What exact RLS policies and negative tests enforce household isolation? How are privileged service credentials kept out of client code?
3. What are session expiry, rotation, revocation, recovery, concurrent-device and compromised-account behaviors?
4. How are device pairing and Kid Mode restrictions enforced without treating the child as an authenticated account?
5. Which parent operations require PIN step-up, and do those endpoints call `validateParentStepUpForHousehold()`? Local/DEV enforcement follows the founder-approved matrix; production review remains open.
6. How will mission approval and points-ledger insert become one transactional database operation?
7. What audit, abuse, monitoring, incident-response, and restore/deletion tests are required before production?
8. Which controls must be completed before any real persistence, child data, external sharing, or production deployment?

## 6. Required gates and approval boundary

- Complete a technical review of the threat model and architecture before production authentication, real household/child data, guest sharing, or production secrets. The founder decides whether an independent qualified security professional is needed.
- Qualified counsel review for privacy, child-protection, consent, retention, international transfer and disclosure determinations.
- Explicit founder approval for the exact implementation scope after reviews. This document or an AI-generated analysis does not constitute approval.
- Keep all tests and examples fictional. Never add real family data, credentials, secrets, or production tokens to the public repository.

## 7. Open status

- Threat model: **IN PROGRESS**. Not complete. Not a production-readiness claim.
- Local/DEV adult auth and application-session foundation: **IMPLEMENTED LOCALLY**. Production configuration and independent review remain open.
- Household RLS policy matrix and local pgTAP tests: **IMPLEMENTED LOCALLY**. Hosted catalog review remains open.
- Server-side parent authorization for current parent APIs: **IMPLEMENTED LOCALLY** with adult session, membership, and device trust. Founder-approved PIN step-up is **IMPLEMENTED LOCALLY** for the designated sensitive operations.
- CSRF Origin fail-closed policy: **IMPLEMENTED LOCALLY** for cookie-authenticated mutations.
- Mission approval + points atomicity: **OPEN**, Chunk 3 / #85 / #74.
- Session/device lifecycle production review: **OPEN**, tracked with [Issue #52](https://github.com/aschles22/jinglebuddy/issues/52). Child-device research on #59 is closed; remaining implementation is on #122/#123/#124/#149.
- Household parent/guest permission matrix: **FUTURE / OUT OF FIRST-SLICE SCOPE**, tracked with [Issue #58](https://github.com/aschles22/jinglebuddy/issues/58) and [Issue #62](https://github.com/aschles22/jinglebuddy/issues/62).
- Independent security review: **PENDING**.
- Founder production implementation approval: **NOT REQUESTED**.
