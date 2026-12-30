# Parent device trust and PIN recovery decisions

**Founder-approved direction:** 2026-12-30. This document records the agreed product/security model. It does not authorize production rollout.

## Four independent controls

1. **Adult identity:** email magic-link authentication, verified server-side with Supabase `auth.getUser()`.
2. **Application session and household authorization:** valid server-managed adult session plus the adult's current active household membership.
3. **Device trust:** a separate opaque credential proving that this device is linked to the household and remains unexpired/unrevoked.
4. **PIN step-up:** an adult-account-specific credential required only for parent operations explicitly designated as sensitive.

None of these controls substitutes for another. In particular, the PIN is not a login password, does not establish household membership, and does not pair a device.

## Parent access experience

### First-time adult onboarding

The intended product flow is adult email/magic-link authentication, household creation or joining, household-device pairing, PIN establishment, then ordinary parent access. Registration, complete household onboarding, and pairing UX remain separate implementation work; do not imply that this complete flow is already implemented.

### Returning parent on a known device

The adult authenticates with the email magic-link flow. The server verifies adult identity, application session, active household membership, and the existing device credential. Ordinary parent access does not require PIN entry merely to sign in. The PIN is requested only when the adult performs an operation whose endpoint contract requires step-up.

### Parent on a new device

Magic-link authentication proves control of the adult account, but does not trust the new device. The device must complete the household's separate pairing workflow. PIN knowledge is never sufficient to pair a device, restore a revoked device, or bypass expiry. Pairing and revocation business workflows belong to Issue #85 and consume the credential/session primitives in Issue #75.

Household devices are household-linked and may be shared by either parent or either child. A device credential proves device trust, not which adult is currently using it. The server must independently authenticate the adult and validate that adult's active membership on every protected operation.

## PIN recovery — approved direction

PIN recovery replaces a secondary step-up credential; it is not adult-account recovery and not device pairing.

### Normal path: approval from another trusted device

1. The adult completes fresh magic-link authentication.
2. The server validates the adult's application session, active membership, and valid paired requesting device.
3. The adult requests a PIN reset.
4. A different already-paired device in the same household discovers the approval request through the authenticated recovery-request polling endpoint.
5. The approval is bound to the exact same adult account that requested recovery. Because devices are shared at household level, device possession alone and approval by the other parent are insufficient.
6. The approving device independently confirms the same adult's identity through a fresh magic-link-created application session (created within the preceding five minutes) before approval.
7. The server records a one-time, expiring approval bound to the adult, household, requesting and approving devices, and relevant sessions. The requesting device can establish a replacement PIN only while that approval and both device/session contexts remain valid.
8. Replacing the PIN increments the PIN version and invalidates all existing step-up authorizations and pending recovery approvals.

Approval is single-use, replay-resistant, rate-limited, auditable, and fail closed. Requests are limited to three per hour per device and five per hour per adult account; eight failed approval/completion attempts cause a 15-minute device lock. Only SHA-256 hashes of opaque request tokens are persisted. The backend provides authenticated polling and a private audit trail. Push/email delivery and a user-facing recovery UI are not implemented because no notification subsystem or recovery UI currently exists; do not claim that polling is a notification.

### Exceptional path: no other trusted device

A support-assisted recovery process is the approved direction for the exceptional case where the adult has no accessible second trusted device. It is not yet designed or implemented and must not be enabled until a separate adult verification procedure and operational safeguards are defined. Those safeguards include assurance standard, staffing/authorization, evidence handling and retention, notifications, audit trail, abuse controls, escalation, and availability. Email magic-link authentication alone is not enough.

### Recovery invariants

- Magic-link authentication alone never resets or bypasses the PIN.
- Another parent cannot reset the adult's PIN merely because both adults share a household or device.
- Children cannot initiate, approve, or complete adult PIN recovery.
- Recovery does not create or extend an adult session, grant membership, pair a device, override device expiry/revocation, bypass RLS, or grant database permissions.
- No offline recovery code, authenticator app, or SMS factor is required for the normal path.
- PINs, raw approval tokens, session keys, device credentials, and recovery proof are never logged.
- Recovery request and approval operations require strict origin/body validation, bounded inputs, durable rate limits, negative tests, and no-store responses.
- Adult application sessions are independently revocable; up to ten active sessions are allowed per adult. A session binds to exactly one parent-mode device on first parent PIN/recovery use. Current-device sign-out revokes only its session; sign-out-everywhere revokes all sessions.

## Ownership and tracking

- [Issue #75](https://github.com/aschles22/jinglebuddy/issues/75): adult identity, server session, device credential validation/lifecycle primitives, and PIN step-up.
- [Issue #85](https://github.com/aschles22/jinglebuddy/issues/85): operation-specific household/device business endpoints, pairing and revocation workflows, and the ability to address a paired device for approval.
- [Issue #119](https://github.com/aschles22/jinglebuddy/issues/119): implement trusted-device PIN recovery and define the support-assisted exceptional path.
- [Issue #76](https://github.com/aschles22/jinglebuddy/issues/76): operational recovery, monitoring, support procedures, and incident readiness.

All implementation remains local/synthetic until separately approved. The support-assisted fallback remains unavailable and is not implemented. No hosted Supabase changes, real household/child data, or production exposure are authorized by this decision.
