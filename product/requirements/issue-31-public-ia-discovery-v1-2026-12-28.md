# Issue #31 — Public Information Architecture Discovery

- **Project:** JingleBuddy
- **Related Issues:** [#31](https://github.com/aschles22/jinglebuddy/issues/31), parent [#28](https://github.com/aschles22/jinglebuddy/issues/28)
- **Decision authority:** [DEC-004](../../governance/decision-register.md) — bounded discovery only
- **Workstream specification:** [issue-28-discovery-workstreams-v1-2026-12-27.md](issue-28-discovery-workstreams-v1-2026-12-27.md)
- **Status:** DISCOVERY COMPLETE (documentation). No routes, content publication, or implementation authorized.
- **Date:** 2026-12-28
- **Baseline commit reviewed:** `966122a8ed02d50e6b840a09d28604faf3e53728` (main at branch creation)
- **Author note:** Prepared as bounded discovery deliverable per founder request. All candidate pages and labels are proposals only.

## Boundary reminder

This document inventories **candidate** public parent-facing information and a text-based navigation structure. It does **not**:

- Approve or implement any routes
- Draft final legal Privacy, Terms, or consent copy for publication
- Modify the merged two-gift landing prototype (PR #27 / Issue #19)
- Recruit participants or collect research data
- Waive Risk & Security, qualified counsel, or further CEO gates

Privacy, Terms, and any legal claims remain gated on qualified counsel review before any publication.

## 1. Candidate page inventory

All items below are **proposals**, not approved scope or existing functionality.

| Candidate page | Audience | Purpose | Proposed content owner | Navigation label (proposal) | Placement proposal | Review / gate dependencies |
| --- | --- | --- | --- | --- | --- | --- |
| About / How It Works | Adult parents evaluating JingleBuddy | Explain the parent-led mission loop, North Pole progression, and parent control | CPO / Product | About · How it works | Public footer or secondary nav; reachable without sign-in | CPO content review; no legal claims without counsel |
| FAQ / Help | Adult parents | Answer common questions: prototype vs real accounts, parent control, Kid Mode boundary, support, sharing limits, pricing when established | CPO / Product (support channel ownership TBD) | FAQ · Help | Public footer or secondary nav | CPO; actual support channel must exist before publishing contact claims |
| Privacy | Adult parents (and any required public notice audience) | Public privacy notice / policy | Founder + qualified counsel | Privacy | Persistent public text link (footer) | **Qualified counsel required before publication**; Risk & Security awareness |
| Terms | Adult parents | Terms of use / conditions | Founder + qualified counsel | Terms | Persistent public text link (footer) | **Qualified counsel required before publication** |
| Contact / Support | Adult parents seeking help | How to reach support; expected response expectations | Founder / ops (TBD) | Contact · Support | Public footer | Real monitored channel required before publishing; no child-directed contact flow |

**Explicitly out of public navigation (future authenticated only):** billing, profile, PIN/household management, account settings, referral tools, any child-profile controls.

## 2. Distinction: product explanation vs legal/policy

| Category | Candidates | Rule |
| --- | --- | --- |
| Product explanation | About / How It Works, FAQ product sections | Can be drafted and reviewed by Product/CPO; still proposal-only until CEO authorizes publication |
| Legal / policy | Privacy, Terms, consent statements | Drafts may be prepared for counsel, but **no publication** until qualified counsel review and explicit founder decision |
| Support operations | Contact / Support | Requires a real monitored channel; do not invent contact methods |

## 3. Draft sitemap (proposal only)

```
Public (no authentication)
├── /                          Existing two-gift landing prototype (unchanged)
│   └── Text links (proposal): About · FAQ · Privacy · Terms · Contact
├── /about                     PROPOSAL — How it works / product explanation
├── /faq                       PROPOSAL — Help & FAQ
├── /privacy                   PROPOSAL — gated on counsel
├── /terms                     PROPOSAL — gated on counsel
└── /contact                   PROPOSAL — gated on real support channel

Prototype (existing, fictional data; not production accounts)
├── /parent                    Sample parent experience
└── /kid                       Sample Kid Mode experience

Not proposed / not existing
├── /login                     Explicitly unresolved; see Issue #32
└── Any referral route         Explicitly unresolved; see Issue #33
```

**Navigation principle (from CPO/CSO/CTO consensus):** Use visible, descriptive HTML text links (footer or secondary strip). Do **not** use decorative stocking/gift image hotspots as the only path to trust or legal information.

## 4. Proposed navigation labels and placement

- **Primary landing experience:** Keep the approved two-gift entry (For Grown-Ups → `/parent`, Kid Mode → `/kid`) unchanged.
- **Secondary / footer (proposal):** plain text links in a consistent order, e.g. `About` · `FAQ` · `Privacy` · `Terms` · `Contact`.
- Labels should be short, adult-oriented, and keyboard-accessible.
- Do not imply that `/login` or other unimplemented routes exist.

## 5. Existing vs proposal-only

| Item | Status |
| --- | --- |
| Two-gift homepage linking to `/parent` and `/kid` | Existing approved prototype |
| Prototype notice (“sample data… nothing is saved”) | Existing |
| About, FAQ, Privacy, Terms, Contact pages | **Proposal only** — no routes or content exist |
| `/login` | Does not exist; see Issue #32 |
| Referral landing | Does not exist; see Issue #33 |

## 6. Parent-comprehension measures (outline only)

No recruitment or data collection is authorized under this issue.

**Future test outline (requires separate protocol + founder authorization):**

1. Can an adult parent find Privacy and Terms without signing in?
2. Can they explain the parent-led mission loop after reading About/How it works?
3. Do they understand that the current experience is a prototype with sample data?
4. Do text footer links outperform (or at least equal) any image-only discovery path?

Pass/fail criteria, sample size, and stop rules would be defined in a later, separately reviewed research plan—not in this deliverable.

## 7. Open decisions and content owners

| Open decision | Owner for resolution | Notes |
| --- | --- | --- |
| Exact set of public pages for first publication | Founder + CPO | Start small: About + FAQ + Privacy + Terms is the maximum candidate set |
| Content owner for About/FAQ copy | CPO | |
| Legal copy readiness | Founder + qualified counsel | Gate before any publication |
| Support channel and Contact content | Founder | Do not publish fictional contact methods |
| Footer vs secondary-nav placement | CPO / design | Prefer accessible text links |
| Whether Contact is a page or mailto/help form | Founder | |

## 8. Risks and dependencies

- **Legal discoverability:** Hiding Privacy/Terms behind imagery or login would undermine trust and may create compliance gaps; text links outside auth are required in any future design.
- **Counsel gate:** No Privacy or Terms publication without qualified counsel.
- **Risk & Security:** Remains PENDING from Issue #28; not waived.
- **Prototype expectation:** Any new public page must not imply real accounts, persistence, or production readiness.
- **No child data** in scope for this workstream.

## 9. Acceptance criteria checklist (this deliverable)

- [x] Candidate pages explicitly labeled as proposals, not approved routes or content
- [x] Public information proposed as reachable without authentication
- [x] Proposed links are descriptive text links, not image-only hotspots
- [x] Privacy, Terms, consent, and legal claims gated on qualified counsel
- [x] Content owner and approval dependency identified for each candidate
- [x] No code, routes, legal copy for publication, participant recruitment, or external release produced

## 10. Recommended next step

Founder / review coordinator: confirm or refine the candidate set and open decisions above. Any move from discovery to content drafting or implementation requires a new explicit CEO decision and the applicable CPO / Risk & Security / counsel reviews.

**Refs:** #28, #31. No implementation is authorized.
