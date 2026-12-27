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

No strategic decisions have been entered in this register. Existing project direction and status labels remain defined in `AGENTS.md`; this file does not retroactively approve proposals.
