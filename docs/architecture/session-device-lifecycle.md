# Session and device lifecycle (Issue #75 Slice 4)

## Status

Local, synthetic-data implementation. **Not production-ready.** No hosted changes.

## Registration

`register_adult_session` is **service_role only**. Auth callback proves identity
via `exchangeCodeForSession` + `getUser()`, then registers through the service
client. Authenticated clients cannot reset the 7-day absolute lifetime.

## Sign-out

| Endpoint | Behavior |
| --- | --- |
| `POST /api/auth/sign-out` | Revoke this application session; clear adult cookie; local Auth sign-out. Device credentials remain. |
| `POST /api/auth/sign-out-everywhere` | **Requires** application session cookie (fail closed if missing). Revokes devices **paired by this adult only** (`paired_by_user_id`), then all adult sessions; clears adult + device cookies; global Auth sign-out. |

## Device credentials

| Operation | Grant | Notes |
| --- | --- | --- |
| Issue | service_role only | Server endpoint after proven user + session |
| Revoke one | service_role only | Same |
| Revoke all (paired by me) | service_role only | Sign-out-everywhere; not household-wide |
| Validate (adult) | authenticated | Inventory / adult path |
| Validate (Kid Mode) | service_role only | `GET /api/kid/device-context` |

Kid Mode never receives direct database or RPC access.
