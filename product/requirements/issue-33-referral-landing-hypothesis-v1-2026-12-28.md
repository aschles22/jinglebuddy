# Issue #33 — Referral Landing Hypothesis Discovery

- **Project:** JingleBuddy
- **Related Issues:** [#33](https://github.com/aschles22/jinglebuddy/issues/33), parent [#28](https://github.com/aschles22/jinglebuddy/issues/28)
- **Decision authority:** [DEC-004](../../governance/decision-register.md) — bounded discovery only
- **Workstream specification:** [issue-28-discovery-workstreams-v1-2026-12-27.md](issue-28-discovery-workstreams-v1-2026-12-27.md)
- **Status:** DISCOVERY COMPLETE (research plan and requirements notes). No referral feature, participant research, data collection, or implementation authorized.
- **Date:** 2026-12-28
- **Baseline commit reviewed:** `966122a8ed02d50e6b840a09d28604faf3e53728`
- **Author note:** Prepared as bounded discovery deliverable per founder request.

## Boundary reminder

This document is a **bounded research plan and requirements notes only**. It does **not**:

- Approve a referral feature or distinct live page
- Recruit participants, run interviews, or collect/store responses
- Introduce referral IDs, personalized links, attribution, incentives, analytics, tracking, or contact imports
- Include child-originated referrals or peer recruitment
- Waive Risk & Security or require qualified counsel where legal claims would appear

Any later human-participant test requires a separately reviewed protocol and explicit founder authorization.

## 1. Audience status (explicitly unresolved)

| Term | Status | Working hypothesis only |
| --- | --- | --- |
| “Internal users” | **Unresolved** | Do not assume staff, beta families, existing parents, or children |
| Referrer | **Unresolved** | Adult parent-to-parent is a **hypothesis**, not a decision |
| Recipient | **Unresolved** | Adult parent considering a family experience |
| Child-originated referral | **Excluded** from this hypothesis and any test under this phase |

**Rule:** Keep the meaning of internal users, referrer, and recipient explicitly unresolved until the founder decides. Adult parent-to-parent is the only research hypothesis permitted in this plan.

## 2. Concept comparison (on paper only)

| Option | Description | Constraints |
| --- | --- | --- |
| **A — Existing homepage** | Current CEO-approved two-gift landing prototype | No referral attribution; lowest effort |
| **B — Static referral concept** | A clearly labeled static mockup that explains a family recommended the Christmas mission adventure | No real inviter name, code, personal link, tracking, incentive, or claim of live functionality |

**Do not publish, deploy, or add Option B to the application under this issue.**

## 3. Proposed adult-only comprehension questions

For a **future** test only (not authorized now):

1. Who is this page for?
2. Why might you have received / been shown this concept?
3. What does JingleBuddy do? (parent assigns/approves missions; children unlock North Pole progression)
4. Who is in control — parent or child?
5. What is an honest next step from this page?
6. Do you believe sign-in, saving, live referrals, tracking, or rewards are active today?
7. Which concept (A or B) made the product clearer or more relevant, and why?

Questions must remain adult-only. No child participants under this workstream.

## 4. Proposed participant profile, sample size, thresholds, stop criteria

These are **planning parameters for a later protocol**, not authorization to recruit.

| Parameter | Proposal |
| --- | --- |
| Participant profile | Consenting adults who are parents/guardians of children roughly ages 4–10; English-speaking for this phase; no JingleBuddy production accounts required |
| Exclusion | Children; anyone unable to consent; anyone for whom the study would involve child data |
| Sample size (qualitative) | Small convenience sample, e.g. 5–8 adults, sufficient to observe recurring comprehension patterns—not for statistical significance |
| Pass / comprehension signal | Majority can accurately state parent-led control and the mission loop; majority do **not** believe live referral tracking/rewards/sign-in are active |
| Fail / stop signal | Material confusion that the page is child-directed, that rewards or tracking are live, or that a distinct page confuses more than the homepage |
| Incremental-value rule | If Option B does **not** show a clear comprehension or relevance advantage over Option A, **favor keeping the current homepage** for referral destinations |
| Stop criteria | Stop early if participants consistently misread Option B as a live invite with tracking/rewards, or if fatigue/confusion dominates; do not expand sample to “force” a positive result |

**No statistical significance claims.** This is qualitative comprehension validation only. No acquisition, conversion, or retention claims are authorized.

## 5. Risks and dependencies for any future invitation mechanism

| Area | Risk / dependency | Gate before any live program |
| --- | --- | --- |
| Audience definition | “Internal users” still undefined | Founder decision |
| Child safety | Child-originated or peer recruitment | Prohibited without separate child-safety + legal assessment |
| Identifiers / links | Personalized referral codes or URLs create data flows and abuse surface | Risk & Security + CEO |
| Tracking / analytics | Attribution pixels or event tracking | Risk & Security; no third-party tracking assumed |
| Incentives / rewards | Payment, credits, or in-product rewards | Separate financial + legal + CEO decision |
| Contact access | Address-book or contact import | Explicitly excluded; high privacy risk |
| Sharing | Social or messaging share sheets with tokens | Risk & Security |
| Legal claims | Any “official invite” or terms around referrals | Qualified counsel |
| Implementation | Code, routes, storage | Separate CEO implementation approval after discovery |

## 6. Failure default

If a future authorized test fails to show a clear comprehension advantage for a distinct referral concept over the current homepage, **use the current homepage**. Do not build a referral page on hope of acquisition lift.

## 7. Acceptance criteria checklist (this deliverable)

- [x] Audience and research method recorded as hypotheses, not approved feature decisions
- [x] Comparison plan defines participant profile, questions, sample size, pass/fail thresholds, and stop criteria **before** any test
- [x] No interview, recruitment, survey, or research-data collection begins under this phase
- [x] Any later human-subject research plan requires privacy/security and founder review before recruitment
- [x] No referral identifiers, links, attribution, tracking, contact imports, incentives, or child sharing proposed for implementation
- [x] Packet states that failure to show clear comprehension advantage favors the current homepage; no acquisition or conversion claims made

## 8. Recommended next step

Founder: decide whether “internal users” / referrer / recipient will be constrained to adult parent-to-parent for any later research. If yes, a separate research protocol (still non-production) can be proposed under a new authorization. Risk & Security remains PENDING and is not waived.

**Refs:** #28, #33. No implementation is authorized.
