# JingleBuddy Decision Register

This register records material decisions and their review history. Recommendations remain proposals until Aaron, Founder / CEO / Board Chair, explicitly approves them. Silence, issue creation, agent output, or reviewer comments do not constitute approval. Never record an unapproved decision as approved.

## Status definitions

- **PROPOSED** — A recommendation has been recorded; no review or approval is implied.
- **UNDER REVIEW** — Required reviewers are considering the proposal; no approval is implied.
- **APPROVED** — The CEO explicitly authorized the decision and the evidence is linked.
- **REJECTED** — The CEO explicitly declined the proposal; preserve the rationale and date.
- **SUPERSEDED** — A later CEO-approved decision replaces this one; link both records.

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
- Required reviewers: [roles and status]
- CEO approval: Not requested | Requested | Approved | Rejected — [evidence/link]
- Related GitHub Issue or PR: [canonical URL]
- Rationale / evidence: [sources, uncertainties, revisit trigger]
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
- Related GitHub Issue or PR: [PROD-001](https://github.com/aschles22/jinglebuddy/issues/2)
- Rationale / evidence: Aligns with [the project constitution](../AGENTS.md) and the [automation roadmap](automation-roadmap.md) pilot sequence. Revisit after CTO feasibility feedback, beta usability testing, or legal/privacy review findings.
