# JingleBuddy

JingleBuddy is a working name for a parent-first Christmas family adventure for households with children approximately ages 4–10. Parents assign missions, children complete them, parents approve them, and earned points advance a shared North Pole experience.

## Repository index

| Resource | Link |
| --- | --- |
| Project constitution | [AGENTS.md](AGENTS.md) |
| Decision register | [governance/decision-register.md](governance/decision-register.md) |
| Executive handoff standard | [governance/executive-handoff.md](governance/executive-handoff.md) |
| Automation roadmap | [governance/automation-roadmap.md](governance/automation-roadmap.md) |
| Local development setup | [docs/development/local-setup.md](docs/development/local-setup.md) |
| Mission Loop MVP requirements | [product/requirements/mission-loop-mvp.md](product/requirements/mission-loop-mvp.md) |
| PROD-001 handoff record | [governance/handoffs/PROD-001-handoff.md](governance/handoffs/PROD-001-handoff.md) |
| PROD-001 GitHub issue | [#2 — Define Mission Loop Product Requirements and Acceptance Criteria](https://github.com/aschles22/jinglebuddy/issues/2) |
| Copilot repository instructions | [.github/copilot-instructions.md](.github/copilot-instructions.md) |
| Issue and pull request templates | [Executive task issue form](.github/ISSUE_TEMPLATE/executive-task.yml) · [Pull request template](.github/PULL_REQUEST_TEMPLATE.md) |
| Executive agent profiles | [`.github/agents/`](.github/agents/) |

## Current repository status

The repository currently contains project strategy, product requirements, and governance documentation and templates. The mission-loop specification and PROD-001 handoff are recorded, and the GitHub issue remains the canonical work tracker. A Next.js skeleton with placeholder pages exists (ENG-001). Mission features are not built yet.

## Run it

Needs Node 26 (`nvm install`). See [local setup](docs/development/local-setup.md).

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm test
npx playwright install --with-deps chromium   # first time only
npm run test:e2e
```

Architecture: [docs/engineering/architecture.md](docs/engineering/architecture.md)
