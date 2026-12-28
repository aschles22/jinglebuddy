# Cross-Functional Advisory: Future Information Architecture and Referral Landing

- **Project:** JingleBuddy
- **Related GitHub Issue:** [#28 — Explore parent information architecture and referral landing](https://github.com/aschles22/jinglebuddy/issues/28)
- **Related completed work:** [PR #27](https://github.com/aschles22/jinglebuddy/pull/27) is merged; [Issue #19](https://github.com/aschles22/jinglebuddy/issues/19) is closed.
- **Request owner:** Aaron, Founder / CEO
- **Reviewed artifacts and versions:** [DEC-002](../decision-register.md#dec-002--landing-splash-v1-prototype-scope), [approved landing implementation handoff](../handoffs/ENG-ISSUE-19-LANDING-IMPLEMENTATION-v1-2026-12-27.md), PR #27 implementation commit `f275867ad57a7416621657e68fbca93df93624d5`, repository `main` at `c757d5d46bac1ef8139dc56749f9bd2b022a69fa`.
- **Status:** PROPOSED; future product decisions and formal executive reviews are pending.
- **CEO approval:** NOT REQUESTED for any future pages, login flow, referral experience, tracking, or incentives.
- **Evidence limitations:** No user research, live referral data, authentication flow, or legal text was reviewed. Advisory inputs below came from custom JingleBuddy role agents, not authenticated external providers or official executive sign-off.
- **Export filename and location:** `governance/reviews/CROSS-FUNCTIONAL-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md`

## Executive summary

Keep the merged two-gift landing prototype unchanged. Treat clickable informational pages, a future adult login experience, and a separate referral landing page as distinct future explorations—not additions to PR #27 or Issue #19.

The custom Product, Strategy, and Risk & Security advisory agents converge on a cautious path:

- Keep the current two-gift page focused on the approved `/parent` and `/kid` prototype destinations.
- Keep important public information separate from login and accessible without authentication; do not hide legal or trust information behind decorative imagery.
- Treat a referral landing page as an unvalidated hypothesis. Define the referrer and recipient before designing it; an adult parent-to-parent audience is a possible test, not an approved decision.
- Do not add login, page routes, referral links, attribution, incentives, analytics, or child data collection as part of this exploration.

The formal CPO/Gemini, CSO/Microsoft Copilot, and Risk & Security/provider-TBD review requests remain **PENDING**. Custom advisory feedback is not a substitute for those assessments, qualified counsel, or CEO approval.

## Founder context and decision requested

The founder would like future iterations to consider:

1. Making individual stockings or gifts clickable for About, FAQ, Terms & Conditions, or similar informational pages.
2. Getting Product, Strategy, and Compliance/Risk input on information to provide around a future direct-login page.
3. A referral landing page that is visually related to, but separate from, the main landing page; direct referrals from “internal users” are part of the strategy hypothesis.

**Decision requested:** Assess whether these are useful future product surfaces, how to separate their audiences and information architecture, and what research, security, privacy, and legal dependencies must be resolved before a requirements or implementation phase.

“Stockings,” “internal users,” “direct login,” and “referral” are not yet defined. The current page uses gift artwork; `/login` and the proposed information pages do not exist. Do not silently choose a destination or referral model.

## Cross-functional advisory findings

### Product and UX

**Advisory source:** Custom JingleBuddy Product agent. This is not an authenticated Gemini review or formal CPO assessment.

- Keep the current two-gift entry flow unchanged. Avoid adding multiple destinations to a gift or image-only hotspots; any future navigation needs clear text labels and accessible focus.
- Keep a future login page focused on its primary task. Public About/help/FAQ and policy pages should be separate destinations rather than a dense submenu that competes with sign-in.
- `/login` does not currently exist. Do not imply that sign-in or account creation is available.
- A future referral page may share the visual language but should have a distinct purpose, explain why the visitor arrived, and provide an honest next step.
- Before specifying these surfaces, determine whether login is for existing parents, new registrations, or both; decide whether Kid Mode uses login; and choose which public information pages have approved content.

### Strategy and referrals

**Advisory source:** Custom JingleBuddy Strategist agent. This is not an authenticated Microsoft Copilot review or formal CSO assessment.

- A separate referral page is a hypothesis, not demonstrated acquisition lift. First determine whether a referred visitor needs context beyond the main page.
- One testable audience hypothesis is an adult parent referring another parent. “Internal users” must be clarified; do not assume it means children or household child profiles.
- A low-risk first test is a non-production comprehension test comparing the referral-page concept with the existing home-page concept. Define the audience and pass/fail measures in advance.
- Measure whether adult participants understand who the page is for, the parent-led mission loop, and the intended next step without believing prototype sign-in or saving is real.
- Do not add live attribution, rewards, personalized links, or tracking, or make growth claims, before a separately approved experiment.

### Risk, security, privacy, and compliance

**Advisory source:** Custom JingleBuddy Risk and Security agent. This is not an authenticated independent CRSO review, legal advice, or counsel approval.

- Treat the intended referrer and invitee as unknown. Adult parent-to-parent referral is a proposed safety boundary for review, not an approved product decision.
- Do not introduce child-originated referrals, child incentives, child identifiers, contact-list access, tracking, or share links by default.
- Make important public privacy and legal information reachable before sign-in and through visible text links; it must not be discoverable only by clicking artwork.
- A future account menu requires a reviewed adult-authentication and server-side authorization design. A visual menu or parent PIN alone is not authorization.
- Any referral identifier, personalized inviter detail, or share token creates data-flow and abuse questions. Review scope, expiration, revocation, leakage through URLs/logs, and recipient audience before implementation.
- Qualified counsel must review actual Terms, Privacy, consent, and applicable requirements before publication. This advisory makes no legal-compliance determination.

## Recommendation and rationale

Proceed only with a **requirements and decision phase** after the formal reviewers assess the questions in Issue #28. Keep the finished landing prototype separate from this exploration.

For a future information architecture, evaluate public trust/help pages separately from authenticated account functions. For a future referral concept, evaluate a clearly parent-facing entry that explains the referral context and the product’s parent-led value. Both ideas should remain proposals until their audience, content, data flows, and intended outcomes are explicit.

### Alternatives and tradeoffs

1. **Use the current homepage for referrals.** Lowest scope and maintenance; may not answer a referred adult’s “why did I receive this?” question.
2. **Design a separate referral page.** Could provide clearer context, but adds content and maintenance; usefulness is unvalidated.
3. **Add public information links around a future login.** Could improve discoverability, but the login route and account model do not exist yet. Keep the sign-in task primary and do not gate public information.
4. **Make decorative gifts or stockings multi-destination menus.** Defer unless text labels, navigation behavior, keyboard access, and destination readiness are specified; image hotspots alone risk confusion and poor accessibility.

## Customer and strategic impact

Public, accurate information may help parents understand the product and trust boundaries. A distinct referral experience may orient referred adults, but no growth or conversion effect is evidenced. Preserve the parent-first mission → completion → parent approval → progression story. Do not position this as a child-directed social or referral loop.

## Technical impact and dependencies

- The approved homepage is a static two-gift prototype; its destinations are fictional-data `/parent` and `/kid`.
- `/login`, About, FAQ, and Terms pages are not implemented.
- This advisory proposes no code changes, packages, integrations, authentication, analytics, or referral mechanics.
- Any future login requires a separately reviewed adult account flow and server-side authorization.
- Any future referral feature requires an explicit audience and data-flow design before implementation.

## Financial and operating impact

No spending, incentive, commission, or vendor cost is approved. Research, implementation, support, and ongoing content costs are unknown. Do not assume referrals are free to operate or profitable.

## Privacy, security, legal, and brand considerations

The current prototype uses sample data and has no real sign-in or persistence. Keep that notice accurate. Do not add actual household data, child referrals, tracking, sharing links, rewards, or personalized inviter content without distinct product, security/privacy, legal, and CEO review. Confirm legal and brand requirements before public release; this document does not provide clearance.

## Required reviews and formal status

Custom advisory agents provided written input, but their configured role names do not establish provider identity or official executive sign-off.

| Formal reviewer | Required assessment | Status | Identity / evidence |
| --- | --- | --- | --- |
| CPO / Gemini | Information architecture, login and public-information UX, parent-first clarity | **PENDING** | No formal assessment received; Gemini attribution and connection are unverified. |
| CSO / Microsoft Copilot | Referral audience, strategic fit, experiment design, measurable outcomes | **PENDING** | No formal assessment received; provider connection is unverified. |
| Chief Risk & Security Officer / provider TBD | Child privacy, referral data flows, trust/security gates, counsel dependencies | **PENDING** | No formal independent assessment received; provider is TBD. |
| Qualified legal counsel | Review actual legal/policy content and applicable obligations before publication | **NOT REQUESTED** | No counsel review or legal conclusion is recorded. |
| CEO / Aaron | Decide any proposed future scope after required reviews | **NOT REQUESTED** | No approval for future pages, login, referrals, incentives, or tracking. |

Formal review tasks remain unchecked in [Issue #28](https://github.com/aschles22/jinglebuddy/issues/28) until the responsible reviewers provide and link their written assessments.

## Acceptance criteria for this exploration

- [ ] The formal CPO, CSO, and Risk & Security assessments are received separately, with reviewer identity, provider attribution, date, reviewed artifact/version, recommendation, rationale, findings, dependencies, and issue link.
- [ ] “Internal user,” referrer, invitee, and intended audience are defined; assumptions are labeled and no child audience is silently included.
- [ ] The future information architecture distinguishes public trust/help/policy pages from authenticated account functions.
- [ ] The future login audience and purpose are explicit, with no implication that an unimplemented route exists.
- [ ] The referral-page hypothesis is compared with the existing homepage using a bounded, non-production test and pre-defined comprehension criteria; no acquisition outcome is claimed.
- [ ] Data collection, identifiers, incentives, tracking, share links, recipients, and retention are either excluded or separately specified and reviewed.
- [ ] Legal copy and compliance determinations remain with qualified counsel; no policy is published based on this advisory.
- [ ] Aaron records an explicit CEO decision on exact future scope before any implementation begins.

## Dependencies and unresolved decisions

1. What does “internal users” mean, and who is allowed to refer whom?
2. Is any future referral flow informational only, or would it include attribution, incentives, personalized links, or sharing?
3. Is a future login page for existing parent account holders, new parent registration, or both?
4. Which public pages are needed first—About, FAQ/help, Privacy, Terms—and who will author and approve their content?
5. Where should secondary links appear without competing with sign-in or becoming image-only controls?
6. What evidence would justify a separate referral landing page rather than using the current homepage?

## Evidence and sources

- Founder’s future-direction request in this conversation (2026-12-27).
- [PR #27](https://github.com/aschles22/jinglebuddy/pull/27), merged implementation commit `f275867ad57a7416621657e68fbca93df93624d5`.
- [Issue #19](https://github.com/aschles22/jinglebuddy/issues/19), closed after the approved prototype implementation.
- [DEC-002](../decision-register.md#dec-002--landing-splash-v1-prototype-scope) and the [implementation handoff](../handoffs/ENG-ISSUE-19-LANDING-IMPLEMENTATION-v1-2026-12-27.md); these authorize only the completed two-gift prototype, not this future scope.
- Advisory consultations from custom JingleBuddy Product, Strategist, and Risk and Security agents; provider identities are not verified and these are not official executive approvals.

## Next accountable owner

- **Owner:** Aaron, Founder / CEO, as review coordinator.
- **Requested action:** Review the advisory findings, clarify the intended referral audience and future login role, then decide whether to request the pending formal assessments.
- **Completion condition:** Separate written executive assessments are recorded; any future scope is explicitly approved or deferred. No implementation begins before approval.

## Decision record / changelog

- **2026-12-27 / v1:** Captured the founder’s future-direction request and advisory input. No code, route, legal text, or referral mechanism was implemented or approved.

## Artifact handoff

- **Export filename and location:** `governance/reviews/CROSS-FUNCTIONAL-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md`
- **Related Issue / PR:** [Issue #28](https://github.com/aschles22/jinglebuddy/issues/28); prior work [PR #27](https://github.com/aschles22/jinglebuddy/pull/27), merged.
- **Review status:** PROPOSED; CPO, CSO, and Risk & Security formal assessments PENDING; CEO NOT REQUESTED.
- **Next owner:** Aaron, Founder / CEO.
