# Browser mutation Origin policy

**Status:** Implemented for local/DEV cookie-authenticated HTTP mutations. This is not a completed production security review.

## Policy

Cookie-authenticated browser mutations fail closed on Origin:

1. `POST`, and any future `PUT`/`PATCH`/`DELETE`, must send an `Origin` header.
2. A missing `Origin` is rejected with `403`.
3. An `Origin` that is not on the allowlist is rejected with `403`.
4. `Referer` is not accepted as a fallback.
5. Hosted production accepts only `NEXT_PUBLIC_SITE_URL`.
6. Local defaults accept both `http://127.0.0.1:3000` and `http://localhost:3000`, including when a loopback `NEXT_PUBLIC_SITE_URL` is served with `NODE_ENV=production`.

Same-origin `GET` reads may omit `Origin`. If a read sends `Origin`, it must still match the allowlist.

The shared helpers are `checkMutationOrigin()` and `checkReadOrigin()` in `lib/supabase/request-origin.ts`.

## Why Origin is required

These endpoints authenticate with cookies (`jb_as`, Supabase Auth cookies, `jb_device`, and related recovery/step-up cookies). A cross-site form or script can cause a browser to attach those cookies. Requiring the expected Origin is the CSRF control for this cookie model.

## Audited mutation endpoints

- `POST /api/auth/magic-link`
- `POST /api/auth/sign-out`
- `POST /api/auth/sign-out-everywhere`
- `POST /api/devices/pairing-request`
- `POST /api/devices/pairing-claim`
- `POST /api/parent/devices/pairing-approve`
- `POST /api/parent/devices/pairing-preview`
- `POST /api/parent/devices/kid-pairing-preview`
- `POST /api/parent/devices/kid-pairing-approve`
- `POST /api/parent/notifications/read`
- `POST /api/parent/devices/pairing-cancel`
- `POST /api/parent/devices/rename`
- `POST /api/parent/devices/revoke`
- `POST /api/parent/missions`
- `POST /api/parent/missions/assign`
- `POST /api/parent/missions/edit`
- `POST /api/parent/missions/review`
- `POST /api/parent/pin/establish`
- `POST /api/parent/pin/verify`
- `POST /api/parent/pin/recovery/request`
- `POST /api/parent/pin/recovery/approve`
- `POST /api/parent/pin/recovery/complete`
- `POST /api/parent/pin/recovery/cancel`
- `POST /api/kid/device-context`
- `POST /api/kid/pairing-request`
- `POST /api/kid/pairing-claim`
- `POST /api/kid/submissions`

Reads that reject a present-but-wrong Origin, while still allowing a missing Origin:

- `GET /api/parent/missions`
- `GET /api/parent/devices`
- `GET /api/parent/pin/status`
- `GET /api/parent/notifications`

## Tests

`tests/unit/request-origin.test.ts` covers missing Origin, wrong Origin, the configured Origin, and both local loopback Origins. Route tests cover the same fail-closed behavior on representative parent, PIN, and Kid Mode mutations.
