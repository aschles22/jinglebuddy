# Achievement & North Pole Progression — MVP Product Brief

- **Canonical issue:** [#88 — Redesign achievements and North Pole progression before beta](https://github.com/aschles22/jinglebuddy/issues/88)
- **Status:** Proposed product design for founder review; not implementation authorization.
- **Workstream:** Research & product decisions
- **Audience:** JingleBuddy product, design, frontend, backend, security, and testing contributors.
- **Product baseline:** Parent-first family mission adventure for households with children approximately ages 4–10.

## 1. Executive recommendation

Build a **year-round, cooperative North Pole journey** powered by parent-approved missions. Children see a shared household progress goal and can also earn individual badges. Parents assign positive point values to missions using a starter template or their own missions. Points are earned accomplishments, not currency.

Use a small, fixed sequence of North Pole destinations with cumulative household point thresholds. Each destination should unlock a compact story/experience moment, not merely change a map graphic. Individual badges should primarily measure a child's own approved participation and accomplishments, not compete with siblings.

Keep the MVP deliberately simple:
- one North Pole world;
- one lifetime household points total;
- sequential destination unlocks;
- a small, curated individual badge catalog;
- parent-controlled mission values;
- durable, non-retroactive approved point awards;
- restrained animation and badge celebrations;
- no seasonal event system, spendable points, reward marketplace, leaderboards, or generalized game engine.

The numerical thresholds and destination sequence below are **design proposals**, not founder-approved final values. They should be validated against actual mission templates and expected family usage before implementation.

## 2. Product principles

1. **Celebrate, don't pressure.** Recognize helping, effort, participation, and family accomplishments without shame, coercion, fake urgency, streak loss, or surveillance.
2. **Cooperate as a household.** Every child's approved mission points contribute to the shared journey. Never rank siblings against each other.
3. **Recognize individuals too.** Each child can see personal badges that celebrate their own milestones without turning them into a comparison.
4. **Parent approval is the award boundary.** Submitting a mission earns no points or achievements. Only parent-approved completion counts.
5. **Progress is durable.** Points and earned achievements do not expire or reset in the MVP. Mission edits affect future completions only.
6. **Make the goal understandable.** Show the next destination, current household progress, and points remaining in friendly language.
7. **Keep the world magical but honest.** The North Pole is a fictional storybook adventure. Do not imply Santa watches, evaluates, or knows what a child does.
8. **Minimize child data.** Use existing non-identifying child nicknames and avatars. Do not add new personal data to support badges.

## 3. Shared vocabulary and domain model

| Concept | Meaning | MVP behavior |
|---|---|---|
| **Points** | Numeric value credited for a parent-approved mission completion | Positive integer; household total is the sum of awarded points. Not spendable. |
| **Individual achievement** | A child-specific accomplishment earned by that child's approved activity | Represented by a badge and clear criterion; no sibling ranking. |
| **Household achievement** | A shared accomplishment earned by the household | Awarded when a shared milestone/destination threshold is reached. |
| **Milestone** | A named checkpoint in progress | Explains a meaningful step toward the next destination; not a currency or separate balance. |
| **Destination unlock** | A persistent change in the North Pole journey when a household threshold is reached | Sequential, permanent in MVP, with a story/experience reveal. |
| **Reward** | Something granted or chosen outside the points/badge system | Real-world rewards and reward fulfillment are out of MVP. |
| **Mission template** | A starter mission definition with suggested title and point value | Parent can choose, edit, assign, or ignore it. |
| **Custom mission** | A mission created by a parent | Parent sets its point value and assignment. |

A destination unlock may also award a household achievement badge, but the two concepts remain distinct: the unlock changes the available world experience; the badge records and celebrates the accomplishment.

## 4. Points and mission rules

### 4.1 Earning points

- Points are awarded only when a parent approves a submitted mission.
- Mission submission, redo requests, assignment, or merely viewing a mission award zero points.
- Every mission has a parent-assigned positive integer point value. Proposed MVP validation range: **1–100 points**.
- Starter templates provide sensible default values. Parents may adjust values and create their own missions.
- Changing a mission's point value applies to future completions only. Previously approved awards and ledger entries never change.
- Approved awards are immutable through ordinary parent UI. No routine point reset, manual balance editing, or retroactive recalculation.
- Do not award extra points for streaks, speed, daily attendance, or other pressure-based mechanics.
- If a mission is assigned to multiple children, each child's completion is a separate approval and award, consistent with the existing mission-loop model.

### 4.2 Proposed starter mission values

These are initial suggestions for the starter template, not mandatory values or a claim that every family should value chores identically.

| Common mission example | Suggested points | Design intent |
|---|---:|---|
| Put toys or books away | 5 | Small, repeatable contribution |
| Make bed / tidy personal space | 5 | Short independent task |
| Set or clear the table | 10 | Helpful household contribution |
| Feed a pet with parent permission | 10 | Routine responsibility |
| Help sort laundry | 10 | Shared household task |
| Help prepare a meal | 15 | More involved participation |
| Help with a family clean-up | 15 | Shared effort |
| Complete a parent-defined bigger project | 20 | Flexible higher-effort task |

Do not imply these values measure a child's worth or the moral value of their contribution. Parents can adapt values to their household.

### 4.3 Household total and family size

**Proposal:** Use a simple lifetime household total of all approved mission points, with fixed destination thresholds that do not multiply by the number of child profiles.

This is easy to explain and avoids thresholds unexpectedly changing when a child is added or removed. It does mean larger households may progress faster because more children can contribute. Treat that as a product question to validate in friends-and-family testing, not a reason to add per-child scaling complexity now.

Do not change the household threshold or revoke unlocked destinations when a child profile is added or removed.

## 5. Proposed North Pole destination journey

Keep the North Pole as the only MVP world. Begin with North Pole Village as the family's starting hub, then unlock destinations in a fixed order.

| Order | Destination | Cumulative household points | Experience concept |
|---:|---|---:|---|
| Start | **North Pole Village** | 0 | Starting hub, map orientation, friendly guide character, and explanation that everyone contributes. |
| 1 | **Reindeer Stables** | 100 | Meet the reindeer helpers; discover a short story about caring for and preparing the team. |
| 2 | **Toy Workshop** | 250 | Explore how toys are imagined and made; simple interactive discovery or collectible blueprint. |
| 3 | **Candy Cane Forest** | 450 | A whimsical exploration scene with a short story and a discoverable forest keepsake. |
| 4 | **Gingerbread Village** | 700 | Meet village characters and explore a small community-helping story. |
| 5 | **Sleigh Launchpad** | 1,000 | Celebrate the household's journey with a final storybook scene and a household completion badge. |

### Threshold rationale and validation

- The proposed 100 / 250 / 450 / 700 / 1,000 sequence creates increasingly spaced milestones.
- With the suggested 5–20 point starter values, the first destination should be reachable without an excessive grind, while later destinations represent sustained family participation.
- Do not treat these estimates as a calendar schedule. No daily quota, deadline, countdown, or seasonal cutoff is implied.
- Validate thresholds using sample households of different sizes and realistic parent-assigned mission patterns. Check both a one-child household and a two-child household; consider a larger household as an edge case.
- If the thresholds create either rapid completion or an unreasonably long journey, revise them before implementation. Do not add time-based pressure to solve pacing.

### Destination content standard

Each destination should have:
- a distinct illustrated location and clear locked/unlocked state;
- a short, age-appropriate story beat or character interaction;
- one small optional discovery/activity or collectible where it adds delight;
- a concise explanation of the household accomplishment that unlocked it;
- keyboard-accessible interaction and a non-animated fallback.

The MVP does not need a large game loop at every destination. A polished illustration, brief narrative, and one lightweight interaction are enough. Keep content local/static and curated; no CMS or user-generated content platform.

## 6. Individual achievement and badge catalog

Individual achievements recognize personal participation, not comparative performance. Proposed initial catalog:

| Badge | Proposed criterion | Notes |
|---|---|---|
| **First Helping Hand** | First approved mission | Welcoming first achievement. |
| **Five Good Turns** | Five approved mission completions | Counts approvals, not submissions. |
| **Ten Helping Hands** | Ten approved mission completions | Lifetime count. |
| **Twenty-Five Contributions** | Twenty-five approved mission completions | Longer-term recognition. |
| **A Little of Everything** | Approved missions across three distinct parent-selected mission categories | Include only if categories exist reliably in the mission model; otherwise defer. |
| **Household Trailblazer** | Child contributes at least one approved mission toward a household destination unlock | Shared accomplishment; award to contributing children under a clear rule. |

Recommended MVP launch set is the first four badges plus a simple badge for participating in a household destination unlock. Defer category variety until the mission taxonomy is stable. Avoid badges based on speed, consecutive days, perfect behavior, chores completed without help, or outperforming siblings.

### Award semantics

- Evaluate individual badge criteria from approved mission records only.
- A badge is earned once and remains earned.
- Repeated approvals should not duplicate the same badge.
- A child who contributes to a destination unlock should receive recognition for participation, not be required to be the child whose approval happened to cross the exact threshold.
- For the participation badge, use a household milestone contribution window: any child with at least one approved mission contributing points since the previous destination unlock is eligible when the household unlocks the next destination. If the household crosses multiple thresholds in one approval, evaluate contributions across the interval since the prior unlock, awarding eligible children once per destination.
- The badge catalog and criteria should be versioned/configurable in code, not editable by parents in MVP.

## 7. Household achievements and milestones

- Each destination unlock creates a durable household achievement record.
- The household map displays the next destination and cumulative points remaining.
- The destination sequence is linear. Unlocking a later destination implies earlier destinations are already unlocked.
- Household achievements remain earned if a child is removed, even if historical point totals are later adjusted as part of approved deletion.
- A destination unlock must not be revoked because a household's current point total changes after deletion or a membership change.
- Do not create a separate household leaderboard or family-versus-family comparison.
- The product brief does not define a separate spendable reward or redemption system.

## 8. Parent and Kid Mode experience

### Parent experience

- Show the same household destination, progress total, next milestone, and earned household achievements visible in Kid Mode.
- Show individual child badges and a concise per-child achievement view.
- Allow parents to use starter mission templates, create custom missions, assign missions, and set or edit point values for future completions.
- Clearly explain that changing a point value does not alter already-approved awards.
- Do not expose casual reset, retroactive edit, or manual achievement-award controls in MVP.
- Provide a plain-language explanation of what is earned on approval and how shared progress works.

### Kid Mode experience

- Show the same progress facts and earned badges as the parent experience, using age-appropriate language and visual hierarchy.
- Make the shared household goal prominent: everyone helps the family travel together.
- Show the next destination, total progress, and points remaining without pressure or deadline language.
- Display personal badges as celebration, not as a ranking or comparison.
- Never reveal another child's private or unnecessary profile information. The shared progress total and household achievement state are visible to household members under the existing household authorization model.

### Celebration behavior

- Use a short, dismissible storybook animation when a new badge or destination is earned.
- Use a static visual alternative when reduced motion is requested; do not rely on animation to communicate the event.
- Avoid flashing, loud/mandatory audio, blocking overlays, repeated popups, or urgency language.
- Provide accessible text announcements for badge/destination changes and ensure keyboard users can dismiss or continue.
- Do not celebrate every point increment. Celebrate meaningful badge and destination events.

## 9. Child profile deletion and data minimization

Founder direction is to preserve earned individual achievements in a privacy-preserving, non-identifying form when a child profile is deleted, where permitted and consistent with applicable deletion requirements.

Recommended design boundary:
- Delete the child profile and its identifying/profile data through the approved child-deletion process.
- Do not retain a hidden stable child identifier, nickname, avatar, or linkage that would allow the deleted profile to be reconstructed merely to preserve badges.
- Where permitted, preserve a detached, non-identifying achievement artifact that is not linkable back to the deleted child. Otherwise, follow the applicable deletion requirement and remove the individual artifact.
- Household-level destination unlocks and household achievements remain durable and are not rolled back.
- Do not promise that data is anonymous merely because a name is removed. Re-identification risk and applicable deletion obligations require privacy/legal review before real child data is used.

This is a product direction, not a legal conclusion. Record the exact retention/deletion behavior in the data inventory and obtain qualified counsel review before production use of real child data.

## 10. Seasonal and future-world boundaries

### Explicit MVP exclusion

- No seasonal events, seasonal-exclusive achievements, seasonal destinations, seasonal progress windows, seasonal resets, or holiday calendars.
- North Pole progression operates year-round.
- Families do not lose points, badges, or destination unlocks because they do not use JingleBuddy during a particular season.
- Seasonal events may be reconsidered after MVP through a separate founder-approved product decision.

### Future extensibility

- Keep destination definitions and badge criteria in a small, typed, version-controlled catalog so new content can be added without rewriting core point-award logic.
- Use stable internal keys and explicit ordering/threshold metadata.
- Avoid a generalized quest engine, plugin system, remote CMS, arbitrary parent-authored badge rules, or multi-world architecture.
- Future non-Christmas worlds/adventures can reuse the same basic household/individual achievement concepts after separate product approval.

## 11. Lightweight data and transaction implications

This section is conceptual guidance for later technical design, not a final schema.

Expected concepts:
- immutable approved mission point awards (existing ledger direction);
- a household cumulative points total derived from or transactionally maintained with the ledger;
- a versioned destination catalog and durable household destination unlock records;
- a versioned individual badge catalog and durable earned-badge records;
- sufficient non-identifying attribution to calculate individual badge criteria while the child profile exists;
- idempotent award evaluation within the same transaction as mission approval, or via a reliable idempotent follow-up mechanism.

Required invariants:
1. Mission approval and point award remain atomic and idempotent.
2. Badge and destination evaluation cannot award duplicates on retries.
3. Only approved mission points contribute to household progression.
4. Point-value edits never rewrite historical ledger entries.
5. A destination unlock is durable and cannot be revoked by ordinary point or membership changes.
6. Child deletion follows the approved privacy/data lifecycle and does not accidentally reverse household unlocks.
7. Parent and child reads are household-scoped and server-authorized; client state is never authoritative.

Coordinate future schema and SQL authorization work with #73 and #74, and server operation work with #85. The implementation design must inspect the current schema, mission ledger, routes, and tests before proposing changes. Do not assume a new table or duplicate existing functionality is needed.

## 12. Current prototype comparison

The existing mission-loop specification describes:
- a shared household total from approved mission points;
- a single household progress bar;
- three proposed North Pole locations (Reindeer Stables, Toy Factory, Sleigh Launchpad);
- seasonal November/December counting windows and date-specific unlock behavior;
- a proposed default mission value and point range;
- brief unlock celebration behavior.

Retain:
- parent approval as the only point-award boundary;
- household-wide aggregation;
- durable already-unlocked destinations;
- progress visibility and a positive unlock celebration;
- reduced-motion and keyboard-accessible behavior.

Replace or revise:
- remove November/December counting windows and date-based progression;
- remove seasonal cutoff and any seasonal reset/availability logic;
- replace the old three-location sequence with the proposed year-round destination sequence;
- add individual achievements and badges;
- replace any hard-coded/default mission point assumptions with parent-managed starter templates and custom values;
- clarify that historical approved point awards are immutable after mission edits.

The existing spec and implementation remain provisional until this product brief is approved and the later implementation work is scoped. Do not silently update application behavior as part of this research brief.

## 13. MVP success measures

Evaluate the feature through structured parent feedback and observed usability in approved test settings, not child surveillance or behavioral analytics.

Proposed success questions:
- Do children understand that their contributions help the household progress together?
- Do children enjoy earning personal badges without comparing themselves to siblings?
- Do parents find mission point values understandable and easy to configure?
- Does the next destination feel achievable without encouraging pressure or excessive chores?
- Do families understand that points are earned only after parent approval?
- Do families continue using missions because the experience is useful and enjoyable, not because they fear losing a streak or missing a seasonal event?

Do not introduce child telemetry, analytics, tracking, or experiment assignment to measure these outcomes. Use voluntary parent feedback and moderated usability sessions with appropriate safeguards.

## 14. Decisions requiring founder approval before implementation

1. Approve or revise the proposed destination names, order, and cumulative thresholds (100 / 250 / 450 / 700 / 1,000).
2. Approve the fixed household thresholds independent of child count, or direct further research into household-size normalization.
3. Approve the proposed individual badge catalog and participation-badge rule.
4. Approve the starter mission templates and suggested point values.
5. Confirm the proposed destination experience depth is appropriate for MVP.

All other principles in this brief reflect founder decisions already recorded in Issue #88. The items above are proposals for explicit review, not assumptions to implement without approval.

## 15. Delivery and governance

This brief is one product-design implementation increment. It does not authorize implementation, schema migration, UAT promotion, production deployment, spending, external services, tracking, or onboarding real households/children.

After founder approval:
- create a coordinated feature stack only for genuinely needed implementation responsibilities;
- designate every new issue with exactly one required JingleBuddy workstream;
- define dependencies and acceptance criteria across the stack;
- deliver coherent, testable vertical slices;
- consolidate independent work into the active DEV-cycle PR and shared CI run unless a genuine dependency, risk, or acceptance boundary requires separation;
- inspect existing code and tests before creating work to avoid duplicate implementation.

A vertical slice is an end-to-end capability. An implementation increment may contain one or more related vertical slices.
