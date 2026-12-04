# Nestora — Background Jobs and Worker Architecture Specification

**Status:** Proposed implementation contract; BullMQ 6.x + ioredis selected by ADR-021. Exact package patch, provider, retry budgets, concurrency and operational thresholds require implementation pinning and load testing.
**Architecture:** Separate TypeScript worker runtime; modular monolith application/domain code remains shared with web runtime.
**Durable source of truth:** PostgreSQL inbox/outbox and job-operation records
**Delivery transport:** Redis-backed queue adapter
**Language:** TypeScript strict mode
**Initial use cases:** Recurring rent billing, payment/refund recovery, webhook processing, notifications, documents, exports and reconciliation
**Related documents:** PRD.md, ARCHITECTURE.md, API-BUSINESS-LOGIC.md, FOLDER-STRUCTURE.md, DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, DATABASE-MIGRATIONS.md, BUSINESS-RULES.md, STATE-MACHINES.md, WEBHOOKS-AND-IDEMPOTENCY.md, PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, AUTHENTICATION.md, SECURITY.md, DEPLOYMENT.md, TESTING.md

> This is a worker design specification, not proof that Redis, queues, a worker process, scheduled jobs or any processors have been implemented. Job delivery is at-least-once. Financial and business correctness comes from durable database state, idempotency and domain invariants—not from a queue's promise of one-time execution.

---

## 1. Purpose

This document defines how Nestora performs work that should not run inside a user-facing HTTP request or provider webhook request. It establishes the job catalogue, worker runtime, durable enqueue pattern, scheduling, job contracts, concurrency, retries, dead-letter handling, replay, observability, security and operational runbooks.

A background job may:
- Generate recurring rent invoices.
- Process verified provider webhook inbox records.
- Reconcile payment attempts and refunds with the payment provider.
- Dispatch notification/email/SMS delivery.
- Process document and media workflows.
- Generate reports and exports.
- Process scheduled subscription or platform lifecycle work.
- Perform cleanup and retention tasks.
- Retry an operation whose external outcome is unresolved.

The worker must call the same application use cases and domain policies as the web/API runtime. It must not maintain a second copy of business rules.

## 2. Non-negotiable principles

1. **PostgreSQL is the durable record.** Redis transports/schedules work; it is not the only copy of a required business operation.
2. **At-least-once delivery.** A job may run more than once. Every processor must be idempotent.
3. **Transactional enqueue.** If a committed domain change requires asynchronous work, persist an outbox event/command in the same database transaction.
4. **No fire-and-forget financial jobs.** A critical operation must have a durable identity, current state, retry/recovery path and audit evidence.
5. **No network calls inside database transactions.** Commit intent, call external systems, and persist outcomes in separate short transactions.
6. **Business logic lives in application/domain layers.** Job handlers are adapters that validate, load context and invoke use cases.
7. **Job payloads are small.** Prefer stable record IDs and versioned metadata over full domain objects or sensitive payloads.
8. **Re-load current state at execution time.** Do not assume the state captured when the job was enqueued remains valid.
9. **Bound concurrency and rate.** Respect provider limits, database pool capacity and per-organization fairness.
10. **Classify failures.** Transient failures may retry; invalid input, authorization failures and invariant violations must not retry forever.
11. **Unknown outcomes stay unknown.** A timeout never proves a payment, refund, email or external command failed.
12. **Dead-letter means preserved for review.** Never silently discard a failed business operation.
13. **Manual replay is audited.** Replays preserve original IDs and idempotency identities.
14. **Tenant scope is explicit.** Every organization-owned record is reloaded under server-derived organization scope.
15. **Shutdown is controlled.** Stop accepting work, finish or safely release in-flight work, and close resources.
16. **Observability is mandatory.** Every job is traceable through job ID, event/operation ID, attempt and correlation ID.

## 3. Architecture overview

~~~mermaid
flowchart LR
  API[Web API / Application Use Case] --> DB[(PostgreSQL)]
  API --> OUTBOX[(Transactional Outbox)]
  PROVIDER[External Provider Webhook] --> INBOX[(Durable Inbox)]
  OUTBOX --> DISPATCH[Outbox Dispatcher]
  INBOX --> SCAN[Inbox Scanner]
  DISPATCH --> REDIS[(Redis Queue)]
  SCAN --> REDIS
  REDIS --> WORKER[Worker Runtime]
  WORKER --> APP[Application Use Cases]
  APP --> DOMAIN[Domain Rules]
  APP --> DB
  APP --> EXT[External Adapters]
  SCHED[Scheduler / Reconciler] --> DB
  SCHED --> REDIS
  WORKER --> OBS[Logs / Metrics / Traces]
~~~

### 3.1 Responsibilities

| Component | Responsibility | Durability |
|---|---|---|
| API/web runtime | Accept commands, validate/authenticate, persist domain intent and outbox | PostgreSQL |
| Outbox | Durable record of events/commands to dispatch | PostgreSQL |
| Inbox | Durable record of verified provider events | PostgreSQL |
| Dispatcher/scanner | Claim due outbox/inbox rows and publish queue messages | PostgreSQL lease + Redis |
| Redis queue | Transport, delayed delivery and worker scheduling | Rebuildable from PostgreSQL for required work |
| Worker | Execute job adapters and application use cases | Durable results in PostgreSQL |
| Scheduler | Discover due domain work and create deterministic job/outbox records | PostgreSQL schedule/run ledger |
| External provider | SMS, email, gateway, storage or other remote effect | Provider source of truth |
| Reconciliation | Compare local records with external/domain state and repair safely | PostgreSQL results/cases |

Redis outage must not erase pending outbox or inbox records. A scanner/dispatcher can resume publishing after Redis recovers.

### 3.2 Worker is not another business backend

The worker does not expose a second set of public domain rules. It consumes durable messages, validates job payload, resolves current records, invokes application commands/queries and records completion. Web requests and worker jobs should call the same use cases when they perform the same business operation.

## 4. Runtime and repository placement

The target worker location follows FOLDER-STRUCTURE.md:

~~~text
apps/worker/
  src/
    bootstrap/
      create-worker.ts
      connections.ts
      shutdown.ts
    jobs/
      billing/
      payments/
      refunds/
      reconciliation/
      notifications/
      documents/
      exports/
      subscriptions/
      maintenance/
    processors/
      inbox/
      outbox/
      dead-letter/
    schedules/
    consumers/
    health/
    main.ts
  tests/
  package.json
  tsconfig.json
~~~

These directories are created when the corresponding worker capability is implemented; do not scaffold empty processors for disabled features.

### 4.1 Ownership by layer

- apps/worker: process startup, queue registration, worker event listeners, job payload parsing, graceful shutdown, health and worker-specific configuration.
- packages/application: job-invoked use cases, orchestration, idempotency decisions and transaction boundaries.
- packages/domain: state transitions, business invariants, pure calculations and domain errors.
- packages/infrastructure: Redis queue adapter, Prisma repository implementations, provider SDK adapters, storage and telemetry adapters.
- packages/database: schema, migrations and Prisma client lifecycle.
- packages/contracts: versioned event envelopes, job payload schemas and shared API/event DTOs.

The worker may import application public exports and infrastructure composition. It must not import React components, Next.js pages, browser feature modules or client-side providers.

## 5. Job and event terminology

| Term | Meaning |
|---|---|
| Domain event | Immutable fact that a business transition committed |
| Command/job | Durable request for future work |
| Outbox record | Database record for a message to publish |
| Queue message | Transport envelope delivered to a worker |
| Processor | Adapter that handles one job type |
| Schedule | Rule for discovering work due at a particular time |
| Job run | Durable execution record for a logical scheduled/business operation |
| Attempt | One execution attempt of a job |
| Lease | Time-limited claim allowing one worker to process a record |
| Retry | Another attempt with the same logical operation identity |
| Dead-letter | Preserved work that requires investigation/approved replay |
| Reconciliation | Independent discovery of missing, delayed or inconsistent work |

Do not confuse:
- Queue message ID with business operation ID.
- Job delivery success with domain operation success.
- Provider payment success with settlement completion.
- Notification accepted by provider with delivery/read by recipient.
- Job state with the state of the domain entity it affects.

## 6. Job contract and envelope

Every job type must have a versioned, runtime-validated payload schema. TypeScript interfaces alone are insufficient for data received from Redis or an external source.

Illustrative envelope:

~~~ts
export interface JobEnvelope<TPayload> {
  jobId: string;
  jobType: string;
  jobVersion: number;
  enqueuedAt: string;
  correlationId: string;
  causationId?: string;
  organizationId?: string;
  aggregateType?: string;
  aggregateId?: string;
  idempotencyKey: string;
  payload: TPayload;
}
~~~

Required semantics:
- jobId identifies this durable message/operation record; it must remain stable during redelivery of the same logical work.
- jobType is a registered allow-listed name, never arbitrary code selection.
- jobVersion describes payload schema/semantics.
- correlationId links the job to the originating HTTP request, webhook, schedule or workflow.
- causationId points to the event/command that caused it.
- organizationId is a routing/correlation hint only; it is not authorization proof.
- aggregate reference identifies the business object to reload.
- idempotencyKey identifies the logical side effect/use case.
- payload contains only the minimum safe data required to resolve the operation.

Do not include:
- Session/access/refresh tokens.
- Passwords, OTPs or verification secrets.
- Provider API keys, webhook secrets or card/payment credentials.
- Full tenant identity/document records when a stable ID is enough.
- A serialized Prisma model as a substitute for a job contract.

### 6.1 Payload validation

At worker boundary:
1. Validate envelope shape and size.
2. Resolve jobType in an explicit registry.
3. Validate the versioned payload with Zod or the approved runtime schema library.
4. Reject unsupported versions as permanent/incompatible; do not guess a mapper.
5. Verify required IDs and expected relationships after loading from PostgreSQL.
6. Do not trust organizationId or actor metadata from a message as authority.
7. Store a sanitized error classification on failure.

## 7. Durable enqueue patterns

### 7.1 Transactional outbox for required work

When a database transaction changes domain state and asynchronous work must follow:

1. Execute the business transition.
2. Persist the domain records.
3. Insert an outbox record with stable event ID/type/version and minimal payload.
4. Commit both in the same PostgreSQL transaction.
5. Dispatcher later publishes to Redis.
6. Mark outbox published after queue acknowledgement.
7. Allow republish after ambiguous publish result; consumer deduplication prevents duplicate effects.

This avoids the dual-write failure where database state commits but queue publication fails.

### 7.2 Direct enqueue is not sufficient

Do not do this as the only durable step:

1. Commit rental/payment/tenancy state.
2. Publish to Redis.
3. Assume the publish succeeded.

The process can crash between steps. Required work must first exist in PostgreSQL outbox/job records. Direct queue use is acceptable only for non-critical ephemeral work where loss is explicitly acceptable and documented.

### 7.3 Enqueue from an existing outbox/inbox row

For webhook processing, persist and verify the provider event in the inbox first. The scanner/dispatcher can enqueue the inbox row or the worker can claim it directly using a durable database scan. Do not create an unrelated job payload containing an unverified webhook body.

## 8. Job lifecycle and durable state

Conceptual state machine:

~~~mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> QUEUED: published to transport
  QUEUED --> RUNNING: worker claims
  RUNNING --> SUCCEEDED: effect committed
  RUNNING --> RETRY_WAIT: transient failure
  RETRY_WAIT --> QUEUED: next attempt due
  RUNNING --> DEAD_LETTER: retry budget exhausted
  RUNNING --> REVIEW_REQUIRED: ambiguous or invariant conflict
  RUNNING --> CANCELLED: safe cancellation before effect
  DEAD_LETTER --> QUEUED: approved replay
  REVIEW_REQUIRED --> QUEUED: approved recovery
~~~

The exact persisted statuses must be reconciled with the job/outbox/inbox schema and STATE-MACHINES.md. A queue library's internal status must not become the only business/audit status.

### 8.1 Logical job record fields

At minimum, the durable model or equivalent records must capture:
- Internal ID and stable job/operation ID.
- Job type and payload version.
- Payload or protected payload reference and payload hash.
- Aggregate type/ID and organization scope where applicable.
- Idempotency key.
- Correlation and causation IDs.
- State and priority.
- Enqueued/created/due/started/completed timestamps.
- Attempt count and retry limit/policy key.
- Next attempt timestamp.
- Lease owner and lease expiry.
- Last sanitized error code/class and timestamp.
- Result reference, not an unrestricted result blob.
- Dead-letter/review reason.
- Cancellation actor/reason where permitted.
- Replay audit reference.

Do not create redundant job tables if the existing outbox/inbox/operation records already provide these semantics. Choose a clear ownership model in DATABASE-SCHEMA.md before migrations.

### 8.2 Lease and reclaim

- A worker obtains a time-limited claim.
- Claim updates must be concurrency-safe at PostgreSQL boundary.
- A stale lease becomes eligible for reclaim.
- A second worker may receive the same message; idempotency still protects the operation.
- Lease duration/heartbeat behavior is configured per job class based on expected work and shutdown capability.
- Do not hold a database transaction open for the full job duration.
- Persist attempt start/heartbeat/completion through bounded updates.
- If a long job cannot heartbeat, split it into resumable chunks or use an operation checkpoint.

## 9. Queue topology and isolation

Use a small number of queues organized by workload and operational risk rather than one queue for every feature.

Proposed logical queues (final names are implementation decisions):

| Queue | Workload | Isolation reason |
|---|---|---|
| critical-financial | Payment finalization, refund confirmation, billing invariants, critical reconciliation | High correctness priority; bounded concurrency |
| provider-events | Verified webhook inbox processing and provider status checks | Provider event backlog must be visible and isolated |
| scheduled-billing | Rent invoice generation and subscription lifecycle schedules | Predictable scheduled workload |
| notifications | SMS, email, push and in-app delivery | Provider throttling and bulk volume |
| documents-exports | Document processing and exports | Longer-running, memory/file I/O |
| maintenance | Cleanup, retention and non-critical maintenance | Low priority; must not starve financial work |

These logical lanes map to BullMQ queue names. Deploy queue and worker processes independently; the queue names must be environment-isolated through the Redis endpoint/namespace and must never contain PII.

### 9.1 Selected implementation: BullMQ 6.x + ioredis

Use BullMQ `Queue`, `Worker` and `QueueEvents` behind the Nestora infrastructure queue port. Pin exact compatible package versions in the lockfile when implementation begins. Domain/application modules must not import BullMQ or ioredis types.

Connection roles are distinct:

| Role | Runtime | Required behavior |
|---|---|---|
| Queue producer | Outbox dispatcher / scheduler publisher | Fail promptly when Redis is unavailable; leave the PostgreSQL outbox row pending and retry later |
| Worker consumer | Separate TypeScript worker | Auto-reconnect; use the BullMQ/ioredis worker connection settings, including `maxRetriesPerRequest: null` where required by the selected release |
| Queue event reader | Worker operations/monitoring | Dedicated `QueueEvents` connection; consume cross-worker lifecycle events without becoming a business source of truth |
| Realtime publisher/subscriber | Notification publisher and SSE Route Handler runtime | Dedicated Pub/Sub connections; never reuse a BullMQ blocking/worker connection for subscription mode |

For ioredis, configure queue-producer connections to fail fast during outages (including disabling offline command queuing where required by BullMQ guidance). Worker connections should remain able to reconnect and resume. Test the exact settings against the pinned BullMQ/ioredis release; do not copy connection options between producer and worker roles without validation.

Production Redis requirements:
- Redis 6.2 or later as the compatibility baseline; validate the exact managed-provider version and BullMQ release in CI/staging.
- `maxmemory-policy noeviction`; queue keys must not be arbitrarily evicted.
- AOF persistence enabled where the provider supports it, with the provider's durability/failover mode documented and performance-tested.
- Private networking, TLS, authentication and least-privilege ACLs.
- Dedicated queue workload; do not put disposable cache keys on the same Redis memory/eviction domain.
- Environment-specific endpoints or isolated namespaces and credentials. Pub/Sub channel names require explicit environment prefixes because Redis Pub/Sub is not isolated by logical database number.
- Memory headroom, connection caps, replication/failover and provider maintenance behavior must be monitored and tested.

Use a deterministic opaque job ID derived from the logical outbox/job identity (for example, a short SHA-256 digest with a safe non-colon prefix). A BullMQ job ID is not the durable idempotency key. PostgreSQL unique constraints and operation records remain authoritative, because job removal/retention can make an old ID addable again.

Set bounded `attempts` and backoff per job category; use jitter where supported by the pinned release or a reviewed custom backoff strategy. Retain completed/failed jobs only for an approved bounded operational window. Before removing a terminal failed job from Redis, persist its failure classification, attempt history and protected evidence reference in the durable PostgreSQL operation/dead-letter record. Manual replay is an audited application command.

BullMQ `QueueEvents` uses Redis Streams for cross-worker events. Use it for worker/queue dashboards and operations signals only. Its stream retention is bounded/trimmed, so it is not a durable notification feed, business event log or replacement for PostgreSQL inbox/outbox.

### 9.2 Queue and application state boundaries

- PostgreSQL outbox/inbox and job-operation rows are the recovery source; Redis queue state is a delivery/coordination layer.
- Scheduler discovery creates deterministic PostgreSQL operation/outbox records first. BullMQ delayed/repeat schedulers may wake a process, but they do not define rent periods, payment obligations or other business truth.
- A successful `Queue.add` does not mark business work complete. A dispatcher only marks the outbox publication state after the configured broker acknowledgement and must tolerate an ambiguous publish by safely republishing the same logical identity.
- Queue events and job return values must not contain secrets, full domain records, OTP values, provider credentials, raw email/phone destinations or sensitive tenant/payment information.
- Queue pause, provider outage or Redis maintenance must not prevent the API from committing unrelated domain operations whose outbox work can safely wait.



Requirements:
- Financial work must not starve behind bulk email/export tasks.
- Notification bursts must not consume all database connections.
- Large document jobs must have memory/time limits.
- Each provider gets rate-limit/concurrency controls matching its contract.
- Queue names must not contain PII, tenant names, payment data or secrets.
- All queue consumers must validate job type/version against an explicit registry.

## 10. Initial job catalogue

The following catalogue describes planned job families. The implementation roadmap and enabled feature configuration determine which are delivered in each milestone.

| Job type (logical) | Trigger | Idempotency identity | Required behavior |
|---|---|---|---|
| billing.generate-period-invoices | Schedule or approved manual run | Organization + rent schedule + billing period + run version | Generate each eligible invoice at most once; revalidate active tenancy/schedule |
| billing.retry-generation | Reconciliation detects incomplete run | Original billing operation ID | Resume/repair same run; do not create duplicate invoices |
| payments.process-webhook | Verified inbox event | Provider account + provider event ID + processor version | Fetch current provider state as required; finalize idempotently |
| payments.reconcile-attempt | Attempt remains pending/unknown | Payment attempt ID + reconciliation window/run ID | Query same provider attempt; never create a new charge |
| payments.recover-unallocated | Confirmed payment cannot be allocated | Payment ID + recovery case ID | Preserve funds and route for safe allocation/refund decision |
| refunds.process-webhook | Verified refund event | Provider account + provider event ID | Confirm/refute same refund; post accounting once |
| refunds.reconcile-status | Refund outcome pending/unknown | Refund ID + reconciliation run | Fetch same refund; never blindly create another refund |
| settlements.import-report | Provider report/batch becomes available | Provider account + batch ID + file/report hash | Import rows idempotently and preserve source evidence |
| settlements.reconcile-batch | Report imported or scheduled close | Provider account + batch ID + reconciliation version | Compare gross/fees/refunds/net settlement; open exceptions |
| notifications.deliver-email | Durable notification intent | Domain event ID + template/version + recipient | Deliver with provider idempotency where supported; record accepted/failed/unknown |
| notifications.deliver-sms | OTP or transactional SMS intent | Challenge/notification ID + delivery purpose | Respect expiry/rate limits; never include OTP in logs |
| notifications.retry-delivery | Retryable delivery result | Original delivery intent ID | Retry same intent according to delivery policy |
| documents.process-upload | Authorized upload completion | Document ID + processing version | Scan/inspect metadata as configured; update processing state |
| documents.generate-pdf | Agreement/invoice/export request | Document resource ID + version + template version | Generate private artifact; never overwrite immutable issued document version |
| exports.generate | Authorized export request | Export request ID | Apply current scope, bounded workload and private download access |
| subscriptions.process-renewal | Subscription schedule | Subscription ID + billing period + schedule version | Idempotent billing/entitlement transition |
| subscriptions.update-entitlement | Confirmed plan/payment/domain event | Subscription ID + event/plan version | Apply approved feature entitlement state |
| maintenance.cleanup-expired | Scheduled lifecycle cleanup | Cleanup category + cutoff window | Delete only data eligible under retention/legal-hold policy |
| maintenance.reconcile-outbox | Scheduled/health-triggered scan | Dispatcher scan window/lease | Republish due outbox records safely |
| maintenance.reconcile-inbox | Scheduled/health-triggered scan | Inbox scan window/lease | Find verified unprocessed events and make them processable |
| maintenance.recover-expired-leases | Scheduled worker health task | Lease type + scan window | Reclaim expired work without bypassing idempotency |

Do not assume all jobs are enabled in MVP. For example, subscriptions, bulk exports or document scanning may be later milestones.

## 11. Recurring billing schedule

Rent invoice generation is a high-risk financial workflow and requires deterministic scheduling.

### 11.1 Source of truth

The canonical schedule comes from active rent schedule and tenancy records. A cron tick is only a signal to discover due work; it is not an invoice identity.

### 11.2 Logical identity

A billing run must have a stable unique identity such as:

- Organization ID.
- Rent schedule ID.
- Billing period (calendar period in schedule timezone).
- Schedule revision/version or generation policy version.

Invoice uniqueness is additionally enforced by the schema/business constraints. A worker retry or duplicate scheduler execution must resolve to the same billing period and not create an additional invoice.

### 11.3 Execution flow

1. Scheduler discovers due active rent schedules using an explicit effective date/time and organization timezone policy.
2. Create/claim a durable billing-run record using a unique idempotency identity.
3. For each schedule, load current schedule and tenancy state from PostgreSQL.
4. Validate active tenancy, schedule effective dates, unit/tenant relationship and billing period.
5. Calculate invoice line items/amounts using authoritative domain/application services.
6. In a short database transaction, create invoice, lines, audit/domain event and outbox notification as required.
7. Enforce uniqueness for schedule + billing period + required revision.
8. Record per-schedule result (generated, skipped with reason, retryable, review).
9. Emit run summary and alert on unexpected failures.
10. Allow safe rerun of the same logical period.

### 11.4 Billing edge cases

- Tenancy starts mid-period: apply approved prorating rule; do not guess.
- Tenancy ends before invoice period: follow billing cutoff/notice rules.
- Schedule changes after a billing run: use versioned effective dates; do not mutate issued invoices.
- Paused/suspended organization: follow approved invoicing policy; do not simply skip without durable reason.
- Missing bank/tenant details: generate only if those fields are not mandatory for invoice; otherwise review.
- Duplicate cron executions: unique run/schedule-period identity.
- Worker crashes after invoice commit: retry sees existing invoice/run result.
- Invoice notification fails: invoice remains issued; notification retries independently.
- Timezone/DST differences: compute calendar period in configured organization timezone, store instants in UTC and persist the billing period separately.

Do not define prorating, billing cutoff, due-date, grace-period or holiday rules in the scheduler. Those belong to BUSINESS-RULES.md and the billing domain.

## 12. Payment and financial jobs

Financial jobs require stronger isolation and conservative retries.

### 12.1 Payment confirmation

- Process only verified webhook inbox events or authenticated reconciliation results.
- Resolve the exact payment attempt/provider account/order/payment references.
- Check provider state, amount, currency and internal association.
- Use the idempotent payment finalization application use case.
- Commit payment, allocation, ledger and resulting outbox in one database transaction where specified.
- If allocation is unsafe, preserve confirmed receipt as unapplied/suspense and create a review case.
- A repeated queue message must not create duplicate payment/allocations/journal entries.

### 12.2 Payment reconciliation

- Query existing provider order/payment references only.
- Unknown provider outcome stays unknown until authoritative evidence arrives or policy moves it to review.
- Never create a fresh provider order/payment as a recovery action.
- Persist lookup evidence, source, timestamps and sanitized provider result.
- Apply only valid state transitions.

### 12.3 Refund processing

- Refund intent is committed locally before the provider call.
- Provider request uses the stable refund identity/idempotency mechanism supported by the provider.
- Timeout produces outcome-unknown, not automatic retry with a new refund ID.
- Query the same provider refund before retry.
- Refund ledger posting occurs once after authoritative confirmation.
- Original payment is not deleted or overwritten.

### 12.4 Financial isolation

- Separate queue concurrency for payment finalization/reconciliation from bulk jobs.
- Set bounded database transaction time and queue job duration.
- Never hold invoice/payment locks while waiting for provider HTTP response.
- Alert when confirmed payments lack local allocations/ledger records or remain in exception states.

See PAYMENT-INTEGRATION.md and PAYMENT-RESILIENCE-AND-RECOVERY.md for the authoritative payment workflows.

## 13. Webhook inbox and outbox processing

The webhook handler should validate signature and durably store the event in PostgreSQL inbox before acknowledging. The worker processes the verified inbox entry asynchronously.

The outbox dispatcher:
1. Claims bounded due records using a concurrency-safe lease.
2. Publishes stable event/job identity to Redis.
3. Marks the record published only after broker acknowledgement.
4. Allows safe republish after ambiguous publish result.
5. Never deletes required event history to clear a backlog.

Inbox/outbox state remains in PostgreSQL. Queue messages are delivery hints and may be duplicated. Consumer receipts and business idempotency prevent duplicate effects.

A periodic scanner must find:
- Verified inbox rows not processed or not scheduled.
- Outbox rows pending beyond expected time.
- Expired dispatch/processing leases.
- Queue-publish records with ambiguous outcomes.
- Required job intents not reflected in terminal operation state.

## 14. Notifications and OTP delivery

Notification delivery is not part of the transaction that created the business fact. A tenancy activation remains activated if a welcome email fails; an invoice remains issued if the receipt/notice email fails.

### 14.1 Notification pipeline

1. Domain/application transaction creates a notification intent/outbox event.
2. Dispatcher delivers the notification job to queue.
3. Worker resolves template and recipient using minimal trusted IDs.
4. Revalidate recipient preference, channel and legal/business send rules.
5. Render using allow-listed template variables.
6. Call provider outside database transaction.
7. Persist accepted/rejected/unknown delivery state and provider message reference.
8. Retry transient failures according to provider-specific budget.
9. Use delivery status callbacks/webhooks if provider supports them.
10. Keep message delivery separate from read/seen status.

### 14.2 OTP-specific constraints

- OTP value must never appear in logs, traces, metrics labels, dead-letter dashboards or generic job metadata.
- Use a narrowly scoped protected payload or challenge reference to retrieve/send the OTP through the approved secret lifecycle; minimize how long it exists in memory.
- A delivery retry must respect challenge expiry, attempt count, resend cooldown and rate limits.
- Provider timeout may mean the SMS was accepted; use the same challenge/delivery intent and avoid generating another OTP solely due to a network timeout.
- A resend is a new, rate-limited challenge action under the verification contract, not a generic retry.
- Never mark phone verified because the SMS was accepted; verification requires the user's correct OTP response.
- Remove/expire temporary OTP material according to VERIFICATION-FLOWS.md and DATA-LIFECYCLE.md.

### 14.3 Provider delivery ambiguity

A provider may accept email/SMS and lose its response. If provider idempotency or lookup exists, use it. If not, document duplicate delivery risk, use stable delivery intent and design notification content to tolerate duplicates. Do not claim exactly-once delivery.

## 15. Document, media and export jobs

Long-running file operations should not run in request handlers.

Examples:
- Validate uploaded metadata against allowed file types/sizes.
- Scan file for malware if approved and supported.
- Generate thumbnails/previews.
- Generate PDF invoice/agreement/export artifacts.
- Export authorized report data to private object storage.
- Clean up abandoned multipart uploads or expired temporary objects.

Rules:
- Verify upload authorization and resource ownership before processing.
- Treat client MIME type/filename as untrusted.
- Use private storage keys and short-lived authorized signed URLs.
- Preserve immutable agreement/invoice document versions once issued.
- Write generated artifact metadata only after upload success is verified.
- If object storage outcome is ambiguous, inspect the deterministic object key/version before uploading again or creating duplicate records.
- Apply file size, memory, CPU and runtime limits.
- Never make a private document public to simplify download.
- Apply retention and legal-hold rules before cleanup.

See FILE-STORAGE.md and DATA-LIFECYCLE.md when those specifications are authored.

## 16. Queue, database and provider concurrency

Concurrency is a correctness and capacity control.

### 16.1 Global concurrency

Define separate bounded concurrency for:
- Financial processors.
- Provider event processors.
- Billing schedulers/generators.
- SMS/email providers.
- Document/PDF processing.
- Export/report generation.
- Maintenance scans.

Do not choose production numbers without load testing, database pool sizing, provider rate limits and expected workload. Store configuration centrally, validate it at startup and expose current capacity in operations metrics.

### 16.2 Per-tenant fairness

- Use organization-aware scheduling/partitioning where useful.
- Prevent one organization bulk export or notification burst from monopolizing all workers.
- Enforce per-organization rate/volume limits for expensive work.
- Do not expose organization IDs in queue names or public telemetry labels.
- Preserve priority for high-risk money movement and verification workflows.

### 16.3 Database concurrency

- Use unique constraints and conditional updates as final protection.
- Use row locks or serializable/optimistic concurrency where required by the use case.
- Keep transactions short.
- Do not use Redis locks as the only financial idempotency mechanism.
- Use SKIP LOCKED/leases only as an efficient work-claim mechanism; business invariants remain database/domain enforced.
- Avoid over-parallelizing jobs that contend on the same invoice, payment or aggregate.

## 17. Retry policy and failure classification

Classify each processor error:

| Class | Examples | Behavior |
|---|---|---|
| TRANSIENT | Network reset, temporary 5xx, short database interruption | Bounded retry with backoff/jitter |
| RATE_LIMITED | Provider throttling/429 | Respect documented retry-after and budget |
| PERMANENT_INPUT | Invalid job payload/schema or missing required fields | Dead-letter/quarantine; no blind retry |
| SECURITY | Invalid signature, invalid actor/context, secret/config exposure | Reject/quarantine and security telemetry |
| BUSINESS_CONFLICT | Invoice already settled, lifecycle state changed | Re-read current state; safe no-op or review |
| INTEGRITY | Duplicate identity with conflicting data, ledger invariant violation | Stop automatic mutation and escalate |
| DEPENDENCY_CONFIG | Missing credentials, invalid endpoint, revoked provider access | Pause affected processor and alert |
| OUTCOME_UNKNOWN | Remote system may have accepted operation but response was lost | Reconcile same external operation before any retry |

### 17.1 Backoff

Use exponential backoff with jitter and a per-job retry budget based on:
- Provider/service contract.
- Job business criticality.
- Maximum acceptable age.
- Provider rate limits.
- Customer-facing impact.
- Cost and operational capacity.

Do not invent one global retry count/interval for every job. Define policy keys and validated configuration per processor class. Respect provider Retry-After when applicable.

### 17.2 Retry safety

- Retry local idempotent database work with the same operation identity.
- Query remote state before repeating an external operation with ambiguous outcome.
- Do not retry validation, permission, signature or permanent business conflicts unchanged.
- Notification retries may duplicate delivery when provider cannot deduplicate; document that risk.
- Payment/refund retries never generate a new payment/refund operation solely because of timeout.

## 18. Dead-letter and manual review

Dead-letter is a durable operational state, not a deletion queue.

Preserve:
- Original job/event ID and type/version.
- Idempotency identity.
- Payload hash and protected evidence reference.
- Aggregate/organization reference.
- Attempt history and timing.
- Sanitized error classification/code.
- Last successful step/checkpoint.
- Correlation/causation IDs.
- Review owner, status, reason and case ID.
- Replay approvals and audit history.

A replay workflow must:
1. Verify operator permission and case/reason.
2. Confirm the original evidence and payload integrity.
3. Load current domain/provider state.
4. Preserve the original logical job/idempotency identity when retrying the same operation.
5. Use a new explicit compensating command if the desired result differs from the original.
6. Apply bounded batch/rate limits.
7. Record actor, approver, timestamp, before/after state and outcome.
8. Verify ledger/domain invariants after financial replay.

Do not edit an old payload to force a different business result. Create a new audited command instead. High-impact financial replay or correction uses maker-checker rules from ADMIN-GOVERNANCE.md.

## 19. Scheduling and time semantics

Schedulers discover due work; they do not encode business policy in cron expressions.

Rules:
- Persist the logical run identity and target period.
- Use an explicit timezone for business calendar schedules (Asia/Kolkata by current product baseline unless organization timezone becomes configurable).
- Store execution instants in UTC and store the business period/date separately.
- Make schedule execution safe under multiple scheduler instances.
- Create unique run keys so overlapping scheduler processes cannot duplicate invoice generation.
- Use database-backed schedule/run state as the durable truth.
- Support catch-up after downtime using bounded historical windows and idempotent run identities.
- Do not enqueue an unbounded backlog after long downtime; throttle catch-up and prioritize critical operations.
- Define blackout/holiday behavior in domain policy, not the scheduler.
- Record scheduled-for time separately from actual started/completed times.
- Use monotonic IDs/time sources where necessary for ordering, not wall-clock assumptions alone.

### 19.1 Scheduler duplication

Multiple web replicas or worker replicas may run scheduler discovery. Use database unique constraints, a lease/leader mechanism or deterministic job identity to ensure duplicate discovery results in one logical run. A Redis distributed lock may reduce contention but is not the only correctness control.

## 20. Worker process lifecycle and graceful shutdown

### 20.1 Startup

1. Load and validate only required environment variables.
2. Initialize structured logging, tracing and metrics.
3. Connect to PostgreSQL with bounded pool settings.
4. Connect to Redis and verify queue readiness.
5. Register only enabled processors and schedule handlers.
6. Verify required dependencies/credentials.
7. Start worker consumption and health reporting.
8. Mark the process ready only when it can safely accept work.

### 20.2 Shutdown

On deployment termination, SIGTERM or process shutdown:
1. Mark readiness false and stop accepting new jobs.
2. Stop scheduler enqueue and queue polling.
3. Allow in-flight jobs to finish within the configured shutdown grace period.
4. If a job cannot finish, release/expire its lease safely and rely on idempotent redelivery.
5. Do not acknowledge a job before its durable effect is committed.
6. Close Redis, database and telemetry connections.
7. Exit with appropriate status and structured shutdown logs.

Do not kill a worker mid-transaction intentionally. If the process is terminated unexpectedly, database transaction rollback and lease reclaim must recover. A job with an external outcome unknown must reconcile, not replay a new side effect.

### 20.3 Health checks

Expose private/runtime health indicators:
- Liveness: process event loop and internal runtime operational.
- Readiness: required database/Redis dependencies available and worker accepting.
- Dependency health: DB pool, Redis connection, provider health where relevant.
- Queue health: backlog/oldest age and worker lag.
- Processor health: last successful job and failure trend.

A provider outage should not necessarily make all worker process health fail. Report provider degradation separately and apply circuit-breaker policy to affected processors.

## 21. Security and privacy

- Worker uses service identity/credentials with least privilege.
- Separate web and worker secrets; worker does not inherit all web credentials.
- Job payloads are untrusted inputs and validated at runtime.
- Resolve organization and resource scope from database, not message claims.
- Keep OTPs, passwords, session tokens, provider secrets and payment credentials out of payload/logs.
- Minimize PII and encrypt sensitive payload evidence where necessary.
- Restrict queue dashboard/admin access.
- Audit manual replay, retry override, cancellation and dead-letter resolution.
- Do not allow a public API caller to choose arbitrary job names, queue names, retry counts or processor options.
- Restrict job payload size and processing resource use.
- Apply data retention to job results/payloads.
- Do not treat a worker job as an authorized user unless the originating actor/context is explicitly retained and revalidated for delegated work.
- For system-scheduled work, use a documented system actor and preserve the business reason.

## 22. Observability and alerting

Every structured log should include, where available:
- jobId / outboxId / inboxEventId.
- jobType and jobVersion.
- aggregate type/ID.
- organization scope (access-controlled; avoid metric cardinality explosion).
- correlationId and causationId.
- worker identity/runtime version.
- attempt number and retry policy key.
- scheduled-for, started-at and duration.
- outcome and sanitized error class/code.

### 22.1 Required metrics

- Queue depth by logical queue.
- Oldest pending message age.
- Outbox oldest pending age/count.
- Inbox oldest unprocessed age/count.
- Job success/failure/retry rate by type.
- Attempt count distribution and dead-letter/review count.
- Job duration percentiles.
- Worker active concurrency and saturation.
- Lease expiration/reclaim frequency.
- Scheduler lag and missed run count.
- Billing run generated/skipped/failed counts.
- Payment attempts stuck unknown and confirmed payments missing local posting.
- Refund outcome-unknown age.
- Notification provider latency/error/throttle rate.
- Export/document processing age and failure count.
- Reconciliation mismatch counts/amounts.

### 22.2 Alerting principles

- Alert on oldest age and business impact, not only raw queue length.
- A small backlog of payment-confirmation work may be more urgent than a large email backlog.
- Alert on recurring invoice run missing its expected window.
- Alert on expired leases/repeated poison jobs.
- Alert on a dead-letter financial job or ledger invariant failure immediately according to incident policy.
- Avoid PII/payment details in metric labels.
- Set numeric thresholds from provider contracts, customer support capability and observed workload; do not hardcode arbitrary values in this specification.

## 23. Data model and migration requirements

Reconcile existing schema before adding tables. Do not create duplicate job storage if inbox/outbox, idempotency and operation records already cover the need.

Potential logical records:
- outbox_events.
- webhook_inbox.
- background_job_runs (for durable schedule/run identity and progress).
- job_execution_attempts (if detailed attempts are not already captured).
- consumer_receipts.
- scheduled_task_definitions/leases only if needed by the selected scheduler.
- dead_letter/replay audit record or equivalent operations/audit event.

Required protections:
- Unique idempotency identity for each logical job/run.
- Unique event/consumer receipt where deduplication is required.
- Indexes for pending/next-attempt/lease-expiry scans.
- Indexes for job type/state/created time and aggregate/correlation lookups.
- Check constraints for attempt count and valid state.
- Foreign keys to aggregates where lifecycle permits.
- Organization composite references where an organization-owned resource is linked.
- Retention/purge rules for completed non-financial job metadata versus financial/audit evidence.

All ordinary schema changes use reviewed Prisma migrations. Use custom PostgreSQL SQL where needed for partial indexes, SKIP LOCKED patterns, advanced constraints or concurrency guarantees. Follow DATABASE-MIGRATIONS.md; production must not use db push.

## 24. Failure scenarios and required outcomes

| Failure | Required behavior |
|---|---|
| Redis unavailable after domain commit | Outbox remains pending; dispatcher republishes after recovery |
| Dispatcher crashes after publish before marking published | Republish with same event/job ID; consumer deduplicates |
| Worker crashes before transaction | Lease expires; same job may be redelivered |
| Worker crashes during DB transaction | Transaction rolls back; retry same idempotent work |
| Worker crashes after DB commit before queue ack | Redelivery observes completed durable effect |
| Provider accepts request but response is lost | Mark outcome unknown; query same provider operation |
| Provider throttles | Respect rate limits and retry-after; bounded backoff |
| Scheduler runs twice | Unique logical schedule/run key prevents duplicate business effect |
| Scheduler offline for a period | Bounded catch-up using deterministic period/run identities |
| Tenant tenancy ends before billing processor runs | Re-read tenancy and apply billing cutoff policy; do not assume it remains active |
| Invoice was already generated | Unique billing identity returns existing run/invoice result |
| Email provider fails | Business transaction remains committed; delivery retries separately |
| OTP delivery times out | Preserve same challenge/delivery outcome; do not silently issue another OTP |
| PDF storage upload response lost | Inspect deterministic object/version before creating duplicate artifact |
| Job payload version unsupported | Quarantine/dead-letter; no guessed interpretation |
| Worker lease expires while old worker is slow | Database idempotency prevents duplicate effect |
| Financial invariant fails | Stop automatic processing; review and alert |
| DB commit acknowledgement lost | Re-read by stable operation identity before retry |
| Worker deployment stops during long job | Graceful drain or safe lease expiry/recovery |

## 25. Job-specific acceptance tests

### 25.1 Billing
- Two schedulers discover the same organization/period simultaneously.
- Worker crashes after invoice commit but before queue ack.
- Rent schedule changes between enqueue and execution.
- Tenancy ends/changes before generation.
- Billing catch-up after worker/database outage.
- One schedule fails while other schedules in the run continue according to isolation policy.
- Invoice notification failure does not roll back invoice issue.

### 25.2 Payments/refunds
- Duplicate inbox job delivery.
- Out-of-order provider events.
- Provider confirms success but DB transaction fails.
- Worker crashes after ledger commit.
- Provider request timeout after external acceptance.
- Invoice paid offline during checkout.
- Refund request timeout and later provider success.
- Settlement report repeated/imported twice.
- Amount/currency mismatch quarantined with no posting.

### 25.3 Notifications/documents
- Provider rate limit and Retry-After.
- SMS timeout when provider may have accepted.
- OTP expires before retry.
- Template missing/unsupported version.
- Duplicate email due ambiguous provider response.
- Object storage accepts upload but response is lost.
- Document generation retries preserve immutable version and private access.

### 25.4 Infrastructure/operations
- Redis unavailable and restored.
- PostgreSQL unavailable during enqueue and during worker processing.
- Worker killed at each crash window.
- Expired lease reclaimed by another worker.
- Dead-letter replay permission/audit checks.
- Shutdown while jobs are active.
- Unsupported job version quarantined.
- Queue saturation isolates financial priority from export/notification workload.

Run queue and database concurrency tests against the actual selected Redis/queue and PostgreSQL implementations in staging. Unit mocks alone do not prove lease, redelivery or concurrency behavior.

## 26. Operational runbooks

### Runbook A — Queue backlog

1. Identify affected logical queue and oldest pending age.
2. Check worker readiness, Redis health, PostgreSQL health, dependency errors and provider throttling.
3. Determine whether the backlog is financial, provider event, notification or bulk workload.
4. Restore required dependency or worker capacity without deleting queued messages.
5. Check concurrency and provider limits before scaling.
6. Verify oldest work starts progressing and failure rate falls.
7. Reconcile the impacted business time window.
8. Close incident only after critical financial/inbox/outbox backlogs and exceptions are resolved.

### Runbook B — Outbox backlog

1. Check outbox pending count/age and dispatcher lease state.
2. Verify Redis/queue credentials, connectivity and queue availability.
3. Restore dispatcher.
4. Reclaim expired dispatcher leases.
5. Republish using original event/job IDs.
6. Confirm consumer receipts and business effects.
7. Run reconciliation for critical financial events.
8. Never delete rows simply to clear the dashboard.

### Runbook C — Stuck payment/refund processor

1. Locate payment attempt/refund and exact job/inbox IDs.
2. Inspect last provider request, event evidence and sanitized errors.
3. Query provider using the existing order/payment/refund reference.
4. Confirm amount, currency, provider account and state.
5. Retry the same idempotent local finalization if authoritative evidence supports it.
6. Keep outcome unknown/review if provider cannot establish result.
7. Never create a fresh charge/refund as a retry.
8. Verify ledger, allocations and audit state.

### Runbook D — Recurring billing run missed

1. Identify expected organization, rent schedule and billing period.
2. Check scheduler heartbeat, run ledger and invoice uniqueness.
3. Determine whether the run was never created, partially completed or committed but response/ack was lost.
4. Re-run the same logical billing identity, not a new period key.
5. Revalidate tenancy/schedule effective dates and current business policy.
6. Review skipped/failed schedules and per-tenant results.
7. Verify no duplicate invoices and notify only after issue state is committed.

### Runbook E — Dead-letter/replay

1. Open the operational case and confirm actor permission.
2. Inspect original job type/version, payload hash, failure history and last checkpoint.
3. Confirm current source-of-truth domain/provider state.
4. Decide safe retry of original operation versus a new compensating command.
5. Obtain required finance/dual approval for high-impact operations.
6. Preserve original idempotency key and event identity for retry.
7. Replay bounded work.
8. Verify results, ledger invariants, notifications and audit.
9. Record approver/action/evidence and close case.

### Runbook F — Worker deployment/shutdown incident

1. Check deployment termination reason and in-flight job list.
2. Confirm readiness/polling stopped before termination.
3. Inspect expired leases and attempt records.
4. Allow safe reclaim/redelivery.
5. For external outcome-unknown jobs, query provider before retry.
6. Verify queue backlog and database transactions.
7. Run focused reconciliation for critical affected jobs.
8. Adjust graceful shutdown window/lease policy if a reproducible mismatch exists.

## 27. Implementation sequence

1. Inspect repository state, installed Next.js guidance, package manager, current runtime and chosen queue library before adding worker code.
2. Finalize job envelope, naming, versioning, error taxonomy and idempotency requirements.
3. Reconcile inbox/outbox/job-run/attempt/lease records against DATABASE-SCHEMA.md and DATABASE-CONSTRAINTS.md.
4. Implement the selected BullMQ 6.x + ioredis adapter behind provider-neutral queue ports; pin versions and verify Redis command/ACL compatibility.
5. Implement PostgreSQL-backed outbox/inbox scanner and dispatcher.
6. Create worker bootstrap, dependency composition, configuration validation and graceful shutdown.
7. Implement one low-risk notification processor to validate end-to-end queue operations.
8. Implement a durable recurring-billing run identity and generator with PostgreSQL integration tests.
9. Implement payment/refund inbox processors and reconciliation with payment invariants.
10. Implement document/export processors only when their storage and data lifecycle contracts exist.
11. Add dead-letter review/replay controls, telemetry and runbooks.
12. Run outage, crash-window, load, concurrency and restore tests in staging.
13. Deploy worker independently from web with controlled environment and rollout.

Do not introduce a workspace monorepo, queue framework or multiple Redis clusters as part of an unrelated job implementation. Package-manager and repo moves remain dedicated reviewed changes.

## 28. Production readiness checklist

- [ ] Durable PostgreSQL outbox/inbox exists for required asynchronous work.
- [ ] Redis queue is a transport, not the only durable record.
- [ ] BullMQ producer/worker/QueueEvents connection roles and reconnect behavior are independently configured and tested.
- [ ] Queue Redis uses noeviction, approved persistence, TLS/private networking and least-privilege ACLs.
- [ ] Queue retention cannot delete the only copy of terminal failure/replay evidence.
- [ ] Each job type has versioned Zod payload validation.
- [ ] Every processor has a documented idempotency identity.
- [ ] Worker calls application use cases; no duplicated domain rules.
- [ ] No network call occurs inside long database transactions.
- [ ] Bounded concurrency and provider rate limits are configured.
- [ ] Job retries are classified and bounded per job type.
- [ ] Unknown external outcomes reconcile the original operation.
- [ ] Financial jobs are isolated from bulk notification/export work.
- [ ] Scheduler uses deterministic billing period/run identity and tenant timezone semantics.
- [ ] Duplicate scheduler runs cannot duplicate invoices.
- [ ] Worker graceful shutdown and lease recovery are tested.
- [ ] Dead-letter/replay is permissioned, audited and maker-checker protected where required.
- [ ] Queue/outbox/inbox age and financial business-impact metrics are monitored.
- [ ] Runbooks and escalation ownership are approved.
- [ ] PostgreSQL/Redis/provider outage and crash-window tests pass.
- [ ] Worker runtime has least-privilege secrets and independent deployment settings.

## 29. Decisions requiring approval

1. Pin exact BullMQ/ioredis package releases and verify provider Redis version, supported commands, ACLs, persistence, failover and maximum connections.
2. Queue names/topology and whether financial/provider jobs use separate worker pools.
3. PostgreSQL inbox/outbox/job-run schema consolidation versus separate execution-attempt tables.
4. Retry budgets, backoff ranges, dead-letter thresholds and recovery SLAs by job type.
5. Worker concurrency, process count, database pool budget and provider-specific limits.
6. Worker runtime/deployment platform and independent scaling strategy.
7. Scheduler implementation and database-backed lease/run mechanism.
8. Billing catch-up horizon and manual backfill approvals.
9. OTP delivery retry/ambiguity behavior and secret payload handling.
10. Email/SMS provider idempotency/lookup capability and duplicate delivery tolerance.
11. Document scanning, PDF renderer and object-storage workflow.
12. Job payload retention, PII classification, encryption and purge policy.
13. Job cancellation semantics and which job types may safely be cancelled.
14. Alert thresholds, ownership and incident response windows.
15. Backup/restore procedure for inbox/outbox and schedule/run records.
16. BullMQ queue retention windows and the PostgreSQL terminal-failure evidence retention policy.

Record decisions in ADRs and update schema, job contracts, deployment and runbooks. Do not silently choose production retry/concurrency values or assume provider behavior.

---

## AI coding agent and developer instructions

- Inspect the current repository and package manager before creating worker folders; the target structure is not the current code tree.
- Read the Next.js agent guidance in AGENTS.md before changing Next.js-related code.
- Use TypeScript strict mode and runtime-validate every job payload.
- Keep the worker separate from browser UI and server-rendered page code.
- Call application use cases; never duplicate business rules in job handlers.
- Persist required work in PostgreSQL outbox/inbox before relying on Redis delivery.
- Assume duplicate delivery, concurrent workers, process crashes and ambiguous publish results.
- Use stable idempotency keys and database constraints for all business/financial side effects.
- Do not hold PostgreSQL transactions open during provider/network calls.
- Never convert provider timeout into payment/refund failure or create a second financial operation blindly.
- Revalidate organization, tenancy, permission and resource state when executing a job.
- Keep secrets, OTPs, credentials and unnecessary PII out of job payloads and logs.
- Use bounded retries/concurrency, explicit dead-letter and audited replay.
- Implement graceful shutdown and lease recovery.
- Test billing duplicate prevention and financial worker crash windows against PostgreSQL; test queue delivery/lease behavior against the selected queue runtime.
- Update BACKGROUND-JOBS.md, WEBHOOKS-AND-IDEMPOTENCY.md, DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, DEPLOYMENT.md and relevant domain docs when behavior changes.
- If queue/provider semantics or a business policy are unknown, record a decision instead of guessing.
