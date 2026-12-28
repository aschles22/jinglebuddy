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

## Executive Approval Request and Escalation

When a required approval is missing, create or update a structured review request on the related GitHub Issue and maintain its repository handoff record. Reuse existing issues and preserve comments and history. If repository permissions are unavailable, produce the complete request below in the repository and state which GitHub action is blocked.

Follow this sequence:

**Missing approval identified → Review request created or updated → Responsible executive identified → Review assigned or queued → Executive provides assessment → Decision recorded → Next executive notified → Work proceeds only when authorized.**

“Assigned” or “queued” means only that a request was recorded; it does not imply that an executive or external AI provider received, reviewed, or approved it. Do not assume external providers are connected. If the responsible reviewer is not available, leave the status **PENDING**, record the limitation, and do not invent an assessment.

Use these exact approval statuses: **NOT REQUESTED**, **PENDING**, **UNDER REVIEW**, **APPROVED**, **CHANGES REQUESTED**, **REJECTED**, **SUPERSEDED**. A completed approval must record the executive identity, decision, date, reviewed artifact/version, supporting rationale, and related Issue or Pull Request. CEO approval remains required wherever project governance requires it. Approval-gated implementation remains blocked until the required approvals are explicitly recorded; unrelated low-risk work may continue.

For substantive recommendations and assessments, also follow the [Portable Markdown Recommendation Export Policy](AI-RECOMMENDATION-EXPORT-POLICY.md). Link the standalone artifact from the existing Issue/PR; do not treat a chat response as the durable record.

### Written assessment task completion

Create one unchecked Issue task for each required reviewer. Keep it unchecked and **PENDING** until the reviewer’s written assessment is actually received on the Issue or in a linked repository artifact. Mark **UNDER REVIEW** only after the reviewer has acknowledged or begun the review. The responsible executive’s written recommendation determines the review outcome; an AI agent must not check off a task on the executive’s behalf. Assessment completion does not grant CEO approval.

Every written assessment must provide:

- Reviewer identity and executive role; do not claim a provider identity that was not verified.
- Provider attribution and GitHub posting account as separate fields; use `UNVERIFIED` or `NOT POSTED` when appropriate.
- Assessment date and reviewed artifact/version.
- Exact artifact commit SHA where available; otherwise state `UNVERIFIED`.
- Export artifact filename and repository location or a clearly labeled paste-ready fallback.
- Explicit recommendation: approve, request changes, or reject the proposal.
- Supporting rationale and evidence.
- Findings, risks, and dependencies within that reviewer’s remit.
- Requested changes and acceptance criteria, or an explicit statement that none were identified.
- Related Issue or Pull Request link.

### Reusable Executive Review Request

Use for Microsoft Copilot / CSO, ChatGPT / CMO, Claude / CTO, Gemini / CPO, the Finance agent / CFO, and the Risk & Security agent. Selecting a role does not assert provider availability or participation. Keep one outcome record per reviewer.

```markdown
# Executive Review Request: [issue ID and proposed decision]

- Related GitHub Issue: [canonical URL and identifier]
- Related Pull Request(s): [URL(s) or None]
- Proposed decision: [specific decision for consideration; not yet approved]
- Request owner: [role / name]
- Export artifact filename and location: [repository path/download link or paste-ready fallback]
- Reviewed artifact(s), version, and exact commit SHA: [paths, version, links, SHA or UNVERIFIED]
- Current overall status: [PROPOSED | UNDER REVIEW | BLOCKED]

## Executive review queue

### [Executive role / provider]
- Review responsibility: [specific assessment requested]
- Reviewer identity and role: [person/role or NOT VERIFIED]
- Provider attribution: [verified identity or UNVERIFIED]
- GitHub posting account: [account or NOT POSTED]
- Approval status: [NOT REQUESTED | PENDING | UNDER REVIEW | APPROVED | CHANGES REQUESTED | REJECTED | SUPERSEDED]
- Assignment/connection evidence: [issue assignment, request link, or Not verified; queued only]
- Written assessment: [Not received | link to dated assessment]
- Reviewed artifact/version and exact commit SHA: [links/version/SHA or UNVERIFIED]
- Recommendation and rationale: [approve | request changes | reject; evidence]
- Findings, risks, dependencies, and requested changes: [details or explicit none]
- Decision evidence: [Executive identity, decision, date, artifact/version, rationale, Issue/PR link; or None]

## Context and business justification
- [Customer/business outcome and supporting evidence; label assumptions]

## Technical considerations
- [Architecture, implementation, maintenance, and compatibility]

## Financial considerations
- [Known cost, estimate/source, assumptions, or None identified]

## Privacy and security considerations
- [Data, access, trust boundary, risks, mitigations, and required reviews]

## Acceptance criteria
- [Observable, testable completion conditions]

## Dependencies and unresolved decisions
- [Prerequisites, route/scope choices, or None]

## CEO approval
- Status: [NOT REQUESTED | PENDING | UNDER REVIEW | APPROVED | CHANGES REQUESTED | REJECTED | SUPERSEDED]
- Decision and evidence: [identity, decision, date, reviewed artifact/version, rationale, Issue/PR link; or None]

## Next accountable owner
- Owner:
- Requested action:
- Completion condition:

## Artifact handoff
- Export filename and location:
- Related Issue / PR:
- Review status:
- Next owner:
```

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
- [Role]: [NOT REQUESTED | PENDING | UNDER REVIEW | APPROVED | CHANGES REQUESTED | REJECTED | SUPERSEDED] — [assessment/evidence link or Not received]
- Written assessment task: [ ] Received and linked; do not mark complete until the reviewer’s response is recorded

## CEO approval status
- [NOT REQUESTED | PENDING | UNDER REVIEW | APPROVED | CHANGES REQUESTED | REJECTED | SUPERSEDED]
- Evidence / decision link: [executive identity, decision, date, reviewed artifact/version, rationale, Issue/PR, or None]

## Next executive assignment
- Owner:
- Requested action:
- Completion condition:
```
