# Device pairing and household revoke (Issue #85)

## Status

Local, synthetic-data implementation. **Not production-ready.** No hosted changes.

## Founder-approved policies (2026-12-30)

1. **Parent additional-device enrollment uses the same approval rule as child QR pairing** — create → parent approve → device claim.
2. **Any active household adult may revoke any device in that household** (individual revoke). Sign-out-everywhere still only revokes devices **paired by** the signing-out adult.

## Protocol

| Step | Actor | Endpoint | DB RPC |
| --- | --- | --- | --- |
| Create request | Unpaired device | `POST /api/devices/pairing-request` | `create_device_pairing_request` |
| Approve | Parent (session + membership) | `POST /api/parent/devices/pairing-approve` | `approve_device_pairing_request` |
| Claim | Unpaired device | `POST /api/devices/pairing-claim` | `claim_device_pairing_request` |
| Inventory | Parent | `GET /api/parent/devices?householdId=` | `list_household_devices` |
| Revoke | Parent | `POST /api/parent/devices/revoke` | `revoke_household_device` |

All pairing and device mutation RPCs are **service_role only**. Endpoints enforce strict Origin (POST), bounded bodies, and `private, no-store` responses.

### Token lifecycle

- Pairing token: 32-byte random, returned once to the unpaired device, **hash-only at rest**.
- Expiry: 5 minutes.
- Single-use: claim marks `claimed_at`; replay fails closed.
- Installation identity: the unpaired client generates a cryptographically random 32-byte installation id once, persists it locally, and sends it as `installationId`. The server stores only its SHA-256 hash. A new pending request from that installation atomically cancels its older unapproved pending request. This identifier is not an authenticator; claim still requires the opaque pairing token.\n- Rate limit: database-side cap is 10 creates / 15 minutes per trusted Cloudflare `CF-Connecting-IP` bucket; when running outside the trusted Cloudflare ingress, the installation hash is the fallback bucket. Caller-controlled `X-Forwarded-For`, `X-Real-IP`, and user-agent are never trusted.

### Credential issuance

Claim generates the device credential server-side, stores only the hash on `household_devices`, sets the HttpOnly `jb_device` cookie, and returns device/household identifiers. If cookie persistence fails, a service-only compensating RPC revokes the newly created credential before the request returns an error. Kid Mode context uses a Kid-Mode-only credential validator; parent-mode credentials cannot establish Kid Mode context. Parent approve does **not** receive the device credential.

## Inventory

Returns household-scoped metadata only: id, display name, intended mode (`parent` | `kid`), timestamps, revoked flag, `pairedByUserId`. No credential or pairing token material.

## Explicitly deferred

- Pairing QR / UX surfaces
- Parent PIN recovery device addressing (Issue #119)
- Pairing notifications and QR UX
- Hosted Supabase or production changes
\n\n### Operational boundaries\n\nThere is no separate persisted device-session row in this implementation. The device credential is the device authenticator; adult sessions are separately persisted and validated. Rename and cancellation are household-authorized server operations.\n