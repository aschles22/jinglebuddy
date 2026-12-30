# Project priority and dependency standard

This is the repository-wide standard for ranking work and expressing real delivery dependencies. Apply it to every new issue and whenever an existing issue is materially re-scoped or re-prioritized.

## 1. Priority: use the issue's native Priority field

**The GitHub issue sidebar's native Priority field is the single source of truth.** Set exactly one of its existing values: **High**, **Medium**, or **Low**. Do not create or use priority labels, P0–P4 labels, project-board duplicates, or a second priority scale.

| Native issue field | Meaning | Scheduling expectation | Typical examples |
|---|---|---|---|
| **High** | Active emergency, critical security/privacy prerequisite, or a hard blocker to the next committed milestone. | Interrupt planned work for an emergency; otherwise work next, and do not proceed with dependent exposure/release work first. | Active incident; authorization control required before enabling protected household operations or real data. |
| **Medium** | Important capability, risk reduction, or prerequisite for a planned milestone, but not an immediate emergency or current hard blocker. | Schedule in the near-term sequence; complete before the milestone that depends on it. | Operational recovery before production; onboarding capability before external parent onboarding; progression redesign before beta. |
| **Low** | Optional, speculative, exploratory, or low-impact work with no near-term commitment. | Backlog; no delivery commitment until reprioritized. | Nice-to-have enhancements, research without a current decision deadline, optional polish. |

### Assignment rules

- Rank the issue's current impact and timing, not difficulty, effort, interest, or visibility.
- High is intentionally broad because it is the highest available native field value. If the issue is an active emergency, begin its rationale with **EMERGENCY —** so the immediate interrupt requirement is unmistakable.
- A security-related label or topic alone does not make work High. State the concrete exposure, milestone, or work that is blocked.
- A dependency does not automatically inherit its dependent issue's priority. Rank it by the consequence of its own delay and its latest safe completion point.
- Research can be High or Medium when a decision genuinely blocks implementation; otherwise research is usually Low.
- Priority is not status, effort, severity, or an estimate. Keep those concepts separate.
- Reassess when scope, risk, milestone, or dependency state changes. Update the native issue field and the rationale together.
- When issues share a priority, order them by: (1) hard dependency critical path, (2) risk of harm or irreversible rework, (3) nearest committed milestone, then (4) age.
- Do not treat the native field as an automatic execution queue. Capacity, sequencing, and explicit approval gates still matter.

### Issue creation and synchronization

GitHub issue forms cannot pre-fill native issue-field values. The Project work item form therefore asks for High / Medium / Low and a rationale. The workflow at .github/workflows/sync-issue-priority.yml copies that selection into the native Priority field when an issue is opened or edited. The field remains authoritative after creation; founders may change it directly in the issue sidebar at any time.

The workflow uses the repository owner's existing Priority issue field (ID 52168624) and its existing High / Medium / Low options. It does not create, rename, or modify account-level issue fields. If that field is renamed or its options change, update the workflow mapping before changing the issue form.

Existing open issues are initialized once by the migration manifest and workflow run tied to the merge of this priority-standard PR. The migration updates only the native Priority field and appends a concise rationale where one is missing. It does not change issue status, labels, dependencies, or approval gates.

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

~~~markdown
## Priority rationale
[Concrete impact, milestone, risk, or timing that justifies the native High / Medium / Low value.]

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
~~~

Use the repository's GitHub issue form to capture the native Priority selection and rationale for new tickets. The workflow mirrors the selection into the issue's native field because issue forms cannot set that field directly. For existing tickets, add/update the rationale and native field when they are next materially touched; the one-time migration covers the current open queue.

## 4. Repository planning view

When reporting the outstanding work queue, show at least:
- Native Priority field (High / Medium / Low) and one-sentence rationale.
- Current status.
- Hard blockers and exact unblocking deliverables.
- Coordination-only and related issues separately.
- Next recommended action and any founder approval gate.

Never describe an issue as "the highest priority" without explaining its rank and dependency position. Priority is an aid to founder decision-making, not an automatic authorization to deploy, spend money, expose data, or bypass an approval gate.

## 5. Maintenance

The native issue Priority field and this document are normative. Update this document, the issue form, synchronization workflow, and migration logic together if the available field options change. New issues and materially revised tickets must follow the current version.
