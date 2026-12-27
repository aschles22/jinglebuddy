#!/usr/bin/env bash
set -euo pipefail

ISSUE_URL="https://github.com/aschles22/jinglebuddy/issues/2"
ISSUE_NUM="2"
BRANCH_NAME="feat/prod-001-mission-loop-mvp"
SPEC_PATH="product/requirements/mission-loop-mvp.md"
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
mkdir -p "$(dirname "$SPEC_PATH")"

cat <<'EOF' > "$SPEC_PATH"
# PROD-001: Mission Loop MVP Functional Specification

- **Canonical Issue:** https://github.com/aschles22/jinglebuddy/issues/2
- **Executive Owner:** Chief Product Officer (Gemini)
- **Reviewers:** Chief Technology Officer (Claude), Chief Strategy Officer (Microsoft Copilot)
- **Approver:** Founder / CEO (Aaron)
- **Priority:** P0 - Product Foundation
- **Status:** Draft Complete — Pending CTO, CSO, Security Review & CEO Approval (Not Production Clearance)
- **Dependencies:** None

## Core Product Loop

`Parent assigns mission` -> `Child completes mission` -> `Mission enters Pending Approval` -> `Parent approves or requests redo` -> `Points are awarded upon approval` -> `North Pole progression updates` -> `Family celebrates achievement`

## 1. User Stories (Fictional Profiles Only)

Sample fictional household for specification and test fixtures:
- **Parent (18+ account owner):** `Jordan Demo` (`household_demo_01`)
- **Child profiles (no email, password, DOB, real name, photo, or voice):** `Sparkle Elf` (`child_demo_1`, avatar: `reindeer`) and `Dasher 1` (`child_demo_2`, avatar: `snowman`)

1. **Parent creates a mission:** As an authenticated parent, I can create a mission with a title, optional template tag, and positive integer point value so my household has clear tasks.
2. **Parent assigns a mission to a child profile:** As an authenticated parent, I can assign a mission to one or more household child profiles so each child sees only their household's work.
3. **Child views assigned missions:** In PIN-gated Kid Mode, a child can view assigned and redo-requested missions with clear point rewards and accessible labels.
4. **Child marks a mission complete:** In Kid Mode, a child can submit a mission for review, moving it to `Pending Approval` without awarding points yet.
5. **Parent reviews pending missions:** As an authenticated parent, I can inspect `Pending Approval` submissions alongside the child code name and mission details.
6. **Parent approves or requests redo:** As an authenticated parent, I can either approve a submission (once) or return it with `Redo Requested` (no points).
7. **Child receives approved points:** As a family, approved missions credit the child's balance idempotently and update the household's North Pole progress total.
8. **Family unlocks a North Pole location:** When cumulative approved points cross a location threshold, the family unlocks that North Pole location and sees a celebration state.

## 2. Mission State Model

### Valid States
- `Created`: Mission draft exists in the household catalog; not yet assigned to a child.
- `Assigned`: Mission is active for a child profile and eligible for completion.
- `Pending Approval`: Child submitted completion; awaiting parent review. Points are **not** awarded.
- `Approved`: Parent approved completion; points are awarded once (terminal for that completion cycle).
- `Redo Requested`: Parent declined approval; child must re-complete and re-enter `Pending Approval`.
- `Completed`: **Consolidation decision — do NOT keep `Completed` as a separate persisted state alongside `Approved`.** In the MVP state machine, `Completed` is aliased/consolidated into `Pending Approval` (child-submitted) to prevent ambiguity between "kid tapped done" and "points earned." If historical audit logs are needed later, record `submitted_at` / `approved_at` timestamps rather than a dual `Completed`/`Approved` status column.

### Allowed Transitions
| From State | Action / Actor | To State | Side Effects |
| :--- | :--- | :--- | :--- |
| `Created` | `assign_mission` (Parent, authz verified) | `Assigned` | Sets `assigned_child_id` |
| `Assigned` | `submit_completion` (Household Kid Mode -> server-validated session) | `Pending Approval` | Sets `submitted_at`; 0 points |
| `Pending Approval` | `approve_mission` (Parent, authz verified) | `Approved` | Idempotent ledger grant `+points`; sets `approved_at` |
| `Pending Approval` | `request_redo` (Parent, authz verified) | `Redo Requested` | 0 points; clears prior approval lock |
| `Redo Requested` | `submit_completion` (Household Kid Mode -> server-validated session) | `Pending Approval` | Increments `attempt_count`; 0 points |

Any other transition (e.g., `Created -> Approved`, `Assigned -> Approved`, `Approved -> Pending Approval`, `Approved -> Redo Requested` without an explicit audited reopen flow) MUST be rejected.

## 3. Points Engine

- **Point assignment:** Parents assign positive integer point values (e.g., `5`–`100`, default `10`) at creation or before assignment; zero/negative/NaN values are rejected.
- **Approval requirements:** Points are NEVER granted on `submit_completion`. Only a verified `approve_mission` transition on a `Pending Approval` mission triggers a ledger credit.
- **Duplicate completion prevention:**
  - Enforce a unique approval/ledger key `(mission_id, submission_cycle)` (or database transaction check `WHERE status = 'Pending Approval'`).
  - Rapid double-taps or retries return `409 Conflict` / idempotent no-op and never double-credit points.
- **Rejected or redo missions:** `request_redo` awards `0` points and leaves prior balances untouched.
- **Point balance updates:** Compute child balance from append-only or transactional `Approved` ledger entries (`balance = sum(approved_points) - sum(redeemed_points)` if rewards are enabled).
- **Unlock thresholds (PROPOSED — validate in beta):**
  - `0` pts: `North Pole Gate` (starting view)
  - `25` pts: `Reindeer Stables`
  - `60` pts: `Toy Factory`
  - `100` pts: `Sleigh Launchpad`

## 4. North Pole Progression

- **Locked locations:** Display silhouettes with lock icons, point requirements, and remaining-points delta (`remaining = max(0, threshold - household_points)`).
- **Unlock conditions:** Deterministic evaluation on household cumulative approved points after an `Approved` transition.
- **Progress indicators:** Single household progress bar showing current points, next milestone label, and percentage (clamped `0–100%`).
- **Celebration behavior:** Brief, dismissible storybook overlay with optional chime/snow particles; full keyboard dismiss and reduced-motion fallback.
- **First unlock experience:** Highlight the first unlocked zone (`Reindeer Stables`) with a friendly elf callout explaining how future missions power the next station.

## 5. Security and Privacy

- **Data minimization:** Fictional/code-name child profiles only; no child emails, passwords, DOB, real names, photos, voice recordings, ad SDKs, third-party trackers, social feeds, chat, or child-facing commerce/retail links.
- **Mandatory parent approval:** All point grants and wishlist/sharing exports require authenticated parent session + household ownership check.
- **PIN boundary disclaimer:** A 4-digit parent PIN is a **UI/kiosk exit gate only** and MUST NOT be represented or implemented as production-grade server authorization. Server APIs must enforce authenticated parent identity, household scoping, rate limiting, and CSRF/XSS protections.
- **Unauthorized actions & expected responses:**
  - Unauthenticated API call: `401 Unauthorized` (no data leak).
  - Cross-household read/mutate attempt: `403 Forbidden` (or RLS denial).
  - Kid Mode attempting parent-only mutations (`create_mission`, `approve_mission`, `request_redo`, billing/sharing): `403 Forbidden`.
  - Excessive PIN attempts on kiosk exit: `429 Too Many Requests` / temporary backoff + lockout indicator.

## 6. User Experience

- **Parent Dashboard:** Mission builder, template picker, assignment controls, `Pending Approval` queue (Approve / Request Redo), household point summary, PIN/session controls.
- **Kid Mode:** Full-screen storybook view (pine green, cranberry, warm cream, antique gold) showing assigned missions, one-tap "Done!" submit, status badges, and sticker-book wishlist (curated categories only).
- **Mission completion feedback:** Immediate transition to `Pending Approval` with "Sent to Elf Inspection" confirmation; no fake urgency or surveillance copy.
- **Pending approval experience:** Clear "Waiting for Grown-Up Check" badge; prevents duplicate submission while in flight.
- **Parent approval experience:** Side-by-side mission title, child avatar/code name, point value, and single-click Approve / Redo actions with undo toast if needed.
- **Map unlock celebration:** Non-blocking celebration card + unlocked zone highlight; respects `prefers-reduced-motion`.
- **Error and empty states:** Friendly retryable errors (never raw stack traces), offline/queued banner, and first-mission onboarding prompt when no missions exist.
- **Accessibility & reduced-motion:** WCAG-aware contrast, keyboard navigation, ARIA live regions for status changes, and static/fade alternatives when `prefers-reduced-motion: reduce` is active.

## 7. Acceptance Tests (Given / When / Then)

1. **Happy-path approval & unlock (Successful):**
   - *Given* `Jordan Demo` assigns a `25`-point mission to `Sparkle Elf` (`Assigned`, household points `0`), *when* `Sparkle Elf` marks it complete (`Pending Approval`) and `Jordan Demo` approves it, *then* status is `Approved`, `Sparkle Elf` earns `25` points once, and `Reindeer Stables` unlocks.
2. **Redo loop (Unsuccessful / revision):**
   - *Given* a mission is `Pending Approval`, *when* `Jordan Demo` selects Request Redo, *then* status becomes `Redo Requested`, `0` points are awarded, and `Sparkle Elf` can resubmit to `Pending Approval`.
3. **Duplicate approval (Duplicate transition):**
   - *Given* a mission is already `Approved` with `25` points credited, *when* a duplicate approval request arrives (retry/double-tap), *then* the request is rejected/idempotent (`409` or no-op) and balance remains `25`.
4. **Invalid state jump (Unsuccessful):**
   - *Given* a mission is in `Created`, *when* `approve_mission` is invoked directly, *then* the transition is rejected and state remains `Created`.
5. **Cross-household / Kid Mode escalation (Unauthorized):**
   - *Given* an unauthenticated client or Kid Mode session without parent auth, *when* `approve_mission` or another household's mission ID is requested, *then* the server returns `401`/`403` and mutates zero records.
6. **PIN brute-force lockout (Unauthorized / rate limit):**
   - *Given* Kid Mode kiosk exit receives consecutive invalid PIN attempts past the threshold, *then* backoff/lockout engages and kiosk remains locked.
7. **Reduced-motion map unlock (Accessibility):**
   - *Given* `prefers-reduced-motion: reduce` is enabled and a threshold is crossed, *then* the location unlocks and displays a static/accessible celebration state without continuous particle motion.
EOF

# Deterministic verification check (no external tools required)
for req in \
  "Consolidated" \
  "Pending Approval" \
  "Redo Requested" \
  "401" \
  "403" \
  "prefers-reduced-motion" \
  "Given" \
  "When" \
  "Then" \
  "not production-grade server authorization"; do
  grep -Fq "$req" "$SPEC_PATH" || { echo "Missing required clause: $req" >&2; exit 1; }
done

git add "$SPEC_PATH"
git commit -m "docs(prod-001): add Mission Loop MVP functional specification"

if [[ "$POST_COMMENT" == "1" ]] && command -v gh >/dev/null 2>&1; then
  gh issue comment "$ISSUE_NUM" --body "Drafted PROD-001 specification on branch \`$BRANCH_NAME\` at \`$SPEC_PATH\`. Consolidated \`Completed\` into \`Pending Approval\`, documented idempotent ledger rules, PIN UI-only boundary, and Given/When/Then tests. Requesting CTO (Claude), CSO (Microsoft Copilot), Security review, and CEO approval before implementation (issue remains open)."
fi

echo "Wrote and committed $SPEC_PATH on branch $BRANCH_NAME (linked to $ISSUE_URL)."
