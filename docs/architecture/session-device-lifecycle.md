# Session and device lifecycle (Issue #75 Slice 4)

## Status

Local, synthetic-data implementation. **Not production-ready.** No hosted changes.

## Trust boundaries

| Operation | Grant | Notes |
| --- | --- | --- |
| `register_adult_session` | service_role only | Auth callback after code exchange |
| `validate_adult_session` | authenticated | Request-path session check (may touch activity) |
| `revoke_adult_session` | service_role only | `POST /api/auth/sign-out` |
| `revoke_all_adult_sessions_for_caller` | service_role only | `POST /api/auth/sign-out-everywhere` |
| `validate_device_credential` | service_role only | Mutates last_seen / rolling expiry |
| `validate_device_credential_server` | service_role only | Kid Mode path |
| `issue_household_device` | service_role only | Pairing (server endpoint) |
| `revoke_household_device` | service_role only | **paired_by_user_id only** |
| `revoke_all_household_devices_for_caller` | service_role only | paired_by_user_id only |

## Sign-out

| Endpoint | Behavior |
| --- | --- |
| `POST /api/auth/sign-out` | Require session cookie; service-role revoke this session; clear adult cookie; local Auth sign-out. Devices remain. |
| `POST /api/auth/sign-out-everywhere` | Require session cookie; service-role revoke devices paired by this adult + all sessions; clear cookies; global Auth sign-out. |

## Kid Mode

`POST /api/kid/device-context` — strict Origin; validates device cookie via service_role (updates activity). Not GET, because validation mutates rolling expiry.

Kid Mode never receives direct database or RPC access.

## Behavioral coverage (local only)

| Guarantee | Where enforced / tested |
| --- | --- |
| Access token 1 hour | `supabase/config.jsonc` `auth.jwt_expiry = 3600`; unit test `access-token-config.test.ts` |
| 12h inactivity / 7d absolute | `private.validate_adult_session`; pgTAP `session_device_lifecycle_test.sql` |
| Device rolling / absolute / revoke | `private.validate_device_credential` + revoke RPCs; same pgTAP suite |
| Local / global sign-out | `POST /api/auth/sign-out` and `sign-out-everywhere`; unit `sign-out-routes.test.ts` + pgTAP revoke path |

All security tests use synthetic fixtures on the local Supabase stack. No hosted or production changes.
