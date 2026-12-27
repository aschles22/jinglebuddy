# PROD-001: Mission Loop MVP Functional Specification

- **Canonical Issue:** https://github.com/aschles22/jinglebuddy/issues/2
- **Executive Owner:** Chief Product Officer (Gemini)
- **Reviewers:** Chief Technology Officer (Claude), Chief Strategy Officer (Microsoft Copilot)
- **Approver:** Founder / CEO (Aaron)
- **Priority:** P0 - Product Foundation
- **Status:** Revised Draft (v0.2) — CTO Review Changes Addressed; Approval takes effect when the pull request adding this version is merged (`DEC-001`)
- **Dependencies:** None

## First-Build Scope Boundary

**In scope (first vertical slice):** Parent creates/assigns missions -> Child views & submits in Kid Mode -> `Pending Approval` -> Parent approves or requests redo -> Points awarded once -> Household North Pole progression updates -> Celebration state.

**Explicitly excluded from the first build (tracked separately):**
- Sticker-book **Dear Santa** wishlist
- December 24 live Santa flight tracker
- Offline/background sync queue

## 1. User Stories (Fictional Profiles Only)

Sample fictional household for specification and test fixtures:
- **Parent (18+ account owner):** `Jordan Demo` (`household_demo_01`, `mock_role: 'parent'`)
- **Child profiles (no email, password, DOB, real name, photo, or voice):** `Sparkle Elf` (`child_demo_1`, avatar: `reindeer`) and `Dasher 1` (`child_demo_2`, avatar: `snowman`)

1. **Parent creates a mission:** As an authenticated parent, I can create a mission with a title, optional short note, and positive integer point value.
2. **Parent assigns a mission to a child profile:** As an authenticated parent, I can assign a mission to a child profile in my household.
3. **Child views assigned missions:** In Kid Mode, a child can view their `Assigned` and `Redo Requested` missions with point values and clear status labels.
4. **Child marks a mission complete:** In Kid Mode, a child can submit a mission for review, moving it to `Pending Approval` without awarding points.
5. **Parent reviews pending missions:** As an authenticated parent, I can view all `Pending Approval` submissions with the child code name, mission title, and point value.
6. **Parent approves or requests redo:** As an authenticated parent, I can approve a pending submission (awarding points once) or request a redo (returning it to `Redo Requested` with `0` points).
7. **Child receives approved points:** On approval, the child's point balance and `household_total_points` update atomically and idempotently.
8. **Family unlocks a North Pole location:** When `household_total_points` reaches a location threshold, that location unlocks and triggers a celebration state.

## 2. Mission State Model

### State Decisions (`Created` and `Completed`)
- **`Created` (retained):** A mission draft exists in the household before assignment to a child profile. It is not visible in Kid Mode until assigned.
- **`Completed` (consolidated — not a separate persisted state):** Do **not** persist both `Completed` and `Approved`. A child tapping "Done" moves the mission to `Pending Approval` (recorded with `submitted_at`). A parent approving moves it to `Approved` (recorded with `approved_at`).

### Valid States
- `Created` — Saved by parent; not yet assigned.
- `Assigned` — Active for a child profile; eligible for submission.
- `Pending Approval` — Submitted by child; awaiting parent review (`0` points awarded).
- `Redo Requested` — Declined by parent; child may resubmit directly to `Pending Approval` (`0` points awarded).
- `Approved` — Approved by parent; points awarded once (terminal for that submission cycle).

### Allowed Transitions
| From State | Action / Actor | To State | Side Effects |
| :--- | :--- | :--- | :--- |
| `Created` | `assign_mission` (`parent` role) | `Assigned` | Sets `assigned_child_id` |
| `Assigned` | `submit_completion` (`kid_mode` in same household) | `Pending Approval` | Sets `submitted_at`; `0` points |
| `Pending Approval` | `approve_mission` (`parent` role) | `Approved` | Idempotent `+points` ledger entry; sets `approved_at`; re-evaluates unlocks |
| `Pending Approval` | `request_redo` (`parent` role) | `Redo Requested` | `0` points; clears pending badge; child can resubmit |
| `Redo Requested` | `submit_completion` (`kid_mode` in same household) | `Pending Approval` | Increments `attempt_count`; sets `submitted_at`; `0` points |

Any other transition (e.g., `Created -> Approved`, `Assigned -> Approved`, `Approved -> Pending Approval`, `Approved -> Redo Requested`) MUST be rejected with `409 Conflict`.

### Editing or Deleting a Mission
`Approved` missions cannot be edited or deleted (`409 Conflict`). For `Pending Approval`:
- **Edit title / notes:** Allowed for `parent` role while `Pending Approval`; updated text displays in the review queue with an `"Updated by parent"` indicator.
- **Edit point value:** Allowed for `parent` role before approval with an explicit confirmation prompt; the updated value is what gets credited upon approval (never retroactively modifies an already `Approved` ledger entry).
- **Delete mission:** Allowed for `parent` role while `Pending Approval`; removes the mission from both the review queue and Kid Mode, records `0` points, and does not affect previously earned household points.

## 3. Points Engine

- **Point assignment:** Positive integer values only (default `15` *(PROPOSED)*, range `1–100`). Zero, negative, decimal, or `NaN` values are rejected.
- **Household total definition:** `household_total_points` is explicitly the **sum of all approved points across all child profiles in the household**.
- **Approval requirements:** Points are **never** awarded on `submit_completion`. Only `approve_mission` executed by a verified `parent` role transitions `Pending Approval -> Approved` and credits points.
- **Duplicate completion prevention:** Enforce uniqueness on `(mission_id, submission_cycle)` (or atomic conditional update `WHERE status = 'Pending Approval'`). Double-taps or retries return `409 Conflict` / idempotent no-op and never double-credit.
- **Rejected or redo missions:** `request_redo` awards `0` points and leaves balances unchanged.
- **Unlock thresholds (PROPOSED — validate in beta):** see section 4.

---

## 4. North Pole Progression (November & December)

`N = max(1, number of child profiles in the household)`. Dates use the household's local time and the date of **approval**.

| Location | Threshold | Points that count | Day reached at one 15-point mission per child per day | At 10 points |
| :--- | :--- | :--- | :--- | :--- |
| `Reindeer Stables` | `60 * N` | Approved November 1 – December 23 | 4th active day (can be in November) | 6th active day |
| `Toy Factory` | `135 * N` | Approved December 1–23 | December 9 | December 14 |
| `Sleigh Launchpad` | `225 * N` | Approved December 1–23 | December 15 | December 23 |

- **November:** Missions award points as usual and count toward `Reindeer Stables` only, so families see a first unlock without finishing the map before December.
- **After December 23:** Approvals still award points but unlock nothing further.
- Unlocked locations stay unlocked, including when a child profile is added and `N` changes.
- The prototype must accept an injected current date so these rules can be tested.
- **Locked locations:** Render as dimmed/illustrated silhouettes with a lock icon, location name, required point total, and points remaining (`max(0, threshold - counting_points)`).
- **Unlock conditions:** Evaluated deterministically after each `Approved` transition, using the counting points in the table above.
- **Progress indicators:** Single household progress bar displaying the points that count toward the next milestone, its name, points remaining, and clamped percentage (`0–100%`).
- **Celebration behavior:** Brief, dismissible storybook overlay with optional chime and gentle snow animation; keyboard-dismissible (`Esc`) and respects `prefers-reduced-motion`.
- **First unlock experience:** On crossing the first threshold (`Reindeer Stables`), highlight the zone with a welcoming elf callout explaining that approved missions from everyone in the household power the next station together.

## 5. Security and Privacy

- **Data minimization:** Fictional/code-name child profiles only; no real names, emails, passwords, DOB, photos, voice recordings, ad SDKs, third-party trackers, social feeds, chat, or child-facing commerce.
- **Mandatory parent approval & mock prototype role:** Production requires server-side authentication, authorization, and household RLS. Because the local-first prototype has no real login yet, it MUST still model an explicit session role (`mock_role: 'parent' | 'kid_mode'`) so all authorization rules and tests execute against role boundaries rather than trusting UI visibility alone.
- **PIN boundary disclaimer:** A 4-digit parent PIN is a **UI/kiosk exit gate only** and MUST NOT be represented as production-grade server authorization.
- **Unauthorized actions & expected responses:**
  - Unauthenticated request: `401 Unauthorized` (no data returned).
  - Kid Mode role attempting `create_mission`, `assign_mission`, `approve_mission`, `request_redo`, `edit_mission`, or `delete_mission`: `403 Forbidden` (zero state change).
  - Cross-household read/mutation attempt: `403 Forbidden` (or RLS denial).
  - Duplicate approval or invalid state transition (e.g., `Created -> Approved`): `409 Conflict` (zero ledger mutation).
  - Excessive kiosk PIN attempts: `429 Too Many Requests` / temporary backoff.

## 6. User Experience

- **Parent Dashboard:** Create/edit/delete missions, assign to a child profile, review `Pending Approval` queue (Approve / Request Redo), view per-child and `household_total_points`, and toggle between Parent Dashboard and Kid Mode.
- **Kid Mode:** Full-screen storybook view (pine green, cranberry, warm cream, antique gold) listing `Assigned` and `Redo Requested` missions with one-tap "Done!" submit and clear status badges.
- **Mission completion feedback:** Immediate transition to `Pending Approval` with "Sent to Elf Inspection" confirmation.
- **Pending approval experience:** Visible "Waiting for Grown-Up Check" badge; disables repeat submit while pending.
- **Parent approval experience:** Clear mission title, child code name/avatar, point value, and Approve / Redo actions.
- **Map unlock celebration:** Non-blocking celebration card + zone highlight; no fake urgency, streaks, or Santa surveillance copy.
- **Error and empty states:** Plain-English retryable error messages and a friendly first-mission onboarding prompt when no missions exist.
- **Accessibility & reduced-motion:** WCAG-aware contrast, full keyboard support, ARIA live announcements for status/point changes, and static fade/highlight alternatives when `prefers-reduced-motion: reduce` is enabled.

## 7. Acceptance Tests (Given / When / Then)

1. **Happy-path approval & household sum (Successful):**
   - *Given* `household_demo_01` has `Sparkle Elf` (`0` pts) and `Dasher 1` (`10` approved pts), and `Jordan Demo` (`mock_role: 'parent'`) assigns a `15`-point mission to `Sparkle Elf`, *when* `Sparkle Elf` submits it (`Pending Approval`) and `Jordan Demo` approves it, *then* status becomes `Approved`, `Sparkle Elf` has `15` pts, and `household_total_points` is `25`.
2. **Redo & resubmission loop (Unsuccessful -> Resubmitted):**
   - *Given* a mission is `Pending Approval`, *when* `Jordan Demo` selects Request Redo, *then* status becomes `Redo Requested` and `0` points are awarded; *when* `Sparkle Elf` resubmits it, *then* status returns to `Pending Approval` and `attempt_count` increments.
3. **Duplicate approval prevention (Duplicate):**
   - *Given* a mission is already `Approved` with `15` points credited, *when* `approve_mission` is invoked again for the same submission cycle, *then* the system returns `409 Conflict` (or idempotent no-op) and balances remain unchanged.
4. **Child attempting to approve a mission (Unauthorized):**
   - *Given* a session has `mock_role: 'kid_mode'` and a mission is `Pending Approval`, *when* `approve_mission` is invoked, *then* the action is rejected with `403 Forbidden`, status remains `Pending Approval`, and `0` points are awarded.
5. **Invalid state jump (Unsuccessful):**
   - *Given* a mission is `Created`, *when* `approve_mission` is invoked directly, *then* it is rejected with `409 Conflict` and status remains `Created`.
6. **Parent edits/deletes a pending mission (Lifecycle):**
   - *Given* a mission is `Pending Approval`, *when* `Jordan Demo` deletes it, *then* it disappears from the review queue and Kid Mode with `0` points awarded and no change to prior household totals.
7. **First unlock & reduced-motion (Accessibility / Progression):**
   - *Given* `prefers-reduced-motion: reduce` is enabled and the household (`N = 2`) reaches `120` points, *then* `Reindeer Stables` unlocks with a static, keyboard-dismissible celebration callout and updated progress bar.
8. **November does not finish the map (Progression):**
   - *Given* a household with `N = 2` has `900` points approved in November, *when* the date is December 1, *then* only `Reindeer Stables` is unlocked.
9. **Approved missions are final (Unsuccessful):**
   - *Given* a mission is `Approved`, *when* `Jordan Demo` edits or deletes it, *then* the action is rejected with `409 Conflict`.

---

## 8. Sticker-Book Wishlist Constraints (later build)

- **Allowed categories:** `Building`, `Books`, `Outdoor`, `Art`, `Games`
- **Moderation:** Short, parent-moderated item labels only.
- **Strictly excluded from Kid Mode:** External retail URLs, embedded shopping widgets, behavioral analytics, ad SDKs, third-party cookies, social feeds, and child-to-child friend lists.

---

## 9. Conditional & Deferred Scope

- **Conditional (launch capacity permitting):** Non-monetary custom rewards (e.g., *Hot Cocoa Night*), client-side printable Nice List certificates, parent-only revocable relative share links, recurring chores.
- **Deferred (post-MVP):** Parent-facing affiliate links, retail integrations, AI Santa conversations, year-round themes (*Space Explorer*, *Dino Quest*, *Summer Bucket List*), broad social features.

---

## 10. Open Validation Items & Risks

- **To validate:** Free vs. paid child-profile limit, seasonal pricing ($7.99 vs. $9.99), post-Christmas retention/wipe window vs. statutory rules, and *Happy Chores* competitor identity.
- **Risks:** Unverified server-side RLS/auth in prototype slices; December 24 timezone edge cases; qualified legal review required before public launch.