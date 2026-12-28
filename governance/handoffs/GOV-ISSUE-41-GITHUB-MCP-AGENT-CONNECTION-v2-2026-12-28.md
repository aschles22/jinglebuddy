# Handoff: Issue #41 — GitHub MCP access for AI agents

- Issue reference: [#41 — Review GitHub MCP access for AI agents](https://github.com/aschles22/jinglebuddy/issues/41)
- Related PR: [#42 — Review request and public-visibility record](https://github.com/aschles22/jinglebuddy/pull/42)
- Executive owner: Aaron / Founder / CEO; review coordinator
- Current status: **BLOCKED pending Risk & Security assessment and exact-configuration CEO decision**
- Business objective: Reduce manual GitHub context handoff to the requested agent clients; benefit remains unmeasured.
- Relevant project decisions: [DEC-005](../decision-register.md) approves keeping the repository public only. It is not MCP approval. Existing automation roadmap remains manual-first and requires separate approval for integrations.
- Supersedes: [GOV-ISSUE-41-GITHUB-MCP-AGENT-CONNECTION-v1](./GOV-ISSUE-41-GITHUB-MCP-AGENT-CONNECTION-v1-2026-12-28.md) for current review status only; v1 remains preserved as the initial request.

## Work completed

- Reviewed Issue #41, PR #42, the automation roadmap, official GitHub MCP server configuration, and host-specific documentation for Copilot in VS Code, Gemini CLI, Claude Code, and Claude Desktop.
- Recorded the CTO technical assessment: standard GitHub MCP read-only mode disables writes but does not filter issue/PR response content. Therefore it does not meet the issue's metadata-only boundary.
- Recommended no standard MCP connection under the current boundary. If issue/PR text is later allowed, it requires separate risk review and explicit approval for named providers. If metadata-only remains required, an independently reviewed response-filtering adapter would be needed.
- Verified GitHub currently reports the repository as PUBLIC; Aaron explicitly confirmed keeping it public. This was recorded separately as DEC-005.

## Files changed

- `AGENTS.md` — repository visibility description, version 0.5.
- `governance/decision-register.md` — DEC-005.
- `governance/reviews/CTO-ISSUE-41-GITHUB-MCP-ACCESS-v1-2026-12-28.md` — standalone CTO assessment.
- `governance/handoffs/GOV-ISSUE-41-GITHUB-MCP-AGENT-CONNECTION-v2-2026-12-28.md` — current review handoff.

No MCP configuration, credential, dependency, provider connection, or application code was added.

## Testing evidence

- Configuration/runtime tests: Not run; no server or target client was configured.
- Documentation verification: Reviewed official GitHub server, VS Code, Claude Code, and Gemini CLI MCP documentation on 2026-12-28.
- Not verified: installed Windows client names/versions, Grok host MCP support, actual server response shapes under the user's account, or any authentication flow.

## Security considerations

- Data and trust boundary: Any MCP tool output is delivered to the connected model provider. The repository is public, but issue/PR text may contain sensitive project or personal material.
- Current blocker: Official `issues` / `pull_requests` read-only toolsets can return bodies/comments/reviews/patches. Read-only is not metadata-only. Lockdown Mode is a best-effort prompt-injection filter, not a security boundary.
- Mitigation: Do not connect until Risk & Security has assessed the exact data flow and the output boundary is resolved. If approved, use least privilege, read-only, named provider/client scope, secure per-host auth, and a tested revoke path. No secrets, child data, or production information.
- Outstanding review: Risk & Security — **PENDING**. This CTO review is not a security assessment.

## Financial implications

No vendor/API/hosting/subscription spending is approved. Exact costs and terms remain unverified; do not incur charges without explicit approval.

## Required reviews

- CTO: **CHANGES REQUESTED** — [CTO assessment](../reviews/CTO-ISSUE-41-GITHUB-MCP-ACCESS-v1-2026-12-28.md). Reviewer is an AI assistant using Copilot SDK in VS Code, not authenticated as Claude / Anthropic; posted to GitHub by `aschles22`.
- Risk & Security: **PENDING** — no separate formal assessment received.
- CEO: **PENDING** for exact MCP configuration and data boundary. DEC-005 is limited to repository visibility.
- Written assessment task: CTO received and linked; Risk & Security remains unchecked and PENDING.

## CEO approval status

**PENDING** for MCP. Evidence: none for an exact server/client/permission/data-flow configuration. The founder's request to connect agents and separate decision to keep the repo public do not waive security review or constitute approval of a specific integration.

## Next executive assignment

- Owner: Aaron / review coordinator.
- Requested action: Identify exact Grok, Gemini, and Claude client products/versions; obtain the Risk & Security assessment; choose whether to retain metadata-only or request review of issue/PR text sharing.
- Completion condition: Risk & Security assessment is received; a concrete client/server/tool/auth/data scope is documented; and the CEO explicitly approves or rejects that exact version before any config or credentials are set up.

## Artifact handoff

- CTO assessment: [CTO-ISSUE-41-GITHUB-MCP-ACCESS-v1-2026-12-28.md](../reviews/CTO-ISSUE-41-GITHUB-MCP-ACCESS-v1-2026-12-28.md)
- Export filename and location: `governance/handoffs/GOV-ISSUE-41-GITHUB-MCP-AGENT-CONNECTION-v2-2026-12-28.md`
- Related Issue / PR: [#41](https://github.com/aschles22/jinglebuddy/issues/41) / [#42](https://github.com/aschles22/jinglebuddy/pull/42)
- Review status: CTO CHANGES REQUESTED; Risk & Security PENDING; CEO decision on exact MCP config PENDING
- Next owner: Aaron / review coordinator
