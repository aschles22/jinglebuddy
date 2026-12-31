# Supabase Auth parent registration and magic-link behavior

**Workstream:** Research & product decisions  
**Status:** First-pass provider research; requires Grok technical review and founder acceptance before implementation  
**Reviewed:** 2026-12-31  
**Scope:** Supabase Auth behavior and configuration for the already-approved adult-only email magic-link experience. No hosted settings or application code are changed by this brief.

## Executive recommendation

Keep Supabase Auth and email magic links. Use Supabase's passwordless `signInWithOtp` API for both entry points, but make account-creation behavior explicit and different:

- **Sign in:** `signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo } })`. This preserves JingleBuddy's existing-account-only sign-in contract.
- **Create account:** `signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo } })`. This allows Supabase Auth to create an adult Auth user when one does not exist. Set the option explicitly rather than relying on the SDK/server default.
- Both paths show the same neutral “check your email” confirmation state for accepted, unknown, existing, or otherwise ineligible addresses wherever the provider response permits. Never tell an unverified visitor whether an address already has an account.
- Enable email confirmations for new accounts. With confirmations disabled, Supabase treats new email addresses as confirmed and does not send the confirmation email; that is incompatible with the approved email-verification requirement.
- Do not use Auth user creation time, user-editable metadata, or the selected CTA as proof that household setup is required. After successful server-side identity verification, resolve routing from authoritative application records: active household memberships, pending invitations, and household-setup/onboarding state.
- **Important cross-device finding:** the current application callback is PKCE code exchange. Supabase documents that a PKCE verifier is stored in the browser that initiated the flow, so a magic link opened in another browser/device cannot exchange that code. Because the approved experience must recover gracefully when the email opens elsewhere, Grok should specifically review a token-hash confirmation endpoint (server-side `verifyOtp`) as the preferred cross-device-capable design, including safe handling of email-security link prefetching. Do not simply assume the current `/auth/callback?code=...` route handles cross-device links.

This is a provider integration recommendation, not an authorization shortcut. A verified Auth identity still does **not** create household membership, accept an invitation, trust a device, establish a parent PIN, or independently authorize parent operations.

## 1. Evidence and current repository baseline

### Current application implementation

Reviewed the repository's current `main` files on 2026-12-31:

- `app/api/auth/magic-link/route.ts` sends existing-account-only requests with `shouldCreateUser: false`, uses an application callback URL, checks mutation Origin, restricts redirects to internal paths, and returns a neutral `/auth/check-email` redirect for successful, unknown/ineligible, and rate-limited requests.
- `lib/supabase/magic-link-privacy.ts` normalizes known unknown/ineligible-account and rate-limit responses so they do not reveal account existence. Its comment specifically records a local GoTrue response (`otp_disabled` / “Signups not allowed for otp”) for an unknown address when `shouldCreateUser: false`.
- `app/auth/callback/route.ts` exchanges the PKCE `code` with the request-scoped SSR client, calls `auth.getUser()`, then registers the application adult session through a server-only service-role operation. It does not create a household or trust a new device.
- `lib/supabase/server.ts` uses `@supabase/ssr` for cookie-backed server auth and keeps the service-role client server-only.
- `package.json` currently has `@supabase/ssr ^0.12.7` and `@supabase/supabase-js ^2.121.0`.
- `supabase/config.jsonc` is **local development configuration**, not evidence of hosted project settings. It currently has `auth.enable_signup: true`, `auth.email.enable_confirmations: false`, `auth.email.otp_expiry: 3600`, `auth.email.max_frequency: "1s"`, `auth.rate_limit.email_sent: 30`, and local callback allowlist entries for `127.0.0.1` and `localhost`. These values differ from hosted Supabase defaults and must not be mistaken for production settings.
- `docs/architecture/parent-auth-foundation.md` and `docs/architecture/chunk3-authorization-contract.md` document the current existing-user-only flow and its trust boundaries.

### Official Supabase evidence

All links below are official Supabase documentation, checked 2026-12-31:

1. [Passwordless email sign-in (magic link or OTP)](https://supabase.com/docs/guides/auth/auth-email-passwordless) — `signInWithOtp` sends magic links by default; users are created by default unless `shouldCreateUser: false`; links are single-use; default expiry is one hour and default per-user send frequency is 60 seconds. For PKCE, the email template must use `{{ .TokenHash }}` and the app exchanges it with `verifyOtp`.
2. [PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow) — the auth code is single-use and valid for five minutes; successful exchange requires the code verifier created and stored on the initiating browser/device.
3. [SSR advanced guide](https://supabase.com/docs/guides/auth/server-side/advanced-guide) — `@supabase/ssr` uses PKCE by default and stores the verifier/session in cookies; supports magic-link flows and server-side code exchange.
4. [Email templates](https://supabase.com/docs/guides/auth/auth-email-templates) — confirmation templates expose `{{ .ConfirmationURL }}`, `{{ .TokenHash }}`, `{{ .SiteURL }}`, and `{{ .RedirectTo }}`; email link scanners/prefetchers can consume a one-time confirmation URL before the user clicks it; server-side endpoints can verify a token hash.
5. [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) — current documented limits include two project-wide emails/hour on the built-in provider (all plans), 30 OTP/sign-up/sign-in requests per five minutes per IP, 150 PKCE/token requests per five minutes per IP, 30 verification requests per five minutes per IP, and a default 60-second per-user email interval. Limits can change; check the live documentation and Dashboard before launch.
6. [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) — the built-in email provider is best-effort, restricted to pre-authorized team addresses, and limited to two emails/hour on every plan. Custom SMTP is available on Free; enabling it in the Dashboard changes the email limit to 30/hour by default. Management API configuration requires explicitly setting the rate limit. Production email requires a supported custom SMTP provider or a deliberately designed Send Email Auth Hook.
7. [General Auth configuration](https://supabase.com/docs/guides/auth/general-configuration) — `Allow new users to sign up` and `Confirm Email` are distinct settings. Disabling confirmation implicitly confirms the address.
8. [Production checklist](https://supabase.com/docs/guides/deployment/going-into-prod) — recommends confirmed email, link/code expiry of one hour or less, and custom SMTP before real users.

The values above are documentation snapshots, not a promise that limits or defaults will remain unchanged.

## 2. Recommended API contract

| User intent | Supabase call | Account-creation behavior | Public response |
| --- | --- | --- | --- |
| Returning adult selects **Sign in** | `signInWithOtp` with `shouldCreateUser: false` | Existing Auth users only | Neutral check-email confirmation |
| Adult selects **Create account** | `signInWithOtp` with `shouldCreateUser: true` | Creates an Auth user if none exists; does not create a second user for an existing email | Same neutral check-email confirmation |

Implementation guidance:

- Use the existing cookie-aware SSR client and server-side route/action pattern. Do not introduce a second client or a new auth provider.
- Normalize/validate email input consistently, apply same-origin protection, and allow only a server-generated callback URL from an approved origin. Never accept an arbitrary `emailRedirectTo` or post-auth `next` URL from the browser.
- Make `shouldCreateUser` explicit in both code paths. Do not silently change the current sign-in route to allow registration.
- Keep registration and sign-in as distinct application intents/routes so a code review can verify the option and public copy, even though Supabase uses the same passwordless API method.
- Normalize known account-state and rate-limit outcomes to the approved generic confirmation UX. Return a generic temporary-unavailable state for genuine provider/configuration failures. Avoid returning raw Supabase errors to the browser.
- Do not perform admin user lookups to decide whether to show “account exists”; that would create a new enumeration surface and is unnecessary for this design.

**Provider caveat to verify in DEV:** Supabase documents the default create-on-`signInWithOtp` behavior and the explicit opt-out, but the exact response/template behavior for every combination (existing confirmed, existing unconfirmed, new address, signup disabled, throttled) must be exercised against the project's pinned GoTrue/Supabase version. The local privacy helper already proves that local GoTrue can return an error for an unknown email with sign-up disabled; the app must normalize it.

## 3. Account creation, verification, and routing are separate

### Required account semantics

1. A Create account request may create an Auth user record, but it does not create an application household, parent membership, device credential, application adult session, or PIN.
2. Before email confirmation succeeds, the visitor remains unauthenticated and sees no private household/invitation details.
3. After the callback successfully verifies the Auth identity with a server-side Supabase Auth call, the application may register its own adult session through the existing server-only lifecycle.
4. The app then resolves the adult's state from server-owned records:
   - One active household: continue to that household.
   - Multiple active households: show the approved household chooser, listing only server-authorized household names.
   - No active household and a pending invitation: offer the invitation flow after authentication; acceptance remains explicit and requires exact verified-email match.
   - No active household and no pending invitation: continue to household setup.
   - Existing household plus pending invitation: continue to the existing household and separately surface the invitation; never silently switch or accept it.
5. Device trust is checked independently. A newly authenticated adult on an untrusted browser/device must enter the separate parent-device pairing flow. A magic link must not silently trust the device.
6. Parent PIN establishment/verification remains separate from email verification and account creation.

### Do not use these as authorization or routing facts

- `user_metadata` or other user-editable metadata.
- A client-supplied “new account” flag, return URL, household ID, role, or device mode.
- The public CTA selected before the email link was sent.
- Auth `created_at` alone as proof that household setup is incomplete or that this is the adult's first JingleBuddy visit.
- A verified email as proof of household membership, invitation acceptance, device trust, or PIN step-up.

A user may choose Create account with an address that already has an Auth account, or Sign in with an address that has no account. Both cases must remain safe and non-enumerating. Post-auth application state, not the original CTA, determines the next step.

## 4. Callback, PKCE, and cross-device handling

### Existing implementation limitation

The current `/auth/callback` expects `?code=...` and calls `exchangeCodeForSession(code)`. With PKCE, Supabase requires both that code and the code verifier saved when the flow started. The verifier is stored in the initiating browser's cookies by `@supabase/ssr`. If an adult requests a link on Browser A but opens it in Browser B or a mobile mail app's browser, Browser B normally has no verifier. The exchange fails even though the link itself is valid.

This is a real UX limitation for an email-first consumer product, not merely an expired-link edge case.

### Preferred option for Grok to review: token-hash confirmation

Supabase documents a server-side confirmation pattern using `{{ .TokenHash }}` and `verifyOtp`. Proposed sequence:

1. Auth email template links to a same-origin public confirmation landing route with the token hash and an allowlisted confirmation type.
2. A plain GET renders a minimal confirmation page but **does not consume the token**. This is important because email security products may prefetch links.
3. The adult deliberately presses a Continue/Confirm button; the browser sends a same-origin POST containing the token hash and expected email OTP type to a server route.
4. The server route validates Origin, input shape/length, and fixed allowed type; it calls `verifyOtp({ token_hash, type })` using the request-scoped SSR client.
5. The server validates the resulting identity with `auth.getUser()`, then performs the existing application-session registration, writes the secure HttpOnly cookies, and redirects to a fixed internal destination.
6. The confirmation page and route use private/no-store cache headers, no third-party scripts/analytics, and no external resources that could receive the token in a Referer header. Remove the token from the browser-visible URL immediately after safely handing it to the explicit confirmation action; never log it.
7. The token is single-use. Replays, invalid tokens, expired tokens, mismatched state, and provider errors lead to a generic recovery page and a fresh-link action, without exposing account or household state.

This should allow the link to be completed on a different browser/device because it verifies the single-use email token hash directly rather than requiring the original browser's PKCE verifier. Grok must confirm the exact `verifyOtp` token type and behavior for both newly created/unconfirmed and already-confirmed accounts against the current Supabase version before implementation.

### Alternative: retain PKCE-only callback

If the team elects not to use token-hash confirmation, keep the current PKCE callback and clearly handle missing-verifier failures by asking the adult to restart the request and open the new link in the same browser/device. This is simpler and closer to the current implementation but provides a worse experience and does not satisfy seamless cross-browser completion. It should be treated as an explicit product compromise, not described as cross-device support.

### Error and replay states

- Expired or already-used token/code: generic link-invalid page; offer request-new-link.
- PKCE verifier missing/mismatch: generic link-invalid page; explain that the request must be restarted from the browser that will open the link, if PKCE-only is retained.
- Email link opened in another browser/device: token-hash path should support it; test explicitly.
- Wrong email: the link proves control of the email address to which it was sent. Do not let a currently signed-in different adult silently inherit or overwrite that adult's session; show a safe sign-out/switch-account path before continuing.
- Duplicate send: enforce provider limits and disable/restrict resend UI during the documented cooldown; show neutral copy.
- Email scanner/prefetch: GET must not consume a token. Confirm only after a deliberate POST.
- Callback with missing/unknown parameters, malformed token, external redirect, or mismatched Origin: fail closed.
- Provider outage/configuration error: generic temporary-unavailable message; do not expose raw provider details.

## 5. Required Auth configuration

Names and intended values only. No hosted changes are authorized by this research.

| Setting | Intended state | Notes |
| --- | --- | --- |
| Email provider | Enabled | Existing approved provider |
| Allow new users to sign up | Enabled for registration implementation | Required for `shouldCreateUser: true`; existing sign-in still explicitly sets false |
| Confirm email | Enabled | New adult must verify email; do not rely on local config's current false value |
| Site URL | Exact canonical environment URL | Separate DEV/UAT/PROD values |
| Additional redirect URLs | Narrow exact callback/confirmation URLs per environment | Avoid broad wildcards and unrelated origins |
| Magic-link/OTP expiry | 3600 seconds or less | Current default is one hour; expiry setting is shared with other email link types |
| Per-user email frequency | At least provider-required cooldown; UX aligned with live setting | Current docs say default 60 seconds; local config currently says 1 second |
| Project-wide email rate | Reassess after SMTP is configured | Built-in provider currently 2/hour on every plan |
| Email template | Use approved magic-link/confirmation template and token-hash flow if selected | Do not embed marketing copy, user metadata, or sensitive details |
| Email tracking | Disabled for authentication links | Tracking rewrites can break verification URLs |
| CAPTCHA / abuse controls | Evaluate before public exposure | Not currently established by this research |
| Anonymous sign-ins | Disabled | Not part of the approved adult account model |
| Manual identity linking | Disabled unless separately approved | No need to link identities for email-only auth |

### SMTP and deliverability

- Built-in Supabase SMTP is for evaluation, not production: only pre-authorized team addresses, two emails/hour project-wide, best-effort delivery, no delivery SLA. Upgrading the Supabase plan alone does not raise this limit.
- Custom SMTP is available on the Free plan and is required before real public email onboarding. The documented Dashboard default after enabling it is 30 emails/hour; Management API configuration requires explicitly setting `rate_limit_email_sent`.
- Select a provider only when implementation/release planning reaches the point where a dedicated sending domain and DNS authentication can be configured. SPF, DKIM, DMARC, bounce handling, suppression lists, sender reputation, and provider retention/processing terms need a separate setup/release checklist.
- Use a dedicated transactional sender/from address and short authentication-only templates. Keep marketing/referral email separate.
- Do not configure SMTP credentials or change hosted project settings as part of #93.

## 6. Metadata and account-linking constraints

- Auth's system-managed user identity fields (user ID, email, email-confirmation state, timestamps, identities, app metadata) are provider identity data. Read identity from server-verified Auth responses, not browser-supplied values.
- Do not put household IDs, roles, parent privileges, child data, device IDs, PIN state, invitation acceptance, or trusted-device state in user-editable `user_metadata`.
- Do not trust `user_metadata` for authorization. Supabase distinguishes user-editable metadata from server-managed `app_metadata`; even server-managed claims should not replace live household membership/device/revocation checks in JingleBuddy.
- Keep the Auth profile minimal. Approved required registration information is email only; no required name, phone, DOB, or child information.
- Do not enable manual identity linking for this feature. The product uses one email identity per adult account; account-linking behavior requires a separate product/security decision.
- Duplicate account creation must be prevented by Supabase's email identity uniqueness semantics; verify actual behavior in DEV. Never implement an application-side “check if email exists” endpoint.

## 7. Synthetic DEV test matrix

Use local Supabase + Mailpit and disposable synthetic adult addresses only. Do not send live email or create real household/child records.

| Scenario | Expected result |
| --- | --- |
| Create account with new email, confirmations enabled | Auth user created; no application session or household before successful verification |
| Sign in with existing confirmed email | Magic link sent; no new Auth user |
| Sign in with unknown email | Same public check-email response; no account-existence disclosure |
| Create account with existing confirmed email | No duplicate Auth user; generic response; successful verification resolves application state safely |
| New email with confirmation disabled | Test demonstrates that confirmation is bypassed/no confirmation email is sent; configuration check must fail |
| Existing unconfirmed address | Verify which template is sent, how it is confirmed, and whether it is then eligible for sign-in |
| Signup disabled + create-account request | Generic safe public response or generic unavailable response; never expose registration status |
| Duplicate request inside cooldown | Generic response; provider rate limit is not leaked |
| Project-wide email limit reached | Generic response; no raw provider response |
| Correct link, same browser | Successful server-verified Auth identity and application adult session |
| Link opened in different browser/device | Must succeed on token-hash design; expected controlled failure/restart on PKCE-only design |
| Expired link | Generic invalid-link recovery |
| Replayed link | Rejected; no second application session registration |
| Email security scanner prefetches GET | Token remains usable until explicit confirmation POST |
| Wrong currently signed-in adult | No session takeover; safe switch-account flow |
| Missing/malformed callback values | Fail closed |
| Unapproved redirect target | Never redirect off-site |
| Untrusted device after valid email verification | Adult authenticated but still must pair device; no implicit trust |
| Pending invitation with exact verified email | Invitation shown after authentication; explicit acceptance required |
| Pending invitation with different email | Cannot accept; no household details disclosed |
| One household / multiple households / none | Approved server-derived routing behavior |
| Existing household plus pending invitation | Continue existing household and separately show invitation |
| User metadata contains forged household/role | No effect on authorization or routing |
| Provider outage | Generic temporary-unavailable response; no partial application session |

For each test, assert both database state and public response. A valid Auth user by itself must not imply a JingleBuddy adult session, household membership, trusted device, or parent authorization.

## 8. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Account enumeration | Generic check-email response; normalize unknown, existing, and throttled cases; no admin email lookup endpoint |
| Unverified identity gains access | Require successful server-side verification and `auth.getUser()` before registering application session |
| Magic link used on wrong device | Token-hash server verification or explicit PKCE same-browser recovery; test both browsers |
| Email scanner consumes link | Non-consuming GET landing page and explicit POST verification |
| Token leakage via URL/log/referrer | No third-party content, private/no-store, strip token from visible URL, redact auth query values from logs |
| Open redirect | Server-generated callback URL and strict internal-path allowlist |
| Auth user metadata tampering | Never authorize from user metadata; use live server-side membership/device/session checks |
| Duplicate/ineligible signup | Supabase identity uniqueness, explicit `shouldCreateUser`, generic response, DEV tests |
| Email flooding / denial of service | Supabase rate limits, resend cooldown, CAPTCHA/abuse review before public exposure, SMTP reputation monitoring |
| Misconfigured confirmation | Require hosted and local configuration check; fail acceptance if confirmations are off |
| Account linking ambiguity | Keep manual linking disabled and avoid multiple sign-in methods without separate decision |
| Auth success mistaken for household access | Separate membership, invitation acceptance, device trust, application session, and PIN step-up |

## 9. Ownership boundaries and dependencies

- **#92 (closed):** approved product experience and routing semantics. This brief must not reopen those founder decisions.
- **#93 (this issue):** provider behavior, configuration prerequisites, callback implications, rate limits, SMTP, metadata, abuse/privacy risks, and synthetic provider test plan.
- **#75 (implemented foundation):** adult Auth/session/device primitives. Preserve its existing existing-account-only sign-in semantics and server-only application-session registration.
- **#85:** household bootstrap and business operations; no household creation in the Auth callback.
- **#142:** household invitation lifecycle and explicit acceptance.
- **#180:** second-parent device-pairing request/QR handoff after magic-link authentication.
- **#67:** eventual security/privacy/operations release gate; custom SMTP and hosted configuration are release/environment concerns, not #93 implementation work.
- **#94:** future registration/onboarding implementation. It should begin only after Grok reviews this brief and the founder accepts the provider/callback approach.

## 10. Open technical review questions for Grok

1. Confirm the current pinned Supabase JS/GoTrue behavior for `signInWithOtp` with `shouldCreateUser: true` and false across all account states, including exact errors and email templates.
2. Confirm whether token-hash `verifyOtp` with the correct type works consistently for new/unconfirmed and existing/confirmed email users in the current version.
3. Review whether the explicit POST confirmation interstitial fully mitigates link-prefetch consumption and whether token hashes can be removed from URL/referrer/log surfaces in the proposed Next.js route.
4. Check whether the current callback and session-registration helper can be safely reused after token-hash verification, without duplicating session creation or bypassing any current checks.
5. Review the local `enable_confirmations: false`, `max_frequency: "1s"`, and `email_sent: 30` values against the intended synthetic tests; propose local-only test overrides without changing hosted settings.
6. Confirm which configuration items belong in local config, UAT setup, and future production release checklist.
7. Identify any provider/version facts in this brief that need correction or qualification.

## 11. Acceptance checklist for #93

- [x] Current official Supabase sources and review date recorded.
- [x] Current repository Auth implementation and local config inspected.
- [x] Existing-account-only sign-in behavior preserved in recommendation.
- [x] Registration behavior and email-confirmation prerequisites documented.
- [x] Product-approved post-verification routing and authorization boundaries incorporated.
- [x] PKCE same-browser limitation identified; cross-device option documented for review.
- [x] Redirect, email, expiry, rate-limit, SMTP, metadata, and abuse risks covered.
- [x] Synthetic test matrix provided.
- [ ] Grok technical review completed and findings reconciled.
- [ ] Founder accepts final provider/callback recommendation.
- [ ] #94 implementation authorization remains separate.

**Completion note:** This is a first-pass research submission. The checked boxes indicate the initial evidence and analysis are present; they do not mean the technical review or founder approval is complete.
