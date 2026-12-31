# Parent authentication foundation

## Status and boundary

This is a local implementation foundation for adult Supabase Auth. It is not production authorization or permission to use real family or child data. `/parent` now requires adult identity, application session, household membership, and parent-device trust. The retired client-only `1234` gate is gone. PIN verification is a separate short-lived step-up and is not currently enforced on ordinary parent operations.

## Authentication and authorization are separate layers

The parent PIN is **not** the parent's login password and is not the only gateway into JingleBuddy. The intended flow is:

1. Adult enters their email and completes the magic-link authentication flow.
2. Server validates the adult identity with `auth.getUser()` and the server-managed application session.
3. Server verifies the adult's active membership in the selected household.
4. The device must independently be linked to that household and pass expiry/revocation checks.
5. Ordinary parent access does not require PIN entry merely because the parent signed in. The PIN is requested only for operations explicitly designated as requiring step-up authorization.

On a previously paired device, magic-link authentication plus current session, membership, and device validation supports ordinary parent access without PIN entry at login. On a new device, magic-link authentication proves control of the adult account but does not establish device trust; a separate household device-pairing workflow is required. PIN knowledge is never a substitute for pairing and cannot override device expiry or revocation.

Household devices are household-linked and may be shared by either parent or either child. Device trust does not identify the current adult. Adult identity, household membership, device trust, and PIN step-up must be checked independently.

## Implemented in this slice

- Email magic-link request for existing Auth users only (`shouldCreateUser: false`).
- PKCE callback code exchange using the request-scoped Supabase SSR client.
- Server-confirmed identity lookup with `auth.getUser()`.
- Cookie-backed server session with HttpOnly, SameSite=Lax, path-wide cookies; Secure is enabled in production.
- Local sign-out.
- Exact-origin checks on state-changing form endpoints and local-only redirect validation.
- Dynamic auth routes to prevent shared caching of session-bearing responses.
- Next.js 16 `proxy.ts` refreshes cookie-backed sessions on sign-in, auth, and auth API paths using `auth.getClaims()`; refreshed cookies are synchronized to the request and response, with private/no-store cache headers.
- A shared adult resolver uses `auth.getUser()` for a fresh Auth-server identity check and fails closed for missing, expired, invalid, or revoked sessions.
- `resolveActiveAdultHouseholdContext()` derives the adult ID from `getUser()`, then checks the requested household selector against that adult's active `household_members` row through the cookie-backed Supabase client and existing RLS policy. It returns only the verified user, household, and membership IDs; it never accepts a client-supplied user ID or uses service-role access.
- `GET /api/parent/household-context?householdId=...` is the first protected HTTP read. It calls the active-adult-household resolver on every request, fails closed when identity or membership cannot be verified, and returns only an authorization confirmation plus the verified household ID. Responses are private/no-store. Route-level HTTP tests cover missing and malformed selectors, failed membership resolution, resolver/server setup errors, successful resolution, and forged actor/role/mode query parameters being ignored.

## Environment

Set these values in an untracked local `.env.local` file:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Use only a dedicated non-production Supabase Auth test project and synthetic test identities. Do not add credentials to Git. The publishable key is intended for client exposure, but this slice uses it only from server code. Never use a secret/service-role key here.

Configure the Supabase Auth site URL and allowed redirect URL to match the local origin and `/auth/callback`. This repository change does not alter hosted Auth settings, send real email, or create live accounts.

## Later local/DEV work now present

The original foundation slice above is no longer the whole parent path. Local/DEV now also includes application-session limits, household-device pairing, parent PIN establishment/verification/recovery, sign-out-everywhere, and parent mission APIs. Those additions remain local/synthetic and are not production authorization.

## Still deferred or incomplete

- Production/hosted Auth, email, and secrets configuration.
- Complete household onboarding and invitations.
- Kid Mode sample UI replacement; child-device inventory/scan UI remains on later tickets.
- Founder decision on which parent operations require PIN step-up (#135). `validateParentStepUpForHousehold()` currently has no callers.
- Atomic mission approval plus points-ledger insert (Chunk 3 / #85 / #74).
- Independent security review and production exposure.

The proxy refreshes cookie-backed sessions; it is not by itself an authorization gate. Protected handlers must independently resolve adult session, membership, and device trust where required. PIN step-up is an additional check only after founder policy designates the operation. No production exposure or real family/child data is authorized.
