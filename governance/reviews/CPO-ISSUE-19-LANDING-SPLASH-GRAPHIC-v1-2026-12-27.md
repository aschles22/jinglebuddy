# CPO Written Assessment — Issue #19: Landing Splash Graphic Display

> Editorial filename normalization: per the founder's confirmation that the mockup is JPEG/JFIF, the repository path below uses `.jpeg`; the assessment content is otherwise preserved.

- **Role:** Chief Product Officer (CPO)
- **AI Provider:** Google Gemini
- **Date:** 2026-12-27
- **Issue:** `aschles22/jinglebuddy#19` — "Landing Splash Graphic Display"
- **Reviewed Commit / Version:** `main` at commit `36053a6`
- **Artifacts Reviewed:**
  - `product/design/mockups/landing-splash-desktop-v1.jpeg` (supplied as flat `1344x756` raster image with baked-in text)
  - `product/requirements/landing-splash-v1.md`
  - `product/design/brand-guidelines.md`
  - CTO (Claude) review context as stated in the prompt (HTML page with separate text-free artwork; `/parent` and `/kid` are prototypes with no real sign-in; `/about` and `/login` do not exist)
- **Recommendation:** **CHANGES REQUESTED** (not CEO approval; do not implement until requested changes are resolved, CSO/CTO assessments are linked, and Aaron records explicit CEO approval)

---

## Executive Decisions (1–6)

### 1. Flat image, or HTML page with separate artwork?
**Decision:** **HTML page with separate, text-free artwork.**
- **Reason:** Using a flat `1344x756` raster with baked-in text breaks accessibility (screen readers cannot read headings or button labels), breaks narrow-viewport responsiveness (text shrinks or crops unpredictably), prevents crisp semantic `Link` navigation, and makes future copy edits expensive. Building the layout in real semantic HTML/Tailwind with separate, text-free illustrated artwork preserves the mid-century gouache storybook feel while keeping copy crisp, localized, accessible, and responsive.

### 2. Should *For Grown-Ups* be the most prominent choice?
**Decision:** **Yes — *For Grown-Ups* should be the primary, most prominent entry point.**
- **Reason:** JingleBuddy is a parent-first product with no child accounts and mandatory parent setup before Kid Mode makes sense. On first visit, parents need the clearest, highest-contrast path to configure missions and review approvals (`/parent`). *Kid Mode* should remain visually joyful and unmistakable for repeat shared-tablet use, and *About & FAQ* should sit as a calm, secondary trust anchor.

### 3. Kid Mode: link straight to `/kid`?
**Decision:** **Yes — link straight to `/kid` for this prototype V1, with an explicit prototype/no-auth notice.**
- **Reason:** `/login` does not exist yet, so linking to `/login?next=/kid` would create a broken route. Because the prototype uses fictional data and no real accounts, linking straight to `/kid` keeps the core demo loop testable while avoiding fake login chrome. We must clearly note that `/kid` and `/parent` are local prototype views without production authentication or authorization; when real auth ships later, the link target can switch to `/login?next=/kid`.

### 4. About & FAQ: defer, or include a minimal page?
**Decision:** **Defer `/about` and omit or visually disable the third broken link in V1.** *(Alternative if CEO prefers all 3 gifts visible: ship a minimal static `/about` page containing only the core parent-first promise, privacy boundary summary, and 3–5 FAQs—no forms, analytics, or legal claims.)*
- **Reason:** Never ship a visible gift button that dead-ends on a `404`. Deferring `/about` keeps the first graphic splash PR tightly scoped to replacing the plain-text homepage without expanding into FAQ/privacy/legal copywriting. If keeping the three-present visual composition is a hard requirement, a minimal static `/about` page is the only acceptable alternative.

### 5. Final wording for one line explaining parent-led missions
**Decision:** Use:
> **Parent-led missions for cozy December teamwork—you assign, they complete, you approve.**
- **Reason:** It states the exact core product loop in plain English, reinforces that grown-ups stay in control (parent-led, no child accounts), keeps the warm mid-century storybook tone, and avoids guilt, streaks, urgency, or Santa-surveillance language.

### 6. What the phone layout should look like
**Decision:** **Single-column vertical stack with no horizontal scrolling and no coordinate-based hotspots.**
- Order from top to bottom:
  1. Compact illustrated header band (text-free winter/hearth artwork or pine-green textured surface) with crisp HTML `JingleBuddy` wordmark, tagline (*"Small missions. Big Christmas magic."*), and the one-line parent-led missions explainer.
  2. Primary card/present: **For Grown-Ups** (full-width tactile tap target, pine green & antique gold styling, clear CTA label).
  3. Secondary card/present: **Kid Mode** (full-width tactile tap target, cranberry red & cream styling).
  4. Optional tertiary card/present: **About & FAQ** (only if a minimal static `/about` route is approved; otherwise omitted in V1).
  5. Small, readable prototype disclaimer footer noting that `/parent` and `/kid` are fictional-data prototype routes without real sign-in.
- Tap targets should be comfortable for phone thumbs and ages 4–10 (`min-height` generous, high contrast, visible keyboard focus, static fallback for `prefers-reduced-motion`).

---

## Risks
- **Artwork readiness:** Separate, text-free background and gift illustrations are not confirmed to exist yet; shipping before they are ready could leave the page looking sparse or force fallback to the flat raster.
- **Expectation gap on prototype routes:** Parents clicking **For Grown-Ups** or **Kid Mode** could assume real accounts or privacy guarantees exist if the prototype notice is missing.
- **Broken navigation risk:** Including `/about` or `/login?next=/kid` without building those routes creates immediate `404` dead ends.
- **Brand/contrast drift:** Existing global Tailwind tokens may differ from the draft brand palette (`#1E4D3B`, `#A62C2B`, `#F5EFE1`, `#C8A24A`, `#2C221B`), risking low contrast or visual mismatch.

---

## Requested Changes
1. **Mandate HTML + text-free artwork:** Update `landing-splash-v1.md` to explicitly reject using the flat `1344x756` JPEG with baked-in text as the rendered interactive page; require separate text-free raster assets with semantic HTML copy and Next.js `Link` controls.
2. **Set hierarchy & explainer copy:** Specify **For Grown-Ups** as the primary prominent entry point and add the one-line explainer: *"Parent-led missions for cozy December teamwork—you assign, they complete, you approve."*
3. **Resolve routes explicitly:**
   - **Kid Mode:** Link to `/kid` for V1 prototype (with a visible no-auth/prototype disclaimer), deferring `/login?next=/kid` until auth exists.
   - **About & FAQ:** Either defer/omit the link for V1 or explicitly approve a minimal static `/about` route in the same scope.
4. **Lock phone layout rules:** Add the single-column vertical stack order, full-width tap targets, zero horizontal overflow, and `prefers-reduced-motion` acceptance criteria.
5. **Align governance:** Keep Issue #19 open and wait for written CSO/CTO assessments and explicit CEO/Aaron approval before implementation.

---

## What I Could Not Verify
- I could not inspect the live GitHub repository state, git diff, or commit `36053a6` directly beyond the attached files and prompt context.
- I could not verify the actual file contents or visual rendering of the `1344x756` mockup JPEG beyond the described dimensions, flat composition, and previously shared desktop mockup context.
- I could not verify existing Tailwind global tokens, Next.js route implementations (`/parent`, `/kid`), automated test results, or external CSO/CTO review status on Issue #19.
- I could not verify whether separate, text-free illustrated assets already exist locally or need to be generated/exported.

---

*Note: This document is a CPO written assessment recommending **CHANGES REQUESTED**. It is **not** CEO approval and does not authorize implementation.*