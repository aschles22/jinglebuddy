# JingleBuddy engineering T-shirt sizing rubric

Use this rubric for all actionable work: product features, defects, research, design, engineering, testing, infrastructure, security, documentation, and operations. Estimate the effort needed to satisfy acceptance criteria—not the ticket title, file count, lines of code, importance, or priority.

T-shirt size measures **effort and complexity**. GitHub Priority (Urgent, High, Medium, Low) measures **impact and timing**. Never substitute one for the other.

## 1. Size scale

Focused effort for one capable engineer; planning bands, not calendar promises.

| Size | Typical focused effort | General heuristic |
| --- | --- | --- |
| **XS** | A few hours; up to 0.5 engineer-day | Tiny, well-understood, localized change; minimal edge cases and regression surface; straightforward verification. |
| **S** | About 0.5–1 engineer-day | Bounded change in one area/layer; known approach; limited integration; focused tests. |
| **M** | About 1–3 engineer-days | Several related components or a moderately complex layer change; normal edge cases, tests, and limited coordination. |
| **L** | About 3–5 engineer-days | Multiple components/modules or layers, meaningful failure paths, compatibility concerns, migration/security review, or substantial verification. |
| **XL** | About 5–10 engineer-days | Broad, cross-system or uncertain undertaking; multiple workflows, significant integration, data/architecture/rollout concerns, extensive verification. |

If work plausibly exceeds XL or cannot be bounded, split it into coherent, independently verifiable issues or research the unknowns first. Do not disguise a program-sized parent as one XL implementation ticket.

## 2. Estimate the engineering verticals

Every actionable issue records an **overall size**, separate **FE**, **BE**, and **FS integration** sizes, and a rationale. Use **N/A** for a vertical with no work; never leave it blank.

### Front-end (FE)

Browser/client and user-facing work:
- pages, components, layout, styling, responsive behavior and visual assets;
- client interaction, state, forms, navigation, loading/error/empty states;
- client-side validation and use of an unchanged, stable API;
- accessibility, keyboard operation, screen-reader semantics, reduced motion;
- browser/device compatibility and client performance;
- unit/component tests and browser verification of client behavior.

Heuristics:
- **XS:** isolated copy/style/spacing or tiny component adjustment, no behavior change.
- **S:** one localized component or page interaction using an established pattern, with focused tests.
- **M:** page-level flow, multiple related components, responsive states, or meaningful accessibility/browser cases.
- **L:** several screens or shared components affecting journeys; complex client state or substantial responsive/accessibility coverage.
- **XL:** broad redesign or multi-journey client experience with extensive state, compatibility and regression testing.

If behavior requires a new API contract, server validation, authorization, persistence, or domain logic, estimate the corresponding BE and FS work too; do not hide it in FE.

### Back-end (BE)

Server-side behavior and durable capabilities:
- API routes, request/response contracts, domain/business rules and validation;
- authentication, authorization, sessions, secrets and server-side security;
- database schema, migrations, queries, RLS, transactions and data lifecycle;
- background work, integrations, email, storage and server configuration;
- reliability, privacy, observability, deployment and operations;
- unit, API, integration, migration, database and security tests.

Heuristics:
- **XS:** isolated server validation/config adjustment with a narrow test.
- **S:** one bounded endpoint/rule/query change using established patterns and focused tests.
- **M:** cohesive API/domain capability or data change with several edge cases and integration tests.
- **L:** multiple endpoints or coordinated schema/auth/data changes, migration/rollback, or substantial security testing.
- **XL:** broad backend capability across domains/services, major data lifecycle or authorization design, complex rollout, or extensive operational validation.

A UI displaying an unchanged API response is not BE work. A server-side behavior change remains BE even when triggered by a UI.

### Full-stack (FS) integration

FS is not a synonym for “large” and is not a third copy of FE + BE. Use it when the accepted outcome spans client and server and requires distinct work to make the complete workflow function correctly.

Count only cross-cutting effort not already counted in FE or BE:
- client/server contract alignment and shared types;
- coordinating client state with persistence, authorization and server error semantics;
- end-to-end workflow wiring across screens, APIs and data;
- cross-layer failure, retry, race, session and consistency behavior;
- end-to-end tests and integrated acceptance across the boundary;
- coordinated rollout/compatibility checks that require both layers.

Heuristics:
- **N/A:** no FE↔BE boundary or no meaningful integration change.
- **XS:** trivial wire-up to a stable contract with a narrow end-to-end check.
- **S:** one straightforward client-to-endpoint path with limited contract coordination.
- **M:** one complete UI/API/persistence workflow with normal success/failure states and end-to-end tests.
- **L:** multiple workflows or complex state/authorization/error paths across the boundary, with substantial end-to-end and compatibility verification.
- **XL:** multiple coordinated journeys or major client/server contract redesign with complex migration, rollout and broad end-to-end acceptance.

**No double-counting:** estimate FE implementation once, BE implementation once, and only incremental integration in FS. Overall size is a holistic estimate of the accepted outcome, with shared work counted once. Do not mechanically add vertical labels; size bands are ordinal, not arithmetic units. Explain overlap and overall judgment in the rationale.

## 3. Estimation process

1. Read the issue, linked decisions, hard dependencies and acceptance criteria.
2. Inspect the current implementation and tests; identify which layers actually change.
3. Separate FE, BE and cross-layer tasks; mark absent verticals N/A.
4. Include the verification required by acceptance: tests, accessibility, security/privacy, migration, browser/device, environment and operational checks.
5. Assign vertical sizes, then make one holistic overall estimate without counting tasks twice.
6. State effort drivers, assumptions, exclusions and unknowns. If uncertainty could materially change the estimate, research or split before estimating implementation.
7. Re-estimate when scope, dependencies, acceptance or implementation facts materially change.

Do not claim code inspection, test execution, platform validation, license verification or deployment evidence unless it actually happened. Size research work separately and state what implementation estimate remains unknown.

## 4. Example breakout

Example: a parent assigns a mission to a child; the assignment is persisted securely and the parent sees the resulting state.

| Work item | Overall | FE | BE | FS integration | Rationale |
| --- | --- | --- | --- | --- | --- |
| Responsive assignment form and client validation against an agreed contract | S | S | N/A | N/A | One focused UI surface; no server change in this slice. |
| Assignment endpoint, authorization, persistence and API tests | M | N/A | M | N/A | Bounded server/domain/data behavior. |
| Connect form to endpoint; handle loading/errors/success and verify complete workflow | S | N/A | N/A | S | Integration-only work; does not repeat form or endpoint implementation. |
| **Integrated feature delivered as one undertaking** | **L** | **S** | **M** | **S** | Holistic overall estimate; vertical labels are planning signals, not additive points. |

If these are separate tickets, link dependencies and acceptance criteria. If delivered together, use the integrated row as the parent estimate and avoid counting child effort again in roll-ups.

## 5. Workflow and governance

- Apply this rubric to new actionable issues and materially re-scoped work. For existing backlog issues, update estimates during active grooming; do not mass-size tickets from titles alone.
- FE/BE/FS estimates do not automatically require separate tickets. Break out verticals only for a real delivery, ownership, dependency, risk or acceptance boundary.
- Report overall size, each vertical estimate, rationale, Priority, status, dependencies and approval gates distinctly.
- PRs identify changed verticals and whether delivery remains within estimate; explain and update material variance.
- Preserve the DEV-cycle rule: consolidate independent changes into one coherent PR/shared CI run unless a genuine dependency, risk or acceptance boundary warrants separation.
- Estimates do not authorize implementation, deployment, spending, data exposure or bypassing founder approval/environment gates.
