# Issue #28 Bounded Discovery Workstreams

- **Project:** JingleBuddy
- **Related Issue:** [#28 — Explore parent information architecture and referral landing](https://github.com/aschles22/jinglebuddy/issues/28)
- **Tracked workstreams:** [Public information #31](https://github.com/aschles22/jinglebuddy/issues/31), [adult login journey #32](https://github.com/aschles22/jinglebuddy/issues/32), and [referral hypothesis #33](https://github.com/aschles22/jinglebuddy/issues/33)
- **CSO assessment:** [CSO-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md](../../governance/reviews/CSO-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md)
- **Decision:** DEC-004 authorizes discovery/requirements work only.
- **Status:** APPROVED FOR BOUNDED DISCOVERY; IMPLEMENTATION NOT APPROVED.
- **CEO approval:** Aaron explicitly authorized proceeding with the CSO assessment on 2026-12-27. This is scoped to non-production discovery; it does not waive required Risk & Security, CTO, legal, or further CEO gates.
- **Export filename and location:** `product/requirements/issue-28-discovery-workstreams-v1-2026-12-27.md`

## Purpose

Turn the CSO recommendation into three independently tracked, low-cost discovery workstreams without changing the merged two-gift prototype or adding application code.

The founder's approval does **not** bypass the Risk & Security review. Risk & Security remains PENDING. The current phase is limited to documenting options, questions, dependencies, and acceptance criteria using no real user or child data.

## Approved phase boundary

### In scope

- Public information page inventory, draft sitemap, and candidate navigation labels.
- An adult account/login journey question inventory, not a login screen or authentication design.
- A non-production referral hypothesis and a research-plan outline.
- Issue tracking, written requirements, and review handoffs.

### Not authorized

- Changes to the homepage or other application code, routes, or components.
- Publishing or drafting final legal Terms, Privacy, or consent statements.
- Authentication, account recovery, server-side authorization, Kid Mode access changes, or real persistence.
- Referral links, attribution, identifiers, sharing, incentives, analytics, tracking, contact-list access, or child-originated referrals.
- Recruiting participants, conducting interviews, collecting survey responses, or storing research data.
- Public launch, deployment, spending, or external publication.

Any expansion requires a separate explicit decision. No risk/security gate is waived.

## Workstream A — Public parent information architecture

**Goal:** Identify the smallest useful set of public information and how parents can find it without relying on decorative image hotspots or sign-in.

**Candidate pages for evaluation, not approved scope:** About / How It Works, FAQ / Help, Privacy, Terms, and Contact / Support.

**Deliverables:**

- A page inventory with audience, purpose, proposed content owner, and legal-review dependency.
- A draft sitemap and clear, text-based navigation labels.
- A distinction between product explanation and legal/policy content.
- A parent-comprehension test outline; no participants or data collection in this phase.

**Acceptance criteria:**

- [ ] Candidate pages are clearly labeled as proposals, not implemented routes.
- [ ] Public information is reachable without authentication in the proposed navigation.
- [ ] Proposed links are descriptive text links, not image-only stocking or gift hotspots.
- [ ] Privacy, Terms, consent, and other legal claims are explicitly gated on qualified counsel review.
- [ ] A content owner and approval dependency are identified for each candidate page.

## Workstream B — Future adult login information architecture

**Goal:** Clarify account user journeys and dependencies without designing or implementing authentication.

**Questions to document:**

- Is a future sign-in path for existing parent account holders, new parent registration, or both?
- What does parent-initiated Kid Mode mean, and how is it distinct from a child login?
- Are relatives and restricted wishlist viewers relevant to the future account journey, or a separate deferred scope?
- Which public help, Privacy, Terms, and recovery links must remain available outside sign-in?

**Acceptance criteria:**

- [ ] User intentions and unresolved account-scope questions are documented separately.
- [ ] No child login, authentication screen, route, session behavior, or implementation is proposed.
- [ ] Server-side authorization, account recovery, household isolation, and security review are listed as prerequisites before any login design or build.
- [ ] CPO and CTO review the proposed journey; Risk & Security review remains required before authentication or child-data handling is scoped for implementation.

## Workstream C — Referral landing hypothesis

**Goal:** Assess whether a separate, parent-facing referral concept provides clearer context than the existing homepage; do not build a referral mechanism.

**Audience status:** “Internal users,” referrer, and recipient remain undefined. Adult parent-to-parent is a working research hypothesis only. No child-originated referrals are included.

**Concept comparison:** Existing homepage versus a static, clearly labeled referral concept. The concept must not contain a real inviter name, code, personal link, tracking, incentive, or claim of live functionality.

**Proposed comprehension measures:**

1. Can an adult explain who the concept is for?
2. Can they explain why they received it and what JingleBuddy does, including the parent-led mission loop?
3. Can they distinguish the public concept from a future login/account and identify an honest next step?
4. Do they mistakenly believe sign-in, saving, referrals, tracking, or rewards are live?

**Acceptance criteria:**

- [ ] Audience and research method are recorded as hypotheses, not approved feature decisions.
- [ ] A comparison plan defines participant profile, questions, sample size, pass/fail thresholds, and stop criteria before any test.
- [ ] No interview, recruitment, survey, or research-data collection begins under this phase.
- [ ] Any later human-subject research plan receives required privacy/security and founder review before recruitment.
- [ ] No referral identifiers, links, attribution, tracking, contact imports, incentives, or child sharing are proposed for implementation.

## Cross-cutting review and approval gates

- The CPO, CTO, and CSO assessments supplied to date recommend CHANGES REQUESTED, with provider attribution caveats recorded in their assessment files.
- CSO recommends approving only this bounded discovery phase; the founder has explicitly authorized that phase.
- Risk & Security remains PENDING. The founder's authorization does not waive or replace that review.
- Qualified counsel is required before any legal/policy copy is published.
- Any authentication, authorization, child data, consent, retention, private sharing, referral tracking, or production deployment requires separate security review and explicit CEO approval.
- No user research, data collection, implementation, publication, or launch is approved by this plan.

## Next owner

- **Owner:** Aaron, Founder / CEO, as review coordinator.
- **Requested action:** Confirm or refine the open audience and content questions; ensure each workstream has the appropriate CPO/CTO/CSO/Risk & Security review before it crosses its stated gate.
- **Completion condition:** Each workstream produces its bounded discovery deliverable, unresolved choices and review status are documented, and a separate CEO decision authorizes or defers any next phase.

## Changelog

- **2026-12-27 / v1:** Translated the supplied CSO recommendation into three discovery tracks. No code, research collection, legal publication, or feature implementation is authorized.
