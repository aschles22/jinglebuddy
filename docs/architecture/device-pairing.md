# Device pairing and household revoke (Issues #85 / #122)

## Status

Local, synthetic-data implementation. **Not production-ready.** No hosted changes.

## Founder-approved policies (2026-12-30)

1. **Parent additional-device enrollment uses the same approval rule as child QR pairing** — create → parent approve → device claim.
2. **Any active household adult may revoke any device in that household** (individual revoke). Sign-out-everywhere still only revokes devices **paired by** the signing-out adult.
Listing, approving, cancelling, renaming and revoking devices require a signed-in household adult **on a trusted parent device**. Revoking a device also ends the adult sessions bound to it. A household's first trusted device therefore needs a separate provisioning step; only the [local development command](../LOCAL-DEVELOPMENT.md) exists today.

3. A child device is household-scoped, not child-profile-scoped. Kid Mode device credentials must not establish parent authority.

## Protocol

| Step | Actor | Endpoint | DB RPC |
| --- | --- | --- | --- |
| Create parent/general request | Unpaired device | `POST /api/devices/pairing-request` | `create_device_pairing_request` |
| Create Kid Mode request | Unpaired Kid Mode browser | `POST /api/kid/pairing-request` | `create_device_pairing_request` (mode fixed to `kid` server-side) |
| Approve | Parent (session + active membership) | `POST /api/parent/devices/pairing-approve` | `approve_device_pairing_request` |
| Claim parent/general request | Unpaired device | `POST /api/devices/pairing-claim` | `claim_device_pairing_request` |
| Claim Kid Mode request | Unpaired Kid Mode browser | `POST /api/kid/pairing-claim` | `claim_device_pairing_request` (rejects and compensates wrong-mode claims) |
| Returning Kid Mode context | Paired Kid Mode device | `POST /api/kid/device-context` | Kid-Mode-only credential validation |
| Mission submission | Paired Kid Mode device | `POST /api/kid/submissions` | `submit_mission_for_device` |
| Inventory | Parent | `GET /api/parent/devices?householdId=` | `list_household_devices` |
| Rename | Parent | `POST /api/parent/devices/rename` | `rename_household_device` |
| Cancel request | Parent | `POST /api/parent/devices/pairing-cancel` | `cancel_device_pairing_request` |
| Revoke | Parent | `POST /api/parent/devices/revoke` | `revoke_household_device` |

The Kid Mode create endpoint accepts only `installationId` and optional `displayName`; it does not accept a caller-selected mode, household, child, or device selector. The Kid Mode claim endpoint installs only a credential returned for a `kid` request. Both endpoints enforce strict Origin, bounded JSON bodies, and private/no-store responses. The shared pairing RPCs remain service_role-only.

## Token lifecycle

- Pairing token: 32-byte random, returned once to the unpaired device, **hash-only at rest**.
- Expiry: 5 minutes.
- Single-use: claim marks `claimed_at`; replay fails closed.
- Installation identity: the unpaired client generates a cryptographically random 32-byte installation id once, persists it locally, and sends it as `installationId`. The server stores only its SHA-256 hash. A new pending request from that installation atomically cancels its older unclaimed request. This identifier is not an authenticator; claim still requires the opaque pairing token.
- Rate limit: database-side cap is 10 creates / 15 minutes per trusted Cloudflare `CF-Connecting-IP` bucket; when running outside the trusted Cloudflare ingress, the installation hash is the fallback bucket. Caller-controlled `X-Forwarded-For`, `X-Real-IP`, and user-agent are never trusted.
- Until a dedicated read-only status API exists, a child client can retry the Kid Mode claim endpoint with bounded backoff: `409` means the request is not yet claimable (or is expired/used). The server response intentionally does not distinguish those states. The raw token must remain transient in the child client.

### Credential issuance

Claim generates the device credential server-side, stores only the hash on `household_devices`, sets the HttpOnly `jb_device` cookie, and returns non-secret device metadata. If cookie persistence fails, a service-only compensating RPC revokes the newly created credential before the request returns an error. Kid Mode context uses a Kid-Mode-only credential validator; parent-mode credentials cannot establish Kid Mode context. Parent approve does **not** receive the device credential.

## Inventory

Returns household-scoped metadata only: id, display name, intended mode (`parent` | `kid`), timestamps, revoked flag, and `pairedByUserId`. No credential or pairing token material.

## Remaining Issue #122 work / explicit gaps

- **Notifications:** no notification subsystem exists. The platform research recommends durable in-app notifications as the first channel, but this is a product decision requiring founder approval before adding persistence/UI or selecting a provider. Pairing/revocation notifications to all active adults are therefore not implemented.
- **Audit events:** current device/request rows preserve lifecycle state and revocation attribution, but there is not yet a complete append-only event stream covering request, approval, claim, rename, cancellation, and revocation. Define/implement that separately before representing audit requirements as complete.
- **Status polling:** no token-authenticated read-only pending/approved status endpoint exists. The Kid Mode claim endpoint currently gives a generic conflict until the request is claimable; clients must use bounded retry and handle expiry/refresh. A dedicated status API is a follow-up candidate.
- **Last-seen throttling:** the current credential-validation SQL updates `last_seen_at` and rolling expiry on each validation; a write-throttle is not present in the inspected migration. Add a bounded throttle before production use. Household deletion cascades through household-scoped device/request relationships.

## Explicitly deferred

- QR rendering and child-facing setup UX (Issue #124)
- Parent inventory UI (Issue #123)
- Notification channel/provider decision and delivery
- Parent PIN recovery device addressing (Issue #119)
- Hosted Supabase or production changes

### Operational boundaries

There is no separate persisted device-session row in this implementation. The device credential is the device authenticator; adult sessions are separately persisted and validated. Device credentials and pairing tokens are never returned by household inventory.
