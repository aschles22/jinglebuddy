# Landing Splash V1 — Proposed Product Specification

> **Superseded (2026-12-27):** the CEO approved a narrower two-gift scope. Build from the [implementation handoff](../../governance/handoffs/ENG-ISSUE-19-LANDING-IMPLEMENTATION-v1-2026-12-27.md), not this proposal.

- **Status:** PROPOSED — CPO/Gemini is PENDING attribution confirmation; CSO is CHANGES REQUESTED based on a user-provided, self-identified assessment; CTO is PENDING; CEO approval is NOT REQUESTED.
- **Related issue:** [#10 — Landing Splash V1: Executive Review and Implementation](https://github.com/aschles22/jinglebuddy/issues/10)
- **Design reference:** [Desktop mockup](../design/mockups/landing-splash-desktop-v1.jpeg)
- **Visual guidance:** [Brand guidelines](../design/brand-guidelines.md)
- **Decision record:** [DEC-002](../../governance/decision-register.md#dec-002--propose-landing-splash-v1)
- **Executive Review Request:** [PROD-LANDING-SPLASH-v1 handoff](../../governance/handoffs/PROD-LANDING-SPLASH-v1-handoff.md)
- **CSO review packet:** [CSO-LANDING-SPLASH-v1-review-packet.md](../../governance/handoffs/CSO-LANDING-SPLASH-v1-review-packet.md)
- **CSO assessment:** [CSO-LANDING-SPLASH-v1-assessment.md](../../governance/handoffs/CSO-LANDING-SPLASH-v1-assessment.md)

This specification describes a proposed landing page. It does not approve the design, settle the open route decisions, authorize implementation, or claim that the prototype is production-ready.

## Purpose and scope

Present JingleBuddy's parent-first Christmas family adventure and offer three clear entry points corresponding to the presents in the desktop mockup. The page replaces the current minimal prototype homepage only after the required reviews and CEO approval.

The page is a navigation surface, not an authentication, onboarding, marketing-capture, or product-flow implementation.

## Visual design requirements

Derived from the mockup and draft brand guidelines:

- Use a warm, illustrated Christmas interior with a central pine-green chalkboard, winter window, decorated tree, fireplace, and wooden foreground.
- Present the JingleBuddy wordmark and the existing tagline, “Small missions. Big Christmas magic.” The mockup also includes the invitation, “Choose your gift to enter the North Pole.”
- Center the page around three prominent, tactile gift-shaped entry points:
  - pine-green gift for **For Grown-Ups**;
  - cranberry-red gift for **Kid Mode**;
  - kraft-paper/plaid gift for **About & FAQ**.
- Follow the draft palette and storybook direction: pine green, cranberry red, warm cream, antique gold, warm wood, and espresso ink; illustrated/gouache textures rather than a flat corporate interface.
- Preserve legible, live text for the wordmark, tagline, invitation, and entry-point labels. Do not rely on text baked into an image as the only accessible or interactive label.
- Keep copy welcoming and parent-first. Do not introduce Santa-surveillance, coercive, urgency, pricing, or unsupported product claims.
- Use existing system fonts unless a reviewed requirement justifies a change. Do not load third-party fonts as part of this proposal.

The supplied mockup is a single raster composition. It does not establish that separate, reusable gift or room illustrations exist. Artwork reuse, responsive cropping, and whether to recreate the composition from other assets remain subject to CTO review.

## Entry points and destination status

| Mockup label | Intended destination from project materials | Current application status | Unresolved question |
| --- | --- | --- | --- |
| For Grown-Ups | `/parent` | Route exists as a fictional-data prototype. | Does the landing link go directly to the prototype dashboard, or should a parent sign-in route be designed first? |
| Kid Mode | `/login?next=/kid` **or** `/kid`, as listed in the brand guidelines | `/kid` exists; `/login` does not. | Which destination and parent-gating experience are intended? Existing UI gates do not provide production authorization. |
| About & FAQ | `/about`, as listed in the brand guidelines | Route does not exist. | Is `/about` included in this work, or should the entry point be deferred or replaced? |

Do not silently select among the alternatives. Final destinations must be approved before links are implemented. Do not imply that prototype routes provide production authentication or authorization.

## Responsive behavior

- Adapt the composition from the wide desktop reference to narrow phone and tablet screens without horizontal scrolling or clipped controls.
- Keep the wordmark, tagline, invitation, and all three entry points visible and understandable at narrow widths.
- Reflow the entry points into a readable, operable layout when the desktop three-across composition no longer fits; do not rely on tiny, coordinate-positioned hotspots over the mockup image.
- Maintain readable text, comfortable touch areas, clear visual hierarchy, and the same navigation order at every viewport.
- Avoid making a fixed-height background image the only way to access content.

Exact breakpoint values, artwork crops, and mobile-specific illustration treatment are implementation details for CTO review; the mockup defines desktop only.

## Accessibility requirements

- Use a single page-level heading and semantic navigation/links with descriptive accessible names.
- All entry points must be operable by keyboard, have visible focus, and expose their destination/name to assistive technology.
- Keep the essential text and links as HTML, not image-only content. Treat purely decorative artwork as decorative; provide appropriate alternative text if artwork conveys information not present in the page text.
- Maintain readable contrast for copy and controls against their surfaces, following the brand guidance and targeting WCAG-aware implementation.
- Respect `prefers-reduced-motion`; ambient motion is not required by the mockup and must not be added without review.
- Preserve usable content order and focus order when the layout reflows.

## Component architecture recommendation

- Keep `app/page.tsx` as a small App Router page and use a server-rendered page; no client-side state is needed for static navigation.
- Put reusable presentation in a focused component such as `components/landing-splash.tsx`. Keep the three entry links as semantic Next.js `Link` elements, with a small shared entry-point component only if it improves clarity.
- Use Tailwind CSS already present in the application for responsive layout, colors, focus states, and reduced-motion variants. Reuse existing palette tokens only where they match the approved brand colors; current global tokens differ from the draft brand palette and need CTO review before global changes.
- Do not add a motion, icon, UI, font, or image-processing package for this page without a documented technical justification and CTO review.
- Decide whether the supplied raster is reference-only or production artwork before implementation. If it is reused, use a Next.js-supported image approach and keep interactive controls and accessible text separate from the image.

## Missing routes and dependencies

- **Missing routes:** `/login` and `/about` are not present in the current route inventory. `/parent` and `/kid` exist, but are prototype routes.
- **Authentication / authorization:** No real sign-in or server-side authorization exists. Adding either is outside this splash proposal and requires separate design and review.
- **Artwork:** Only the desktop raster mockup is identified; no responsive or layered source artwork is documented.
- **Package dependencies:** None proposed. Next.js, React, TypeScript, and Tailwind CSS are already used.
- **Product dependency:** CPO must resolve intended route behavior; CSO must review the positioning; CTO must review asset and route feasibility; CEO approval is required before implementation.

## Acceptance criteria

These criteria apply to the approved implementation; none are claimed complete by this proposal.

1. The landing page reflects the approved storybook visual direction and presents the wordmark, tagline, invitation, and three approved entry points.
2. Each entry point links to its explicitly approved destination; no missing route or prototype gate is represented as production-ready.
3. The layout reflows at narrow and wide viewport sizes without horizontal scrolling, clipped content, or image-positioned interaction hotspots.
4. All meaningful copy and links are real, accessible HTML; links are keyboard-operable, visibly focused, and have descriptive accessible names.
5. Text and controls use reviewed colors with readable contrast; any motion respects reduced-motion preferences.
6. The implementation adds no dependency unless the CTO-approved technical rationale is documented.
7. Targeted lint and typecheck pass, and responsive/keyboard behavior is verified with focused tests or documented manual checks.
8. CPO, CSO, and CTO written reviews are recorded, and CEO approval of scope is explicit before implementation starts.

## Explicitly deferred

Unless separately specified and approved, this work does not include:

- implementing the splash page or replacing the current homepage;
- building `/login`, authentication, account recovery, or production authorization;
- building `/about` or writing FAQ/privacy/legal content;
- waitlist/email capture, analytics, SEO campaign pages, or other acquisition integrations;
- changes to parent dashboard, Kid Mode, mission-loop behavior, household data, or persistence;
- new animations, audio, font services, generated artwork, or third-party UI dependencies;
- production-readiness, legal-compliance, trademark, or launch claims.

## Review questions

- **CPO / Gemini — PENDING attribution confirmation:** A CPO-labeled changes-requested comment is recorded on [issue #10](https://github.com/aschles22/jinglebuddy/issues/10#issuecomment-8134111881), posted by @aschles22; external Gemini attribution is not independently verified.
- **CSO / Microsoft Copilot — CHANGES REQUESTED:** A user-provided assessment self-identifying Microsoft 365 Copilot as reviewer recommends changes; provider attribution and direct inspection of the full specification/mockup are unverified. See the [assessment record](../../governance/handoffs/CSO-LANDING-SPLASH-v1-assessment.md).
- **CTO / Claude — PENDING:** Architecture, routing, and implementation feasibility. No assessment received.
- **Founder / CEO — NOT REQUESTED:** Final approval is required after executive reviews. No CEO decision has been recorded.
