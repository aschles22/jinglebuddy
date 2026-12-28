# CTO assessment: fireplace animation and optional fire sound

- Project: JingleBuddy
- Issue / PR: https://github.com/aschles22/jinglebuddy/issues/35 (review prompt in PR #36)
- Executive role and AI provider: CTO, Claude (Anthropic)
- GitHub posting account: aschles22 (posted by Claude at the founder's request)
- Date: 2026-12-28
- Reviewed artifacts and commit SHAs: components/landing-splash.tsx, public/landing/ room art, brand guidelines, DEC-002 at 3b45c3c503fed12ef32d5413e9f3580413315617
- Status: CHANGES REQUESTED
- CEO approval: NOT REQUESTED
- Evidence limitations: layout measured in desktop Chromium emulation with the web font swapped out locally; fire position estimated from the art. No physical devices, prototype or audio test. The sound file was not downloaded or heard.
- Export filename and location: governance/reviews/CTO-ISSUE-35-FIREPLACE-AMBIENCE-v1-2026-12-28.md

## Executive summary
Feasible and cheap, but the fireplace is mostly cropped off phones and tablets. Offer one opt-in "Cozy fire" control rather than automatic motion.

## Recommendation and rationale
Estimated share of the fire visible:

| Screen | Visible |
| --- | --- |
| 1920x1080 | 100% |
| 1280x800 | 83% |
| 430x932 | 33% |
| 390x844 | 17% |
| 1024x768 | 11% |
| 768x1024, 320x640, 844x390 | 0% |

Proposed scope:
1. One button, "Cozy fire: Off/On", off on every visit, nothing saved.
2. On: fire sound, plus a soft CSS glow only where the fireplace shows (wide screens). No canvas, video or package.
3. The glow sits in a box that scales and crops exactly like the art. It animates opacity only, slow and faint, never flashing.
4. Reduced motion: static glow; sound still available.
5. Native button with visible text, aria-pressed, at least 44px, after the gift links in page and focus order.
6. Sound: local file fetched only after the tap; looped with Web Audio to avoid gaps; quiet level set in the file.
7. Stop on leaving the page or hiding the tab; never resume by itself. This app keeps left pages alive (Next.js Activity), so use a useLayoutEffect cleanup that stops audio and resets the button.
8. If audio fails, the button returns to Off and the page works as before.

## Alternatives and tradeoffs
- Automatic glow: seen without a tap, but motion over five seconds needs a pause control.
- Shift the phone crop or redo portrait art: shows the fire, but reopens the approved layout.
- Animated flames or video: livelier, more work and data.

## Customer and strategic impact
Unmeasured; CSO assessment pending.

## Technical impact and dependencies
One small client component; the page stays server rendered. Budget: sound at most 300 KB, no new packages.

Audio source candidate: https://freesound.org/s/729396 (HECKFRICKER, listed as Creative Commons 0; an outdoor campfire). Confirm the license at download and record it with the file. A founder's own fireplace recording is the alternative.

## Financial and operating impact
No new service or package cost.

## Privacy, security, legal and brand considerations
No tracking, microphone or data. DEC-002 excludes animation, and the brand guidelines allow ambient motion only for the Kid Mode bow and window snow. Both need a CEO-approved change.

## Required changes / acceptance criteria
- [ ] CEO accepts wide-screen-only animation and the guideline change.
- [ ] No sound or audio download before the tap.
- [ ] Sound stops on navigation and tab hide, and stays off on return.
- [ ] Keyboard and screen reader announce the button and state.
- [ ] Reduced motion shows no animation.
- [ ] Gift layout, links and 320px fit unchanged; existing tests pass, with new tests for the items above.
- [ ] Manual listen and loop check on an iPhone and an Android phone.
- [ ] Audio license recorded.

## Evidence and sources
The files listed above; node_modules/next/dist/docs/app/guides/preserving-ui-state.md.

## Reviewers and next handoff
CSO (Microsoft Copilot): PENDING. Then CEO decision. Suggested priority: after saving progress and the data inventory.

## Decision record / changelog
- 2026-12-28: v1. No implementation authorized.
