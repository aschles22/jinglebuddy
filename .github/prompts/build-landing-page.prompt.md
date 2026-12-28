---
description: Build the approved JingleBuddy landing page (issue #19)
---
Implement governance/handoffs/ENG-ISSUE-19-LANDING-IMPLEMENTATION-v1-2026-12-27.md exactly.

1. Read AGENTS.md, then the handoff. Confirm DEC-002 shows CEO approval; stop if it does not.
2. Start from an up-to-date main on a new branch: feat/landing-page-19.
3. Read the Next.js docs the handoff names before writing code.
4. Build only the listed scope. If something is unclear or cannot be done, ask me instead of choosing.
5. Run npm run lint, npm run typecheck, npm test and npm run test:e2e. Report real results. If browsers are missing, run: npx playwright install chromium
6. Look at the page at desktop and 320px widths, or ask me to and tell me what to check.
7. Commit, push and open a pull request that says "Refs #19", using the repository template. State which AI wrote the code. Do not merge or deploy.
