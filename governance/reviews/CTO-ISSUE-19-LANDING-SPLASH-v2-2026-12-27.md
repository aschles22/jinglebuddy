# CTO Recommendation v2: Landing page, final scope

- Project: JingleBuddy
- Issue / PR: https://github.com/aschles22/jinglebuddy/issues/19
- Executive role and AI provider: CTO, Claude (Anthropic)
- GitHub posting account: aschles22 (posted by Claude at the founder's request)
- Date: 2026-12-27
- Reviewed artifacts and commit: CPO and CSO Issue #19 assessments and product/design/landing-splash-v1/ at 7f9691f
- Status: APPROVED (CTO only, for the scope below). Supersedes v1 CHANGES REQUESTED.
- CEO approval: NOT REQUESTED until Aaron answers
- Evidence limitations: images were inspected, not tested in a built page or on devices. Image tool terms not verified.
- Export filename and location: governance/reviews/CTO-ISSUE-19-LANDING-SPLASH-v2-2026-12-27.md

## Executive summary

The artwork is usable for the prototype. Recommend building the two-gift landing page below.

## Artwork check

| File | Result |
| --- | --- |
| Landscape room, 1344x756 | Usable; text-free and matches the mockup. May look soft on large screens. The 2400px target is waived for the prototype only. |
| Portrait room, 756x1344 | Usable; slightly soft on high-density phones. |
| Grown-Ups and Kid Mode gifts, 768px | Good; transparent, blank tags. |
| About gift | Good; held for later. |

Test compression to WebP gave about 150 KB for one room and two gifts, within the 500 KB phone target.

## Recommendation and rationale: exact scope

1. Replace the homepage with real text over the artwork.
2. Copy:
   - Name: JingleBuddy
   - Tagline: Small missions. Big Christmas magic.
   - Headline: Make December magical. Make everyday chores an adventure.
   - Explainer: Parents assign and approve missions. Kids earn points and unlock a shared North Pole adventure.
   - Gift labels: For Grown-Ups, Kid Mode
   - Notice: Early prototype with sample data. No real sign-in, and nothing is saved.
3. For Grown-Ups goes to /parent and is primary (first, larger). Kid Mode goes to /kid.
4. No About & FAQ, /about or /login.
5. Labels sit directly below each gift so they stay readable on phones (differs from the mockup's tags).
6. Phone: one column, Grown-Ups first, portrait art. No horizontal scroll at 320px.
7. Brand colors on this page only. Fraunces for name and headline through next/font; system fonts elsewhere.
8. No animation, new packages, analytics or data collection.
9. Tests: both links, keyboard focus, 320px width, lint, types, browser tests.

## Alternatives and tradeoffs

- CPO's explainer line was not chosen: it omits the North Pole progression the CSO requires.
- Three gifts with a new About page: more scope and copy review.
- Waiting for larger art: sharper, but delays a local prototype.

## Customer and strategic impact

Clearer first impression; effect unmeasured.

## Technical impact and dependencies

Next.js Image and Link, Tailwind. No new dependency.

## Financial and operating impact

No new service or package.

## Privacy, security, legal and brand considerations

Confirm the image tool and its terms, clear the name, and regenerate larger art before any public launch. This approval does not cover deployment.

## Required changes / acceptance criteria

The scope above.

## Evidence and sources

The files listed above.

## Reviewers and next handoff

CPO and CSO remain CHANGES REQUESTED; this scope adopts their requests but they have not re-reviewed it. CSO had not seen the mockup or CPO assessment. Next: CEO approves or rejects.

## Decision record / changelog

- 2026-12-27: v2. No CEO approval implied, including by merging this file.
