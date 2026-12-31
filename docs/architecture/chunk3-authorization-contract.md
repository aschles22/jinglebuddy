# Chunk 3 authorization contract

**Status:** Local/DEV contract for household, mission, and device operations. Not production authorization. Founder-approved PIN step-up is enforced for the designated sensitive operations.

## Distinctions

| Control | Meaning |
| --- | --- |
| Adult authentication | Verified adult identity and application session |
| Household membership | Active membership in the target household |
| Device trust | Valid household-linked device credential of the required mode |
| PIN step-up | Short-lived 5-minute PIN verification on founder-approved sensitive operations |

`service_role` bypasses RLS. Application checks on these routes are the security boundary. Client identifiers are selectors only.

Enforcement of PIN step-up is configured in `lib/supabase/parent-step-up-policy.ts`. See the [action matrix](parent-pin-step-up-action-matrix.md).

## Protected operations

| Operation | Actor | Household | Device | PIN step-up | Notes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/parent/households` | Adult session | Own memberships | Parent device scopes list when present | No | Returns opaque selectors only |
| `GET /api/parent/household-context` | Adult session | Active membership | Not required | No | Selector is untrusted |
| `GET /api/parent/devices` | Adult + membership | Verified household | Trusted parent device | No | Inventory has no credentials |
| `POST /api/devices/pairing-request` | Unpaired browser | None yet | None | No | Creates short-lived request |
| `POST /api/parent/devices/pairing-approve` | Adult + membership | Verified household | Trusted parent device | Yes | Parent-device path rejects kid-mode requests |
| `POST /api/parent/devices/pairing-preview` | Adult + membership | Verified household | Trusted parent device | No | Returns server-recorded name/mode; no secrets |
| `POST /api/parent/devices/kid-pairing-preview` | Adult + membership | Verified household | Trusted parent device | No | Returns server-recorded name/mode; no secrets |
| `POST /api/parent/devices/kid-pairing-approve` | Adult + membership | Verified household | Trusted parent device | Yes | Rejects parent-mode requests |
| `POST /api/parent/devices/pairing-cancel` | Adult + membership | Verified household | Trusted parent device | No | |
| `GET /api/parent/notifications` | Adult + membership | Verified household | Trusted parent device | No | Household-scoped in-app list |
| `POST /api/parent/notifications/read` | Adult + membership | Verified household | Trusted parent device | No | Marks one notification read |
| `POST /api/devices/pairing-claim` | Pairing token holder | Bound at approval | None yet | No | Single-use claim |
| `POST /api/parent/devices/rename` | Adult + membership | Verified household | Trusted parent device | TBD | Parent or kid device in household |
| `POST /api/parent/devices/revoke` | Adult + membership | Verified household | Trusted parent device | Yes | Immediate invalidation |
| `GET /api/parent/pin/status` | Adult + membership | Verified household | Trusted parent device | No | Boolean only |
| `POST /api/parent/pin/establish` | Adult + membership | Verified household | Trusted parent device | No | One-time establishment |
| `POST /api/parent/pin/verify` | Adult + membership | Verified household | Trusted parent device | N/A | Creates step-up |
| PIN recovery routes | Adult + membership | Verified household | Trusted parent device | TBD except list/status reads | Same-adult approval |
| `GET /api/parent/missions` | Adult + membership | Verified household | Trusted parent device | No | Missions, children, pending submissions |
| `POST /api/parent/missions` | Adult + membership | Verified household | Trusted parent device | TBD | Create |
| `POST /api/parent/missions/edit` | Adult + membership | Verified household | Trusted parent device | TBD | Title/note/points |
| `POST /api/parent/missions/assign` | Adult + membership | Verified household | Trusted parent device | TBD | Child must belong to household |
| `POST /api/parent/missions/review` | Adult + membership | Verified household | Trusted parent device | Yes on approve; No on redo | Atomic approve+ledger or redo |
| `POST /api/kid/pairing-request` | Unpaired kid browser | None yet | None | No | Mode fixed to kid |
| `POST /api/kid/pairing-claim` | Kid pairing token | Bound at approval | None yet | No | Rejects parent-mode tokens |
| `POST /api/kid/device-context` | Kid device credential | Device household | Kid or returning device | No | Updates last seen |
| `POST /api/kid/submissions` | Kid device credential | Device household | Valid kid/household device | No | Mission selector only |
| `POST /api/kid/missions` | Kid device credential | Device household | Valid kid device | No | Children, assigned missions, submission state, points |
| `GET /api/parent/devices` pending requests | Adult + membership | Verified household | Trusted parent device | No | Household-bound pending and approved-unclaimed requests; no tokens |
| Parent mission/device routes from Kid Mode | Device credential only | — | Kid device | — | Must fail closed |

## Test matrix

| Case | Expected |
| --- | --- |
| Missing/wrong Origin on mutation | 403 |
| Missing adult session | 401/403 |
| Missing membership | 403 |
| Missing/revoked/expired parent device | 403 |
| Forged household or child ID | Rejected; no cross-household mutation |
| Kid Mode calls parent operation | 401/403 |
| Approve pending submission | One ledger row |
| Retry or concurrent approve | Exactly one award |
| Failure during approval transaction | No approved submission without ledger row |
| Kid pairing preview/approve of parent-mode request | Rejected |
| Expired, replayed, superseded, or concurrent pairing | Exactly one success; others fail |
| Revoked child device | Immediate loss of Kid Mode access |

## Outstanding founder decisions

- Real security-email delivery remains gated on #80. Local DEV uses Mailpit.
- Push notifications remain out of scope.
- Production HTTPS, cookie, and independent review gates remain open.
