# Supabase RLS and authorization design — proposal

- **Status:** PROPOSED — founder decisions incorporated; final review requested; documentation only.
- **Tracking:** [Issue #74](https://github.com/aschles22/jinglebuddy/issues/74)
- **Related design:** [Initial Supabase schema proposal](initial-supabase-schema-proposal.md)
- **Snapshot:** 2026-12-29
- **Scope:** approved first mission-loop MVP.
- **Boundary:** this document does not create policies, SQL, functions, migrations, API routes, credentials, or project settings. It does not authorize real household/child data or production exposure.

## 1. Security objectives and governing decisions

This proposal translates the approved Q8/Q9 baseline and the approved schema design into a testable authorization model.

1. Every protected request is authorized server-side using a verified adult session or a separately validated household-device credential.
2. Adult identity, active household membership, device trust, selected child, and Kid Mode capability are distinct facts. None is inferred from a client-supplied ID, route, browser flag, PIN result, or request body.
3. A household-device credential establishes only device trust. It never establishes an adult identity, household membership, or parent permission.
4. RLS provides database-level household isolation for direct adult Data API access. It does not replace server-side authorization.
5. Kid Mode has no direct client database access in the proposed MVP. Its operations pass through narrowly scoped server endpoints that validate the device credential and derive all household/child context.
6. Privileged server paths that bypass RLS are explicitly inventoried, limited to trusted server code, and tested for equivalent authorization.
7. Missing, expired, revoked, inconsistent, or unverifiable context fails closed.
8. Parent PIN verification is only a parent step-up gate. It does not create a session, change a database role, establish membership, restore a revoked device, or bypass RLS.
9. The MVP has equal parent permissions for active household members. No owner/admin hierarchy, caregiver role, guest, invitation, or wishlist-sharing access is included.
10. Parent direct Data API access is read-only and limited to the seven approved household-scoped tables. All application writes use operation-specific server endpoints.
11. Household membership revocation takes effect immediately. Server operations check authoritative current membership on every request; RLS design and tests must account for JWT freshness and must not rely solely on stale claims.
12. Friends-and-family testers use the same adult authentication, household membership, device pairing, and authorization model intended for public launch. No temporary/test-only auth or authorization path is permitted.

The future extended-family wishlist viewer concept remains outside this MVP. No guest identity, share token, viewer role, or access policy is designed or authorized here.

## 2. Trust contexts and request authorization

### 2.1 Contexts

| Context | How it is established | What it may authorize | What it never authorizes |
| --- | --- | --- | --- |
| Anonymous | No valid adult session or device credential | Public, non-sensitive app shell/help only | Any household row or mission operation |
| Authenticated adult | Supabase session verified server-side; user ID obtained from verified claims/session | Parent operations for households where an active membership is confirmed | Any household merely named by the client; access after membership/session revocation |
| Active parent membership | Server/database lookup of `household_members` for verified adult ID and target household, status active | Equal parent administration within that household | Other households, guest access, or Kid Mode device trust |
| Linked device | High-entropy opaque cookie token validated against its hash, household link, expiry and revocation state | Establishes a trusted device context only | Adult identity, parent operations, or unrestricted database access |
| Kid Mode | Server derives from a valid linked-device context plus a valid child selection belonging to that device's household | Explicitly allowlisted child-facing mission reads, submission creation, and limited progress reads | Parent CRUD, review/approval, membership/device management, household settings, points writes |
| Privileged server operation | Trusted server code with narrowly scoped credentials and an explicit authorization decision | Only the specific operation and records validated by that server handler | Unchecked client-selected scope or a general-purpose bypass endpoint |

These are application authorization contexts, not separate Supabase Postgres roles. In particular, a device cookie is not a Supabase JWT and must not be treated as one.

### 2.2 Adult request algorithm

For each adult-protected request:

1. Verify the Supabase session server-side using a current supported verification method; do not trust a decoded but unverified JWT or a client-provided user ID.
2. Obtain the adult user ID from the verified session.
3. Resolve the target household from the server-side route/resource and verify an active `household_members` row for that user and household.
4. Load the target resource under the same household scope; verify all related child, mission, submission and ledger relationships.
5. Check operation-specific state rules (for example, only a pending submission can be reviewed, and an approved mission is terminal).
6. For sensitive actions requiring PIN step-up, verify the PIN separately and bind the result to the verified adult, household, operation and short validity window. PIN success does not replace steps 1–5.
7. Reject on missing, stale, conflicting or unverifiable facts. Do not fall back to client state or a broader credential.

A household ID supplied by the client may be a selector, but must always be checked against the verified adult's active membership. A child or mission ID is likewise only a selector and must be resolved inside the authorized household.

### 2.3 Device and Kid Mode request algorithm

For each Kid Mode request:

1. Read the opaque device credential only from its secure, HttpOnly, appropriately scoped cookie. Do not accept it from query strings, localStorage, arbitrary headers, or request JSON.
2. Hash/verify the credential server-side and resolve exactly one active `household_devices` record. Check rolling and absolute expiry and revocation on every protected request.
3. Resolve the selected child profile server-side and verify it belongs to the device's household. The selected child ID is a selector, never proof.
4. Apply an explicit operation allowlist. The request cannot supply a role, mode, parent ID, household authorization claim, or reviewer identity.
5. Execute only the allowlisted operation through a server-only path, using derived household/device/child identifiers.
6. Reject missing, expired, revoked, malformed, ambiguous or inconsistent context. Do not silently downgrade to another identity.

A device link remains separate from an adult session. Adult sign-out must not silently re-establish adult access from the device cookie. Device revocation must stop Kid Mode operations even if an adult JWT remains valid. Conversely, adult session revocation must stop adult operations even if the device remains linked.

### 2.4 Proposed Kid Mode capability allowlist

| Capability | Kid Mode | Server-side enforcement |
| --- | --- | --- |
| Read minimum child display data for the selected child | Allow | Child must belong to validated device household |
| Read assigned mission details needed by selected child | Allow | Mission must belong to validated household and be assigned to selected child |
| Read submission state for those missions | Allow | Same household and selected-child scope; return minimum fields |
| Create a submission for an assigned mission | Allow | Server chooses household, child, cycle number and timestamp; mission must be eligible and have no current pending submission |
| Read approved points/progression needed for Kid Mode | Allow, minimum response only | Derive from ledger/unlock records in validated household; do not expose other children unless product behavior requires and separately approves it |
| Create/edit/delete mission or change assignment/points | Deny | Parent-only |
| Approve or request redo | Deny | Parent-only; reviewer comes from verified adult session |
| Create/update/delete child profiles | Deny | Parent-only |
| Read/manage household membership | Deny | Parent-only |
| Pair/revoke/list household devices | Deny | Parent-only |
| Write points ledger or unlock events | Deny | Trusted approval/progression server transaction only |
| Change household settings/time zone | Deny | Parent-only |

No direct Kid Mode access to Supabase tables or RPC endpoints is proposed for this MVP. If later implementation proposes a restricted database JWT/role for Kid Mode, that is a separate design decision requiring explicit grants, claim provenance, expiry/revocation semantics, and negative tests before use.

## 3. RLS and table privilege baseline

### 3.1 Role-level posture

| Database/API context | Proposed posture |
| --- | --- |
| `anon` | No privileges or policies for application household tables. Public app shell content is served independently and does not require database access. |
| `authenticated` adult | Grant only the table operations intentionally supported by direct adult Data API access. Every policy also requires active household membership and row/relationship scope. Authentication alone is never sufficient. |
| Kid Mode browser | No direct Data API table privileges or callable RPCs in MVP. Use server endpoints only. |
| `service_role` / privileged server | RLS-bypassing and highly privileged. Never shipped to browser, never accepted from user input, never used as a general data proxy. Every handler must independently verify the appropriate adult or device context and enforce resource/state constraints. |
| `postgres` / migration owner | Administrative schema/migration context only; not an application request identity. |

RLS and SQL grants are separate controls. A policy cannot grant table privileges, and a table grant does not authorize rows. Every table in an exposed schema must have RLS enabled before it is exposed. No policy should rely on `TO authenticated` alone.

### 3.2 Table-by-table operation matrix

Legend:
- **A** — allow for a verified adult with active membership in the row's household, subject to the row/relationship checks below.
- **S** — server-only; no direct client table operation.
- **K** — no direct Kid Mode table access; equivalent narrow capability is exposed only through a server endpoint.
- **—** — deny.
- **A*** — allow only with additional state/relationship constraints.

| Table | Anonymous | Adult SELECT | Adult INSERT | Adult UPDATE | Adult DELETE | Kid Mode direct DB | Privileged server |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `households` | — | A (member households only) | S | S | S | — | S |
| `household_members` | — | A (same active household; no unrelated users) | S | S | S | — | S |
| `child_profiles` | — | A | S | S | S | — | S |
| `household_devices` | — | S (via adult server endpoint only) | S | S | S | — | S |
| `missions` | — | A | S | S | S | — | S |
| `mission_submissions` | — | A | S | S | S | — | S |
| `points_ledger` | — | A | S | — | — | — | S (append-only award) |
| `household_unlocks` | — | A | S | — | — | — | S (insert once) |

This is the founder-approved direct-table baseline, not executable SQL. Adult direct Data API access is read-only. All application writes—including child-profile and mission creation/editing/deletion—must use operation-specific server endpoints. Do not grant direct client write privileges as an implementation convenience.

### 3.3 Row and relationship conditions

- **households:** adult SELECT only when an active membership exists for `auth.uid()`. No client INSERT/UPDATE/DELETE in this baseline; household creation and lifecycle are trusted server operations.
- **household_members:** adult SELECT only for memberships in a household where the caller is an active member. Do not expose arbitrary user IDs or email addresses. Membership INSERT/UPDATE/DELETE is server-only; no client can self-enroll, change household, reactivate revoked membership, or grant another adult access.
- **child_profiles:** adult SELECT only through direct Data API access, scoped to active member households. All create/update/delete operations use server endpoints that derive and validate household scope; deletion must respect dependent approved ledger history and retention constraints.
- **household_devices:** no direct Data API access. Adult inventory/pair/revoke actions use server endpoints after adult session and active membership checks. Raw credentials are never selected or returned; only safe inventory fields are returned. Kid Mode uses its cookie only through server validation.
- **missions:** adult SELECT only through direct Data API access, scoped to active member households. All create/update/delete and assignment operations use server endpoints. Assignment must reference a child in the same household. Approved missions are immutable and undeletable. Pending/redo transitions must follow the mission-loop rules; no client may set an arbitrary state because mission state is derived from submissions.
- **mission_submissions:** adult SELECT only within active member households. Direct client INSERT/UPDATE/DELETE is denied in this baseline so cycle numbering, pending uniqueness, reviewer identity and state transitions remain atomic server operations. Kid Mode submission creation is only through a device-authorized server endpoint.
- **points_ledger:** adult SELECT only within active member households. No client INSERT/UPDATE/DELETE. Award insertion is an atomic trusted server operation following verified adult approval; unique submission linkage prevents duplicate award. Ledger rows are immutable.
- **household_unlocks:** adult SELECT only within active member households. No client INSERT/UPDATE/DELETE. Unlock creation occurs once in a trusted approval/progression transaction; uniqueness protects one-time unlocks.

For every household-scoped relationship, enforce household consistency using composite foreign keys/constraints where designed, and repeat the server-side scope check. RLS predicates must not rely on a client-supplied `household_id` without membership validation.

### 3.4 Policy construction constraints

When the later SQL design is drafted:

- Enable RLS on every application table in `public` before granting Data API access.
- Use explicit policy roles and commands. `TO authenticated` is necessary for adult policies but never sufficient without an active-membership predicate.
- For UPDATE policies, use both `USING` and `WITH CHECK`; prevent changing `household_id`, ownership, or other scope-defining fields.
- Use server-verified identity such as `auth.uid()` for adult identity. Do not use user-editable `user_metadata` / `raw_user_meta_data` for roles, household IDs or authorization.
- Treat app metadata/JWT claims as potentially stale; membership revocation must be checked against authoritative current state for sensitive operations.
- Keep policy helper functions minimal, reviewed and schema-qualified. Prefer invoker semantics. Do not introduce `SECURITY DEFINER` merely to make a policy pass.
- Avoid naïve self-referential RLS predicates on `household_members`: a policy that queries the same RLS-protected table can recurse or fail. The implementation must explicitly design and test a safe membership-lookup strategy. If that requires a narrowly scoped `SECURITY DEFINER` helper, treat it as a separately reviewed privileged boundary (non-exposed schema, fixed safe `search_path`, explicit caller checks, revoked default PUBLIC execution, least-privilege grants, and dedicated negative tests); otherwise use a proven non-recursive invoker-safe pattern. Do not improvise this in the migration.
- If a `SECURITY DEFINER` function is later proven necessary, keep it outside exposed schemas, set a safe search path, explicitly revoke default PUBLIC execution, grant only the required role, validate caller identity/context in its body, and test it as a separate privileged endpoint.
- Any exposed view must use `security_invoker = true` where supported, or be kept inaccessible to client roles. Review functions, triggers, grants and views as security boundaries.
- No broad `GRANT ALL`, no `TO authenticated USING (true)`, no wildcard table exposure, and no client-executable general-purpose privileged RPC.
- Treat RLS policy composition carefully: permissive policies combine with OR. Avoid adding a second permissive policy that accidentally widens access; use restrictive policies only with a complete understanding of PostgreSQL policy semantics.
- Index columns used by membership and household predicates; verify query plans and RLS performance with realistic fictional fixtures.

## 4. Privileged server-path inventory

The following paths are expected to be privileged because they must perform multi-row or stateful operations. This is an inventory of proposed paths, not evidence that endpoints exist.

| Server operation | Required authorization | Allowed effects | Required negative checks |
| --- | --- | --- | --- |
| Create household / initial membership | Verified adult identity and approved onboarding flow | Create household and first active membership atomically | No anonymous creation; no arbitrary user membership; no partial household without membership |
| Add/revoke adult membership (future onboarding path) | Verified adult session and explicitly approved membership workflow | Create/revoke only the specified membership | No self-enrollment, cross-household mutation, or reactivation by forged ID |
| Pair household device | Verified adult session + active membership + step-up where required | Create one device record and set secure cookie | No Kid Mode pairing; no arbitrary household; no token in logs/response body |
| List/revoke devices | Verified adult session + active membership | Return safe inventory; revoke selected device | No cross-household enumeration; revoked device rejected immediately |
| Resolve Kid Mode context | Valid device cookie + active/unexpired/unrevoked device record + child in same household | Return server-derived minimal context | Reject missing, expired, revoked, malformed, ambiguous, wrong-household child |
| Create mission | Verified adult + active membership | Create draft mission in authorized household | Reject forged household/creator/child IDs and invalid points |
| Assign/edit/delete mission | Verified adult + active membership + valid mission state | Apply only allowed transition | Reject cross-household child, approved mission edits/deletes, invalid state |
| Submit mission | Valid Kid Mode context + mission assigned to selected child | Create next submission cycle atomically | Reject unassigned mission, another child's mission, duplicate pending cycle, forged household |
| Approve/request redo | Verified adult + active membership + valid pending submission; PIN step-up if required | Transition submission; on approval insert one ledger award and evaluate unlocks atomically | Reject Kid Mode, unrelated adult, non-pending or cross-household submission, duplicate award |
| Read points/progression | Verified adult membership or valid Kid Mode context | Return minimum derived balances/unlocks for authorized household/child | Reject cross-household and unneeded child data |
| Delete household/account | Verified adult and approved deletion workflow | Execute documented deletion/revocation sequence | Reject stale session, wrong household, incomplete revocation/retention checks |

### 4.1 Service-role boundary

The Supabase service role bypasses RLS. It must therefore be treated as equivalent to a database administrator for the data it can reach, not as a safe shortcut for authorization.

- Store credentials only in server-side secret storage; never in `NEXT_PUBLIC_*`, browser bundles, source control, logs, preview artifacts, or client responses.
- Do not create a generic endpoint that accepts table names, SQL, arbitrary filters, or caller-selected operations and forwards them with service role.
- Each privileged handler must authenticate the request, resolve server-side household/device context, validate resource relationships and state transitions, and construct a narrow query from those verified values.
- Prefer one operation-specific server function/handler per business action over a general CRUD proxy.
- Log only minimal security metadata (operation, outcome, opaque internal correlation ID, timestamp); never log raw device tokens, PINs, session tokens, child content or full request bodies.
- Inventory every use of service role and any other RLS-bypassing principal. If a path cannot be enumerated and tested, it must not ship.
- Tests must exercise the actual privileged path, not merely assert that an RLS policy exists.

## 5. PIN and session constraints

- Adult access requires a valid adult Supabase session and active household membership on every parent operation.
- Approved session policy targets remain: one-hour access-token lifetime target, rotating refresh/session credentials, 12-hour inactivity limit, seven-day absolute maximum lifetime. These are product targets, not verified Supabase defaults.
- Device-link policy targets remain: opaque server-validated cookie, 30-day rolling expiry, 90-day absolute maximum, immediate revocation.
- Adult sign-out ends adult access. A still-valid device link may continue only the restricted Kid Mode capabilities after separate device validation.
- Sign-out-everywhere revokes adult sessions and must not restore parent access from a device link.
- Device revocation blocks Kid Mode even if an adult session exists in the same browser.
- Parent PIN verification is a step-up gate only. It cannot bypass session validity, active membership, device state, RLS, household isolation or operation-specific authorization.
- A successful PIN result must be short-lived, bound to the adult/household/action, replay-resistant and cleared on logout/expiry; exact implementation belongs to the Q9 technical design.
- Do not assume Supabase JWT expiry alone immediately revokes a previously issued access token. Sensitive operations may need current session/revocation validation in trusted server code.

## 6. Automated verification plan

Tests use only fictional fixtures and isolated local/disposable environments. No tests in this proposal have been run; no schema or policies currently exist.

### 6.1 Fixture topology

At minimum create:
- Household A with Parent A1 and Parent A2, Child A1 and Child A2, Device A1.
- Household B with Parent B1, Child B1 and Device B1.
- Unrelated adult U with no membership.
- Revoked parent membership, revoked device, expired device, and invalid/unknown device credential cases.
- Missions in draft, assigned, pending, redo-requested and approved states; submissions across multiple cycles; ledger award and unlock fixtures.

Use generated IDs and synthetic nicknames only.

### 6.2 Required test cases

| ID | Scenario | Expected result |
| --- | --- | --- |
| AUTH-01 | Anonymous SELECT/INSERT/UPDATE/DELETE on every application table | Denied / zero rows; no household data disclosed |
| AUTH-02 | Authenticated adult with no membership queries Household A by guessed ID | Denied / zero rows |
| AUTH-03 | Parent A1 reads Household A records | Allowed only for authorized rows |
| AUTH-04 | Parent A1 reads or writes Household B rows using forged household/resource IDs | Denied |
| AUTH-05 | Parent A1 changes a row's household_id during UPDATE | Denied by WITH CHECK/constraints |
| AUTH-06 | Parent A1 accesses Parent A2's membership or unrelated user identity details | No unrelated identity disclosure; only minimum same-household membership data if needed |
| AUTH-07 | Revoked parent membership uses still-unexpired JWT | Sensitive server operations denied after current membership check; direct RLS behavior must be explicitly tested against the chosen freshness strategy |
| CHILD-01 | Parent A1 assigns mission to Child B1 in Household B | Denied |
| CHILD-02 | Device A1 selects Child B1 | Denied |
| KID-01 | Valid Device A1 + Child A1 reads assigned mission | Allowed through server endpoint only |
| KID-02 | Valid Device A1 submits for Child A1's assigned mission | Allowed through server endpoint only |
| KID-03 | Device A1 submits for unassigned mission or Child A2's mission | Denied |
| KID-04 | Kid Mode directly calls Data API tables or parent-only RPC | Denied |
| KID-05 | Kid Mode attempts mission create/edit/delete, assignment, approval, redo, membership/device changes or points writes | Denied |
| DEVICE-01 | Missing, malformed, unknown, expired or revoked device cookie | Denied; no fallback to client-selected household |
| DEVICE-02 | Device cookie supplied in URL/body/arbitrary header | Ignored/rejected; never treated as credential |
| DEVICE-03 | Adult signs out while device remains linked | Adult operations denied; only restricted Kid Mode may remain after device revalidation |
| DEVICE-04 | Adult session revoked while device remains linked | Parent operations denied; device still cannot confer adult access |
| DEVICE-05 | Device revoked while adult session remains valid | Kid Mode operations denied; adult operations still require adult session/membership |
| PIN-01 | Kid Mode sends parent PIN success flag or forged role | Denied |
| PIN-02 | Valid PIN but missing/expired adult session or inactive membership | Denied |
| PIN-03 | Valid PIN from Household A used for Household B or another operation | Denied |
| MISSION-01 | Concurrent duplicate submission attempts | At most one pending cycle; all other attempts fail safely |
| MISSION-02 | Kid Mode changes submission reviewer/status or points | Denied |
| APPROVAL-01 | Kid Mode directly approves or requests redo | Denied |
| APPROVAL-02 | Unrelated adult approves a pending submission | Denied |
| APPROVAL-03 | Two concurrent approvals for same submission | Exactly one successful approval and one ledger award |
| APPROVAL-04 | Client attempts direct ledger insert/update/delete | Denied |
| APPROVAL-05 | Approval references a submission from another household or child | Denied |
| UNLOCK-01 | Client attempts direct unlock insert/update/delete | Denied |
| SERVER-01 | Service-role endpoint receives forged household/child/actor IDs | Denied after server derives/validates authoritative context |
| SERVER-02 | Generic arbitrary table/query proxy is attempted | No such endpoint exists |
| SERVER-03 | Privileged path missing or unable to verify context | Fail closed |
| VIEW-01 | Client queries any exposed view | RLS remains effective through security-invoker behavior or view is inaccessible |
| FUNC-01 | Anonymous/authenticated caller attempts unapproved privileged RPC | Execution denied |
| FUNC-02 | Function privileges/search_path/definer behavior are inspected | No unintended PUBLIC execute or RLS bypass |

Tests must run both at the SQL/RLS layer under representative database roles/JWT claims and through real HTTP/API handlers. A server-only handler test does not prove RLS isolation; an RLS unit test does not prove handler authorization.

### 6.3 Revocation freshness caveat

JWT claims can remain stale until token refresh, and an already-issued access token may remain valid until expiry. Do not encode mutable household membership or device revocation solely in long-lived JWT claims and assume immediate invalidation.

The implementation must choose and test an authoritative freshness strategy for sensitive requests (for example, server-side current membership/session/device lookup). Direct Data API RLS cannot call an application server on every query; if immediate membership revocation is required for direct Data API operations, the database policy's membership lookup must consult current authoritative rows rather than relying only on stale JWT membership claims.

## 7. Implementation handoff and unresolved decisions

This proposal intentionally does not write SQL. Before implementation, the following details must be settled in the scoped engineering work:

1. **Direct adult Data API scope:** approved and fixed: SELECT only on `households`, `household_members`, `child_profiles`, `missions`, `mission_submissions`, `points_ledger`, and `household_unlocks`, with RLS and current membership isolation. `household_devices` remains server-only, including reads. All application writes use operation-specific server endpoints.
2. **Kid Mode database boundary:** approved and fixed for MVP: server-only endpoints; no direct table or RPC access from Kid Mode. No device cookie is to be passed as a Supabase access token.
3. **Privileged operation implementation:** select narrowly scoped server handlers and credentials; decide whether any database RPC is necessary. Avoid `SECURITY DEFINER` unless a documented need and separate review justify it.
4. **Membership revocation freshness:** approved requirement: immediate revocation, including requests carrying otherwise-valid JWTs. Server operations check authoritative current membership; direct Data API RLS must consult current authoritative membership state rather than relying only on stale JWT claims. Prove and test the safe, non-recursive lookup strategy before implementation.
5. **Parent step-up binding:** approved requirement: PIN verification is short-lived and bound to authenticated adult, household, and specific sensitive action or narrowly defined action category; invalidated on session or membership revocation. It is not a general authorization credential.
6. **Deletion and audit:** approved direction: server-controlled household/account deletion and minimal security audit events. Explicitly define any retained audit/security data, purpose, access restrictions, and retention period before implementation.
7. **Independent review:** strongly recommended and explicitly flagged in the overall pre-public-launch checklist, but not an unconditional hard gate for a limited friends-and-family phase. Complete an overall independent security review before public launch.

No table should be exposed to clients until schema, grants, RLS policies, server paths and positive/negative tests are complete. No production deployment or real household/child data is authorized by this proposal.


## 8. Friends-and-family rollout and public-launch review

The founder approved a distinct, controlled friends-and-family phase. This is a rollout boundary, not a separate security architecture.

- Testers must be explicitly approved; no public registration or discoverability.
- Retain Cloudflare Access protections initially. Any change to that protection requires a separate explicit decision.
- Define permitted tester data and the exact data-use boundaries before onboarding.
- Provide a tested way to revoke tester access and delete test data.
- Use the same adult magic-link authentication, household membership, device pairing, PIN step-up, and authorization model intended for public launch. No temporary/test-only authentication or authorization path.
- This phase is not automatically authorized by this design approval. Real household data, external onboarding, and changes to access protections require separately scoped approval.

Independent qualified security review is strongly recommended during development and must be explicitly tracked as a pre-public-launch checklist item. It is not an unconditional hard gate for every limited friends-and-family phase. Before public launch, the overall review should cover RLS and household isolation, adult authentication and immediate revocation, device pairing and Kid Mode, PIN verification/rate limiting, privileged server endpoints, deletion and audit behavior, and the negative authorization test suite.

## 9. Consolidated founder decisions and approval boundary

The following decisions have been approved for this design:

1. Kid Mode has no direct Supabase table or RPC access; all capabilities are server-only and allowlisted.
2. Parent direct Data API access is read-only and limited to the seven tables listed in Section 3.2. Device data remains server-only.
3. All application writes—including ordinary parent writes—go through operation-specific server endpoints.
4. Membership lookup must avoid naïve self-referential RLS recursion. Prefer a proven non-recursive invoker-safe approach; a `SECURITY DEFINER` helper requires separate review and strict controls.
5. Household membership revocation is immediate, including for requests with otherwise-valid JWTs.
6. PIN step-up is short-lived and bound to adult, household, and sensitive action; it cannot replace authentication or membership.
7. Household and adult-account deletion are server-controlled; retention must be explicit.
8. Audit logging is minimal and security-focused; never log PINs, device tokens, magic links, child-entered content, or unnecessary child data.
9. Independent security review is strongly recommended and flagged before public launch, but is not an unconditional hard gate for a limited friends-and-family phase.
10. Friends-and-family is a controlled rollout using approved testers, initial Cloudflare Access protection, defined data boundaries, revocation/deletion capability, and no public registration/discoverability.
11. Friends-and-family uses the same real adult authentication and authorization model as public launch—not a throwaway path.

**Approval boundary:** These are design approvals only. They do not authorize SQL, grants, RLS policies, functions, migrations, API implementation, Supabase settings changes, real household/child data, external onboarding, removal of Cloudflare Access, or production exposure. Those remain separately scoped decisions and implementation gates.
