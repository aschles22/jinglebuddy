# Parent PIN step-up action matrix

**Status:** Founder-approved on 2026-12-31 for local/DEV. Window is 5 minutes, bound to adult, household, device, session, and PIN version. This is not production authorization.

## Distinctions

| Control | What it proves | What it does not prove |
| --- | --- | --- |
| Adult authentication | The signed-in adult identity and application session | Device pairing, household membership, or PIN step-up |
| Device trust | This browser holds a valid household-linked parent-device credential | Adult identity or PIN step-up |
| PIN verification | A short-lived step-up bound to adult, household, device, session, and PIN version | Authorization for operations that do not explicitly enforce step-up |

Enforcement lives in `lib/supabase/parent-step-up-policy.ts`. Gated endpoints call `enforceParentStepUpIfRequired()` on the server. The browser may prompt for the PIN and retry, but the server remains authoritative.

## Matrix

| Parent operation | Current enforcement | Step-up |
| --- | --- | --- |
| Open `/parent` after adult sign-in | Adult session + membership + trusted parent device | No |
| List household selectors | Adult session; device-scoped when a parent device cookie is present | No |
| Confirm household context | Adult session + membership | No |
| List household devices | Adult session + membership + trusted parent device | No |
| Create parent-device pairing request | Same-origin unpaired/pairing browser flow | No |
| Approve parent-device pairing | Adult session + membership + trusted parent device | Yes |
| Approve child-device pairing | Adult session + membership + trusted parent device | Yes |
| Cancel pairing request | Adult session + membership + trusted parent device | No |
| Rename household device | Adult session + membership + trusted parent device | No |
| Revoke household device | Adult session + membership + trusted parent device | Yes |
| Read PIN configured status | Adult session + membership + trusted parent device | No |
| Establish parent PIN | Adult session + membership + trusted parent device | No |
| Verify parent PIN | Adult session + membership + trusted parent device; creates step-up | N/A — this is the step-up |
| Request PIN recovery | Adult session + membership + trusted parent device | No |
| Approve PIN recovery on another trusted device | Adult session + membership + trusted parent device; same adult | Yes |
| Complete PIN recovery | Adult session + membership + trusted parent device + recovery cookie | No |
| Cancel PIN recovery | Adult session + membership + trusted parent device | No |
| List PIN recovery requests | Adult session + membership + trusted parent device | No |
| List PIN recovery notifications | Adult session + membership + trusted parent device | No |
| List household missions | Adult session + membership + trusted parent device | No |
| Create mission | Adult session + membership + trusted parent device | No |
| Edit mission | Adult session + membership + trusted parent device | No |
| Assign mission | Adult session + membership + trusted parent device | No |
| Approve mission / award points | Adult session + membership + trusted parent device | Yes |
| Request mission redo | Adult session + membership + trusted parent device | No |
| Sign out this device | Adult session | No |
| Sign out everywhere | Adult session + trusted parent device | Yes |
| List or mark household notifications | Adult session + membership + trusted parent device | No |

## Review notes

- A successful PIN verification is not a substitute for adult session, membership, or device trust.
- Changing the PIN invalidates outstanding step-up records because they are bound to PIN version.
- Batch approvals inside the 5-minute window reuse the same step-up and do not re-prompt.
