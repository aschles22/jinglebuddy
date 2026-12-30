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
| Access-token lifetime | 1 hour | Supabase JWT `exp` |
| Inactivity timeout | 12 hours | `private.adult_sessions.last_activity_at` |
| Absolute lifetime | 7 days | `absolute_expires_at` at registration |

Refresh cannot extend absolute lifetime or revive inactivity-expired rows.

## Sign-out

| Endpoint | Behavior |
| --- | --- |
| `POST /api/auth/sign-out` | Revoke this registry row, clear `jb_as`, local Auth sign-out |
| `POST /api/auth/sign-out-everywhere` | Revoke all registry rows, clear cookie, global Auth sign-out |

**Limitation:** Already-issued access JWTs may remain valid until natural expiry
(~1 hour). Application registry checks fail closed immediately.

## Device credentials

Opaque tokens; SHA-256 hashes only. Never restore adult privileges. Pairing UX
deferred (#85).

## Supabase Free plan

Native inactivity/absolute Auth timeouts are Pro features. See #113 and #114.

## Remaining Issue #75 work

- Slice 5: parent PIN and recovery
- Kid Mode allowlist and operation endpoints (#85)
- Full device pairing UX
- Hosted/production rollout (founder approval)
