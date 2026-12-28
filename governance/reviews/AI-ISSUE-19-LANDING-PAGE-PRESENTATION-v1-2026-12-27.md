# Recommendation: Human-Centered Landing Page Presentation

- Project: JingleBuddy
- Issue / PR: [Issue #19 — Landing Splash Graphic Display](https://github.com/aschles22/jinglebuddy/issues/19); [PR #20](https://github.com/aschles22/jinglebuddy/pull/20)
- Executive role and AI provider: AI assistant; this is not a CPO, CSO, or CTO assessment
- GitHub posting account: NOT POSTED
- Date: 2026-12-27
- Reviewed artifacts and commit SHAs: `app/page.tsx` at base commit `19c99115dbf95d31f09ce88ef4ecf86bdf579371`; JPEG mockup at PR branch commit `5a892c9e282572568a751c6c4d53f5cdf9f591c5`; earlier proposed design spec `product/requirements/landing-splash-v1.md`
- Status: PROPOSED — requires CPO, CSO, and CTO review
- CEO approval: NOT REQUESTED
- Evidence limitations: The current homepage and asset were inspected, but no executive assessment, usability test, or approved visual decision exists.
- Export filename and location: `governance/reviews/AI-ISSUE-19-LANDING-PAGE-PRESENTATION-v1-2026-12-27.md`

## Executive summary

The current root page is text-only and does not load the mockup. A GitHub `blob` URL is a repository-viewing link, not a local Next.js asset reference. The founder clarified that the supplied artwork is JPEG/JFIF; its canonical repository filename is `product/design/mockups/landing-splash-desktop-v1.jpeg`.

Recommend using the artwork as a prominent visual anchor while keeping the page title, explanation, and entry points as responsive semantic HTML. Avoid making a flattened image the only page content or using fixed-coordinate clickable hotspots. This is a proposed direction for executive review, not authorization to modify the homepage.

## Recommendation and rationale

1. Use the local JPEG asset in the Next.js app after the asset rename in PR #20 is merged. Do not hotlink GitHub's `blob/main` URL from the running page.
2. Treat the mockup as visual artwork, not as the page's only text or interaction layer. Keep the JingleBuddy heading, short purpose statement, and navigation labels available as real HTML.
3. Keep navigation as semantic links with visible text and focus styles. Do not put small fixed-position hotspots over the raster; reflow the links into a clear layout on narrow screens.
4. Keep the parent entry point clear and first in reading/focus order. Do not add unapproved sign-in, analytics, waitlist, or tracking flows.
5. Ask the CTO to select the installed Next.js version's supported local asset approach before implementation. Do not add a package without a documented technical need.

The CPO should decide whether an image-first hero plus separate links best matches the intended user journey, or whether the raster should be reference-only and the page should recreate the scene with approved assets. That product choice is unresolved.

## Alternatives and tradeoffs

- **Render the full JPEG as the whole homepage:** Fastest path to visual similarity, but text embedded in the image is not reliably accessible, responsive cropping can hide content, and the image cannot provide robust navigation.
- **Use the JPEG as a responsive hero with HTML content and links:** Preserves the supplied visual while making core copy and navigation operable; may visually duplicate words already baked into the image and needs deliberate layout review.
- **Use the JPEG only as design reference and build the composition from separate components/assets:** Offers the best responsive and accessible control, but may require artwork not currently documented and more design/engineering effort.

## Customer and strategic impact

The intended audience is parents and families. A clear visual hierarchy and understandable choices may help visitors understand the product, but no acquisition, conversion, or usability outcome is established. Keep the parent-first purpose explicit and avoid coercive or surveillance-themed copy.

## Technical impact and dependencies

- Current route: `app/page.tsx`; it currently renders text and links but no mockup.
- Existing stack: Next.js App Router, React, TypeScript, and Tailwind CSS.
- Asset: `product/design/mockups/landing-splash-desktop-v1.jpeg`, JPEG/JFIF, 1344 × 756.
- Runtime asset serving/import strategy must be confirmed against the installed Next.js documentation before coding.
- The previous Landing Splash specification leaves `/kid` versus `/login?next=/kid` and `/about` unresolved. Do not silently add missing routes or represent prototype routes as production-ready.
- No new package, remote font, API, or external image host is proposed.

## Financial and operating impact

No service, vendor, or package cost is identified in the reviewed scope. Engineering effort is unknown. No spending is authorized.

## Privacy, security, legal, and brand considerations

No child data, authentication, persistence, analytics, or external processing is needed to render a static local asset. Preserve the boundary between prototype routes and production authorization. The working brand remains uncleared; this recommendation does not claim legal clearance.

## Required changes / acceptance criteria

Before implementation:

- CPO, CSO, and CTO provide written assessments on Issue #19 or linked versioned artifacts.
- The approved design states whether the JPEG is displayed directly or used as reference artwork.
- The approved layout specifies responsive behavior, semantic copy and link order, image alternative-text treatment, contrast, keyboard focus, and reduced-motion behavior.
- Route destinations and any parent gate are resolved without implying production authentication.
- Aaron records explicit CEO approval for the exact reviewed scope and artifact version.

After authorization, verify:

- The local page loads the approved JPEG successfully without requesting GitHub.
- At phone, tablet, and desktop sizes, the visual and all actions remain visible and usable without horizontal scrolling or clipped content.
- The heading and navigation labels are real text; all actions work by keyboard and have visible focus.
- The artwork has an appropriate text alternative, or is marked decorative when equivalent content is presented in nearby HTML.
- Any motion respects `prefers-reduced-motion`.
- Relevant lint, typecheck, and focused browser checks pass.

## Evidence and sources

- Current homepage: [`app/page.tsx`](../../app/page.tsx)
- JPEG mockup: [`landing-splash-desktop-v1.jpeg`](../../product/design/mockups/landing-splash-desktop-v1.jpeg)
- Earlier proposed design requirements: [`landing-splash-v1.md`](../../product/requirements/landing-splash-v1.md)
- Draft brand guidance: [`brand-guidelines.md`](../../product/design/brand-guidelines.md)
- Current review request: [Issue #19](https://github.com/aschles22/jinglebuddy/issues/19)
- Related closed request: [Issue #10](https://github.com/aschles22/jinglebuddy/issues/10); administrative closure only, not feature approval
- Asset rename and handoff: [PR #20](https://github.com/aschles22/jinglebuddy/pull/20), open and unmerged

## Reviewers and next handoff

- CPO / Gemini: PENDING — review UX, responsive hierarchy, and product consistency.
- CSO / Microsoft Copilot: PENDING — review parent-first positioning and business-plan alignment.
- CTO / Claude: PENDING — review local asset handling, routing, accessibility, and feasibility.
- CEO / Aaron: NOT REQUESTED — explicit approval is required after the written reviews.

No provider is represented as connected or as having reviewed this recommendation. The request and statuses are tracked in Issue #19.

## Decision record / changelog

- 2026-12-27: Proposed a responsive, semantic landing presentation using the supplied JPEG as visual artwork; no executive assessment or CEO approval implied.

## Artifact handoff

- Filename and location: `governance/reviews/AI-ISSUE-19-LANDING-PAGE-PRESENTATION-v1-2026-12-27.md`
- Related Issue / PR: [Issue #19](https://github.com/aschles22/jinglebuddy/issues/19); [PR #20](https://github.com/aschles22/jinglebuddy/pull/20)
- Review status: PROPOSED; CPO, CSO, CTO PENDING; CEO NOT REQUESTED
- Next owner: Founder / review coordinator to provide the proposal for executive assessment
