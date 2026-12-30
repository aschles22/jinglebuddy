# Session and device lifecycle (Issue #75 Slice 4)

## Status

Local, synthetic-data implementation of server-enforced adult session lifecycle
and separate household-device credentials. **Not production-ready.** No hosted
Supabase Auth or database settings were changed.

## Module boundaries

| Module | Role | Unit-testable |
| --- | --- | --- |
| `lib/supabase/session-registry.ts` | Pure registry crypto + RPC calls | Yes (no `server-only`) |
| `lib/supabase/session-lifecycle.ts` | HttpOnly cookie binding | No (mock under Vitest) |
| `lib/supabase/device-credential-registry.ts` | Pure device credential logic | Yes |
| `lib/supabase/device-credentials.ts` | Device cookie binding | No (mock if needed) |
| `lib/supabase/auth-session.ts` | Adult + membership + registry check | Yes (pass `sessionKey`) |

Route handlers read the `jb_as` cookie and pass `sessionKey` into
`resolveActiveAdultHouseholdContext`. That keeps authorization logic free of
`next/headers` so Vitest can load it without the `server-only` package.

## Session lifecycle rules

| Control | Target | Enforcement |
| --- | --- | --- |
| Access-token lifetime | 1 hour | Local Supabase `auth.jwt_expiry = 3600` in `supabase/config.jsonc` |
| Inactivity timeout | 12 hours | `private.adult_sessions.last_activity_at` |
| Absolute lifetime | 7 days | `absolute_expires_at` at registration |

Refresh cannot extend absolute lifetime or revive inactivity-expired rows.

### Registration trust boundary

`public.register_adult_session` remains callable by `authenticated` so the
auth callback (after `exchangeCodeForSession`) can use the cookie-backed client.
Protection against late re-registration that would reset the 7-day absolute
lifetime:

1. The private function requires the JWT `iat` to be within the last 120 seconds
   (recent authentication event). Older JWTs cannot create a new application
   session.
2. Successful registration revokes all prior non-revoked registry rows for the
   same user (single active application session).

## Sign-out

| Endpoint | Behavior |
| --- | --- |
| `POST /api/auth/sign-out` | Revoke this registry row (**fail closed** if revocation fails), clear `jb_as`, local Auth sign-out |
| `POST /api/auth/sign-out-everywhere` | Revoke all registry rows, clear cookie, global Auth sign-out (fail closed on registry failure) |

**Limitation:** Already-issued access JWTs may remain valid until natural expiry
(~1 hour). Application registry checks fail closed immediately.

## Device credentials

Opaque tokens; SHA-256 hashes only. Never restore adult privileges. Pairing UX
deferred (#85).

| Operation | Path | Notes |
| --- | --- | --- |
| Issue | `issue_household_device` RPC + `writeDeviceCredentialCookie` | Requires active application session + membership. Server route only. |
| Validate | `validate_device_credential` | Extends `rolling_expires_at` (30d window, capped by absolute 90d). **Not granted to `anon`**; server-mediated path for Kid Mode. |
| Revoke | `revoke_household_device` | Requires active application session + membership. |

## Access-token lifetime verification

Local config (`supabase/config.jsonc`):

```jsonc
"jwt_expiry": 3600
```

The TypeScript constant `ACCESS_TOKEN_TARGET_SECONDS` documents the same target.
CI / local Supabase stack uses this config; Free-plan hosted projects cannot
override native Auth timeouts (see #113 / #114).

## Remaining Issue #75 work

- Slice 5: parent PIN and recovery
- Kid Mode allowlist and operation endpoints (#85)
- Full device pairing UX
- Hosted/production rollout (founder approval)
