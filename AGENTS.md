# JingleBuddy | Project Constitution and AI Executive Operating Manual

> **Status:** Living source-of-truth document, version 0.6, established December 27, 2026.
> **Repository:** Public, founder-controlled (confirmed 2026-12-28; see DEC-005). **Brand:** JingleBuddy is a working name, not legally cleared.  
> **Read this entire file before planning, coding, reviewing, or proposing strategic changes.**

## 0. How agents must use this file

This file is the **shared context and standing instruction set** for GitHub Copilot and other authorized AI assistants. It combines project vision, business assumptions, product scope, architecture, governance, and initial work queue. Treat it as an evolving project charter, **not** proof that any described functionality already exists.

1. Before acting, inspect the repository and identify what is actually implemented. Do not invent files, tests, integrations, credentials, customers, or completed work.
2. Distinguish **DECIDED**, **PROPOSED / TO VALIDATE**, **DEFERRED**, and **BLOCKED / REQUIRES REVIEW**. An agent's suggestion never silently becomes an approved decision.
3. Honor the founder's latest explicit direction over older proposals. Document conflicts in an issue or decision record.
4. Keep code, decisions, specifications, and test evidence in the repository. A chat transcript is not the source of truth.
5. Work in small, reviewable units; use branches and pull requests where supported. Do not commit secrets or real child data.
6. Never claim to have run tests, obtained legal clearance, published content, or deployed software without evidence.
7. When uncertain, give a recommendation and label the assumption. For a reversible low-risk implementation, choose the smallest sensible option and document it.
8. Any changes to this charter must be explicit, reviewed, and logged in a changelog or pull request.

## 1. Mission and strategic positioning [DECIDED]

**Working product name:** JingleBuddy / JingleBuddy Family Christmas Adventure. Earlier internal project name: North Pole Command Center.

**Tagline:** Small missions. Big Christmas magic.  
**Campaign line:** The Nice List Starts at Home.  
**Homepage concept:** Make December magical. Make everyday chores an adventure.

Build a **parent-first Christmas family adventure** for households with children approximately **ages 4–10**. A parent assigns chores, kindness tasks, or family missions; a child completes them in a playful kiosk experience; the parent approves; earned points unlock a shared interactive North Pole. A child-friendly wishlist and a reliable Christmas Eve Santa tracker support the central experience.

**We are not positioning as another standalone Santa tracker.** The strategic wedge is a delightful, repeatable **mission → completion → parent approval → points → North Pole progression → celebration** loop that connects brief digital interactions with useful offline family activity.

### Equal business objectives [DECIDED]
- **Market share / household adoption** and **profitability / sustainable unit economics** are equally important.
- Prioritize activated households, retention, referrals, parent trust, and contribution margin, not vanity registrations alone.
- Preserve a genuinely valuable free tier. Test whether multiple child profiles should be free rather than assuming one free profile is optimal.
- Keep costs lean and local/free where practical, without sacrificing child safety, quality, or legal review.
- Build independently. **Do not propose or discuss acquiring Wish Jar or its IP unless the founder explicitly reopens that topic.** Wish Jar remains a competitor for product benchmarking only.

## 2. Founder and AI executive suite [DECIDED roles; implementation evolving]

**Founder / CEO / Board Chair: Aaron.** Owns vision, scope, spending, sensitive approvals, release and launch decisions. AI agents are advisers or bounded executors, not legal corporate officers.

| Function | Designated AI / owner | Mandate | Boundaries |
| --- | --- | --- | --- |
| Chief Strategy Officer (CSO) | Either-Or: Microsoft Copilot **or** Grok (xAI) | Strategy, competition, cross-functional synthesis, decision briefs, unit-economics & incentive pressure-testing | Active CSO is declared per work item. The non-active CSO may be consulted but does not own the recommendation. |
| Chief Marketing Officer (CMO) | ChatGPT / OpenAI | Brand, content, SEO, distribution, acquisition experiments | No unsupervised publication, ad spending, pricing changes |
| Chief Technology Officer (CTO) | Claude | Technical architecture, coding standards, implementation, engineering review | No unilateral production/security/billing changes |
| Chief Product Officer (CPO) | Gemini | Requirements, UX, usability, feature prioritization, product comparisons | No unilateral scope commitments |
| Chief Financial Officer (CFO) | Finance-focused agent, provider TBD | Pricing tests, budgets, unit economics, scenario analysis | No payments, purchases, or financial commitments |
| Chief Risk & Security Officer | Independent review agent, provider TBD | Child privacy, security threat modeling, vendor review, compliance escalation | Not a substitute for qualified counsel or a security audit |

**Operating principle:** Every AI executive may recommend; every executive must document; no executive may silently change company strategy. Encourage disagreement backed by evidence, not consensus for its own sake.

### Standard executive deliverable
Each material proposal must state: **decision requested; context; recommendation; alternatives; customer impact; cost; privacy/security impact; dependencies; acceptance criteria; owner; status; evidence; open risks.** The CEO approves material changes.

### Decision authority
- **CEO approval required:** pricing, free/paid entitlements, brand, launch, budgets, scope expansions, external publication, production deployments until delegated, user data policies, vendor/API spending.
- **Security review plus CEO approval:** authentication, authorization, child data, consent, retention/deletion, external AI integration, private sharing, production secrets.
- **Engineering review plus automated tests:** routine code merges; protected main branch where available.
- **Qualified legal counsel required:** trademark clearance, privacy/child protection determinations, terms, cross-border compliance, material IP agreements.

### 2.1 Either-Or Strategy Protocol (CSO)

- **Default active CSO:** Microsoft Copilot.
- **Switch triggers** (any one is sufficient):
  1. Token / context pressure on the current provider.
  2. Founder explicit request (“switch to Grok” / “switch to Copilot”).
  3. Task-type preference (Grok preferred for first-principles economics, incentive design, brutal prioritization and launch-gate realism; Copilot preferred for long-document structured synthesis).
- **On every switch:**
  - Outgoing CSO (or founder) produces a short Handoff Note using `governance/templates/cso-handoff.md`.
  - Incoming CSO must read the handoff + current decision register + relevant issue before continuing.
  - The switch is recorded in the decision register and in `governance/ACTIVE_CSO.md`.
- Both CSOs may be asked for parallel opinions on high-stakes items, but **one** remains the formal owner of the recommendation.
- Material strategy decisions still require explicit CEO approval. AI agents never approve on behalf of the founder.

## 3. Product requirements [MVP proposed, subject to validation]

### Users and access
- Only adults (18+) register, authenticate, own accounts, manage billing and sharing.
- Child profiles use non-identifying nicknames, cartoon avatars, and points. Avoid child emails, passwords, real names, birth dates, photos and voice recordings in the initial product.
- Full-screen **Kid Mode** on a shared device. A parent PIN gates the return to adult settings, billing, external links, and sharing. **PIN alone is not server-side authorization.**
- No child-to-child friends, discovery, chat, social feeds, advertising, or retail links.

### Essential launch experience
1. Parent household setup and authentication.
2. Create/edit/assign chores, kindness missions, or family tasks; provide easy templates.
3. Child marks a task complete; status becomes **Pending Approval**.
4. Parent reviews and approves or requests redo; award points only on approval.
5. Animated **Elf Inspection Station** feedback, confetti/snow/sound with reduced-motion/accessibility alternatives.
6. Interactive North Pole map with unlockable **Reindeer Stables**, **Toy Factory**, **Sleigh Launchpad**, etc. December 1–23 progression.
7. Sticker-book **Dear Santa** wishlist using curated categories (Building, Books, Outdoor, Art, Games) and parent-moderated labels; no child-facing retailer embeds.
8. December 24 Santa flight experience using a static route and client-side animation, with timezone correctness, caching, accessibility, slow-network fallback, and load testing.

### Conditional launch features
- Parent-defined non-monetary rewards, e.g. Hot Cocoa Night.
- Client-generated printable Nice List certificates (no child content sent to third-party document APIs).
- Parent-generated **unguessable, scoped, revocable** links for approved wishlists to relatives, including gift reservation without revealing surprises to the child.
- Calendar scheduling and recurring chores if usability and launch capacity permit.

### Deferred pending validation
- Affiliate commerce (only parent-facing if ever adopted), retail integrations, advanced AI Santa conversations, year-round skins (Space Explorer, Dino Quest, Summer Bucket List), broad social features, elaborate minigame catalog.
- Do not introduce external LLM processing of child-entered content without a separately approved privacy/security/legal design.

### Quality and experience principles
- Fast onboarding and first mission; child-friendly text and interaction; responsive on phones/tablets/shared displays.
- Whimsical, nostalgic storybook style: **pine green, cranberry, warm cream, antique gold**, illustrated workshop/paper textures, friendly elf helper.
- Positive encouragement, never shame, punishment, coercive streaks, fake urgency, or Santa surveillance threats.
- Short screen time that motivates real-world helping, not endless engagement loops.
- WCAG-aware accessibility, keyboard support, sufficient contrast, reduced motion, clear error and offline states.

## 4. Competitive intelligence [ONGOING]

**Required comparison set:** Google Santa Tracker; Happy Chores; Santa Check-In; Wish Jar; GiftCircle; JollyTrack; NORAD Tracks Santa.

| Competitor | Known competitive strength / area to verify | Our proposed response |
| --- | --- | --- |
| Google Santa Tracker | Free Santa village, games, education, flight | Household-specific continuity, chores, parent approval and unlocks |
| NORAD | Trusted Christmas Eve tradition, tracker, media, languages | Daily November–December usefulness and reliable free tracking |
| Happy Chores | Exact named product not confidently verified | Identify correct product before claiming features; benchmark chore setup, scheduling, rewards |
| Santa Check-In | Parent behavior records, animated Santa feedback, offline privacy | Constructive mission workflow and deeper family progression |
| Wish Jar | Family gift lists, gift claims, budgets, advent, kindness, Santa features | Make verified chores and North Pole unlocks notably more engaging |
| GiftCircle | Wishlists, private gift reservations, budgets / events | Integrated parent-controlled kid experience and family coordination |
| JollyTrack | Countdown, tracking, wishlists, gift planning, Secret Santa | One coherent family mission-and-reward ecosystem |

Do not assert superiority without testing. Maintain dated evidence, screenshots, onboarding and pricing observations. Score each on task time, friction, visual delight, parental control, data practices, pricing, sharing, accessibility, reliability, and repeat engagement. **Win on execution and integration, not feature count.**

## 5. Pricing and financial posture [PROPOSED / TO VALIDATE]

- **Family Pass:** one-time seasonal purchase, launch test **$7.99 versus $9.99**; original business blueprint considered $9.99–$14.99 and illustrative $12.99 economics.
- Original free concept: one child, five active chores, five wishlist stickers, North Pole map and Dec 24 tracker. **Growth-first revision:** test free multiple-child access and monetize advanced customization, scheduling, family coordination, unlimited chores and keepsakes. Final entitlements NOT approved.
- **2027 marketing cash cap: $400**, excluding engineering, legal, base operations, transaction fees, taxes, refunds and founder time.
- Allocation: domain/basic setup **$25**; beta thank-yous **$50**; creator/referral pool **$100**; controlled ads **$150**; contingency **$75**.
- Base planning goal: **500 waitlist signups by October**, **15–25 beta families in September**, **1,000 activated households by December**, **5%–7% free-to-paid** as a hypothesis (50–70 paid passes).
- At **$9.99** and 1,000 activations, illustrative gross revenue **$499.50–$699.30**, before all expenses.
- Original 20,000-free-signup scenario and 1,000–1,400 paid passes are **stretch**, not first-season base forecasts. At $9.99 that implies $9,990–$13,986 gross; at original $12.99 it implies $12,990–$18,186.
- No defensible total addressable market estimate has been established. Do not fabricate one.
- Validate conversion and contribution margin before paid growth. Monitor free-household cost-to-serve.

## 6. Marketing strategy [PLAN]

**Positioning:** “Make December magical. Make everyday chores an adventure.” Parent-intent marketing only; do not target children with ads or manipulative calls to action.

**Channel system:**
- SEO / useful pages: Christmas chore chart, reward chart, kindness missions, parent-controlled Santa app, North Pole adventure, pricing. Publish one useful asset or substantial refresh monthly.
- Pinterest: repurpose printable assets, target 3–5 pins/week.
- Instagram/TikTok/Shorts: approximately two short screen-recorded product demonstrations/week; do not require children's faces.
- Parent communities: two genuinely helpful contributions/week, respecting community rules.
- Micro-creators: 10–15 prospects/quarter, product demos and disclosed affiliate/referral arrangements; suggested 20% commission only after economics/legal review.
- Email: parent-only opt-in, welcome printable, everyday problem, mission loop demo, launch invite, and Family Pass explanation after meaningful use.

**First six content assets:** Christmas Chore Chart PDF; 25 Elf-Approved Missions; 7-Day Family Kindness Challenge; Christmas Reward Chart; Parent Guide to a Parent-Controlled Santa Wishlist; How the North Pole Unlocks walkthrough.

**Organic loop hypothesis:** parent finds printable → joins waitlist → activates household → completes mission → parent shares approved wishlist with relatives → relatives discover product → some become new parent households. Validate, don't assume virality.

**Metrics:** qualified parent sessions, opt-in conversion, activated households, weekly household retention, parent-reported usefulness, approved mission completion (without ad profiling), referrals, paid conversion, contribution margin, checkout failures, tracker availability.

## 7. 2027 delivery calendar [TARGETS]

| Period | Product priority | Market priority |
| --- | --- | --- |
| Jan–Mar | Development environment, architecture, privacy data map, local vertical slice, parent auth design | 20 parent interviews; landing page; 150 cumulative waitlist signups by March |
| Apr–Jun | Kid Mode, mission approval, map progression, wishlist | Working demos, kindness challenge; 300 cumulative waitlist by June |
| Jul–Aug | Payments, scoped family links, certificates, privacy/terms review | Recruit 15–25 beta families; 400 cumulative waitlist by August |
| September | Closed beta and remediation | 15–25 families; 450 cumulative waitlist; prioritize top five issues |
| October | Load/security/accessibility testing; launch gates | 500 waitlist; creator preparation; support FAQ |
| November 1 | **Target public launch** subject to go/no-go | Free activation, controlled acquisition, initial paid conversion |
| December | Weekly missions, Christmas Eve resilience and incident readiness | 1,000 cumulative activated households; 5%–7% paid conversion hypothesis |

Original estimated founder capacity: **10–15 hours/week**. Protect the critical path; a reliable mission loop beats a broad, unfinished feature set.

## 8. Local-first architecture [RECOMMENDED, NOT YET IMPLEMENTED]

**Initial workstation:** Windows 11 + WSL2 Ubuntu + VS Code + Git + GitHub + supported Node.js LTS. Repository is private; README was initialized; GitHub Copilot has been installed. Do not assume WSL, Node, Docker, or app dependencies are already installed.

**Application stack:** Next.js / React / TypeScript / Tailwind CSS; motion library only when justified. Supabase PostgreSQL + Row-Level Security and parent-only Supabase Auth when real persistence is needed; Stripe Checkout for adult-only payments; client-side PDF generation; privacy-minimized parent-facing analytics; hosting evaluation between Vercel and Cloudflare. Check current pricing, terms and compatibility before selecting services.

**Build locally with mock data first.** Introduce Supabase, hosted auth, payment processing, production analytics and deployment incrementally after proving the first user journey. Do not put real household data in mock fixtures, demos or AI prompts.

**Quality stack:** lint, TypeScript type checking, Vitest unit tests, Playwright end-to-end tests, dependency/security scanning and GitHub Actions CI. Keep production config and secrets outside Git.

**Suggested future repository directories:**

```text
.github/                 # Copilot instructions, issue/PR templates, workflows
app/                     # Next.js routes: marketing, parent, kid
components/              # Reusable UI
lib/                     # Data, auth, authorization, security
product/                 # Feature requirements, roadmap, UX
company/                 # Vision, strategy, executive decisions
executives/              # Role charters and proposals
engineering/             # Architecture and technical decisions
marketing/               # Campaigns, research, content
finance/                 # Budget and scenarios
governance/              # Decision register, approval policies
docs/compliance/         # Data inventory, privacy review, threat models
tests/                   # Unit, integration and E2E
AGENTS.md                # This shared operating manual
README.md                # Human onboarding
```

Do not create all directories merely for appearance; add them when their first meaningful file exists.

### First complete vertical slice [NEXT]
1. Parent dashboard using local sample household data.
2. Create and assign a mission with points.
3. Child enters mock Kid Mode and marks it done.
4. Parent sees Pending Approval and approves.
5. Points update and first North Pole zone unlocks.
6. Automated tests cover the full flow and unauthorized transitions.

No actual child data, production payment, or real login required for this prototype. Label prototype PIN as **not production security**.

## 9. Cross-AI synchronization and automation [RECOMMENDED]

**Do not consolidate into one AI vendor simply for convenience. Consolidate project knowledge, approvals and execution in GitHub.**

**Phase 1 (now):** Markdown project constitution, private GitHub, issues, branches, PRs, decision register and manual cross-AI handoffs. Each agent reads this file plus relevant current specs.

**Phase 2:** Optional local Docker services, **LiteLLM** as a multi-provider API gateway, **Ollama** for local open-weight model experiments, and **Open WebUI** as a convenient interface. Verify provider API availability and separate API billing; consumer subscriptions do not automatically confer API usage.

**Phase 3:** Optional **n8n** for review/notification workflows and **LangGraph** only if stateful multi-agent complexity is justified. Avoid building an orchestration platform that consumes the JingleBuddy development budget.

**Phase 4:** Bounded asynchronous coding agents, GitHub Actions or supported agentic workflows. Agent may read a ticket, work on an isolated branch, run tests and open a PR. **No autonomous production deployment, secret access, child-data processing, payment or high-risk merges without explicit approval.**

**Cross-agent handoff format:**

```markdown
# Handoff: [issue or feature]
Owner / role:
Status: Proposed | In progress | Review | Approved | Blocked
Goal and user value:
Relevant source files and decisions:
Constraints and non-goals:
Changes proposed / files changed:
Tests run and actual results:
Privacy/security considerations:
Costs and dependencies:
Decision needed from CEO:
Next accountable owner:
```

**Standard flow:** issue/spec → assigned executive recommendation → implementation branch → CI tests → independent functional/security review as appropriate → CEO approval where required → merge → update decision log and documentation.

**Decision record template:** ID, date, status, owner, context, options, recommendation, rationale, CEO approval, impact, rollback/revisit trigger, linked issue/PR.

## 10. Security, child privacy and trust [NON-NEGOTIABLE]

This is a child-directed experience with parent-owned accounts. That design **does not automatically remove COPPA, GDPR-K, UK, Australian, state-law or other obligations**. Do not describe the product as “zero legal risk,” “COPPA-certified,” “100% safe,” or “official Santa tracker.” Legal counsel must assess applicable rules before external launch.

- Maintain a field-by-field and vendor-by-vendor data inventory: nicknames, avatars, points, parent email, IPs, device/session identifiers, logs, support artifacts, cookies, share links, backups, payments.
- No third-party trackers, ad SDKs or behavioral profiling in Kid Mode; no unmoderated social or external retail embeds.
- Use server-side authentication and authorization, household-level access controls and tested RLS policies. Parent PIN is only an additional interface gate; hash/store it securely, rate-limit attempts, and design secure recovery.
- Share links must be random, narrow in scope, revocable, and ideally expire. Never expose household records via guessable IDs.
- Enforce least privilege, secret isolation, secure dependencies, input validation, CSRF/XSS protections, logging minimization, backups and restore tests.
- Document parent notice/consent and access/deletion procedures as required; review a proposed **60-day post-Christmas** wipe against statutory retention, tax/payment records, backups and service logs.
- Perform accessibility, threat-model, load, abuse-case and incident-response reviews before launch.
- Escalate any discovered child privacy or security risk immediately. Do not work around safety gates to meet marketing deadlines.

## 11. Launch go/no-go gates [BLOCKING]

- Working brand and domain legally cleared or replacement selected.
- Qualified privacy/legal review completed; policies match actual data flows.
- Parent account recovery, PIN, authorization, household isolation, consent and deletion tested.
- Checkout, refunds and paid entitlement enforcement tested with adult-only access.
- Beta-critical usability and security findings resolved.
- Map and Christmas Eve tracker validated on supported devices, timezones, reduced-motion and slow networks.
- Static/client-side route, CDN/cache behavior, fallback, peak load and incident runbook tested.
- SEO/landing pages, parent email, creator disclosures and support FAQ accurate and ready.

If a blocking gate fails, **delay launch or disable the affected feature**. No marketing urgency overrides trust or reliability.

## 12. Current project state [AS OF DECEMBER 27, 2026]

**Completed / known:**
- Initial business plan and technical blueprint drafted.
- Twelve-month marketing plan drafted.
- Integrated 2027 strategy PDF created.
- Competitive set identified; growth and profitability jointly prioritized.
- Multi-AI executive structure and shared-repository governance proposed.
- Repository was private on 2026-12-27; Aaron confirmed PUBLIC visibility on 2026-12-28 (see DEC-005). This does not authorize external MCP access, additional content publication, or product launch.
- Next.js app with lint, type check, unit and browser tests and CI.
- Mission-loop prototype with fictional, in-memory data, following PROD-001 spec v0.2.

**Not yet built or verified:**
- Saving data, real sign-in, server authorization, database, hosting, payments, wishlist, tracker.
- JingleBuddy trademark/domain clearance and final paid/free tier design.
- Exact Happy Chores competitor identity.

**Immediate priority:** Save prototype progress on the device (ENG-004); continue SEC-001 compliance documents (Issue #44) toward an independent risk review. Prototype implementation does not authorize public release.

## 13. Immediate backlog [ORDERED]

- [x] **BOOT-001**, **BOOT-002**, **BOOT-003** Repository instructions and local tooling.
- [x] **GOV-001** Decision register, role charters, issue and PR templates.
- [x] **PROD-001** Mission-loop specification.
- [x] **ENG-001**, **ENG-002**, **ENG-003** App scaffold and mission-loop prototype.
- [x] **PROD-019** Two-gift landing prototype reviewed by CTO (2026-12-28, [assessment](governance/reviews/CTO-ISSUE-19-LANDING-SPLASH-v3-2026-12-28.md)); implementation commit `f275867` is contained in `main`. Prototype only; no public release.
- [x] **ENG-004** Save prototype progress on the device (2026-12-28, branch `sec/issue-44-compliance-kickoff`: localStorage persistence, unit + e2e coverage). Awaiting CI + review merge.
- [ ] **SEC-001** Data inventory, authorization threat model and privacy review checklist started (Issue #44; kickoff documents drafted under `docs/compliance/`, status PROPOSED).
- [ ] **MKT-001** Prepare parent interviews, brand clearance workstream and initial waitlist/printable plan.
- [x] **OPS-001** Branch protection enabled on `main` (2026-12-28; required CI status check, admin enforcement, force-push and deletion disabled).

## 14. References and maintenance

**Internal source documents (authoritative context, not automatically present in repo):**
1. *North Pole Command Center — Business Plan*, December 2026, five pages.
2. *JingleBuddy 12-Month Marketing & Growth Plan 2027*, prepared December 27, 2026, sixteen pages.
3. *JingleBuddy Integrated Product, Technology, Growth & Launch Strategy*, December 27, 2026, nine pages.

**Public research to revisit:** official NORAD Santa tracker and press releases; Google Santa Tracker; public product listings/sites for Santa Check-In, Wish Jar, GiftCircle and JollyTrack; FTC COPPA guidance; USPTO trademark guidance; GitHub Copilot custom-instruction documentation. Verify current facts before publishing competitive, legal or pricing claims.

**Update policy:**
- Maintain a dated changelog at the bottom of this file until a dedicated `governance/decision-register.md` exists.
- When a proposal is approved, mark its status and link its decision record; do not overwrite history without noting the change.
- Reconcile business goals, roadmap, technical implementation and marketing promises monthly.
- Keep this file as a concise orientation and policy layer over time; move detailed specs into linked files when it becomes too large for reliable AI context ingestion.

### Changelog
- **2026-12-27 / v0.1:** Initial consolidated project constitution created from business plan, marketing plan, strategy, competitive analysis and multi-AI executive operating model. All unimplemented technology and unvalidated economics explicitly labeled.
- **2026-12-27 / v0.2:** Added the Missing Executive Approval Protocol; no pending approval was changed.
- **2026-12-27 / v0.3:** Linked the founder-approved Portable Markdown Recommendation Export Policy; policy rollout is tracked separately and takes effect when its PR is merged.
- **2026-12-27 / v0.4:** Updated current state (section 12) and backlog (section 13) to match the repository. No policy or scope change.
- **2026-12-28 / v0.5:** Recorded the founder-confirmed public repository visibility in section 12 and DEC-005. This does not approve external agent access, product release, or public deployment.
- **2026-12-28 / v0.6:** Added review levels and the engineering agent team (section 16, DEC-006); export depth now follows the level.
- **2026-12-28 / v0.7:** Marked PROD-019 landing prototype as CTO-reviewed and contained in `main`; marked OPS-001 branch protection as enabled; noted SEC-001 kickoff (Issue #44) with draft documents under `docs/compliance/`. No policy or scope change.

## 15. Missing Executive Approval Protocol

This protocol is mandatory for every AI agent working in this repository. Executive role descriptions define responsibilities; they are not evidence that a person or provider has reviewed or approved a specific artifact.

### Required action when approval is missing

When an agent identifies a missing required executive approval, it must create or update a structured Executive Review Request and link it to the related GitHub Issue. Reuse the existing issue and review request when one exists; do not create duplicates. When repository permissions are unavailable, prepare a complete repository-ready request and identify the blocked GitHub action.

Every request must identify:

- Related GitHub Issue and any related Pull Request.
- Proposed decision and the specific assessment or approval requested.
- Executive responsible for reviewing, using the assigned role/provider without implying the provider is connected.
- Relevant files and artifacts, including the reviewed version or commit.
- Business justification.
- Technical considerations.
- Financial considerations.
- Privacy and security considerations.
- Testable acceptance criteria.
- Dependencies and unresolved decisions.
- Current approval status for each reviewer and the CEO, where applicable.

Use the review statuses **NOT REQUESTED**, **PENDING**, **UNDER REVIEW**, **APPROVED**, **CHANGES REQUESTED**, **REJECTED**, and **SUPERSEDED**. Do not treat “queued” or “assigned” as a completed review. Do not assume external AI providers or integrations are connected.

### Written assessment task completion

A requested executive review is not complete until the responsible reviewer provides a written assessment on the related Issue or in a linked repository artifact. Track one unchecked task per required reviewer. Keep the task and status **PENDING** until an actual assessment is received; use **UNDER REVIEW** only after the reviewer has acknowledged or begun the review. Record a status outcome only from the reviewer’s explicit written recommendation. Completing an assessment task does not substitute for CEO approval.

Each written assessment must identify the reviewer and role, date, reviewed artifact/version, recommendation, supporting rationale and evidence, findings and risks in the reviewer’s remit, dependencies or requested changes, and the related Issue or Pull Request. Link it and preserve the original response. A task assigned to a role, queued in GitHub, or checked off by an AI agent is not a written assessment.

### Approval evidence and prohibitions

An approval record must include the executive identity, decision, date, reviewed artifact/version, supporting rationale, and related Issue or Pull Request. Link the evidence. If any element is unavailable, do not record the approval as complete.

An AI agent must never:

- Fabricate executive approval or a historical review.
- Treat documentation review, role documentation, issue creation, a queued request, or silence as sign-off.
- Mark its own proposal approved.
- Represent another AI provider as having reviewed work it has not actually reviewed.

CEO approval remains mandatory wherever required by this constitution or another approved project decision. Any work requiring approval stays blocked until the required approvals are explicitly recorded. Missing approval must not block unrelated, low-risk work that does not depend on that decision.

### Request tracking and escalation

Use the [Executive Approval Request and Escalation procedure](governance/executive-handoff.md#executive-approval-request-and-escalation) and its reusable template. Update the existing GitHub Issue when permissions allow, preserve its comments and history, and keep individual review outcomes traceable. Record approved changes and superseding decisions in the [decision register](governance/decision-register.md); never overwrite decision history.

For recommendations, assessments, handoffs and approval requests, at the depth set by the review level in section 16, follow the [Portable Markdown Recommendation Export Policy](governance/AI-RECOMMENDATION-EXPORT-POLICY.md). Create a standalone `.md` artifact where tools permit; otherwise provide complete paste-ready Markdown and disclose that no file was written. The policy does not imply external provider connectivity or GitHub synchronization.

<!-- BEGIN:nextjs-agent-rules -->

## 16. Review levels and agent team

Approved by the founder on 2026-12-28 (DEC-006). The level sets who reviews and how much is written. It removes no CEO approval, security review or launch gate elsewhere in this file. When work fits two levels, or you are unsure, use the higher one.

| Level | Examples | Who checks | Records |
| --- | --- | --- | --- |
| Routine | wording, styling, small fixes | tests and any automated code review; founder merges | the pull request only |
| Feature | new page or flow | one product review and a short CTO check; CEO approval where section 2 requires it | one-page spec |
| Sensitive | accounts, data, children, money, publishing, secrets, dependencies, automation or these rules | CTO, independent Security review, CEO approval | full record |

**Engineering functions under the CTO:** Builder (writes code), Tests and Routing (GitHub Actions), Code review (automated reviewer), Records (decisions and status). They are not executives and never record an assessment or approval under an executive title. Security stays independent and reports to the CEO. Other executive roles are unchanged.

**Roll-up:** each function leaves a note of at most 10 lines. Items needing the CTO carry the `needs-cto` label. See [how work moves](docs/development/agent-workflow.md).

**CTO scope:** architecture, Feature and Sensitive checks, technical priorities and disagreements.

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
