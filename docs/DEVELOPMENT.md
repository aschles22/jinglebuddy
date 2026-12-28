# Development guide

## Requirements

- Node.js 24 or newer; the repository's `.nvmrc` identifies the preferred version.
- npm, Git, and a local checkout.
- VS Code is optional.

## Setup

From the repository root:

```bash
nvm install
nvm use
npm ci
```

If you do not use nvm, install a supported Node.js version matching `.nvmrc`, then run `npm ci`.

## Run the app

```bash
npm run dev
```

Open http://localhost:3000.

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npx playwright install chromium   # first time only
npm run test:e2e
npm run build
```

The GitHub Actions workflow runs lint, type checking, unit tests, and Playwright end-to-end tests for pushes and pull requests.

## Local configuration

No environment variables are currently required. If local-only configuration becomes necessary, use an untracked `.env.local`. Never commit tokens, credentials, or real household/child data.

## Troubleshooting

- If Node or npm versions are unexpected, run `nvm use` from the repository root.
- If Playwright cannot find Chromium, run `npx playwright install chromium`.
- Run commands from the repository root so Next.js, TypeScript, and test configuration resolve correctly.
