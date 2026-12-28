# JingleBuddy

JingleBuddy is a parent-first Christmas family adventure for households with children approximately ages 4–10. Parents assign small missions, children submit them for approval, and earned points advance a shared North Pole experience.

## Current prototype

- The homepage is the approved two-gift entry page: **For Grown-Ups** and **Kid Mode**.
- The parent and kid routes use fictional sample data.
- Mission state is in memory and resets on refresh.
- There is no real sign-in, database, persistence, analytics, or production authorization.
- The visible parent PIN is a prototype interface gate only, not security.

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

- [Product and scope](docs/PRODUCT.md)
- [Key decisions](docs/DECISIONS.md)
- [Development guide](docs/DEVELOPMENT.md)
- [Mission-loop specification](product/requirements/mission-loop-mvp.md)
- [Privacy and security documents](docs/compliance/)

See [AGENTS.md](AGENTS.md) for concise instructions for coding assistants.
