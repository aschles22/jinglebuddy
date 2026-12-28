# CTO Recommendation: Landing page graphic

- Project: JingleBuddy
- Issue / PR: https://github.com/aschles22/jinglebuddy/issues/19
- Executive role and AI provider: CTO, Claude (Anthropic)
- GitHub posting account: aschles22 (posted by Claude at the founder's request)
- Date: 2026-12-27
- Reviewed artifacts and commit SHAs: landing-splash-v1.md, brand-guidelines.md and landing-splash-desktop-v1.jpeg at 1da7557
- Status: CHANGES REQUESTED
- CEO approval: NOT REQUESTED
- Evidence limitations: desktop mockup only. Nothing was built or tested on devices. Image licensing not checked.
- Export filename and location: governance/reviews/CTO-ISSUE-19-LANDING-SPLASH-v1-2026-12-27.md

## Executive summary

The art direction works and needs no new dependency. Do not ship the flat JPEG as the page: build it in HTML with separate, text-free artwork.

## Recommendation and rationale

- The wordmark, tagline, invitation and all three labels are baked into the picture. They would shrink to unreadable sizes on phones, be invisible to screen readers and be duplicated by any live text.
- The file is 1344x756 and about 800 KB, so it will look soft on large or high-density screens.
- Keep text and links in HTML. Put artwork behind and beside them, served with `next/image`.
- Link Grown-Ups to `/parent` (which already has the prototype PIN screen) and Kid Mode to `/kid`. Leave out About & FAQ until `/about` exists.
- Fonts such as Fraunces and Nunito can be used through `next/font`, which self-hosts them, so visitors' browsers make no request to Google.

## Alternatives and tradeoffs

- Flat image with clickable hotspots: fastest, but fails on phones and for accessibility.
- CSS-only page: light and sharp, but loses most of the storybook warmth.

## Customer and strategic impact

A warmer first impression is likely but unmeasured. The CSO assessment's request for one line explaining parent-led missions is technically trivial.

## Technical impact and dependencies

Needs from design:

1. Background room with no text or gifts: landscape at least 2400 px wide, plus a portrait crop for phones.
2. Three gifts as separate transparent images, at least 600 px square, with blank or no tags.
3. Source files in `product/design/`; optimized copies go in `public/`.

Target under 500 KB downloaded on a phone. The app's colour tokens differ from the brand guidelines; adopt the guideline values when building.

## Financial and operating impact

No new package or service proposed. Image-generation costs, if any, are unknown.

## Privacy, security, legal and brand considerations

Record which tool made each image and its terms of use before public release. The JingleBuddy name is not cleared, so avoid baking it into artwork.

## Required changes / acceptance criteria

- All meaningful text is HTML; each entry point is a real link with visible focus.
- No horizontal scroll at 320 px width; reading order is the same at every width.
- Decorative art has empty alternative text; motion respects reduced-motion.

## Evidence and sources

The repository files listed above; Next.js bundled docs for fonts and images.

## Reviewers and next handoff

CPO (Gemini): pending. CSO: earlier assessment on #10. CEO: decision after CPO review. Next action: design agent produces the text-free artwork.

## Decision record / changelog

- 2026-12-27: v1. Recorded under DEC-002. No approval implied.
