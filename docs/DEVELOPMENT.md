# Development guide

## Requirements

- Node.js 24 or newer; the repository's `.nvmrc` identifies the preferred version.
- npm, Git, and a local checkout.
- VS Code is optional.

## First-time setup on Windows (WSL2)

1. In PowerShell as administrator, run `wsl --install`, restart, then create an Ubuntu username and password.
2. In Ubuntu:

   ```bash
   sudo apt update && sudo apt install -y git gh curl
   gh auth login   # GitHub.com, HTTPS, yes, web browser
   git config --global user.name "Your Name"
   git config --global user.email "you@example.com"
   gh repo clone aschles22/jinglebuddy ~/jinglebuddy
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash
   source ~/.bashrc
   ```

3. On Windows, install VS Code and Microsoft's **WSL** extension.
4. In Ubuntu, run `cd ~/jinglebuddy && code .`. The bottom-left corner of VS Code should read **WSL: Ubuntu**.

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

The required GitHub Actions `checks` job runs lint, type checking, unit tests, the production Next.js build, and Playwright end-to-end tests for pushes and pull requests. It also initializes an ephemeral local Supabase configuration when the repository has none, starts an isolated local Supabase stack, applies every migration to a clean database, runs database linting, and executes all pgTAP tests serially. The database stack is stopped after the test stage, including on failure.

Database CI uses only the repository's migrations and synthetic test fixtures. It does not link to or connect to the hosted Supabase project, require Supabase secrets, create Supabase preview branches, or use real household/child data. Because the database checks run inside the existing required `checks` job, a failed migration or pgTAP test blocks the same required PR check as the application tests.

## Local configuration

The prototype pages need no environment variables. For parent sign-in and device pairing against a local database, see [Local parent sign-in and device pairing](LOCAL-DEVELOPMENT.md), which writes an untracked `.env.local`. Never commit tokens, credentials, or real household/child data.

## Troubleshooting

- Forgot the Ubuntu password: in PowerShell, run `wsl -d Ubuntu -u root`, then `passwd <username>`, then `exit`.
- `nvm: command not found`: run `source ~/.bashrc` or reopen Ubuntu.
- If Node or npm versions are unexpected, run `nvm use` from the repository root.
- If Playwright cannot find Chromium, run `npx playwright install chromium`.
- Run commands from the repository root so Next.js, TypeScript, and test configuration resolve correctly.

## Deploying to Cloudflare Workers

This repository uses the OpenNext Cloudflare adapter. **Cloudflare Workers Builds settings are stored in the Cloudflare dashboard, not in `wrangler.jsonc` or `package.json`.** Configure the Worker under **Workers & Pages → jinglebuddy → Settings → Build** with these commands:

- **Build command:** `npm run cf:build` (runs `opennextjs-cloudflare build` and generates `.open-next/worker.js`).
- **Deploy command (production branch `main`):** `npx opennextjs-cloudflare deploy`.
- **Preview command (non-`main` branches, if Preview Builds are enabled):** `npx wrangler preview`.

Do not use `npm run build` as the Workers Builds command: that runs the ordinary Next.js build and does not generate the OpenNext Worker bundle. Do not use `npx wrangler preview` as the production Deploy command. The Wrangler `previews: {}` block in `wrangler.jsonc` is required by the preview command; it does not replace the OpenNext build step.

After saving the dashboard settings, the next build uses them. Verify a pull-request branch produces a Preview URL and that a push to `main` uses the OpenNext Deploy command. Keep the development Worker behind Cloudflare Access and use fictional/synthetic data only. Do not treat this development deployment as production.

For local Worker-runtime testing, `npm run cf:preview` builds with OpenNext and runs the local preview. Keep the address behind Cloudflare Access until public launch is approved.


The required CI `checks` job also generates a read-only Supabase privilege inventory from its disposable local database and uploads it as the `supabase-privilege-inventory` artifact (14-day retention). The pgTAP `privilege_inventory_test.sql` suite compares the current catalog against the approved application access baseline; inspect the artifact for object ownership, role memberships, default privileges, function ACLs, and PostgREST runtime settings that require human review.


## Environment strategy and promotion

JingleBuddy uses one application codebase across three isolated environments. See the approved architecture decision in [DECISIONS.md](DECISIONS.md) and implementation work in [Issue #152](https://github.com/aschles22/jinglebuddy/issues/152).

| Environment | Role | Data and services | Current priority |
| --- | --- | --- | --- |
| **DEV** | Local WSL development and engineering validation | Local Supabase, synthetic/disposable data, local email inbox | Active; optimize for fast iteration |
| **UAT** | Hosted user acceptance testing on Cloudflare Workers | Dedicated staging Supabase, test-only accounts/data, staging email configuration | Active next target; promote deliberately |
| **PROD** | Live product for real households | Separate production hosting/database/auth/email/secrets and operational controls | Future phase; explicitly deferred |

### Promotion policy

- Run automated engineering checks continuously for changes in DEV and on pull requests. A UAT deployment is **not** required for every change.
- Keep the DEV cycle compressed: integrate and merge related changes, then batch them into a UAT release candidate when there is a meaningful, coherent increment worth testing in a hosted environment.
- Before promotion, record the candidate commit and included issues/PRs and ensure required CI is green. Deploy the candidate through the documented UAT path, then run the acceptance checks relevant to the changed workflows.
- UAT validates the actual hosted Worker, hosted authentication and email, browser/device behavior, deployment configuration, and environment/data isolation. It complements rather than duplicates unit and integration tests.
- Record the UAT result against the candidate. Route defects back through DEV and CI; include fixes in a later candidate rather than making untracked changes directly in UAT.
- Use separate credentials, secrets, database projects, redirect allowlists, and test data for DEV and UAT. Never point local destructive/reset commands at hosted services. Never use production credentials or real household/child data in DEV or UAT.
- Keep PROD isolated and out of the current delivery path. Do not implement real-user onboarding or production promotion until explicitly authorized and the required privacy, security, operational, backup, monitoring, and rollback gates are defined.

### Current UAT target

The current intended UAT hostname is `https://jinglebuddy.aschles22.workers.dev`. Its existence does not by itself mean it is safely configured as UAT. Before using it for acceptance testing, Issue #152 must establish a dedicated staging Supabase project, environment-specific secrets and URL/redirect configuration, safe email delivery, access controls as appropriate, and a repeatable promotion/deployment procedure. Until then, continue local DEV testing with synthetic data.
