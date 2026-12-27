# Architecture notes (ENG-001)

- Next.js App Router, TypeScript and Tailwind CSS. Routes: `/`, `/parent`, `/kid`.
- Fictional data lives in `lib/`. No database, sign-in, analytics or environment variables yet. If one is needed, keep values in an untracked `.env.local`.
- System fonts only, so pages load no third-party font files.
- Mission rules are deliberately absent until the PROD-001 spec is revised and approved.
- The Parent Dashboard is not protected. Nothing here is production security.
