# JingleBuddy Authorization & Security Threat Model

- Status: **PROPOSED / IN PROGRESS** — SEC-001, [Issue #44](https://github.com/aschles22/jinglebuddy/issues/44).
- Snapshot reviewed: authenticated parent foundation on `feat/135-authenticated-parent-shell`, 2026-12-30.
- Method: STRIDE, with current-prototype facts separated from future architecture proposals.
- This is not a completed security review, penetration test, legal opinion, or authorization to implement production systems.

## 1. System and trust boundaries

### Current prototype

- Browser-delivered Next.js application with client-side React state.
- Fictional household/profile fixtures are bundled with the app.
- Mission rules are pure client-side TypeScript functions. Their `Actor` checks model intended business rules; they do not establish identity or protect a server.
- The retired client-only `1234` parent gate is no longer part of the authenticated parent workspace. Parent access requires adult identity, application session, household membership, and parent-device trust. The parent PIN is a separate server-verified step-up credential.
- Mission state, point ledger, unlocked zones, and save timestamp are stored in browser localStorage under `jinglebuddy.prototype.v1`. The saved shape includes `missions[]` (with a `note` schema field that the visible UI does not collect and current create actions leave blank), `ledger[]`, `unlocked[]`, `unlockedGate`, and `savedAt`. `unlockedGate` is written but is not restored as the active gate state. `loadPersisted()` checks that the three collection fields are arrays, not the shape of every record; write errors are caught silently, so a save may fail without a visible error.
- Supabase is the selected backend and adult-authentication provider. The application now includes server-side adult identity/application-session validation, active household membership lookup through the caller's RLS-scoped Supabase client, and parent-device credential validation against the Supabase device registry. The parent household endpoint returns only distinct opaque household selectors. These are implemented foundation paths, not evidence that production configuration or security/privacy launch gates are complete. The legacy mission loop remains prototype/localStorage-based; full server-backed mission operations and guest/share-link functionality are not established by this parent-auth foundation.

**Current risk posture:** the legacy mission/Kid Mode experience remains a demonstration and its localStorage/client-side rules are not secure. The authenticated parent foundation adds server-side adult/session, household-membership and device checks, but production Supabase configuration, complete authorization coverage, independent security review, privacy/vendor review, retention/deletion and operational controls remain open. Do not treat the current app as production-ready or put real household/child data into it until the required gates are satisfied.

### Implemented foundation and remaining production actors/boundaries

The table includes possible future actors for architecture completeness. View-only guests and share-link access are not part of the approved first mission-loop slice and are not authorized for implementation. They must not be interpreted as current product requirements or a prerequisite to the first-slice security baseline.

| Actor / component | Intended access | Trust boundary / concern |
| --- | --- | --- |
| Parent account | Adult authentication; household administration | Authenticated adult identity must be established server-side |
| Second parent in same household | Equal administrative permissions initially | Same household authorization; no owner/admin hierarchy in first version |
| Kid Mode on household-linked device | Restricted child experience; submit assigned mission only | Device/session is not a child account; server must constrain every action |
| View-only guest | Only specifically shared wishlist content | Separate from parent membership; no household administration |
| Unlinked device visitor | Public entry/help only until adult links/authenticates device | Must not infer household from client state |
| App server / database | Validates identity, household scope, role and state transitions | Must not trust client-supplied role, household ID, child ID or permissions |
| Database RLS | Defense-in-depth tenant isolation | Policies must be tested under real user/session contexts; service-role bypass is highly privileged |
| Hosting/auth providers | Process requests, sessions and logs | Vendor configuration, data residency, access and retention require review |

### Future trust-boundary invariants to preserve

1. Adults own accounts; child profiles do not authenticate independently.
2. Parents within a household have equal administrative permissions initially.
3. View-only guests are not household admins and receive only parent-authorized content.
4. Parent-to-parent referrals do not create accounts, link devices, or grant household access.
5. Kid Mode cannot approve missions, change household settings, manage adults, or access another household.
6. Parent PIN is a re-authentication/interface concept only if separately approved; it never replaces server-side authorization.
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
| Spoofing | Attacker claims parent role; child device impersonates a parent; stolen/replayed session; guest pretends to be another invitee | Prototype role is caller-supplied and PIN is hardcoded/client-side. Future adult authentication, secure HttpOnly cookies, session rotation/revocation, re-auth for sensitive actions, and a clearly defined guest identity/link model are proposals only. | Define the authentication/session lifecycle, recovery, re-authentication options and guest assurance; validate stolen, replayed and expired-session scenarios. |
| Tampering | Client edits localStorage, mission points/status, child IDs, household IDs, or submits forged actions; link scope/token is altered | All prototype data is client-controlled. Future server validates every action and transition; use database constraints and narrowly scoped RLS as defense in depth. Never trust client role/household/child identifiers. | Negative tests for forged payloads, duplicate approvals, point manipulation, cross-child assignment, cross-household IDs, and RLS bypass/service-role exposure. |
| Repudiation | Adult disputes an approval, invitation, revocation, device removal, or guest share; attacker denies a sensitive action | Prototype has no trustworthy actor identity or audit log. Future minimal audit events may record actor, action, target, timestamp and outcome without copying child content into logs. | Define proportionate audit events, tamper resistance, access, retention and deletion; obtain qualified counsel input where legal or regulatory questions arise. |
| Information disclosure | Shared browser exposes localStorage; XSS reads same-origin data; IDOR/cross-household query; logs leak content; guest link forwarded or preview crawler consumes it; wish text sent to third-party search/retailer | Current localStorage is unencrypted and accessible to same-origin JS and anyone using the same browser profile. Future household-scoped authorization, least-data responses, output/log minimization, short-lived scoped guest links, no child data in URLs, and sanitized adult-initiated product searches are proposals. | Test cross-household access, shared-device behavior, token leakage/referrer/logs, crawler previews, cache behavior, third-party data flows and XSS impact. |
| Denial of service | Login/session endpoints, invitation/share tokens or seasonal traffic are brute-forced or flooded; resource exhaustion | No production endpoints exist. Future rate limits, abuse detection, bounded request sizes, caching, alerting and capacity planning require design. | Threat-model peak seasonal traffic; load/abuse test auth, share lookup, mission submissions and recovery. |
| Elevation of privilege | Kid Mode approves/deletes/edits parent-only actions; guest becomes parent; one household accesses another; parent PIN bypass; service role bypasses RLS | Prototype UI gate and client-side `Actor` checks provide no security. Future authorization must run on server for every operation; guest permission is read-only and resource-scoped; RLS is tested as defense in depth. | Test every role/action combination and direct API path; verify no client can choose its own role; verify service-role key is server-only and narrowly used. |

## 4. Priority threat scenarios and required design work

### A. Shared device and local browser storage (current)

- Any person with access to the browser profile may inspect or alter persisted prototype progress.
- A compromised same-origin script could read or modify localStorage.
- The visible PIN and UI gate can be bypassed.
- **Required posture:** continue to label the app as a fictional-data prototype; do not store secrets or real family data; replace the client-only model before any production data is introduced.

### B. Household isolation and database authorization (future)

- Every server action/query must derive the authenticated adult from a verified session, then authorize the target household and resource.
- Do not accept a client-supplied `role`, `householdId`, or membership assertion as proof.
- RLS must deny cross-household reads/writes even if an application query is incorrectly scoped.
- The service-role credential must never be exposed to browsers; define narrowly scoped server use and auditing.
- Equal parent admins must not accidentally include guests; guest access must not inherit household-wide read/write rights.

### C. Kid Mode and device lifecycle (future)

- Kid Mode is a restricted mode on a household-linked device, not a child login.
- Define how an adult authenticates and approves pairing, how pairing expires, and how lost/compromised devices are revoked.
- Device session must not silently become an adult session; child actions must be limited server-side to assigned mission submission.
- Switching child profiles must not expose another household or adult settings.

### D. Guest wishlist access and referrals (future, separately scoped; outside the approved first slice)

- Guest access is view-only and limited to explicitly shared wishlist resources; no mission administration, child profile management, household membership, or broad household discovery.
- Compare authenticated invitee accounts with high-entropy, short-lived, revocable links. Evaluate forwarding, link scanners/previews, browser history, referrer leakage, cache headers, device changes, and revocation.
- Parent-to-parent discovery referrals remain separate from household invitations and authentication.
- No guest access, share-link flow, wishlist sharing, or referral tracking is implemented or authorized by this threat model. These scenarios are retained only as conditional future threat-model notes; they are not current mission-loop launch gates.

### E. Future wishlist matching and affiliate commerce (research only)

- Child-authored wishes must remain separate from adult-curated product suggestions and retailer/affiliate URLs.
- Do not send child identity, profile IDs, household IDs, or raw child content to retailers or external search providers by default.
- Any adult-initiated external query requires data minimization, clear disclosure, vendor review and explicit product approval.
- No child-facing shopping catalog, affiliate link, sponsored ranking, or purchase prompt is authorized.

## 5. Technical review questions

1. What are the authoritative server-side identity and authorization checks for every read/write operation?
2. What exact RLS policies and negative tests enforce household isolation? How are privileged service credentials kept out of client code?
3. What are session expiry, rotation, revocation, recovery, concurrent-device and compromised-account behaviors?
4. How are device pairing and Kid Mode restrictions enforced without treating the child as an authenticated account?
5. How are guest links authenticated or protected, scoped, expired, revoked, and prevented from leaking through previews, logs, caches or referrers?
6. What audit events are necessary, and how can they avoid retaining child content unnecessarily?
7. What are the abuse, rate-limit, load, monitoring, incident-response and restore/deletion test requirements?
8. Which controls must be completed before any real persistence, child data, external sharing, or production deployment?

## 6. Required gates and approval boundary

- Complete a technical review of the threat model and proposed architecture before implementing real authentication, persistence, household membership, child data, guest sharing, or production secrets. The founder decides whether an independent qualified security professional is needed for the scope and risk.
- Qualified counsel review for privacy, child-protection, consent, retention, international transfer and disclosure determinations.
- Explicit founder approval for the exact implementation scope after reviews. This document or an AI-generated analysis does not constitute approval.
- Keep all tests and examples fictional. Never add real family data, credentials, secrets, or production tokens to the public repository.

## 7. Open status

- Household RLS policy matrix: **NOT STARTED**.
- Server-side authorization design and API/action inventory: **NOT STARTED**.
- Session/device lifecycle: **OPEN**, tracked with [Issue #52](https://github.com/aschles22/jinglebuddy/issues/52) and [Issue #59](https://github.com/aschles22/jinglebuddy/issues/59).
- Household parent/guest permission matrix: **FUTURE / OUT OF FIRST-SLICE SCOPE**, tracked with [Issue #58](https://github.com/aschles22/jinglebuddy/issues/58) and [Issue #62](https://github.com/aschles22/jinglebuddy/issues/62); no guest feature implementation is authorized.
- Independent security review: **PENDING**.
- Founder implementation approval: **NOT REQUESTED**.
