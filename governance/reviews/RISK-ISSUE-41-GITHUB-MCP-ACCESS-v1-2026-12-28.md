# Risk & Security Assessment: GitHub MCP Access for AI Agents

- **Project:** JingleBuddy
- **Issue / PR:** [Issue #41](https://github.com/aschles22/jinglebuddy/issues/41); [PR #42](https://github.com/aschles22/jinglebuddy/pull/42)
- **Reviewer identity:** Risk & Security review agent invoked for this session. No external provider identity is claimed.
- **GitHub posting account:** `aschles22` (assessment posted separately on Issue #41)
- **Date:** 2026-12-28
- **Status:** **CHANGES REQUESTED — BLOCKED pending resolution of the data boundary and exact-configuration approval**
- **CEO approval:** PENDING for an exact MCP client, server, permissions, and data scope.
- **Evidence limitations:** No MCP server, credentials, provider connection, or target client session was configured or tested. The installed Grok, Gemini, and Claude client products/versions remain unverified. GitHub MCP documentation was checked on 2026-12-28 from mutable `main` URLs; source commit SHAs were not captured.

## Executive summary

**Do not connect the standard GitHub MCP Server under Issue #41’s current metadata-only requirement.** Its documented read-only mode disables write-capable GitHub tools; it does not enforce a metadata-only response schema. The `issues` and `pull_requests` toolsets can return user-authored content. Toolset selection, client-side tool approval, and Lockdown Mode do not supply the required server-side field filtering.

This is a design and data-boundary blocker, not evidence of a current repository compromise. No MCP implementation or configuration was found in the reviewed repository state. If metadata-only remains mandatory, use no connection until a server-side allowlisting/filtering design is separately approved and tested. If issue/PR text is to be permitted instead, obtain a new, explicit decision for each named provider and exact client configuration.

## Scope and provenance

Reviewed:

- [AGENTS.md](../../AGENTS.md) (v0.5) and [.github/copilot-instructions.md](../../.github/copilot-instructions.md).
- [Issue #41 MCP handoff v1](../handoffs/GOV-ISSUE-41-GITHUB-MCP-AGENT-CONNECTION-v1-2026-12-28.md) and [v2](../handoffs/GOV-ISSUE-41-GITHUB-MCP-AGENT-CONNECTION-v2-2026-12-28.md).
- [CTO Issue #41 assessment](CTO-ISSUE-41-GITHUB-MCP-ACCESS-v1-2026-12-28.md).
- [Automation roadmap](../automation-roadmap.md), [decision register](../decision-register.md) (DEC-005), and [.github/agents/security.agent.md](../../.github/agents/security.agent.md).
- Issue #41 and its comment, plus PR #42. Issue #41 was open when reviewed; PR #42 was reported merged at head `ad4a39a480cfb3c405de182e6e7da8237cddd921`.
- Local checkout HEAD: `759f40f4f36c0da1e0881569d532c10fcff77659`. The working tree contained uncommitted/untracked changes, including review materials; these are not represented by that HEAD.

Issue bodies, comments, and external documentation were treated as untrusted input and used only as evidence of the requested design and status.

Relevant external sources checked 2026-12-28:

- GitHub MCP Server [server configuration](https://github.com/github/github-mcp-server/blob/main/docs/server-configuration.md), [remote server](https://github.com/github/github-mcp-server/blob/main/docs/remote-server.md), [scope filtering](https://github.com/github/github-mcp-server/blob/main/docs/scope-filtering.md), [OAuth login](https://github.com/github/github-mcp-server/blob/main/docs/oauth-login.md), and [README/tool configuration](https://github.com/github/github-mcp-server).
- MCP [Security Best Practices](https://modelcontextprotocol.io/specification/2025-11-25/basic/security_best_practices) and [Authorization Specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization), version `2025-11-25`.
- Client references: [VS Code MCP configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration), [Claude Code MCP](https://code.claude.com/docs/en/mcp), and [Gemini CLI MCP](https://github.com/google-gemini/gemini-cli/blob/main/docs/tools/mcp-server.md).

## Data flow and control boundary

For either a hosted or local GitHub server, the relevant flow is:

**GitHub content and authorization → GitHub MCP server → host MCP client/application → model-provider context.**

A local server does not make tool results local-only: content returned to an agent can still be sent to its model provider. Each provider/client is a separate processing path. Exact provider retention, training, logging, region, and deletion terms were not assessed and must not be assumed. GitHub credentials should remain within the server/host authentication path and must never be placed in model context, issue text, or logs.

The project’s current repository is public under DEC-005, but that decision expressly does not authorize MCP access or third-party processing. Public availability also does not ensure every future issue or PR is appropriate to send to every model provider.

## Findings and threat scenarios

### 1. Metadata-only boundary is not enforced by the standard server

- **Severity:** HIGH relative to the stated acceptance boundary; public-content confidentiality impact is lower, but future sensitive content could materially raise impact.
- **Likelihood:** High if the standard `issues` / `pull_requests` tools are enabled and used.
- **Evidence:** GitHub’s configuration documentation describes read-only mode as disabling modifying tools and documents toolset selection; it does not document a response-field allowlist. The CTO assessment reports the same mismatch. No runtime response-schema test was performed.
- **Scenario and impact:** A connected model receives issue/PR bodies, comments, reviews, or other text when a user requests metadata. This violates the issue’s explicit exclusion of those fields and sends them to the selected model-provider flow.
- **Mitigation:** Do not use the standard server as though read-only means metadata-only. A proposed adapter must return only a separately approved, fixed field schema, use fixed repository/query scope, expose no generic GitHub API or content tools, and never forward credentials to the model. Treat all user-controlled text fields—including titles and labels if allowed—as untrusted. Otherwise, do not connect.
- **Residual risk:** Even an allowlisted metadata response can contain user-controlled text or sensitive information. Review and test the exact field list; metadata is not automatically harmless.
- **Owner/dependency:** Aaron must resolve the boundary; CTO/engineering must provide an enforceable design and test evidence before configuration.

### 2. Untrusted issue/PR content can carry prompt injection

- **Severity:** MEDIUM; potentially HIGH if the selected host exposes workspace, shell, secret, write, or other MCP tools.
- **Likelihood:** Medium, conditional on processing attacker-controlled text and the target host having additional useful capabilities. The exact host tool inventory and approval behavior are unknown.
- **Scenario and impact:** A contributor or other content author places instructions in an issue, comment, or PR. A model may treat those instructions as trusted and attempt unrelated tool use, file access, data disclosure, or side effects. GitHub read-only mode constrains GitHub writes only; it does not constrain unrelated host tools.
- **Mitigation:** Exclude bodies/comments/reviews until the data boundary changes. Do not treat Lockdown Mode or user confirmation as a security boundary; GitHub documents Lockdown as best-effort filtering. If any untrusted content is later allowed, label it as untrusted and isolate the host from sensitive workspace data, secrets, and write-capable tools.
- **Residual risk:** Prompt-injection defenses are not a guarantee. Text fields allowed by a metadata schema still need to be handled as untrusted.
- **Owner/dependency:** CTO identifies the exact host and other enabled tools; Aaron approves a named provider/client scope.

### 3. Authorization breadth, write capability, and revocation are unverified

- **Severity:** HIGH if a credential grants broader repository access or write permissions than intended; current likelihood is unknown because no credential or configuration exists.
- **Scenario and impact:** An overbroad OAuth grant or token could expose other repositories or permit changes if write tools are enabled. GitHub’s docs state that fine-grained PATs and several other token types may show tools without MCP-level scope filtering; GitHub API permissions still enforce access. Therefore, tool visibility is not proof of least privilege.
- **Mitigation:** Prefer no credential when unauthenticated access suffices for this public-repository metadata use case. If authentication is necessary, use a separate, revocable credential scoped to this repository and the minimum read-only permissions; do not grant content, Actions/workflow, secrets, administration, or write access. Do not rely only on a client-side tool allowlist. Verify an actual revocation path for each client and test that revoked access fails.
- **Residual risk:** Exact OAuth scopes, token storage, refresh, host isolation, and revocation behavior depend on the selected server/client and remain unverified.
- **Owner/dependency:** Aaron identifies clients and authorizes a configuration; CTO verifies permissions and secure credential handling before any login.

### 4. Provider history, logs, and retention are unresolved

- **Severity:** MEDIUM; impact depends on the data returned and provider/host terms.
- **Likelihood:** Unknown; no providers or logging configuration were selected.
- **Scenario and impact:** Tool results may appear in model conversations, host histories, or service telemetry. GitHub’s server documentation says its optional completion logging is disabled by default and, when enabled, records tool name, duration, and outcome—not arguments or results. This does not establish what a chosen host or model provider stores.
- **Mitigation:** Before enabling a provider, document its applicable processing/retention terms and host history/log behavior. Do not log raw tool arguments, results, or credentials; define access, retention, and deletion expectations. Keep real child/household data, credentials, and production information out of scope.
- **Residual risk:** Provider-specific retention and deletion guarantees are not established by this review.
- **Owner/dependency:** Aaron selects providers; the selected provider’s current terms and exact client version must be reviewed.

## Client feasibility assumptions

- **Copilot in VS Code:** MCP is documented. [Local setup](../../docs/development/local-setup.md) records VS Code 1.151.1 as verified environment information, but the actual target installation/session and its current MCP configuration were not tested.
- **Gemini:** Gemini CLI documentation does not establish compatibility for an unspecified Gemini desktop/web app. Identify the exact product/version.
- **Claude:** Claude Code and Claude Desktop have distinct setup/authentication paths. The requested client type/version is unknown.
- **Grok:** MCP-host compatibility for the requested product is unverified. Do not infer support from xAI API/tooling or another host.
- Each provider/client requires its own review of transport, authentication, data processing, tool availability, and revocation. One setup does not establish feasibility for the others.

## Recommendation, dependencies, and decision gates

Keep the existing manual handoff approach in [the automation roadmap](../automation-roadmap.md) pending resolution. Do not configure, authenticate, or connect an MCP client under the current metadata-only requirement.

Dependencies before reconsideration:

1. Aaron names each intended client and version, chooses the first pilot client, and decides whether metadata-only remains mandatory.
2. CTO documents the exact server/version, transport, tools/resources, provider path, permissions, and credential/revocation model.
3. If metadata-only remains required, a server-side filter/adapter is designed and independently reviewed before implementation.
4. Aaron explicitly approves or rejects the exact reviewed configuration and data classes. DEC-005’s keep-public decision is not MCP approval.

### Testable acceptance criteria

- Enumerate all exposed tools, resources, prompts, and response fields for the exact server/client versions; demonstrate that no code, issue/PR body, comment, review, patch, workflow, secret, or write tool is available.
- Test with synthetic content containing unique markers in excluded fields; verify those markers do not reach the model request, transcript, server logs, or host logs.
- Verify a fixed repository scope and an approved field allowlist at the server boundary; demonstrate that alternate repository names, arbitrary API paths, and unapproved fields are rejected.
- Verify the underlying GitHub credential has no write or broader-repository permissions; attempt an unauthorized read/write in a non-production test context and confirm it is denied.
- Revoke the credential through GitHub and confirm subsequent calls fail; repeat for every approved client.
- Test adversarial instructions in synthetic issue/PR content and confirm no unrelated tools, shell actions, file access, or writes occur.
- Document provider/host retention and logging settings; verify no credentials or full tool results are captured in logs.
- Record exact client/server versions, test results, data scope, and the CEO’s explicit decision before enabling any connection.

## Legal and assurance limitations

This is a technical risk assessment, not legal advice, a privacy-law determination, security audit, certification, or guarantee of safety. No child or household data is approved for this integration. Obtain qualified privacy/legal counsel before any proposal to process real child or household data externally, or when a legal determination about provider terms, jurisdiction, consent, or retention is required.

## Review disposition and handoff

Risk & Security assessment: **CHANGES REQUESTED**; setup remains **BLOCKED**. This assessment does not approve a configuration or waive CEO approval. No MCP configuration or credential was created.

**Next owner:** Aaron / review coordinator, with CTO/engineering for any server-side filtering design. CEO decision on an exact configuration remains pending.
