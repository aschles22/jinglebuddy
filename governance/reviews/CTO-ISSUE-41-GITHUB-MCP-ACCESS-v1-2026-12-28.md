# CTO Assessment: GitHub MCP Access for AI Agents

- Project: JingleBuddy
- Issue / PR: [Issue #41](https://github.com/aschles22/jinglebuddy/issues/41); [review PR #42](https://github.com/aschles22/jinglebuddy/pull/42)
- Executive role and AI provider: CTO assessment produced by an AI assistant using Copilot SDK in VS Code. This is not authenticated as Claude / Anthropic.
- GitHub posting account: `aschles22` (repository owner account; distinct from reviewer/provider attribution)
- Date: 2026-12-28
- Reviewed artifacts and commit SHAs: Issue #41; PR #42 at head `0a7c5949d0a41c97947bd04718a2e127dc893b7c`; [automation roadmap](../automation-roadmap.md) at `60aae52dcc6b438b0a36f43bfb64a99857f3b1f1`; GitHub official remote server, server configuration, and Claude/Gemini installation guides checked 2026-12-28.
- Status: CHANGES REQUESTED
- CEO approval: PENDING for an exact configuration. Founder approval to keep the repository public is recorded in DEC-005 and does not authorize MCP access.
- Evidence limitations: No target Windows clients, installed versions, server, credentials, or MCP session were available for direct compatibility or runtime tests. Grok desktop/client MCP support was not verified. Risk & Security has not provided its separate assessment.
- Export filename and location: `governance/reviews/CTO-ISSUE-41-GITHUB-MCP-ACCESS-v1-2026-12-28.md`

## Executive summary

The official GitHub MCP Server is technically compatible with several requested agent hosts, but **the metadata-only boundary in Issue #41 is not met by simply enabling its read-only mode**. Read-only removes write-capable operations; it does not strip issue or pull-request descriptions, comments, review text, or other returned content. Selecting the `issues` and `pull_requests` toolsets narrows tool categories but still exposes their returned text.

Recommendation: **CHANGES REQUESTED** to the proposed setup as currently described. Do not connect the standard GitHub MCP server under an assumption that “read-only” means metadata-only. For a limited pilot, choose one host first and either:

1. obtain separate Risk & Security and CEO decisions that explicitly permit the relevant GitHub issue/PR text to be sent to that specific provider; or
2. build and separately review a local, read-only MCP adapter that returns only an explicitly allowlisted metadata schema and has no token or source-content tools.

The adapter option is additional engineering, not a current implementation authorization. For every other provider/client, repeat host-specific review and authorization; one MCP configuration does not connect all agents.

## Recommendation and rationale

### Technical feasibility by requested client

| Requested client | Documented MCP path | CTO finding |
| --- | --- | --- |
| Copilot in VS Code | VS Code Copilot supports remote HTTP and local stdio MCP. GitHub documents the hosted endpoint `https://api.githubcopilot.com/mcp/` and a VS Code setup path. | Feasible in principle. Exact VS Code/Copilot versions and host OAuth behavior on Aaron's machine are unverified. Use a personal Copilot configuration, not a shared credential-bearing workspace file. |
| Gemini | Gemini CLI supports MCP configuration including HTTP/stdio. GitHub publishes a Gemini CLI installation guide, with remote-server/PAT and local-server options. | Feasible for Gemini CLI in principle. “Gemini on Windows” is not enough to identify the client. Confirm whether the installed client is Gemini CLI or a different desktop/web product and record its version. |
| Claude | Claude Code supports remote HTTP MCP. GitHub documents PAT-based remote configuration and local Docker OAuth. GitHub's Claude Desktop guidance notes limitations for connecting its hosted server with OAuth and recommends local Docker in that case. | Feasible for Claude Code CLI in principle; Claude Desktop is a distinct path. Confirm exact product/version before setup. Do not put a PAT into a committed `.mcp.json` or shell command history. |
| Grok | No verified client-specific MCP setup guide or exact client/version was provided or found in the reviewed sources. | UNVERIFIED. Do not infer that a Grok Windows app can host arbitrary MCP servers because xAI APIs, another editor, or Grok model integrations support tools. Establish the precise product and vendor-documented MCP client support first. |

The user must identify the exact Windows products and versions before any setup instructions are considered final. Client authentication, tool approvals, configuration files, and credential stores differ; each client would be a separate integration and review surface.

### Server and permission model

- GitHub's hosted remote MCP server supports toolset selection and a read-only path/header. The Issues and Pull Requests toolsets can be selected separately.
- GitHub documents read-only mode as disabling modifying tools. It does not filter response fields. Issue and PR tools are designed to return issue/PR content, including potentially sensitive bodies, comments, reviews, and patches.
- The remote server's toolset and read-only controls are not an enforceable metadata-only response policy. Client-side tool allowlists constrain which calls the model can make but do not sanitize a tool's response.
- GitHub's documented Lockdown Mode is a best-effort content filter for untrusted repository content, **not an authorization or data-confidentiality boundary**. It does not ensure issue/PR bodies or comments are absent and cannot replace field filtering.
- A repository-scoped, read-only GitHub credential could constrain which repository and operations are accessible, but would not constrain which fields an allowed issue/PR read returns. A normal user OAuth authorization may cover more repositories than this project; the actual scope must be reviewed per host.
- Because `aschles22/jinglebuddy` is public, unauthenticated API access to public metadata may be possible, but that does not itself establish a suitable MCP client or a filtered output. It also does not make draft/issue content appropriate for every external-model provider.

### Preferred bounded approach

For a first pilot, reduce the number of variables:

1. Select one exact host/version, preferably Copilot in VS Code, after confirming the local version and current OAuth behavior.
2. Do not add GitHub MCP to all agents at once.
3. Keep any candidate server read-only, use only the minimum Issue/PR tools, and exclude repository contents, Actions, security, user-profile, write, comment, review, merge, and automation tools.
4. Recognize this still exposes issue/PR text. Obtain a separate Risk & Security assessment and explicit CEO approval for that data flow, or do not use the official server.
5. If metadata-only remains mandatory, implement no connection until an independently reviewed local adapter can enforce a fixed schema, allowlisted fields, one-repository/one-query scope, no arbitrary REST paths, no writes, and no credential forwarding to the model. No such adapter exists or is approved now.
6. After approvals, test the exact allowed outputs, verify no disallowed fields/tools are available, verify authentication and revocation, and record the host/server versions. Stop if any body, comment, patch, source file, or secret is returned.

An example of a *candidate for assessment only*, not approved configuration, is the official remote server with just the `issues` and `pull_requests` toolsets and read-only mode. Its responses must be assumed to include issue/PR text unless a test against the exact current server proves otherwise; those responses conflict with Issue #41's current no-body/no-comment requirement.

## Alternatives and tradeoffs

1. **Do not connect MCP; continue manual GitHub handoffs.** No new provider data flow or credentials; least effort and fully consistent with the current automation roadmap. Does not reduce manual context transfer.
2. **Official GitHub MCP, read-only Issues/PR tools.** Fastest conventional setup and native GitHub authorization; sends issue/PR text to each model provider and does not meet the current metadata-only acceptance condition. Requires explicit review and an amended data boundary before use.
3. **Local metadata-filtering MCP adapter.** Could provide a strict output shape without sending issue text, and potentially use unauthenticated requests for this public repository. Requires building, testing, and maintaining a custom security-sensitive API adapter; public API rate limits/reliability and deployment/credential handling must be assessed. Not currently authorized.
4. **One shared MCP gateway for all providers.** Centralizes configuration but adds a service, authentication, provider-specific disclosure, and a larger blast radius. Not recommended for a first pilot.

## Customer and strategic impact

Could reduce cross-agent handoff friction. No measured productivity or product/customer impact is available. No MCP access to JingleBuddy application data, household data, children, or production services is required or proposed.

## Technical impact and dependencies

- No package or application architecture change is needed to configure documented client MCP support, but no local client versions or system prerequisites have been verified.
- A hosted GitHub MCP endpoint is maintained by GitHub; using it means each connected agent host receives the data returned to its model. A local server is separately installed/configured per host and may require Docker or a binary.
- No common token is required or recommended across providers. Keep GitHub authorization separate per host; use per-host secure auth storage and revoke each authorization independently.
- Do not commit `.mcp.json`, client settings, access tokens, PATs, OAuth secrets, or API keys containing credentials. Do not place tokens in chat, issue text, process command lines, or shell history.
- If a custom adapter is selected, it requires its own engineering specification, threat model, tests, maintenance owner, and CEO approval before implementation.

## Financial and operating impact

No direct cost is established for the official remote server, but verify current service terms, provider plan requirements, and any usage limits. A local adapter has development and maintenance cost. Do not use separately billed APIs, hosted services, or paid plans without explicit CEO spending approval. No savings estimate is claimed.

## Privacy, security, legal and brand considerations

- Repository public visibility is founder-confirmed (DEC-005); it is not blanket consent to send issue/PR contents to several model providers.
- Issue #41 and future tickets may contain strategic, operational, or personal information even when the repository is public. Minimize data per provider and keep the intended audience explicit.
- MCP tool output is untrusted input and can carry prompt injection. Review the provenance of issue and comment content; do not grant write or execution tools based on retrieved instructions.
- Authentication must be per provider/client, least privilege, revocable, and protected by the host's secure credential storage. A read-only server setting is defense in depth, not a substitute for GitHub permission scoping or Risk & Security review.
- No child/household data, production secrets, or real user data should enter this integration.
- Required independent Risk & Security review remains PENDING. This CTO assessment is not that review and does not resolve legal/privacy obligations.

## Required changes / acceptance criteria

- [ ] Founder/review coordinator identifies exact Grok, Gemini, and Claude Windows client products and versions; confirm Copilot/VS Code version as well.
- [ ] Risk & Security provides a separate written assessment of the exact provider data flow, prompt-injection exposure, credential permissions/lifecycle, and revocation.
- [ ] Resolve the mismatch between Issue #41's metadata-only boundary and official MCP's read-only-but-content-bearing Issues/PR tools. Either obtain a separately reviewed/approved change allowing issue/PR text for specifically named providers, or commission a metadata-filtering adapter as a separate approved design.
- [ ] CTO verifies the selected host/server/tool versions and available read-only toolset; test actual response shapes, including issue bodies, PR bodies, comments, reviews, patches, and repository content.
- [ ] CEO explicitly approves the exact client(s), server, returned data classes, permissions, and credential strategy after the required reviews.
- [ ] For any approved pilot, verify disabled write tools, least-privilege repository scope, no secret in config/history, authentication isolation, and a tested revoke/disable path.
- [ ] Do not configure, authenticate, or connect any client until the gates above are satisfied.

## Evidence and sources

Checked 2026-12-28:

- [Issue #41](https://github.com/aschles22/jinglebuddy/issues/41) and [PR #42](https://github.com/aschles22/jinglebuddy/pull/42).
- [GitHub MCP remote server](https://github.com/github/github-mcp-server/blob/main/docs/remote-server.md) — hosted endpoint, toolsets, and read-only URLs.
- [GitHub MCP server configuration](https://github.com/github/github-mcp-server/blob/main/docs/server-configuration.md) — toolsets, tool allowlists, read-only mode, and Lockdown Mode's limitations.
- [GitHub MCP Claude installation guide](https://github.com/github/github-mcp-server/blob/main/docs/installation-guides/install-claude.md) — distinct Claude Code and Desktop instructions and current limitations.
- [GitHub MCP Gemini CLI installation guide](https://github.com/github/github-mcp-server/blob/main/docs/installation-guides/install-gemini-cli.md) — remote/local options and client-specific setup.
- [VS Code MCP configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) — Copilot server configuration and secret guidance.
- [Gemini CLI MCP server documentation](https://github.com/google-gemini/gemini-cli/blob/main/docs/tools/mcp-server.md).
- [Claude Code MCP documentation](https://code.claude.com/docs/en/mcp).
- [JingleBuddy automation roadmap](../automation-roadmap.md) — staged/manual-first automation recommendation.
- Grok host MCP support: NOT VERIFIED.

## Reviewers and next handoff

- CTO: CHANGES REQUESTED — this assessment. Reviewer is the AI assistant using Copilot SDK in VS Code; this is not authenticated as Claude / Anthropic. GitHub posting account is `aschles22`.
- Risk & Security: PENDING — separate formal written assessment not received.
- CEO: PENDING for exact MCP configuration; keep-public decision DEC-005 is limited to repository visibility.
- Next owner: Aaron / review coordinator to identify exact client products and decide whether to keep metadata-only as a hard requirement or request a separate review of issue/PR text sharing. No setup proceeds before Risk & Security and exact-configuration CEO approval.

## Decision record / changelog

- 2026-12-28 / v1: CTO recommends CHANGES REQUESTED because standard read-only GitHub MCP does not enforce metadata-only responses. No MCP connection or credential was configured.
