# Issue #32 — Adult Login Journey Discovery

- **Project:** JingleBuddy
- **Related Issues:** [#32](https://github.com/aschles22/jinglebuddy/issues/32), parent [#28](https://github.com/aschles22/jinglebuddy/issues/28)
- **Decision authority:** [DEC-004](../../governance/decision-register.md) — bounded discovery only
- **Workstream specification:** [issue-28-discovery-workstreams-v1-2026-12-27.md](issue-28-discovery-workstreams-v1-2026-12-27.md)
- **Status:** DISCOVERY COMPLETE (question inventory and dependency map). No login design, route, authentication, account, data, or code authorized.
- **Date:** 2026-12-28
- **Baseline commit reviewed:** `966122a8ed02d50e6b840a09d28604faf3e53728`
- **Author note:** Prepared as bounded discovery deliverable per founder request.

## Boundary reminder

This document is a **question inventory and dependency map only**. It does **not**:

- Propose screens, routes, flows, or UI
- Design authentication, sessions, recovery, or authorization
- Create or imply a child-login concept
- Authorize any implementation or persistence
- Waive Risk & Security, CTO, or CEO gates

`/login` does not exist. Do not imply that it does.

## 1. User-intention questions (unresolved)

Record intentions separately. Leave decisions open where evidence is unavailable.

| # | Question | Current status | Notes |
| --- | --- | --- | --- |
| Q1 | Is a future adult journey for **existing parent account holders** only, **new parent registration**, or **both**? | **Unresolved** | No product decision recorded. Must be explicit before any design. |
| Q2 | How does parent-initiated **Kid Mode** relate to adult sign-in once real auth exists? | **Unresolved** | Kid Mode today is a prototype route (`/kid`) with fictional data and a parent-gate concept. It is **not** a child login. |
| Q3 | Are **relatives** or restricted wishlist viewers part of the future account journey, or a **separate deferred** audience? | **Unresolved / likely deferred** | CPO and CSO treat relative access as a separate question. Do not design sharing or access under this issue. |
| Q4 | Which public Help, Privacy, Terms, and recovery links must remain available **outside** authentication? | **Partially answered by consensus** | Public trust pages must not be gated behind sign-in (see Issue #31). Account recovery links, if any, also need a non-authenticated path. |

## 2. Explicit audience distinctions

| Audience / intention | In scope for this inventory? | Guidance |
| --- | --- | --- |
| Existing parent (returning household) | Yes — as a question | Possible future sign-in user |
| New parent (first-time registration) | Yes — as a question | Possible future registration user |
| Child in parent-initiated Kid Mode | Boundary only | **Not** a child login. Parent initiates/controls. No child credentials concept in this phase. |
| Relative / restricted viewer | Deferred question | Do not design under this issue |
| Child-originated account or peer login | **Out of scope / prohibited for this phase** | No child login concept |

## 3. What must stay outside authentication

From CPO/CSO/CTO alignment and Issue #31:

- About / How It Works (when published)
- FAQ / Help (when published)
- Privacy (when published, post-counsel)
- Terms (when published, post-counsel)
- Contact / Support (when a real channel exists)
- Any future account-recovery entry points (must be reachable without an active session)

A future adult login surface may **link to** these, but must not be the exclusive path to them.

## 4. Dependency map (prerequisites before any design or build)

| Dependency | Why required | Gate |
| --- | --- | --- |
| Explicit product decision on Q1–Q3 | Avoid designing the wrong journey | Founder / CPO |
| Adult authentication approach (identity provider, credentials, MFA posture) | Security and architecture | CTO + Risk & Security |
| Session management model | Timeout, device, concurrent sessions | CTO + Risk & Security |
| Secure account recovery | Password reset / recovery without locking out parents | CTO + Risk & Security |
| Household authorization model | Who can act as parent; isolation between households | CTO + Risk & Security |
| Server-side authorization (not UI-only PIN) | Prototype parent-gate is not production auth | CTO + Risk & Security |
| Child-data and consent boundaries | Even adult login implies household/child context later | Risk & Security + qualified counsel as needed |
| Public trust pages available without login | Trust and legal discoverability | Issue #31 outcomes + counsel for legal pages |
| Separate CEO approval for implementation scope | DEC-004 authorizes discovery only | CEO |

**No authentication or authorization design or implementation may begin until the above are addressed and explicitly approved.**

## 5. What this inventory deliberately does not contain

- Wireframes, mockups, or screen flows
- Route definitions (`/login`, `/register`, etc.)
- Session cookie or token design
- Password, OAuth, or magic-link recommendations
- Kid Mode technical redesign
- Relative sharing design
- Any claim that `/login` exists or is scheduled

## 6. Acceptance criteria checklist (this deliverable)

- [x] User intentions and unresolved account-scope questions documented separately
- [x] No child login, authentication screen, route, session behavior, or implementation proposed
- [x] Server-side authorization, account recovery, household isolation, and security review listed as prerequisites
- [x] Existing parent, new parent, child in parent-initiated Kid Mode, and possible relative use cases explicitly distinguished
- [x] Unresolved product decisions marked unresolved; `/login` not implied to exist
- [x] Separate CTO, Risk & Security, and CEO approval required before any authentication or authorization design or implementation

## 7. Recommended next step

Founder / CPO: resolve Q1 (existing vs new vs both) and confirm relative access remains deferred. Only after those product decisions and Risk & Security + CTO readiness should any login requirements phase be requested from CEO.

**Refs:** #28, #32. No implementation is authorized.
