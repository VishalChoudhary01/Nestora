# Nestora — Monitoring & Alerting Operations

**Status:** Target operational specification. Alert rules, thresholds, notification integrations, dashboards and on-call rotations described here are not claims that they are already configured.  
**Product:** India-first rental property management SaaS with integrated rental marketplace  
**Application:** Next.js App Router · TypeScript strict mode · PostgreSQL · Prisma (planned)  
**Runtime topology:** Web/API · PostgreSQL · Redis queue · separate worker · private object storage · external providers  
**Time convention:** Store event timestamps as UTC instants; present operational schedules in the team's configured timezone. Initial business timezone is Asia/Kolkata.  
**Canonical companion documents:** `OBSERVABILITY.md` owns telemetry architecture, event/metric conventions, SLIs/SLOs and dashboard foundations; `INCIDENT-RUNBOOKS.md` owns incident response procedures; `DEPLOYMENT.md` owns release operations; `SECURITY.md` owns security controls; `PAYMENT-RESILIENCE-AND-RECOVERY.md` owns payment recovery behavior.

> This document does not replace OBSERVABILITY.md. It translates the existing observability model into an operational alert catalogue and response process. It also does not invent production thresholds: numeric thresholds must be calibrated from load tests, service objectives, provider limits and actual operating capacity before activation.

---

## 1. Purpose and scope

Monitoring tells the team what the system is doing. Alerting decides when a signal requires a human or a tracked action. Incident response coordinates containment and recovery.

Nestora needs monitoring that detects:
- customer-facing availability and latency degradation;
- database, Redis, worker and storage dependency failures;
- missed or duplicated recurring rent billing work;
- payment/refund outcomes that remain unknown beyond the approved resolution window;
- missing financial allocations, ledger inconsistencies or settlement drift;
- delayed or invalid provider webhooks;
- authentication abuse, cross-organization probing and privileged-access anomalies;
- private document exposure, malware scanning failures and deletion/legal-hold failures;
- backup/restore readiness degradation;
- deployment regressions and configuration mistakes.

The goal is not to generate the maximum number of alerts. The goal is to detect meaningful customer, financial, security and operational risk early enough to take a documented safe action.

## 2. Relationship to existing observability and incident documents

| Document | Owns | Does not own |
|---|---|---|
| OBSERVABILITY.md | Instrumentation architecture, log/metric/trace schema, SLI/SLO definition, sampling, dashboards foundations, alert design principles | Full operator alert catalogue and on-call response execution |
| MONITORING-AND-ALERTING.md | Alert catalogue, trigger semantics, severity, routing, grouping, acknowledgement, escalation, silences, drills and operational verification | Business state transitions or detailed incident remediation |
| INCIDENT-RUNBOOKS.md | Incident declaration, containment, investigation, recovery, communication and postmortem procedures | Low-level metric instrumentation design |
| PAYMENT-RESILIENCE-AND-RECOVERY.md | Payment/refund unknown outcomes, reconciliation, safe degradation and financial recovery | General monitoring platform setup |
| SECURITY.md | Security controls, threat model, response requirements and privacy | Operational dashboard ownership and routine alert tuning |
| DEPLOYMENT.md | Release sequence, migration gates, health checks and deployment rollback | Ongoing service alert catalogue |

When an alert and a runbook disagree, the runbook and business invariant define the safe action. Update both documents through review rather than letting a dashboard annotation override domain policy.

## 3. Monitoring principles

1. **Alert on symptoms and correctness, not arbitrary infrastructure noise.**
2. **Page for urgent human action.** Every page must have an actionable owner and a safe first step.
3. **Do not alert only on averages.** Use appropriate percentiles, rates, age distributions and invariant checks.
4. **Use business outcomes.** A successful HTTP response does not mean a payment was confirmed or rent was generated correctly.
5. **Treat correctness alerts as first-class.** Ledger imbalance, confirmed duplicate financial posting, cross-tenant disclosure and missing mandatory audit are zero-tolerance conditions.
6. **Use age and deadlines for backlog alerts.** Queue count alone does not tell whether a job is late or whether the system can recover.
7. **Prefer multi-window burn-rate alerts for availability SLOs.** Avoid paging on isolated transient errors.
8. **Group correlated symptoms.** One database outage should not create dozens of independent pages from every API route.
9. **Never suppress critical security or financial invariants.** A provider outage or maintenance window cannot silence evidence of an unauthorized disclosure or ledger corruption.
10. **Protect privacy in telemetry.** Alert payloads and dashboards carry identifiers and metadata only as permitted; never include secrets or document content.
11. **Measure alert quality.** False positives, missed incidents, acknowledgement time and actionability are reviewed.
12. **No alert is considered ready without a runbook, owner, test and recovery condition.**

## 4. Signal classes and monitoring layers

| Layer | Examples | Primary question |
|---|---|---|
| User-experience symptoms | Valid request success rate, latency, browser errors, availability | Can users complete the intended task? |
| Application health | Route errors, event-loop saturation, runtime crashes, memory | Is the web or worker process healthy? |
| Dependency health | PostgreSQL, Redis, storage, payment/SMS/email provider | Is a dependency preventing a required workflow? |
| Queue/workflow health | Oldest eligible job age, retries, dead letters, missed occurrences | Is durable work completing within its business window? |
| Financial correctness | Unknown payments, missing allocation, ledger imbalance, refund/settlement mismatch | Does the financial state reconcile? |
| Security/privacy | Access anomalies, invalid signatures, privilege changes, data export, malware detections | Is access or data handling unsafe? |
| Data protection | Backup freshness, restore verification, deletion tombstones, legal holds | Can data be recovered and lifecycle policy preserved? |
| Change/release health | Deployment errors, migration state, post-release regressions | Did a change make the service unsafe or unavailable? |

A single workflow may emit signals at multiple layers. For example, payment success requires provider confirmation, durable webhook intake, application finalization, allocation and ledger posting. The monitoring view must distinguish each stage.

## 5. Alert definition contract

Every production alert must be version-controlled as a reviewed rule and have these fields:

| Field | Requirement |
|---|---|
| Alert ID/name | Stable, unique name that does not change for cosmetic edits |
| Description | Plain-language failure or risk being detected |
| Signal | Metric, log-derived count, trace-derived duration, synthetic check or invariant query |
| Scope | Environment, service, route template, job type, provider alias or approved resource class |
| Expression | Explicit condition and evaluation window |
| Severity | Page, ticket, dashboard-only or restricted security escalation |
| Owner | Named team/role with primary and backup route |
| Runbook | Exact section in INCIDENT-RUNBOOKS.md or approved operational procedure |
| Dashboard | Relevant panel with the same service/scope |
| Customer impact | Expected affected capability and risk |
| Immediate action | Safe first response; no speculative data repair |
| Grouping key | Low-cardinality root-cause dimensions |
| Suppression | Allowed conditions and explicit never-suppress constraints |
| Recovery | Condition that resolves the alert |
| Test | How the signal is simulated safely |
| Last reviewed | Date/release or review record |
| Threshold owner | Person/role responsible for calibration |

An alert is not production-ready if its owner, runbook, response path or recovery condition is missing.

## 6. Alert severity and action levels

Severity should reflect urgency and harm, not just the numeric size of a metric.

| Level | Routing | Meaning | Typical examples |
|---|---|---|---|
| P0 / SEV-1 | Immediate page to Incident Commander and required domain leads; restricted security/finance escalation as appropriate | Active major outage, credible data exposure, financial integrity threat, unauthorized money movement | Cross-organization disclosure, ledger corruption, widespread duplicate charges, production secret compromise |
| P1 / SEV-2 | Page to owning on-call and escalation lead | Critical capability materially degraded or correctness is at risk but contained | Payment confirmation backlog, database outage, large webhook lag, OTP service outage |
| P2 / SEV-3 | Ticket/working-hours notification unless impact grows | Limited impact, workaround exists, bounded backlog | Isolated stuck job, export failures, delayed non-critical notification |
| P3 / SEV-4 | Dashboard or backlog item | Trend/capacity issue without immediate customer harm | Gradual latency growth, non-critical dashboard lag, approaching storage capacity |

P0/P1 labels in the monitoring system must map to the organization's approved SEV definitions. A severity is not a substitute for declaring an incident; the Incident Commander may raise or lower severity based on scope and evidence.

### 6.1 Immediate escalation invariants

These should create an immediate restricted alert when verified:
- a journal is unbalanced;
- one provider payment is posted more than once to the same logical charge;
- an allocation exceeds the confirmed payment's available amount;
- refund total exceeds refundable/captured amount under the approved model;
- a confirmed provider success cannot be linked to a durable internal operation after the reconciliation grace path;
- a private resource is returned to an unauthorized principal;
- a required audit write was bypassed for a critical mutation;
- a deletion worker removes data protected by an active legal hold;
- a signed webhook is accepted without the required signature/identity checks.

An alerting pipeline failure must not become the only way such an invariant is detected. Critical invariants also require transactional constraints, reconciliation queries and automated tests.

## 7. Threshold design and calibration policy

### 7.1 No invented universal numeric thresholds

This specification deliberately does not set universal production numbers for:
- API error percentage;
- p95/p99 latency;
- database CPU or connection percentage;
- Redis memory/queue depth;
- job age;
- payment unknown duration;
- OTP send/verify failure;
- backup freshness;
- notification delivery rate.

These depend on approved SLOs, expected volume, traffic profile, provider quota, worker throughput, cost and business deadlines.

### 7.2 Threshold sources

Calibrate each threshold using:
1. product/financial maximum tolerated delay or inconsistency;
2. approved SLO and error budget;
3. production-like load and soak tests;
4. database/Redis/storage capacity tests;
5. provider service limits and sandbox/production behavior;
6. historical baseline once real traffic exists;
7. the time required for a human/operator to respond and recover.

### 7.3 Threshold types

- **Static threshold:** suitable for invariant counts or fixed limits such as configured maximum connections.
- **Rate threshold:** suitable for failures relative to attempts, with a minimum sample-volume guard.
- **Age/deadline threshold:** suitable for payments, jobs, inboxes, refunds and deletion tasks.
- **SLO burn-rate:** suitable for user-facing availability and latency.
- **Anomaly threshold:** suitable for login/OTP, data export and provider signature patterns; must have a reviewed baseline and false-positive plan.
- **Capacity forecast:** suitable for disk/storage growth and queue drain time; should create early ticket before urgent exhaustion.

### 7.4 Low-volume handling

A percentage alone is misleading when there are only a few requests. Use a minimum eligible event count or combine the rate with synthetic checks and absolute failure count. Do not hide a single high-impact payment or access-control invariant because overall traffic is low.

## 8. Alert grouping, deduplication and correlation

Group alerts by root cause while preserving per-resource evidence.

Recommended grouping dimensions:
- environment;
- service/component;
- failure class;
- provider alias;
- queue/job family;
- deployment/release SHA;
- bounded route template or capability.

Do not group by:
- customer name/email/phone;
- tenant or applicant personal data;
- arbitrary URL/query string;
- raw resource IDs where cardinality becomes unbounded;
- provider payload text;
- request IDs as a permanent grouping dimension.

Use request ID, trace ID, operation ID, job ID and provider event reference as drill-down context, not as metric labels. A single alert group can link to a restricted event search for specific operations.

Deduplicate repeated firing events while continuing to update current value, first-seen time and affected scope. Do not lose occurrence count or first-seen evidence when a notification is grouped.

## 9. Alert routing and ownership

| Domain | Primary owner | Secondary/escalation | Runbook |
|---|---|---|---|
| Web/API availability | Web/Engineering on-call | Incident Commander | Deployment and service incident |
| PostgreSQL / connection pool | Database/Infrastructure | Engineering lead / DR lead | Incident Runbook C |
| Redis / worker / backlog | Worker/Infrastructure | Backend lead | Incident Runbook D |
| Payments / refunds / ledger | Payments engineer + Finance Operations | Finance lead / Incident Commander | Incident Runbooks A, B and I |
| Webhooks | Integration/Payments | Security for signature anomalies | Incident Runbook B |
| Authentication / OTP abuse | Auth owner + Security | Incident Commander | Incident Runbook E and H |
| Tenant isolation / access control | Security + Backend owner | Privacy/legal lead where needed | Incident Runbook G |
| Platform privileged access | Platform governance + Security | Executive/security escalation | Incident Runbook N |
| File storage / malware / private documents | Storage owner + Security | Privacy lead | Incident Runbook F |
| Notifications | Messaging owner | Support/Privacy | Incident Runbook K |
| Retention / legal hold | Data lifecycle owner | Privacy/legal and Security | Incident Runbook L |
| Backup / restore | Infrastructure/DR owner | Security + Finance | Incident Runbook M |
| Deployment/migration | Release owner + Database owner | Incident Commander | Incident Runbook J |
| Telemetry/exporter outage | Observability owner | Service owner | OBSERVABILITY.md telemetry pipeline recovery |

Every primary owner needs a named role or on-call target in the actual operational system. Generic labels such as "engineering" are not a usable final paging route.

## 10. Core alert catalogue — web and API

### 10.1 User-facing availability

**Candidate signals**
- valid request success ratio by capability/route template;
- synthetic public and authenticated checks;
- HTTP 5xx rate and unexpected server exception count;
- failed critical mutations;
- availability SLO burn rate.

**Trigger semantics**
- page when an approved multi-window burn-rate condition indicates meaningful budget consumption or a synthetic critical journey fails persistently;
- ticket for short-lived isolated failures below paging threshold;
- keep authentication/authorization failures, validation errors and customer misuse out of server availability numerator according to OBSERVABILITY.md definitions.

**Immediate checks**
1. Compare release SHA and deployment timeline.
2. Inspect route and dependency error distribution.
3. Check database pool, Redis, provider and runtime health.
4. Confirm whether one tenant or all users are affected.
5. Roll back application only if previous version remains schema/worker compatible.

**Runbook:** Incident Runbook J for deployment regression; Runbook C for database; relevant domain runbook for dependency failure.

### 10.2 Latency and saturation

Signals:
- p50/p95/p99 by route template and capability;
- serverless/function concurrency and cold-start/init behavior where available;
- event-loop delay, memory/CPU and process restart;
- request timeout and aborted operation count.

Use latency SLO or customer journey impact to page. CPU/memory alone generally creates a ticket/capacity alert unless it is causing imminent unavailability. Correlate latency with DB wait, provider call duration, queue wait and recent deployment.

### 10.3 Route-specific critical journeys

Create synthetic/contract checks for:
- public marketplace search/detail;
- login/session validation;
- owner dashboard and property access;
- tenant invoice/document access;
- invoice/payment status read;
- internal readiness probe.

Synthetic checks must use dedicated test identities and records, cannot use live customer data, and must never initiate a real charge, issue a production invoice or send a message to a real recipient.

## 11. Core alert catalogue — database

### 11.1 Availability and connections

Signals:
- database connection success;
- pooled connection count and pool wait;
- max-connection utilization;
- connection acquisition timeouts;
- connection churn and serverless instance growth.

Page when required database access is unavailable or connection exhaustion materially prevents core API/worker work. Ticket when utilization trends toward the approved capacity ceiling without current user impact.

Safe first actions:
1. Check current deployment and traffic/instance count.
2. Check long transactions and connection leak evidence.
3. Protect the database from uncontrolled retry storms.
4. Reduce non-critical concurrency or pause safe background work if the runbook authorizes it.
5. Do not terminate arbitrary production sessions or increase pool sizes without capacity analysis.

### 11.2 Locks, slow queries and transaction health

Monitor:
- long-running transactions;
- lock waits/deadlocks;
- query latency and slow query fingerprint;
- table/index bloat/storage growth where supported;
- replication lag if read replicas exist;
- failed migration/DDL operation.

A query performance alert should identify the normalized query fingerprint and service, not include parameter values. Page only when lock/latency impact affects critical workflows or data integrity. A slow query ticket must include query plan and release correlation where safe.

### 11.3 Migration status and drift

Alert on:
- migration job failed or incomplete;
- deployed application expects schema version not present;
- schema checksum/status differs from reviewed release;
- drift between migration history and live schema;
- migration duration/lock impact exceeds approved window.

On failure, stop further deployment. Do not manually edit migration history or use an ad hoc schema push. Follow DATABASE-MIGRATIONS.md and Incident Runbook J.

## 12. Core alert catalogue — Redis, queue and worker

### 12.1 Queue health

Measure per queue/lane:
- depth;
- oldest eligible job age;
- enqueue-to-start delay;
- execution duration;
- successful completion rate;
- retry and dead-letter count;
- lease expiry/reclaim count;
- producer/consumer mismatch;
- time to drain backlog at current sustainable throughput.

Alert primarily on oldest eligible age relative to the job's business deadline and predicted drain time—not queue depth alone. A large non-urgent export queue may be healthy; a small queue containing overdue payment reconciliation jobs may be urgent.

### 12.2 Worker process

Monitor:
- heartbeat/readiness;
- process restart/crash loop;
- active concurrency and saturation;
- graceful shutdown duration;
- lease expiry and duplicate claims;
- unhandled rejection/fatal error;
- database/Redis/provider dependency failure.

Page if no healthy worker can process a critical lane or a correctness-sensitive lane misses its deadline. Ticket for non-critical worker restart if queue remains healthy and retries recover.

### 12.3 Dead-letter and poison messages

Alert when:
- dead-letter count grows above the approved baseline;
- a critical financial/security job enters dead-letter;
- repeated schema-version incompatibility appears;
- replay repeatedly fails with the same invariant error.

Never bulk replay a dead-letter queue as a generic remediation. Inspect payload version, logical operation identity, current durable state and idempotency record. Replay must use the governed tool/approval and record reason/actor.

## 13. Core alert catalogue — billing and recurring invoices

Monitor:
- due schedule occurrences;
- scheduler dispatch completion;
- generated invoice count versus expected eligible occurrence count;
- duplicate occurrence uniqueness conflicts;
- oldest unprocessed schedule occurrence;
- skipped/failed period windows;
- worker backlog by billing priority.

Alert when an expected occurrence is not recorded/generated within the approved billing window, or when reconciliation detects a gap. Duplicate prevention conflicts should be counted and inspected; a unique-conflict may be a normal idempotency guard, but a repeated schedule failure can indicate a stuck scheduler.

Do not infer missing invoices from a count alone without considering paused schedules, tenancy changes, date rules, grace periods and approved exclusions. The monitoring query must use the same business eligibility rules as the invoice-generation use case.

**Safe action:** preserve source schedule and occurrence IDs, inspect the scheduler/outbox state, and replay only through the idempotent billing use case. Never create invoices manually to "fill a gap" without reconciliation and audit.

**Runbook:** Incident Runbook D for worker/scheduler; billing/domain escalation for occurrence discrepancy.

## 14. Core alert catalogue — payment and refunds

### 14.1 Payment outcome unknown

Signals:
- number and age distribution of unknown attempts;
- age since last provider lookup/webhook;
- unknown attempts by provider account/method;
- operation status retrieval failure;
- unresolved attempts approaching the approved manual-review window.

Severity depends on age, amount band, customer impact and volume, but no monetary value or threshold is set here. A single high-value or repeated unknown operation may need finance review even when aggregate rate is low.

Required response:
1. preserve original attempt and idempotency identity;
2. check webhook inbox and provider operation references;
3. perform the approved status/reconciliation lookup;
4. do not initiate another charge;
5. move to manual review according to PAYMENT-RESILIENCE-AND-RECOVERY.md if unresolved.

### 14.2 Confirmed payment missing local finalization

Monitor verified provider-success events that have not produced the required internal payment, allocation, ledger and audit outcome within the defined processing window.

This is a high-priority correctness alert. The first task is to find the original payment attempt and recover the same provider transaction into the local model. Never create a new charge to repair a missing local record.

### 14.3 Refund unknown or delayed

Monitor refund attempts by state, age and provider reference. A timeout or worker crash after provider acceptance remains unknown. Resolve the original refund; never issue a second refund under a fresh idempotency identity merely because the response was lost.

### 14.4 Reconciliation and ledger invariants

Immediate restricted alerts:
- unbalanced journal;
- duplicate posting for one logical operation;
- payment allocation exceeds available amount;
- refund exceeds the allowed captured/refundable amount;
- settlement discrepancy outside the approved reconciliation tolerance;
- confirmed provider transaction lacks expected internal linkage;
- financial correction bypasses approved reversal/adjustment workflow.

A reconciliation difference may be timing-related or data-corrupting; classify with Finance. Do not auto-correct by editing or deleting historical financial records.

**Runbooks:** Incident Runbooks A, B and I; PAYMENT-RESILIENCE-AND-RECOVERY.md.

## 15. Core alert catalogue — provider webhooks

Monitor:
- signature verification failures and rate/anomaly distribution;
- valid event intake rate;
- durable inbox persistence failures;
- oldest unprocessed inbox event age;
- event retry count and dead-letter/manual-review count;
- duplicate event rate;
- out-of-order event rate;
- provider-account/environment mismatch;
- provider callback delivery gaps where provider tooling exposes them.

Alert on:
- valid webhook intake unable to persist durably;
- backlog crossing the event's business deadline;
- unusual signature failure burst or signs of secret mismatch/forgery;
- verified provider success not finalized;
- repeated provider identity mismatch.

Do not reject valid duplicate events after a durable deduplication record exists merely because the event is repeated. Do not acknowledge new valid events before durable inbox persistence. Preserve raw-body evidence only under the approved restricted retention/security policy; ordinary logs should contain sanitized metadata.

## 16. Core alert catalogue — identity and security

### 16.1 Authentication abuse

Monitor by privacy-safe bounded dimensions:
- repeated login failures/rate;
- OTP send rate and delivery failures;
- OTP guess failures and challenge exhaustion;
- unusual recovery/contact-change attempts;
- account lock/restriction changes;
- session revocations and suspicious reuse signals.

Use thresholds based on account/IP/destination behavior and legitimate traffic baselines. Avoid alert payloads containing the phone/email or submitted OTP. Apply rate limits and security response, not manual disclosure of whether an account exists.

### 16.2 Authorization anomalies

Signals:
- high-volume 403/404 concealment responses by route/resource family;
- repeated cross-organization scope denial patterns;
- unusual property assignment denials;
- access after membership revocation;
- unexpected permission cache revalidation failures.

A denial is not proof of attack; group patterns and assess. Any confirmed successful unauthorized read/write is an immediate security incident regardless of rate. Include request/trace IDs and restricted actor/resource references only in access-controlled evidence.

### 16.3 Privileged/platform access

Monitor:
- platform grant creation/removal;
- Super Admin/Admin step-up failures;
- break-glass activation and use;
- support case access/view/download;
- scope extension or expiry mismatch;
- bulk export and sensitive document access;
- privileged access outside approved time/context.

Alerts for high-risk privileged actions must be independent of the operator whose action is being monitored. Alert delivery and evidence retention must remain available if the main platform admin console is impaired.

**Runbooks:** Incident Runbooks G, H and N; ADMIN-GOVERNANCE.md.

## 17. Core alert catalogue — files, privacy and data lifecycle

Monitor:
- upload validation rejection and malware detection;
- quarantine backlog and oldest scan age;
- scanner unavailable/error rate;
- private signed URL issuance volume/anomaly;
- unauthorized document access attempts;
- checksum/size mismatch on upload finalization;
- object deletion/version purge failures;
- legal hold application/replay failures;
- data subject request age and overdue state;
- deletion tombstone replay after restore.

Critical controls:
- scanner outage must keep affected files quarantined;
- public derivative creation is allowed only after approved publication;
- object key knowledge cannot grant access;
- legal hold must prevent eligible purge work;
- backup restore must replay later deletions/holds before user access resumes.

A malware detection may be a normal blocked threat event rather than a production incident; escalate if the file was served, scanner bypassed, or multiple services are affected. A private document delivered to an unauthorized recipient is a security/privacy incident.

**Runbooks:** Incident Runbooks F, G and L.

## 18. Core alert catalogue — notifications and communications

Monitor:
- send attempts, provider accepted/rejected/timeout outcomes;
- delivery callback age/status where supported;
- bounce/complaint/anomaly rates;
- OTP delivery degradation;
- dead-letter notifications and retry exhaustion;
- wrong-recipient or wrong-template incidents;
- duplicate sends for one notification intent.

A provider accepting a message is not identical to final device delivery. Do not claim delivery unless provider evidence supports the status. A wrong-recipient or sensitive-content disclosure is a privacy incident and should trigger immediate safe pause of the affected template/route with evidence preservation.

Notifications must not be used as the source of payment or tenancy state. A failed receipt notification does not reverse a confirmed payment.

**Runbook:** Incident Runbook K; NOTIFICATIONS.md.

## 19. Core alert catalogue — data protection and recovery

Monitor:
- latest successful backup age;
- backup job failures and partial completion;
- PITR/WAL continuity or provider equivalent;
- backup encryption/key availability status;
- restore drill age and outcome;
- object versioning/replication health where configured;
- audit archive integrity verification;
- deletion tombstone queue and replay state;
- recovery backlog and restore validation.

A successful backup job is not proof that a restore is possible. Escalate if backup freshness exceeds the approved RPO, encryption keys are unavailable, restore validation fails or no recent restore drill exists.

On restore, keep the service isolated until database integrity, provider reconciliation, audit evidence, deletion tombstones and legal holds are validated.

**Runbook:** Incident Runbook M; BACKUP-AND-DISASTER-RECOVERY.md.

## 20. Core alert catalogue — deployment and release

Monitor:
- build/test status for protected release;
- deployment failure/cancel/rollback;
- release SHA mismatch between web and worker;
- migration job failure or drift;
- post-deploy smoke failure;
- error/latency regression correlated with a release;
- worker version incompatibility and unsupported job envelopes;
- environment variable or secret validation failure.

Deploy markers should appear on relevant dashboards. Alert when a production deployment changes the system into a materially degraded or unsafe state. A failed preview build usually creates a developer notification/ticket, not a production page.

Do not auto-roll back a schema, payment, ledger or worker message contract without compatibility review.

**Runbook:** Incident Runbook J; DEPLOYMENT.md.

## 21. SLO and error-budget alert policy

OBSERVABILITY.md defines SLI/SLO methodology and requires actual targets to be approved. This section defines operational treatment.

For each user capability:
- use the approved numerator/denominator;
- define eligible traffic and exclusions;
- track short and long evaluation windows;
- use multi-window burn rate where supported;
- ensure low-volume paths have synthetic checks or absolute failure detection;
- route by owning capability;
- link every alert to its SLO dashboard and runbook.

An error budget is not permission for:
- ledger imbalance;
- duplicate financial posting;
- cross-tenant disclosure;
- unaudited mandatory mutation;
- deletion despite a legal hold;
- accepting an unverified payment webhook.

These remain zero-tolerance correctness/security invariants.

### 21.1 Budget exhaustion response

When an SLO budget is consumed faster than the approved policy:
1. declare/record the service reliability issue;
2. identify affected capability and release/dependency correlation;
3. prioritize reliability work over non-critical feature work under the agreed policy;
4. stop risky rollout or reduce non-essential workload if safe;
5. track recovery and verify the user journey;
6. review budget policy and capacity assumptions after recovery.

Do not automatically freeze all deployments if the change is an urgent security fix; use the approved emergency release path.

## 22. Dashboard layout and access policy

Create focused dashboards with role-appropriate data:

| Dashboard | Contents | Audience |
|---|---|---|
| Service overview | capability health, active incidents, deployments, SLO burn | Engineering leadership/on-call |
| Web/API | routes, latency, status, runtime saturation, dependencies | Web/API on-call |
| Database | pool, connections, locks, slow query fingerprints, storage, backups | DB/Infrastructure |
| Worker/queues | lane depth/age, throughput, retries, dead letters, process health | Worker/Infrastructure |
| Billing/finance | invoice occurrence status, payment unknowns, allocations, refund/settlement drift, ledger invariant status | Payments + Finance with scoped access |
| Security/privacy | auth abuse, access denials, privileged activity, file access, signature anomalies | Security/governance |
| Storage/data lifecycle | upload quarantine, scan, delete/hold tasks, object health | Storage/privacy |
| Release health | source SHA, web/worker versions, migration state, smoke checks | Release owner/on-call |

Dashboards:
- use aggregate data by default;
- require explicit authorization for customer-level drill-down;
- never show raw phone/email, identity documents, full provider payloads, secrets or signed URL query strings;
- log sensitive dashboard exports and privileged drill-down where required;
- do not share organization-private dashboards with another customer or public users.

## 23. On-call acknowledgement and escalation lifecycle

An alert follows this operational lifecycle:

~~~text
Normal
  -> Firing
  -> Routed
  -> Acknowledged
  -> Investigating
  -> Mitigated
  -> Resolved
  -> Reviewed / Tuned

Firing but not acknowledged
  -> Escalated to secondary owner
  -> Incident Commander / domain lead
~~~

Operational policy:
1. alert notification includes severity, owner, concise symptom, current value/window, customer impact question and runbook;
2. receiver acknowledges ownership, not necessarily incident resolution;
3. if no acknowledgement within the approved response target, notify secondary;
4. if unresolved or scope increases, engage Incident Commander and relevant domain leads;
5. security/privacy events use restricted incident channel and preserve evidence;
6. finance/ledger events involve Finance Operations; do not ask an engineer to unilaterally approve accounting correction;
7. record all major actions, decisions and timestamps in the incident timeline;
8. close only after recovery condition and data/business correctness are verified;
9. create post-incident actions for noisy/missed/ineffective alerts.

Response/acknowledgement targets must be approved based on actual staffing and contractual obligations. Do not publish an on-call SLA the team cannot meet.

## 24. Maintenance windows, silence and suppression

Silences are controls against noise, not controls for hiding risk.

Permitted use:
- approved planned maintenance with exact service/environment, start/end, owner and change/incident reference;
- known non-production synthetic check maintenance;
- a reviewed temporary suppression for an alert proven to be noisy while the underlying issue is tracked.

Rules:
- every silence has expiry and owner;
- production security and financial invariant alerts cannot be silenced by broad environment/service wildcard;
- route-level availability silence must not suppress payment/ledger correctness alerts;
- a deployment maintenance window does not suppress migration failure or data integrity alarms;
- silence should suppress notification only where possible, not stop event collection;
- auto-expire silences and review those repeatedly extended;
- document the reason in the change/incident record.

When many alerts fire due to one cause, group/suppress duplicate symptom pages but preserve the primary incident and invariant evidence.

## 25. Alert testing and validation

Every alert rule must be tested before production enablement and after major query/threshold changes.

### 25.1 Rule tests

- normal data does not fire;
- threshold-crossing data fires within the intended window;
- recovery data resolves the alert;
- low-volume/zero-volume behavior is correct;
- missing telemetry is distinguishable from healthy zero;
- grouping and dedup work as expected;
- labels remain bounded and do not contain PII;
- notification route reaches the expected test receiver;
- runbook/dashboard links are valid;
- silence behavior does not mute forbidden alert classes.

### 25.2 Safe simulation examples

- use synthetic API errors on a non-production route/environment;
- use a test PostgreSQL service with controlled connection saturation;
- enqueue a harmless test job with a short test-only deadline;
- create a test-only webhook signature failure;
- use a fake provider to create a simulated unknown-payment event—never a real charge;
- seed test-only dead-letter entries;
- create a test upload held in quarantine;
- use a dedicated synthetic backup artifact to test verification failure;
- simulate a deployment marker regression in staging.

Do not deliberately corrupt the production ledger, expose a real tenant document, disable production backup, exhaust live database connections or charge a real payment method to test alerting.

### 25.3 Alert pipeline test

Test alert delivery itself:
- monitoring provider unavailable;
- notification channel unavailable;
- escalation to secondary;
- duplicate alert grouping;
- telemetry delay/out-of-order signals;
- clock skew/timezone conversion;
- on-call schedule gap.

Alert pipeline health must be monitored independently. For critical incidents, maintain an alternate escalation route that does not depend on the same failed telemetry/notification path.

## 26. Missing telemetry and silent monitoring failure

No data is not zero and is not healthy.

Monitor:
- expected heartbeat absence for web/worker;
- missing scrape/export intervals;
- exporter send failures and dropped telemetry;
- Sentry/trace ingestion errors where measurable;
- dashboard query failures;
- alert evaluation errors;
- notification delivery failures;
- backup/restore monitor heartbeat.

Critical alert channels should have a synthetic test signal or periodic delivery verification. If the monitoring vendor is down, application business operations should continue unless the telemetry itself is part of a required compliance/approval control; the team must use the alternate incident channel.

## 27. Privacy, security and retention for alert data

Alert events may contain request IDs, operation IDs, resource references and traces that can be linked to a person or organization. Apply:
- field allow-lists;
- redaction before exporter/alert manager;
- bounded labels;
- least-privilege dashboard and alert access;
- restricted incident channels for security/privacy alerts;
- approved retention and deletion;
- access/export audit for sensitive drill-down;
- synthetic data in alert rule tests.

Never include:
- passwords, OTPs, session cookies/tokens, API keys or webhook secrets;
- payment instrument data or full gateway request/response payloads;
- identity documents or agreement contents;
- raw signed URLs or storage credentials;
- unrestricted personal contact details;
- unredacted SQL parameters or provider exception messages.

## 28. Alert-to-runbook catalogue

| Alert family | Primary runbook |
|---|---|
| API availability, latency, runtime crashes | Incident Runbook J and relevant service runbook |
| PostgreSQL unavailable, saturation, locks or corruption | Incident Runbook C |
| Redis, queue age, worker heartbeat or dead-letter | Incident Runbook D |
| Invoice occurrence missed/duplicate | Incident Runbook D plus billing domain owner |
| Payment unknown, provider timeout or duplicate charge | Incident Runbook A and I |
| Refund unknown or excess refund risk | Incident Runbook A and I |
| Webhook signature, inbox lag or missing provider event | Incident Runbook B |
| OTP/SMS/email outage or abuse | Incident Runbook E |
| Cross-organization access or document leakage | Incident Runbook G |
| Compromised session, secret or privileged identity | Incident Runbook H |
| Private file access, malware scanner or storage outage | Incident Runbook F |
| Wrong-recipient or duplicate notification | Incident Runbook K |
| Deletion/legal hold/purge failure | Incident Runbook L |
| Backup/PITR/restore readiness failure | Incident Runbook M |
| Admin/support access anomaly | Incident Runbook N |
| Deployment/migration/worker compatibility | Incident Runbook J |

The alert rule should link to the exact anchor in INCIDENT-RUNBOOKS.md after the anchor is verified. Do not publish dead links or invent anchor IDs.

## 29. Alert review and operational metrics

Review monthly during early launch and at an approved cadence thereafter:
- number of pages/tickets by alert and severity;
- actionable page rate;
- false-positive rate;
- missed incidents discovered by support/customer reports;
- acknowledgement and mitigation time;
- recovery time by capability;
- repeat incidents and common root causes;
- alerts with missing/incorrect owner or runbook;
- suppressed/silenced duration and extension count;
- telemetry gaps and alert delivery failures;
- alert query cost/cardinality;
- SLO burn and customer impact;
- payment unknown age and reconciliation exception ageing.

An alert that fires repeatedly without a useful action must be redesigned, downgraded or removed with review. Do not simply increase the threshold to make noise disappear.

## 30. Ownership, implementation sequence and open decisions

### 30.1 Ownership

| Workstream | Owner |
|---|---|
| Alert platform and rule-as-code | Observability/Infrastructure owner |
| Web/API signals | Web/Backend on-call |
| PostgreSQL and Redis | Database/Infrastructure owner |
| Worker and recurring billing | Worker/Backend owner |
| Payment/refund/ledger | Payments engineer and Finance Operations |
| Security/privacy alerts | Security lead and Platform Governance |
| File/storage/data lifecycle | Storage owner and Privacy owner |
| Incident declaration/escalation | Incident Commander/on-call lead |
| Alert quality review | Service owner with observability owner |

A small team may combine roles, but Finance approval, security review and privileged access separation remain governed by ADMIN-GOVERNANCE.md.

### 30.2 Implementation sequence

1. Confirm telemetry provider and the canonical event/metric schema in OBSERVABILITY.md.
2. Confirm on-call ownership, severity mapping and alternate escalation channel.
3. Create a version-controlled alert catalogue/rules directory with review ownership.
4. Implement T0/T1 service heartbeat, web/API availability and database/worker health rules.
5. Add critical financial invariant and unknown-payment alerts backed by authoritative PostgreSQL/provider reconciliation signals.
6. Add webhook, queue, recurring invoice, file scanning and data lifecycle alerts.
7. Add authentication, cross-tenant, privilege and secret anomaly signals.
8. Build role-scoped dashboards and runbook links.
9. Test rules, grouping, silences, routing, recovery and alternate alert channel in staging.
10. Run an alert tabletop and record response gaps.
11. Enable production routing gradually; verify acknowledgement and escalation paths.
12. Review false positives/missed incidents and calibrate thresholds after real traffic.

Do not turn on every draft rule as a page before validating volume, cardinality, ownership and response readiness.

### 30.3 Open decisions requiring approval

| ID | Decision | Owner/input |
|---|---|---|
| MON-OD-01 | Select monitoring/alert manager and rule-as-code format | Infrastructure/Engineering |
| MON-OD-02 | Select paging/on-call notification provider and alternate channel | Engineering/Ops |
| MON-OD-03 | Assign named primary/secondary on-call owners | Engineering leadership |
| MON-OD-04 | Approve acknowledgement/escalation targets per severity | Product/Ops |
| MON-OD-05 | Approve capability SLOs and burn-rate windows | Service owners |
| MON-OD-06 | Approve payment unknown/manual-review age windows | Payments/Finance |
| MON-OD-07 | Approve billing, webhook, queue and deletion deadlines | Domain owners |
| MON-OD-08 | Approve capacity thresholds and database/Redis limits | Infrastructure |
| MON-OD-09 | Approve privacy scope, retention and dashboard permissions | Security/Privacy |
| MON-OD-10 | Approve alert maintenance/silence permissions | Security/Ops |
| MON-OD-11 | Decide critical-alert alternate path and delivery heartbeat | Operations |
| MON-OD-12 | Define alert review and drill cadence | Incident Commander/Service owners |

### 30.4 Definition of done

An alert family is ready only when:
- metric/event source is implemented and validated;
- query/threshold/window has a documented rationale;
- alert was tested for firing and recovery;
- owner and backup escalation are assigned;
- runbook and dashboard links work;
- PII/secret redaction is tested;
- suppression/grouping behavior is safe;
- the operational team has rehearsed the response;
- the signal does not depend on an untrusted or non-authoritative client claim.

---

## 31. Cross-document consistency

- OBSERVABILITY.md owns telemetry data model, SLI/SLO calculation, instrumentation and general alert design.
- INCIDENT-RUNBOOKS.md owns declaration, containment, detailed response and closure.
- PAYMENT-RESILIENCE-AND-RECOVERY.md owns unknown financial outcomes and reconciliation.
- BACKGROUND-JOBS.md owns worker lifecycle, retry and dead-letter semantics.
- DEPLOYMENT.md owns release health, migration and rollback gates.
- SECURITY.md owns threat model and security response requirements.
- AUDIT-LOGGING.md owns durable attributable evidence.
- DATA-LIFECYCLE.md owns retention, deletion and legal holds.
- TESTING.md owns deterministic alert simulation and operational recovery exercises.

If a threshold or workflow changes, update the alert rule, owner dashboard, runbook and relevant SLO/incident document together.

**Operational rule:** An alert is useful only when it detects a meaningful risk, reaches someone accountable, points to a safe action, and can be proven to recover. A dashboard full of red indicators without ownership is not monitoring maturity.
