# Session and device lifecycle (Issue #75 Slice 4)

## Status

Local, synthetic-data implementation of server-enforced adult session lifecycle
and separate household-device credentials. **Not production-ready.** No hosted
Supabase Auth or database settings were changed.

## Module boundaries

| Module | Role | Unit-testable |
| --- | --- | --- |
| `session-registry.ts` | Pure registry crypto + RPC | Yes |
| `session-lifecycle.ts` | HttpOnly cookie binding | No (mock) |
| `device-credential-registry.ts` | Pure device credential logic | Yes |
| `device-credentials.ts` | Device cookie + Kid Mode path | No (mock) |
| `auth-session.ts` | Adult + membership + registry | Yes (pass `sessionKey`) |

## Session lifecycle

| Control | Target | Enforcement |
| --- | --- | --- |
| Access-token lifetime | 1 hour | Local `auth.jwt_expiry = 3600` in `supabase/config.jsonc` |
| Inactivity timeout | 12 hours | `private.adult_sessions.last_activity_at` |
| Absolute lifetime | 7 days | `absolute_expires_at` at registration |

### Registration trust boundary

`public.register_adult_session(uuid, bytea)` is granted **only to `service_role`**.
The auth callback proves identity via `exchangeCodeForSession` + `getUser()`, then
registers through the service-role client. Authenticated clients cannot call
registration, so a refreshable JWT cannot reset the 7-day absolute lifetime.

## Sign-out

| Endpoint | Behavior |
| --- | --- |
| `POST /api/auth/sign-out` | Fail closed if registry revoke fails; clear adult cookie; local Auth sign-out. Device credentials remain (Kid Mode may stay available). |
| `POST /api/auth/sign-out-everywhere` | Revoke **all** application sessions **and** all household device credentials for the adult's households; clear adult + device cookies; global Auth sign-out. Fail closed on registry or device revoke failure. |

## Device credentials

| Operation | Path | Notes |
| --- | --- | --- |
| Issue | `issue_household_device` + cookie write | Requires **specific** application session key + membership |
| Validate (adult) | `validate_device_credential` | Authenticated; extends rolling expiry |
| Validate (Kid Mode) | `GET /api/kid/device-context` → `validateReturningDeviceCredential()` | service_role-only RPC; server reads HttpOnly cookie; returns `{ deviceId, householdId }` |
| Revoke one | `revoke_household_device` | Requires **specific** application session key + membership |
| Revoke all | `revoke_all_household_devices_for_caller` | Used by sign-out-everywhere |

Kid Mode never receives direct database or RPC grants.

## Remaining

- Slice 5 PIN/recovery; full pairing UX (#85); hosted rollout (founder approval)
