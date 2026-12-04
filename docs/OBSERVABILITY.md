# Nestora — Observability, Monitoring and SLO Architecture

**Status:** Target telemetry and operational monitoring specification; alert thresholds and SLO commitments require approval  
**Product:** Nestora — India-first rental property management SaaS with integrated rental marketplace  
**Web:** Next.js App Router · React · TypeScript strict mode · Vercel target  
**Backend:** Modular monolith · Route Handlers · PostgreSQL / Prisma  
**Async:** PostgreSQL inbox/outbox · Redis-backed queue · separate TypeScript worker  
**Integrations:** Razorpay, SMS/OTP, transactional email, private S3-compatible storage  
**Initial market:** India · INR · Asia/Kolkata  
**Related specifications:** PRD, ARCHITECTURE, DEPLOYMENT, PERFORMANCE-AND-SCALING, TESTING, INCIDENT-RUNBOOKS, BACKUP-AND-DISASTER-RECOVERY, SECURITY, AUTHENTICATION, AUTHORIZATION, ADMIN-GOVERNANCE, AUDIT-LOGGING, DATA-LIFECYCLE, DATABASE-SCHEMA, DATABASE-CONSTRAINTS, DATABASE-MIGRATIONS, API-ROUTES, API-BUSINESS-LOGIC, PAYMENT-INTEGRATION, PAYMENT-RESILIENCE-AND-RECOVERY, WEBHOOKS-AND-IDEMPOTENCY, BACKGROUND-JOBS, FILE-STORAGE, NOTIFICATIONS

> This document defines the observability architecture to implement. It does not claim that OpenTelemetry, Sentry, log aggregation, metrics, dashboards, alerts, or an on-call service have already been configured. Provider selection, data region, retention, numerical thresholds and response ownership require explicit approval and testing.

---

## 1. Purpose

Nestora needs enough trustworthy operational evidence to understand the health and behavior of its web application, database, workers, integrations and customer workflows.

Observability must help the team answer:
- Is the service available and usable?
- Which customer capability is failing or slowing down?
- Where is latency spent: browser, server, database, queue, storage or provider?
- Are payments, refunds, invoice generation and ledger postings correct and progressing?
- Are webhook inboxes and background queues delayed or stuck?
- Are authentication, OTP and notification failures increasing?
- Is one organization or workload creating a noisy-neighbor problem?
- Did an authorization, data-isolation or privileged-access anomaly occur?
- Can an incident be traced across an API request, database transaction, outbox event, worker and provider callback?
- Does the team have enough evidence to recover safely without exposing unnecessary personal data?

Observability is a cross-cutting engineering capability. It is not a substitute for authorization, audit logging, financial reconciliation, privacy controls or incident response.

## 2. Three pillars and separate records

Nestora must deliberately separate logs, metrics, traces, audit events, analytics and business records.

| Record type | What it answers | Examples | Source of truth |
|---|---|---|---|
| Structured application log | What did this component report? | API error, worker failure, provider timeout | Log platform for operational diagnosis |
| Metric | How often/how much/how long? | Request rate, p95 latency, queue age | Metrics backend |
| Distributed trace | Where was time spent across a request/workflow? | API → Prisma → outbox → worker → provider | Trace backend |
| Audit event | Who performed a consequential action and under which authority? | Role changed, payment confirmed, document viewed | Append-only audit journal |
| Security event | Was suspicious or policy-relevant behavior observed? | OTP abuse, denied privileged access, signature failure | Security pipeline; selected events also audited |
| Product analytics event | How is the product used? | Search interaction, onboarding completion | Consent/purpose-governed analytics system |

PRODUCT-ANALYTICS-EVENTS.md owns product event names, schemas, collection consent/purpose, identity handling, deduplication and analytics retention. Do not reuse audit/security events or business-domain events as product analytics by default.
| Domain/financial record | What is the actual business state? | Payment, invoice, tenancy, ledger entry | PostgreSQL/domain system |
| Provider record | What external action did a provider perform? | Captured payment, refund, message acceptance | Provider's authoritative system for its effect |

Rules:
- Logs are not audit evidence.
- Metrics are not transaction records.
- Traces are not proof that a payment succeeded.
- Sentry events are not an audit journal.
- Product analytics must not be used for operational payment reconciliation.
- A notification delivery status does not establish that a user received, read or acted on a message.
- Financial truth remains in the payment, allocation, refund and ledger domain, reconciled with provider evidence.

## 3. Non-negotiable observability principles

1. **Instrument important user and system workflows.** Every critical API/use case/job/provider call has observable start, outcome and duration.
2. **Correlate across boundaries.** Preserve request, trace, correlation, causation, job, event and provider reference identifiers where appropriate.
3. **Keep dimensions bounded.** Metric labels must not include user IDs, phone numbers, emails, property IDs, free text or other unbounded identifiers.
4. **Minimize personal data.** Never emit secrets, OTPs, payment credentials, identity document contents or unnecessary tenant data.
5. **Redact before export.** Redaction must happen before data leaves the process, not only in a dashboard.
6. **Preserve failure semantics.** Distinguish failed, rejected, pending, unknown, timed out, suppressed and retrying outcomes.
7. **Measure tail latency and backlog age.** Averages hide incidents.
8. **Alert on user impact and correctness risk.** Do not page only because a CPU graph is high.
9. **Link alerts to runbooks.** Every actionable alert has an owner, dashboard and explicit safe response.
10. **Do not page on every transient error.** Use aggregation, thresholds, burn rates and alert grouping.
11. **Protect observability itself.** Restrict query/export access, retention, vendor integrations and incident evidence.
12. **Instrument once at clear ownership boundaries.** Avoid duplicate counters/spans with inconsistent names.
13. **Fail safely when telemetry is unavailable.** Critical domain transactions should not depend on a third-party metrics backend being up; mandatory audit writes remain a separate rule.
14. **Never hide an unknown state.** Especially for payment/refund/provider actions.
15. **Review telemetry schemas like APIs.** Version and test event/attribute contracts.

## 4. Target architecture

### 4.1 Logical topology

```text
Browser / Mobile Web
  |  Web Vitals, browser errors, route timing (privacy-reviewed)
  v
Next.js Web Runtime ----------------------+
  | structured logs                      |
  | traces (HTTP, use case, Prisma)        |
  | metrics (API/runtime)                  |
  +----------------------------------------+
                                           |
Worker Runtime ----------------------------+--> OpenTelemetry collector / SDK export
  | structured logs                       |      |--> Logs backend
  | traces (job, DB, provider)             |      |--> Metrics backend
  | metrics (queue/job/provider)            |      +--> Trace backend
                                           |
PostgreSQL / Redis / Object Storage -------+--> Provider/native telemetry
Payment, SMS, Email, Vercel ---------------+--> External provider health signals

Audit events -------------------------------> Restricted audit journal/archive
Security signals --------------------------> Security alerting / incident workflow
Domain records ----------------------------> PostgreSQL (business source of truth)
```

The collector/export pipeline can be managed or self-hosted according to deployment decisions. Application modules should depend on a small internal observability facade/standard interfaces, not directly on multiple vendor SDKs in every module.

### 4.2 Recommended standards and providers

- **OpenTelemetry** for vendor-neutral traces, metrics and context propagation.
- **Sentry** as an error/performance monitoring option for web and worker exception visibility.
- Structured JSON logs into a managed log platform.
- Managed metrics/time-series dashboards and alerting, or a compatible platform selected during infrastructure setup.
- Provider-native metrics for PostgreSQL, Redis, object storage, Vercel and payment/email/SMS vendors.

This is a target stack, not an assertion that these services are configured. Avoid installing multiple overlapping agents that double-count requests or export sensitive payloads.

### 4.3 Vendor abstraction

- Application/domain code emits typed, vendor-neutral telemetry through a shared adapter.
- The adapter maps to OpenTelemetry/Sentry/log provider APIs.
- Business logic must not import Sentry or a dashboard vendor.
- Critical security and financial audit events use dedicated durable writers, not best-effort telemetry adapters.
- Provider replacement should not require rewriting domain use cases.

## 5. Observability ownership and boundaries

| Layer | Owns | Must not own |
|---|---|---|
| Next.js route/transport | HTTP request/response spans, route metrics, safe error mapping | Domain financial outcome or audit authorization |
| Application use case | Workflow spans, outcome classification, correlation context | Vendor-specific SDK behavior |
| Domain | Stable semantic event/outcome names where useful | Direct network export or personal-data logging |
| Prisma/repository adapter | DB span, query duration/result class, pool/transaction signals | Raw SQL parameter values in telemetry |
| Provider adapter | Provider latency/status/error class and provider reference | Provider secrets or raw customer payload |
| Worker runtime | Job attempt, age, lease, duration, retry, completion | Duplicate business rules or queue-only truth |
| Infrastructure | CPU, memory, connections, storage, network, provider health | Application-specific interpretation of domain state |
| Audit writer | Durable consequential action history | Debug logs and high-volume metrics |
| Security pipeline | Threat and abuse signals | Unbounded raw payload retention |

Every module must define a telemetry owner and the critical operations it instruments. Avoid generic middleware that records only HTTP status but misses a worker/payment failure occurring after the request returned.

## 6. Naming, schema and resource conventions

### 6.1 Naming

Use stable, lower-case dotted or underscore names. Choose one convention per signal type and keep it consistent.

Examples:
- Logs: `payment.finalization.failed`, `worker.job.retry_scheduled`, `auth.otp.delivery_unknown`.
- Metrics: `http.server.request.duration`, `db.client.query.duration`, `worker.job.queue_age`.
- Trace span: `payment.finalize`, `invoice.generate`, `storage.sign_download`.

Do not include IDs, user-provided labels or dynamic values in metric names.

### 6.2 Common resource attributes

Where supported and useful:
- `service.name`: `nestora-web`, `nestora-worker`, `nestora-migration`;
- `service.version`: deployed commit/release identifier;
- `deployment.environment`: local, CI, staging, production;
- `service.namespace`: Nestora;
- `cloud.region` or provider region where safe;
- `host/process/container` identifiers according to provider standards.

Never set production and staging telemetry to the same indistinguishable service/environment labels.

### 6.3 Common context fields

- `request_id`: one inbound HTTP request identifier.
- `trace_id` / `span_id`: distributed tracing identity.
- `correlation_id`: workflow-level identifier across services/jobs.
- `causation_id`: event/command that caused current work.
- `job_id`: stable durable job identity.
- `outbox_event_id` / `inbox_event_id`: durable event identity.
- `idempotency_reference`: safe opaque or hashed reference, never the raw secret key.
- `provider` and safe provider account alias.
- `provider_reference`: protected opaque external reference, only where access/retention policy permits.

An identifier is not automatically safe just because it is UUID-shaped. Restrict access and retention for correlation fields that can be linked to a person or organization.

## 7. Structured logging

### 7.1 Format

Use structured JSON logs, not free-form concatenated messages.

Example safe log:

```json
{
  "timestamp": "2026-11-29T12:00:00.000Z",
  "severity": "ERROR",
  "event": "payment.finalization.failed",
  "service": "nestora-worker",
  "environment": "production",
  "version": "release-commit",
  "request_id": "req_opaque",
  "trace_id": "trace_opaque",
  "correlation_id": "corr_opaque",
  "job_id": "job_opaque",
  "organization_ref": "org_opaque",
  "operation": "payment.finalize",
  "outcome": "retryable_failure",
  "error_code": "DATABASE_TEMPORARY_UNAVAILABLE",
  "duration_ms": 183,
  "retry_attempt": 2
}
```

This is a schema illustration with synthetic identifiers, not a real production record.

### 7.2 Required fields

At minimum:
- timestamp in UTC;
- severity;
- stable event name;
- service/environment/version;
- request or job/correlation identity where available;
- operation name;
- outcome/error class;
- duration for timed operations;
- safe error code;
- optional scoped resource reference where necessary.

### 7.3 Severity use

| Severity | Use |
|---|---|
| DEBUG | Local diagnosis only; disabled or heavily restricted in production |
| INFO | Expected lifecycle milestones and successful high-value operations |
| WARN | Recoverable abnormal state, retry scheduled, threshold approaching |
| ERROR | Operation failed and requires retry, investigation or degraded behavior |
| FATAL/CRITICAL | Service cannot safely continue or high-risk invariant/security failure |

Do not log every successful request at INFO if volume makes critical events difficult to find. Use request metrics and selective sampling; log high-value business/operational milestones separately.

### 7.4 Error logging

- Log stable internal error codes, not raw stack traces in user-visible responses.
- Include stack trace only in restricted error telemetry when useful and redacted.
- Do not swallow exceptions after logging; return/propagate the appropriate failure to the caller/worker.
- Avoid logging the same exception at every layer. Log at the boundary that owns handling/retry/incident classification, and attach trace context elsewhere.
- Classify expected validation/authorization failures separately from unexpected server errors.
- Do not treat an expected 404/409/429 as an unhandled exception in error monitoring unless a suspicious pattern is being detected.

## 8. Sensitive-data redaction and privacy

Observability systems often aggregate data across organizations. They must be treated as sensitive processors, not harmless developer tools.

### 8.1 Never log

- passwords or password hashes;
- OTP codes, reset tokens, verification tokens or recovery codes;
- raw session cookies, bearer tokens, authorization headers or API keys;
- Razorpay key secrets, webhook secrets or raw signatures;
- card number, CVV, bank credentials or full payment instrument details;
- full identity document bytes, OCR content or document images;
- full rental agreement contents;
- private tenant notes or message bodies;
- signed upload/download URLs or presigned query strings;
- raw file content or arbitrary user-uploaded payload;
- full provider request/response body without a reviewed, field-level redaction schema.

### 8.2 Minimize or mask

- phone/email: omit by default; if necessary, mask locally before export;
- person names and free-text values: avoid entirely in metrics/logs;
- IP addresses and user-agent: collect only where security purpose requires, restrict access and retention;
- organization/user/resource identifiers: prefer opaque references and keep out of metric labels;
- payment/provider IDs: store only if needed for reconciliation/support, with restricted access and retention;
- URLs: strip query parameters/fragments that may contain tokens or personal data;
- request bodies: do not capture by default;
- database parameters: do not export raw bind values by default.

Masking example:
- phone: `+91******1234`;
- email: `v***@example.invalid`.

Do not consider a masked value anonymous automatically. If it can still identify a person in context, treat it as personal data.

### 8.3 Redaction enforcement

Redaction must be layered:
1. do not pass sensitive values to telemetry APIs;
2. use typed allowlists at the logging facade;
3. strip sensitive HTTP headers, query parameters and bodies in instrumentation;
4. scrub exception context and provider error metadata;
5. configure backend-side scrubbing as a backup layer;
6. test all redaction paths automatically.

Backend scrubbing alone is insufficient because data may already have left the application or entered a third-party buffer.

### 8.4 Privacy and retention governance

- Document each telemetry purpose, vendor, region, data category and retention period in the data inventory.
- Ensure vendor DPAs/subprocessor and transfer review where required.
- Restrict production event search to approved engineering/security/support roles.
- Define export/incident evidence retention separately from routine telemetry.
- Do not copy production personal data into staging dashboards or debug sessions.
- Make access to observability exports auditable.
- Apply legal holds only to scoped incident evidence, not all telemetry indefinitely.

DATA-LIFECYCLE.md and SECURITY.md own the approved privacy and retention policy; this document does not set statutory durations.

## 9. Request correlation and distributed context

### 9.1 Inbound request

At the web/API edge:
- accept a valid W3C trace context according to the chosen propagation policy;
- generate a new request ID when absent/invalid;
- validate identifier length/format;
- do not trust a client-supplied correlation ID for authorization or tenant scope;
- attach the server-resolved user/organization context only where needed and safe;
- propagate context into application use cases and downstream adapters.

Client-supplied identifiers are observability metadata, not authentication proof.

### 9.2 Trace propagation

Use standard W3C Trace Context (`traceparent` and `tracestate`) through trusted services where supported.

For asynchronous jobs:
- include trace/correlation/causation IDs in durable event metadata;
- create a new worker span linked to the originating trace/event;
- avoid keeping an HTTP request span artificially open until a long job completes;
- record job identity and original event identity;
- use trace links for batch jobs with multiple source events rather than one misleading parent span.

### 9.3 External provider calls

Create spans for:
- payment order/status/refund call;
- SMS/email send;
- storage upload/sign/download/delete;
- provider reconciliation/report fetch.

Record:
- provider name and operation;
- duration;
- outcome classification;
- HTTP status/error class where available;
- retry attempt;
- safe provider reference only if approved.

Do not record API secrets, webhook signature, full request body, destination phone/email, card details or signed URL.

### 9.4 Database trace context

Instrument query spans with:
- database system/name alias;
- operation type;
- normalized/obfuscated statement name;
- duration and outcome;
- rows returned/affected where safe;
- transaction outcome.

Do not attach raw SQL parameters or SQL strings containing customer values. Enable sampling/slow-query diagnostics with provider controls and restricted access.

## 10. Metrics architecture and cardinality

Metrics enable alerts and trends. They must have bounded labels.

### 10.1 Metric rules

- use counters for monotonically increasing event totals;
- gauges for current values (queue depth, active workers, pool utilization);
- histograms for durations/size distributions;
- choose units explicitly (seconds, bytes, count);
- define whether metric is per process, service or provider;
- avoid unbounded label values;
- define reset and aggregation behavior;
- use histogram buckets appropriate to expected latency ranges;
- don't create one metric series per customer/resource/request.

### 10.2 Safe labels

Generally safe bounded labels:
- environment;
- service;
- route template (e.g. `/api/v1/invoices/[invoiceId]`, not concrete path);
- HTTP method;
- status class;
- operation;
- provider name;
- job type;
- channel;
- outcome/error category;
- priority queue;
- region where limited.

Avoid:
- user ID;
- tenant ID;
- organization ID;
- invoice/payment ID;
- phone/email;
- raw path or query string;
- property/listing slug;
- arbitrary exception text;
- provider error messages;
- idempotency key;
- resource name.

If per-organization diagnosis is required, use restricted logs/traces with controlled retention, not high-cardinality metrics.

### 10.3 Histogram practices

Record latency in seconds at instrumentation boundary. Define bucket distributions for:
- normal API reads;
- mutations;
- provider operations;
- queue wait;
- job execution;
- database queries.

Do not average p95 values from separate services. Aggregate histograms appropriately or calculate percentiles at the correct scope.

## 11. HTTP and Next.js application metrics

Track by route template, method, service and bounded outcome class:
- request count/rate;
- duration histogram and p50/p95/p99;
- HTTP status class;
- timeout and aborted requests;
- request body/response size where safe;
- server error count;
- rate-limited request count;
- uncaught exception count;
- cold-start/initialization time where applicable;
- runtime memory/CPU where available;
- web vitals by route/device class using privacy-safe aggregation.

Separate:
- public marketplace routes;
- authenticated organization workspace;
- tenant portal;
- platform admin routes;
- API routes;
- static assets and health endpoints.

Never use concrete route IDs as labels. Use route templates. Keep health-check traffic separate from user traffic.

## 12. Database and Prisma observability

Monitor:
- database availability and connection health;
- active/idle connections and pool utilization;
- pool acquisition wait and timeouts;
- query duration distributions;
- slow query count and normalized statement name;
- transaction duration and rollback rate;
- deadlocks and serialization failures;
- lock wait time and long-running transactions;
- CPU, memory, IO, storage growth and replica lag;
- vacuum/analyze health and bloat indicators where provider exposes them;
- migration duration/failure and schema version.

### 12.1 Application instrumentation

- instrument Prisma query/transaction boundaries in one approved adapter layer;
- record bounded operation names rather than raw SQL;
- attach trace context to the operation;
- do not log parameterized data;
- sample successful high-volume queries while retaining error/slow-query events according to policy;
- distinguish pool wait from query execution time.

### 12.2 Alert signals

- connection pool utilization sustained near configured cap;
- increasing acquisition timeout;
- query p95/p99 above approved service budget;
- long-running transaction beyond operational threshold;
- deadlock/serialization retry burst;
- database storage approaching provider quota;
- replica lag outside consistency tolerance;
- backup/WAL freshness outside approved RPO.

Thresholds must reflect provider capacity and measured baseline; do not copy generic thresholds into production blindly.

## 13. Redis, queue and worker observability

Redis is the queue transport/cache; PostgreSQL inbox/outbox and job-operation tables remain the durable intent.

Monitor Redis:
- availability and command latency;
- memory and configured eviction behavior;
- connection count and rejected connections;
- replication/persistence health where used;
- queue length by priority/job category;
- enqueue/claim/ack failures.

Monitor workers:
- active worker count;
- job throughput;
- queue age (oldest eligible job);
- queue wait and execution duration;
- success/failure/unknown outcome count;
- retry attempts and retry delay;
- lease expiry/reclaim count;
- dead-letter count;
- job payload schema/version failures;
- graceful shutdown/in-flight completion;
- per-job resource usage and concurrency.

Critical distinction:
- queue depth tells how many items are waiting;
- oldest eligible queue age tells how long work is delayed;
- completed throughput tells whether the system is catching up;
- durable outbox backlog tells whether work is waiting even if Redis is empty.

### 13.1 Realtime notification stream observability

Track SSE and Pub/Sub separately from external email/SMS delivery:
- active SSE connections and connection admission rejections, by deployment/runtime only;
- stream lifetime, disconnect and reconnect rates;
- heartbeat write failures and aborted-stream cleanup failures;
- Redis Pub/Sub publish failures, subscriber reconnects and subscription counts;
- client resynchronization requests, failed notification list/unread refreshes and fallback polling volume;
- event-to-client-refresh latency as an approximate signal, not a guaranteed delivery SLA.

Do not use user IDs, organization IDs, channel names, notification IDs, email addresses or phone numbers as metric labels. Keep per-request correlation in access-controlled structured logs with redaction. A low Pub/Sub event count is not proof that no notifications were created; compare it with committed notification/outbox counts in PostgreSQL.

Alert on sustained Pub/Sub publisher failure, subscriber disconnect loops, anomalous SSE connection growth, repeated resync failures, or fallback polling that risks overloading the API/database. If the stream is degraded, the API remains the correctness path and a notification centre must continue to load and mark notifications read.

### 13.1 Alert priority

Create separate queue lanes/alerts for:
- payment/webhook and financial reconciliation;
- authentication/security/OTP;
- recurring invoice schedules;
- document scanning and lifecycle deletion;
- notifications;
- exports, analytics and low-priority work.

A PDF export backlog should not page the same responders as a payment finalization backlog unless shared resource saturation threatens critical work.

## 14. Payment and financial observability

Financial correctness requires domain metrics and reconciliation evidence, not just generic API uptime.

Track by provider/operation/currency/environment (bounded):
- payment attempts created;
- provider order creation success/failure/unknown;
- provider payment confirmations;
- webhook durable receipt and processing lag;
- payment finalization success/failure;
- unknown payment outcomes and age;
- duplicate webhook/event deduplication count;
- allocation failures and allocation-cap conflicts;
- refund request/success/failure/unknown;
- settlement reconciliation mismatch count/value in aggregate;
- invoice generation expected vs actual occurrence count;
- ledger journal balance validation failures;
- unresolved financial exception count/age.

Do not put customer/account/payment IDs, phone/email, amount values or arbitrary provider messages in metric labels. Aggregate monetary exposure by bounded currency/time/status dimensions or use a restricted report.

### 14.1 Important financial signals

Alert or open a finance-owned investigation when:
- provider confirms capture but local finalization remains pending/unknown beyond approved limit;
- repeated payment attempts occur for the same invoice/intent;
- webhook inbox age or processing lag exceeds policy;
- refund outcome remains unknown beyond policy;
- provider settlement and local capture/fee/net totals diverge;
- recurring invoice run misses an expected period;
- ledger posting invariant fails;
- payment allocation or refund cap constraint rejects unexpectedly.

Do not automatically “fix” a financial metric by editing invoice balance. Use payment/resilience runbooks and authoritative provider evidence.

### 14.2 Payment privacy

- use opaque internal references in restricted traces/logs only where support/reconciliation needs them;
- never log checkout signature, secret key, webhook secret, card details, bank credentials or complete provider payload;
- restrict raw provider reports to finance/security personnel;
- ensure test/sandbox traffic is separated from production metrics.

## 15. Authentication, OTP and security telemetry

Track:
- login success/failure count by bounded reason class;
- session creation/revocation and suspicious reuse signals;
- OTP requested/sent/accepted/unknown/failed counts;
- resend and attempt-limit events;
- rate-limit/abuse blocks;
- password reset and contact-change outcomes;
- privileged MFA/step-up failures;
- denied authorization for high-risk operations;
- invalid webhook signature count;
- cross-organization access-denial patterns;
- support grant creation/expiry/revocation and anomalous use.

Security event payloads must be privacy-safe and access restricted. Do not put OTP values, reset tokens, raw session identifiers, full IP histories or identity-document content in dashboards.

High-volume public abuse signals may need aggregation/sampling. Keep evidence for meaningful incidents in the approved security/audit system.

### 15.1 Security alerts

Page/escalate for:
- suspected credential or platform-admin compromise;
- unexpected Super Admin/grant elevation;
- cross-organization access success or high-confidence authorization bypass;
- private object disclosure;
- sudden unusual bulk export/download activity;
- repeated invalid webhook signatures indicating attack or serious configuration issue;
- secrets found in telemetry/source/CI logs.

Treat routine user password typos differently from high-confidence compromise signals.

## 16. File storage, notifications and marketplace telemetry

### 16.1 Storage

Track:
- upload intent creation/completion/rejection;
- upload bytes and transfer duration;
- checksum/metadata mismatch;
- scan queue age and scan result class;
- processing/derivative generation duration;
- signed URL issuance count by category (bounded);
- storage GET/PUT/DELETE failure class;
- orphaned object count and purge backlog;
- object replication/inventory/checksum validation.

Never log signed URL query strings, document filenames containing personal data, object contents or OCR text.

### 16.2 Notifications

Track:
- logical notification intents;
- deliveries by channel/category/outcome;
- provider acceptance vs delivery callback;
- unknown delivery outcomes;
- retry and dead-letter count;
- queue age by priority;
- bounce/complaint rate where provider supports it;
- stale reminders suppressed due to changed invoice state.

Do not record message body, OTP or raw destination in metric labels/logs.

### 16.3 Marketplace

Track:
- search request rate and duration;
- result count bands;
- no-result rate;
- filter/sort usage in approved product analytics;
- listing index freshness/lag;
- publish/unpublish processing time;
- search provider error and timeout rate;
- moderation response duration.

Operational metrics must not expose applicant/tenant identities. Product analytics is separately governed and must follow consent/purpose policy.

## 17. SLOs, SLIs and error budgets

### 17.1 Define SLIs by user capability

| Capability | Candidate SLI |
|---|---|
| Public marketplace availability | Successful valid public search/detail requests ÷ eligible requests |
| Authenticated workspace | Successful authorized read requests ÷ eligible authorized requests |
| Core mutation | Committed valid domain commands ÷ eligible valid commands |
| Payment initiation | Safe initiation response latency/error classification; provider acceptance measured separately |
| Payment finalization | Verified provider successes finalized or surfaced as owned unknown/reconciliation cases within policy window |
| Webhook ingestion | Verified callback durably persisted ÷ valid callbacks received |
| Webhook processing | Eligible inbox events processed within category-specific target |
| Rent invoice scheduling | Due deterministic occurrences generated exactly once within agreed schedule window |
| Worker service | Eligible jobs completed within target age by priority class |
| File upload | Acknowledged uploads validated and metadata committed |
| Data lifecycle | Approved deletion/hold tasks completed or exceptioned within policy window |

Do not define payment SLO as “checkout returned success.” Do not count an invalid client request as a server outage, and do not hide server errors as generic 4xx to improve availability metrics.

### 17.2 Initial SLO planning worksheet

No numerical production SLO is approved by this document. Before launch, fill in:
- service/capability owner;
- eligible event definition;
- numerator/denominator;
- target and evaluation window;
- maintenance/provider dependency treatment;
- error-budget policy;
- alert routing;
- customer-impact policy;
- evidence source;
- validation and review date.

### 17.3 Error budgets

An error budget expresses allowed unreliability relative to an approved SLO. It is not a budget for financial errors, privacy violations or data corruption.

For critical invariants:
- ledger imbalance tolerance is zero;
- duplicate charge/duplicate financial posting tolerance is zero as a correctness target;
- cross-organization data disclosure tolerance is zero;
- missing mandatory audit for a critical mutation is zero.

These correctness invariants require immediate incident handling and are not softened by an availability error budget.

## 18. Alert design and routing

### 18.1 Alert quality rules

Every alert must include:
- stable name and short description;
- severity and owning team;
- metric/query and threshold/window;
- environment and service;
- current value and baseline where useful;
- user/business impact question;
- runbook link;
- dashboard link;
- safe immediate action;
- escalation criteria;
- clear recovery condition.

Avoid alerts that only say “CPU is high” without asking whether user-facing latency, database pool or queue health is impacted.

### 18.2 Alert types

- **Page:** urgent human action needed to stop ongoing material harm or restore a critical workflow.
- **Ticket:** action required during normal engineering/support hours.
- **Dashboard-only:** diagnostic trend or capacity planning.
- **Security escalation:** restricted response path for suspected compromise/data exposure.

### 18.3 Alert grouping and noise reduction

- group related symptoms under one incident;
- suppress duplicate notifications from the same root cause;
- use time windows/persistence for transient spikes;
- do not suppress a critical financial/security invariant because a broader outage is already active;
- use multi-window burn-rate alerts for SLO violations where available;
- distinguish symptom and root-cause alerts;
- review false positives and missed incidents after each material outage.

### 18.4 Suggested routing

| Signal | Primary owner | Escalation/runbook |
|---|---|---|
| API availability/latency | Engineering/on-call | Incident Commander; deployment/database runbooks |
| PostgreSQL/pool/lock/backup | Database/Infrastructure | DR lead; DB and backup runbooks |
| Payment unknown/finalization/settlement drift | Finance + payments engineer | Finance lead; payment and ledger runbooks |
| Webhook signature/inbox lag | Payments/Integration | Security if signature anomaly; webhook runbook |
| Queue age/worker failure | Worker/Infrastructure | Worker lead; queue runbook |
| OTP abuse/provider outage | Security + Auth owner | Security/privacy; OTP runbook |
| Cross-organization access | Security | SEV-1 workflow; data exposure runbook |
| Object storage/private document anomaly | Storage + Security | Privacy lead; storage exposure runbook |
| Audit integrity/archive failure | Security | Evidence preservation; audit/DR runbook |
| Notification wrong-recipient/content | Notifications + Privacy | Pause affected template/route; notification runbook |
| Search index lag | Marketplace owner | Ticket or page if consequential workflow affected |
| Backup/PITR freshness | Infrastructure/DR | Recovery lead; backup runbook |

## 19. Dashboards

Maintain purpose-built dashboards rather than one giant wallboard.

### 19.1 Executive/service health
- service availability and SLO;
- active major incidents;
- customer-facing degraded capabilities;
- release/deployment markers;
- unresolved high-risk financial/security issues (aggregate only).

### 19.2 Web/API
- request rate/status/latency by route template;
- p50/p95/p99;
- Next.js/server runtime errors;
- cold start/init data if available;
- provider/database dependency duration;
- deployment version comparison.

### 19.3 Database
- connections/pool wait;
- CPU/IO/storage;
- slow query and query duration;
- lock/deadlock/transaction age;
- replica lag;
- backup freshness.

### 19.4 Payments and finance
- payment attempts and state distribution;
- unknown outcome age;
- provider order/payment/refund call health;
- webhook receipt/processing lag;
- reconciliation mismatch counts/amount bands;
- recurring invoice run completion;
- ledger validation failures;
- no unmasked customer-level detail by default.

### 19.5 Workers and integrations
- queue depth and oldest eligible age by lane;
- job throughput/duration/retry/dead-letter;
- Redis health/memory/evictions;
- provider request latency/rate limits;
- file scan/export backlog.

### 19.6 Security and privacy
- failed login/OTP patterns;
- privilege/step-up anomaly;
- support-grant activity;
- invalid webhook signatures;
- denied cross-organization attempts;
- unusual export/signed URL issuance;
- audit archive verification;
- telemetry access/export activity.

Dashboard permissions must be mapped to roles. Organization owners should not see platform-wide security or another organization's telemetry.

## 20. Error tracking and Sentry integration

Sentry may be used for exception aggregation and selected performance traces after a privacy/security review.

Requirements:
- configure separate projects/environments for web and worker where useful;
- attach release/commit identifier;
- attach trace/request/job correlation IDs;
- apply before-send/breadcrumb filtering;
- disable capture of request bodies and sensitive headers by default;
- redact URL query/fragment parameters;
- filter cookies and authorization headers;
- avoid attaching full user object or tenant record;
- use opaque user context only if approved; no phone/email/name;
- scrub provider SDK errors before export;
- configure sampling for high-volume expected errors;
- set project retention and access roles;
- keep Sentry DSN/configuration in environment variables; public DSN is not a secret but should still be environment-specific;
- prevent staging/test issues from polluting production alerting.

Do not capture every expected validation/authorization response as an unhandled exception. Use explicit exception boundaries and error classifications.

## 21. Health checks and readiness

Expose minimal health endpoints with no sensitive operational detail.

### 21.1 Liveness

Answers: is the process alive and able to continue running?

Should avoid making liveness depend on every external provider; otherwise temporary provider outage may restart a healthy process repeatedly.

### 21.2 Readiness

Answers: should this instance receive the type of traffic it serves?

Check only critical dependencies required for that instance's role:
- web process readiness and required database connectivity;
- worker database/queue connectivity and ability to claim safe work;
- migration job completion before release;
- avoid requiring Razorpay/SMS provider health for generic web readiness if graceful degradation is possible.

### 21.3 Dependency health

Use a separate dependency health view for:
- PostgreSQL;
- Redis;
- object storage;
- payment provider;
- SMS/email providers;
- external search if later introduced.

Health endpoints must:
- return minimal status and bounded dependency state;
- avoid leaking hostnames, credentials, SQL, stack traces or tenant data;
- be rate-limited/internal where appropriate;
- distinguish degraded from process dead;
- avoid triggering expensive provider requests on every health check.

## 22. Tracing examples for Nestora workflows

### 22.1 Payment finalization

One trace/workflow correlation may link:
1. signed webhook request received;
2. signature verification;
3. inbox event commit;
4. worker claim;
5. provider status lookup (if needed);
6. payment finalization transaction;
7. allocation/ledger/audit/outbox write;
8. worker acknowledgement;
9. notification enqueue/delivery later.

The trace must not contain signature, raw body, card data or tenant details. If processing happens much later, create a linked worker trace rather than artificially extending the request span.

### 22.2 Recurring invoice generation

Trace:
- scheduler scan batch;
- organization/period eligibility calculation;
- deterministic occurrence creation;
- invoice transaction;
- audit/outbox commit;
- queue/notification hand-off.

Capture counts and duration, not tenant names or the entire invoice payload.

### 22.3 Private document download

Trace:
- authenticated request;
- server authorization decision;
- scoped file metadata query;
- mandatory sensitive-access audit commit;
- signed URL issuance;
- optional storage access log correlation.

Do not capture the signed URL or file path/key in a publicly searchable span.

### 22.4 Account closure/deletion

Trace:
- request accepted;
- identity verification and dependency evaluation;
- hold check;
- lifecycle manifest creation;
- database/object/vendor tasks;
- verification and closure completion.

Sensitive data must not be copied into trace attributes. Use opaque task references and policy version.

## 23. Sampling strategy

Sampling reduces telemetry volume but must not hide critical failures.

- Sample successful high-volume read traces according to measured traffic and cost.
- Increase sampling for slow/error traces.
- Retain 100% of selected high-risk error/unknown outcomes where practical and privacy-approved.
- Use head/tail sampling according to backend capabilities; document trade-offs.
- Keep metric counters/histograms independent from trace sampling.
- Do not sample mandatory audit events.
- Do not sample away security events required by incident policy.
- Ensure worker traces from failed/retried jobs remain searchable by job/correlation ID.
- Avoid recording every poll request as a full trace if it overwhelms useful business-operation traces.

Sampling policy should be versioned and reviewed after traffic changes.

## 24. Telemetry pipeline reliability and cost

- Batch exports with bounded queue/buffer.
- Set timeouts and retry with bounded backoff.
- Avoid unbounded in-process telemetry queues.
- Prevent telemetry exporter outage from taking down normal page reads.
- Monitor dropped telemetry/exporter failures.
- Ensure process shutdown flushes telemetry within bounded time.
- Use secure transport and authenticated exporters.
- Apply resource/tenant labels consistently.
- Separate telemetry ingestion credentials from application business credentials.
- Budget ingestion, retention, trace sampling and egress costs.
- Retain a local fallback only where necessary and safe; do not dump sensitive telemetry to local disk.

**Critical distinction:** Best-effort telemetry must never be used instead of required durable audit insertion. Conversely, a metrics backend outage should not make every ordinary read or business transaction fail.

## 25. Access control and operational governance

Define least-privilege roles:
- application developers: service-level troubleshooting as approved;
- on-call engineers: production service telemetry for assigned systems;
- finance operations: payment/reconciliation dashboard views with restricted detail;
- security/privacy: security events and evidence access;
- support agents: customer case-scoped diagnostics, masked by default;
- organization owner/staff: no platform-wide telemetry; future tenant-scoped operational view only if product-approved.

Controls:
- MFA/SSO and just-in-time elevation for production telemetry access where available;
- separate role for raw event search/export;
- audit queries/exports and privileged configuration changes;
- review access periodically and on role departure;
- disable default broad support access;
- restrict dashboard sharing links;
- redact before indexing;
- preserve incident evidence only under approved hold/retention.

Observability access must not become a back door into tenant or financial data.

## 26. Testing requirements

### 26.1 Unit tests
- log field allowlist and redaction;
- metric label validation/cardinality-safe helpers;
- trace attribute sanitizer;
- error classification and event naming;
- correlation context propagation;
- exporter failure behavior;
- SLO calculation and alert query logic where testable.

### 26.2 Integration tests
- API request ID and trace context propagation;
- outbox event to worker trace link;
- job ID/correlation ID survive retries;
- provider span excludes secret/PII payload;
- database instrumentation does not export parameter values;
- Sentry before-send scrubs headers/cookies/query/body;
- environment/service/release labels are correct;
- exporter unavailable does not break normal business operations;
- shutdown flush is bounded;
- health endpoints do not leak internals.

### 26.3 Security/privacy tests
- OTP, password, reset token and session token cannot appear in logs/traces;
- provider secrets/signatures/cookies are redacted;
- signed URL query string is stripped;
- identity document bytes/OCR and agreement text are absent;
- no PII or resource IDs appear as metric labels;
- support/organization dashboard scoping enforced;
- telemetry export requires permission and is audited.

### 26.4 Operational tests
- alert fires on simulated queue age/payment unknown/DB pool saturation;
- alert groups duplicates and resolves correctly;
- runbook link works;
- deployment marker appears in dashboards;
- trace connects API, worker and provider spans;
- sampled successful traces do not suppress metric alerts;
- dead-letter and reconciliation dashboards reflect durable PostgreSQL state.

## 27. Implementation sequence

**OBS0 — Inventory and policy**
- list services, runtimes, providers and critical workflows;
- classify telemetry data and privacy risk;
- choose vendors/region/retention/access roles;
- define SLO owner and alert routing.

**OBS1 — Shared instrumentation**
- add typed logging facade;
- configure request/correlation IDs and W3C trace context;
- configure OpenTelemetry service resources/export;
- add global redaction and safe error mapping.

**OBS2 — Critical workflow instrumentation**
- instrument API/use cases, Prisma, providers, webhook inbox and workers;
- instrument payment unknown/reconciliation outcomes;
- instrument file access/deletion and audit pipeline health;
- add authentication/security signals.

**OBS3 — Metrics and dashboards**
- HTTP/API, database, Redis, worker, provider, storage and frontend metrics;
- SLO calculation;
- dashboards with role-specific access.

**OBS4 — Alerts and operations**
- map alerts to INCIDENT-RUNBOOKS.md;
- assign owners and escalation;
- test notification channels and grouping;
- add deploy markers and incident annotations.

**OBS5 — Hardening**
- sampling and cost review;
- telemetry retention and access review;
- redaction regression suite;
- outage behavior and exporter backpressure tests;
- operational drills and SLO review.

## 28. Release gates

Do not claim production observability readiness until:
- each production service has service/environment/version identity;
- request, trace, job, event and correlation context is propagated;
- structured logs are available and redaction tests pass;
- metric names/labels are bounded and documented;
- critical API, database, queue and provider metrics exist;
- payment and financial unknown/mismatch conditions are visible;
- security signals and audit journal remain distinct;
- dashboards have owners and role-based access;
- actionable alerts link to runbooks and are tested;
- health/readiness semantics are defined;
- exporter outage does not break normal critical application paths;
- telemetry retention, region, processor and access policies are approved;
- incident drills prove the team can find the relevant traces and evidence.

## 29. Open decisions

| ID | Decision | Required owner/input |
|---|---|---|
| OBS-OD-01 | OpenTelemetry collector/managed service architecture | Infrastructure/engineering |
| OBS-OD-02 | Logs, metrics and traces vendor(s) and processing region | Security/operations |
| OBS-OD-03 | Sentry project structure, sampling and privacy configuration | Engineering/security |
| OBS-OD-04 | Telemetry retention by signal and environment | Privacy/legal/security |
| OBS-OD-05 | Exact SLOs and service-level owners | Product/engineering/operations |
| OBS-OD-06 | Alert thresholds, paging policy and on-call coverage | Operations |
| OBS-OD-07 | Per-role dashboard and raw event access matrix | Security/admin governance |
| OBS-OD-08 | Trace sampling and cost budget | Engineering/finance |
| OBS-OD-09 | Whether restricted opaque organization references are retained in logs/traces | Privacy/security |
| OBS-OD-10 | Browser RUM/Web Vitals provider and consent policy | Product/privacy |
| OBS-OD-11 | Security event pipeline/SIEM destination | Security |
| OBS-OD-12 | Provider-native metrics and reconciliation exports | Finance/operations |
| OBS-OD-13 | Log export, incident evidence and legal-hold process | Security/legal |
| OBS-OD-14 | Health-check endpoints and deployment readiness thresholds | Engineering/infra |

No numerical SLO, threshold, retention duration or vendor commitment becomes approved until it has an owner, evidence and recorded decision.

## 30. Cross-document consistency rules

- PERFORMANCE-AND-SCALING defines performance budgets and capacity planning.
- TESTING defines instrumentation, redaction, alert and load-test verification.
- INCIDENT-RUNBOOKS defines response steps, escalation and communications.
- BACKUP-AND-DISASTER-RECOVERY defines backup freshness, restore and reconciliation signals.
- AUDIT-LOGGING defines durable attributable action evidence.
- DATA-LIFECYCLE defines telemetry data purpose, privacy, retention and legal hold.
- SECURITY defines threat signals, secret handling and access controls.
- PAYMENT-INTEGRATION and PAYMENT-RESILIENCE-AND-RECOVERY define authoritative payment/refund events and financial exception handling.
- BACKGROUND-JOBS and WEBHOOKS-AND-IDEMPOTENCY define worker/event identities and replay semantics.
- DEPLOYMENT defines environment, release markers and runtime health.
- DATABASE-SCHEMA defines durable business and telemetry-related records where applicable.

If a metric disagrees with a financial/domain record, investigate the source. Never modify business state to make a dashboard appear healthy.

---

**Observability rule:** Collect enough privacy-safe evidence to detect, diagnose and resolve failures across the whole workflow. Logs, metrics and traces explain system behavior; audit events prove accountable actions; domain records remain the truth.
