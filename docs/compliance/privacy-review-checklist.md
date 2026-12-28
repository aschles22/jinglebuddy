# JingleBuddy Pre-Launch Privacy, Safety & Quality Review Checklist

- Status: **PROPOSED** — SEC-001 kickoff (Issue #44). This checklist tracks gates; it does not claim any gate is passed.
- Date: 2026-12-28
- Owner: CTO role (GitHub Copilot). Legal determinations require qualified counsel; executive decisions require the Founder/CEO.
- Derived from `AGENTS.md` sections 10 (privacy/safety non-negotiables) and 11 (launch-gate tests).

## How to use

A gate may only be marked DONE with a dated evidence link (review artifact, counsel opinion, or CEO approval record). "Agent said it looks fine" is not evidence. Items marked ⛔ BLOCKED require the named approval before the associated work may proceed.

## 1. Legal & privacy (qualified counsel required)

- [ ] COPPA applicability opinion (adult-only registration; non-identifying child profiles) — ⛔ BLOCKED pending counsel
- [ ] GDPR-K / UK / Australian child-protection obligations for child profile category — ⛔ BLOCKED pending counsel
- [ ] Parent-facing privacy notice and consent flow reviewed — PENDING
- [ ] Relative share-link disclosure question answered (third-party disclosure?) — PENDING
- [ ] Retention/wipe policy confirmed: 60-day post-Christmas wipe vs statutory/tax/payment retention vs backups vs logs — PENDING
- [ ] Data-processing agreements for all vendors (hosting, DB, payments, email/support) completed — ⛔ BLOCKED pending vendor selection (see `data-inventory.md` vendor table)
- [ ] Deletion path end-to-end tested: account deletion cascades to child profiles, missions, ledger, share links; backups purge verified by restore test — NOT STARTED

## 2. Child safety & data minimization

- [ ] Enforced schema rule: no child email, password, real name, birth date, photo, or voice field exists — NOT STARTED
- [ ] Kid Mode contains no ads, trackers, external embeds, or child-to-child social features — VERIFIED for prototype (no third-party scripts); re-verify at each architecture change
- [ ] Kid Mode is read-only except parent-approved mission submission; no point transfer between children — modeled in `lib/mission-loop.ts`, unit-tested; server enforcement PENDING
- [ ] Parent PIN never treated as server-side authorization in any design document or code comment — VERIFIED for prototype; enforce in review checklist for every future PR

## 3. Security review gates (AGENTS.md escalation triggers)

- [ ] Independent risk/security review of auth + household isolation (RLS) completed — ⛔ BLOCKED: required before real persistence
- [ ] Threat model completed with mitigations accepted — IN PROGRESS (`authorization-threat-model.md` skeleton exists)
- [ ] Secret handling plan approved (no production secrets in repo; rotation procedure) — PENDING
- [ ] CEO approval recorded for each escalation category before implementation — PENDING

## 4. Accessibility (launch gate per AGENTS.md section 11)

- [ ] WCAG 2.2 AA audit of parent and kid routes — NOT STARTED (landing page has focus-visible styles and keyboard-order e2e tests; full audit pending)
- [ ] Reduced-motion review for ambient/animation effects — NOT STARTED
- [ ] Kid Mode font size and contrast verified with target-age users — NOT STARTED

## 5. Performance & abuse (launch gate)

- [ ] Load test for December 24 tracker traffic (static/client-side route assumption) — NOT STARTED
- [ ] Abuse testing: share-link brute force, auth rate limiting, kid-mode fuzzing of action endpoints — NOT STARTED
- [ ] Error handling without leaking household data — NOT STARTED

## 6. Decision & approval trail

- [ ] Each ⛔ item has a decision-register entry with executive approval status before the gated work starts
- [ ] No agent output recorded as CEO approval; only explicit founder sign-off counts

## Review history

| Date | Reviewer | Outcome | Artifact |
| --- | --- | --- | --- |
| 2026-12-28 | CTO role (GitHub Copilot) | Checklist created; all gates PENDING/NOT STARTED/BLOCKED as marked | Issue #44 |