# Chunk 3 authorization contract

**Status:** Local/DEV contract for household, mission, device, and auth operations. Not production authorization. Founder-approved PIN step-up is enforced for the designated sensitive operations. Chunk 3 is not marked complete by this document.

## Distinctions

| Control | Meaning |
| --- | --- |
| Adult authentication | Verified adult identity and application session |
| Household membership | Active membership in the target household |
| Device trust | Valid household-linked device credential of the required mode |
| PIN step-up | Short-lived 5-minute PIN verification on founder-approved sensitive operations |

`service_role` bypasses RLS. Application checks on these routes are the security boundary. Client identifiers are selectors only.

Enforcement of PIN step-up is configured in `lib/supabase/parent-step-up-policy.ts`. See the [action matrix](parent-pin-step-up-action-matrix.md).

There are no Next.js server actions (`"use server"`) and no background jobs. Protected work is Route Handlers, the auth callback, and server-rendered `/parent` and `/kid` pages.

## Auth, session, and public entry

| Operation | Actor | Household | Device | PIN step-up | Notes |
| --- | --- | --- | --- | --- | --- |
| `GET /`, `/faq`, `/sign-in`, `/auth/check-email`, `/auth/complete` | Anyone | None | None | No | Public pages; no household data |
| `POST /api/auth/magic-link` | Unauthenticated browser | None | None | No | `shouldCreateUser: false`. Unknown, ineligible, and rate-limited requests still redirect to `/auth/check-email`. Infrastructure failures return 503 |
| `GET /auth/callback` | Magic-link code holder | Resolved after adult session | Returning parent device may bind | No | Creates `jb_as`. Magic link alone never trusts a new device |
| `POST /api/auth/sign-out` | Adult session | None | Cookie kept | No | Ends this adult session; device trust remains |
| `POST /api/auth/sign-out-everywhere` | Adult session | None | Cookie kept | No | Ends every adult session; device trust remains. Revoke still removes trust |
| Session refresh proxy | Request with Auth cookies | None | None | No | Matches `/sign-in`, `/parent`, `/auth`, `/api/auth`, `/api/parent`, `/api/devices`. Kid routes validate the device credential themselves |

## Parent pages and reads

| Operation | Actor | Household | Device | PIN step-up | Notes |
| --- | --- | --- | --- | --- | --- |
| `GET /parent` | Adult session | Active membership | Trusted parent device scopes the visible household | No | Unauthenticated visitors redirect to sign-in |
| `GET /parent/pair` | Adult session | Active membership | Trusted parent device | No | Pairing approval UI; secrets stripped from the URL |
| `GET /parent/recovery` | Adult session | Active membership | Trusted parent device | No | Recovery UI |
| `GET /api/parent/households` | Adult session | Own memberships | Parent device scopes list when present | No | Returns opaque selectors only |
| `GET /api/parent/household-context` | Adult session | Active membership | Not required | No | Selector is untrusted |
| `GET /api/parent/devices` | Adult + membership | Verified household | Trusted parent device | No | Inventory and household-bound pending requests; no credentials or tokens |
| `GET /api/parent/notifications` | Adult + membership | Verified household | Trusted parent device | No | Household-scoped in-app list |
| `GET /api/parent/pin/status` | Adult + membership | Verified household | Trusted parent device | No | Boolean only |
| `GET /api/parent/missions` | Adult + membership | Verified household | Trusted parent device | No | Missions, children, pending submissions |
| `GET /api/parent/pin/recovery/requests` | Adult + membership | Verified household | Trusted parent device | No | Same-adult pending recovery requests |
| `GET /api/parent/pin/recovery/notifications` | Adult + membership | Verified household | Trusted parent device | No | Non-secret recovery audit feed |

## Parent mutations

| Operation | Actor | Household | Device | PIN step-up | Notes |
| --- | --- | --- | --- | --- | --- |
| `POST /api/devices/pairing-request` | Unpaired or signed-in browser | Bound immediately when the caller is an authenticated adult | None | No | Creates short-lived request |
| `POST /api/parent/devices/pairing-preview` | Adult + membership | Verified household | Trusted parent device | No | Binds an unbound request to the previewing household |
| `POST /api/parent/devices/pairing-approve` | Adult + membership | Verified household | Trusted parent device | Yes | Parent-device path rejects kid-mode requests |
| `POST /api/parent/devices/kid-pairing-preview` | Adult + membership | Verified household | Trusted parent device | No | Returns server-recorded name/mode; no secrets |
| `POST /api/parent/devices/kid-pairing-approve` | Adult + membership | Verified household | Trusted parent device | Yes | Rejects parent-mode requests; cannot rebind another household |
| `POST /api/parent/devices/pairing-cancel` | Adult + membership | Verified household | Trusted parent device | No | Household-scoped |
| `POST /api/devices/pairing-claim` | Pairing token holder | Bound at approval | None yet | No | Single-use claim |
| `POST /api/parent/devices/rename` | Adult + membership | Verified household | Trusted parent device | No | Parent or kid device in household |
| `POST /api/parent/devices/revoke` | Adult + membership | Verified household | Trusted parent device | Yes | Immediate invalidation |
| `POST /api/parent/notifications/read` | Adult + membership | Verified household | Trusted parent device | No | Marks one notification read |
| `POST /api/parent/pin/establish` | Adult + membership | Verified household | Trusted parent device | No | One-time establishment |
| `POST /api/parent/pin/verify` | Adult + membership | Verified household | Trusted parent device | N/A | Creates step-up |
| `POST /api/parent/pin/recovery/request` | Adult + membership | Verified household | Trusted parent device | No | Same-adult recovery |
| `POST /api/parent/pin/recovery/approve` | Adult + membership | Verified household | Trusted parent device | Yes | Different trusted device, same adult |
| `POST /api/parent/pin/recovery/complete` | Adult + membership | Verified household | Trusted parent device | No | Recovery cookie required |
| `POST /api/parent/pin/recovery/cancel` | Adult + membership | Verified household | Trusted parent device | No | |
| `POST /api/parent/missions` | Adult + membership | Verified household | Trusted parent device | No | Create |
| `POST /api/parent/missions/edit` | Adult + membership | Verified household | Trusted parent device | No | Title/note/points |
| `POST /api/parent/missions/assign` | Adult + membership | Verified household | Trusted parent device | No | Child must belong to household |
| `POST /api/parent/missions/review` | Adult + membership | Verified household | Trusted parent device | Yes on approve; No on redo | Atomic approve+ledger or redo. SQL also requires active membership |

## Kid Mode

| Operation | Actor | Household | Device | PIN step-up | Notes |
| --- | --- | --- | --- | --- | --- |
| `GET /kid` | Browser | Loaded only after device validation | Kid device when linked | No | Unpaired/revoked: pairing or disconnected only |
| `POST /api/kid/pairing-request` | Unpaired kid browser | None yet | None | No | Mode fixed to kid |
| `POST /api/kid/pairing-claim` | Kid pairing token | Bound at approval | None yet | No | Rejects parent-mode tokens |
| `POST /api/kid/device-context` | Kid device credential | Device household | Kid or returning device | No | Updates last seen |
| `POST /api/kid/submissions` | Kid device credential | Device household | Valid kid-mode device | No | Mission selector only; parent-mode credentials are rejected |
| `POST /api/kid/missions` | Kid device credential | Device household | Valid kid device | No | Children, assigned missions, submission state, points |
| Parent routes from Kid Mode | Kid device credential only | — | Kid device | — | Must fail closed |

Kid Mode never queries Supabase tables, the Data API, or RPC from the browser. Reads go through `lib/kid-mode/household.ts` on the server.

## Data-access paths

| Path | Credential | RLS | Authorization |
| --- | --- | --- | --- |
| Parent membership lookup | Cookie-backed publishable client | Yes | Caller's active `household_members` rows |
| Parent mission/device/PIN/notification handlers | Server-only `service_role` | Bypassed | Adult session, membership, parent-device mode, and step-up where designated |
| Kid Mode reads and submissions | Server-only `service_role` | Bypassed | Validated kid-device credential; household derived server-side |
| Direct browser Data API | Publishable key | Yes, if used | Current UI does not query household tables from client components |
| Private schema tables | No client USAGE | RLS enabled, no client policies or grants | Server-only SECURITY DEFINER functions |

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
| Retry approve | Exactly one award (`atomic_mission_review_test.sql`) |
| Concurrent approve | Exactly one award (`tests/local/concurrent-mission-review.mjs`) |
| Failure during approval transaction | No approved submission without ledger row |
| Non-member or forged household on `review_mission_submission` | Rejected; no ledger row |
| Kid pairing preview/approve of parent-mode request | Rejected |
| Expired, replayed, superseded, or concurrent pairing | Exactly one success; others fail |
| Revoked child device | Immediate loss of Kid Mode access |
| Unknown magic-link email | Same `/auth/check-email` redirect as a registered email |
| Client role reads private tables or executes review RPC | Denied |

## Service-role and audit review

See [chunk3-service-role-and-audit-review.md](chunk3-service-role-and-audit-review.md).

## Outstanding founder decisions

- Real security-email delivery remains gated on #80. Local DEV uses Mailpit.
- Push notifications remain out of scope.
- Production HTTPS, cookie, and independent review gates remain open.
- Household creation and “add child” are Chunk 7 / later parent flows. Local DEV still bootstraps the synthetic household.
- North Pole progression remains #88. Kid Mode currently shows server points only.
- Hosted Supabase Preview migration-history repair, if still failing, is a founder dashboard action. This repository does not change hosted databases.
- A complete append-only audit stream for every pairing/rename/revoke event is not implemented. PIN recovery has a private audit table; pairing and revocation write household security events and notifications.
