# Provenance record

- **Source:** User-provided read-only attachment `cpo_written_assessment_issue_28.md`.
- **Reviewer identity:** The assessment self-identifies as Chief Product Officer (CPO), Google Gemini. Identity and provider attribution are not independently verified.
- **GitHub posting account:** NOT POSTED.
- **Assessment date:** 2026-12-27.
- **Assessment outcome:** CHANGES REQUESTED.
- **CEO approval:** NOT REQUESTED.
- **Related Issue / PR:** [#28](https://github.com/aschles22/jinglebuddy/issues/28) / [#29](https://github.com/aschles22/jinglebuddy/pull/29), merged.
- **Reviewed artifacts:** The source names an Issue #28 review-request packet as `12.27strat..md` and the v1 advisory packet. It does not state an exact commit SHA.
- **Export version:** v2 is this repository record's version; the supplied assessment does not identify its own version. The earlier shorter [CPO assessment record v1](CPO-ISSUE-28-IA-REFERRAL-v1-2026-12-27.md) remains unchanged.

The assessment text below is preserved from the supplied attachment. This record does not authenticate its author or represent CEO approval.

---

# CPO Written Assessment — Issue #28: Future Parent Information Architecture and Referral Landing

- **Reviewer identity and role:** Chief Product Officer (CPO)
- **AI provider attribution:** Google Gemini
- **Date:** 2026-12-27
- **Related GitHub Issue:** [#28 — Explore parent information architecture and referral landing](https://github.com/aschles22/jinglebuddy/issues/28)
- **Related completed work:** [PR #27](https://github.com/aschles22/jinglebuddy/pull/27) (merged); [Issue #19](https://github.com/aschles22/jinglebuddy/issues/19) (closed) — **keep unchanged**
- **Reviewed artifacts and versions:**
  - `12.27strat..md` (Issue #28 review request packet)
  - `governance/reviews/CROSS-FUNCTIONAL-ISSUE-28-FUTURE-ENTRY-REFERRAL-v1-2026-12-27.md` (v1)
- **Recommendation:** **CHANGES REQUESTED** (this is not CEO approval and does not authorize implementation, new routes, authentication, referral links, incentives, or tracking)

---

## Executive Summary

I recommend keeping the merged two-gift landing prototype (`PR #27` / `Issue #19`) completely unchanged and treating (1) public parent-facing information pages, (2) a future adult login flow, and (3) a referral landing-page hypothesis as **three separate future requirements tracks**.

Before advancing any of those tracks to CEO/Aaron for scope approval, the core definitions ("internal users," referrer/recipient, login vs. registration, and required public trust pages) must be locked explicitly so UX, privacy, and testing criteria are unambiguous.

---

## UX & Information Architecture Assessment

### 1. Public Parent-Facing Information Pages (About, FAQ, Privacy, Terms)
- **Do not use decorative artwork hotspots:** Making individual stockings or gifts multi-destination menus creates accessibility, keyboard-focus, and discoverability failures—especially for parents looking for trust and privacy disclosures before signing in.
- **Keep trust pages public and text-labeled:** Place About, FAQ/Help, Privacy, and Terms as visible, keyboard-accessible, plain-text links (e.g., in a clean footer or dedicated navigation strip) reachable **without authentication**.
- **Separate public info from prototype routes:** Do not bundle unimplemented `/about` or legal copy into the existing two-gift `/parent` and `/kid` prototype cards.

### 2. Future Adult Login Flow (`/login`)
- **`/login` does not exist today:** Keep the future login page strictly focused on its primary task (signing in or registering). Do not crowd it with dense submenus or decorative entry flows.
- **Explicit boundary:** Public help, FAQ, Privacy, and Terms links must sit *outside* the sign-in gate so parents can inspect JingleBuddy before creating an account.
- **Resolve audience before design:** Clarify whether `/login` is for existing parent account holders only, new parent registration, or both—and whether Kid Mode will route through `/login?next=/kid` once real auth exists.

### 3. Distinct Referral Landing-Page Hypothesis
- **Treat as an unvalidated hypothesis:** A separate referral landing page may orient a referred adult better than the generic homepage, but no acquisition lift or conversion benefit is evidenced yet.
- **Define the audience first:** "Internal users" is currently ambiguous. From a parent-first safety boundary, any initial referral hypothesis should be **strictly adult parent-to-parent** and **informational only** (no child-originated referrals, no rewards/incentives, no contact-list access, no personalized share tokens, and no tracking).
- **Low-risk validation:** Compare a static referral-page concept against the existing two-gift homepage in a bounded, non-production comprehension test with adult parents before building any live referral route.

---

## Findings and Risks
- **Undefined "internal users" term:** Proceeding without defining who refers whom risks accidentally blurring adult referrals with household child profiles.
- **Legal and trust discoverability:** Hiding Terms, Privacy, or FAQ inside decorative holiday imagery (stockings/gifts) risks both poor usability and compliance gaps.
- **Prototype expectation drift:** Any future login/account menu could imply real authentication or data persistence before server-side auth is built and reviewed.
- **URL/token leakage risk:** Introducing personalized referral links or attribution identifiers before a security/privacy review creates unnecessary data-flow and abuse surface.

---

## Dependencies
- **CSO / Microsoft Copilot:** Formal written assessment on referral audience, strategic fit, and measurable comprehension criteria.
- **Chief Risk & Security Officer (provider TBD):** Formal written assessment on child privacy, adult-only referral boundary, data flows, and security gates.
- **Qualified legal counsel:** Review of actual Privacy, Terms, and consent copy before publication (not requested yet).
- **CEO / Aaron:** Explicit scope decision after all three executive assessments are recorded.

---

## Requested Changes
1. **Define "internal users" and referral boundary:** Explicitly restrict any initial referral hypothesis to **adult parent-to-parent**, informational-only (no incentives, tracking, child identifiers, or share tokens).
2. **Mandate visible text navigation for public info:** Specify that About, FAQ, Privacy, and Terms must use accessible HTML text links outside sign-in flows—not image-only stocking/gift hotspots.
3. **Clarify future `/login` scope:** Decide whether `/login` serves existing parents, new parent registration, or both, and document how Kid Mode interacts with it once real authentication exists.
4. **Add bounded test rubric:** Specify adult participant criteria and pass/fail comprehension questions (who the page is for, parent-led mission loop, honest prototype/next step) before comparing a referral concept against the current homepage.

---

## What I Could Not Verify
- Live GitHub Issue #28 comment threads, PR #27 diffs, or repository state at `c757d5d46bac1ef8139dc56749f9bd2b022a69fa` beyond the provided Markdown packets.
- External CSO, Chief Risk & Security Officer, or legal counsel assessments.
- Actual Privacy Policy, Terms & Conditions, or FAQ copy (none exist in the reviewed artifacts).

---

*Note: This document is a formal CPO written assessment recommending **CHANGES REQUESTED**. It is **not** CEO approval and does not authorize implementation.*
