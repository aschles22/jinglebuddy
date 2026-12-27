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
- Recommendation: Adopt `product/requirements/mission-loop-mvp.md` as the baseline specification for the mock-data vertical slice (`ENG-002` / `ENG-003`), keeping pricing, entitlements, and persistence choices explicitly labeled as proposals pending validation and review.
- Alternatives considered: Deferring full specification until after `ENG-001` scaffolding (higher rework risk on state transitions and privacy boundaries).
- Strategic impact: Locks in the parent-first mission loop as the primary product wedge while keeping growth/pricing hypotheses open to validation.
- Technical impact: Defines the `Assigned -> Pending Approval -> Approved / Redo Requested` state machine, idempotent point awards, and mock-data Kid Mode boundaries.
- Financial impact: $0 direct cost for local-first mock-data prototype.
- Security/privacy impact: Enforces fictional profiles only, zero trackers/ads/external embeds in Kid Mode, and explicit separation between UI PIN gating and server-side authorization. Legal/security reviews remain mandatory before real data or launch.
- Required reviewers: CTO (Claude) feasibility review (Pending); CSO (Microsoft Copilot) strategic review (Pending); Security/CRSO review (Pending before real persistence).
- CEO approval: Approved — explicit founder approval recorded 2026-12-27.
- Related GitHub Issue or PR: https://github.com/aschles22/jinglebuddy/issues/2
- Rationale / evidence: Aligns directly with `AGENTS.md` v0.1 and `automation-roadmap.md` staged pilot sequence. Revisit trigger: CTO feasibility feedback, beta usability testing, or legal/privacy review findings.