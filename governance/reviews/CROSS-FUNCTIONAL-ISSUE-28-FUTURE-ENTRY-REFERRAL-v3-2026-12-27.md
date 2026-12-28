# Cross-Functional Review: Future Information Architecture and Referral Landing

- **Project:** JingleBuddy
- **Related GitHub Issue:** [#28 — Explore parent information architecture and referral landing](https://github.com/aschles22/jinglebuddy/issues/28)
- **Related merged documentation PR:** [#29](https://github.com/aschles22/jinglebuddy/pull/29)
- **Request owner:** Aaron, Founder / CEO
- **Version:** v3, 2026-12-27
- **Prior packet:** [v2](CROSS-FUNCTIONAL-ISSUE-28-FUTURE-ENTRY-REFERRAL-v2-2026-12-27.md), merged in PR #29.
- **New assessment records:** [Expanded CPO assessment](CPO-ISSUE-28-FUTURE-IA-REFERRAL-v2-2026-12-27.md) and [unattributed review](UNATTRIBUTED-ISSUE-28-FUTURE-IA-REFERRAL-REVIEW-v1-2026-12-27.md).
- **Overall status:** CHANGES REQUESTED; research and requirements only. No implementation is approved.
- **CEO approval:** NOT REQUESTED.
- **Evidence limitations:** The expanded CPO assessment and unattributed review were supplied as read-only files. The CPO document self-identifies its reviewer/provider but is not authenticated; the second review gives no reviewer identity, role, provider, date, or exact reviewed version. No user research or legal assessment is available.
- **Export filename and location:** `governance/reviews/CROSS-FUNCTIONAL-ISSUE-28-FUTURE-ENTRY-REFERRAL-v3-2026-12-27.md`

## Executive summary

Keep the merged two-gift landing prototype unchanged. The expanded CPO assessment restates **CHANGES REQUESTED** for the v1 advisory and supplies more detail on public text navigation, future login scope, adult-only informational referral research, and comprehension criteria. Its identity and provider attribution remain self-reported.

The second supplied review also recommends **CHANGES REQUESTED**, but lacks reviewer and version metadata. It is preserved as unattributed advisory input and is not counted as a formal executive assessment.

The prior v2 packet already linked the supplied CPO, CTO, and CMO assessment records and explicitly identified unavailable original custom-agent responses as synthesized summaries. The newer unattributed review may predate or overlook those changes; its exact review target is unknown. The measurable test measures are now described, but sample size and numeric pass/fail thresholds remain unresolved and must be fixed before any test.

## Review outcomes and provenance

| Reviewer / source | Outcome | Scope and limitation |
| --- | --- | --- |
| CPO / Google Gemini, expanded assessment | **CHANGES REQUESTED** | User-provided source self-identifies CPO/Gemini. Reviewed v1, not v2/v3; provider attribution unverified and GitHub posting account NOT POSTED. See [expanded CPO assessment record](CPO-ISSUE-28-FUTURE-IA-REFERRAL-v2-2026-12-27.md). |
| CPO / Gemini, earlier short assessment | **CHANGES REQUESTED** | Separate user-provided attachment preserved in [assessment record v1](CPO-ISSUE-28-IA-REFERRAL-v1-2026-12-27.md); attribution unverified. |
| CTO / Claude | **CHANGES REQUESTED** | User-provided assessment, self-attributed; provider unverified; see [CTO record](CTO-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md). |
| CMO / ChatGPT, OpenAI | **CHANGES REQUESTED** | User-provided text, self-attributed; provider unverified; additional to the original required review queue; see [CMO record](CMO-ISSUE-28-IA-REFERRAL-v1-2026-12-27.md). |
| Unattributed supplied review | **CHANGES REQUESTED** | No reviewer, role, provider, date, or exact reviewed version supplied. It is not a formal executive assessment. See [source record](UNATTRIBUTED-ISSUE-28-FUTURE-IA-REFERRAL-REVIEW-v1-2026-12-27.md). |
| CSO / Microsoft Copilot | **PENDING** | No written assessment received. Provider attribution unverified; reviewer has not posted to GitHub. |
| Chief Risk & Security Officer / provider TBD | **PENDING** | No formal independent assessment received; provider remains TBD. |
| Qualified legal counsel | **NOT REQUESTED** | No legal review or determination is claimed. |
| CEO / Aaron | **NOT REQUESTED** | No future pages, login, referral feature, tracking, incentives, or implementation approved. |

These assessment outcomes are not approvals. The CPO assessment reviewed v1, so it does not establish a response to v2 or this v3 packet. The anonymous review cannot be assigned to a role. The required CSO and Risk & Security reviews remain pending.

## Product and information architecture guidance

- Preserve the existing two-gift prototype and its `/parent` and `/kid` destinations.
- Do not make decorative stocking or gift artwork a multi-destination hotspot. A future public-information experience should use visible, keyboard-accessible text links.
- About, FAQ/Help, Privacy, and Terms are candidate pages for evaluation, not approved routes or content. Keep public trust information available without sign-in; qualified counsel must review legal text before publication.
- `/login` does not exist. Decide whether a future account flow serves existing parents, new registrations, or both, and clarify any Kid Mode interaction before designing it.
- Keep informational pages, adult login, and referral exploration as separate future requirements tracks.

## Referral hypothesis and non-production test

- “Internal users,” referrer, and recipient remain undefined. Strictly adult parent-to-parent referral is a safety-oriented research hypothesis in the supplied CPO assessment, not an approved feature or audience decision.
- If research is authorized, compare a static referral-page concept with the existing homepage using adult participants. Do not introduce child referrals, incentives, contact-list access, personalized links, identifiers, or tracking.
- For each participant, measure whether they can:
  1. Explain who the concept is for.
  2. Explain why they received it and what JingleBuddy does, including the parent-led mission loop and family benefit.
  3. Distinguish the public concept from a future login experience and recognize the honest next step.
- Record misunderstandings about prototype sign-in, saving, referrals, tracking, or incentives.
- Before testing, document the participant profile, sample size, exact questions, pass/fail threshold for each measure, and stop criteria. The measures are proposed; numeric thresholds and sample size remain unresolved. No test has been run.

## Unavailable and preserved source material

- The CPO source supplied with this turn is preserved in a separate record. The earlier short CPO source, CTO assessment, and CMO assessment are preserved in separate files linked above.
- The newly supplied generic review is preserved verbatim with its unknown attribution and version limitations.
- Earlier custom Product, Strategist, and Risk & Security consultations remain synthesized summaries in the v1/v2 packets; their original wording was not supplied as source artifacts and is not reconstructed.
- The statement in the unattributed review that the advisory packet is not linked may refer to an earlier revision: v2 already links the supplied assessments and identifies the unavailable custom-agent responses. Because that review does not identify its reviewed version, it remains a recorded finding rather than an assertion about the current packet.

## Required next steps and acceptance criteria

- [ ] Keep Issue #28 open and follow up on the existing PENDING CSO and Risk & Security assessments; do not duplicate the requests.
- [ ] Resolve “internal users,” intended referrer, and recipient before any referral requirements are approved.
- [ ] Decide whether candidate public pages are useful, their order, and their content owners; obtain qualified counsel review before publishing legal copy.
- [ ] Clarify future login versus registration audience and Kid Mode interactions; do not imply `/login` exists.
- [ ] Before a non-production comprehension test, approve the participant profile, sample size, questions, measurable outcome thresholds, and stop criteria.
- [ ] Record whether any reviewer with CHANGES REQUESTED has reviewed the current version; preserve each outcome and artifact version.
- [ ] Obtain explicit CEO approval for any future scope before implementation. No implementation is authorized by this packet.

## Next accountable owner

- **Owner:** Aaron, Founder / CEO.
- **Requested action:** Follow up on the already-PENDING CSO and Risk & Security reviews; decide whether to request a CPO re-review of the updated packet; resolve the outstanding audience, page-scope, login, and test-design decisions.
- **Completion condition:** Required reviewer responses and exact reviewed versions are linked to Issue #28, open decisions are recorded, and Aaron explicitly approves or defers the requirements phase. No feature implementation proceeds before approval.

## Decision record / changelog

- **2026-12-27 / v1:** Initial advisory synthesis; PROPOSED.
- **2026-12-27 / v2:** Recorded CPO, CTO, and CMO supplied assessments and corrected the next-owner action; no implementation approval.
- **2026-12-27 / v3:** Preserved the expanded CPO assessment and the unattributed review, recorded their provenance limitations, clarified which findings apply to earlier versions, and specified comprehension measures while leaving numerical test thresholds unresolved. CPO/CTO/CMO outcomes remain CHANGES REQUESTED; CSO and Risk & Security remain PENDING; CEO approval remains NOT REQUESTED.

## Artifact handoff

- **Export filename and location:** `governance/reviews/CROSS-FUNCTIONAL-ISSUE-28-FUTURE-ENTRY-REFERRAL-v3-2026-12-27.md`
- **Related Issue / PR:** [Issue #28](https://github.com/aschles22/jinglebuddy/issues/28); prior documentation [PR #29](https://github.com/aschles22/jinglebuddy/pull/29), merged.
- **Review status:** CPO, CTO, and CMO outcomes CHANGES REQUESTED based on supplied, unauthenticated assessments; CSO and Risk & Security PENDING; CEO NOT REQUESTED.
- **Next owner:** Aaron, Founder / CEO.
