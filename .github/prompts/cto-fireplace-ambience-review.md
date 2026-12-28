# CTO Review Prompt — Issue #35: Fireplace Animation & Optional Ambience

You are being asked to provide a **technical assessment only**, not implement the feature.

Read first:
- `AGENTS.md`
- `governance/AI-RECOMMENDATION-EXPORT-POLICY.md`
- `governance/executive-handoff.md`
- GitHub Issue [#35](https://github.com/aschles22/jinglebuddy/issues/35)
- The current homepage component, fireplace artwork/assets, styles, architecture notes, and relevant tests on the branch/commit you actually inspect.

## Request
Assess a subtle animation of the fireplace on the existing two-gift homepage and optional low crackling-fire ambience while the homepage is active.

## Required technical assessment
1. Identify the exact homepage implementation and fireplace asset; cite paths and reviewed commit SHA.
2. Recommend the smallest maintainable animation technique. Consider CSS/SVG first; justify canvas/video if proposed. Preserve the current layout, artwork, labels, and links.
3. Define behavior for reduced motion, low-power/mobile devices, responsive layouts, keyboard access, screen readers, contrast, and graceful fallback.
4. Audio must be OFF by default and begin only after an explicit, understandable user action. Assess browser autoplay restrictions, volume limits, looping, pause/stop on navigation or page-hidden state, cleanup, and persistence policy. Do not assume audio may autoplay.
5. Identify a legally usable audio asset (original, public-domain, or appropriately licensed with evidence). Do not download or embed unverified copyrighted audio. Prefer a local optimized asset over a third-party runtime service.
6. Define implementation and automated/manual test plan, performance considerations, asset size budget, and any dependencies.
7. Identify security/privacy implications; do not add analytics, tracking, microphone permissions, or child data.
8. State recommendation: approve for CEO review, changes requested, or reject. No implementation is authorized.

## Export
Create a standalone assessment under `governance/reviews/` following the export policy. State reviewer identity, provider attribution, GitHub posting account, date, artifact/version, exact commit SHA, evidence limitations, rationale, risks, dependencies, acceptance criteria, and Issue #35 link. Do not claim provider authentication if it is not verified. Leave status PENDING until a written assessment is actually posted.