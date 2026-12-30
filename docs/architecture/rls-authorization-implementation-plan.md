# RLS and Authorization Implementation Plan (Proposal)

**Status: planning proposal only.** This document decomposes the founder-approved design in [Issue #74](https://github.com/aschles22/jinglebuddy/issues/74) and [PR #82](https://github.com/aschles22/jinglebuddy/pull/82) into an implementation sequence. It does not authorize schema changes, migrations, RLS/grant changes, functions, application endpoints, Supabase configuration changes, deployment, real household/child data, or external onboarding.

## 1. Governing decisions

The implementation must preserve these approved boundaries:

- Parent browser Data API access is **SELECT-only** on `households`, `household_members`, `child_profiles`, `missions`, `mission_submissions`, `points_ledger`, and `household_unlocks`.
- `household_devices` is server-only, including reads.
- Kid Mode has no direct Supabase table, Data API, or RPC access. Its allowlisted capabilities use server endpoints.
- All application writes, including ordinary parent writes, use operation-specific server endpoints.
- Membership revocation is immediate. Direct Data API RLS must consult current authoritative membership rows, not stale JWT membership claims.
- Device trust is separate from adult identity and membership. PIN step-up never creates or elevates authorization.
- RLS and server authorization are independent controls and require separate tests.
- Avoid recursive membership policies. Prefer a proven non-recursive invoker-safe lookup. Any necessary `SECURITY DEFINER` helper is a separately reviewed privileged boundary.
- No generic arbitrary-table/query proxy; no service-role credential in browser code.
- Friends-and-family uses the same authentication and authorization model as public launch. Independent security review is flagged before public launch, not an unconditional friends-and-family gate.

## 2. Dependency map and recommended order

| Sequence | Workstream | Dependency / exit condition |
|---|---|---|
| 0 | Development environment baseline — [#72](https://github.com/aschles22/jinglebuddy/issues/72) — **complete** | Existing development-only environment, Dashboard Auth baseline, secrets boundaries, and environment strategy documented. Free is sufficient for current synthetic-data development. Production plan/cost selection is separate research in [#102](https://github.com/aschles22/jinglebuddy/issues/102), and production cutover still requires explicit approval. |
| 1 | Schema and migrations — [#73](https://github.com/aschles22/jinglebuddy/issues/73), based on merged [PR #81](https://github.com/aschles22/jinglebuddy/pull/81) | Approved schema proposal translated into version-controlled migrations and repeatable local/test database setup. |
| 2 | RLS and authorization — [#74](https://github.com/aschles22/jinglebuddy/issues/74), based on merged [PR #82](https://github.com/aschles22/jinglebuddy/pull/82) | Grants, policies, helper strategy, and SQL/RLS tests are proven against the actual schema. No client exposure until this is complete. |
| 3 | Adult auth and server session lifecycle — [#75](https://github.com/aschles22/jinglebuddy/issues/75) | Implement adult magic-link identity, session lifecycle, device credential validation/lifecycle primitives, and PIN verification/recovery. |
| 4 | Operation-specific household and mission endpoints — [#85](https://github.com/aschles22/jinglebuddy/issues/85) | Implement household/child/mission/device business operations and domain transactions using the #74 and #75 contracts; no generic database proxy. |
| 5 | Operations and recovery — [#76](https://github.com/aschles22/jinglebuddy/issues/76) | Backup/recovery, monitoring, incident response, secrets/access controls, and data/processor retention details are ready before real data. |

Workstreams 2 and 3 will need coordinated interface design, but the database schema must exist first. RLS policy and SQL-level tests can be developed before full auth UI integration using synthetic fixtures and representative database roles/JWT claims. Server-handler tests follow as the relevant #75 endpoints exist.

### Environment strategy (founder direction)

Treat **everything currently deployed or configured as development-only**: the existing linked Supabase project, the Cloudflare Worker preview, development credentials/configuration, and all prototype data. The current Worker deployment is a verified development preview, not a production environment. Keep it on fictional/synthetic data only.

The planned rollout has a deliberate environment transition **before friends-and-family beta**:

- **Development (now):** continue implementation and verification against the existing development environment, using synthetic fixtures only. #72 must document its purpose, access boundaries, plan/region/limits, secrets, and safe migration workflow. Do not repurpose it as production.
- **Production (establish before friends-and-family beta):** create a separate production Supabase project/database and production hosting/deployment configuration. The friends-and-family beta will run on this production-intended architecture and the same real adult authentication, membership, device, PIN-step-up, RLS, and server-authorization model intended for public launch, but with controlled access for explicitly approved testers. It is not a throwaway test-auth path and is not public launch.
- **Production region selection (future decision gate):** before provisioning the production Supabase project and before applying any production migrations, explicitly choose and document its region. Evaluate expected user/tester geography and latency, applicable data-residency/privacy/legal constraints, required Supabase capabilities and availability, and cost/operational considerations. Supabase project region cannot be changed in place; a later move requires a new project and data migration. Therefore, do not carry the current development project's `us-east-1` region forward by default or create the production project until the region decision is made and approved.
- **Staging:** defer a separate staging environment until release cadence, team size, or operational risk makes it worthwhile. It is not a prerequisite for the initial development phase or the planned production cutover.

The production cutover is a separately approved milestone, not an automatic consequence of completing development. Before provisioning the production Supabase project, make and record the region-selection decision described above. Before any real household data or tester onboarding, its readiness review should cover: separate clean Supabase project in the explicitly selected region; production secrets and configuration; verified domain and SMTP (Issue #80); Auth callback/redirect URLs; reviewed schema migrations; RLS, grants, and server endpoints; backup/restore and monitoring; audit logging, deletion, and retention; Cloudflare Access and approved-tester restrictions; security and negative-test evidence; tester data boundaries and revocation/deletion procedures; and an explicit founder go/no-go.

This direction does **not** authorize creating the production project, registering a domain, purchasing plans/services, enabling SMTP, migrating or deploying schema, changing current project settings, moving secrets, onboarding testers, removing Cloudflare Access, or storing real household/child data. Each requires its own scoped approval. SMTP/domain work remains deferred as recorded in #80; it must be completed as part of production readiness before external tester onboarding, not worked around with a test-only authentication path.

For current development migrations, complete the #72 assessment and obtain explicit approval of the existing development project as the specific target before applying migrations or changing grants, policies, functions, or Auth settings.

## 3. Concrete implementation tasks

### A. Schema prerequisite — Issue #73

1. Reconcile the migration DDL against the merged schema proposal and the approved RLS matrix.
2. Implement only the eight proposed application tables, keys, foreign keys, uniqueness rules, check constraints, and required indexes; do not add deferred viewer/sharing roles or PIN verifier fields outside the approved scope.
3. Confirm the `mission_submissions` cycle model, one-pending-submission invariant, immutable `points_ledger`, one-time `household_unlocks`, and household IANA timezone.
4. Add schema-level tests for invalid relationships, cross-household references, duplicate cycles/awards/unlocks, and concurrent state transitions where constraints or transactions are responsible.
5. Verify migrations apply from an empty local/test database and document reset/recovery steps.
6. Review deletion behavior and retention implications against the Q5 minimization baseline.

**Exit evidence:** clean fresh-database migration; schema/constraint tests; migration inventory; no real data; no production deployment.

### B. RLS and database privilege implementation — Issue #74

1. **Privilege inventory:** enumerate every table, view, sequence, function, role, grant, and exposed Data API surface. Treat grants and RLS as separate controls.
2. **Role contract:** anonymous clients receive no application household-table access. Authenticated adult clients receive only the approved SELECT grants on the seven tables. No browser role receives application INSERT/UPDATE/DELETE privileges. Kid Mode receives no direct Data API table or RPC privileges. `household_devices` receives no client grants.
3. **Membership lookup spike:** implement and prove a safe, current-row, non-recursive membership lookup for policies on both ordinary tables and `household_members` itself. Test recursion, revocation freshness, and fail-closed behavior. Do not merge an unproven workaround into a migration.
4. **Privileged helper review (only if needed):** document why an invoker-safe approach is insufficient; isolate any `SECURITY DEFINER` helper in a non-exposed schema, fix `search_path`, validate caller/context, revoke unintended PUBLIC execution, grant least privilege, and add dedicated negative tests.
5. **Policy implementation:** enable RLS before any client exposure; add explicit SELECT policies for the seven approved tables scoped to current active household membership. Add no client write policies. Keep device data server-only.
6. **Views/functions/API surface:** ensure views preserve invoker RLS semantics or are inaccessible; revoke unintended function execution; verify no unapproved RPC can be called by anon/authenticated clients.
7. **RLS test fixtures:** create synthetic Household A/B, multiple active parents, unrelated adult, children, missions, submissions, ledger/unlock rows, and active/revoked/expired memberships. Never use real household or child data.
8. **SQL-level positive and negative tests:** test same-household reads; cross-household denial; revoked membership denial with an otherwise-valid JWT; forged IDs/metadata denial; anon denial; no direct writes; no device-table access; no Kid Mode direct table/RPC access; function/view privilege boundaries.
9. **Database review:** inspect actual grants and policies from the target database, not just migration text; verify every application table has RLS enabled and no unintended permissive policy widens access.

**Exit evidence:** migration/policy/grant review; automated SQL/RLS tests pass under representative roles and claims; actual privilege inventory matches the intended matrix; revocation and recursion tests pass.

### C. Server authorization and endpoint integration — coordinate #74, #75, and #85

1. Define a shared server-side authorization-context contract: verified adult session, current membership, household/resource relationship, device state where applicable, Kid Mode capability, and optional narrowly bound PIN step-up.
2. Inventory each operation-specific server endpoint and classify its trust context, required authorization, data access, side effects, audit event, and negative tests.
3. Ensure every server operation derives actor, household, child, and device context from verified server-side state; client-supplied identifiers are selectors to validate, never authority.
4. Implement Kid Mode allowlisted reads/submission through server endpoints only; reject parent-only actions even when called directly.
5. Implement parent writes through operation-specific endpoints; do not add direct Data API write privileges.
6. Keep service-role use server-only, minimal, and explicit. Every RLS-bypassing path performs equivalent authorization and has its own negative tests. No generic query proxy.
7. Make mission approval/redo and points award atomic and concurrency-safe; ensure one successful approval creates exactly one ledger award.
8. Enforce immediate membership/device/session revocation and fail closed on missing, expired, revoked, inconsistent, or unverifiable context.
9. Apply PIN step-up only after adult session and membership validation; bind it to adult, household, action/category, and short expiry; invalidate on session or membership revocation.
10. Add minimal security audit events without PINs, tokens, magic links, child-entered content, or unnecessary child data.

**Ownership boundary:** #74 owns the database privilege/RLS contract and its SQL tests; #75 owns adult authentication/session lifecycle, device credential validation/lifecycle primitives, and PIN verification/recovery; #85 owns operation-specific household/child/mission/device business endpoints and domain transactions. Device pairing/revocation workflows consume #75's primitives without redefining them. Do not let this split turn into an untracked generic service-role layer.

**Exit evidence:** endpoint inventory and contracts; HTTP-level positive/negative tests; no Kid Mode parent-action path; no forged-context access; atomic approval/ledger tests; RLS tests remain independently green.

### D. Operations prerequisite — Issue #76

1. Document plan-dependent backup/restore capability and limits for the approved environment.
2. Define retention, recovery objectives, restore testing, and tested non-production recovery procedure.
3. Define access controls, secret storage/rotation, monitoring, abuse alerts, incident response, and minimal logs.
4. Map deletion and retention across primary data, backups, Auth/email, hosting, logs, and processors.
5. Keep counsel-gated privacy questions and qualified review explicit; do not claim legal compliance.

**Exit evidence:** reviewed operations/runbook, tested non-production recovery, documented retention and access controls.

## 4. Required test matrix

At minimum, maintain separate suites for:

- **SQL/RLS:** same-household SELECT allowed; unrelated/cross-household SELECT denied; revoked membership denied despite an otherwise-valid JWT; anon denied; all direct client writes denied; `household_devices` denied; Kid Mode direct table/RPC denied; helper/function/view grants fail closed.
- **Server/API:** adult session and current membership required; forged household/child/actor IDs rejected; device credential cannot authorize parent operations; revoked/expired device denied; Kid Mode can perform only its allowlist; direct parent-only Kid Mode calls denied; PIN success cannot bypass session, membership, household, action binding, or RLS; service-role paths independently authorize.
- **Concurrency/integrity:** duplicate pending submissions prevented; concurrent approvals produce one approval and one points award; cross-household submission/child references rejected; unlocks are one-time.
- **Lifecycle:** session expiry/rotation/revocation; device expiry/revocation; sign-out and sign-out-everywhere; membership revocation; deletion and audit-retention behavior.

A passing API test does not prove RLS. A passing RLS test does not prove server-handler authorization. Report both independently.

## 5. Explicit approval gates and non-goals

This plan does **not** authorize:
- Applying migrations or changing grants, RLS, functions, Auth settings, or project configuration.
- Using the currently linked Supabase project as a migration target before the #72 development-environment assessment and separate founder approval.
- Creating or configuring the separate production environment, or treating the current development project/Worker as production.
- Deploying production schema/policies or exposing tables to clients.
- Building or enabling live magic-link sign-in, real household accounts, or real household/child data.
- External friends-and-family onboarding, removing Cloudflare Access, or public registration.
- Purchasing a domain, enabling paid services, or ending the SMTP deferral.

Each implementation phase requires a separately scoped founder approval identifying the target environment, exact change set, test evidence, and rollback/recovery plan. Friends-and-family must use the same eventual product security model; it is not a temporary test-auth exception. Overall independent security review remains a pre-public-launch checklist item, not an unconditional friends-and-family gate.

## 6. Proposed next planning decisions

Before converting this plan into implementation tickets, settle:

1. Whether #72's environment decision must create/use a dedicated non-production Supabase project rather than the currently linked project.
2. Confirm the #75/#85 interface contract for device credential validation versus device pairing/revocation business workflows before implementation.
3. Whether to create a separate small implementation issue for the membership-lookup proof-of-safety spike, or keep it as the first task inside #74.
4. Before production project provisioning or any production migration, select and document the production Supabase region using expected user geography/latency, data-residency and legal constraints, required capabilities/availability, and cost. The region is not changeable in place; moving later requires a new project and migration.

The high-level environment direction is settled for planning: current resources are development-only; establish a separate production environment before friends-and-family beta; defer staging unless later justified. The detailed production cutover checklist and each production change remain subject to separate founder approval.

No implementation work should begin solely because this planning document is merged.


## 7. Local RLS membership-lookup spot-check evidence (2026-12-29)

A focused proof-of-safety exercise was completed against the local Supabase stack only (Postgres 17.12 at 127.0.0.1:54322), using synthetic identities and household records. No hosted project was accessed or changed.

### Environment and schema observations

- All eight application tables have RLS enabled; `FORCE ROW LEVEL SECURITY` is not enabled.
- The initial schema has no application RLS policies and no table privileges granted to `anon`, `authenticated`, or `service_role`.
- The `private` schema is not exposed to client roles. The three existing trigger functions are `SECURITY INVOKER` with a fixed `search_path=pg_catalog`; no membership helper exists.
- `household_members` has a partial unique index on `(household_id, user_id)` for active episodes and an index on `user_id`.
- The local `auth.uid()` reads the request JWT subject claim. The `anon` and `authenticated` roles do not have RLS bypass; `service_role` does and must remain server-only.

### Focused test performed

A transaction created two synthetic adults, two households, and active/revoked membership episodes. Temporary test-only grants and policies were applied and evaluated under `SET LOCAL ROLE authenticated` with synthetic JWT subject claims. The test demonstrated:

- Each adult could see only their own active membership row.
- Each adult could see only the household with their active membership.
- A revoked membership did not grant household access.
- The membership subquery evaluated without recursive-policy errors.

A second transaction repeated the pattern for `child_profiles`: adult A saw exactly the child profile in household A and did not see the profile in household B.

Both transactions ended in `ROLLBACK`. A follow-up check confirmed zero synthetic auth users, zero synthetic households, and zero temporary `rls_spike_%` policies remained. A separate grant inventory returned zero rows for `anon`, `authenticated`, and `service_role` across the public application tables.

### Result and limits

This is evidence that a self-only active-membership SELECT policy on `household_members`, combined with an `EXISTS` check against that table on a household-scoped table, is a viable **non-recursive, invoker-safe policy pattern** on the current local schema. It supports continuing without a `SECURITY DEFINER` membership helper for this pattern.

This was a focused manual spot check, not a complete RLS implementation, automated regression suite, full CRUD matrix, server/API authorization test, or independent security review. It did not test every application table, forged identifiers, anonymous requests, direct writes under a future grant set, Kid Mode endpoints/RPCs, views/functions, or service-role handler authorization. No policies or grants were retained. The seven-table SELECT grant/policy design and server-only treatment of `household_devices` remain to be implemented and verified under the separately approved scope. No hosted or production change is authorized by this evidence.

### Updated next step

Use this proven pattern as the starting point for the #74 policy implementation design. Keep the remaining verification proportionate: add targeted negative checks for anonymous access, direct writes, and one additional representative household-scoped table as needed; do not treat this spot check as satisfying the full #74 acceptance criteria.


## 8. Automated privilege inventory and approved-matrix comparison

The read-only catalog report is `supabase/audit/privilege_inventory.sql`. Run it against the disposable local database with:

```sh
docker exec -i supabase_db_jinglebuddy psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/audit/privilege_inventory.sql
```

It reports:

- `public` and `private` schema owners and ACLs;
- table, partitioned-table, view, materialized-view, sequence, and foreign-table owners, RLS flags, ACLs, and effective privileges for `anon`, `authenticated`, and `service_role`;
- RLS policies;
- function owners, signatures, languages, `SECURITY DEFINER` status, function configuration/search path, ACLs, and effective execute privileges;
- non-internal triggers and their function targets;
- relevant role flags and role memberships;
- default privileges, including grants that could affect future objects; and
- PostgREST runtime schema/search-path settings when available from the running database.

The automated comparison is `supabase/tests/privilege_inventory_test.sql`, executed by the existing required CI pgTAP step. It fails when the approved application-table set, RLS coverage, client grants, public API objects, private functions, role bypass flags, or schema-creation boundary drifts from the currently approved baseline.

**Review limitation:** the report is an inventory, not a security certification. Default privileges and PostgREST runtime settings are reported as evidence and still require human review; the test deliberately does not infer API exposure from a missing runtime setting. In particular, default ACLs can affect future objects and must be assessed before introducing new tables, sequences, or functions. Any newly introduced view, function/RPC, sequence, relation, privileged routine, or changed grant should trigger explicit review and an update to the approved matrix before merge.

This automation is read-only. It does not modify grants, policies, functions, Auth settings, project configuration, or any hosted database. It does not complete the independent server/API authorization work in #74.


## 9. Approved CRUD matrix and direct client SQL denial tests

The table-by-table database authorization contract is documented in `docs/architecture/supabase-authorization-matrix.md`. It distinguishes PostgreSQL client roles from application authorization contexts: parent membership is an RLS predicate, while Kid Mode/device trust is not a database role and must use server endpoints only.

The new `supabase/tests/rls_write_denials_test.sql` suite exercises the database privilege boundary under `SET LOCAL ROLE anon` and `SET LOCAL ROLE authenticated`. It expects SQLSTATE `42501` for anonymous SELECT attempts against all eight application tables, authenticated INSERT/UPDATE/DELETE attempts against each of the seven client-readable tables, and authenticated SELECT against server-only `household_devices`.

This complements (does not replace) the existing row-visibility and forged-identifier tests, and the catalog inventory. The matrix explicitly records the boundary of this evidence: SQL tests cannot prove Kid Mode capability enforcement, device/session lifecycle, PIN binding, HTTP handler authorization, or safe use of `service_role`. Those remain server/API work coordinated with #75 and #85.

No migration, grant, RLS policy, hosted project, or production setting was changed. The new tests run only in the disposable local Supabase stack used by required CI, with no real household or child data. This work is a bounded increment toward #74, not completion of its full acceptance criteria or security certification.


## 10. Supabase environment assessment

The read-only environment assessment is recorded in `docs/architecture/supabase-environment-assessment.md` (reviewed 2026-12-29, including founder-verified Dashboard values). It captures the existing development project's identity, Free Plan, region, Postgres version, hosted schema inventory, verified Auth Site URL and redirect allowlist, provider rate limits, SMTP status/deferral, environment strategy, and explicit approval gates.

The assessment confirms that the hosted project contains the initial eight-table schema with zero rows and RLS enabled, but currently has no application RLS policies and no grants to `anon`, `authenticated`, or `service_role`. The merged RLS migration in PR #91 is not present in the hosted migration history. This is an important deployment distinction: merge status does not imply hosted migration application.

No hosted settings, schema, grants, policies, functions, Auth configuration, secrets, plan, or region were changed. The project remains development-only. Local synthetic CI remains the default for database implementation work. Any future hosted database change must name this exact development project and its bounded change set in a separate founder approval. A separate production project and explicit region/plan/recovery decision are required before real household data or friends-and-family beta.

The founder has verified the current Dashboard baseline: Site URL `http://localhost:3000`, no additional redirect URLs, email sending 2/hour, SMS 30/hour, sign-in 150/5 minutes, token requests 30/5 minutes, anonymous users 30/hour, signups 30/5 minutes, Web3 signups 30/5 minutes, and a 60-second minimum/resend interval. The SMTP settings page was located; custom SMTP remains unconfigured and deferred to #80. Free is sufficient for current development. Production plan/tier and operating-cost research is tracked in #102, with backup/recovery requirements coordinated through #76. This completes #72's environment-baseline acceptance criteria. No live authentication, external onboarding, production provisioning, paid upgrade, or hosted change is authorized.
