# Executive Review Request: Issue #19 — Landing Splash Graphic Display

- Project: JingleBuddy
- Related GitHub Issue: [#19 — Landing Splash Graphic Display - Executive Review](https://github.com/aschles22/jinglebuddy/issues/19)
- Related issue: [#10 — Landing Splash V1 - Executive Review and Implementation](https://github.com/aschles22/jinglebuddy/issues/10), closed at the founder's request without approving implementation
- Proposed decision: Determine the minimal, accessible, responsive implementation scope for displaying the supplied landing graphic at `/`; this request does not authorize implementation.
- Request owner: Founder / CEO (Aaron); review coordination pending
- Reviewed artifacts and commit: `app/page.tsx`, the JPEG mockup now named `product/design/mockups/landing-splash-desktop-v1.jpeg`, `product/requirements/landing-splash-v1.md`, and `product/design/brand-guidelines.md`; homepage inspection at `origin/main` commit `19c99115dbf95d31f09ce88ef4ecf86bdf579371`
- Current overall status: PROPOSED; implementation BLOCKED pending written reviews and explicit CEO approval
- Export filename and location: `governance/handoffs/PROD-ISSUE-19-LANDING-SPLASH-GRAPHIC-v1-2026-12-27.md`
- Evidence limitations: This handoff is not an executive assessment. A founder-posted CTO assessment self-identifies Claude; provider attribution is self-reported and not independently verified. No CEO approval is recorded.

## Context and observed behavior

The founder reported that `http://localhost:3000/` does not show the supplied JPEG mockup, now named `product/design/mockups/landing-splash-desktop-v1.jpeg`.

Inspection at the reviewed commit found:

- The root route responds, but its HTML does not reference the mockup.
- `app/page.tsx` currently renders text and navigation links only.
- No `public/` directory is present.
- The founder clarified that the former misleading suffix was intentional; the source is JPEG/JFIF data at 1344 × 756 and is now named with the `.jpeg` extension.

These observations explain why the current homepage does not display the image. They do not decide whether publishing the raster directly is the right product implementation.

## Proposed decision

The CPO, CSO, and CTO should assess whether the appropriate response is:

1. Displaying the supplied raster as a static visual; or
2. Implementing an accessible, responsive landing composition that uses the mockup as visual guidance while keeping text and navigation as semantic HTML.

The asset format is confirmed as JPEG/JFIF and its repository filename is corrected to `.jpeg`. Review whether and how it should be used, and resolve route behavior as part of the recommendation. Do not assume that a flattened image alone satisfies accessibility or navigation requirements. This review request does not approve a landing splash or authorize code changes.

## Executive review queue

Reviewers are identified by assigned role/provider only. The issue records a request; it does not verify that an external provider received or began the review.

### CPO / Gemini

- Review responsibility: Parent-first UX, whether raster-only display is appropriate, accessibility, navigation, and consistency with product requirements.
- Reviewer identity: NOT VERIFIED
- Provider attribution: UNVERIFIED
- GitHub posting account: NOT POSTED
- Approval status: PENDING
- Assignment/connection evidence: Request recorded on Issue #19; provider delivery is not verified.
- Written assessment: Not received.
- Reviewed artifact/version: Issue #19 and linked artifacts; exact assessment version pending.
- Recommendation and rationale: Pending actual written assessment.
- Findings, risks, dependencies, and requested changes: Pending actual written assessment.
- Decision evidence: None.

### CSO / Microsoft Copilot

- Review responsibility: Positioning and alignment with the parent-first strategy; do not claim acquisition or conversion outcomes without evidence.
- Reviewer identity: NOT VERIFIED
- Provider attribution: UNVERIFIED
- GitHub posting account: NOT POSTED
- Approval status: PENDING
- Assignment/connection evidence: Request recorded on Issue #19; provider delivery is not verified.
- Written assessment: Not received.
- Reviewed artifact/version: Issue #19 and linked artifacts; exact assessment version pending.
- Recommendation and rationale: Pending actual written assessment.
- Findings, risks, dependencies, and requested changes: Pending actual written assessment.
- Decision evidence: None.

### CTO / Claude

- Review responsibility: Next.js asset handling for the JPEG/JFIF mockup, responsive implementation, accessibility, routes, and dependency implications.
- Reviewer identity: Claude / CTO, as self-identified in the founder-posted assessment.
- Provider attribution: Self-reported; not independently verified.
- GitHub posting account: `aschles22` (founder-posted comment; not represented as the reviewer account).
- Approval status: CHANGES REQUESTED.
- Assignment/connection evidence: Written assessment linked from Issue #19 and included in merged PR #22; provider delivery is not independently verified.
- Written assessment: [CTO-ISSUE-19-LANDING-SPLASH-v1-2026-12-27.md](../reviews/CTO-ISSUE-19-LANDING-SPLASH-v1-2026-12-27.md).
- Reviewed artifact/version: Landing Splash specification, brand guidelines, and JPEG mockup at commit `1da7557`; see the assessment for its scope and limitations.
- Recommendation and rationale: Build the experience in HTML with separate, text-free artwork rather than shipping the flat JPEG as the page; the image's embedded text is not responsive or accessible as page content.
- Findings, risks, dependencies, and requested changes: Obtain separate text-free artwork for the room and gifts, including a phone crop; keep meaningful text and links in HTML. Image licensing and device behavior were not verified.
- Decision evidence: Founder-posted Issue #19 assessment comment and linked assessment artifact; PR #22 merged the written assessment, not splash implementation or CEO approval.

## Business justification

The homepage currently does not show the supplied visual. A reviewed presentation may better communicate the proposed JingleBuddy experience, but customer, acquisition, and conversion impact are unvalidated.

## Technical considerations and dependencies

- The existing stack is Next.js App Router, React, TypeScript, and Tailwind CSS.
- The root page does not currently reference the artwork, and there is no `public/` directory.
- The CTO assessment recommends against using the flat JPEG as the page and requests separate, text-free artwork; the requested design assets are not yet documented as available.
- The CPO should assess whether a static image is adequate or whether the landing experience requires semantic text and links.
- Existing route, parent-gating, and `/about` questions in the earlier proposed specification remain unresolved; this request does not settle them.
- No additional package is proposed.

## Financial considerations

No service or package cost is proposed. Engineering effort and business impact are unknown. No spending is authorized.

## Privacy, security, legal, and brand considerations

No child data, authentication, persistence, analytics, or external processing is needed for the review. Keep the existing prototype routes clearly distinguished from production authorization. No legal, brand-clearance, or production-readiness conclusion is made.

## Acceptance criteria

- CPO and CSO provide written assessments that identify reviewer identity, role, date, reviewed artifact/version, recommendation, rationale/evidence, risks, requested changes, and this Issue #19.
- CTO's written assessment is received and recorded as CHANGES REQUESTED with its attribution caveat; the requested separate artwork and HTML-first direction are dispositioned.
- The selected scope explicitly distinguishes displaying a flat raster from implementing a responsive semantic landing page.
- Asset format, file extension, and serving/import approach are resolved.
- If served by the app, the JPEG file is returned with an appropriate image content type.
- Responsive layout, keyboard operation, accessible text/alternative text, contrast, and reduced-motion requirements are explicit.
- Any route or interaction behavior is explicit; missing routes and prototype routes are not represented as production-ready.
- Aaron's CEO decision is explicitly recorded after required assessments and before implementation.
- Following authorization, the homepage displays the approved visual at supported sizes without image-only interactive controls, and relevant checks pass.

## Financial, privacy, and approval status

- Financial impact: No service or package cost identified in reviewed scope; implementation effort is unknown.
- Privacy/security impact: No impact identified in reviewed scope beyond preserving existing prototype/authentication caveats.
- CPO / Gemini: PENDING.
- CSO / Microsoft Copilot: PENDING.
- CTO / Claude: CHANGES REQUESTED (founder-posted, self-attributed assessment; see linked artifact).
- CEO / Aaron: NOT REQUESTED.

## Closure readiness

**Not ready to close as completed.** The CPO and CSO assessments are still PENDING; the CTO assessment is CHANGES REQUESTED and its HTML-first direction and separate text-free artwork remain to be dispositioned; CEO approval is NOT REQUESTED. Closing the issue as complete now would imply completion of unresolved review work.

The founder may choose to close the issue administratively if the proposal is withdrawn. Such closure must not be recorded as approval, rejection by an executive, or completion of the outstanding assessments. Preserve the current outcomes and reopen or create a new issue if the work resumes.

## CEO approval

- Status: NOT REQUESTED.
- Decision and evidence: None. Closing Issue #10 was administrative and did not approve or reject the splash. No approval is inferred from Issue #19 or this handoff.

## Next accountable owner

- Owner: Founder / review coordinator.
- Requested action: Obtain CPO and CSO written assessments, disposition the CTO's requested changes, then request the CEO decision; preserve each outcome on Issue #19 or in a linked versioned artifact.
- Completion condition: Required assessments are recorded and the CEO explicitly decides before approval-gated implementation begins.

## Decision record / changelog

- 2026-12-27: Draft review handoff prepared from the reported localhost behavior and repository inspection. No executive assessment or CEO approval is implied.
- 2026-12-27: Founder clarified the asset is JPEG/JFIF and that the former suffix was intentionally misleading. Renamed the asset to `.jpeg` and corrected active repository references; historical comments are preserved with a correction note.
- 2026-12-27: Recorded the founder-posted CTO assessment as CHANGES REQUESTED, with self-reported provider attribution; linked the assessment and PR #22. CPO and CSO remain PENDING; CEO approval remains NOT REQUESTED.

## Artifact handoff

- Export filename and location: `governance/handoffs/PROD-ISSUE-19-LANDING-SPLASH-GRAPHIC-v1-2026-12-27.md`
- Related Issue / PR: [Issue #19](https://github.com/aschles22/jinglebuddy/issues/19); [PR #20](https://github.com/aschles22/jinglebuddy/pull/20).
- Review status: PROPOSED; CPO and CSO PENDING; CTO CHANGES REQUESTED; CEO NOT REQUESTED.
- Next owner: Founder / review coordinator.
