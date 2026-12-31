# Background jobs and asynchronous work

## Status

**Future architecture guidance only.** This document records the founder's preferred direction for future development. It does not authorize implementation, provider configuration, hosted infrastructure, paid services, or production delivery.

## Architectural direction

JingleBuddy should remain a **modular monolith on managed infrastructure**, with clear domain boundaries and one cohesive application codebase. Introduce asynchronous jobs and queues incrementally where a concrete workflow benefits from decoupled delivery, retries, or work that should not hold an interactive request open.

Do not split the application into microservices or adopt Kubernetes merely to support background work.

## First likely use case: notifications

The first candidate is reliable post-commit notification delivery, especially:

- Child-device pairing and revocation notifications.
- Household invitation and membership lifecycle notifications.
- Other already-approved adult security notifications, following the existing event/channel and privacy decisions.

The business operation must commit successfully before a notification is eligible for delivery. A failed email or in-app delivery must not undo or delay the underlying successful operation.

The existing notification product decisions remain authoritative: see [docs/DECISIONS.md](../DECISIONS.md), [#122](https://github.com/aschles22/jinglebuddy/issues/122), and [#145](https://github.com/aschles22/jinglebuddy/issues/145). This architecture note does not expand the approved event set, recipients, channels, or notification preferences.

## Synchronous versus asynchronous boundary

Keep security- and authorization-critical operations synchronous and authoritative:

- Adult authentication, session validation, and PIN step-up.
- Household membership and invitation acceptance/revocation state transitions.
- Device pairing authorization and device revocation.
- Mission submission authorization.
- Mission approval and the corresponding points-ledger award, which must remain atomic.

Queue only follow-on work, such as:

- Sending email or delivering in-app notification fan-out after commit.
- Preparing achievement/celebration presentation events after authoritative points and progression state have been recorded.
- Non-critical reporting, maintenance, and operational summaries where a scheduled or queued execution is demonstrably useful.

A worker must never become an alternate authority path or be responsible for eventually applying a security-critical revocation or points award.

## Reliability and security requirements

Any future job implementation should demonstrate:

1. **Atomic enqueueing:** the business-state transaction and durable job/event record commit together, using a transactional outbox or equivalent design. Do not rely on an unprotected “commit, then enqueue” gap.
2. **Idempotency:** duplicate delivery, worker restarts, retries, and concurrent processing must not create duplicate notifications, memberships, awards, or other side effects.
3. **Bounded retries:** transient failures retry with limits and backoff; permanent or exhausted failures become visible for controlled inspection/recovery.
4. **Observability:** expose queue age/depth, attempts, failures, terminal failures, and processing latency without logging secrets or unnecessary personal/child data.
5. **Minimal payloads:** queue opaque event/job references and only the minimum routing metadata needed. Never place reusable adult sessions, PINs, device credentials, pairing secrets, invitation tokens, or unnecessary child profile data in messages.
6. **Authorization at execution:** workers use narrowly scoped server-side operations and re-check any authority or state that can change between enqueue and execution. A queued message is not proof of authorization.
7. **Privacy and retention:** define payload retention, deletion, access, and provider/subprocessor implications before real household data or production delivery is introduced.
8. **Failure isolation:** delivery failures must not roll back already-committed business state or expose sensitive information to clients.

## Technology evaluation — defer until a concrete feature is scheduled

When the first implementation is groomed, compare:

- **Supabase Queues (pgmq):** potentially a natural fit for durable jobs close to PostgreSQL transactions and existing Supabase operations.
- **Cloudflare Queues:** potentially a natural fit for background consumers in the existing Workers environment.

Choose based on transactional integration, consumer/runtime compatibility, retry and dead-letter capabilities, operational visibility, local development/testing, data residency/retention, cost at expected volume, and least-privilege access. Verify current provider documentation at that time; do not assume current product limits or capabilities.

Prefer one queue mechanism and one small worker for the first use case. Do not introduce Redis, Kafka, RabbitMQ, Kubernetes, multiple brokers, or a generalized workflow/orchestration platform without a demonstrated requirement.

## Suggested future delivery sequence

1. Define a small shared event/job contract and threat model.
2. Implement one durable queue path and one worker, with local synthetic tests.
3. Use it for one notification flow, initially pairing/revocation or the approved household invitation/membership notification flow, depending on feature sequencing.
4. Add idempotency, bounded retries, terminal-failure handling, observability, and recovery tests.
5. Reuse the proven pattern for other notifications before considering achievement/celebration processing or scheduled maintenance.

This is a planning sequence, not a current-phase commitment. Follow JingleBuddy's consolidated DEV-cycle/PR practice when work is later authorized.

## Related work

- [#170 — Development and release roadmap](https://github.com/aschles22/jinglebuddy/issues/170)
- [#122 — Child-device pairing and lifecycle APIs](https://github.com/aschles22/jinglebuddy/issues/122)
- [#145 — Household invitation and membership notifications](https://github.com/aschles22/jinglebuddy/issues/145)
- [#76 — Backup, recovery, monitoring, and operational safeguards](https://github.com/aschles22/jinglebuddy/issues/76)
- [#88 — Achievement and North Pole progression](https://github.com/aschles22/jinglebuddy/issues/88)
