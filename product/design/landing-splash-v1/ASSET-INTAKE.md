# Landing Splash V1 — Proposed Asset Intake

- Related issue: [#19 — Landing Splash Graphic Display - Executive Review](https://github.com/aschles22/jinglebuddy/issues/19)
- Status: APPROVED for prototype application use (DEC-002); not for external publication
- Date received: 2026-12-27
- Source: User-provided attachments. The CPO assessment repository copy uses the founder-confirmed `.jpeg` mockup path; substantive assessment content is preserved.
- Rights and terms: UNVERIFIED. Do not publish externally until the image-generation tool, source, and applicable terms are confirmed.
- CEO approval: APPROVED for prototype use within DEC-002 (2026-12-27); not for public release

## Written assessments received

The CSO assessment is a byte-for-byte copy of its user-provided attachment. The CPO assessment is substantively preserved, with its mockup path normalized to `.jpeg` per the founder's clarification; the source attachment hash below was recorded before this normalization. Provider identities are self-reported and are not independently authenticated. These assessments remain CHANGES REQUESTED; separately, DEC-002 records CEO approval for the narrower CTO v2 prototype scope only.

| Reviewer | Status | Repository record | Original attachment | Source attachment SHA-256 |
| --- | --- | --- | --- | --- |
| CPO / Gemini | CHANGES REQUESTED | [CPO assessment](../../governance/reviews/CPO-ISSUE-19-LANDING-SPLASH-GRAPHIC-v1-2026-12-27.md) | `cpo_review_issue_19_landing_splash_graphic_display.md` | `d82803a5bef8e1bbc8393f65994469b96605a0b378539008706a5b9764234a31` |
| CSO / Microsoft 365 Copilot | CHANGES REQUESTED | [CSO assessment](../../governance/reviews/CSO-ISSUE-19-LANDING-SPLASH-v1-2026-12-27.md) | `__CSO-ISSUE-19-LANDING-SPLASH-v1-2026-12-27.md__.md` | `11b2c9aecbf501a1ebd2b079d6ac884aeac4d9b3defe15b5d78d7cacac10b41f` |

The CPO assessment recommends semantic HTML with separate text-free artwork, making the parent action primary, linking prototypes to `/parent` and `/kid`, deferring or separately approving `/about`, adding explicit prototype notices, and using a single-column mobile layout. The approved CTO v2 scope adopts a two-gift, semantic-HTML prototype with those routes and a prototype notice; neither the CPO nor CSO has re-reviewed that final scope.

The CSO assessment is limited to the described direction and reports that the reviewer did not independently inspect the issue, CPO assessment, or mockup. It recommends parent-first messaging, honest prototype labels, resolved destinations, and evidence for mobile accessibility before CEO review. Its CHANGES REQUESTED outcome is retained with that scope limitation.

## Candidate artwork

All images are user-supplied and labeled as Gemini-generated. Their byte hashes below match the supplied attachments. The image content has not been independently reviewed for licensing or generation terms.

| Proposed use | Repository file | Format / dimensions | SHA-256 | Review notes |
| --- | --- | --- | --- | --- |
| Room background, landscape | [room-landscape.jpeg](./room-landscape.jpeg) | JPEG, 1344 × 756 | `1cec2ceb357402d33b3e3e90e1ab7fbb278a11289f689a976db97b43231c3ea1` | Text-free. Width is below the CTO assessment's requested 2400px minimum for the landscape background. |
| Room background, portrait | [room-portrait.jpeg](./room-portrait.jpeg) | JPEG, 756 × 1344 | `381c453136ab270716300bbe0cb0b1ae01dd4dfdf2687dbcfb8acb25a4da49a1` | Text-free portrait composition. |
| Grown-Ups gift | [gift-grown-ups.png](./gift-grown-ups.png) | PNG RGBA, 768 × 768 | `66148aa984624c017808bf1f1e1b2c299d76d9eab75d832927f59c77c42a8394` | Candidate green gift; transparent background. |
| Kid Mode gift | [gift-kid-mode.png](./gift-kid-mode.png) | PNG RGBA, 768 × 768 | `ce97252117abca295a570498f27ffa724a79789de2681e338805757b71c93648` | Candidate red gift; transparent background. |
| About & FAQ gift | [gift-about-faq.png](./gift-about-faq.png) | PNG RGBA, 768 × 768 | `e52bcf3329473bb022b4060e02989591fb8e12059463f61e96bacfc33da11f1b` | Candidate kraft/plaid gift; transparent background. `/about` remains unresolved and this asset does not authorize that route. |

The three gift assets exceed the CTO assessment's stated 600px-square target. The proposed room assets appear to address the separate-artwork direction, but the landscape image does not meet the stated width target, and the CTO has not re-reviewed these files. Image licensing and performance on devices remain unverified.

## Review and implementation gates

- CPO: CHANGES REQUESTED; the final two-gift scope has not been re-reviewed.
- CSO: CHANGES REQUESTED; the assessment was limited and the final scope has not been re-reviewed.
- CTO: APPROVED for prototype use within the [v2 scope](../../../governance/reviews/CTO-ISSUE-19-LANDING-SPLASH-v2-2026-12-27.md); the landscape width target is waived for the prototype only.
- CEO / Aaron: APPROVED for the prototype scope only (DEC-002).
- Runtime use is authorized only for the local prototype described in the approved handoff. External publication remains blocked until image-use terms and name clearance are resolved.
