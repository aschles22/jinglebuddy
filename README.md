# JingleBuddy

JingleBuddy is a working name for a parent-first Christmas family adventure for households with children approximately ages 4–10. Parents assign missions, children complete them, parents approve them, and earned points advance a shared North Pole experience.

## Repository index

| Resource | Link |
| --- | --- |
| Project constitution | [AGENTS.md](AGENTS.md) |
| Decision register | [governance/decision-register.md](governance/decision-register.md) |
| Executive handoff standard | [governance/executive-handoff.md](governance/executive-handoff.md) |
| Portable recommendation export policy | [governance/AI-RECOMMENDATION-EXPORT-POLICY.md](governance/AI-RECOMMENDATION-EXPORT-POLICY.md) |
| Export policy rollout handoff | [governance/handoffs/GOV-ISSUE-14-PORTABLE-EXPORT-POLICY-v1-2026-12-27.md](governance/handoffs/GOV-ISSUE-14-PORTABLE-EXPORT-POLICY-v1-2026-12-27.md) |
| Export policy rollout issue | [#14 — Portable Markdown Recommendation Export Policy Rollout](https://github.com/aschles22/jinglebuddy/issues/14) |
| Automation roadmap | [governance/automation-roadmap.md](governance/automation-roadmap.md) |
| Local development setup | [docs/development/local-setup.md](docs/development/local-setup.md) |
| Local CSO review tasks | [docs/development/cso-review-tasks.md](docs/development/cso-review-tasks.md) |
| Mission Loop MVP requirements | [product/requirements/mission-loop-mvp.md](product/requirements/mission-loop-mvp.md) |
| PROD-001 handoff record | [governance/handoffs/PROD-001-handoff.md](governance/handoffs/PROD-001-handoff.md) |
| PROD-001 GitHub issue | [#2 — Define Mission Loop Product Requirements and Acceptance Criteria](https://github.com/aschles22/jinglebuddy/issues/2) |
| Superseded landing splash proposal | [product/requirements/landing-splash-v1.md](product/requirements/landing-splash-v1.md) |
| Approved landing page implementation handoff | [governance/handoffs/ENG-ISSUE-19-LANDING-IMPLEMENTATION-v1-2026-12-27.md](governance/handoffs/ENG-ISSUE-19-LANDING-IMPLEMENTATION-v1-2026-12-27.md) |
| Landing page issue | [#19 — Landing Splash Graphic Display](https://github.com/aschles22/jinglebuddy/issues/19) |
| Landing splash executive review handoff | [governance/handoffs/PROD-LANDING-SPLASH-v1-handoff.md](governance/handoffs/PROD-LANDING-SPLASH-v1-handoff.md) |
| CSO landing splash review packet | [governance/handoffs/CSO-LANDING-SPLASH-v1-review-packet.md](governance/handoffs/CSO-LANDING-SPLASH-v1-review-packet.md) |
| CSO landing splash assessment | [governance/handoffs/CSO-LANDING-SPLASH-v1-assessment.md](governance/handoffs/CSO-LANDING-SPLASH-v1-assessment.md) |
| Landing splash GitHub issue | [#10 — Landing Splash V1 Executive Review and Implementation](https://github.com/aschles22/jinglebuddy/issues/10) |
| Copilot repository instructions | [.github/copilot-instructions.md](.github/copilot-instructions.md) |
| Issue and pull request templates | [Executive task issue form](.github/ISSUE_TEMPLATE/executive-task.yml) · [Pull request template](.github/PULL_REQUEST_TEMPLATE.md) |
| Executive agent profiles | [`.github/agents/`](.github/agents/) |

## Current repository status

The repository holds strategy, requirements, governance records and a prototype app. The mission loop works as an in-memory prototype with fictional data (ENG-002, ENG-003). The homepage is the CEO-approved two-gift landing prototype: its artwork and labels link to the sample-data parent and kid routes. It has no real sign-in or persistence and is not approved for public release.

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
