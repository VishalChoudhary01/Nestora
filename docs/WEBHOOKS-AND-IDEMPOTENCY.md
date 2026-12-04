# Webhooks and Idempotency Specification

**Status:** Cross-cutting technical contract; provider-specific delivery guarantees and operational thresholds must be verified before production.
**Applies to:** External provider webhooks, internal domain events, API command idempotency, transactional outbox/inbox, background workers, event replay, and integration recovery.
**Initial payment provider:** Razorpay through the adapter in `PAYMENT-INTEGRATION.md`
**Architecture:** PostgreSQL-backed durable inbox/outbox with Redis-backed worker delivery
**Related documents:** `ARCHITECTURE.md`, `BUSINESS-RULES.md`, `STATE-MACHINES.md`, `DATABASE-SCHEMA.md`, `DATABASE-CONSTRAINTS.md`, `DATABASE-MIGRATIONS.md`, `API-CONTRACTS.md`, `API-ROUTES.md`, `API-BUSINESS-LOGIC.md`, `PAYMENT-INTEGRATION.md`, `PAYMENT-RESILIENCE-AND-RECOVERY.md`, `BACKGROUND-JOBS.md`, `SECURITY.md`, `TESTING.md`

---

## 1. Purpose

This document defines how Nestora accepts, persists, dispatches, processes, retries, deduplicates, and replays events and commands across unreliable network and process boundaries.

It establishes shared infrastructure for payment providers and future integrations such as SMS/OTP, email, storage callbacks, identity verification, accounting exports, subscription billing, and marketplace integrations.

A webhook or queue message is not an exactly-once execution mechanism. Providers may redeliver, queues may deliver at least once, workers may crash after committing, and callers may retry after losing a response. Nestora must therefore design for **at-least-once delivery with idempotent effects**, durable event storage, and reconciliation.

This document is a specification, not a claim that these mechanisms are already implemented.

## 2. Terminology

| Term | Meaning |
|---|---|
| Command | A request to perform a business operation, such as create payment or issue refund |
| Idempotency key | Caller-provided or internally generated stable identity for one logical command |
| Event | An immutable fact that something happened |
| Webhook | An event delivered over HTTP by an external system |
| Inbox | Durable record of a received external event before business processing |
| Outbox | Durable record of an event to publish, committed atomically with local business state |
| Dispatcher | Process that publishes outbox records to the queue/broker |
| Consumer/handler | Idempotent application component that processes an event |
| Delivery attempt | One transport/worker attempt to deliver or process an event |
| Replay | Reprocessing an already persisted event under controlled conditions |
| Deduplication | Recognition that the same logical event/command was already accepted |
| Reconciliation | Independent comparison with source-of-truth records to discover missing or inconsistent events |

## 3. Delivery guarantees and design principles

1. Do not promise exactly-once network delivery or exactly-once worker execution.
2. Persist external webhook events before acknowledging successful receipt.
3. Use a durable inbox with a unique provider event identity.
4. Commit domain changes and their outbox events in the same database transaction.
5. Assume queue messages and webhooks can be delivered more than once.
6. Make every consumer idempotent using database-enforced identities.
7. Keep network calls outside database transactions.
8. Acknowledge queue messages only after durable processing or durable handoff to another recovery state.
9. Distinguish transient, permanent, security, and business-invariant failures.
10. Never treat arrival order as business order unless the source contract guarantees it.
11. Preserve original payload evidence securely and minimize sensitive data.
12. Make replay explicit, permissioned, reasoned, rate-limited, and audited.
13. Use reconciliation for events that may be permanently missing.
14. Never let Redis or in-memory locks be the only protection against duplicate financial effects.
15. Do not couple notification delivery success to the success of the business transaction that generated it.

## 4. Architecture overview

```mermaid
flowchart LR
  EXT[External provider] --> WH[Webhook HTTP route]
  WH --> VERIFY[Signature and schema verification]
  VERIFY --> INBOX[(PostgreSQL inbox)]
  INBOX --> ACK[HTTP acknowledgement]
  INBOX --> WORKER[Inbox processor]
  WORKER --> DOMAIN[Application use case]
  DOMAIN --> DB[(PostgreSQL domain state)]
  DB --> OUTBOX[(Transactional outbox)]
  OUTBOX --> DISP[Outbox dispatcher]
  DISP --> QUEUE[(Redis durable queue)]
  QUEUE --> CONSUMER[Idempotent consumer]
  CONSUMER --> EFFECT[Notification / integration / async task]
  RECON[Reconciliation jobs] --> INBOX
  RECON --> DOMAIN
```

PostgreSQL is the durable source of truth for inbox/outbox state. Redis is a delivery and scheduling mechanism, not the sole event store. If Redis is unavailable, outbox rows remain available for later dispatch.

## 5. Webhook endpoint contract

Each provider gets a dedicated route and adapter, for example:

- `POST /api/v1/webhooks/razorpay`
- Future provider routes must remain separate where signature, authentication, or payload semantics differ.

Webhook routes are not normal browser-authenticated mutations. They authenticate the sender using the provider's documented signature/authentication scheme.

### 5.1 HTTP processing sequence

1. Enforce HTTPS at the edge.
2. Apply request size and content-type limits.
3. Read exact raw request bytes before JSON parsing or body transformation.
4. Read provider signature and required delivery headers.
5. Verify signature against the exact raw bytes using the active provider secret.
6. Reject invalid signatures without inserting a processable event.
7. Parse JSON only after signature verification (or use a safe parse path required by the provider contract).
8. Validate envelope shape and supported event version.
9. Normalize provider identifiers and event type through the adapter.
10. Persist the event inbox record with a unique provider/account/event identity.
11. If duplicate, return the documented successful acknowledgement without reprocessing.
12. Ensure a durable processor trigger exists (queue notification or scheduled scanner).
13. Return the provider-required acknowledgement response.

Do not perform lengthy business workflows synchronously inside the webhook HTTP request.

### 5.2 Acknowledgement semantics

- Return success only after a valid event is durably stored or a previously stored duplicate is recognized.
- If signature validation fails, return the appropriate client error and do not enqueue.
- If the database cannot durably store a valid event, return a retryable server error.
- If queue publication fails after inbox commit, the inbox scanner/outbox mechanism must still discover the pending event.
- Do not acknowledge an event based solely on process memory.
- Follow the provider's current documented response requirements; do not invent provider retry schedules.

### 5.3 Provider signature and secret rotation

- Verify signatures using provider-specific adapter code.
- Never reuse a generic signature algorithm without confirming provider requirements.
- Use timing-safe comparison where applicable.
- Keep secrets in managed server-side secret storage.
- Support an explicitly controlled active/previous secret overlap only if provider rotation procedure supports it.
- Record which secret version/alias validated an event, never the secret itself.
- Secret rotation must be tested against deployed raw-body parsing behavior.
- Never log signature values, webhook secrets, API keys, or unredacted authorization headers.

## 6. Durable webhook inbox

The inbox record is the durable receipt and processing ledger for external events.

### 6.1 Required logical fields

Exact database names/types must be reconciled with `DATABASE-SCHEMA.md` before migration. The logical model includes:

| Field | Purpose |
|---|---|
| id | Internal immutable identifier |
| provider | Provider key, e.g. razorpay |
| providerAccountId | Merchant/provider account scope |
| providerEventId | Provider's stable event identity |
| eventType | Normalized provider event type |
| providerApiVersion | Payload/API version if available |
| providerOccurredAt | Provider event timestamp, if trustworthy and supplied |
| receivedAt | Nestora receipt timestamp |
| payloadHash | Cryptographic hash for integrity/correlation |
| payload | Minimized/encrypted payload or protected object reference |
| signatureVerifiedAt | Verification evidence timestamp |
| signatureKeyVersion | Secret alias/version used, not secret value |
| processingStatus | RECEIVED, PROCESSING, PROCESSED, RETRYABLE, DEAD_LETTER, IGNORED, REVIEW_REQUIRED |
| attempts | Processing attempt count |
| nextAttemptAt | Retry scheduling |
| leaseOwner / leaseExpiresAt | Concurrency-safe claim |
| processedAt | Completion timestamp |
| lastErrorCode | Sanitized internal classification |
| lastErrorAt | Last failure time |
| correlationId | Request and trace correlation |
| ignoredReason | Explicit reason for safely ignored/stale event |

### 6.2 Uniqueness

Enforce a database unique constraint over the provider scope and provider event identity, conceptually:

`UNIQUE(provider, provider_account_id, provider_event_id)`

If a provider does not supply a stable event ID, define a provider-specific deterministic deduplication identity from documented immutable fields. Do not rely on payload hash alone unless identical payloads are guaranteed to represent the same logical event.

### 6.3 Payload retention

- Store only what is required for verification, processing, audit, and dispute obligations.
- Encrypt sensitive payload data at rest or store a protected object reference where appropriate.
- Restrict payload access to narrowly scoped service identities and authorized operators.
- Apply retention and deletion policy from `DATA-LIFECYCLE.md`.
- Preserve payload hash and minimal event metadata after payload expiry if policy permits.
- Never expose raw provider payloads through tenant-facing APIs.

## 7. Inbox processing lifecycle

```mermaid
stateDiagram-v2
  [*] --> RECEIVED
  RECEIVED --> PROCESSING: worker claims
  RETRYABLE --> PROCESSING: due and reclaimed
  PROCESSING --> PROCESSED: effects committed
  PROCESSING --> IGNORED: safely irrelevant/stale
  PROCESSING --> RETRYABLE: transient failure
  PROCESSING --> REVIEW_REQUIRED: ambiguous/invariant conflict
  PROCESSING --> DEAD_LETTER: retry policy exhausted
  DEAD_LETTER --> PROCESSING: approved replay
  REVIEW_REQUIRED --> PROCESSING: approved resolution/replay
```

A processor must:
1. Claim the event with a concurrency-safe lease.
2. Verify it has not already completed.
3. Parse/normalize using a versioned provider mapper.
4. Resolve the relevant internal aggregate using provider references and trusted mappings.
5. Fetch current provider state when event order or completeness is uncertain.
6. Invoke an application use case; do not directly mutate unrelated tables in the transport handler.
7. Commit domain changes and any resulting outbox event atomically.
8. Mark the inbox processed in the same transaction as its business effects where possible.
9. Acknowledge queue delivery only after commit.
10. On failure, persist sanitized classification and next retry/review state.

For effects spanning another external service, persist an outbox command and let a separate consumer perform the network call. Do not hold a database transaction open across the call.

## 8. Transactional outbox

The outbox prevents the dual-write problem where a database transaction commits but event publication fails, or an event publishes before the database transaction rolls back.

### 8.1 Required behavior

When a business transaction changes state and must publish an event:
- Write the domain records.
- Write the outbox event.
- Commit both in one database transaction.

A dispatcher later publishes the event. It may publish more than once. Consumers must deduplicate.

### 8.2 Logical outbox fields

| Field | Purpose |
|---|---|
| id | Immutable event ID |
| eventType | Versioned domain event name |
| eventVersion | Schema version |
| aggregateType | Domain aggregate type |
| aggregateId | Aggregate identity |
| organizationId | Tenant scope where applicable |
| occurredAt | Domain event creation time |
| payload | Minimal versioned event data |
| payloadHash | Integrity/correlation |
| status | PENDING, DISPATCHING, PUBLISHED, RETRYABLE, DEAD_LETTER |
| attempts | Publish attempt count |
| nextAttemptAt | Retry scheduling |
| leaseOwner / leaseExpiresAt | Concurrent dispatcher protection |
| publishedAt | Last successful broker publication time |
| correlationId / causationId | Trace and causal relationship |

Do not use a queue job ID as the canonical domain event ID unless the queue's identity guarantees are explicitly documented and durable.

### 8.3 Dispatcher algorithm

1. Select due pending rows in bounded batches.
2. Claim rows using a short transaction and row-level locking (for example, `FOR UPDATE SKIP LOCKED` where appropriate).
3. Commit the claim/lease.
4. Publish the event to Redis queue with stable event ID.
5. Mark published after broker acknowledgement.
6. If publication outcome is ambiguous, allow safe republish; consumer idempotency handles duplicates.
7. Expired leases become eligible for another dispatcher.
8. Record sanitized errors and schedule bounded retries.

The dispatcher must not delete published rows immediately. Retain them according to event audit and operational retention policy.

## 9. Consumer idempotency

A consumer must assume it can receive the same event repeatedly.

### 9.1 Consumer processing algorithm

1. Validate event schema and version.
2. Derive stable consumer + event identity.
3. Begin database transaction.
4. Insert a consumer receipt/deduplication record protected by a unique constraint.
5. If receipt already exists in completed state, return success without repeating effects.
6. Apply local domain changes using the application use case.
7. Insert any follow-up outbox events in the same transaction.
8. Mark consumer receipt complete.
9. Commit.
10. Acknowledge queue message.

If processing includes an external network call, split it into a local intent/outbox command and a separate delivery step. If the remote API supports idempotency keys, use a stable key derived from the outbox command identity.

### 9.2 Consumer identity

Deduplication scope must include the logical consumer name/version where different consumers legitimately process the same event. For example, one payment-confirmation event may be consumed by receipt notification, analytics, and accounting projections; each needs its own receipt identity.

### 9.3 Side-effect idempotency

- Email/SMS provider idempotency should be used if available.
- If the provider has no idempotency feature, use a durable delivery record and accept that an ambiguous network outcome can still cause duplicate delivery; design message content and user experience to tolerate it.
- Do not claim exactly-once email or SMS delivery.
- Financial effects require stronger database-level unique source identities and balanced transaction checks.

## 10. API command idempotency

Idempotency applies to client/API commands, not only webhooks.

Use it for high-risk or retryable mutations such as:
- Payment attempt/order creation.
- Refund request.
- Invoice issuance where duplicate issuance is harmful.
- Subscription checkout.
- Payout/settlement instruction where applicable.
- Expense submission if the client may safely retry.
- Other mutations whose duplicate execution creates money movement, duplicate records, or irreversible side effects.

### 10.1 Request contract

The client sends an opaque key in the agreed header, for example:

`Idempotency-Key: <opaque-random-value>`

The exact header name and retention policy must be consistent across `API-CONTRACTS.md` and route definitions.

Server behavior:
1. Authenticate and authorize the caller before returning any stored result.
2. Scope the key to actor, organization, operation/route, and API version as required.
3. Normalize the validated request and calculate a stable request fingerprint.
4. Atomically reserve the key and create/associate the operation.
5. If the same key and same fingerprint already completed, return the original semantically equivalent result.
6. If the same key is processing, return a documented in-progress response or operation resource.
7. If the same key is reused with a different fingerprint, return a conflict.
8. If the original outcome is unknown, return that same operation state; do not execute a second operation.
9. Persist the result or operation reference before returning success.

### 10.2 Idempotency record fields

- id
- actor/user identity
- organization scope where relevant
- operation key (method + route/command identifier + version)
- idempotency key hash
- request fingerprint
- state (IN_PROGRESS, COMPLETED, FAILED_RETRYABLE, OUTCOME_UNKNOWN, REJECTED)
- resource type/resource ID
- response status and safe response body/reference
- createdAt, expiresAt (policy-governed)
- correlationId

Never store access tokens, passwords, OTPs, payment secrets, or unnecessary raw request bodies in idempotency records.

### 10.3 Retention and expiry

Do not expire keys while:
- The operation is still in progress or outcome-unknown.
- A related financial/provider operation can still be retried or reconciled.
- A dispute, refund, audit, or legal retention requirement depends on the record.

For low-risk operations, finite retention may be appropriate. Define per-operation retention in the API contract and data lifecycle policy. Expiry must not allow a second financial action for an existing provider reference.

## 11. Event envelope and versioning

Use a stable internal envelope, distinct from provider payloads:

```json
{
  "eventId": "evt_internal_opaque",
  "eventType": "payment.confirmed",
  "eventVersion": 1,
  "occurredAt": "2026-11-29T12:00:00.000Z",
  "aggregate": {
    "type": "payment",
    "id": "pay_opaque"
  },
  "organizationId": "org_opaque",
  "correlationId": "req_opaque",
  "causationId": "evt_or_cmd_opaque",
  "data": {
    "paymentId": "pay_opaque"
  }
}
```

This is an illustrative shape, not a committed API response.

Rules:
- Event names describe facts that already occurred (past tense).
- Commands describe requested work and must not be named as facts.
- Include a schema version.
- Keep payloads small and avoid copying entire database records.
- Prefer stable identifiers and let consumers load current authorized domain data.
- Do not put secrets, OTPs, payment instruments, or unnecessary PII in events.
- Consumers must explicitly support known versions and reject/quarantine unknown incompatible versions.
- Additive optional fields may be compatible; breaking semantic/schema changes require a new version or an explicit migration plan.
- Never silently reinterpret an old event using new semantics.

## 12. Ordering and concurrency

Do not assume global event ordering. Ordering can be guaranteed only within a documented aggregate/partition strategy and even then consumers must validate current aggregate state.

- Include aggregate ID and, where needed, aggregate version/sequence.
- Use optimistic concurrency or row locks for state transitions.
- Reject or defer events with impossible version gaps where ordering is required.
- Fetch authoritative provider state for out-of-order external events.
- Do not allow stale events to regress terminal state.
- Avoid holding row locks while calling external services.
- Use database constraints to enforce unique provider identities and financial invariants.
- Use Redis locks only as an optimization, never as the sole correctness mechanism.

For operations that must be serialized per aggregate, partition queue jobs by stable aggregate key where supported, and retain database concurrency checks.

## 13. Retry classification and backoff

Classify failures:

| Class | Examples | Action |
|---|---|---|
| TRANSIENT | Network reset, timeout, temporary 5xx, DB connection interruption | Retry with bounded exponential backoff and jitter |
| RATE_LIMITED | Provider 429 / explicit retry-after | Respect provider guidance and retry budget |
| PERMANENT_INPUT | Invalid payload, unsupported event version, invalid command | Reject/quarantine; no blind retry |
| SECURITY | Invalid signature, failed authentication | Reject; security telemetry and possible alert |
| BUSINESS_CONFLICT | State guard failure, invoice already settled, amount mismatch | Review/reconcile; do not retry unchanged command |
| INTEGRITY | Unique conflict with inconsistent payload, ledger invariant failure | Stop automatic mutation and escalate |
| DEPENDENCY_CONFIG | Missing secret, invalid provider account configuration | Pause affected integration and alert |

Retry policy must define per operation:
- Maximum attempt count or elapsed time.
- Base/max delay and jitter.
- Provider rate limit behavior.
- Retryable error codes.
- Recovery deadline.
- Dead-letter/review threshold.
- Alert ownership.

Use configuration validated at startup. Do not hardcode unverified provider retry schedules or a single global policy for all jobs.

## 14. Dead-letter queue and poison events

A dead-letter state is not deletion. Preserve:
- Original event/command identity.
- Payload hash and protected evidence reference.
- Failure classification.
- Attempt history.
- Last sanitized error.
- First/last failure time.
- Correlation and causation IDs.
- Review owner and resolution status.

A poison event must not block unrelated aggregates. Isolate it and continue safe processing of other messages.

Replay requires:
- Authorized role and case/reason.
- Validation that source evidence remains authentic.
- Current provider/domain state re-check.
- Existing idempotency identities preserved.
- Audit record of operator, time, action, before/after status.
- Bounded replay rate.
- No direct bypass of domain invariants.

## 15. Event replay and backfill

Replay is for recovery or controlled projection rebuild, not for bypassing a failed business rule.

Replay modes:
1. **Retry delivery:** Republish an outbox event that was not delivered.
2. **Retry processing:** Re-run an inbox event or consumer that failed transiently.
3. **Rebuild projection:** Recompute a derived read model from canonical domain events.
4. **Backfill integration:** Re-import a source period after a known outage.
5. **Compensating action:** Create a new domain command/event to correct an earlier result; never rewrite the original event.

Before replay:
- Identify exact source interval and event set.
- Confirm consumer version and schema compatibility.
- Confirm idempotency keys and dedupe receipts are retained.
- Check whether any side effects already committed.
- Choose dry-run/preview where feasible.
- Obtain approvals for financial replay.
- Set batch size and rate limits.
- Monitor duplicate and invariant metrics.

A replay tool must not let an operator edit event payload to manufacture a different business fact. Corrections use a new audited command.

## 16. Security, tenancy, and privacy

- Verify external signatures before trusting webhook payload fields.
- Scope provider event identity by provider account/merchant account.
- Do not accept organization ID, tenant ID, or actor role from an untrusted webhook as authorization proof.
- Resolve internal resource mapping through trusted provider references.
- Ensure every consumer loads organization-owned records through tenant-scoped repositories.
- Use service identities with least privilege.
- Restrict inbox/outbox tables and raw payload access.
- Encrypt secrets and sensitive evidence.
- Redact authorization headers, signatures, OTPs, tokens, and payment data from logs.
- Enforce payload size, schema depth, and parser limits.
- Rate-limit webhook endpoints without preventing legitimate provider retry storms; coordinate edge controls with provider behavior.
- Audit manual replay and payload access.
- Protect internal queue/dashboard endpoints from public access.
- Do not put confidential tenant data in queue names, event names, or metric labels.

## 17. Observability

Every event/command should carry:
- event ID or idempotency operation ID.
- correlation ID.
- causation ID where available.
- aggregate ID/type.
- provider and provider account alias when relevant.
- consumer/handler name and version.
- delivery/processing attempt number.
- state transition.
- sanitized error class/code.

Metrics:
- Webhook received/verified/rejected counts.
- Duplicate webhook count.
- Inbox oldest-pending age.
- Inbox processing latency.
- Outbox pending count and oldest age.
- Dispatcher publish failures.
- Queue depth and worker lag.
- Consumer retry/dead-letter count.
- Idempotency replay/conflict/in-progress count.
- Event schema incompatibility count.
- Replay volume and result.
- Reconciliation mismatch count.

Alert on age and business impact, not only raw queue depth. A low-volume but old payment-confirmation event can be more serious than a large notification backlog.

## 18. Data model and migration requirements

Before implementation, reconcile the following logical tables/records with `DATABASE-SCHEMA.md`:
- webhook_inbox
- outbox_events
- consumer_receipts (or equivalent consumer deduplication table)
- idempotency_records
- event_replay_audit
- integration_delivery_attempts (if separate delivery history is required)

Required database protections:
- Unique provider/account/event identity.
- Unique outbox event identity.
- Unique consumer + event identity.
- Unique idempotency scope + key hash.
- Indexes for pending/next-attempt/lease-expiry scans.
- Indexes for aggregate and correlation lookups.
- Check constraints for valid state and attempt counts.
- Foreign keys to internal aggregates where lifecycle permits.
- Tenant-scope composite foreign keys where organization-owned records are referenced.

Avoid a single global unique provider event ID if event IDs are only unique within a merchant account.

Use Prisma migrations for ordinary schema changes and reviewed custom SQL for partial indexes, specialized constraints, or locking-sensitive database features. Production migration procedures remain governed by `DATABASE-MIGRATIONS.md`.

## 19. TypeScript contracts (illustrative)

The following contracts show boundary intent. Adapt naming to the actual package structure and do not duplicate domain models.

```ts
export type IntegrationProvider =
  | "razorpay"
  | "email"
  | "sms"
  | "storage";

export type InboxStatus =
  | "RECEIVED"
  | "PROCESSING"
  | "PROCESSED"
  | "RETRYABLE"
  | "DEAD_LETTER"
  | "IGNORED"
  | "REVIEW_REQUIRED";

export interface VerifiedWebhook<TPayload = unknown> {
  provider: IntegrationProvider;
  providerAccountId: string;
  providerEventId: string;
  eventType: string;
  occurredAt: Date | null;
  receivedAt: Date;
  payloadHash: string;
  payload: TPayload;
  signatureKeyVersion: string;
}

export interface DomainEvent<TData = unknown> {
  eventId: string;
  eventType: string;
  eventVersion: number;
  occurredAt: string;
  aggregate: {
    type: string;
    id: string;
    version?: number;
  };
  organizationId?: string;
  correlationId: string;
  causationId?: string;
  data: TData;
}

export interface IdempotentCommandResult<TResult> {
  operationId: string;
  state:
    | "IN_PROGRESS"
    | "COMPLETED"
    | "OUTCOME_UNKNOWN"
    | "REJECTED";
  result?: TResult;
}
```

Do not use `unknown` payloads after validation in application handlers; map each provider event version into a typed normalized contract using Zod or the repository's approved runtime validation layer.

## 20. Failure scenarios and required outcomes

| Scenario | Required behavior |
|---|---|
| Valid webhook, DB unavailable | Return retryable response; do not acknowledge and lose event |
| Valid webhook, queue unavailable after inbox commit | Acknowledge durable receipt; scanner/outbox later dispatches |
| Duplicate webhook | Unique constraint recognizes duplicate; no repeated business effect |
| Same idempotency key, same payload | Return original operation/result |
| Same key, different payload | Conflict response; do not execute |
| API request times out after commit | Client retry resolves original operation |
| Dispatcher crashes after publish before mark | Republish allowed; consumer deduplicates |
| Consumer crashes before transaction commit | Retry; no partial local effect |
| Consumer crashes after commit before queue ack | Redelivery returns completed receipt |
| External API succeeds but response lost | Mark outcome unknown; query remote state before retry |
| Unknown event version | Quarantine/review; do not mutate domain |
| Out-of-order event | Fetch current state or safely ignore stale event |
| Poison event | Dead-letter; unrelated events continue |
| Replay requested twice | Stable event/consumer identity prevents duplicate effects |
| Tenant scope cannot be resolved | Quarantine; never guess organization |
| Payload hash differs for same provider event ID | Integrity/security review; do not overwrite original |
| Secret rotation overlap | Verify only explicitly configured active/previous key versions |
| Database restored from backup | Pause consumers and reconcile source systems before replay |

## 21. Testing requirements

### Unit tests
- Signature verification and raw-body handling.
- Provider event normalization by version.
- Event envelope validation.
- Idempotency fingerprint stability.
- Retry classification and backoff calculation.
- State transition guards.
- Payload redaction and size validation.

### PostgreSQL integration tests
- Unique inbox event identity under concurrent inserts.
- Unique outbox event identity.
- Consumer receipt deduplication under concurrent delivery.
- Idempotency key same-payload replay.
- Idempotency key different-payload conflict.
- Outbox commit atomicity with domain transaction.
- Lease claim/reclaim and expired lease concurrency.
- Inbox completion atomicity with business effect.
- Tenant-scope foreign-key enforcement.
- Replay of already completed financial event.
- Commit acknowledgement ambiguity recovery.

### Contract and end-to-end tests
- Provider signature fixtures using exact raw bytes.
- Provider duplicate delivery.
- Provider delayed/out-of-order delivery.
- Provider rate limit and retry-after handling.
- Redis outage while PostgreSQL remains healthy.
- PostgreSQL outage during webhook intake.
- Worker termination at each crash window.
- Provider API timeout after remote acceptance.
- Secret rotation overlap.
- Large/malformed/deeply nested payload rejection.
- Dead-letter review and approved replay.
- Notification provider without idempotency support.

Use real PostgreSQL for concurrency and constraint tests. Mocks alone cannot prove database idempotency.

## 22. Operational runbooks

### Runbook A — Inbox backlog

1. Check database health, pending inbox age, queue availability, and worker health.
2. Confirm events are durably persisted and signature-verified.
3. Identify whether backlog is provider-specific or global.
4. Restore worker/database capacity.
5. Process oldest due events in bounded batches.
6. Monitor retries, dead letters, and financial invariants.
7. Reconcile provider source records for the affected interval.
8. Close only after backlog and high-severity exceptions are resolved.

### Runbook B — Outbox backlog

1. Inspect oldest pending outbox rows and dispatcher errors.
2. Verify Redis/queue health and credentials.
3. Restart or scale dispatcher safely.
4. Allow expired leases to be reclaimed.
5. Republish with original event IDs.
6. Verify consumer receipts and downstream effects.
7. Confirm no event was deleted to clear backlog.

### Runbook C — Dead-letter replay

1. Open the case and verify operator permission.
2. Inspect original evidence, event schema, and last failure.
3. Confirm source system current state.
4. Run dry-run if supported.
5. Preserve original event and idempotency identity.
6. Obtain required approval for financial effects.
7. Replay a bounded batch.
8. Verify domain state, ledger, audit and consumer receipt.
9. Record resolution and close case.

### Runbook D — Idempotency conflict

1. Locate the operation by key hash and scoped operation identity.
2. Compare request fingerprints without exposing sensitive payloads.
3. Confirm whether the original operation committed or remains unknown.
4. Return original operation state for exact duplicate.
5. Reject altered payload reuse.
6. Investigate suspected client bug or abuse.
7. Never delete the original idempotency record to make a retry pass.

## 23. Implementation sequence

1. Inspect current schema, API contracts, worker setup, and package boundaries.
2. Finalize event envelope, naming/versioning, and error taxonomy.
3. Add inbox, outbox, consumer receipt, and idempotency schema/migrations.
4. Implement provider-neutral webhook verification contract and Razorpay adapter integration.
5. Implement durable inbox intake and pending-event scanner.
6. Implement transactionally written outbox and dispatcher.
7. Implement consumer receipt and idempotent handler wrapper.
8. Implement API idempotency middleware/application utility for selected mutation routes.
9. Add lease recovery, retry scheduling, dead-letter and replay audit.
10. Add reconciliation and operational metrics.
11. Add PostgreSQL concurrency and fault-injection suites.
12. Rehearse provider outage, queue outage, database restore, and replay procedures.

Do not add a generic idempotency abstraction to every endpoint without evaluating whether the operation is safe and what its replay semantics should be.

## 24. Production readiness checklist

- [ ] Raw-body webhook verification works in deployed runtime.
- [ ] Webhook receipt is durable before provider acknowledgement.
- [ ] Provider event identity is unique within provider-account scope.
- [ ] Inbox scanner recovers events when queue publication fails.
- [ ] Outbox event commits atomically with domain changes.
- [ ] Dispatcher handles ambiguous publish outcomes.
- [ ] Consumers are idempotent under concurrent duplicate delivery.
- [ ] API idempotency handles same-key replay and changed-payload conflict.
- [ ] Unknown external outcomes do not trigger blind duplicate operations.
- [ ] Lease expiry and worker crash recovery are tested.
- [ ] Dead-letter and approved replay tools are audited.
- [ ] Event versions and compatibility policy are enforced.
- [ ] Sensitive payloads and credentials are protected and retained per policy.
- [ ] Reconciliation detects missing and inconsistent source events.
- [ ] PostgreSQL concurrency tests pass.
- [ ] Restore and replay procedures have been rehearsed.

## 25. Decisions requiring approval

1. Exact idempotency header and response semantics in `API-CONTRACTS.md`.
2. Idempotency retention by operation type.
3. Provider webhook event IDs and account scoping for every integration.
4. Payload encryption, retention, and data minimization policy.
5. Queue technology settings, visibility/lease timeout, and delivery policy.
6. Retry budgets and dead-letter thresholds per event class.
7. Event naming and schema compatibility policy.
8. Which API mutations require idempotency in the first release.
9. Replay permissions and maker-checker thresholds for financial events.
10. Monitoring thresholds and incident escalation ownership.
11. Whether event payloads are stored inline or in protected object storage.
12. Disaster recovery RPO/RTO and reconciliation lookback.

Do not silently invent these values in implementation. Record decisions in ADRs and update the database schema, API contracts, worker design, and runbooks.

---

## AI and developer implementation instructions

- Inspect existing code and documentation before implementing; do not assume a suggested path already exists.
- Use TypeScript strict mode and existing modular monolith boundaries.
- Keep provider-specific signature logic and payload mapping in provider adapters.
- Persist verified webhook events before acknowledging them.
- Use PostgreSQL as the durable inbox/outbox/idempotency source of truth.
- Treat Redis delivery as at-least-once; consumers must be idempotent.
- Write domain changes and outbox records in one database transaction.
- Never hold database transactions open across network calls.
- Enforce uniqueness and concurrency in PostgreSQL, not only in application memory.
- Do not log secrets, signatures, OTPs, tokens, payment credentials, or raw sensitive payloads.
- Do not replay or mutate financial events to bypass business rules.
- Unknown outcomes must be reconciled before a new external operation is created.
- Add failure-injection and real PostgreSQL concurrency tests.
- Update `DATABASE-SCHEMA.md`, `DATABASE-CONSTRAINTS.md`, `API-CONTRACTS.md`, `BACKGROUND-JOBS.md`, and related payment documents together when behavior changes.
- If provider capabilities or business policy are unknown, record an explicit decision instead of guessing.
