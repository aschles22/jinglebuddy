# Project priority and dependency standard

This is the repository-wide standard for ranking work and expressing real delivery dependencies. Apply it to every new issue and whenever an existing issue is materially re-scoped or re-prioritized.

## 1. Priority scale

Priority answers: **How important is this work to the project, relative to other open work, and how soon should it be addressed?** Assign exactly one priority to every actionable issue.

| Priority | Meaning | Scheduling expectation | Typical examples |
|---|---|---|---|
| **P0 — Emergency** | Active, credible threat to users/data, confirmed security incident, severe outage, or an immediate legal/safety obligation. | Interrupt planned work; contain immediately. | Exposed production credentials, active unauthorized access, destructive data-loss incident. |
| **P1 — Critical** | A hard blocker to the next committed milestone, a severe security/privacy gap in a path about to be exposed, or a prerequisite whose delay puts a committed delivery at material risk. | Next available work after any P0; do not start dependent exposure/release work first. | Required auth/authorization control before enabling real accounts or household data. |
| **P2 — High** | Important capability, risk reduction, or prerequisite for a planned milestone, but not an immediate emergency or current hard blocker. | Schedule in the near-term sequence; resolve before the milestone that depends on it. | Operational recovery work before production; essential onboarding capability before onboarding. |
| **P3 — Normal** | Valuable planned work that supports product quality, maintainability, or a future milestone without currently blocking it. | Fit into normal planning after higher-priority prerequisites. | Refactoring, usability improvements, routine documentation. |
| **P4 — Backlog** | Optional, speculative, exploratory, or low-impact work with no near-term commitment. | No delivery commitment; revisit during planning. | Nice-to-have enhancements, distant ideas, optional polish. |

### Assignment rules

- Rank the **issue's current impact and timing**, not how difficult, interesting, or visible the work is.
- P0 is rare and reserved for active emergencies. A security-related label or topic alone does not make work P0.
- P1 requires a concrete near-term consequence: identify the milestone, exposure, or work that is blocked.
- A dependency does not automatically inherit its dependent issue's priority. Rank it by the consequence of its own delay and the latest safe completion point.
- Research can be P1/P2 when a decision genuinely blocks implementation; otherwise research is usually P3/P4.
- Priority is not status, effort, severity, or an estimate. Keep those concepts separate.
- Reassess when scope, risk, milestone, or dependency state changes. Record why the priority changed.
- When two issues share a priority, order them by: (1) hard dependency critical path, (2) risk of harm or irreversible rework, (3) nearest committed milestone, then (4) age.
- Do not treat the numeric order as an automatic execution queue. Capacity, sequencing, and explicit approval gates still matter.

## 2. Dependency standard

Every actionable issue must include a **Dependencies** section, even when it has none.

Use exact GitHub issue/PR links and describe the relationship. Do not list a broad collection of "related" tickets as if all were blockers.

Use these relationship types:

- **Blocked by (hard prerequisite):** This issue cannot safely or correctly be completed until the named issue's specific deliverable/exit condition is met. State the exact deliverable required.
- **Blocks:** Name the downstream issue(s) that cannot proceed until this issue's stated exit condition is met. Keep this reciprocal with the downstream issue's "Blocked by" entry.
- **Required coordination (not blocking):** Work can proceed independently, but interfaces, timing, or decisions must be coordinated.
- **Related (not blocking):** Contextually relevant only; it does not constrain start or completion.

For each hard dependency, record:
1. Issue link and relationship type.
2. The specific prerequisite deliverable or acceptance condition.
3. Whether it blocks starting work, completing work, merging, or release/exposure.
4. Any sequencing nuance or parallelizable work.

Do not use vague phrases such as "depends on auth" or "coordinate with security." Link the actual issue and state exactly what is needed. Do not invent dependencies to create a neat sequence.

### Dependency quality rules

- A dependency must be causal and testable. If the work can proceed safely in parallel, mark it "Required coordination" rather than "Blocked by."
- Separate implementation dependencies from approval gates, environment prerequisites, and release gates. An approval gate can block deployment/exposure without blocking local implementation.
- Link upstream and downstream issues in both directions when the relationship is truly blocking.
- Identify the smallest deliverable that unblocks the next step; avoid making an entire broad issue a blocker when only one defined output is needed.
- When a dependency is completed, update the dependent issue's status/relationship. Do not leave stale blockers.
- Cycles are invalid. If two issues appear to block each other, split out the shared interface/design deliverable or clarify the order.
- PR descriptions should mention the issue(s) they close and any dependency evidence relevant to the change.

## 3. Required issue structure

Every new actionable issue must contain:

```markdown
## Priority
**P? — [scale name]**

**Rationale:** [Concrete impact, milestone, risk, or timing that justifies this rank.]

## Objective
[Outcome, not just activity.]

## Scope
[Bounded work.]

## Dependencies
- **Blocked by:** [issue link + exact required deliverable], or None.
- **Blocks:** [issue links + exact exit condition], or None.
- **Required coordination:** [issue links + interface/decision to coordinate], or None.
- **Related (not blocking):** [links], or None.

## Acceptance criteria
- [ ] [Verifiable exit condition.]
```

Use the repository's GitHub issue form to capture Priority and Dependencies for new tickets. Include the fuller sections in the issue body. For existing tickets, add/update these sections when they are next materially touched; do not mass-edit every historical issue just to conform.

## 4. Repository planning view

When reporting the outstanding work queue, show at least:
- Priority (P0–P4) and one-sentence rationale.
- Current status.
- Hard blockers and exact unblocking deliverables.
- Coordination-only and related issues separately.
- Next recommended action and any founder approval gate.

Never describe an issue as "the highest priority" without explaining its rank and dependency position. Priority is an aid to founder decision-making, not an automatic authorization to deploy, spend money, expose data, or bypass an approval gate.

## 5. Maintenance

The priority scale and dependency rules are normative repository workflow. Update this document and the issue form together if the scale changes. New issues and materially revised tickets must follow the current version.
