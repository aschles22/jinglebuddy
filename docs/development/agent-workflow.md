# How work moves between agents

Rules: [AGENTS.md section 16](../../AGENTS.md).

## Your steps
1. Write or pick a GitHub issue.
2. In VS Code, choose the **JingleBuddy Builder** agent and type: `Build issue #NUMBER`.
3. Wait for the pull request and its checks.
4. If it has the `needs-cto` label, open a CTO chat and type **CTO inbox**.
5. Merge when the level's reviews are done.

Use **JingleBuddy Records** to update decisions or status. Use **JingleBuddy Risk and Security** for Sensitive work.

## CTO inbox
The CTO reads only open issues and pull requests labeled `needs-cto`, replies with a note of at most 10 lines, then removes the label.

The automatic label is a safety net based on file names. It can miss Sensitive work, so add the label by hand when in doubt.

## Protect main (once)
On GitHub: **Settings > Branches > Add branch ruleset** (or **Add rule**), for `main`:
- Require a pull request before merging, with 0 required approvals (you are the only account).
- Require status checks to pass, and select `checks`.
- Block force pushes and deletion.
