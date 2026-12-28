# JingleBuddy Decision Register

This register records material decisions and their review history. Recommendations remain proposals until Aaron, Founder / CEO / Board Chair, explicitly approves them. Silence, issue creation, agent output, or reviewer comments do not constitute approval. Never record an unapproved decision as approved.

## Status definitions

- **PROPOSED** — A recommendation has been recorded; no review or approval is implied.
- **UNDER REVIEW** — Required reviewers are considering the proposal; no approval is implied.
- **APPROVED** — The CEO explicitly authorized the decision and the evidence is linked.
- **REJECTED** — The CEO explicitly declined the proposal; preserve the rationale and date.
- **SUPERSEDED** — A later CEO-approved decision replaces this one; link both records.
- Active CSO: [Copilot | Grok]
- CSO switches during this item: [none | link(s) to handoff note(s)]

Individual executive approval statuses are tracked separately from decision status and use the exact values **NOT REQUESTED**, **PENDING**, **UNDER REVIEW**, **APPROVED**, **CHANGES REQUESTED**, **REJECTED**, and **SUPERSEDED**. A request being queued is not a review outcome.

Keep decision history append-only: record each review outcome and decision change with its date and evidence; do not rewrite prior outcomes. A superseding decision must link to the decision it replaces and preserve the earlier record.

## Decision record template

```markdown
### [DECISION-ID] — [Short title]

- Status: PROPOSED
- Date: YYYY-MM-DD
- Executive sponsor: [role / assigned executive]
- Recommendation: [specific recommendation]
- Alternatives considered: [options and tradeoffs]
- Strategic impact: [customer and company objectives]
- Technical impact: [architecture, operations, dependencies]
- Financial impact: [known costs or assumptions]
- Security/privacy impact: [data, threats, mitigations, review]
- Related Executive Review Request: [Issue/handoff URL or None]
- Reviewed artifact/version: [paths, version, commit]
- Required reviewers: [role — exact approval status]
- Individual review outcomes: [one entry per reviewer: identity, decision/status, date, artifact/version, rationale, Issue/PR evidence]
- CEO approval status: NOT REQUESTED | PENDING | UNDER REVIEW | APPROVED | CHANGES REQUESTED | REJECTED | SUPERSEDED — [identity, decision, date, artifact/version, rationale, Issue/PR evidence]
- Related GitHub Issue or PR: [canonical URL]
- Rationale / evidence: [sources, uncertainties, revisit trigger]
- Decision history / supersedes: [dated history and links; preserve prior entries]
```

## Decision log

### DEC-001 — Approve PROD-001 Mission Loop MVP Specification for Local-First Planning

- Status: APPROVED
- Date: 2026-12-27
- Executive sponsor: Chief Product Officer (Gemini)
- Recommendation: Adopt [the Mission Loop MVP specification](../product/requirements/mission-loop-mvp.md) as the baseline for mock-data vertical-slice planning (`ENG-002` / `ENG-003`). Pricing, entitlements, and persistence remain proposals pending validation and review.
- Alternatives considered: Defer the full specification until after `ENG-001` scaffolding, with increased rework risk around state transitions and privacy boundaries.
- Strategic impact: Establishes the parent-first mission loop as the primary product wedge while keeping growth and pricing hypotheses open to validation.
- Revision v0.2: CTO review found gaps in v0.1; the earlier approval is superseded by this version. CSO review has not been done; merging proceeds without it.
- Technical impact: Defines the `Assigned -> Pending Approval -> Approved / Redo Requested` flow, idempotent point awards, and mock-data Kid Mode boundaries.
- Financial impact: $0 direct cost for specification and local-first mock-data prototype.
- Security/privacy impact: Fictional profiles only; no trackers, ads, or external embeds in Kid Mode; separates UI PIN gating from server-side authorization. Legal and security reviews remain required before real data or launch.
- Required reviewers: CTO (Claude) feasibility review — Changes requested on v0.1 and addressed in v0.2; CSO (Microsoft Copilot) strategic review — Pending; Security/CRSO review — Pending before real persistence.
- CEO approval: Approved — by merging the pull request that adds v0.2.
- Approval evidence: [PR #8](https://github.com/aschles22/jinglebuddy/pull/8) was merged on 2026-12-27 by GitHub account `aschles22`; its description explicitly states that merging is CEO approval of spec v0.2. The project constitution identifies Aaron as Founder / CEO. Reviewed artifact: PROD-001 specification v0.2.
- Related GitHub Issue or PR: [PROD-001](https://github.com/aschles22/jinglebuddy/issues/2)
- Rationale / evidence: Aligns with [the project constitution](../AGENTS.md) and the [automation roadmap](automation-roadmap.md) pilot sequence. Revisit after CTO feasibility feedback, beta usability testing, or legal/privacy review findings.

### DEC-002 — Landing Splash V1 Prototype Scope

- Status: APPROVED (scope limited to the CTO v2 recommendation; supersedes the earlier three-entry proposal)
- Date: 2026-12-27
- Executive sponsor: Aaron, Founder / CEO; reviewer outcomes and approval evidence are listed below.
- Recommendation: Implement the CEO-approved, responsive two-gift prototype in the [implementation handoff](handoffs/ENG-ISSUE-19-LANDING-IMPLEMENTATION-v1-2026-12-27.md): semantic HTML over separate text-free artwork; For Grown-Ups links to `/parent`, Kid Mode links to `/kid`, and the prototype notice is explicit. The earlier three-entry proposal is superseded.
- Alternatives considered: Keep the minimal homepage; use the flat mockup as the page; add About & FAQ. The approved prototype uses separate artwork; About & FAQ is deferred.
- Strategic impact: May make the parent-first product and navigation clearer. Acquisition or conversion impact has not been demonstrated.
- Technical impact: Existing Next.js App Router, React, TypeScript, and Tailwind CSS are used. `/parent` and `/kid` remain fictional-data prototype routes; `/login` and `/about` are out of scope. The implementation uses separate local art with responsive room-image selection.
- Financial impact: No new package or service is proposed; implementation effort and any business impact are unknown.
- Security/privacy impact: Static presentation only. Do not imply that current prototype routes provide production authentication or authorization. Authentication, child data, or persistence are outside the proposal.
- Required reviewers: CPO / Gemini — CHANGES REQUESTED (user-provided Issue #19 assessment; attribution self-reported); CSO / Microsoft Copilot — CHANGES REQUESTED (user-provided, self-attributed assessments; Issue #10 and #19); CTO / Claude — APPROVED for the v2 scope ([assessment](reviews/CTO-ISSUE-19-LANDING-SPLASH-v2-2026-12-27.md), attribution self-reported).
- CEO approval: APPROVED for the two-gift prototype scope; see CEO approval status below.
- Related GitHub Issue or PR: [#10 — Landing Splash V1: Executive Review and Implementation](https://github.com/aschles22/jinglebuddy/issues/10), closed administratively; [#19 — Landing Splash Graphic Display - Executive Review](https://github.com/aschles22/jinglebuddy/issues/19), open.
- Rationale / evidence: [Desktop mockup](../product/design/mockups/landing-splash-desktop-v1.jpeg), [draft brand guidelines](../product/design/brand-guidelines.md), the [CTO v2 assessment](reviews/CTO-ISSUE-19-LANDING-SPLASH-v2-2026-12-27.md), and the [approved implementation handoff](handoffs/ENG-ISSUE-19-LANDING-IMPLEMENTATION-v1-2026-12-27.md). CPO and CSO remain CHANGES REQUESTED and did not re-review the final scope. Image-use terms and name clearance remain required before public release.
- Related Executive Review Request: [Landing Splash V1 executive review handoff](handoffs/PROD-LANDING-SPLASH-v1-handoff.md).
- Reviewed artifact/version: [CTO v2 assessment](reviews/CTO-ISSUE-19-LANDING-SPLASH-v2-2026-12-27.md) at commit `d7426da`, candidate artwork at `7f9691f`, and the exact [implementation handoff](handoffs/ENG-ISSUE-19-LANDING-IMPLEMENTATION-v1-2026-12-27.md). The earlier three-entry specification at `e4b13d7` is superseded for implementation.
- Individual review outcomes: CPO/Gemini — the earlier Issue #10 comment remains PENDING attribution confirmation. A separate user-provided Issue #19 assessment dated 2026-12-27 self-identifies as Gemini and recommends CHANGES REQUESTED; provider attribution is not independently authenticated ([assessment](reviews/CPO-ISSUE-19-LANDING-SPLASH-GRAPHIC-v1-2026-12-27.md)). CSO/Microsoft 365 Copilot — CHANGES REQUESTED per user-provided Issue #10 and Issue #19 assessments dated 2026-12-27, self-identifying as the reviewer; external identity not independently authenticated, and the Issue #19 assessment did not directly inspect the issue, CPO assessment, or mockup ([Issue #19 assessment](reviews/CSO-ISSUE-19-LANDING-SPLASH-v1-2026-12-27.md)). CTO / Claude — APPROVED for the v2 scope, 2026-12-27 ([assessment](reviews/CTO-ISSUE-19-LANDING-SPLASH-v2-2026-12-27.md)), superseding its v1 CHANGES REQUESTED; attribution is self-reported.
- CEO approval status: APPROVED — Aaron, Founder / CEO; 2026-12-27. Reviewed artifact: [CTO v2 recommendation](reviews/CTO-ISSUE-19-LANDING-SPLASH-v2-2026-12-27.md) at commit `d7426da`. Evidence: founder message "approve, generate files to submit to vscode for implementation", sent 21:17 ET in answer to the CTO's request to approve or reject that scope ([session](https://claude.ai/code/session_01AwTvqv8LQd3AnNLRJncFKd)); recorded by CTO (Claude). Rationale: accepts the CTO v2 recommendation; no separate rationale given. CPO and CSO remain CHANGES REQUESTED and did not re-review. Covers building the prototype page only; not deployment, publication or the technology-stack proposal. Related: [Issue #19](https://github.com/aschles22/jinglebuddy/issues/19).
- Decision history: 2026-12-27 — DEC-002 proposed; executive-review statuses recorded as pending; no approval or outcome implied. Preserve this entry when later assessments arrive.
- Decision history: 2026-12-27 — User-provided CPO and CSO Issue #19 assessments received; both recommend CHANGES REQUESTED, with provider-attribution and scope caveats recorded. Candidate text-free artwork was supplied and is tracked in the [asset intake](../product/design/landing-splash-v1/ASSET-INTAKE.md). This historical entry predates the scope approval below.
- Decision history: 2026-12-27 — CTO v2 approved the two-gift prototype scope; Aaron explicitly approved that scope. CPO and CSO remain CHANGES REQUESTED and did not re-review. Implementation is limited to the linked handoff; no deployment or public release is approved, and image-use terms remain unverified.
- Related follow-up request: [Issue #19 executive handoff](handoffs/PROD-ISSUE-19-LANDING-SPLASH-GRAPHIC-v1-2026-12-27.md).
- Related governance PR: [#11 — Establish Missing Executive Approval Protocol](https://github.com/aschles22/jinglebuddy/pull/11). This PR establishes review process only; it is not feature approval.
- CSO review packet: [CSO-LANDING-SPLASH-v1-review-packet.md](handoffs/CSO-LANDING-SPLASH-v1-review-packet.md).
- CSO assessment: [CSO-LANDING-SPLASH-v1-assessment.md](handoffs/CSO-LANDING-SPLASH-v1-assessment.md), received as a user-provided attachment; attribution caveat recorded.
- CSO assessment PR: [#13 — Prepare CSO review packet for Landing Splash V1](https://github.com/aschles22/jinglebuddy/pull/13), merged on 2026-12-28; GitHub records no submitted PR reviews. Its merge is not feature approval.

### DEC-003 — Adopt Portable Markdown Recommendation Export Policy

- Status: APPROVED
- Date: 2026-12-27
- Executive sponsor: Aaron, Founder / CEO.
- Recommendation: Adopt GOV-EXPORT-001 v1.0 to require standalone Markdown exports for substantive AI recommendations, assessments, handoffs, and approval requests. The policy is effective on `main` following the merges recorded below.
- Alternatives considered: Keep the policy only as a user-provided attachment; adopt the policy without provider/automation integration; defer all rollout. The founder approved repository rollout and PR preparation.
- Strategic impact: Improves portability and traceability of cross-AI recommendations while keeping GitHub as the system of record. No customer growth or conversion effect is claimed.
- Technical impact: Documentation and template changes only; no application code, package, API, or automation. See [the rollout handoff](handoffs/GOV-ISSUE-14-PORTABLE-EXPORT-POLICY-v1-2026-12-27.md).
- Financial impact: No service or vendor cost; documentation review and maintenance effort only. No spending was authorized.
- Security/privacy impact: No child data, credentials, production information, external processing, or provider connection is introduced.
- Related Executive Review Request: [Issue #14 — Portable Markdown Recommendation Export Policy Rollout](https://github.com/aschles22/jinglebuddy/issues/14).
- Reviewed artifact/version: User-provided `AI-RECOMMENDATION-EXPORT-POLICY.md`, GOV-EXPORT-001 v1.0; source attachment SHA UNVERIFIED. Repository implementation follows in the linked rollout PR.
- Required reviewers: Founder / CEO — APPROVED for policy rollout and PR preparation; no additional executive/provider assessment was requested by this approval.
- Individual review outcomes: Aaron, Founder / CEO — APPROVED on 2026-12-27 by explicit user selection of “I approve the policy; prepare the governance changes in a reviewable PR.” The selection authorizes rollout and PR preparation only; it does not authorize automatic merge. Supporting rationale is the policy's stated objective to reduce copy/paste friction and preserve traceable, versioned recommendations. Evidence: [Issue #14](https://github.com/aschles22/jinglebuddy/issues/14).
- CEO approval status: APPROVED — Aaron, Founder / CEO; 2026-12-27; reviewed GOV-EXPORT-001 v1.0 (attachment SHA UNVERIFIED); rationale and limits recorded above; related Issue #14. Merge remains subject to review.
- Related GitHub Issue or PR: [Issue #14](https://github.com/aschles22/jinglebuddy/issues/14); [rollout PR #15](https://github.com/aschles22/jinglebuddy/pull/15), merged to its base branch at 2026-12-28T00:44:15Z; [PR #13](https://github.com/aschles22/jinglebuddy/pull/13) merged the branch into `main` at 2026-12-28T00:45:14Z.
- Rationale / evidence: The approved source policy calls for portable recommendation artifacts with explicit provenance. The existing [CSO assessment](handoffs/CSO-LANDING-SPLASH-v1-assessment.md) demonstrates the need to distinguish user-supplied content and self-reported provider attribution.
- Decision history / supersedes: 2026-12-27 — GOV-EXPORT-001 v1.0 approved for repository rollout by explicit founder response. 2026-12-28 — PRs #15 and #13 merged by GitHub account `aschles22`; GitHub reports zero submitted reviews on both. Policy effective on `main`; no additional executive review is claimed. No prior decision is superseded.

### DEC-004 — Authorize Bounded Issue #28 Discovery, Not Implementation

- Status: APPROVED for bounded discovery only.
- Date: 2026-12-27
- Executive sponsor: Aaron, Founder / CEO.
- Recommendation: Proceed with the three separate, non-production requirements investigations recommended in the supplied CSO assessment: public information architecture; future adult login information architecture; and the referral landing-page hypothesis. See [the discovery workstream specification](../product/requirements/issue-28-discovery-workstreams-v1-2026-12-27.md).
- Alternatives considered: Defer all discovery; combine the ideas into one product feature; implement pages, authentication, or a referral flow immediately. The approved scope is only the bounded discovery phase.
- Strategic impact: May clarify public trust information and test whether a separate referral concept has value. No conversion, acquisition, retention, or profitability benefit is evidenced.
- Technical impact: Documentation and issue-tracking only. No application code, routes, authentication, persistence, analytics, referral links, or deployments are approved.
- Financial impact: No spending, vendor, incentive, or operational commitment is approved.
- Security/privacy impact: Risk & Security review remains PENDING and is not waived. This decision excludes child data, participant recruitment or data collection, authentication, authorization, consent flows, retention/deletion changes, private sharing, tracking, contact imports, incentives, legal publication, and production deployment. Separate Risk & Security, legal, CTO, and CEO gates apply before any such scope.
- Related Executive Review Request: [Issue #28](https://github.com/aschles22/jinglebuddy/issues/28).
- Reviewed artifact/version: Founder-supplied `CSO Issue #28_ Future Entry, Information & Referral Strategy.md`, preserved as [CSO-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md](reviews/CSO-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md); original attachment SHA UNVERIFIED. Repository transcription and discovery specification are at commit `d16f13c0aaabcb418456a1c565b375ab66f0058c`. The assessment self-identifies Microsoft 365 Copilot; attribution is not independently authenticated. The supplied report recommends CHANGES REQUESTED to the feature scope and approval only for exploration.
- Required reviewers: CPO — CHANGES REQUESTED (user-supplied, self-attributed assessment; provider not verified); CTO — CHANGES REQUESTED (user-supplied, self-attributed assessment; provider not verified); CSO — CHANGES REQUESTED to the proposed feature scope, recommending bounded exploration only (user-supplied, self-attributed assessment; provider not verified); Risk & Security — PENDING; qualified legal counsel — NOT REQUESTED for this discovery-only decision.
- Individual review outcomes: CSO's supplied assessment recommends three independent, non-production discovery tracks and no implementation. Its provider attribution is not independently authenticated. Risk & Security review remains pending. See the source assessment and [Issue #28](https://github.com/aschles22/jinglebuddy/issues/28).
- CEO approval status: APPROVED for bounded discovery only — Aaron, Founder / CEO; 2026-12-27. Evidence: explicit founder message, “ceo approval is granted. cso response is attached. move forward and execute [CSO Issue #28_ Future Entry, Information & Referral Strategy.md]”. Reviewed source attachment SHA is UNVERIFIED; its repository transcription is recorded at `d16f13c0aaabcb418456a1c565b375ab66f0058c`. Scope is limited to the CSO's recommendation to investigate three requirements tracks, with no code, research-data collection, publication, or feature implementation. This does not waive Risk & Security or other mandatory gates. Related Issue #28.
- Related GitHub Issue or PR: [Issue #28](https://github.com/aschles22/jinglebuddy/issues/28); discovery workstreams [#31](https://github.com/aschles22/jinglebuddy/issues/31), [#32](https://github.com/aschles22/jinglebuddy/issues/32), and [#33](https://github.com/aschles22/jinglebuddy/issues/33).
- Rationale / evidence: The CSO assessment recommends exploration only and explicitly excludes code, login, tracking, live referrals, incentives, and publication. The founder authorized that bounded phase. Any expansion requires a new decision and the applicable reviews.
- Decision history / supersedes: 2026-12-27 — Approved three bounded discovery tracks only. No prior decision is superseded; prior statements that no discovery scope was authorized are superseded only by this specific authorization. No implementation is approved.

### DEC-005 — Keep GitHub Repository Public

- Status: APPROVED
- Date: 2026-12-28
- Executive sponsor: Aaron, Founder / CEO.
- Recommendation: Keep `aschles22/jinglebuddy` public, as explicitly confirmed by the founder after GitHub reported its visibility as PUBLIC.
- Alternatives considered: Restore private visibility; pause the decision pending clarification. The founder selected keeping it public.
- Strategic impact: Repository contents are publicly accessible. No adoption, marketing, or launch benefit is claimed.
- Technical impact: The repository remains public. This does not authorize a GitHub MCP connection, external agent access, additional publication, or deployment.
- Financial impact: No direct cost identified; no vendor or service spend approved.
- Security/privacy impact: This decision is not a security review or content audit. Do not treat public visibility as permission to disclose credentials, child data, or sensitive unpublished material through an MCP integration. Separate Risk & Security review and explicit CEO approval remain required for external AI integration.
- Related Executive Review Request: [Issue #41 — Review GitHub MCP access for AI agents](https://github.com/aschles22/jinglebuddy/issues/41).
- Reviewed artifact/version: GitHub repository visibility reported as `PUBLIC`; repository `main` at `60aae52dcc6b438b0a36f43bfb64a99857f3b1f1` on 2026-12-28. The founder's choice was recorded in the current conversation.
- Required reviewers: No additional executive review was requested for retaining the current visibility; Risk & Security and CTO remain PENDING for the separate MCP integration request.
- Individual review outcomes: Aaron, Founder / CEO — APPROVED to keep the repository public on 2026-12-28 by selecting “Intentional—keep it public.” No separate rationale was provided. This approval is limited to repository visibility.
- CEO approval status: APPROVED — Aaron, Founder / CEO; 2026-12-28; reviewed current GitHub visibility (`PUBLIC`) at the repository state above; rationale: explicit choice to keep it public, with no additional rationale supplied; related Issue #41.
- Related GitHub Issue or PR: [Issue #41](https://github.com/aschles22/jinglebuddy/issues/41); visibility confirmation recorded after the repository was verified PUBLIC.
- Rationale / evidence: GitHub API and `gh repo view` reported `visibility: PUBLIC`; the founder explicitly chose to keep it public. This does not imply legal clearance, security approval, public product launch, or MCP authorization.
- Decision history / supersedes: 2026-12-28 — Founder confirmed PUBLIC visibility. The earlier description of the repository as private is superseded for current state; its historical state on 2026-12-27 remains unchanged.

### DEC-007 — Branch protection on main and SEC-001 kickoff

- Status: PROPOSED (operational settings applied; executive decisions still required for gated items)
- Date: 2026-12-28
- Executive sponsor: CTO role (GitHub Copilot), acting within routine operational scope.
- Recommendation: Record that branch protection was enabled on `main` (required CI status check `checks`, strict, admin enforcement, no force-push, no deletion) as OPS-001, and that SEC-001 kickoff documents were drafted under `docs/compliance/` (Issue #44). No production data policy, retention, or vendor decision is approved by this entry.
- Alternatives considered: Defer branch protection until after landing merge; rejected because CI checks already run and protection is reversible.
- Strategic impact: None claimed.
- Technical impact: `main` now requires green CI before merge. Protection settings can be relaxed by an admin if needed.
- Financial impact: None.
- Security/privacy impact: Reduces risk of unreviewed merges to `main`. Does not authorize real persistence, child data, or production secrets; those remain ⛔ BLOCKED pending security review plus CEO approval.
- Required reviewers: CTO (drafted); Risk & Security (PENDING for SEC-001 threat model completion); CEO (approval required before any gated work begins).
- CEO approval status: NOT REQUESTED — no CEO decision is requested by this entry; gated SEC-001 items will require explicit approval before implementation.
- Related GitHub Issue or PR: [Issue #44 — SEC-001](https://github.com/aschles22/jinglebuddy/issues/44).
- Rationale / evidence: `gh api` confirmed protection enabled 2026-12-28; kickoff documents: `docs/compliance/data-inventory.md`, `docs/compliance/authorization-threat-model.md`, `docs/compliance/privacy-review-checklist.md` (all PROPOSED).
- Decision history / supersedes: 2026-12-28 — initial entry.

### DEC-006 — Review Levels and Engineering Agent Team

- Status: APPROVED
- Date: 2026-12-28
- Executive sponsor: Aaron, Founder / CEO.
- Recommendation: Three review levels, engineering functions under the CTO, and export depth that follows the level ([AGENTS.md section 16](../AGENTS.md)).
- Alternatives considered: MCP access alone; running Claude in GitHub Actions (paid); no change.
- Strategic impact: Less founder relaying and CTO routine work expected; not measured.
- Technical impact: Two VS Code agents, one labeling workflow, a `needs-cto` label.
- Financial impact: No new spend. Paid agent plans are not approved.
- Security/privacy impact: The workflow can write to pull requests only and skips forks. No MCP connection, secrets or provider access approved. Independent Security review of this change: PENDING.
- CEO approval status: APPROVED — Aaron, Founder / CEO; 2026-12-28. Evidence: founder message "fully agree, lets execute", sent 14:08 ET in answer to the CTO's request to approve the three review levels and prepare the rule changes, agents and labels as one pull request ([session](https://claude.ai/code/session_01AwTvqv8LQd3AnNLRJncFKd)). Rationale: relieve manual handoffs and limited usage.
- Related GitHub Issue or PR: [Issue #41](https://github.com/aschles22/jinglebuddy/issues/41) (MCP remains separate and unapproved).
