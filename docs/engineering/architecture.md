# Architecture notes (ENG-001)

- Next.js App Router, TypeScript and Tailwind CSS. Routes: `/`, `/parent`, `/kid`.
- Fictional data lives in `lib/`. No database, sign-in, analytics or environment variables yet. If one is needed, keep values in an untracked `.env.local`.
- System fonts only, so pages load no third-party font files.
- Mission rules are pure functions in `lib/mission-loop.ts`, following spec v0.2. State is in memory and resets on refresh.
- The parent PIN (1234) is a visible prototype screen gate.
- Role checks model the rules in the browser. Nothing here is production security.
