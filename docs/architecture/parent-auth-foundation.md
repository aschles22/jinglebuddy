# Parent authentication foundation

## Status and boundary

This is a local implementation foundation for adult Supabase Auth. It is not production authorization, household membership, device trust, or permission to use real family or child data. The existing `/parent` route and its visible prototype PIN remain unchanged and are not protected by this flow.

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

## Deliberately deferred

- Parent registration, account recovery and recovery assurance.
- Household onboarding, household data operations, mission operations, and migration/protection of the existing prototype.
- Kid Mode server endpoints and an API allowlist. The current Kid Mode is still a client-side fictional-data prototype; its UI restrictions are not server authorization and must not be represented as such. No child-originated Supabase access is implemented.
- Household-device credentials, pairing, expiry and revocation.
- Parent PIN hashing, step-up verification, rate limits and lockout.
- Application-enforced 1-hour access-token, 12-hour inactivity and 7-day absolute session limits; Supabase token/cookie expiry is not a substitute for those policy controls.
- Sign-out-everywhere and server-managed session inventory/revocation.
- Operation-specific capability and composite resource-relationship enforcement for future domain endpoints.

The proxy only maintains the Supabase cookie session; it is not an authorization gate and does not protect `/parent` or any household operation. The new endpoint proves only that the current adult session and one active membership can be resolved for the requested household; it is not a general parent authorization API or proof of Kid Mode/device restrictions. Every future domain handler must independently call the relevant server-side resolver, enforce operation-specific capability and resource relationships, and validate device/Kid Mode context where applicable. SQL/RLS and HTTP/API authorization remain independent test layers. No endpoint is considered protected merely because a helper exists. No production exposure or real family/child data is authorized.
