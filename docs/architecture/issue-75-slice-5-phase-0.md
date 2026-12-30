# Issue #75 Slice 5: Parent PIN trust-boundary audit

Status: **Phase 0 in progress; partial source inspection only. No PIN implementation or security validation completed.** Local/synthetic scope only.

## Confirmed source-level findings

- `lib/supabase/auth-session.ts`: `resolveActiveAdultHouseholdContext` calls Supabase `auth.getUser()`, validates the `jb_as` application session via `validateAdultSession`, then queries active `household_members` with the caller's cookie-backed Supabase client. Household ID is an untrusted UUID resource selector, not authority. Errors fail closed. The `requireApplicationSession: false` option exists for isolated unit tests and MUST NOT be used by production PIN routes.
- `docs/architecture/session-device-lifecycle.md`: documents 1h JWT target, 12h inactivity, 7d absolute adult-session limit, server-side device credential validation, revocation, and sign-out routes. It identifies private database RPCs and associated local tests. These are documented guarantees, not yet independently verified in this audit.
- Merged PRs #106-110 and #115 provide adult authentication, membership context, and session/device primitives; #116 introduces a protected Kid Mode endpoint. Reuse existing primitives rather than implementing parallel identity/session logic.

## Remaining mandatory Phase 0 inspection

- Read `session-registry.ts`, `session-lifecycle.ts`, `device-credentials.ts`, `device-credential-registry.ts`, server client, proxy, and all relevant routes. Verify session binding, expiry, refresh, revocation, and device-household binding.
- Inspect current migrations, RLS grants, function ownership, execution privileges, `search_path`, service-role boundaries, and SQL privilege inventory. Inspect pgTAP and HTTP negative tests. Record precise evidence and any gaps before PIN implementation.
- Determine whether PIN step-up must require a linked device on each parent operation and identify the existing authoritative device validator; do not silently weaken device requirements.
- Design invalidation for step-up on sign-out, global revocation, membership change, device revocation, PIN change, and expiry. Every parent operation must recheck base authorization.

## Recovery approval gate

Approved: adult Supabase magic-link authentication, a separate PIN step-up, and a separate adult recovery verification requirement. **No specific secondary recovery method has been approved.** Founder explicitly excluded passkeys at this stage. Do not implement passkeys, magic-link-only PIN reset, or any invented alternative. Recovery implementation remains blocked pending explicit approval of an independent proof mechanism.

## Proposed PIN implementation (not yet implemented or approved as security-complete)

- Server-only Argon2id PIN hash; private persistence; no hash or secret in response/logs.
- Narrow PIN establishment and verification operations, reusing adult session and active membership resolvers.
- Server-side durable account/device scoped rate-limit state; fail closed on store failure; no permanent lockout.
- Short-lived server-validated, context-bound step-up record; never a Supabase Auth or RLS role.
- Negative HTTP and SQL tests, local Supabase migration, pgTAP, privilege inventory, schema lint, typecheck, lint, unit tests.

## Approval and delivery status

This is a **partial Phase 0 audit**, not completion of Slice 5. No migration, endpoint, PIN tests, CI execution, or recovery implementation is claimed. Do not merge without founder review. No hosted changes or real data.
