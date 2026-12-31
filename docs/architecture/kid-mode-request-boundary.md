# Kid Mode HTTP request boundary and submission operation

**Status:** First authenticated Kid Mode write for Issue #85. Implemented against the local schema and service-role-only device lifecycle primitives. Local synthetic-data implementation only; not production-ready.

## Submission request contract

The first Kid Mode write is mission submission:

- Method: `POST` to `/api/kid/submissions`.
- Content type: `application/json`.
- Origin is required and must match the shared browser-mutation allowlist: the configured site origin, plus both local loopback origins in development. A missing Origin is rejected.
- Body is limited to 4 KiB.
- The only accepted body field is `missionId`, a UUID resource selector.
- Reject unknown fields, including client-supplied `userId`, `householdId`, `childId`, `deviceId`, `role`, `mode`, `points`, and `status`.
- Reject malformed JSON, malformed identifiers, oversized bodies, missing/wrong content type, and cross-origin requests.

A successful response is `201 { "submitted": true }`. The response intentionally omits household, child, device, and submission identifiers. A repeated submission while pending, or after approval, returns `409`. Missing/invalid device credentials return `401`; an unavailable, unassigned, or cross-household mission returns a generic `403`; verifier, configuration, and unexpected database failures return `503`. Responses are private/no-store.

## Trust and authorization

1. The route checks the request Origin against `NEXT_PUBLIC_SITE_URL` and parses the untrusted request envelope.
2. The server reads the HttpOnly `jb_device` cookie and validates its opaque credential through `validate_kid_device_credential_server` using the server-only service-role client. Parent-mode credentials are rejected.
3. The validated device state supplies the household and device identifiers. No client-supplied household, child, user, role, or device identifier is accepted.
4. The atomic database operation rechecks the device's household, kid-mode, revocation, and expiry under a row lock. It locks the mission row, verifies that the mission belongs to that household and has an assigned child, and derives the child identity from `missions.assigned_child_id`.
5. The browser never calls Supabase tables, Data API, or RPC. The service-role key remains server-only. The only newly exposed RPC is the operation-specific `submit_mission_for_device`, executable by `service_role` only; its implementation lives in `private` and is not directly executable by application roles.

A household device is household-scoped, not child-scoped. Multiple parents can each have household-linked devices and both can use either child's assigned missions. The child identity for a submission is the child assigned to the selected mission. A device credential does not authorize adult operations.

## Submission lifecycle and concurrency

- First submission creates cycle 1 with `pending_approval`.
- A pending submission cannot be submitted again; the route returns `409`.
- A `redo_requested` latest cycle permits a new cycle with the next monotonically increasing cycle number.
- An `approved` latest cycle is terminal and cannot be resubmitted.
- The mission row is locked while checking the latest cycle and inserting the next row. Concurrent attempts serialize; the unique mission/cycle constraint and one-pending-per-mission index remain additional database safeguards.
- The child is copied from the mission assignment into the immutable submission child snapshot.
- Submission awards no points. Parent approval remains a separate operation and is the only points-award boundary.

## Database privilege boundary

Migration `20261230170000_kid_mode_mission_submission.sql` adds the narrow transaction. Migration `20261231210000_kid_mode_submission_device_mode.sql` requires `intended_mode = 'kid'` inside that transaction. The public wrapper has EXECUTE granted only to `service_role`; PUBLIC, `anon`, and `authenticated` are revoked. The private implementation is not directly executable by those roles or by `service_role`. It rechecks the device inside the transaction so a concurrent device revocation cannot race a successful submission.

## Tests and local verification

- `tests/unit/kid-mode-request-boundary.test.ts`: malformed/forged envelope, origin, content type, size, and method cases.
- `tests/unit/kid-mode-submissions-route.test.ts`: success, derived trusted context, forged-field rejection, missing/invalid/parent-mode device, conflict, cross-household/unassigned denial, and fail-closed errors.
- `tests/unit/kid-mode-device-validation.test.ts`: strict Kid Mode and parent verifier success, invalid credential, and infrastructure-failure behavior.
- `tests/unit/device-credential-registry.test.ts`: existing device credential helper behavior.
- `supabase/tests/kid_mode_submission_test.sql`: SQL-level privilege boundary, mission-derived child, pending state/no points, duplicate rejection, redo cycle, parent-mode rejection, cross-household/unassigned rejection, and revoked-device rejection.

Run `npm test` and `supabase test db` in the local development environment. This implementation has not been deployed or run against a hosted database. No hosted DB changes, production deployment, real household/child data, live email, or production secrets are included.

## Deliberately excluded

This change does not implement Kid Mode mission listing, parent mission CRUD, approval/redo endpoints, points awards, device pairing UX, household-wide device management, PIN/recovery, or production readiness. Those remain separate Issue #85/#75 work.
