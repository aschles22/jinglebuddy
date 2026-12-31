# Issue #74 authorization verification

Engineering specification only; no production exposure authorized.

## CRUD authorization matrix

R = authenticated adult read with active household membership; X = direct client access denied; S = operation-specific trusted server path requiring independent authorization. Anonymous and linked-device-only contexts have X for all direct CRUD operations.

| Table | SELECT | INSERT | UPDATE | DELETE | Server requirements |
|---|---|---|---|---|---|
| households | R | X | X | X | S: adult household administration |
| household_members | R (own active episode only) | X | X | X | S: validate adult and membership |
| child_profiles | R | X | X | X | S: parent profile management |
| household_devices | X | X | X | X | S: pairing, expiry, revocation |
| missions | R | X | X | X | S: parent create, assign, edit, delete |
| mission_submissions | R | X | X | X | S: restricted Kid Mode submit; parent approve/redo |
| points_ledger | R | X | X | X | S: controlled append and deletion; ordinary UPDATE prohibited |
| household_unlocks | R | X | X | X | S: progression rules pending #88 |

Never trust client household, child, parent, role or mode identifiers. Device trust cannot confer adult privileges; PIN verification cannot elevate session or RLS privileges. Missing, expired, revoked or inconsistent context fails closed.

## Chunk 3 acceptance: atomic mission approval and points

Chunk 3 implements this as `public.review_mission_submission`, a single transactional database operation. Retries after a successful approval return `already_approved` and do not insert a second ledger row.

Acceptance for #85 and #74:

- Approval and the points-ledger insert must happen in **one transactional database operation**, not as a client or application retry sequence.
- Tests must cover failure mid-way so a submission cannot be left approved without its ledger row, or awarded without approval.
- Tests must cover retries and concurrency so a submission awards points **exactly once**. Retry coverage is in `supabase/tests/atomic_mission_review_test.sql`. Concurrent coverage is in `tests/local/concurrent-mission-review.mjs`, run by `npm run test:local`.

## Independent database RLS suite: supabase/tests/

Use synthetic households A/B and distinct active/revoked adult memberships. Assert anonymous CRUD denied for all eight tables, authenticated writes denied for all eight, own-household reads permitted for seven readable tables, foreign reads denied, membership SELECT limited to own active episode, and device table inaccessible to clients. Test missing identity, revoked membership and forged foreign IDs. Run as anon/authenticated database roles, never as table owner or service_role. Assert no mutation on denial.

## Independent server/API suite: tests/security/

For each implemented endpoint test forged household, child, parent, mission and submission IDs; missing/expired/revoked sessions; revoked/expired device links; forged roles and mode flags; device-only parent operations; successful PIN with invalid underlying authorization; and cross-household access. Direct Kid Mode requests to create/assign missions, approve/redo, administer households and adjust points must fail. Assert denied response, no data disclosure and no mutation. Inventory every privileged server path and verify equivalent server-side authorization independently of RLS. Do not report these tests as passing until endpoints and fixtures exist.

## Privilege inventory and verification

The reviewed initial migration declares three private trigger functions: validate_household_time_zone, prevent_submission_child_change and prevent_points_ledger_update; their EXECUTE grants are revoked from PUBLIC, anon, authenticated and service_role. No application views or RPCs are declared in the reviewed migrations, but this does not establish the live catalog state. Audit pg_class, pg_proc, pg_policies, pg_namespace, pg_default_acl, effective table/function/schema privileges, view security context, SECURITY DEFINER functions, search_path, RPC exposure and BYPASSRLS roles against an explicit allowlist in a disposable migrated database.

## Gates

- [ ] Run database RLS negative tests.
- [ ] Verify live catalog views/functions/RPC grants and default privileges.
- [ ] Implement and run separate API authorization tests.
- [ ] Test privileged server bypass paths.
- [ ] Record independent security review and founder approval before production exposure.
