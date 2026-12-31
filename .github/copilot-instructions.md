# Copilot instructions

Read [AGENTS.md](../AGENTS.md), [docs/PRODUCT.md](../docs/PRODUCT.md), and [docs/DECISIONS.md](../docs/DECISIONS.md) as needed.

## Mandatory issue workstream designation

Every issue created, submitted, or handed off for this repository must carry exactly one required workstream designation. Never submit an undesignated issue. Use one of these exact values:

1. **Research & product decisions** — resolve UX, requirements, and architectural questions.
2. **Design & experience** — map the complete user journey, screens, states, and error handling.
3. **Frontend** — implement the actual experience.
4. **Backend & data** — implement APIs, schema, and business logic.
5. **Security & authorization** — enforce access boundaries throughout the stack.
6. **Testing** — validate the complete feature, including integration and real user journeys.

Choose one primary workstream per issue. For cross-cutting features, create a coordinated stack of clearly owned, linked issues as needed; do not label one issue with multiple categories to avoid defining ownership. Keep the complete end-to-end feature outcome, shared journey and integrated acceptance criteria in view. This applies to every agent and contributor; preserve the rule in handoffs and agent-specific prompts.

Inspect the current code before editing. Keep changes small, preserve the approved two-gift homepage and mission-loop behavior, and do not expand product scope without an explicit request.

Use fictional data only. Preserve parent-first privacy and child-safety requirements. The current prototype has no real authentication, persistence, or server-side authorization; never describe its PIN or client-side role checks as production security.

Use the canonical [T-shirt sizing rubric](../docs/t-shirt-sizing.md) for estimates. Inspect actual scope and acceptance criteria; record overall XS–XL plus separate FE, BE, and FS integration sizes, rationale, and N/A for absent verticals. Count cross-cutting integration once, not again as FE/BE implementation. Keep effort estimates separate from issue priority.

Add or update tests for behavior changes. Report exactly which checks you ran and any that remain unrun. Do not add dependencies or external services without a clear need and approval.
