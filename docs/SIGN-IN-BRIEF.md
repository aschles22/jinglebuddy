# Sign-in, device and session architecture: working brief

Snapshot date: 2026-12-29 · Code at `main` commit `852d33b` · Tracking issue: #52 · Owner: Aaron (founder)

## Instructions for the AI assistant reading this

- **Task:** help Aaron answer the open questions in section 4, one at a time. Start with Q1.
- **Do not implement.** No code, dependencies, Supabase project, or configuration. Nothing here authorizes a build.
- **Separate** approved decisions (section 2), proposals and open questions. Only Aaron approves. A recommendation is not approval.
- For each question: explain the options in plain language, give trade-offs and a recommendation, then wait for his answer.
- Verify vendor behaviour against current official documentation. Do not rely on memory.
- Do not give legal determinations. List questions for qualified counsel.
- Never put secrets or real household or child data in prompts or files. The repository is public.
- Follow `AGENTS.md`. This Next.js version has breaking changes: read `node_modules/next/dist/docs/` before proposing code structure.
- **When done,** produce (a) a short entry for `docs/DECISIONS.md`, (b) a flow for each visitor type, (c) the list of questions still open.

## 1. Where the project is

**Stage:** local prototype with fictional data. Not deployed for public use and not approved for launch.

**Stack:** Next.js 16.5.3 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, Vitest, Playwright, GitHub Actions. No database, no backend API, no auth library.

| Route | What it does | Access today |
| --- | --- | --- |
| `/` | Two-gift homepage: For Grown-Ups, Kid Mode | Open |
| `/kid` | Child picker, that child's missions, North Pole map. Locks the grown-up screens on entry | Open |
| `/parent` | PIN screen, then dashboard: assign, edit, approve, redo | Client-side PIN `1234` |
| `/faq` | Help for grown-ups | Open |

| Area | Today | File |
| --- | --- | --- |
| Household | One hard-coded fictional household, two child profiles | `lib/mock-household.ts` |
| Business rules | Pure functions with role and household checks | `lib/mission-loop.ts` |
| State | React context in the browser | `components/game.tsx` |
| Storage | `localStorage` key `jinglebuddy.prototype.v1`; no cookies | `lib/persist.ts` |
| PIN | Screen gate only; its 30-second lockout resets on reload | `components/parent-gate.tsx` |

**Not real security:** role checks run in the browser and can be bypassed. There is no identity, server authorization or cross-device sync.

**10-point plan:** steps 1-7 built. Remaining: 8 configurable profile limits; 9 parent privacy and deletion controls; 10 real parent authentication, server-enforced household isolation and launch gates.

**Related issues:** #52 (this topic), #44 (data inventory and threat model, priority P0), #32 (adult login journey discovery), #28 (information architecture and referral exploration).

**Related documents:** `docs/compliance/authorization-threat-model.md`, `data-inventory.md`, `privacy-review-checklist.md`. These are working drafts. The data inventory records prototype progress in browser `localStorage`; it is not server-side persistence or a secure store.

## 2. Approved direction (Aaron, 2026-12-29)

Direction for design. It does not authorize implementation.

1. Real sign-in is cookie based: a secure, server-set cookie ties a device to the parent's household.
2. Only adults have accounts. Children do not log in. Kid Mode is a restricted mode on a device a parent has set up.
3. First visit: a parent signs up. A child on an unlinked device who taps Kid Mode sees "Ask a grown-up to set this up".
4. Return visit on a linked device: Kid Mode opens to the child picker.
5. Returning to grown-up screens takes the parent PIN, checked by the server.
6. The server, not the screen, stops Kid Mode from performing parent actions.
7. Supabase is the expected provider for database and authentication.

## 3. Constraints

- Parent-first. No child-facing ads, trackers, social features, chat or retail links.
- Child profiles use non-identifying nicknames and avatars.
- Parent approval is required before points are awarded.
- Accounts, child data, payments, publishing, secrets, dependencies, automation and rule changes need Aaron's approval.
- Children's privacy law needs qualified legal advice before launch.

## 4. Open questions

All are **unanswered**. Q1-Q6 come from issue #52. Q7-Q9 were added during a prior architecture review.

| ID | Question | Why it matters | Options or notes |
| --- | --- | --- | --- |
| Q1 | Shared family device, a child's own device, or both? How is a second device linked and removed? | Biggest effect on scope | Shared only is the smallest. Own devices need pairing, a device list and revocation |
| Q2 | How long does a device stay linked? What happens when cookies are cleared? | Convenience versus risk on lost or shared devices | Fixed or rolling expiry; parent-initiated sign-out of all devices |
| Q3 | What does each first-time and returning visitor see, parent and child, linked and unlinked? | Defines routes and screens | Section 2 covers the outline; error, expired and signed-out states are open |
| Q4 | How are forgotten passwords and PINs recovered? | A child must not be able to trigger recovery that opens parent screens | Depends on the sign-in method (Q7) |
| Q5 | What consent, notice and privacy rules apply to cookies and children's data? | Launch blocker | Needs counsel. See the privacy checklist |
| Q6 | How is Supabase set up: which features, plan, region, and row-level security design? | Isolation between households and running cost | Provider direction is set; configuration is not |
| Q7 | How does a parent sign in: email and password, emailed link, or Google/Apple? | Recovery, friction and data collected | Emailed links avoid passwords but a child with inbox access could use them |
| Q8 | On a linked device in Kid Mode, how is the parent's session restricted? | If the cookie carries full parent rights, a child could reach parent data directly | For example a server-tracked mode, or a separate limited device credential. Check what Supabase supports, including whether its session cookies can be hidden from page scripts |
| Q9 | Where is the PIN stored, how are attempts limited, and how often is it asked? | The current PIN is not security | Store only a hash on the server; rate limit per household and device |

## 5. Suggested order

Q1 → Q7 → Q8 → Q3 → Q9 → Q2 → Q4 → Q6, with Q5 raised with counsel early.
