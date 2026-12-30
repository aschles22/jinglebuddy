# Kid Mode HTTP request boundary

**Status:** First local implementation phase for Issue #85. This defines and tests an untrusted request-envelope boundary; it is not an authenticated Kid Mode endpoint and does not complete Issue #85 or Issue #75.

## Submission request contract

The planned first Kid Mode write is mission submission:

- Method: `POST`.
- Content type: `application/json`.
- Origin must exactly match the request URL origin.
- Body is limited to 4 KiB.
- The only accepted body field is `missionId`, a UUID resource selector.
- Reject unknown fields, including client-supplied `userId`, `householdId`, `childId`, `deviceId`, `role`, `mode`, `points`, and `status`.
- Reject malformed JSON, malformed identifiers, oversized bodies, missing/wrong content type, and cross-origin requests.

The parser is implemented in `lib/kid-mode/request-boundary.ts`. Its unit tests exercise positive parsing and direct-request negative cases, including forged actor, household, child, device, role, mode, points, and status claims.

## Mandatory authorization after parsing

The parsed `missionId` is untrusted and is never authority. A future route must, in order:

1. Validate a separate opaque household-device credential using the server-side lifecycle primitive owned by Issue #75. Do not accept a client-supplied device ID as proof.
2. Resolve the device's household and current expiry/revocation state from trusted server-side state.
3. Resolve the mission and assigned child from the database using that verified household scope; do not accept household or child authority from the request.
4. Enforce that the mission is eligible for Kid Mode submission and that the child/device relationship is valid.
5. Perform the submission through a narrow operation-specific server transaction and return a minimal response.
6. Use private/no-store responses and fail closed for missing, expired, revoked, mismatched, or unverifiable credentials and resources.

Kid Mode must never call Supabase tables, the Data API, or RPC directly. No generic query proxy is allowed.

## Deliberately not implemented here

The device credential validation/pairing/revocation primitive is not yet available; it belongs to Issue #75 formal Slice 4. Therefore this PR intentionally does not expose a submission route that could be mistaken for authenticated or authorized. It also does not write to the database, change RLS/grants, or claim to enforce household/child/device relationships. The next integration step is to add the protected route only after the #75 device validator exists.

## Environment and safety

Local unit tests only; no hosted Auth/database configuration, migration, production deployment, service-role credential, real account, email, household, or child data. This change is additive and rollback is removal of the helper, tests, and this contract document.
