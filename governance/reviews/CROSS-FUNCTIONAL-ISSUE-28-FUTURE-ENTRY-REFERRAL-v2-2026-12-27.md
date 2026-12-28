# Cross-Functional Review: Future Information Architecture and Referral Landing

- **Project:** JingleBuddy
- **Related GitHub Issue:** [#28 — Explore parent information architecture and referral landing](https://github.com/aschles22/jinglebuddy/issues/28)
- **Related PR:** [#29 — Documentation and review records](https://github.com/aschles22/jinglebuddy/pull/29)
- **Request owner:** Aaron, Founder / CEO
- **Version:** v2, 2026-12-27
- **Reviewed artifact:** [v1 advisory packet](CROSS-FUNCTIONAL-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md), commit `a636cc0f68a985ff207bd400c65fa2f2804342c0`.
- **Assessment sources:** [CPO/Gemini self-identified assessment](CPO-ISSUE-28-IA-REFERRAL-v1-2026-12-27.md), [CTO/Claude self-identified assessment](CTO-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md), and [CMO/ChatGPT self-identified assessment](CMO-ISSUE-28-IA-REFERRAL-v1-2026-12-27.md).
- **Overall status:** CHANGES REQUESTED; research and requirements only. No implementation is approved.
- **CEO approval:** NOT REQUESTED.
- **Evidence limitations:** Assessments were supplied by the founder in attachments or message text. Reviewer identities/provider attribution are self-reported and not independently authenticated; none were posted to GitHub by the named reviewer. No user research or legal assessment is available.
- **Export filename and location:** `governance/reviews/CROSS-FUNCTIONAL-ISSUE-28-FUTURE-ENTRY-REFERRAL-v2-2026-12-27.md`

## Executive summary

Keep the merged two-gift prototype unchanged. The supplied CPO, CTO, and CMO assessments recommend changes to this advisory before any requirements phase. They do not approve implementation.

For a future information architecture, use visible text links to public information pages rather than clickable stocking artwork. The CTO notes that the artwork is part of the image and crops differently by screen; the CPO also recommends text links. The exact page set, hierarchy, and content remain open.

Treat parent-to-parent referral as a research hypothesis only. Define the audience and run a bounded, non-production comprehension test before deciding whether a separate referral page is useful. Do not add account flows, personal referral links, tracking, incentives, or child-originated referrals.

The CMO identified two P1 record-keeping issues in v1. This version corrects the next-owner action and preserves the supplied CPO, CTO, and CMO assessment texts as separate repository records. Earlier custom Product, Strategy, and Risk & Security advisory responses were not provided as source artifacts; v1 contains summaries, not verbatim records. Their original wording cannot be authenticated or reconstructed here.

## Decision requested

Aaron should coordinate the existing pending CSO and Risk & Security reviews, resolve the open product questions with the reviewers, and then decide whether to authorize a requirements phase. Do not restart or duplicate review requests already recorded as PENDING. No implementation is authorized.

## Review outcomes and provenance

| Reviewer | Outcome | Provenance and limitations |
| --- | --- | --- |
| CPO / Gemini | **CHANGES REQUESTED** | User-provided attachment self-identifies as Gemini. Provider identity is unverified; GitHub posting account NOT POSTED. See [assessment record](CPO-ISSUE-28-IA-REFERRAL-v1-2026-12-27.md). |
| CTO / Claude | **CHANGES REQUESTED** | User-provided attachment self-identifies as Claude. Provider identity is unverified; GitHub posting account NOT POSTED. Assessment cites abbreviated `c757d5d`; see [assessment record](CTO-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md). |
| CMO / ChatGPT, OpenAI | **CHANGES REQUESTED** | User-provided text self-identifies as a CMO advisory. Provider identity is unverified; GitHub posting account NOT POSTED. See [assessment record](CMO-ISSUE-28-IA-REFERRAL-v1-2026-12-27.md). This is an additional review, not part of the original required review queue. |
| CSO / Microsoft Copilot | **PENDING** | No written assessment received. Provider attribution unverified; reviewer has not posted to GitHub. |
| Chief Risk & Security Officer / provider TBD | **PENDING** | No formal independent assessment received; provider remains TBD. |
| Qualified legal counsel | **NOT REQUESTED** | No legal review or determination is claimed. |
| CEO / Aaron | **NOT REQUESTED** | No future pages, login, referral feature, tracking, incentives, or implementation approved. |

The three received assessments recommend **CHANGES REQUESTED**. That is not an approval and does not close the outstanding CSO or Risk & Security reviews. If a reviewer later changes an outcome, record the new written response and preserve this version.

## Findings to carry into requirements exploration

### Public information and navigation

- Keep the current two-gift landing prototype unchanged.
- Do not make painted stockings or gifts clickable hotspots. For any future public information navigation, prototype visible, accessible text links, such as a footer or another clearly labeled location.
- Keep public information reachable without signing in. The exact first pages and their priority (for example, About, FAQ/help, Privacy, Terms) remain undecided; do not publish legal terms without qualified counsel.
- A future sign-in page does not exist. Clarify whether it is for existing parent accounts, new registration, or both before specifying its content or routes.

### Referral hypothesis

- “Internal users,” referrer, and recipient remain undefined. Adult parent-to-parent referral is a research hypothesis, not an approved audience or feature.
- If research is authorized, begin with a static concept or mockup and adult participants; do not use referral codes, personal names, tracking, incentives, contact-list access, or child-originated sharing.
- Explain why an adult received the invitation and the parent-facing family benefit. Compare the concept with the existing homepage; do not claim acquisition or conversion lift.

### Measurable, non-production comprehension test

Before any test, record the participant profile, sample size, and pass/fail threshold. For each adult participant, measure whether they can correctly identify:

1. Who the page is for.
2. Why they received it and the parent-facing family benefit.
3. The intended next step.

Also record any participant who believes that sign-in, saving progress, referrals, tracking, or incentives are already live. Compare these measures with the existing homepage concept. Set the sample size and pass threshold before testing; both are unresolved and require founder approval. No test has yet been run.

## Required changes and acceptance criteria

- [ ] Keep Issue #28 open and continue follow-up on its existing PENDING CSO and Risk & Security assessments; do not describe these reviews as not yet requested.
- [ ] Define “internal users,” referrer, recipient, and intended adult audience before any referral requirements are approved.
- [ ] Use visible, accessible text links rather than image hotspots in any future information architecture proposal.
- [ ] Specify whether a future account page serves existing parents, new registrations, or both; do not imply that `/login` exists.
- [ ] Identify the proposed public information pages, their content owners, and how legal content receives qualified-counsel review.
- [ ] Before a non-production comprehension test, document participants, sample size, measurable questions, pass/fail threshold, and stop criteria. Do not claim results before the test runs.
- [ ] Keep all child-privacy, security, legal, and CEO approval gates in place.
- [ ] Obtain explicit CEO approval for any future scope before implementation.

## Technical, financial, privacy, and security implications

- No routes, components, packages, authentication, data storage, referral codes, share links, analytics, or tracking are proposed in this review.
- Static informational pages would require no additional package in the current stack; implementation and ongoing content effort are not estimated.
- A real login requires an approved account/data design, adult authentication, server-side authorization, security review, and CEO approval.
- Personal referral links or identifiers are data features requiring separate privacy, security, abuse, retention, and authorization review.
- Do not collect or use child data in a referral test. Keep tests non-production and parent-facing.
- Qualified counsel must review actual privacy and legal copy before publication. No legal clearance, publication approval, spend, or launch authorization is given here.

## Unavailable source material

The supplied CPO, CTO, and CMO assessment texts are preserved in the linked records above. The earlier custom Product, Strategist, and Risk & Security agent responses summarized in v1 were not included as original source artifacts in the materials available for this version and are not preserved verbatim in the repository. The v1 summaries remain summaries; they are not represented as formal executive assessments.

## Next accountable owner

- **Owner:** Aaron, Founder / CEO.
- **Requested action:** Follow up on the already-PENDING CSO and Risk & Security reviews; consider whether the reviewers with CHANGES REQUESTED should assess a later revision; resolve audience, page hierarchy, and test-design questions.
- **Completion condition:** Written assessment outcomes are linked to Issue #28, unresolved choices are explicit, and Aaron records whether a requirements phase is approved or deferred. No implementation proceeds before explicit approval.

## Decision record / changelog

- **2026-12-27 / v1:** Initial advisory synthesis; status PROPOSED. See [v1 packet](CROSS-FUNCTIONAL-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md).
- **2026-12-27 / v2:** Recorded the founder-supplied CPO, CTO, and CMO assessments; preserved their text in separate review records; corrected the next-owner action; clarified unavailable prior custom-agent source material. All three received assessments recommend CHANGES REQUESTED. CSO and Risk & Security remain PENDING; CEO approval remains NOT REQUESTED.

## Artifact handoff

- **Export filename and location:** `governance/reviews/CROSS-FUNCTIONAL-ISSUE-28-FUTURE-ENTRY-REFERRAL-v2-2026-12-27.md`
- **Related Issue / PR:** [Issue #28](https://github.com/aschles22/jinglebuddy/issues/28) / [PR #29](https://github.com/aschles22/jinglebuddy/pull/29).
- **Review status:** CPO, CTO, and CMO assessments CHANGES REQUESTED; CSO and Risk & Security PENDING; CEO NOT REQUESTED.
- **Next owner:** Aaron, Founder / CEO.
