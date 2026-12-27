# JingleBuddy Executive Handoff Standard

Use this record for cross-functional work and material executive recommendations. Keep it linked to the source GitHub issue or pull request. Treat recommendations as proposals until the CEO records an explicit decision. Do not include credentials or real child data.

## Active pilot

The current product-requirements pilot is [PROD-001](https://github.com/aschles22/jinglebuddy/issues/2). Its [handoff record](handoffs/PROD-001-handoff.md) and [mission-loop specification](../product/requirements/mission-loop-mvp.md) are maintained in the repository.

## Handoff requirements

1. **Issue reference:** canonical GitHub issue or PR URL and identifier.
2. **Executive owner:** accountable role and assigned executive.
3. **Current status:** Proposed, In progress, Review, Approved, or Blocked; explain blockers.
4. **Business objective:** customer outcome and strategic objective.
5. **Relevant project decisions:** cite approved decisions; label proposals and assumptions.
6. **Work completed:** specific, verifiable outcomes.
7. **Files changed:** repository-relative paths or “None.”
8. **Testing evidence:** commands, results, and unperformed checks; do not claim unrun tests.
9. **Security considerations:** data, access, privacy, threat, and mitigation notes; use fictional data only.
10. **Financial implications:** known costs, estimates and assumptions, or “None identified.”
11. **Required reviews:** reviewer roles, findings, and outstanding review.
12. **CEO approval status:** Not requested, Requested, Approved, or Rejected; cite explicit authorization when present.
13. **Next executive assignment:** named role, requested action, and completion condition.

## Reusable handoff template

```markdown
# Handoff: [issue ID and short title]

- Issue reference: [URL]
- Executive owner: [role / assigned executive]
- Current status: [Proposed | In progress | Review | Approved | Blocked]
- Business objective: [customer outcome and strategic objective]
- Relevant project decisions: [decision IDs/links; distinguish approved decisions from proposals]

## Work completed
- [Verifiable result, or None]

## Files changed
- [Repository-relative path, or None]

## Testing evidence
- Command / check:
- Result:
- Not run / limitations:

## Security considerations
- Data and trust boundary:
- Risks and mitigations:
- Outstanding review:

## Financial implications
- Known cost / estimate and source:
- Assumptions or None identified:

## Required reviews
- [Role]: [Pending | Complete] — [findings/link]

## CEO approval status
- [Not requested | Requested | Approved | Rejected]
- Evidence / decision link: [explicit approval reference or None]

## Next executive assignment
- Owner:
- Requested action:
- Completion condition:
```
