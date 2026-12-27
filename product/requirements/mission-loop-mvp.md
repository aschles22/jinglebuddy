# JingleBuddy — Mission Loop MVP Specification (PROD-001)

> **Status:** Approved for initial mock-data vertical slice design (CEO approval recorded 2026-12-27).  
> **Scope:** Local-first prototype specification. Production authentication, persistence, billing, and launch remain gated on CTO, Security, and Legal reviews.  
> **Data rule:** Fictional sample profiles only. Never include real child data or credentials.
>
> **Tracking:** [PROD-001 GitHub issue](https://github.com/aschles22/jinglebuddy/issues/2).

---

## 1. Personas & Fictional Sample Profiles

| Persona | Role | Allowed Data (MVP) | Excluded Data |
| :--- | :--- | :--- | :--- |
| **Parent (`Jordan Demo`)** | Adult account owner (18+) | Email (mocked in slice 1), display name, household ID, PIN hash (UI gate only) | Unnecessary demographics |
| **Child (`Sparkle Elf`)** | Shared-device Kid Mode user | Non-identifying nickname, cartoon avatar (`reindeer`), points balance | Email, password, real name, birth date, photo, voice recording |
| **Child (`Dasher 1`)** | Shared-device Kid Mode user | Non-identifying nickname, cartoon avatar (`snowman`), points balance | Email, password, real name, birth date, photo, voice recording |

> **PROPOSED / TO VALIDATE:** Free-tier child-profile count (1 free vs. multiple free profiles) is not finalized here and must be validated before launch.

---

## 2. Core User Stories

### Parent (Adult Dashboard)
- As a parent, I can create, edit, and assign missions (chores, kindness tasks, family adventures) with point values from reusable templates.
- As a parent, I can review `Pending Approval` missions and either **Approve** (awarding points once) or **Request Redo** (with an encouraging note).
- As a parent, I can toggle between the Parent Dashboard and PIN-gated Kid Mode on a shared device.
- As a parent, I can launch the December 24th static-route Santa flight tracker.

### Child (Kid Mode)
- As a child, I can see my assigned missions with large, friendly buttons and clear icons.
- As a child, I can mark a mission done to trigger the **Elf Inspection Station** animation and submit it for parent approval.
- As a child, I can view my household's unlocked North Pole zones as points grow from December 1–23.
- As a child, I can build a visual **Dear Santa** sticker-book wishlist using safe, curated categories and parent-moderated labels.

---

## 3. Mission State Machine & Point Rules

```text
Assigned ──(Child marks done)──▶ Pending Approval ──(Parent approves)──▶ Approved (+points once)
   ▲                                    │
   └──────(Parent requests redo)────────┘
                 (0 points)
```

- **State Transition Rules:**
  - `Assigned` → `Pending Approval`: Triggered by child in Kid Mode. Awards `0` points.
  - `Pending Approval` → `Approved`: Triggered by authenticated parent. Awards mission points **exactly once** (idempotent).
  - `Pending Approval` → `Redo Requested` (or back to `Assigned` with feedback): Triggered by parent. Awards `0` points.
  - Unauthorized state transitions (e.g., child calling approve action directly) must be rejected.
- **PIN Boundary:** The 4-digit Parent PIN is strictly a **shared-device UI gate** in the prototype. It is **not** server-side authorization. Real persistence must enforce household-level server-side auth and Row-Level Security (RLS).

---

## 4. North Pole Map Progression (Dec 1–23)

Cumulative approved household points unlock interactive SVG map zones:
1. **Reindeer Stables** — unlocks at `20` points *(PROPOSED threshold)*
2. **Toy Factory** — unlocks at `60` points *(PROPOSED threshold)*
3. **Sleigh Launchpad** — unlocks at `120` points *(PROPOSED threshold)*

On **December 24**, the map switches to a client-side animated Santa flight path driven by local time and a static JSON route (zero database reads).

---

## 5. Sticker-Book Wishlist Constraints

- **Allowed categories:** `Building`, `Books`, `Outdoor`, `Art`, `Games`
- **Moderation:** Short, parent-moderated item labels only.
- **Strictly excluded from Kid Mode:** External retail URLs, embedded shopping widgets, behavioral analytics, ad SDKs, third-party cookies, social feeds, and child-to-child friend lists.

---

## 6. UX States, Tone & Accessibility

- **Required UX states:** Loading skeletons, empty first-mission onboarding state, `Pending Approval` badge, offline/queued banner, clear error recovery, and reduced-motion/high-contrast alternatives for confetti, snow, and sound effects.
- **Design palette:** Pine green (`#14532d`), cranberry (`#991b1b`), warm cream, and antique gold.
- **Behavioral ethics:** Warm, positive encouragement only. No coercive streaks, shame, punishment, fake countdown urgency, or Santa surveillance threats.

---

## 7. Given / When / Then Acceptance Criteria

1. **Mission completion & approval (happy path)**
   - **Given** an `Assigned` mission worth `15` points for `Sparkle Elf`,
   - **When** `Sparkle Elf` marks it done and `Jordan Demo` approves it,
   - **Then** the mission status becomes `Approved`, `Sparkle Elf`'s balance increases by `15` exactly once, and the household North Pole progress meter updates.
2. **Duplicate approval idempotency**
   - **Given** a mission is already in `Approved` status,
   - **When** the approve action is triggered a second time,
   - **Then** no additional points are awarded and the balance remains unchanged.
3. **Redo requested**
   - **Given** a mission is in `Pending Approval`,
   - **When** `Jordan Demo` selects **Request Redo**,
   - **Then** the status changes to `Redo Requested` and `0` points are awarded.
4. **Kid Mode PIN boundary**
   - **Given** Kid Mode is active on a shared device,
   - **When** an incorrect PIN is entered repeatedly past the limit,
   - **Then** Kid Mode remains locked and retry rate-limiting engages.
5. **Wishlist privacy isolation**
   - **Given** Kid Mode is open,
   - **When** a child adds a sticker-book wishlist item,
   - **Then** only curated categories and labels are selectable, and zero external retail embeds or third-party trackers load.

---

## 8. Conditional & Deferred Scope

- **Conditional (launch capacity permitting):** Non-monetary custom rewards (e.g., *Hot Cocoa Night*), client-side printable Nice List certificates, parent-only revocable relative share links, recurring chores.
- **Deferred (post-MVP):** Parent-facing affiliate links, retail integrations, AI Santa conversations, year-round themes (*Space Explorer*, *Dino Quest*, *Summer Bucket List*), broad social features.

---

## 9. Open Validation Items & Risks

- **To validate:** Free vs. paid child-profile limit, seasonal pricing ($7.99 vs. $9.99), post-Christmas retention/wipe window vs. statutory rules, and *Happy Chores* competitor identity.
- **Risks:** Unverified server-side RLS/auth in prototype slices; December 24 timezone edge cases; qualified legal review required before public launch.