# JingleBuddy Automation Roadmap

**Status: Proposed.** This is a researched design, not an approved integration or a claim that any AI provider is connected. No paid integration or workflow is configured by this document.

## Recommendation

Start with manual GitHub issues, the executive profiles in `.github/agents/`, explicit reviewer handoffs, and founder decisions recorded in issues or the decision register. This is the simplest approach and matches the current project governance. The profiles are reusable prompts, not provider integrations, authentication, or tool-permission boundaries.

Evaluate GitHub Agentic Workflows (gh-aw) only after the repository owner confirms Actions availability, provider authentication, spend limits, and review gates. Begin, if approved, with a read-only, manually triggered pilot. Do not enable schedules, event-driven writes, autonomous merge, deploy, publication, spending, or access to sensitive child or production data.

## Current GitHub Agentic Workflows architecture

As documented at the references below, gh-aw authors workflows as Markdown with YAML frontmatter in `.github/workflows/`. The `gh aw` extension compiles those definitions into hardened GitHub Actions workflows and lock files. Runs execute in GitHub Actions using a selected agent engine. The documented design separates the agent's constrained/read-oriented execution from declared “safe outputs,” which a separate job validates and applies with scoped GitHub permissions. Inputs from issues and pull requests remain untrusted; sandboxing, credential isolation, network controls, integrity filtering, and threat detection are defense-in-depth, not substitutes for reviewing the workflow and permissions.

Typical prerequisites include GitHub CLI, the gh-aw extension, Actions enabled, repository write/administrative permissions to install and configure workflows, and a supported Linux Actions runner. Agent inference authentication is separate from GitHub API authentication. Actions minutes and model inference are separate cost categories. Workflow source and generated lock files should both be reviewed and committed.

This repository is a personal repository (`aschles22/jinglebuddy`), so the documented organization-billed Copilot Requests permission path is not available here. The gh-aw Copilot engine would need an approved `COPILOT_GITHUB_TOKEN` fine-grained token with Copilot Requests access. Do not create or store one as part of this work.

## Provider integration comparison

| Intended executive | gh-aw engine and authentication | Permissions and billing | Local alternative and limitations |
| --- | --- | --- | --- |
| Microsoft Copilot / CSO | `copilot`; personal-repository path requires a fine-grained `COPILOT_GITHUB_TOKEN` with Copilot Requests access. Organization billing via `copilot-requests: write` requires organization ownership and centralized Copilot billing. | Keep GitHub `GITHUB_TOKEN` read-only unless a specifically approved output needs a separately scoped write. Inference consumes the token owner's Copilot entitlement or organization AI Credits, as applicable. Actions minutes are billed separately. | Use the user's authenticated Copilot client interactively. This does not create a verified Microsoft Copilot API or GitHub Actions integration. |
| Claude Code / CTO | `claude`; `ANTHROPIC_API_KEY` or supported Anthropic Workload Identity Federation (WIF). Claude subscription OAuth tokens are not supported by gh-aw. | Anthropic inference is billed to the Anthropic API account; WIF requires configured cloud identity and `id-token: write`. GitHub permissions remain separate. | Claude Code can be run locally with an available Claude account/CLI. Local subscription authentication does not imply gh-aw API authentication. |
| OpenAI Codex / CMO | `codex`; `OPENAI_API_KEY`/`CODEX_API_KEY` or supported OpenAI WIF. ChatGPT subscription login is not supported by gh-aw. | Inference is billed to the OpenAI API account; WIF needs an identity provider/service account and `id-token: write`. GitHub permissions remain separate. | Run Codex CLI interactively with its supported local sign-in. A ChatGPT plan does not automatically fund API calls from gh-aw. |
| Gemini CLI / CPO | `gemini`; `GEMINI_API_KEY` or supported Google Workload Identity Federation. The current gh-aw engine documentation labels Gemini deprecated but supported. | API inference is billed to the Google AI Studio/Cloud account. WIF requires configured identity federation and `id-token: write`. GitHub permissions remain separate. | Run Gemini CLI locally with its supported local authentication. Local sign-in is not a GitHub Actions provider connection. Reassess the deprecation status before adopting it. Google stopped serving consumer-account Gemini CLI requests on 2026-06-18. |

The executive mapping above follows `AGENTS.md`; the CMO/CPO provider assignments are not a claim about which provider is commercially optimal for an engine.

## Permissions, authentication, and cost controls

- Use the least-privilege workflow `permissions` block. Read-only issue/PR workflows generally need only the relevant `issues: read` and `pull-requests: read` permissions; repository content access should be limited to `contents: read` when needed.
- Declare write permissions only for an approved, specific safe output. gh-aw documents writes such as issue creation or PR creation as separate jobs with scoped permissions. A safe-output configuration is still an external side effect and must have an explicit human approval gate for JingleBuddy.
- Model credentials and GitHub API credentials are distinct. Prefer supported short-lived federation when already configured and reviewed; never paste keys into workflow source, logs, issues, PRs, or handoffs.
- Costs include GitHub Actions runner minutes plus provider inference. Copilot organization billing requires organization-owned repo and billing policy; personal Copilot inference uses a user token. Claude, OpenAI, and Gemini API paths are separately billed provider services. No reliable per-run estimate is available before selecting a model and workload; verify live pricing and establish run caps before enabling.
- No exact cost or savings claim is made here. Do not incur API charges or purchase subscriptions without CEO approval.
- Limit triggers and outputs, review logs and generated artifacts, and keep outputs staged or manual until a representative run has been assessed. Actions artifacts and issue/PR contents can expose project information; never send real child data or secrets to an agent workflow.

## Human approval and staged adoption

1. **Now — manual:** Use GitHub issues, these executive role profiles, and the handoff template. Each provider is selected and used only when available and explicitly authorized. Aaron makes required decisions.
2. **Later — read-only pilot (requires CEO approval):** Install gh-aw, review its generated workflow/lock files, confirm Actions and provider authentication, set explicit model and Actions budgets, use a manually triggered task with read-only GitHub permissions, and inspect logs/artifacts. Disable external writes.
3. **After pilot review (requires separate approval):** Consider a bounded safe output, such as a draft PR, only with scoped permissions and an explicit human review/approval path. Keep merge, deployment, publication, spending, and sensitive-data actions disabled.

No branch protection or mandatory-review setting is asserted as configured. Verify repository settings and enforce appropriate human review before enabling automation.

## PROD-001 initial handoff pilot

Use [PROD-001](https://github.com/aschles22/jinglebuddy/issues/2) as the single source issue and handoff thread:

1. **Gemini (CPO) — draft:** Prepare `product/requirements/mission-loop-mvp.md` with user stories, state transitions, points, unlocks, privacy constraints, UX states, and Given/When/Then acceptance criteria. Fictional profiles only. Label unresolved choices as proposals.
2. **Claude (CTO) — feasibility review:** Review state/data boundaries, mock-first implementation feasibility, testability, and engineering risks. Comment findings and requested changes on PROD-001; do not silently approve product scope.
3. **Microsoft Copilot (CSO) — strategic review:** Check parent-first positioning, the mission-to-approval loop, adoption and profitability objectives, and non-coercive child experience. Record evidence and concerns on PROD-001.
4. **Aaron (CEO) — explicit approval:** Review the final spec and required reviews. Record a clear approval or rejection in the issue and, if material, the decision register. Until explicit approval, PROD-001 remains unapproved.
5. **Claude (CTO) — implementation:** After CEO approval and the applicable BOOT-003/ENG-001 prerequisites, implement only the approved scope and acceptance criteria. Run and report actual tests; obtain engineering/security reviews as appropriate.

These are proposed role assignments and a manual sequence. No handoff is automatically dispatched; no external provider's connection, identity, availability, or approval is assumed.

## Sources

Research checked **2026-12-27**; confirm current capabilities, billing, and terms before configuration:

- [GitHub Agentic Workflows](https://github.github.io/gh-aw/) — overview and workflow model.
- [gh-aw quick start](https://github.github.io/gh-aw/setup/quick-start/) — prerequisites and installation.
- [Security architecture](https://github.github.io/gh-aw/introduction/architecture/) and [Safe Outputs](https://github.github.io/gh-aw/reference/safe-outputs/) — isolation and permission separation.
- [Authentication](https://github.github.io/gh-aw/reference/auth/) and [Billing](https://github.github.io/gh-aw/reference/billing/) — provider credentials, GitHub permissions, and distinct cost categories.
- Engine references: [Copilot](https://github.github.io/gh-aw/engines/copilot/), [Claude Code](https://github.github.io/gh-aw/engines/claude/), [OpenAI Codex](https://github.github.io/gh-aw/engines/codex/), and [Gemini CLI](https://github.github.io/gh-aw/engines/gemini/).
- [VS Code custom agents](https://code.visualstudio.com/docs/agent-customization/custom-agents) and [custom agent file reference](https://code.visualstudio.com/docs/agents/reference/custom-agent-file-reference.md) — `.github/agents` workspace format and Markdown/YAML frontmatter.
