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
- Rate limit: optional bucket hash (IP + UA fingerprint) caps creates at 10 / 15 minutes.

### Credential issuance

Claim generates the device credential server-side, stores only the hash on `household_devices`, sets the HttpOnly `jb_device` cookie, and returns device/household identifiers. Parent approve does **not** receive the device credential.

## Inventory

Returns household-scoped metadata only: id, display name, intended mode (`parent` | `kid`), timestamps, revoked flag, `pairedByUserId`. No credential or pairing token material.

## Explicitly deferred

- Pairing QR / UX surfaces
- Parent PIN recovery device addressing (Issue #119)
- Cancellation UX beyond the cancel RPC
- Hosted Supabase or production changes
