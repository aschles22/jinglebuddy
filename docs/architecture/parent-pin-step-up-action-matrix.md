# Parent PIN step-up action matrix

**Status:** Draft for founder review on [Issue #135](https://github.com/aschles22/jinglebuddy/issues/135). This document does **not** decide which operations require step-up.

## Distinctions

| Control | What it proves | What it does not prove |
| --- | --- | --- |
| Adult authentication | The signed-in adult identity and application session | Device pairing, household membership, or PIN step-up |
| Device trust | This browser holds a valid household-linked parent-device credential | Adult identity or PIN step-up |
| PIN verification | A short-lived step-up bound to adult, household, device, session, and PIN version | Authorization for operations that do not explicitly enforce step-up |

`validateParentStepUpForHousehold()` exists and currently has **no callers**. Ordinary parent operations must not be described as PIN-gated until an endpoint calls that helper.

Which operations require step-up remains a founder decision. Proposed values below are recommendations for review, not implemented policy.

## Matrix

| Parent operation | Current enforcement | Proposed step-up |
| --- | --- | --- |
| Open `/parent` after adult sign-in | Adult session + membership + trusted parent device | No |
| List household selectors | Adult session; device-scoped when a parent device cookie is present | No |
| Confirm household context | Adult session + membership | No |
| List household devices | Adult session + membership + trusted parent device | No |
| Create parent-device pairing request | Same-origin unpaired/pairing browser flow | TBD |
| Approve parent or child device pairing | Adult session + membership + trusted parent device | TBD |
| Cancel pairing request | Adult session + membership + trusted parent device | TBD |
| Rename household device | Adult session + membership + trusted parent device | TBD |
| Revoke household device | Adult session + membership + trusted parent device | TBD |
| Read PIN configured status | Adult session + membership + trusted parent device | No |
| Establish parent PIN | Adult session + membership + trusted parent device | No |
| Verify parent PIN | Adult session + membership + trusted parent device; creates step-up | N/A — this is the step-up |
| Request PIN recovery | Adult session + membership + trusted parent device | TBD |
| Approve PIN recovery on another trusted device | Adult session + membership + trusted parent device; same adult | TBD |
| Complete PIN recovery | Adult session + membership + trusted parent device + recovery cookie | TBD |
| Cancel PIN recovery | Adult session + membership + trusted parent device | TBD |
| List PIN recovery requests | Adult session + membership + trusted parent device | No |
| List PIN recovery notifications | Adult session + membership + trusted parent device | No |
| List household missions | Adult session + membership + trusted parent device | No |
| Create mission | Adult session + membership + trusted parent device | TBD |
| Assign mission | Adult session + membership + trusted parent device | TBD |
| Approve mission / award points | Adult session + membership + trusted parent device | TBD |
| Request mission redo | Adult session + membership + trusted parent device | TBD |
| Sign out this device | Adult session | No |
| Sign out everywhere | Adult session | TBD |

## Review notes

- Do not treat PIN verification as a security boundary for any row whose current enforcement does not include step-up.
- After founder decisions, each **Yes** row must call `validateParentStepUpForHousehold()` in addition to adult session, membership, and device trust.
- This matrix is not production authorization and does not close #135.
