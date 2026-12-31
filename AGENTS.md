# JingleBuddy — contributor instructions

This file is the shared, practical guide for coding assistants and contributors. The product scope and durable decisions are in [docs/PRODUCT.md](docs/PRODUCT.md) and [docs/DECISIONS.md](docs/DECISIONS.md).

## Mandatory issue workstream designation

**Every issue submitted to the JingleBuddy repository must be assigned exactly one of the six required workstream designations below. Never create, submit, or hand off an issue without one.** Use the exact designation in the issue's required **Workstream designation** field and make it clear in the issue title or opening metadata where practical.

1. **Research & product decisions** — resolve UX, requirements, and architectural questions.
2. **Design & experience** — map the complete user journey, screens, states, and error handling.
3. **Frontend** — implement the actual experience.
4. **Backend & data** — implement APIs, schema, and business logic.
5. **Security & authorization** — enforce access boundaries throughout the stack.
6. **Testing** — validate the complete feature, including integration and real user journeys.

Choose the single primary workstream that describes the issue's deliverable. Do not omit the designation, invent additional categories, or assign multiple designations to one issue to avoid deciding ownership. If a feature spans several workstreams, create a coordinated feature stack with separate, explicitly designated issues for each meaningful responsibility; connect them with dependencies and shared acceptance criteria. A workstream issue is not permission to deliver an isolated fragment: plan and validate the complete end-to-end feature stack.

This requirement applies to every human and every AI agent, coding assistant, automation, or external contributor working in this repository, including future agents. These repository instructions are the shared source of truth; communicate them in agent handoffs and preserve them in any agent-specific instructions. If an issue cannot be assigned confidently, resolve its scope/ownership before submission rather than submitting it undesignated.

## Before changing code

1. Inspect the current implementation; distinguish working behavior from proposals.
2. Read the relevant product specification and tests.
3. Keep changes focused. Do not add features, services, dependencies, or product scope without an explicit request.
4. Use fictional sample data only. Never add real household or child information, credentials, or secrets.

## Product and safety boundaries

- JingleBuddy is parent-first. Adults own accounts and settings; child profiles should use non-identifying nicknames and avatars.
- No child-facing ads, trackers, social features, chat, retail links, or unnecessary personal data.
- Parent approval is required before mission points are awarded.
- Only Aaron (founder and product owner) approves changes involving accounts, child data, payments, publishing, secrets, new or upgraded dependencies, automation, or these rules. An AI recommendation is not approval.
- A parent PIN is only a prototype interface gate. Client-side role checks are not production authorization.
- Do not introduce real authentication, persistence, payments, analytics, external AI processing, or sharing without an explicit product decision and appropriate security/privacy work.
- Be encouraging, accessible, and non-coercive. Respect keyboard use and reduced-motion preferences.

## Security and privacy reference documents

Before proposing or implementing authentication, persistence, household membership, child data, device pairing, guest sharing, analytics, payments, or external data processing, review:

- [Data inventory](docs/compliance/data-inventory.md) — actual prototype fields/storage and proposed future data/vendor flows.
- [Authorization threat model](docs/compliance/authorization-threat-model.md) — current limitations, STRIDE threats and required server-side controls.
- [Pre-launch privacy review checklist](docs/compliance/privacy-review-checklist.md) — counsel, security, deletion, vendor, accessibility and launch gates.

These documents are planning artifacts, not legal advice or completed security certification. Keep them aligned with source and deployment configuration. Do not mark proposed controls as implemented without evidence. Do not introduce real household/child data or production credentials while any required gate remains unresolved.

## Engineering

- Stack: Next.js App Router, React, TypeScript, and Tailwind CSS.
- Keep business rules in testable functions in `lib/` where practical.
- Add or update tests for behavior changes.
- Run relevant checks before reporting completion: `npm run lint`, `npm run typecheck`, `npm test`; run Playwright and `npm run build` when relevant.
- Never claim a command, test, review, or deployment succeeded unless it was actually run and verified.
- Do not commit generated output, local environment files, or secrets.

## Estimation and delivery planning

- Use the canonical [T-shirt sizing rubric](docs/t-shirt-sizing.md) for all actionable work. Inspect implementation, acceptance criteria, dependencies and verification burden before estimating.
- Record an overall XS–XL estimate plus separate FE, BE and FS integration estimates; use N/A for absent verticals and include a rationale.
- FE covers client UI/interaction/accessibility/browser behavior; BE covers APIs/domain/auth/data/server behavior; FS covers distinct cross-layer integration and end-to-end verification.
- Do not double-count FE/BE implementation in FS. Overall size is the holistic accepted outcome with integration counted once.
- T-shirt size measures effort, not priority. Keep it separate from native Urgent / High / Medium / Low Priority.
- Re-estimate when scope changes materially. Research unknowns before pretending implementation is bounded; split work exceeding XL into coherent deliverables.
- Preserve the DEV-cycle strategy: consolidate independent changes into one coherent PR/shared CI run unless a genuine dependency, risk or acceptance boundary requires separate PRs.

## Working style

Use a branch for changes and make a focused pull request when working through GitHub. Explain what changed, what was tested, and any remaining limitations. Routine work does not require simulated executive roles, handoff documents, or mandatory AI sign-offs.

## Ideas versus current work

- **"Log: …"** means record a GitHub issue and build nothing. Label it `idea` (someday) or `research` (needs investigating before a decision). Include the idea, why it matters, open questions and when to revisit it.
- **"Build: …"** means implement it on a branch with a pull request.
- If it is unclear which was meant, log it and ask.
- Only Aaron moves an issue to `current-phase`. Do not build from an `idea` or `research` issue without his request. Research on it is fine when he asks.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by the project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
