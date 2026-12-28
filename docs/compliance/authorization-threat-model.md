# JingleBuddy Authorization & Security Threat Model — Skeleton

- Status: **PROPOSED / IN PROGRESS** — SEC-001 kickoff (Issue #44). Not a completed security review.
- Date: 2026-12-28
- Status note: This is a planning skeleton, not a completed security review.
- Method: STRIDE, scoped to the prototype's authorization boundaries. Fictional data only.

## 1. System boundaries (as designed, not yet implemented)

```mermaid
flowchart LR
    P[Parent (adult, authenticated)] -->|CRUD missions| DB[(Postgres + RLS)]
    K[Kid Mode (shared device, unauthenticated)] -->|submit mission| DB
    R[Relative (share link)] -->|view wishlist| DB
    P -->|PIN gate| G[Parent settings UI]
```

Key design invariants from the product and privacy requirements:
- Only adults authenticate. Child profiles hang off a parent-owned household.
- **A parent PIN is an interface gate, never server-side authorization.**
- No child-to-child social features; share links are parent-generated, scoped, revocable.

## 2. Current prototype posture (honest assessment)

| Control | Prototype reality | Risk if mistaken for production |
| --- | --- | --- |
| Parent gate | Hardcoded `1234`, visible on screen, client-only | High — anyone reading source bypasses it |
| Household isolation | In-memory, single household | High — no RLS exists |
| Actor model | `Actor` type checked in pure functions (`lib/mission-loop.ts`) | Correct as *rules modeling*; gives zero real security |
| Persistence | None | N/A |
| Secrets | None | N/A |

The prototype's role-check logic in `apply()` is valuable as an executable specification of intended rules, and unit tests cover unauthorized transitions. It must never be described as security.

## 3. STRIDE analysis (planned production design)

### Spoofing
- **Threat:** attacker impersonates a parent account; kid-mode device used by non-family.
- **Mitigations (planned):** parent-only auth (Supabase Auth); no child credentials; device-level kiosk mode; rate-limited auth attempts.
- **Status:** OPEN — requires security review before implementation.

### Tampering
- **Threat:** kid-mode client submits arbitrary state; share-link tampering exposes other households.
- **Mitigations:** all state transitions validated server-side (RLS + server actions); share tokens random, unguessable, scoped, revocable; never expose records via guessable IDs.
- **Status:** OPEN — RLS policies must be tested, not assumed.

### Repudiation
- **Threat:** parent disputes who approved/awarded points; ledger disputes.
- **Mitigations:** append-only ledger with actor + timestamp; minimal logs.
- **Status:** OPEN — retention of audit records is a counsel question (see data inventory).

### Information disclosure
- **Threat:** cross-household reads via IDOR; share links leaking child data or surprises; logging child nicknames excessively.
- **Mitigations:** household-level RLS tested with negative tests; share links narrow-scope + expiry; log minimization; no child PII fields.
- **Status:** OPEN — highest-priority test suite target.

### Denial of service
- **Threat:** Dec 24 tracker traffic surge; share-link brute force.
- **Mitigations:** static/client-side tracking route, CDN caching, rate limiting; load tests at October gate.
- **Status:** OPEN — launch gate.

### Elevation of privilege
- **Threat:** kid-mode actor performing parent-only actions (approve, edit, delete); PIN bypass.
- **Mitigations:** server-side role checks mirroring the `apply()` rules; PIN hashed, rate-limited, recoverable server-side; kid-mode cannot hold a parent session.
- **Status:** PARTIALLY MODELED — pure-function rules exist and are unit-tested; server enforcement pending.

## 4. Required review gates

- Complete an independent security review before implementing authentication, authorization, real child data, consent, retention/deletion, external AI processing, private sharing, or production secrets. Obtain explicit product-owner approval for those scope changes.
- Obtain qualified legal advice for privacy and child-protection determinations before launch.
- This skeleton does not satisfy any gate; it enumerates what must be satisfied.

## 5. Open items

1. Choose hosting/auth vendor; complete vendor rows in `data-inventory.md`.
2. Draft RLS policy test matrix (household isolation negative tests).
3. Define share-link spec: entropy, scope, expiry, revocation UX.
4. Independent security review and explicit product-owner approval before any real persistence.