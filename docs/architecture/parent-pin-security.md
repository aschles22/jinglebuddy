# Parent PIN security (Issue #75 Slice 5)

**Status:** Local/synthetic implementation. Not production-ready. Recovery is blocked pending approval of an independent adult recovery-verification method. No hosted changes.

## Trust model

The parent PIN is a step-up gate layered on top of, never substituted for:

1. Supabase adult identity verified with auth.getUser().
2. A valid server-managed adult application session (jb_as) within inactivity and absolute lifetime.
3. Current active membership in the selected household.
4. A valid, unexpired, unrevoked household-linked device credential (jb_device).
5. The short-lived PIN step-up record.

The client supplies only a household selector and PIN. Adult identity, session, membership, and device context are resolved server-side. Client-provided user, role, device, household authority, mode, or verification claims are not accepted.

## PIN lifecycle and storage

- One PIN verifier per adult account; each adult parent has an independent PIN.
- PINs are 6–12 numeric digits.
- PINs are hashed server-side with scrypt because native Argon2 is unavailable in the target Cloudflare Workers node:crypto runtime; scrypt is the Q9-approved alternative when Argon2id is impractical.
- Parameters: N=16384, r=8, p=1, 16-byte random salt, 64-byte derived key.
- Only the encoded verifier and parameter metadata are persisted in private.parent_pins.
- The private table has no direct grants, including to client roles or service_role. A narrow service-role-only RPC retrieves the verifier for server-side comparison.
- Establishment is one-time. No reset/replacement endpoint exists while recovery proof remains unapproved.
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

The shared validateParentStepUpForHousehold server helper must be called by every parent operation that requires the PIN gate. Base adult/session/membership/device checks remain mandatory even when a step-up exists.

## Rate limiting and lockout

Rate-limit state is stored durably in private.parent_pin_rate_limits, scoped independently to the adult account and device:
- 20 verification requests per five-minute window per scope;
- progressive failure delay beginning at the fourth failed PIN (2 seconds, doubling, capped at 30 seconds);
- temporary five-minute lock after eight failures;
- failure state resets after 30 minutes;
- successful verification clears failure delays but does not reset the request quota;
- database/rate-limit errors fail closed.

These are initial engineering parameters, not production security certification. Revisit them with operational monitoring and abuse testing before real household data is introduced.

## Recovery

The approved Q9 policy requires magic-link-assisted adult identity verification and a separate adult recovery-verification proof. No independent proof mechanism has been approved; passkeys are currently excluded. Magic-link success alone is insufficient. Recovery and PIN replacement are intentionally not implemented until the founder approves the separate proof mechanism. Children cannot initiate or complete adult recovery.

## Audit and operational boundaries

- No client-side PIN comparison or rate-limit enforcement.
- No PIN, raw step-up token, session key, device credential, or recovery secret in logs.
- No service-role credential in the browser.
- Kid Mode receives no direct Supabase table, Data API, or RPC access.
- Parent browser Data API access remains SELECT-only on the approved tables.
- No generic privileged query/mutation endpoint.
- No hosted Supabase changes or real data in this implementation.
