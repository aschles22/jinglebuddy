# Chunk 3 service-role and audit review

**Status:** Local/DEV review against `main` after PR #195. Not a production certification.

## Service-role use

`createSupabaseServiceRoleClient()` is server-only (`lib/supabase/server.ts` imports `server-only`). `tests/unit/service-role-exposure.test.ts` checks that client components do not reference the service-role key or factory, and that Kid Mode client components do not construct a Supabase client.

Call sites fall into these narrow groups:

| Group | Examples | Required checks before the privileged call |
| --- | --- | --- |
| Adult session lifecycle | `/auth/callback`, sign-out, sign-out-everywhere | Verified Auth user / existing `jb_as` session |
| Parent context | `/parent`, households, PIN context | Adult session, membership, parent-device credential where the route requires it |
| Device pairing and inventory | pairing request/claim, preview, approve, rename, revoke, list | Origin, then adult/membership/parent-device as documented in the contract |
| PIN and recovery | establish, verify, recovery routes | Adult session, membership, trusted parent device; step-up on recovery approval |
| Missions | list/create/edit/assign/review | Adult session, membership, trusted parent device; step-up on approve |
| Kid Mode | `/kid`, kid pairing, device-context, missions, submissions | Kid-device credential; household derived from that credential |
| Notifications | list/read, security mailer lookups | Adult session, membership, trusted parent device |

No generic table or query proxy exists. Parent mission handlers use `service_role` table grants that match the operations they perform (`SELECT`/`INSERT`/`UPDATE` on missions, `SELECT` on child profiles, `SELECT`/`UPDATE` on submissions, `SELECT`/`INSERT` on the ledger). Client roles remain SELECT-only on the seven readable public tables and have no access to `household_devices`.

### Findings

1. **Resolved:** `review_mission_submission` previously trusted `p_user_id` without checking active household membership. The HTTP route already required membership, but the SQL operation now fails closed for a non-member or forged household selector.
2. **Resolved as defense in depth:** private tables had no client grants and no schema USAGE, but RLS was off. RLS is now enabled with no client policies.
3. **Accepted for local/DEV:** `service_role` bypasses RLS. Safety depends on each handler's server checks. Those checks are covered by unit, local acceptance, and Playwright tests; they are not a substitute for hosted review.
4. **Open for founder acceptance before UAT:** hosted catalog/grant review, production secret handling, and independent security review remain #67 gates.

## Audit-event coverage

| Event | Current record | Gap |
| --- | --- | --- |
| PIN recovery request/approve/reject/complete/cancel/expiry | `private.parent_pin_recovery_audit_events` | Retention schedule not approved |
| Device paired / revoked | `private.household_security_events` plus in-app notifications; local Mailpit email | No append-only history for rename, cancel, or preview |
| Mission approve / redo | Submission review columns and append-only `points_ledger` | No separate security-event row |
| Magic-link sign-in | Supabase Auth plus `private.adult_sessions` | No application audit table |
| Prototype localStorage | Cleared on load; no longer written | Not an audit store |

A complete append-only audit program is still a production/#67 item. This review does not invent retention policy.

## Direct Kid Mode / browser database access

Kid Mode client components call same-origin `/api/kid/*` routes only. Parent and Kid Mode pages load household data on the server. The leftover `jinglebuddy.prototype.v1` localStorage record is cleared and is no longer rewritten.
