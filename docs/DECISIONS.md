# Key product and project decisions

This is a short record of durable decisions that affect current work. GitHub issues and pull requests retain the detailed discussion and history.

## Approved

- **Mission-loop first vertical slice** (approved by Aaron, 2026-12-27, by merging [PR #8](https://github.com/aschles22/jinglebuddy/pull/8)). The core product is the parent-assigned mission → child submission → parent approval → points → shared North Pole progression loop. The wishlist, Santa tracker, and offline sync are outside the first build. See [Issue #2](https://github.com/aschles22/jinglebuddy/issues/2).
- **Two-gift homepage** (approved by Aaron, 2026-12-27). The approved homepage has two entry points only: For Grown-Ups and Kid Mode, linking to the parent and kid prototype routes. The implementation was accepted in [PR #27](https://github.com/aschles22/jinglebuddy/pull/27). The earlier three-gift proposal is superseded.
- **Fictional-data prototype.** Current parent and kid routes are demonstrations. There is no real sign-in, database, or server-side authorization. Progress is saved only in the browser on one device. The visible parent PIN and client-side role checks are not production security.
- **Parent-first privacy.** Adults control accounts and settings. Child profiles should avoid directly identifying information; no child-facing ads, trackers, social features, chat, or retail links.
- **Repository visibility** (approved by Aaron, 2026-12-28). The GitHub repository is public. Never commit credentials, secrets, real household data, or private child information.

- **Help & FAQ page** (requested by Aaron, 2026-12-28): a parent-facing page at `/faq`, linked from the grown-up screens only. The two-gift homepage is unchanged.

- **Sign-in direction** (approved by Aaron, 2026-12-29; design direction only, no implementation authorized): cookie-based sign-in tying a device to the parent's household; adult accounts only, with Kid Mode as a restricted mode; an unlinked device asks for a grown-up; a linked device opens Kid Mode to the child picker; the PIN and Kid Mode limits are enforced by the server; Supabase is the expected database and authentication provider. Open questions are in [SIGN-IN-BRIEF.md](SIGN-IN-BRIEF.md) and [Issue #52](https://github.com/aschles22/jinglebuddy/issues/52).

- **Equal parent administration and separate view-only guests** (approved by Aaron, 2026-12-29; design direction only): adults who are parents in the same household have equal administrative permissions initially. Do not introduce granular caregiver roles or an owner/admin hierarchy in the first version. Grandparents and other trusted adults who only need wishlist access are a separate view-only guest concept for future research, not household administrators; see [Issue #58](https://github.com/aschles22/jinglebuddy/issues/58) and [Issue #62](https://github.com/aschles22/jinglebuddy/issues/62).

- **Family referrals separate from sign-in** (confirmed by Aaron, 2026-12-29; backlog exploration only): parent-to-parent referrals help another family discover JingleBuddy and remain separate from authentication-provider selection and invitations to join an existing household. A shared discovery link does not create an account, link a device, or grant household access. See [Issue #61](https://github.com/aschles22/jinglebuddy/issues/61).

## Authorized exploration, not implementation

- **Issue #28 and related Issues #31–#33** (approved by Aaron, 2026-12-27): discovery of possible public information architecture, adult login journey, and referral hypotheses only. No routes, authentication, referrals, tracking, data collection, or production changes are authorized by that discovery decision.
- **Issue #35:** subtle fireplace animation and optional crackling ambience are proposed for future exploration only. No implementation is implied.

## Security and privacy work — proposed only

- **SEC-001 / Issue #44 kickoff** (2026-12-29): maintain a field-level data inventory, STRIDE authorization threat model, and pre-launch privacy review checklist before real persistence, authentication, child data, guest sharing, or third-party processing is introduced. The three documents under [docs/compliance/](compliance/) are **PROPOSED / IN PROGRESS**. They do not constitute legal advice, completed security review, production authorization, or approval to collect real household/child data. Current source review confirms that prototype progress is stored in browser localStorage on one device; it is not a server database or secure store. See [Issue #44](https://github.com/aschles22/jinglebuddy/issues/44).

## Repository settings

- **Branch protection on `main`** (applied 2026-12-28): the `checks` CI job must pass.

## GitHub MCP / agent tooling

Standard GitHub MCP “read-only” toolsets can still return full issue and pull-request bodies, comments, reviews, and patches. That is not a metadata-only boundary. Do not connect MCP clients (Copilot, Claude, Gemini, Grok, etc.) until an explicit decision is made about the allowed data scope, least-privilege permissions, and revoke path. The repository is public; still avoid exposing secrets, credentials, or any real household/child data through tooling.

## Not decided

- The JingleBuddy name has not received legal/trademark clearance.
- Pricing, paid entitlements, launch timing, production hosting, and analytics choices are not finalized.
- Sign-in details remain open, including shared versus child-owned devices and Supabase configuration (see the sign-in brief).
- The prototype is not approved for public product launch.

When a new durable product decision is made, add a short entry here and link to its relevant issue or pull request. Do not create a separate approval workflow for routine code changes.
