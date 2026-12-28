# JingleBuddy — contributor instructions

This file is the shared, practical guide for coding assistants and contributors. The product scope and durable decisions are in [docs/PRODUCT.md](docs/PRODUCT.md) and [docs/DECISIONS.md](docs/DECISIONS.md).

## Before changing code

1. Inspect the current implementation; distinguish working behavior from proposals.
2. Read the relevant product specification and tests.
3. Keep changes focused. Do not add features, services, dependencies, or product scope without an explicit request.
4. Use fictional sample data only. Never add real household or child information, credentials, or secrets.

## Product and safety boundaries

- JingleBuddy is parent-first. Adults own accounts and settings; child profiles should use non-identifying nicknames and avatars.
- No child-facing ads, trackers, social features, chat, retail links, or unnecessary personal data.
- Parent approval is required before mission points are awarded.
- A parent PIN is only a prototype interface gate. Client-side role checks are not production authorization.
- Do not introduce real authentication, persistence, payments, analytics, external AI processing, or sharing without an explicit product decision and appropriate security/privacy work.
- Be encouraging, accessible, and non-coercive. Respect keyboard use and reduced-motion preferences.

## Engineering

- Stack: Next.js App Router, React, TypeScript, and Tailwind CSS.
- Keep business rules in testable functions in `lib/` where practical.
- Add or update tests for behavior changes.
- Run relevant checks before reporting completion: `npm run lint`, `npm run typecheck`, `npm test`; run Playwright and `npm run build` when relevant.
- Never claim a command, test, review, or deployment succeeded unless it was actually run and verified.
- Do not commit generated output, local environment files, or secrets.

## Working style

Use a branch for changes and make a focused pull request when working through GitHub. Explain what changed, what was tested, and any remaining limitations. Routine work does not require simulated executive roles, handoff documents, or mandatory AI sign-offs.
