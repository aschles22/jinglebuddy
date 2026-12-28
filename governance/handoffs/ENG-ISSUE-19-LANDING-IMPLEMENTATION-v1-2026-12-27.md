# Implementation handoff: Landing page (Issue #19)

- Project: JingleBuddy
- Issue / PR: https://github.com/aschles22/jinglebuddy/issues/19
- Executive role and AI provider: CTO, Claude (Anthropic)
- GitHub posting account: aschles22 (prepared by Claude at the founder's request)
- Date: 2026-12-27
- Reviewed artifacts and commit SHAs: CTO v2 recommendation and artwork at d7426da
- Status: APPROVED for implementation
- CEO approval: APPROVED (Aaron, 2026-12-27; recorded in DEC-002)
- Evidence limitations: nothing built or device tested; image tool terms unverified.
- Export filename and location: governance/handoffs/ENG-ISSUE-19-LANDING-IMPLEMENTATION-v1-2026-12-27.md

## Executive summary
Replace the homepage with the approved two-gift landing page. Prototype only; no deployment.

## Recommendation and rationale
Real text over text-free artwork, so it is readable on phones and by screen readers.

## Exact scope
Copy, word for word:

| Element | Text |
| --- | --- |
| h1 | JingleBuddy |
| Tagline | Small missions. Big Christmas magic. |
| Headline | Make December magical. Make everyday chores an adventure. |
| Explainer | Parents assign and approve missions. Kids earn points and unlock a shared North Pole adventure. |
| Link 1 | For Grown-Ups (to /parent) |
| Link 2 | Kid Mode (to /kid) |
| Notice | Early prototype with sample data. No real sign-in, and nothing is saved. |

- For Grown-Ups comes first in reading and focus order and is visibly larger.
- Each link is one Next.js Link wrapping the gift image (alt="") and a visible label directly below it (at least 18px, on a cream background).
- No About & FAQ, /about, /login, animation, analytics, new packages or data collection.

## Technical impact and dependencies
- Read node_modules/next/dist/docs/app/getting-started/images.md and fonts.md first, plus the next/image API reference.
- Source art: product/design/landing-splash-v1/. Copy room-landscape.jpeg, room-portrait.jpeg, gift-grown-ups.png and gift-kid-mode.png to public/landing/. Keep the originals unchanged.
- Use next/image. For portrait versus landscape use getImageProps with a picture element, so only one room image downloads.
- Fraunces through next/font/google for the h1 and headline only; system fonts elsewhere.
- Add page-specific colour tokens without changing existing ones: pine #1E4D3B, cranberry #A62C2B, cream #F5EFE1, gold #C8A24A, ink #2C221B.
- Keep app/page.tsx a server component. A components/landing-splash.tsx file is fine.
- Phone: one column, portrait art. No horizontal scroll at 320px. Text stays readable over the art.
- The mockup (product/design/mockups/) is the visual reference, not a page asset.

## Alternatives and tradeoffs
Flat image: rejected (unreadable and inaccessible). About page: deferred.

## Customer and strategic impact
Clearer first impression; unmeasured.

## Financial and operating impact
No new service or package.

## Privacy, security, legal and brand considerations
Static page, no child data. Image terms and name clearance are needed before public launch.

## Required changes / acceptance criteria
- [ ] Copy and links match the table; both links work by keyboard with visible focus.
- [ ] No horizontal scroll at 320px; checked at phone and desktop sizes.
- [ ] tests/e2e/smoke.spec.ts uses the new link name "For Grown-Ups". "Kid Mode" must stay the exact accessible name (the mission-loop test relies on it).
- [ ] Add a browser test for the 320px width and the absence of an About link.
- [ ] npm run lint, npm run typecheck, npm test and npm run test:e2e pass.
- [ ] README and AGENTS.md section 13 (PROD-019) updated.

## Evidence and sources
governance/reviews/CTO-ISSUE-19-LANDING-SPLASH-v2-2026-12-27.md; decision register DEC-002.

## Reviewers and next handoff
Implementer: VS Code agent, on a branch, opening a PR. Then CTO review, then founder merge. CPO and CSO did not re-review the final scope.

## Decision record / changelog
- 2026-12-27: v1 handoff created after CEO approval.
