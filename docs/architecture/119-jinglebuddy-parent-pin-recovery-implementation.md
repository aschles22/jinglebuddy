# 119 — Parent PIN trusted-device recovery implementation

**Status:** Backend implementation on branch `feat/issue-119-trusted-device-pin-recovery`. Local/synthetic only. No hosted Supabase or production changes.

## Scope

Implement recovery of the adult-account PIN step-up credential. This does not recover an adult account, pair a device, grant membership, or bypass the normal adult session/device trust checks.

## Threat model

### Assets to protect

- Adult-account PIN verifier and PIN version.
- Request token and its server-side hash.
- Requesting and approving adult application-session bindings.
- Household/device trust state and approval/completion state.
- Existing step-up authorizations and the private recovery audit trail.

### Threat actors and abuse cases

- A different household adult attempting to reset another adult's PIN.
- A child or Kid Mode device attempting to initiate or approve adult recovery.
- An attacker controlling only one of the two required device/session contexts.
- A stale, revoked, expired, or cross-household device/session.
- Cross-site request forgery, guessed/replayed request identifiers, stolen/replayed tokens, concurrent approval/completion races, and online guessing/denial-of-service attempts.

### Trust assumptions and controls

- Supabase Auth `getUser()` is the adult identity source; client-supplied adult IDs are never trusted.
- The `jb_as` application session is independently registered at magic-link callback and is bound to one parent-mode device on first PIN/recovery use.
- Device trust is independently checked through the parent-mode device credential verifier; a Kid Mode credential cannot satisfy the parent recovery context.
- Service-role-only RPCs recheck session, membership, household, device, expiry, and single-use state in the database.
- Request token is 256-bit random and persisted only as a hash; approval and completion are atomic and replay-resistant.
- Same-origin POST checks, bounded bodies, per-device/account request limits, pre-hash completion reservation, progressive failure lockout, and private audit records reduce CSRF, guessing, and abuse risks.
- A failure of auth, device validation, session binding, rate-limit persistence, or database state fails closed.

## Session model change

The previous session-registration function revoked every other adult session on fresh authentication. That made the approved two-device flow impossible: authenticating on the approving device revoked the requesting device's session.

The new migration keeps per-user transaction serialization, per-session hashes, 12-hour inactivity expiry, seven-day absolute expiry, and independent revocation, but preserves other valid sessions. Up to ten active sessions per adult are allowed. A session is bound to exactly one active parent-mode device on its first parent PIN/recovery context; it cannot subsequently be reused with a different device. Current-device sign-out revokes its own session; sign-out-everywhere revokes all sessions and continues to clear paired device credentials according to the existing behavior. Expired/inactive rows are revoked during registration.

## Recovery lifecycle

1. The requesting device must have a verified adult Auth identity, valid `jb_as` session bound to that device, active household membership, and an active **parent-mode** household device credential.
2. The request endpoint creates a random 256-bit token. Only its SHA-256 hash is persisted. The raw token is placed in a Secure-in-production, HttpOnly, SameSite=Strict cookie scoped to the recovery endpoints.
3. The recovery request expires after 15 minutes. Requests are limited to three per hour per adult/device and five per hour across the adult account. A new request invalidates prior outstanding requests for that adult.
4. A different parent-mode device in the same household can poll the authenticated request-list endpoint. Only pending requests belonging to the same adult are returned; the requesting device is excluded.
5. Approval requires a separately authenticated session for the same adult on the other device. The approving application session must have been created by the magic-link callback within the preceding five minutes. The database rechecks the session, adult, membership, household, both devices, request expiry, and different-device constraint.
6. Failed approval and completion attempts are tracked per adult/device; eight failures cause a 15-minute lock. Completion attempts are reserved before PIN hashing and limited to ten per five minutes per adult/device. Approval is atomic and one-time.
7. The requesting device completes recovery with its original request cookie and a new 6–12 digit PIN. The database rechecks the requester session/device and the approving session/device, consumes the request, increments PIN version, and revokes all outstanding step-up grants and pending recovery requests.
8. The requester can cancel an unapproved request. Expiry is enforced at every operation and expired requests are recorded when observed during a subsequent request creation.

## Server endpoints

| Method and path | Purpose |
|---|---|
| `POST /api/parent/pin/recovery/request` | Create a recovery request on the requesting device |
| `GET /api/parent/pin/recovery/requests?householdId=...` | Poll pending same-adult requests from another paired device |
| `POST /api/parent/pin/recovery/approve` | Approve on a different device after fresh same-adult magic-link authentication |
| `POST /api/parent/pin/recovery/complete` | Establish replacement PIN on the requesting device |
| `POST /api/parent/pin/recovery/cancel` | Cancel the requesting device's pending unapproved request |
| `GET /api/parent/pin/recovery/notifications?householdId=...` | Poll non-secret recovery audit events as an active household adult |

All POST routes enforce same-origin, bounded JSON bodies, reject unexpected fields, derive adult/session/device context server-side, and fail closed on database errors. Kid-mode device credentials are rejected by the parent-device verifier.

## Persistence and audit

- Recovery request table: hashed opaque token, adult, household, requester device/session, expiry, approval device/session, and terminal state.
- Rate-limit tables: request counts capped at three per hour per adult/device and five per hour per adult account; completion reservations capped at ten per five minutes per adult/device; failed approval/completion attempts tracked per adult/device with a 15-minute lock after eight failures.
- Private audit table: requested, approved, rejected, completed, cancelled, and lazily observed expired events. No PIN, token, session key, device credential, or recovery proof is stored in audit metadata.
- Tables are in the private schema with direct access revoked from client roles and service_role. Narrow public RPC wrappers are service_role-only.

## Notification and UI boundary

Repository inspection found no existing push/email notification-delivery subsystem or PIN-recovery UI. This backend therefore provides authenticated polling feeds for both pending same-adult approval requests and non-secret household audit notifications, not push/email delivery. A parent-device UI must poll and present those results to adults. A client UI and real-time/push delivery remain integration work; do not claim that the backend sends push/email notifications. No external delivery provider or credentials are introduced.

## Exceptional support-assisted recovery

Support-assisted recovery is not implemented or enabled. It must not become an email-only fallback. A future operational ticket must define identity assurance, staffing and authorization, evidence handling/retention, notifications, audit, abuse controls, escalation, and availability before it can be offered.

## Security invariants

- Same adult account, same household, different active parent-mode devices.
- Both application sessions must remain independently valid; approval session must be freshly registered within five minutes.
- Membership and device trust are rechecked in the database at approval and completion.
- PIN recovery cannot pair or restore a device, create/extend sessions, grant membership, or bypass RLS.
- Approval and completion are one-time, expiry-bound, replay-resistant, and fail closed.
- PIN version increment invalidates all prior step-up authorizations.
- No secrets are logged or returned to the second device.
- Local/synthetic fixtures only; no hosted changes or production rollout.
