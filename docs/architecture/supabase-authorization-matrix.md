# Supabase authorization matrix (database boundary)

**Status:** approved policy contract; the matrix describes the intended first-slice boundary and the currently implemented database grants/RLS. It is not evidence that server/API authorization is complete or that any environment is approved for real data.

## Authorization contexts

- **Anonymous client (anon):** unauthenticated database role. No application-table privileges.
- **Authenticated adult client (authenticated):** database role for an adult Supabase session. Receives SELECT privileges on seven approved household-scoped tables; row visibility additionally requires the caller's current active membership. No direct writes. The only executable public function is `validate_adult_session`.
- **Household parent membership:** an authorization predicate, not a separate PostgreSQL role. An authenticated adult sees rows only for households where their own membership episode is currently active. Another parent's membership does not grant access to the caller's membership row.
- **Kid Mode / linked device:** application-level trust context, not a PostgreSQL role and not equivalent to an adult session. No direct Supabase table, Data API, or RPC access. Kid Mode operations must use narrowly scoped server endpoints; device trust cannot grant parent authority. Parent-mode device credentials cannot authorize Kid Mode reads or submissions.
- **Trusted server operation:** operation-specific server code may use a privileged database credential. `service_role` bypasses RLS and is therefore not a user identity or authorization policy. Each handler must independently authenticate the caller, derive household/resource scope from trusted state, enforce its operation-specific capability, and fail closed. Do not expose service-role credentials to clients.

## Public table CRUD matrix

Legend: **Denied** = no table privilege; **SELECT + RLS** = read privilege plus current active-membership row filter; **Server-only** = no direct client access.

| Table | anon SELECT | anon INSERT/UPDATE/DELETE | authenticated SELECT | authenticated INSERT/UPDATE/DELETE | service_role SELECT | service_role INSERT | service_role UPDATE | service_role DELETE |
|---|---|---|---|---|---|---|---|---|
| households | Denied | Denied | SELECT + RLS | Denied | Denied | Denied | Denied | Denied |
| household_members | Denied | Denied | Own active membership row only | Denied | Denied | Denied | Denied | Denied |
| child_profiles | Denied | Denied | SELECT + RLS | Denied | SELECT | Denied | Denied | Denied |
| missions | Denied | Denied | SELECT + RLS | Denied | SELECT | INSERT | UPDATE | Denied |
| mission_submissions | Denied | Denied | SELECT + RLS | Denied | SELECT | Denied | UPDATE | Denied |
| points_ledger | Denied | Denied | SELECT + RLS | Denied | SELECT | INSERT | Denied | Denied |
| household_unlocks | Denied | Denied | SELECT + RLS | Denied | Denied | Denied | Denied | Denied |
| household_devices | Denied | Denied | Denied | Denied | Denied | Denied | Denied | Denied |

`service_role` table grants match the current parent-mission and Kid Mode handlers. Device, session, PIN, pairing, notification, and review mutations go through `SECURITY DEFINER` RPCs rather than direct `service_role` table access. Kid Mode never receives a database role.

## Private schema tables

All eleven `private` tables have RLS enabled, no client policies, and no table grants to `anon`, `authenticated`, or `service_role`. Client roles also lack `USAGE` on the `private` schema. `service_role` likewise has no `private` schema USAGE; application access is only through `SECURITY DEFINER` wrappers.

| Table | Purpose | anon | authenticated | service_role |
|---|---|---|---|---|
| adult_sessions | Adult application session records | Denied | Denied | Denied |
| device_pairing_requests | Pending parent and Kid Mode pairing requests | Denied | Denied | Denied |
| household_notifications | In-app household security notifications | Denied | Denied | Denied |
| household_security_events | Household security event log | Denied | Denied | Denied |
| parent_pins | Parent PIN hashes | Denied | Denied | Denied |
| parent_pin_rate_limits | PIN attempt rate limits | Denied | Denied | Denied |
| parent_pin_recovery_requests | PIN recovery workflow | Denied | Denied | Denied |
| parent_pin_recovery_rate_limits | Recovery request rate limits | Denied | Denied | Denied |
| parent_pin_recovery_account_rate_limits | Per-account recovery rate limits | Denied | Denied | Denied |
| parent_pin_recovery_audit_events | Recovery audit events | Denied | Denied | Denied |
| parent_step_up_authorizations | Short-lived PIN step-up records | Denied | Denied | Denied |

## Database invariants and test evidence

1. RLS is enabled on all eight public application tables and all eleven private tables.
2. Authenticated receives SELECT only on the seven approved household-scoped public tables.
3. Anonymous receives no application-table privileges.
4. No client role receives INSERT, UPDATE, or DELETE privileges on application tables.
5. `household_devices` is inaccessible to both client roles, including SELECT, and has no direct `service_role` table grant.
6. SELECT policies scope the seven readable public tables to the caller's current active household membership. `household_members` exposes only the caller's own active membership episode.
7. `authenticated` can execute no public or private function other than `validate_adult_session`. `anon` and `PUBLIC` have no EXECUTE privilege on public or private functions.
8. The SQL suites separately verify row isolation, foreign identifiers, revoked/missing/unknown subjects, and the actual denied SQL statements under client roles. The privilege inventory independently checks catalog grants, policies, roles, and privileged surfaces.

## Explicit limits / next authorization layer

- PostgreSQL roles do not represent Kid Mode, PIN step-up, device trust, or individual parent capabilities. Those are resolved by server-side application authorization; SQL role tests cannot prove their enforcement.
- `service_role` bypasses RLS. Its presence is a privileged capability, not proof that a server operation is safe. Every actual service-role call site must be inventoried and tested at the HTTP/handler boundary.
- SQL tests cover household isolation, client write denial, privileged-function grants, review membership, and concurrent exactly-once approval. HTTP tests separately cover actor/mode claims, device expiry/revocation, session lifecycle, PIN binding, and parent-only endpoint denial.
- No generic CRUD authority is granted to server code by this matrix. Operation-specific endpoint contracts must define allowed mutations, derive trusted identifiers server-side, and enforce composite household relationships.
- No production exposure, real household/child data, hosted database change, or security certification is authorized by this document.

## Related implementation

- RLS grants and SELECT policies: supabase/migrations/20261229222052_rls_authorization.sql
- Parent mission `service_role` table grants: supabase/migrations/20261231031500_parent_mission_service_role_grants.sql
- Private-table RLS: supabase/migrations/20261231200000_chunk3_review_membership_and_private_rls.sql
- Kid Mode submission mode check: supabase/migrations/20261231210000_kid_mode_submission_device_mode.sql
- Row isolation and membership tests: supabase/tests/rls_authorization_test.sql
- Forged identifiers and fail-closed contexts: supabase/tests/rls_negative_contexts_test.sql
- Direct client SQL denial tests: supabase/tests/rls_write_denials_test.sql
- Catalog inventory: supabase/audit/privilege_inventory.sql and supabase/tests/privilege_inventory_test.sql
- Review membership and private-table RLS: supabase/tests/review_membership_and_private_rls_test.sql
- Concurrent approval: tests/local/concurrent-mission-review.mjs
