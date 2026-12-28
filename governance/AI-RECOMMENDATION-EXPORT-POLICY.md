# JingleBuddy Portable Markdown Recommendation Export Policy

- **Policy ID:** GOV-EXPORT-001
- **Status:** APPROVED AND EFFECTIVE on `main`.
- **Version:** 1.1 (amended by DEC-006, 2026-12-28)
- **Founder approval:** Aaron, Founder / CEO, explicitly approved rollout on 2026-12-27. See [rollout issue #14](https://github.com/aschles22/jinglebuddy/issues/14) and [rollout PR #15](https://github.com/aschles22/jinglebuddy/pull/15). The original approval authorized policy rollout and PR preparation; subsequent merge events are recorded below, not inferred from that response.
- **Effective on `main`:** 2026-12-28T00:45:14Z, when PR #13 merged the branch containing PR #15.
- **Merge evidence:** PR #15 merged to `docs/cso-landing-splash-review-packet` by GitHub account `aschles22` at 2026-12-28T00:44:15Z; PR #13 merged that branch to `main` by `aschles22` at 2026-12-28T00:45:14Z. GitHub reports zero submitted reviews on both PRs; no additional executive review is implied.
- **Reviewed source:** User-provided policy attachment, version 1.0; attachment SHA is UNVERIFIED.

## Purpose

Reduce copy/paste friction and preserve traceable, versioned AI recommendations across Microsoft Copilot, ChatGPT/OpenAI, Claude, Gemini, GitHub Copilot, and VS Code. Every substantive recommendation, assessment, handoff, or approval request must produce a standalone exportable `.md` artifact in addition to any conversational response.

This policy does not claim that consumer chat apps automatically save to GitHub. An agent must use available file/artifact tools when possible; otherwise it must provide a complete Markdown block ready to save as a `.md` file and explicitly state that no file was written. Never claim export or repository synchronization without verification.

## Trigger and exceptions

**Depth follows the review level (AGENTS.md section 16).** Routine work needs no standalone export: the pull request is the record. Feature work needs one document of about one page, using only the headings that apply. Sensitive work and any CEO decision outside Routine work need the full structure below. Where this conflicts with the rest of this policy, including "every substantive response", this paragraph governs.

Export is required for strategic recommendations; product specifications; technical architecture proposals; code review findings; marketing recommendations; financial scenarios; risk assessments; executive reviews; governance changes; inter-agent handoffs; material change requests; and decisions needing CEO approval.

No export is required for greetings, short factual answers, or basic troubleshooting with no project decision, unless the founder requests an artifact.

## Mandatory behavior

1. Read `AGENTS.md`, the relevant issue/PR, and existing decision records before writing.
2. Create a complete, standalone Markdown document, not a link to a chat transcript.
3. Use an informative filename: `ROLE-ISSUE-TOPIC-vN-YYYY-MM-DD.md` (for example, `CSO-ISSUE-10-LANDING-SPLASH-v1-2026-12-27.md`). If there is no issue, use `ROLE-UNTRACKED-TOPIC-vN-YYYY-MM-DD.md`.
4. Prefer `governance/reviews/` for assessments, `governance/handoffs/` for handoffs, and the responsible business unit folder for specifications. Follow established repository conventions where they differ.
5. In file-capable environments, write the file and provide a clickable download or repository path. In chat-only environments, return a complete fenced Markdown block and the intended filename; clearly state that the user must save or commit it.
6. Include direct source links, relative repository paths, issue/PR IDs, and the exact commit SHA reviewed where available. If unavailable, state `UNVERIFIED`; never invent a SHA.
7. Keep reviewer identity, provider attribution, and GitHub posting account distinct. A human-posted comment labeled “Gemini review” is not independently verified as a Gemini execution record.
8. Distinguish `PROPOSED`, `CHANGES REQUESTED`, `APPROVE FOR CEO REVIEW`, `REJECT`, and actual `CEO APPROVED` decisions. An AI recommendation is never CEO approval.
9. Do not overwrite earlier assessments. Increment the version, identify what changed, and mark superseded artifacts with a link.
10. End every substantive AI response with an **Artifact handoff** specifying filename, actual location/download link or paste-ready fallback, issue/PR link, review status, and next owner.

## Required document structure

```markdown
# [Executive role] Recommendation: [Topic]

- Project: JingleBuddy
- Issue / PR: [URL or UNTRACKED]
- Executive role and AI provider: [name, or NONE / NOT VERIFIED]
- GitHub posting account: [name or NOT POSTED]
- Date: YYYY-MM-DD
- Reviewed artifacts and commit SHAs: [list or UNVERIFIED]
- Status: PROPOSED | CHANGES REQUESTED | APPROVE FOR CEO REVIEW | REJECT | CEO APPROVED
- CEO approval: NOT REQUESTED | PENDING | APPROVED | REJECTED
- Evidence limitations: [what was not accessed or verified]
- Export filename and location: [path or paste-ready fallback]

## Executive summary
## Recommendation and rationale
## Alternatives and tradeoffs
## Customer and strategic impact
## Technical impact and dependencies
## Financial and operating impact
## Privacy, security, legal and brand considerations
## Required changes / acceptance criteria
## Evidence and sources
## Reviewers and next handoff
## Decision record / changelog
```

For a no-impact section, write **“No impact identified in reviewed scope”**, not an invented assessment.

## Export and handoff workflow

1. **Prepare:** Read the issue and source-of-truth documents.
2. **Assess:** Draft a recommendation and clearly label evidence gaps.
3. **Export:** Create a `.md` file where tools permit; otherwise return a paste-ready Markdown block.
4. **Register:** Link the artifact in the existing GitHub issue/PR; do not create duplicate issues. If permissions are unavailable, identify the blocked action.
5. **Review:** The next executive reads the actual artifact and adds a separate versioned assessment.
6. **Approve:** The founder makes any required explicit CEO decision, recorded against the exact artifact version.
7. **Archive:** Preserve earlier artifacts and update the decision register when superseded.

## Retroactive application: Landing Splash V1

- **Issue:** [#10 — Landing Splash V1 Executive Review and Implementation](https://github.com/aschles22/jinglebuddy/issues/10)
- **CSO packet:** [CSO-LANDING-SPLASH-v1-review-packet.md](handoffs/CSO-LANDING-SPLASH-v1-review-packet.md)
- **CSO assessment:** [CSO-LANDING-SPLASH-v1-assessment.md](handoffs/CSO-LANDING-SPLASH-v1-assessment.md)
- **Status:** CSO `CHANGES REQUESTED` based on a user-provided assessment that self-identifies Microsoft 365 Copilot; attribution is not independently authenticated. CEO approval remains `NOT REQUESTED` for splash implementation.
- **Export provenance:** The repository assessment record is versioned at commit `92d77b435dc21219117a94ec47d0025469e61396`. GitHub lists `aschles22` as its commit author and committer; that account is distinct from the self-identified external reviewer. The original assessment was user-provided.
- Preserve the assessment's scope limitation: it reports review of the supplied packet, not direct inspection of the full specification or image. Do not fabricate CPO or CTO sign-off.

## Optional automation (future; not enabled)

- A GitHub Actions validator may check that PRs labeled `executive-review` include a Markdown assessment and required metadata.
- An agentic workflow may generate a review draft and open a PR only after provider authentication and budget/permission approval.
- GitHub remains the system of record. No agent may automatically merge, publish, spend, or approve its own recommendations.

## Integration instruction for agent profiles

Root [`AGENTS.md`](../AGENTS.md), [Copilot instructions](../.github/copilot-instructions.md), and all six executive profiles link here. Keep this file authoritative; do not duplicate the full policy in those files.

## Rollout acceptance criteria

- [x] Founder explicitly approved rollout on 2026-12-27; evidence is recorded in [issue #14](https://github.com/aschles22/jinglebuddy/issues/14).
- [x] Policy was committed in PR #15 and became effective on `main` when PR #13 merged; GitHub records no submitted reviews on either PR.
- [x] Root `AGENTS.md`, Copilot instructions, and all six executive profiles link to this policy.
- [x] Executive review, handoff, issue, and pull-request templates support export location, artifact version/SHA, attribution distinctions, and issue links.
- [x] The existing Landing Splash V1 CSO assessment remains linked from issue #10 with its provenance and scope limitations.
- [x] A standalone rollout handoff demonstrates the required export format.
- [x] Rollout PR #15 and its base PR #13 merged to `main`; GitHub records zero submitted reviews on both PRs, and no additional executive review is claimed.

## Change log

- **2026-12-28 / v1.1:** Export depth now follows the review level (DEC-006).

- **2026-12-27 / v1.0:** Founder-approved rollout of the user-provided portable Markdown export policy.
- **2026-12-28:** Policy became effective on `main` after PR #15 merged into its base branch and PR #13 merged that branch. GitHub shows no submitted PR reviews; none are represented as executive assessment.
