# JingleBuddy Pre-Launch Privacy, Safety & Quality Review Checklist

- Status: **PROPOSED / IN PROGRESS** — SEC-001, [Issue #44](https://github.com/aschles22/jinglebuddy/issues/44).
- Snapshot reviewed: `main`, 2026-12-29.
- This is a planning checklist, not a legal opinion, certification, audit, or statement that any launch gate has passed.
- A box may be marked DONE only with dated evidence and an accountable reviewer.

## How to use

Keep each applicable item **NOT STARTED**, **PENDING**, or **BLOCKED** until the required evidence exists. Use **SOURCE-VERIFIED** only for a narrowly stated fact confirmed against a dated source snapshot; it does not mean a security, privacy, legal, or launch gate has passed. Any **VERIFIED** gate must have a dated evidence record identifying the reviewer, artifact/link, scope, and result. An AI-generated assessment is not independent security review or qualified legal advice. Do not launch or introduce real child data while required gates remain blocked.

**Scope note:** the approved first slice is the mission loop. Guest wishlist sharing/share links, referrals, Santa tracking, offline sync, billing/payments, affiliate commerce, and analytics/tracking are outside that slice. Checklist items about those features are conditional: they apply only if the founder separately approves the relevant feature. They are not authorization to build those features or blanket blockers for the mission-loop documentation baseline.

## 1. Data inventory and governance

- [ ] Inventory every field in current code, browser storage, logs and deployment configuration; reconcile changes before each release.
- [ ] Record purpose, necessity, source, storage, access, recipient/vendor, retention proposal, legal question and deletion path for every field.
- [ ] Document each processor/subprocessor, hosting region, data access, DPA/terms, security posture and deletion support.
- [ ] Maintain a data-flow diagram including browser, app server, database, auth, email, analytics, payments, support, guest links, retailers and backups as applicable.
- [ ] Confirm no secrets, real household data or identifying child data exist in source, fixtures, issues, logs, test output or public repository history.
- [ ] Confirm no field is collected merely because it may be useful later; document minimization and purpose limitation.

## 2. Legal and privacy review — qualified counsel required

- [ ] Obtain counsel's written assessment of COPPA applicability and obligations for adult-owned accounts, child-facing Kid Mode and child-entered content.
- [ ] Obtain jurisdiction-specific review for GDPR and child-specific rules, UK requirements and Australian requirements in intended launch markets.
- [ ] Determine age/market boundaries and any age assurance, parental notice, verifiable parental consent, consent-record or parental-rights workflows required.
- [ ] Review privacy notice, terms, consent and withdrawal flows before publication; make notices understandable to adults and age-appropriate where required.
- [ ] Determine lawful basis, controller/processor roles, data subject rights and international transfer requirements for each data category/vendor.
- [ ] Review cookie/session behavior and any analytics, crash reporting, advertising or attribution before enabling them.
- [ ] Confirm retention schedule, seasonal wipe, account deletion, legal holds, tax/payment records, support records, logs and backup lifecycle with counsel.
- [ ] **CONDITIONAL — only if guest wishlist sharing is separately approved:** review disclosures and parent authorization for selected wishlist information to be seen by grandparents/other invitees.
- [ ] **CONDITIONAL — only if adult-facing affiliate links are separately approved:** review affiliate program/retailer terms and clear commission disclosures; do not expose affiliate commerce to Kid Mode.
- [ ] Do not publish legal/privacy claims or claim compliance until counsel approves the actual implementation and wording.

## 3. Child safety and data minimization

- [ ] Confirm child profiles use only approved non-identifying data; no child email, password, real name, birth date, photo, voice recording, location or contact details unless separately justified, reviewed and explicitly approved.
- [ ] Ensure free-text mission fields warn against entering sensitive or identifying information and have appropriate moderation/retention controls. **Conditional if wishlist functionality is separately approved:** apply an equivalent review to wish fields.
- [ ] **Conditional — only if wishlist/product matching is separately approved:** keep child-authored wishes separate from adult-curated product suggestions and affiliate URLs.
- [ ] Ensure no child-facing ads, behavioral trackers, social feeds, chat, child-to-child discovery, retailer links, sponsored ranking or purchase prompts.
- [ ] Do not send child identity, household/profile identifiers, or raw child content to third parties by default.
- [ ] Verify parent controls all account, household, sharing, settings and billing actions.
- [ ] Ensure parent approval is required before mission points are awarded.
- [ ] Confirm children cannot transfer points, administer household settings, approve missions or act as a parent/guest.
- [ ] Test child profile switching and shared-device behavior for accidental disclosure.

## 4. Authentication, authorization and security — independent review required

- [ ] Complete server-side authentication and authorization design before real persistence or child data.
- [ ] Test household isolation with negative tests for every table, server action, API route, file, export and background job.
- [ ] Verify RLS policies under actual user sessions; test bypass attempts and ensure service-role credentials are server-only.
- [ ] Define equal parent-admin, device pairing and revocation permissions for the approved sign-in/device scope. **Conditional if household invitations or guest sharing are separately approved:** define invitation and guest view-only permissions separately.
- [ ] Test Kid Mode restrictions server-side; client-side roles, PINs and hidden UI are not security controls.
- [ ] Define session expiry, cookie attributes, rotation, logout, device removal, account recovery, re-authentication and compromised-account response.
- [ ] **CONDITIONAL — only if share links are separately approved:** test token entropy, scope, expiry, revocation, forwarding, link previews/crawlers, referrer leakage, caching and access logging.
- [ ] Define secret storage, rotation, access audit, environment separation and incident-response procedures.
- [ ] Complete abuse/rate-limit tests for authentication, recovery and mission actions. **Conditional if invitations or share links are separately approved:** test those endpoints too.
- [ ] Complete independent threat-model review and resolve high-risk findings before gated work proceeds.

## 5. Retention, deletion and backup verification

- [ ] Approve field-level retention schedule with counsel and document owner.
- [ ] Implement parent-initiated deletion for accounts, household membership, child profiles, missions, point ledger and related metadata. **Conditional if guest links are separately approved:** include guest-link records and access metadata.
- [ ] Verify deletion cascades across the primary DB, auth provider and any selected support/email processors. **Conditional if retailer/affiliate integrations are separately approved:** include those processors and attribution records.
- [ ] Document exceptions for legally required records and minimize retained data.
- [ ] Test backup restore followed by reapplication of deletion requests; prove deleted data does not silently reappear.
- [ ] Test expired session and device cleanup. **Conditional if invitations or guest links are separately approved:** test invitation and guest-link expiry/cleanup.
- [ ] Verify logs and analytics do not retain deleted child content or unnecessary identifiers.

## 6. Vendors and third-party processing

- [ ] Complete vendor/subprocessor inventory and security/privacy review before enabling each service.
- [ ] Review DPAs, privacy terms, subprocessors, data residency, transfer mechanisms, breach notice, deletion and support access.
- [ ] Verify no production data is sent to development tools, external AI systems, analytics, font/CDN providers or error trackers without review. Analytics/tracking remains unapproved and outside the first slice.
- [ ] **Conditional — only if adult-facing affiliate commerce is separately approved:** confirm retailer/affiliate programs permit the proposed use and do not require prohibited child-directed communications or tracking.
- [ ] Record the precise data shared with each provider and disable optional collection not required for service operation.

## 7. Accessibility, quality and performance

- [ ] Complete WCAG 2.2 AA review of parent and kid journeys, including keyboard, focus, contrast, zoom and screen-reader behavior.
- [ ] Review reduced-motion, audio opt-in, sensory sensitivity and pause/stop controls for any animation or ambience.
- [ ] Test age-appropriate readability and interaction with representative adults and children only under an approved research/consent protocol.
- [ ] Load-test seasonal peak traffic and define capacity, caching, rate-limit and graceful-degradation expectations.
- [ ] Test errors and logs for accidental household or child data disclosure.
- [ ] Complete functional, authorization, abuse, recovery, deletion and backup-restore test suites before launch.

## 8. Evidence and sign-off

- [ ] Every gate has an owner, date, evidence link and outcome.
- [ ] Independent security review is completed by a reviewer independent of the implementation.
- [ ] Qualified counsel has reviewed actual product flows, data map, vendors, notices and retention.
- [ ] Founder approves the specific release scope after required reviews.
- [ ] Public launch readiness is not inferred from a working prototype or passing unit tests.

## Current prototype evidence (limited; not launch-gate completion)

The following are narrow source-snapshot observations, not completed privacy/security gates:

| Status | Date | Reviewer / method | Evidence | Scope and limitation |
| --- | --- | --- | --- | --- |
| SOURCE-VERIFIED | 2026-12-29 | Source review | `main` snapshot, commit `852d33b`; `lib/mock-household.ts` | Fictional seeded household/profile fixtures were present in the reviewed source. This does not prove that visitors cannot type real information. |
| SOURCE-VERIFIED | 2026-12-31 | Source review | Authenticated parent workspace; `components/parent-gate.tsx` removed | Parent access uses adult sign-in, session, membership, and device trust. The parent PIN is a server-verified step-up credential, not a client-only gate. Current ordinary parent operations do not yet enforce that step-up. |
| SOURCE-VERIFIED | 2026-12-29 | Source review | `main` snapshot, commit `852d33b`; `lib/persist.ts`, `components/game.tsx` | Mission state is persisted in browser `localStorage` on the same browser profile; it is not encrypted by the app or synchronized. The saved shape includes `note` (not collected by the visible UI), `unlocked[]`, and `unlockedGate` (written but not restored as active gate state). |
| PENDING | — | Not yet verified | Deployment configuration, build logs, hosting request logs, deployed scripts and provider settings | Must be inspected before making a deployment-wide data-flow or vendor-processing claim. |

Do not convert these source observations into a claim that the deployment, security controls, or launch gates have been independently verified.

## Review history

| Date | Reviewer | Outcome | Evidence |
| --- | --- | --- | --- |
| 2026-12-28 | Project planning | Initial checklist created; gates pending/blocked | Issue #44 |
| 2026-12-29 | Source review | Corrected prototype persistence and client-side security assumptions; gates remain open | `main` source snapshot `852d33b`; SEC-001 documentation PR |
