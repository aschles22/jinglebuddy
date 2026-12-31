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
| `validate_device_credential_server` | service_role only | Mode-agnostic device check used by parent/session paths that apply their own mode rules |
| `validate_kid_device_credential_server` | service_role only | Kid Mode path; rejects parent-mode credentials |
| `validate_parent_device_credential_server` | service_role only | Parent PIN/recovery path; rejects Kid Mode devices |
| `bind_adult_session_to_parent_device` | service_role only | Binds one adult session to exactly one active parent-mode device |
| `issue_household_device` | service_role only | Pairing (server endpoint) |
| `revoke_household_device` | service_role only | **paired_by_user_id only** |
| `revoke_all_household_devices_for_caller` | service_role only | paired_by_user_id only |

## Credential rotation and registration concurrency

Supabase Auth refresh-token rotation is enabled in local configuration with a
10-second reuse interval. The separate `jb_as` application-session key is
issued only by the trusted magic-link callback. Each fresh registration creates a separate application session and preserves other valid sessions. Registrations are serialized per adult with a transaction-scoped advisory lock and capped at ten active sessions. Expired/inactive rows are revoked during registration. When a session first enters a parent PIN/recovery context, the server binds it to exactly one active parent-mode device; that session cannot be reused with another device. A second device must complete its own fresh magic-link authentication and receive a separate application session. Rotation does not extend the seven-day
absolute lifetime except when a new, trusted authentication callback creates a
new application session.

The application-session key is not rotated on every ordinary access-token
refresh. The Supabase refresh token and `jb_as` are separate credentials with
separate lifecycles.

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
| Multiple independent sessions / per-device binding | registration migration and `bind_adult_session_to_parent_device`; pgTAP `parent_pin_recovery_test.sql` |
| Device rolling / absolute / revoke | `private.validate_device_credential` + revoke RPCs; same pgTAP suite |
| Parent-mode-only PIN/recovery device | `private.validate_parent_device_credential`; pgTAP `parent_pin_recovery_test.sql` |
| Local / global sign-out | `POST /api/auth/sign-out` and `sign-out-everywhere`; unit `sign-out-routes.test.ts` + pgTAP revoke path |

All security tests use synthetic fixtures on the local Supabase stack. No hosted or production changes.
