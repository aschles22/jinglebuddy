# Issue #75 Slice 5: Parent PIN trust-boundary audit

**Status:** Phase 0 source inspection and PIN establishment/verification/step-up implementation are merged in PR #117. Trusted-device recovery backend and multi-session support are implemented in the Issue #119 working branch; local/synthetic only, no hosted changes. Client UI, push/email notification delivery, and support-assisted recovery remain outside this implementation.

## Existing primitives inspected

### Adult identity and application session

- lib/supabase/auth-session.ts: protected parent operations use Supabase auth.getUser() (server-verified identity), then validate the HttpOnly jb_as application-session cookie through validateAdultSession, then query the caller's active household_members row with the cookie-backed Supabase client under RLS.
- lib/supabase/session-registry.ts: application session keys are 32 random bytes; only SHA-256 hashes are stored/passed to database RPCs. The database enforces per-session revocation, 12-hour inactivity, and seven-day absolute expiry. Fresh authentication on one device creates a separate session and does not revoke other device sessions; up to ten active sessions are permitted per adult. Validation is bound to auth.uid() and can touch last activity as part of ordinary authenticated request activity.
- lib/supabase/session-lifecycle.ts: jb_as is HttpOnly, Secure in production, SameSite=Lax, path /. Cookie expiry is not treated as authoritative; the database registry is.
- lib/supabase/proxy.ts: getClaims() is used for best-effort cookie refresh on auth routes. It is explicitly not an authorization gate; protected handlers must independently call getUser() and enforce application session and membership.

### Household membership

- resolveActiveAdultHouseholdContext treats the supplied household UUID only as an untrusted resource selector.
- Adult identity comes from getUser().
- Membership must be active for the same verified adult and requested household.
- Membership lookup uses the caller's cookie-backed client and RLS; it does not use service-role authority.
- requireApplicationSession: false is test-only and is not used by the PIN routes.

### Device trust

- lib/supabase/device-credentials.ts binds the HttpOnly jb_device cookie.
- lib/supabase/device-credential-registry.ts hashes opaque device credentials with SHA-256 and validates them through the service-role-only validate_device_credential_server RPC.
- Database validation rejects missing, expired, and revoked credentials and advances the rolling expiry only within the absolute expiry.
- Device credentials establish household/device trust, not adult identity or parent privileges. The database device row is household-linked, not child-specific.
- Current individual device revocation is limited to paired_by_user_id; it is not household-wide administration.

### Database authorization

- docs/architecture/supabase-authorization-matrix.md and the merged RLS migrations establish parent browser SELECT-only access to the seven approved household tables; household_devices and private lifecycle tables are server-only.
- supabase/audit/privilege_inventory.sql inventories schema/table/function ACLs, ownership, RLS, policies, role flags/memberships, triggers, and default privileges. The pgTAP privilege suites test client-role denials and privileged function grants.
- Existing privileged lifecycle functions use private-schema implementations, fixed search_path = pg_catalog, explicit identity/session/membership checks, revoked PUBLIC execution, and narrow wrappers/grants. The service-role credential bypasses RLS and is never treated as user identity.
- All new PIN persistence is in the non-exposed private schema with direct grants revoked, including from service_role. New public RPC wrappers are callable only by service_role; their implementations independently recheck session, active membership, and device state where relevant.

## Slice 5 implementation decisions

- One PIN is stored per adult account, not per household. This gives each parent an independent PIN while allowing the same adult to access multiple active households.
- PIN is a secondary step-up credential, not the adult login credential. Adult login uses magic-link authentication; valid adult session, active membership, and trusted-device validation authorize ordinary access. PIN is required only for operations explicitly designated as step-up protected.
- A previously paired device does not require PIN entry merely to sign in. A new device must complete separate household device pairing; PIN knowledge cannot pair a device or override device expiry/revocation.
- A successful step-up is bound to the verified adult, household, device, application-session hash, and current PIN version.
- Step-up lifetime is five minutes. The browser receives only an opaque random token in an HttpOnly, Secure-in-production, SameSite=Strict cookie scoped to /api/parent; only its SHA-256 hash is stored.
- Every future protected parent operation must independently revalidate adult Auth, application session, active household membership, linked device state, and the step-up record. validateParentStepUpForHousehold provides the shared server helper; step-up is not an Auth role, JWT claim, membership grant, or database privilege.
- PIN input is 6–12 numeric digits. The request parser accepts only householdId and pin, rejects extra authority fields, requires same-origin POST, and caps request bodies at 1 KiB.
- Argon2id is not available as a native node:crypto operation in the target Cloudflare Workers runtime. The runtime supports node:crypto scrypt, and approved Q9 explicitly permits scrypt when Argon2id is impractical. The implementation therefore uses fixed scrypt parameters (N=16384, r=8, p=1), a random 16-byte salt, and a 64-byte derived key. Parameters are encoded in the verifier and are not client-controlled.
- Rate limiting is durable in Postgres and scoped to both adult account and device. All verification requests are capped at 20 per five-minute window per scope. Failed PINs add progressive delays from the fourth failure (2 seconds, doubling to a 30-second cap); eight failures trigger a temporary five-minute lock. Failure state expires after 30 minutes and a successful verification clears failure delays without resetting the request quota. Database/rate-limit failures return a service error; verification fails closed.
- PIN establishment is one-time. Replacement is performed only by the Issue #119 trusted-device recovery flow after same-adult approval from a different paired device and one-time server authorization.

## Approved PIN recovery decision

Founder approval (2026-12-30): normal PIN recovery uses a different, already-paired household device to approve the reset. The approval must be bound to the same verified adult account that requested it; shared household-device possession or approval by the other parent is not sufficient. The approving device must independently confirm the same adult's identity. Approval is one-time, short-lived, replay-resistant, rate-limited, and invalidates all existing step-up authorizations when the PIN is replaced.

If no other trusted device is accessible, recovery must use a separately designed support-assisted adult verification process. Magic-link-only recovery is not permitted; support fallback must not be enabled until assurance, staffing, evidence handling, notification, audit, and abuse controls are documented. Recovery never pairs a new device or overrides device expiry/revocation. Children cannot participate in adult recovery.

Implementation ticket: [#119](https://github.com/aschles22/jinglebuddy/issues/119).

## Known integration dependency

The repository does not yet expose the complete parent device-pairing workflow. PIN establishment and verification require a valid existing jb_device cookie for the selected household. Issue #85 owns pairing and revocation business workflows; Issue #119 depends on #85 to address an already-paired device for same-adult recovery approval. Pairing remains distinct from adult identity and PIN step-up.

## Verification status

PR #117 merged with all required CI checks passing, including lint, typecheck, unit tests, clean local Supabase migrations, schema lint, privilege inventory, pgTAP, and Playwright end-to-end tests. No hosted Supabase project, production configuration, real account, or real household data was touched.
