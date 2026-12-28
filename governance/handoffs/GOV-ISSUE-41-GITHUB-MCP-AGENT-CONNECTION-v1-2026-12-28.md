# Executive Review Request: GitHub MCP access for AI agents

- Project: JingleBuddy
- Related GitHub Issue: [#41 — Review GitHub MCP access for AI agents](https://github.com/aschles22/jinglebuddy/issues/41)
- Related Pull Requests: None
- Proposed decision: Determine whether and how to connect the requested Copilot, Grok, Gemini, and Claude clients to GitHub through an MCP server.
- Request owner: Aaron / Founder / CEO; review coordinator
- Export artifact filename and location: `governance/handoffs/GOV-ISSUE-41-GITHUB-MCP-AGENT-CONNECTION-v1-2026-12-28.md`
- Reviewed project artifact and version: `governance/automation-roadmap.md` at `60aae52dcc6b438b0a36f43bfb64a99857f3b1f1`; repository visibility is PUBLIC, confirmed by GitHub and Aaron on 2026-12-28. No MCP configuration has been created.
- External documentation checked: GitHub MCP Server README; VS Code MCP configuration; Claude Code MCP; Gemini CLI MCP (links below), checked 2026-12-28.
- Current status: PENDING CTO and Risk & Security written assessments. No server, config, credential, or provider connection has been created.
- CEO approval: PENDING for an exact configuration/version. The founder requested enablement and said to override review requests; this records intent to proceed but does not waive mandatory Security review or approve an unspecified configuration.
- GitHub posting account: `aschles22` for this request; reviewer accounts are NOT POSTED.
- Evidence limitations: Exact Grok, Gemini, and Claude client applications/versions are unverified. Grok MCP-client support could not be verified from the checked documentation. No token, provider connection, or server capability has been tested.

## Context and business justification

The founder requested GitHub MCP access for Copilot in VS Code, Grok, Gemini, and Claude. Grok and Gemini were described as local Windows installations, with Gemini possibly using the CLI; the exact application names and versions are not yet established. The Claude client type is also unspecified.

Direct GitHub context may reduce manual handoff friction, but no productivity, cost, or quality benefit has been measured. JingleBuddy's automation roadmap currently recommends manual GitHub issues and handoffs; it does not claim that any provider is connected.

## Requested executive reviews

### CTO / Claude — PENDING

- Review responsibility: Compare GitHub-hosted remote MCP with a local server; assess exact client/transport compatibility, safe tool allowlists, read-only enforcement, authentication storage, setup and rollback.
- Reviewer identity and provider attribution: NOT VERIFIED until a written assessment is received.
- GitHub posting account: NOT POSTED by reviewer.
- Written assessment: Not received.

### Chief Risk & Security Officer / provider TBD — PENDING

- Review responsibility: Assess third-party data flows, public-repository tool permissions, token scope and lifecycle, prompt injection, revocation, and exclusion of credentials, child data, and unpublished sensitive content from external-model tool results.
- Reviewer identity and provider attribution: NOT VERIFIED; provider TBD.
- GitHub posting account: NOT POSTED by reviewer.
- Written assessment: Not received.

### CEO / Aaron — PENDING for exact configuration

- The founder's request to enable MCP is recorded.
- No exact client matrix, server configuration, data boundary, or credential method has been approved.
- Mandatory Risk & Security review remains outstanding; no approval to bypass it is recorded.

## Technical considerations

- GitHub documents a hosted remote endpoint at `https://api.githubcopilot.com/mcp/` and a local GitHub MCP Server. Host support and authentication vary. No option is selected in this request.
- The proposed review baseline is one-repository, read-only access with no source-content access, issue/PR bodies or comments, write actions, workflows, secrets, or child/household data.
- The CTO must determine whether the selected official server and MCP host can enforce that boundary. If they cannot, assess a local allowlisting proxy or recommend no connection.
- Confirm each exact client is an MCP host and determine supported transport and authentication. In particular, do not infer MCP support for a Grok app from support for an xAI API or a different client. Gemini CLI documentation does not establish support in an unspecified Gemini Windows app.
- No PAT, OAuth application, provider API key, or billable service has been created or authorized.

## Financial considerations

No vendor, API, subscription, Actions, hosting, or other spend is authorized. Confirm any costs before proposing a configuration.

## Privacy, security, and trust considerations

MCP tool results are delivered to the connected model provider. The repository is public by founder decision; that does not authorize exposing credentials, child data, or unpublished sensitive content through a new MCP connection. Require least privilege, read-only scopes, secret-free committed configuration, user-controlled authentication, explicit tool confirmation, auditability, and a tested revocation path.

Issue and pull-request content may itself contain sensitive project information. Excluding repository-content tools alone is not sufficient if issue/PR bodies or comments are still returned.

## Acceptance criteria

- [ ] CTO provides a written assessment with exact supported clients/versions, server/transport, tool allowlist, authentication method, permission scope, rollback, and test plan.
- [ ] Risk & Security provides a separate written assessment of data flow, least privilege, provider exposure, token lifecycle, prompt injection, and mitigations.
- [ ] Identify the exact Grok, Gemini, and Claude host applications and versions; distinguish desktop/web apps from CLI or VS Code agents.
- [ ] Confirm an enforceable read-only boundary that excludes code, issue/PR bodies and comments, credentials, child data, and write-capable tools; otherwise do not connect.
- [ ] Document local secure credential handling and revocation; commit no secrets and incur no API or other spending.
- [ ] Aaron records an explicit decision against the exact reviewed configuration/version after the required assessments.

## Dependencies and unresolved decisions

- Exact Grok, Gemini, and Claude client products and versions.
- Hosted versus local server and per-client authentication support.
- Whether metadata-only filtering can be reliably enforced by the selected server and host.
- Separate CTO and Risk & Security written assessments.
- Cost confirmation and explicit CEO decision on the exact configuration.

## Next accountable owner

Aaron / review coordinator: identify the exact Windows client applications and versions, then request the separate CTO and Risk & Security assessments. Keep the request PENDING until those assessments exist. Do not create an MCP configuration or credentials before the review gate is met.

## Evidence and sources

- [JingleBuddy automation roadmap](../automation-roadmap.md) — proposed manual-first approach and approval boundaries.
- [Official GitHub MCP Server](https://github.com/github/github-mcp-server) — hosted/local modes, OAuth/PAT, and host-dependent support.
- [VS Code MCP configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) — Copilot MCP config destinations and secret-handling guidance.
- [Claude Code MCP](https://code.claude.com/docs/en/mcp) — remote HTTP and local MCP configuration.
- [Gemini CLI MCP](https://github.com/google-gemini/gemini-cli/blob/main/docs/tools/mcp-server.md) — CLI MCP configuration and environment-variable guidance.
- Grok-specific MCP client compatibility: UNVERIFIED; the attempted xAI documentation URLs were unavailable.

## Decision record / changelog

- **2026-12-28 / v1:** Created the review request after the founder requested GitHub MCP setup. No connection or credential setup is authorized by this artifact; required Security review and exact-configuration CEO approval remain PENDING.
