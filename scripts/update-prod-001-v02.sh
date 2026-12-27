#!/usr/bin/env bash
set -euo pipefail

ISSUE_NUM="2"
BRANCH_NAME="docs/prod-001-v02-cto-revisions"
SPEC_PATH="product/requirements/mission-loop-mvp.md"
REGISTER_PATH="governance/decision-register.md"
POST_COMMENT="${POST_GITHUB_COMMENT:-0}"

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "Error: run this script from inside the jinglebuddy git repository." >&2
  exit 1
fi

if [[ -n "$(git status --porcelain)" && "${ALLOW_DIRTY:-0}" != "1" ]]; then
  echo "Error: working tree is not clean. Commit/stash changes or set ALLOW_DIRTY=1." >&2
  exit 1
fi

git checkout -B "$BRANCH_NAME"
mkdir -p "$(dirname "$SPEC_PATH")" "$(dirname "$REGISTER_PATH")"

cat <<'EOF' > "$SPEC_PATH"
# PROD-001: Mission Loop MVP Functional Specification

- **Canonical Issue:** https://github.com/aschles22/jinglebuddy/issues/2
- **Executive Owner:** Chief Product Officer (Gemini)
- **Reviewers:** Chief Technology Officer (Claude), Chief Strategy Officer (Microsoft Copilot)
- **Approver:** Founder / CEO (Aaron)
- **Priority:** P0 - Product Foundation
- **Status:** Revised Draft (v0.2) — CTO Review Changes Addressed; Pending CTO, CSO & CEO Sign-Off (`DEC-001` provisional)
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

### Editing or Deleting a `Pending Approval` Mission
- **Edit title / notes:** Allowed for `parent` role while `Pending Approval`; updated text displays in the review queue with an `"Updated by parent"` indicator.
- **Edit point value:** Allowed for `parent` role before approval with an explicit confirmation prompt; the updated value is what gets credited upon approval (never retroactively modifies an already `Approved` ledger entry).
- **Delete mission:** Allowed for `parent` role while `Pending Approval`; removes the mission from both the review queue and Kid Mode, records `0` points, and does not affect previously earned household points.

## 3. Points Engine

- **Point assignment:** Positive integer values only (default `10`, range `1–100`). Zero, negative, decimal, or `NaN` values are rejected.
- **Household total definition:** `household_total_points` is explicitly the **sum of all approved points across all child profiles in the household**.
- **Approval requirements:** Points are **never** awarded on `submit_completion`. Only `approve_mission` executed by a verified `parent` role transitions `Pending Approval -> Approved` and credits points.
- **Duplicate completion prevention:** Enforce uniqueness on `(mission_id, submission_cycle)` (or atomic conditional update `WHERE status = 'Pending Approval'`). Double-taps or retries return `409 Conflict` / idempotent no-op and never double-credit.
- **Rejected or redo missions:** `request_redo` awards `0` points and leaves balances unchanged.
- **Pacing & unlock thresholds (PROPOSED — validate in beta):**
  To prevent multi-child households from finishing the entire map in 4 days, scale thresholds by active child count `N = max(1, household_child_count)`:
  - `0` pts: `North Pole Gate` (starting view)
  - `75 * N` pts: `Reindeer Stables` (~Day 5)
  - `165 * N` pts: `Toy Factory` (~Day 11)
  - `270 * N` pts: `Elf Bakery & Workshop` (~Day 18)
  - `360 * N` pts: `Sleigh Launchpad` (~Day 24)

## 4. North Pole Progression (November & December)

- **November (Pre-Season Launch — Nov 1 to Nov 30):** Households in November see the **"Workshop Warm-Up"** phase on the North Pole map: approved missions still award points, accumulate toward `household_total_points`, and can unlock `Reindeer Stables` ("Getting Ready"). Full December countdown framing activates automatically on December 1.
- **Locked locations:** Render as dimmed/illustrated silhouettes with a lock icon, location name, required point total, and points remaining (`max(0, threshold - household_total_points)`).
- **Unlock conditions:** Evaluated deterministically whenever `household_total_points` increases after an `Approved` transition. Unlocked locations stay unlocked even if a later unrelated mission is deleted.
- **Progress indicators:** Single household progress bar displaying current `household_total_points`, next milestone name, points remaining, and clamped percentage (`0–100%`).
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
   - *Given* `prefers-reduced-motion: reduce` is enabled and `household_total_points` crosses `Reindeer Stables` threshold, *then* `Reindeer Stables` unlocks with a static, keyboard-dismissible celebration callout and updated progress bar.
EOF

# Mark DEC-001 as UNDER REVIEW / provisional in decision register if present
if [[ -f "$REGISTER_PATH" ]]; then
  sed -i 's/Status: APPROVED/Status: UNDER REVIEW (provisional pending CTO\/CSO\/CEO sign-off)/g' "$REGISTER_PATH"
fi

# Deterministic checks for all 8 CTO findings
for clause in \
  "Redo Requested" \
  "75 \* N" \
  "household_total_points" \
  "mock_role: 'kid_mode'" \
  "Completed" \
  "Editing or Deleting a \`Pending Approval\` Mission" \
  "Workshop Warm-Up" \
  "Explicitly excluded from the first build"; do
  grep -Eq "$clause" "$SPEC_PATH" || { echo "Verification failed: missing '$clause'" >&2; exit 1; }
done

git add "$SPEC_PATH"
[[ -f "$REGISTER_PATH" ]] && git add "$REGISTER_PATH"
git commit -m "docs(prod-001): address CTO review findings (v0.2) and mark DEC-001 provisional"

if [[ "$POST_COMMENT" == "1" ]] && command -v gh >/dev/null 2>&1; then
  gh issue comment "$ISSUE_NUM" --body "Updated \`$SPEC_PATH\` to **v0.2** on branch \`$BRANCH_NAME\` addressing all 8 CTO review items (single \`Redo Requested\` loop with resubmission, household-scaled unlock pacing, explicit \`household_total_points\` sum, \`mock_role\` + child-approval-blocked test, \`Created\`/\`Completed\` decisions + HTTP responses + locked/progress/first-unlock specs, pending edit/delete rules, November pre-season phase, and excluded wishlist/tracker/offline queue). Marked \`DEC-001\` as provisional (\`UNDER REVIEW\`). Ready for re-review by CTO (Claude), CSO (Microsoft Copilot), and Founder/CEO (Aaron)."
fi

echo "Verified and committed v0.2 on branch $BRANCH_NAME (Refs #$ISSUE_NUM)."
