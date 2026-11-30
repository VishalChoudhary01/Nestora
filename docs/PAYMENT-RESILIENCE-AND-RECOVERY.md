# Payment Resilience and Recovery Specification

**Status:** Proposed operational and engineering contract; production thresholds and finance policies require approval.
**Scope:** Online gateway payments, offline payment corrections, refunds, webhook processing, ledger integrity, settlement reconciliation, and operational recovery.
**Initial gateway:** Razorpay behind the provider adapter defined in `PAYMENT-INTEGRATION.md`
**Market baseline:** India / INR
**Related documents:** `PRD.md`, `BUSINESS-RULES.md`, `STATE-MACHINES.md`, `DATABASE-SCHEMA.md`, `DATABASE-CONSTRAINTS.md`, `DATABASE-MIGRATIONS.md`, `PAYMENT-FLOWS.md`, `PAYMENT-INTEGRATION.md`, `FINANCIAL-DOMAIN.md`, `WEBHOOKS-AND-IDEMPOTENCY.md`, `BACKGROUND-JOBS.md`, `DEPLOYMENT.md`, `SECURITY.md`, `TESTING.md`

---

## 1. Purpose

This document specifies how Nestora remains financially correct when a payment provider, network, browser, database, queue, worker, notification service, or human operator fails.

Payment systems are distributed systems. A request can succeed at the gateway while Nestora times out; a webhook can be delivered more than once; a worker can crash after committing; a refund can remain pending; settlement reports can arrive late; and two users can attempt to pay the same invoice concurrently.

The objective is not to promise that failures never happen. The objective is to ensure that every failure leaves a recoverable, observable, auditable state and that retries cannot silently create duplicate money movement or corrupt rent balances.

This is a design and implementation contract. It does not claim these recovery mechanisms are already implemented.

## 2. Core resilience invariants

1. A provider timeout is an **unknown outcome**, not proof of failure.
2. Never create a second charge merely because the first browser/API request timed out.
3. A provider-confirmed successful payment must never be discarded because local persistence failed.
4. A payment is confirmed only through authoritative provider evidence.
5. Duplicate webhook delivery must produce at most one financial effect.
6. Event arrival order must not regress a payment or refund state.
7. A payment, allocation, refund, settlement, and journal entry are distinct records and lifecycles.
8. Posted financial records are immutable; corrections use explicit reversal/adjustment records.
9. All financial writes are idempotent and concurrency-safe at the database boundary.
10. A local transaction rollback cannot undo an external provider charge or refund.
11. A confirmed payment that cannot yet be allocated must be represented as unapplied/suspense funds, never silently ignored.
12. Notification, analytics, and receipt failures must not roll back a confirmed payment.
13. Every unresolved financial exception must have an owner, age, status, and audit trail.
14. Reconciliation is an independent correctness control, not an optional reporting feature.
15. Platform support access and financial replay actions must be permissioned, reasoned, and audited.

## 3. Failure domains and boundaries

| Failure domain | Examples | Primary recovery mechanism |
|---|---|---|
| Client/browser | Tab closed, duplicate click, device offline | Read existing attempt; do not create new charge |
| Application API | Process crash, request timeout | Idempotency record and retryable use case |
| Provider API | Timeout, 5xx, throttling | Unknown outcome + provider query/reconciliation |
| Webhook delivery | Missing, delayed, duplicated, reordered | Durable inbox + scheduled reconciliation |
| Database | Connection loss, deadlock, failover | Transaction retry where safe; preserve external outcome |
| Queue | Publish failure, duplicate delivery | Transactional outbox + idempotent consumer |
| Worker | Crash before/after commit | Lease recovery and idempotent processing |
| Accounting | Allocation conflict, ledger invariant failure | Quarantine/unapplied funds; manual review |
| Refund | Provider accepted but response lost | Refund lookup before retry |
| Settlement | Missing/short/late settlement | Settlement reconciliation exception |
| Human operations | Incorrect manual action, unauthorized replay | Maker-checker, audit, compensating entry |

## 4. State model and terminology

Do not overload one `status` field to describe every aspect of a payment.

### 4.1 Payment attempt states

The canonical persisted enum is `payment_attempt_status` in DATABASE-SCHEMA.md Section 4 and STATE-MACHINES.md Section 7.3. Use the exact lower-snake-case values below; do not create aliases:

| Persisted state | Meaning | Financial effect |
|---|---|---|
| `created` | Local payment intent persisted | None |
| `order_requested` | Provider order creation requested with stable attempt identity | None |
| `order_created` | Provider order reference verified and persisted | None |
| `provider_order_outcome_unknown` | Provider may have created the order; response is ambiguous | None |
| `checkout_pending` | Checkout reference/configuration is available to customer | None |
| `payment_outcome_unknown` | Customer may have submitted payment; collection is not authoritative yet | None |
| `awaiting_reconciliation` | Automated lookup window has not resolved outcome | None; retain operation identity |
| `review_required` | Evidence conflicts or automated resolution is unsafe | No automatic allocation; preserve evidence |
| `succeeded` | Provider collection verified and local financial finalization committed | Confirmed payment exists |
| `failed` | Authoritative evidence proves no successful collection for the attempt | None |
| `cancelled` | Cancellation was accepted under policy and provider evidence checked | None unless later contradictory success is found |
| `expired` | Attempt expired after safe provider status verification/policy | None unless later success is found |

A late provider success can arrive after an attempt was marked cancelled/expired locally. Such an event must be recorded and routed to recovery; it must not be discarded or blindly allocated.

### 4.2 Independent dimensions

Track independently:
- Payment attempt outcome.
- Provider order status.
- Provider payment/capture status.
- Allocation status.
- Refund status.
- Settlement status.
- Reconciliation status.
- Webhook inbox processing status.

A payment can be confirmed while settlement is pending. A refund can be pending while the original payment remains confirmed. An invoice can remain partly outstanding while multiple confirmed payments are allocated.

## 5. Idempotency model

Every externally retriable or financially mutating command needs a stable idempotency identity.

| Operation | Idempotency identity |
|---|---|
| Create payment attempt | Organization/user scope + client idempotency key |
| Create provider order | Internal payment-attempt ID + operation version |
| Process webhook | Provider account + provider event ID |
| Record provider payment | Provider account + provider payment ID |
| Finalize financial posting | Internal payment ID + posting purpose/version |
| Create allocation | Payment ID + invoice ID + allocation sequence/reference |
| Request refund | Original payment ID + refund command idempotency key |
| Record provider refund | Provider account + provider refund ID |
| Post refund journal | Refund ID + posting purpose/version |
| Settlement import | Provider account + settlement/batch reference + row identity |
| Notification | Domain event ID + notification type + recipient |

Requirements:
- Store idempotency keys as opaque values or hashes according to the security/data policy.
- Enforce uniqueness with PostgreSQL unique constraints.
- Scope keys to the actor/organization and operation to prevent cross-context collisions.
- Persist request fingerprint/hash. Reusing a key with a materially different payload must return a conflict, not silently replay a different command.
- Return the original operation/result for a legitimate duplicate request.
- Do not expire idempotency records while the related financial record, provider retry window, or dispute/reconciliation obligation remains relevant.
- Do not rely only on Redis locks or in-memory maps for financial idempotency.

## 6. Provider order timeout and ambiguous creation

### Scenario

Nestora sends a create-order request. Razorpay creates the order, but the response never reaches Nestora.

### Required behavior

1. Persist the payment attempt before calling the provider.
2. Use a stable internal reference/receipt that can be searched or correlated where the provider supports it.
3. Mark the attempt `PROVIDER_ORDER_OUTCOME_UNKNOWN` when timeout/connection reset makes the outcome ambiguous.
4. Do not immediately issue a new provider order.
5. Run a bounded recovery query using provider-supported lookup capabilities.
6. If exactly one matching order is found, attach it to the existing attempt.
7. If no order is found after the provider's documented consistency window, retry according to an approved safe retry policy using the same logical attempt.
8. If multiple matching orders or conflicting amounts are found, set `REVIEW_REQUIRED` and prevent checkout until resolved.
9. Record each query/retry and provider correlation ID.

If the provider does not support reliable lookup by receipt/reference, document the exact safe retry strategy and operational limitations before production. Do not assume searchability.

## 7. Payment outcome unknown

### Scenario

The customer completes checkout, but the browser closes or the API/webhook path is interrupted.

The UI must show a neutral state such as **“Payment verification pending”**, not “Failed” and not “Paid”.

Recovery sequence:

```mermaid
flowchart TD
  A[Payment outcome unknown] --> B[Keep existing attempt and provider references]
  B --> C[Wait for signed webhook within configured window]
  C -->|Webhook arrives| D[Verify and process idempotently]
  C -->|No webhook| E[Scheduled provider status lookup]
  E --> F{Authoritative provider result?}
  F -->|Success| G[Finalize payment and ledger transaction]
  F -->|Definitive failure| H[Mark attempt failed]
  F -->|Still pending/unknown| I[Retry lookup with backoff]
  I --> J{Recovery deadline reached?}
  J -->|No| E
  J -->|Yes| K[Review queue and alert]
```

Rules:
- Status polling is read-only and rate-limited.
- The client may request refresh, but only the server queries provider state.
- A status endpoint must not create a new order or payment.
- A recovery deadline triggers review/escalation, not fabricated failure.
- The tenant must be told not to retry payment until the existing attempt is resolved, where duplicate-charge risk exists.

## 8. Webhook resilience

### 8.1 Durable inbox

A webhook is acknowledged only after:
- Raw-body signature is verified.
- Required envelope fields are validated.
- The event is durably inserted or recognized as a duplicate.

If the database cannot durably store a valid event, return a retryable error. Never return success and then lose the event in process memory.

### 8.2 Duplicate delivery

- Unique provider/event ID prevents duplicate inbox rows.
- Reprocessing a duplicate must not create a second payment, allocation, refund, or journal entry.
- Duplicate delivery metrics are useful but not automatically a security incident.

### 8.3 Out-of-order delivery

- Do not apply state transitions solely based on arrival order.
- Fetch current provider state when an event could conflict with stored state.
- Terminal success must not regress to failure because an older failure event arrives later.
- A refund event is not a payment event.
- A stale event can be marked processed with an explicit ignored/stale reason once safely evaluated.

### 8.4 Invalid signatures

- Reject invalid signatures.
- Do not enqueue or process unverified financial payloads.
- Log request metadata, event correlation if safely parseable, and signature rejection reason without logging secrets or sensitive raw content.
- Rate-limit repeated invalid requests and alert on unusual patterns.

## 9. Worker and queue recovery

All financial side effects must be driven by durable records, not ephemeral process memory.

### 9.1 Transactional outbox

When a transaction changes financial state, insert the corresponding outbox event in the same database transaction. A dispatcher publishes outbox records to Redis-backed queues. The dispatcher may publish the same event more than once; consumers must be idempotent.

### 9.2 Worker leases

A worker claim should include:
- Claimed/processing state.
- Lease owner/worker identity.
- Lease expiry timestamp.
- Attempt count.
- Next retry timestamp.
- Last sanitized error.
- Correlation/request ID.

If a worker crashes, the expired lease becomes eligible for reclaim. A second worker must not execute a non-idempotent effect merely because the first lease expired; database idempotency still protects the operation.

### 9.3 Crash windows

| Crash point | Recovery |
|---|---|
| Before event claim | Queue redelivery |
| After claim, before provider lookup | Lease expires; another worker reclaims |
| After provider lookup, before DB write | Repeat lookup; no financial effect yet |
| During DB transaction | Transaction rolls back; retry |
| After DB commit, before queue acknowledgement | Redelivery detects committed idempotent effect |
| After notification provider accepted, before notification marked sent | Provider idempotency where available; otherwise duplicate-tolerant notification policy |
| During outbox publish | Republish; consumer deduplicates |

### 9.4 Retry policy

Use exponential backoff with jitter for transient failures. Configure:
- Maximum automatic retry count or elapsed retry window by job type.
- Provider rate-limit handling using provider guidance and `Retry-After` when present.
- Separate retry policy for provider lookups, webhook processing, refund status, and settlement imports.
- A dead-letter/review state for permanent or exhausted failures.

Do not retry validation errors, invalid signatures, amount mismatches, permission failures, or invariant violations as if they were transient network errors.

Exact numeric backoff intervals and maximum attempts are environment/configuration decisions and must be tested against provider limits. Avoid hardcoding unverified provider retry assumptions.

## 10. Database failure and transaction recovery

### 10.1 Local transaction rollback

If payment finalization fails before commit:
- Payment/allocation/ledger/outbox changes in that transaction must all roll back.
- The verified provider event remains durable in the inbox.
- The event stays retryable or moves to a recovery state.
- Reconciliation can independently rediscover the provider success.

### 10.2 Commit result unknown

A database connection can fail while the client is waiting for commit acknowledgement. The application may not know whether the transaction committed.

Recovery:
1. Do not immediately repeat with a new identity.
2. Re-read using the stable internal payment/provider reference.
3. Check payment, allocation, journal, and outbox idempotency records.
4. If all expected records exist, treat the operation as committed.
5. If none exist, safely retry the same idempotent finalization.
6. If only a subset exists outside the intended transaction boundary, raise an integrity incident; do not patch by guessing.

All financial posting records that must be atomic should be written in one PostgreSQL transaction.

### 10.3 Deadlocks and serialization failures

Retry the entire local transaction only when:
- It contains no external network call.
- It is safe under the same idempotency identity.
- The error is classified as retryable.
- Retry count is bounded and jittered.

## 11. Duplicate charges and duplicate provider payments

A duplicate can occur because:
- User opens multiple tabs.
- Client retries after a timeout.
- Two payment attempts are created concurrently.
- Provider checkout is completed more than once.
- A provider sends multiple successful payment references against the same order.
- A malicious client manipulates the flow.

Controls:
- One stable attempt per idempotency command.
- Provider order/payment unique constraints.
- Attempt-level checkout rules and safe expiry.
- Concurrency-safe invoice amount reservations where needed.
- Reconciliation across all provider payment IDs, not only the first webhook.
- Explicit duplicate/extra-payment exception workflow.

If two distinct provider payments are genuinely captured:
1. Record both confirmed external receipts.
2. Allocate only amounts permitted by invoice and financial rules.
3. Record excess funds as unapplied/suspense.
4. Notify finance operations and create an exception case.
5. Refund or credit only under an approved policy.
6. Never hide the second charge by overwriting the first payment.

## 12. Allocation conflicts and overpayment

### 12.1 Invoice settled during checkout

Another payment or an offline payment may settle the invoice while an online checkout is in progress.

If the gateway subsequently confirms payment:
- Preserve the confirmed payment.
- Do not force an allocation that exceeds the collectible invoice amount.
- Record funds as unapplied or suspense.
- Raise a reconciliation exception.
- Apply approved tenant-credit/refund policy after review.

### 12.2 Allocation constraints

- Sum of allocations cannot exceed the payment's eligible unrefunded amount.
- Sum allocated to an invoice cannot exceed collectible amount.
- Concurrent allocation commands must lock or otherwise serialize relevant aggregate rows.
- Posted allocations are immutable; corrections use reversal and replacement allocation records.
- The database constraint document must define the exact enforceable combination of unique keys, transaction locks, and deferred validation.

### 12.3 Pending reservations

A pending checkout reservation is not a confirmed payment and must not permanently reduce rent due. Reservations need:
- Explicit expiry.
- Safe release policy.
- Concurrency-safe creation.
- Reconciliation against provider outcome before release when checkout may have completed.
- No automatic release that could allow a second charge while the first outcome remains unknown.

## 13. Refund resilience

### 13.1 Refund request timeout

If the provider may have accepted a refund but Nestora timed out:
1. Keep the refund record in an outcome-unknown state.
2. Do not create another refund.
3. Query provider by refund ID/reference if available.
4. Reconcile against provider refund events/reports.
5. Retry only when the provider confirms no refund was created and retry is safe.
6. Escalate if the provider cannot establish the result.

### 13.2 Duplicate refund protection

- Lock the original payment/refundable balance during refund intent creation.
- Count successful and in-flight/unknown refund amounts according to the approved policy.
- Enforce cumulative refund cap in the database/application transaction.
- Use one stable idempotency key per refund intent.
- A duplicate API request returns the existing refund result.
- Provider refund IDs must be unique per provider account.

### 13.3 Refund confirmed, local ledger failed

- Preserve provider refund evidence in the webhook inbox/reconciliation source.
- Retry local refund finalization.
- Post the compensating journal only once.
- Never delete the original receipt or payment allocation.
- If a refund is later reversed/failed by the provider, use an explicit state transition and accounting correction rather than mutating historical entries.

## 14. Reconciliation strategy

Reconciliation is the independent control that detects missed events, mismatched values, and settlement discrepancies.

### 14.1 Reconciliation layers

| Layer | Compare | Detects |
|---|---|---|
| Attempt-to-order | Nestora attempt vs provider order | Missing/duplicate order, amount mismatch |
| Order-to-payment | Provider order vs provider payment | Payment not captured, multiple captures |
| Provider-to-Nestora | Provider payment vs local payment | Missing local payment, duplicate reference |
| Payment-to-allocation | Confirmed payment vs invoice allocations | Unapplied/overallocated funds |
| Payment-to-ledger | Payment/refund vs journal source | Missing/duplicate/unbalanced posting |
| Refund reconciliation | Local refund vs provider refund | Unknown/missing/duplicate refund |
| Settlement reconciliation | Provider settlement vs expected funds | Fees, short settlement, delay, mismatch |

### 14.2 Reconciliation outcomes

Each comparison must result in one of:
- MATCHED
- MISSING_LOCAL_RECORD
- MISSING_PROVIDER_RECORD
- AMOUNT_MISMATCH
- CURRENCY_MISMATCH
- DUPLICATE_PROVIDER_REFERENCE
- UNALLOCATED_FUNDS
- LEDGER_POSTING_MISSING
- LEDGER_POSTING_DUPLICATE
- REFUND_MISMATCH
- SETTLEMENT_MISMATCH
- REVIEW_REQUIRED

Persist the source period, provider account, run ID, evidence references, result, and resolution status. Reconciliation runs must themselves be idempotent and repeatable.

### 14.3 Schedule and lookback

Run:
- Frequent near-real-time checks for unresolved payment attempts.
- Periodic lookback for recently created payments/refunds.
- Daily settlement/report reconciliation where provider reports are available.
- Longer lookback for delayed events and provider corrections.
- Manual targeted reconciliation by authorized finance operations.

Exact schedules must account for provider reporting availability, contractual retention, rate limits, and operational cost. Never assume a provider report is instantly complete.

### 14.4 No destructive auto-repair

Automated reconciliation may safely:
- Attach a verified provider reference to a known attempt.
- Re-run an idempotent finalization.
- Mark a duplicate event as already processed.
- Create a review case.

It must not automatically:
- Delete a payment.
- Delete ledger entries.
- Force an invoice paid without valid allocation.
- Refund money without an approved rule.
- Rewrite a provider amount.
- Treat a missing webhook as proof of failure.

## 15. Ledger recovery and financial correction

### 15.1 Append-only accounting

Posted ledger transactions and entries are immutable. Corrections use:
- Reversal transaction referencing original transaction.
- Replacement/adjustment transaction with reason and actor.
- Original source event and correction source event.
- Balanced debit/credit entries.
- Audit and approval where policy requires.

### 15.2 Recovery examples

| Incident | Correct financial treatment |
|---|---|
| Confirmed payment missing local posting | Retry same posting idempotently |
| Duplicate local posting | Prevent via unique source reference; if already posted, reviewed reversal |
| Payment allocated to wrong invoice | Reverse allocation accounting and create corrected allocation |
| Overpayment | Unapplied liability/credit then approved refund or credit |
| Refund succeeded but local record missing | Reconcile provider refund and post refund journal once |
| Settlement fee differs | Separate fee/adjustment entry; never alter gross payment |
| Offline payment entered twice | Reverse duplicate with reason and audit; retain original record |

Do not use destructive database edits or direct production SQL as an ordinary correction workflow.

## 16. Manual review and maker-checker

Create a review case when:
- Provider state remains unknown beyond the configured recovery window.
- Amount or currency differs.
- Multiple provider payments match one attempt.
- A payment succeeds after cancellation/expiry.
- Allocation cannot be made safely.
- Refund state is ambiguous.
- Settlement is short/missing.
- Ledger invariants fail.
- Reconciliation discovers an unexplained financial record.

Each case should include:
- Case ID and severity.
- Organization and relevant property/tenancy references.
- Payment/attempt/refund/provider references.
- Amount and currency.
- Timeline of events and attempts.
- Evidence links with access controls.
- Current financial state.
- Assigned team/operator.
- Resolution action and reason.
- Approval evidence.
- Immutable audit history.

High-impact actions (manual refund, write-off, forced allocation, ledger adjustment, replay of a financial event) require permission checks and maker-checker approval according to the approved threshold matrix. The initiator must not approve their own action where dual control is required.

Platform Super Admin access does not automatically grant unrestricted tenant financial data access. Case-scoped support and finance access must follow `ADMIN-GOVERNANCE.md` and `ROLE-PERMISSIONS-MATRIX.md`.

## 17. Operational runbooks

### Runbook A — Payment stuck in outcome unknown

1. Locate attempt by internal ID; verify caller and organization scope.
2. Inspect provider order/payment references and event inbox.
3. Check recent provider API errors and webhook delivery.
4. Query provider using supported lookup methods.
5. Compare amount, currency, order, payment and attempt references.
6. If authoritative success: execute idempotent finalization.
7. If definitive failure: apply allowed failure transition.
8. If unresolved: keep pending/review state, notify assigned finance operations, and communicate safely to tenant.
9. Record evidence, action, actor, and next review time.

### Runbook B — Webhook backlog

1. Check endpoint health, signature rejection rate, inbox insert errors, queue depth, and worker health.
2. Confirm events are durably stored.
3. Identify provider-specific delivery/retry status.
4. Restore database/queue/worker capacity.
5. Replay only verified inbox events using the existing event IDs.
6. Confirm idempotent processing and financial invariants.
7. Reconcile provider payments over the affected interval.
8. Close incident only after backlog and mismatch cases are resolved.

### Runbook C — Provider reports payment succeeded but Nestora has no payment

1. Verify provider account and payment identity.
2. Confirm amount, currency, order, timestamp and signature/source evidence.
3. Find matching Nestora attempt.
4. If unique and valid, attach evidence and run idempotent finalization.
5. If no matching attempt, create a controlled unmatched-payment case; do not invent an invoice allocation.
6. If multiple matches, stop automatic processing and escalate.
7. Reconcile ledger and tenant balance after resolution.

### Runbook D — Duplicate charge

1. Confirm two distinct provider payment IDs/captures exist.
2. Verify they are not duplicate webhook events for one capture.
3. Preserve both provider receipts.
4. Determine permitted invoice allocation and unapplied amount.
5. Notify finance operations and create case.
6. Follow approved refund/credit path with maker-checker.
7. Verify refund completion and ledger posting.
8. Communicate resolution to tenant.

### Runbook E — Refund stuck or outcome unknown

1. Locate refund intent and original payment.
2. Check provider refund ID and webhook inbox.
3. Query provider refund state.
4. Do not submit a second refund while the first outcome is unknown.
5. If confirmed, post idempotent refund accounting.
6. If definitively absent, retry only with the same safe logical intent.
7. Escalate unresolved outcomes and preserve all evidence.

### Runbook F — Settlement mismatch

1. Identify settlement batch/date/account.
2. Compare gross payment totals, refunds, fees, taxes and net settlement.
3. Check missing provider transactions and late adjustments.
4. Create a reconciliation exception for each unmatched item.
5. Post approved fee/adjustment entries only after evidence and approval.
6. Do not edit original payment records to force totals to match.
7. Close only when the settlement and ledger reconcile or an approved documented exception remains.

## 18. Observability, alerting, and incident severity

Emit structured, privacy-safe events with:
- Request/correlation ID.
- Payment attempt ID.
- Internal payment/refund ID.
- Provider account alias (never secret).
- Provider order/payment/refund/event reference.
- Organization ID where access-controlled.
- Event/job ID and attempt number.
- State before/after.
- Failure classification and sanitized provider code.

Do not log full raw payment payloads, secrets, signatures, card data, UPI PINs, or unnecessary personal data.

### 18.1 Operational metrics

- Count and age distribution of unknown payment attempts.
- Provider order creation timeout rate.
- Webhook signature failure rate.
- Webhook inbox processing lag and backlog.
- Worker retry/dead-letter counts.
- Confirmed payments missing allocation or ledger posting.
- Duplicate provider payment references.
- Unapplied funds amount and age.
- Refund unknown/pending age.
- Settlement mismatch count and value.
- Reconciliation completion and exception rate.

### 18.2 Severity model

| Severity | Example | Response |
|---|---|---|
| SEV-1 | Confirmed financial corruption, widespread duplicate charges, unauthorized money movement | Stop affected financial operation, incident commander, immediate investigation |
| SEV-2 | Provider success not reflected, refund ambiguity at material scale, webhook backlog threatens correctness | Prioritized finance/engineering response and customer communication |
| SEV-3 | Isolated stuck attempt, single settlement mismatch, recoverable notification issue | Assigned queue with defined resolution SLA |
| SEV-4 | Non-financial telemetry or minor delayed notification | Normal operational backlog |

Set response times and alert thresholds from actual support capacity, provider service levels, and financial risk. These are operational configuration decisions, not invented universal constants.

## 19. Circuit breakers and provider degradation

A circuit breaker may temporarily stop new order/refund requests when provider errors exceed a configured threshold. It must not:
- Mark existing payments failed.
- Suppress webhook intake.
- Stop reconciliation lookups that remain safe.
- Hide unknown outcomes.
- Convert retryable failures into financial state transitions.

During provider degradation:
- Disable or warn on new checkout initiation as appropriate.
- Preserve existing attempts.
- Continue accepting and verifying signed webhooks.
- Queue safe status lookups.
- Communicate service interruption without claiming payment failed.
- Restore traffic gradually after provider health recovers.

## 20. Backup, restore, and disaster recovery

Payment recovery depends on durable database records and evidence.

- Back up PostgreSQL according to the approved RPO/RTO.
- Include payment attempts, webhook inbox, idempotency records, outbox, refunds, settlement records, reconciliation cases, and ledger history in backup/restore validation.
- Keep provider references needed to reconstruct external state.
- Use point-in-time recovery procedures tested in a non-production environment.
- After restoring a database snapshot, pause financial mutation workers until integrity and external reconciliation checks complete.
- Reconcile provider transactions over the restore gap before reopening payment operations.
- Avoid replaying events against a restored database until checking whether corresponding financial effects already exist.
- Store backups encrypted and restrict restore access.
- Document retention and access in `DATA-LIFECYCLE.md` and `DEPLOYMENT.md`.

A database restore does not restore the provider's state. External gateway records must be reconciled separately.

## 21. Security controls during recovery

- Restrict manual replay, refund, adjustment, and reconciliation tools to explicit permissions.
- Require step-up authentication for high-risk operations.
- Require reason codes and case references.
- Apply maker-checker approval to actions defined by the governance matrix.
- Record before/after state, actor, approver, timestamp, request ID, and evidence reference.
- Prevent support impersonation from initiating or approving financial mutations.
- Keep provider secrets out of logs and review exports.
- Audit access to sensitive payment evidence.
- Protect reconciliation endpoints and worker credentials as internal services.
- Review any emergency bypass after incident closure and revoke temporary access.

## 22. Failure-injection and acceptance test matrix

| Test | Fault injected | Expected invariant |
|---|---|---|
| F-01 | Provider order accepted, HTTP response dropped | One logical attempt; no blind duplicate order |
| F-02 | Checkout succeeds, browser closes | Attempt remains unknown until authoritative evidence |
| F-03 | Webhook delivered twice | One payment and one ledger posting |
| F-04 | Failure webhook arrives after success | State does not regress |
| F-05 | Success webhook arrives after local expiry | Payment evidence retained; review/recovery path |
| F-06 | DB unavailable during webhook intake | Provider receives retryable response; event not acknowledged and lost |
| F-07 | Worker crashes before commit | Event safely retries |
| F-08 | Worker crashes after commit before ack | Redelivery causes no duplicate effect |
| F-09 | DB commit acknowledgement lost | Read-before-retry resolves whether transaction committed |
| F-10 | Two attempts race for invoice balance | No over-allocation |
| F-11 | Invoice settled offline during checkout | Online success becomes unapplied/review, not invalid allocation |
| F-12 | Provider confirms payment but ledger posting fails | Durable event/lookup permits same idempotent finalization |
| F-13 | Refund accepted, response dropped | No second refund until original resolved |
| F-14 | Refund webhook duplicated | One refund posting |
| F-15 | Provider settlement short by fee | Separate fee/reconciliation entry; gross payment unchanged |
| F-16 | Queue unavailable after DB commit | Outbox later publishes event |
| F-17 | Worker lease expires while original worker is slow | Duplicate worker cannot double-post |
| F-18 | Invalid webhook signature | No financial state mutation |
| F-19 | Provider lookup returns amount mismatch | Quarantine and alert |
| F-20 | Database restored from prior backup | Workers paused; restore-gap reconciliation before payments resume |

Every test must assert database state, ledger balance, allocation totals, idempotency records, outbox/inbox status, audit trail, and user-visible state as applicable. Run concurrency tests against PostgreSQL, not only mocked repositories.

## 23. Production readiness checklist

- [ ] Payment and refund state machines include explicit unknown/review states.
- [ ] Stable idempotency identities and database uniqueness constraints exist.
- [ ] Provider order and payment lookups are tested for ambiguous outcomes.
- [ ] Webhook inbox is durable and signature-verified over raw bytes.
- [ ] Outbox dispatcher and idempotent workers are operational.
- [ ] Worker leases and dead-letter/review workflows are implemented.
- [ ] Concurrent invoice allocations and refunds are safe under PostgreSQL.
- [ ] Confirmed but unallocatable payments have an unapplied-funds model.
- [ ] Payment and refund finalization can be retried after DB failure.
- [ ] Reconciliation covers payments, refunds, ledger, and settlements.
- [ ] Manual financial actions have maker-checker, reasons, and audit.
- [ ] Circuit breaker does not disable webhook intake/reconciliation.
- [ ] Backup restore includes inbox/outbox/idempotency/ledger evidence.
- [ ] Restore-gap reconciliation has been rehearsed.
- [ ] Failure-injection suite passes in staging.
- [ ] Support and finance operations have approved runbooks and escalation ownership.

## 24. Decisions and configuration requiring approval

1. Exact payment attempt expiry and reservation release policy.
2. Provider lookup capabilities and consistency window for ambiguous order creation.
3. Retry limits/backoff by provider operation and webhook/job type.
4. Recovery deadlines and escalation SLAs.
5. Unapplied funds treatment: tenant credit, refund liability, or suspense pending decision.
6. Allocation priority when multiple invoices are payable.
7. Partial payment and multi-invoice allocation policy.
8. Refund approval thresholds and maker-checker matrix.
9. Settlement reconciliation frequency and finance close process.
10. Provider report retention and historical lookback window.
11. Database RPO/RTO and post-restore payment pause procedure.
12. Circuit-breaker thresholds and degraded checkout UX.
13. Dispute/chargeback evidence and case lifecycle.
14. Whether finance operations can manually associate unmatched provider payments and under what approval.

Do not silently choose these values in code. Record approved decisions in the ADR/product decision log and update this document, schema, state machines, API contracts, and tests.

---

## AI and developer implementation instructions

- Inspect the existing implementation and current schema before changing files.
- Treat `PAYMENT-INTEGRATION.md` as the provider integration contract and this document as the failure/recovery contract.
- Use TypeScript strict mode and the existing modular monolith boundaries.
- Never equate timeout with failure.
- Never create a new charge or refund while the previous provider outcome is unknown.
- Use durable inbox/outbox records, database uniqueness, and transactional finalization.
- Keep provider network calls outside database transactions.
- Make every worker consumer idempotent and safe under duplicate delivery.
- Preserve confirmed provider evidence even when local accounting fails.
- Never mutate or delete posted ledger history to make reconciliation appear successful.
- Quarantine mismatched/ambiguous financial evidence instead of guessing.
- Add PostgreSQL concurrency tests and fault-injection tests for each failure window.
- Update related state machines, schema, constraints, API contracts, payment flows, and runbooks together.
- Stop and propose an ADR/policy decision when required product or finance behavior is unresolved.
