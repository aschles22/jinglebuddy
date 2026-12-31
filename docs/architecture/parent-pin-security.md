# Parent PIN security (Issue #75 Slice 5)

**Status:** PIN establishment, step-up verification, Parent home UI, and trusted-device recovery are implemented locally with synthetic data. Push/email notification delivery is not included. Support-assisted recovery remains documentation-only. No hosted changes. PIN verification is not currently enforced on ordinary parent operations; `validateParentStepUpForHousehold()` has no callers. Which operations require step-up remains a founder decision on Issue #135.

## Trust model

The parent PIN is a secondary step-up gate, not a login credential. It is layered on top of, and never substitutes for:

1. Supabase adult identity verified with auth.getUser().
2. A valid server-managed adult application session (jb_as) within inactivity and absolute lifetime. Adults may hold multiple independently revocable sessions (up to ten active sessions) across trusted devices; one device's fresh sign-in does not revoke another device's session. Each session is bound to exactly one parent-mode device on first use of the parent PIN/recovery context; a second device must complete a fresh magic-link sign-in and receive its own application session.
3. Current active membership in the selected household.
4. A valid, unexpired, unrevoked household-linked parent-mode device credential (jb_device).
5. The short-lived PIN step-up record when an operation requires it.

The client supplies only a household selector and PIN. Adult identity, session, membership, and device context are resolved server-side. Client-provided user, role, device, household authority, mode, or verification claims are not accepted.

## Parent sign-in and device behavior

- Initial adult access uses the adult email magic-link authentication flow. Household onboarding/membership and device pairing are separate authorization steps.
- On a previously paired device, successful adult authentication plus valid session, active membership, and device validation allows ordinary parent access without entering the PIN merely to sign in.
- A PIN is requested only when the parent performs an operation explicitly designated as requiring step-up.
- On a new device, magic-link authentication proves control of the adult account but does not trust/pair the device. The device must complete the separate household device-pairing flow. Knowing the PIN must never pair a device or override expiry/revocation.
- Device trust is household-linked and may be shared by either parent; adult identity and PIN remain account-specific.

## PIN lifecycle and storage

- One PIN verifier per adult account; each adult parent has an independent PIN.
- PINs are 6–12 numeric digits.
- PINs are hashed server-side with scrypt because native Argon2 is unavailable in the target Cloudflare Workers node:crypto runtime; scrypt is the Q9-approved alternative when Argon2id is impractical.
- Parameters: N=16384, r=8, p=1, 16-byte random salt, 64-byte derived key.
- Only the encoded verifier and parameter metadata are persisted in private.parent_pins.
- The private table has no direct grants, including to client roles or service_role. A narrow service-role-only RPC retrieves the verifier for server-side comparison.
- Establishment is one-time; replacement requires the approved trusted-device recovery flow.
- Plaintext PINs and verifier material are never returned or logged.

## Verification and step-up

POST /api/parent/pin/establish and POST /api/parent/pin/verify require same-origin requests, strict JSON envelopes, adult session and active membership, and a valid device linked to the selected household.

Successful verification creates a random opaque token. Only its SHA-256 hash is stored in private.parent_step_up_authorizations; the raw token is delivered in an HttpOnly cookie scoped to /api/parent.

The step-up is bound to:
- adult user ID;
- household ID;
- device ID;
- application-session hash;
- current PIN version.

The record expires after five minutes. Validation rechecks the adult session, active membership, device expiry/revocation, and current PIN version. Session sign-out/revocation, membership revocation, device revocation, PIN version change, or expiry therefore invalidates step-up. A step-up token cannot be replayed across a household, device, adult, or session.

The shared `validateParentStepUpForHousehold` server helper must be called by every parent operation that requires the PIN gate. It currently has no callers. Base adult/session/membership/device checks remain mandatory even when a step-up exists. Adult authentication proves identity, device trust proves a paired browser, and PIN verification creates a short-lived step-up. Do not describe PIN verification as a security boundary for operations that do not enforce it. The draft action matrix for founder review is in [parent-pin-step-up-action-matrix.md](./parent-pin-step-up-action-matrix.md). The exact operation inventory requiring PIN step-up remains open on Issue #135; do not infer that every parent read requires a PIN.

## Rate limiting and lockout

Rate-limit state is stored durably in private.parent_pin_rate_limits, scoped independently to the adult account and device:
- 20 verification requests per five-minute window per scope;
- progressive failure delay beginning at the fourth failed PIN (2 seconds, doubling, capped at 30 seconds);
- temporary five-minute lock after eight failures;
- failure state resets after 30 minutes;
- successful verification clears failure delays but does not reset the request quota;
- database/rate-limit errors fail closed.

These are initial engineering parameters, not production security certification. Revisit them with operational monitoring and abuse testing before real household data is introduced.

## Implemented trusted-device recovery (Issue #119)

PIN recovery is recovery of a secondary step-up credential, not recovery of the adult account and not authorization to pair a new device.

**Normal path — trusted-device approval:**
1. The adult completes fresh magic-link authentication and the server verifies the adult's current application session, active household membership, and valid requesting-device pairing.
2. The adult requests a PIN reset.
3. A different, already-paired parent-mode device in the same household discovers the request through authenticated polling.
4. Approval is bound to the exact same adult account that requested recovery. Because household devices may be shared, device possession or approval by the other parent is not sufficient. The approving device must independently confirm the same adult's identity in its parent session.
5. The requesting device may establish a replacement PIN only after the server validates a one-time, expiring approval.
6. PIN replacement increments the PIN version and invalidates every existing step-up authorization and pending recovery approval.

**Exceptional path — no other trusted device:** use a support-assisted recovery process only after a separate adult verification procedure and operational safeguards are designed and documented. Do not silently fall back to email-only recovery. Define assurance, evidence handling, notifications, audit, abuse controls, staffing, and availability before offering this capability.

**Required invariants:**
- Magic-link authentication alone never resets or bypasses the PIN.
- One parent cannot reset the other parent's PIN merely because they share a household or device.
- Children cannot initiate, approve, or complete adult PIN recovery.
- Recovery cannot create/extend an adult session, grant membership, pair a device, override device expiry/revocation, bypass RLS, or grant database permissions.
- Approval is opaque, short-lived, single-use, replay-resistant, bound to adult/household/requesting and approving devices and relevant sessions, and stored only as a hash where persisted.
- Recovery requests are limited to three per hour per requesting device and five per hour per adult account. Completion attempts are reserved before PIN hashing and limited to ten per five minutes per adult/device. Failed approval and completion attempts trigger a 15-minute device-scoped lock after eight failures. Persistence or verification errors fail closed.
- Record request, approval, completion, cancellation, rejection, and observed expiry in the private audit log. Authenticated polling endpoints expose pending same-adult requests to a second device and non-secret audit notifications to active household adults. Push/email delivery and UI presentation are not implemented.
- Never log PINs, raw tokens, recovery proof, or reusable secrets.

## Audit and operational boundaries

- No client-side PIN comparison or rate-limit enforcement.
- No PIN, raw step-up token, session key, device credential, or recovery secret in logs.
- No service-role credential in the browser.
- Kid Mode receives no direct Supabase table, Data API, or RPC access.
- Parent browser Data API access remains SELECT-only on the approved tables.
- No generic privileged query/mutation endpoint.
- No hosted Supabase changes or real data in this implementation. The exceptional support-assisted fallback is not available; do not bypass the second-device requirement.
