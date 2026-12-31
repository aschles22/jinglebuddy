# Supabase authorization matrix (database boundary)

**Status:** approved policy contract; the matrix describes the intended first-slice boundary and the currently implemented database grants/RLS. It is not evidence that server/API authorization is complete or that any environment is approved for real data.

## Authorization contexts

- **Anonymous client (anon):** unauthenticated database role. No application-table privileges.
- **Authenticated adult client (authenticated):** database role for an adult Supabase session. Receives SELECT privileges on seven approved household-scoped tables; row visibility additionally requires the caller's current active membership. No direct writes.
- **Household parent membership:** an authorization predicate, not a separate PostgreSQL role. An authenticated adult sees rows only for households where their own membership episode is currently active. Another parent's membership does not grant access to the caller's membership row.
- **Kid Mode / linked device:** application-level trust context, not a PostgreSQL role and not equivalent to an adult session. No direct Supabase table, Data API, or RPC access. Kid Mode operations must use narrowly scoped server endpoints; device trust cannot grant parent authority.
- **Trusted server operation:** operation-specific server code may use a privileged database credential. service_role bypasses RLS and is therefore not a user identity or authorization policy. Each handler must independently authenticate the caller, derive household/resource scope from trusted state, enforce its operation-specific capability, and fail closed. Do not expose service-role credentials to clients.

## Table-by-table CRUD matrix

Legend: **Denied** = no client database privilege; **SELECT + RLS** = read privilege plus current active-membership row filter; **Server-only** = no direct client access, trusted operation-specific handler only. Server-only does not imply unrestricted CRUD: the handler must enforce the operation and lifecycle rules described below.

| Table | Anonymous SELECT / writes | Authenticated adult SELECT | Authenticated adult INSERT / UPDATE / DELETE | Kid Mode direct DB access | Trusted server operations |
|---|---|---|---|---|---|
| households | Denied | SELECT + active membership in that household | Denied | Denied | Server-only create/update/delete operations, with verified adult and household context |
| household_members | Denied | Own active membership row only | Denied | Denied | Server-only invitation, membership, revocation, and lifecycle operations |
| child_profiles | Denied | SELECT + active membership in that household | Denied | Denied | Server-only child-profile operations, scoped to verified household |
| missions | Denied | SELECT + active membership in that household | Denied | Denied | Server-only mission create/assign/edit/archive operations; enforce parent authority |
| mission_submissions | Denied | SELECT + active membership in that household | Denied | Denied | Server-only submission creation/review/redo operations; Kid Mode may submit only through its allowlisted endpoint |
| points_ledger | Denied | SELECT + active membership in that household | Denied | Denied | Server-only award creation tied to an authorized approval; ledger remains append-only except the narrowly defined adult-attribution nulling behavior on account deletion |
| household_unlocks | Denied | SELECT + active membership in that household | Denied | Denied | Server-only one-time unlock evaluation/creation |
| household_devices | Denied | Denied | Denied | Denied | Server-only device registration, validation, expiry, and revocation operations |

## Database invariants and test evidence

1. RLS is enabled on all eight application tables.
2. Authenticated receives SELECT only on the seven approved household-scoped tables.
3. Anonymous receives no application-table privileges.
4. No client role receives INSERT, UPDATE, or DELETE privileges on application tables.
5. household_devices is inaccessible to both client roles, including SELECT.
6. SELECT policies scope the seven readable tables to the caller's current active household membership. household_members exposes only the caller's own active membership episode.
7. The SQL suites separately verify row isolation, foreign identifiers, revoked/missing/unknown subjects, and the actual denied SQL statements under client roles. The privilege inventory independently checks catalog grants, policies, roles, and privileged surfaces.

## Explicit limits / next authorization layer

- PostgreSQL roles do not represent Kid Mode, PIN step-up, device trust, or individual parent capabilities. Those are resolved by server-side application authorization; SQL role tests cannot prove their enforcement.
- service_role bypasses RLS. Its presence is a privileged capability, not proof that a server operation is safe. Every actual service-role call site must be inventoried and tested at the HTTP/handler boundary.
- SQL tests cover household isolation, client write denial, privileged-function grants, review membership, and concurrent exactly-once approval. HTTP tests separately cover actor/mode claims, device expiry/revocation, session lifecycle, PIN binding, and parent-only endpoint denial.
- No generic CRUD authority is granted to server code by this matrix. Operation-specific endpoint contracts must define allowed mutations, derive trusted identifiers server-side, and enforce composite household relationships.
- No production exposure, real household/child data, hosted database change, or security certification is authorized by this document.

## Related implementation

- RLS grants and SELECT policies: supabase/migrations/20261229222052_rls_authorization.sql
- Row isolation and membership tests: supabase/tests/rls_authorization_test.sql
- Forged identifiers and fail-closed contexts: supabase/tests/rls_negative_contexts_test.sql
- Direct client SQL denial tests: supabase/tests/rls_write_denials_test.sql
- Catalog inventory: supabase/audit/privilege_inventory.sql and supabase/tests/privilege_inventory_test.sql
- Review membership and private-table RLS: supabase/tests/review_membership_and_private_rls_test.sql
- Concurrent approval: tests/local/concurrent-mission-review.mjs
