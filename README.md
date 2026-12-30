# JingleBuddy

JingleBuddy is a parent-first Christmas family adventure for households with children approximately ages 4–10. Parents assign small missions, children submit them for approval, and earned points advance a shared North Pole experience.

## Current prototype

- The homepage is the approved two-gift entry page: **For Grown-Ups** and **Kid Mode**.
- The parent and kid routes use fictional seeded household/profile data.
- Mission progress is saved in browser localStorage on the same device/browser profile. It survives reloads but does not sync to another device.
- There is no real sign-in, server database, server-side authorization, analytics, or production account system.
- The visible parent PIN is a prototype interface gate only, not security.
- The prototype accepts mission text input. Do not enter real household or child information, credentials, or sensitive content.

## Run locally

Requires Node.js 24 or newer (use the version in `.nvmrc`).

```bash
npm ci
npm run dev
```

Open http://localhost:3000.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npx playwright install chromium   # first time only
npm run test:e2e
npm run build
```

## Project docs

- [Project priority and dependency standard](docs/PROJECT-PRIORITIES.md)

- [Product and scope](docs/PRODUCT.md)
- [Key decisions](docs/DECISIONS.md)
- [Environment strategy and DEV → UAT → PROD promotion](docs/DEVELOPMENT.md#environment-strategy-and-promotion)
- [Development guide](docs/DEVELOPMENT.md)
- [Local parent sign-in and device pairing](docs/LOCAL-DEVELOPMENT.md)
- [Mission-loop specification](product/requirements/mission-loop-mvp.md)
- [Data inventory](docs/compliance/data-inventory.md)
- [Authorization threat model](docs/compliance/authorization-threat-model.md)
- [Pre-launch privacy checklist](docs/compliance/privacy-review-checklist.md)

See [AGENTS.md](AGENTS.md) for concise instructions for coding assistants.
