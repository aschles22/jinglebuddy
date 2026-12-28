# Local CSO Review Tasks

Tracked in [Issue #17](https://github.com/aschles22/jinglebuddy/issues/17).

The workspace tasks provide a **manual, one-recommendation local target selection**:

1. `CSO: Show Status` displays the target for the next recommendation.
2. `CSO: Switch to Grok` stores a local one-task override and requires a reason.
3. `CSO: Switch to Copilot` selects the default for the next recommendation.
4. `CSO: New Recommendation` creates a Markdown scaffold under `governance/reviews/` and consumes the selection, returning the next task to the Copilot default.

The official CSO designation remains Microsoft Copilot as documented in `AGENTS.md`. A local Grok selection does not change that designation, authenticate either provider, submit a request, or claim that a provider reviewed the generated file. Deliver the scaffold to a reviewer manually and record identity, provider attribution, posting account, reviewed artifacts, and commit SHAs separately.

No token usage or provider availability is measured. The switch reason is operator-entered context only; use no credentials, secrets, or child data. Automatic fallback, provider API calls, and token telemetry are out of scope and require separate design and approval.

The one-task selection is stored with restrictive file permissions in the repository's `.git` directory, not in tracked files. The generated Markdown scaffold is a normal repository artifact and refuses to overwrite an existing file.

Run the tasks from VS Code's **Tasks: Run Task** command. The shell scripts require Bash and Git.
