# CSO Assessment: Homepage Fireplace Animation and Optional Ambience

- Project: JingleBuddy
- Issue / PR: [Issue #35](https://github.com/aschles22/jinglebuddy/issues/35); related CTO assessment [PR #37](https://github.com/aschles22/jinglebuddy/pull/37)
- Executive role and AI provider: CSO; Copilot is the active CSO in [ACTIVE_CSO.md](../ACTIVE_CSO.md). This assessment was generated in a Copilot SDK session in VS Code; Microsoft 365 Copilot provider execution is not independently verified.
- GitHub posting account: `aschles22` (the repository owner account used to publish the artifact; this does not authenticate the AI reviewer/provider)
- Date: 2026-12-28
- Reviewed artifacts and commit SHAs: Issue #35 current proposal and founder comment; CTO assessment at PR #37 head `c04aed18fc074b30a647bf2631ebbb778332f23b`, based on `3b45c3c503fed12ef32d5413e9f3580413315617`; local landing component inspection at `759f40f4f36c0da1e0881569d532c10fcff77659`
- Status: CHANGES REQUESTED
- CEO approval: NOT REQUESTED
- Evidence limitations: No parent usability study, live prototype, audio asset, or physical-device test was reviewed. The landing component inspected locally is from a different branch than PR #37's base; implementation-specific measurements below are attributed to the CTO assessment, not independently reproduced.
- Export filename and location: `governance/reviews/CSO-ISSUE-35-FIREPLACE-AMBIENCE-v1-2026-12-28.md`

## Executive summary

The idea is a plausible, low-cost brand-polish experiment, not a strategic feature or launch requirement. Optional fireplace ambience could reinforce the warm, nostalgic storybook atmosphere, but it does not strengthen JingleBuddy's core mission → parent approval → North Pole progression loop. The current issue's opt-in, off-by-default direction is the right trust baseline.

I recommend **CHANGES REQUESTED** before implementation: keep the experience subordinate to the two parent/child entry links, make the sound control's effect explicit, account for the fireplace being largely or entirely out of view on many phone and tablet crops, and validate clarity and perceived distraction with a small adult-parent usability check. Treat all results as qualitative usability signals, not evidence of conversion or retention impact. The founder's request authorizes exploration only; it is not implementation approval.

## Recommendation and rationale

If the founder later approves implementation, keep it to one optional, reversible ambience control:

- Label the control clearly as fireplace sound, such as **“Fireplace sound: Off / On”**; do not rely on an unlabeled icon or the vague “Cozy fire” label alone.
- Keep it off on every visit. Do not remember the preference, download audio, or play sound before an explicit activation.
- Place it after the two gift links so it cannot compete with the parent-first entry path. The current page is a prototype gateway, not an ambient-content destination.
- If visual motion is enabled, limit it to a very slow, faint glow where the fireplace is actually visible. On crops where the hearth is absent, do not animate an unrelated region. A manual activation should control the ambience consistently; reduced-motion users should get no moving glow.
- Stop playback on navigation or when the page is hidden; do not resume automatically on return. A failed audio load must leave the page usable and the control off.

The CTO report estimates only 17–33% of the fireplace visible at common phone sizes and 0% on several tablet/landscape sizes. This makes a wide-screen glow alone a weak cross-device benefit. If sound is offered on those screens, the visible control must accurately describe sound—not imply that the missing fireplace is animated.

## Alternatives and tradeoffs

1. **Defer both effects:** Lowest maintenance and no distraction; preserves the approved splash scope. Recommended if parent testing does not show clear delight.
2. **Opt-in audio plus conditional glow:** Best bounded experiment if approved. Supports the requested ambience while respecting mobile crops and sensory preferences; adds asset, accessibility, and lifecycle work.
3. **Always-on subtle glow, sound off:** More immediately visible on wide screens but creates persistent motion on the landing page and conflicts with the approved scope and current brand motion guidance. Not recommended without explicit approval and a pause/stop mechanism.
4. **Animated flames, video, or a new package:** Higher payload and maintenance for an unvalidated benefit. Not justified for this prototype.

## Customer and strategic impact

Potential benefit: a modest sense of warmth and seasonal delight for adults viewing the homepage. Potential harm: unexpected sensory stimulus, distraction from the primary entry links, or a mismatch between audio and a cropped fireplace image. The optional, clearly labeled off-by-default control reduces surprise but does not prove that the effect adds enough value to justify implementation.

This polish does not directly advance the product's differentiating family mission loop. Keep it below saving prototype progress, the data inventory, and core mission-loop work in priority. Do not claim increased activation, conversion, retention, or household adoption without measured evidence.

## Technical impact and dependencies

The CTO's proposal is technically bounded: a local audio file fetched only after activation, no new package, a small CSS opacity effect, and cleanup when navigating or hiding the tab. Those are sensible implementation constraints, subject to CTO verification and automated/manual testing.

Dependencies before implementation:

- CEO approval to expand the approved two-gift homepage scope and motion treatment.
- A verified, properly licensed audio source, recorded with the asset. Do not fetch from a third-party runtime URL.
- CTO confirmation that the control label/state, audio lifecycle, reduced-motion behavior, mobile crop, and failure handling work as described.

## Financial and operating impact

No vendor or service cost is identified. There is still an implementation, test, asset-provenance, and maintenance cost. The CTO's proposed 300 KB audio ceiling is a useful proposed budget, not evidence of an available licensed asset or acceptable performance on every connection. Load the file only after opt-in. If the qualitative value is weak, defer rather than spend critical-path capacity on polish.

## Privacy, security, legal and brand considerations

No child data, microphone access, analytics, or account data is needed. Keep the implementation local and do not add tracking. Explicit activation, off-by-default behavior, and no preference persistence are trust-positive.

Verify the audio license and retain its source and license evidence before adding the file. The brand guidelines describe only limited ambient motion, while the approved landing-splash decision excluded animation; this is a scope and brand-guidance change requiring founder approval. Reduced-motion behavior and a clear way to stop sound are essential; an opt-in sound control must not imply that the site is monitoring or responding to the visitor.

## Required changes / acceptance criteria

Before any implementation request:

- [ ] Founder explicitly approves the scope change; this assessment does not grant approval.
- [ ] The control clearly says that it toggles fireplace sound, starts off every visit, and is keyboard/screen-reader operable with a visible state.
- [ ] No audio is fetched or played before activation; playback stops on navigation and page hide and does not resume automatically.
- [ ] Reduced motion disables animated glow; glow is limited to viewports where the fireplace is visible.
- [ ] The sound asset's license and provenance are verified and recorded; no third-party runtime fetch is used.
- [ ] Existing entry links, layout, and 320px fit remain unchanged; test audio failure, keyboard focus, assistive-technology announcement, and navigation/visibility cleanup.
- [ ] Conduct a small, exploratory test with consenting adults who are parents; do not recruit children or collect child data. A practical usability signal is that at least 4 of the first 5 participants can predict the control's behavior and turn sound off without help, none expect sound before activation, and no more than 1 of 5 find the optional effect distracting. Treat this as a redesign/defer threshold, not statistically representative evidence or a conversion test.
- [ ] Test both phone and desktop crops; manually listen to the licensed asset and verify the loop on supported iOS and Android devices, as the CTO requires.

## Evidence and sources

- [Issue #35](https://github.com/aschles22/jinglebuddy/issues/35), including the founder's exploration request and CTO status comment.
- [CTO assessment, PR #37](https://github.com/aschles22/jinglebuddy/pull/37), including reported responsive crop estimates, proposed implementation boundaries, and outstanding technical acceptance criteria.
- [Project constitution](../../AGENTS.md), parent-first positioning, accessibility principles, approval boundaries, and motion guidance.
- [Brand guidelines](../../product/design/brand-guidelines.md), draft visual direction and reduced-motion principles.
- [Current landing component](../../components/landing-splash.tsx), inspected locally; exact state caveat is recorded above.

## Reviewers and next handoff

- CSO: CHANGES REQUESTED — this assessment. Provider attribution is not independently verified; artifact published under GitHub account `aschles22`.
- CTO: CHANGES REQUESTED — self-attributed CTO assessment in PR #37; attribution is not independently authenticated.
- CEO: NOT REQUESTED — founder decision remains necessary before implementation.
- Next owner: review coordinator to link this artifact to Issue #35; then Aaron to decide whether the bounded experiment merits approval. If approved, CTO owns implementation feasibility and test completion.

## Decision record / changelog

- 2026-12-28 / v1: CSO recommendation for bounded, opt-in ambience only; no implementation or CEO approval implied.
