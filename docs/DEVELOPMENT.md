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

The GitHub Actions workflow runs lint, type checking, unit tests, and Playwright end-to-end tests for pushes and pull requests.

## Local configuration

No environment variables are currently required. If local-only configuration becomes necessary, use an untracked `.env.local`. Never commit tokens, credentials, or real household/child data.

## Troubleshooting

- Forgot the Ubuntu password: in PowerShell, run `wsl -d Ubuntu -u root`, then `passwd <username>`, then `exit`.
- `nvm: command not found`: run `source ~/.bashrc` or reopen Ubuntu.
- If Node or npm versions are unexpected, run `nvm use` from the repository root.
- If Playwright cannot find Chromium, run `npx playwright install chromium`.
- Run commands from the repository root so Next.js, TypeScript, and test configuration resolve correctly.

## Deploying to Cloudflare Workers

Cloudflare builds and deploys from `main`. In the Worker's build settings:

- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npx opennextjs-cloudflare deploy`

`npm run cf:preview` runs the Cloudflare version on your computer. Keep the address behind Cloudflare Access until public launch is approved.
