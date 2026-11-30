# Nestora — Incident Response and Operational Runbooks

**Status:** Target operational playbook; alert thresholds, on-call assignments and customer commitments require approval  
**Product:** Nestora — India-first rental property management SaaS with integrated rental marketplace  
**Runtime:** Next.js App Router / TypeScript strict · PostgreSQL / Prisma · Redis-backed queue · separate TypeScript worker · private S3-compatible storage  
**Initial payment provider:** Razorpay behind a provider adapter  
**Security model:** Separate platform and organization control planes  
**Related specifications:** PRD, ARCHITECTURE, DEPLOYMENT, SECURITY, AUTHENTICATION, AUTHORIZATION, ROLE-PERMISSIONS-MATRIX, ADMIN-GOVERNANCE, AUDIT-LOGGING, DATA-LIFECYCLE, OBSERVABILITY, BACKUP-AND-DISASTER-RECOVERY, DATABASE-MIGRATIONS, BACKGROUND-JOBS, WEBHOOKS-AND-IDEMPOTENCY, PAYMENT-INTEGRATION, PAYMENT-RESILIENCE-AND-RECOVERY, FILE-STORAGE, NOTIFICATIONS, FINANCIAL-DOMAIN, TESTING, LEGAL-AND-COMPLIANCE-CHECKLIST

> This document defines operational procedures to implement and rehearse. It is not evidence that 24/7 on-call, alerting, an incident-management platform, alternate provider, or any recovery infrastructure is already deployed. Response targets, severity thresholds, statutory notification requirements and escalation contacts must be approved before production.

---

## 0.1 Statutory and contractual notification decisions

Use `LEGAL-AND-COMPLIANCE-CHECKLIST.md` for the current legal-source register and notification applicability framework. For each incident, the Legal/Privacy owner must assess CERT-In, DPDP (including commencement), RBI/payment-provider, consumer, contractual and law-enforcement triggers independently. Preserve the decision and source version. A single regulator/customer notification must not be assumed to satisfy another regime.

## 1. Purpose

Nestora must respond consistently when infrastructure, application code, integrations, data, security controls or human processes fail.

A production incident is not considered resolved merely because a page loads or an alert clears. The response must establish:
- what happened and when;
- which environments, organizations, users, properties, documents and financial workflows were affected;
- whether data was lost, exposed, duplicated, corrupted or delayed;
- what was done to contain the impact;
- whether the authoritative business state is correct;
- whether external providers performed an action;
- whether recovery introduced duplicates or re-exposed deleted data;
- who approved restoration of service;
- what customers and stakeholders need to know;
- which tests, controls and documentation must change to prevent recurrence.

The goal is safe recovery and transparent accountability, not blame-free dismissal of evidence or promises that incidents will never happen.

## 2. Operating principles

1. **Protect people, money and private data first.** Service availability is not more important than preventing duplicate charges, unauthorized disclosure or corrupted tenancy/financial records.
2. **Declare early.** A suspected serious event should be managed as an incident while facts are gathered; do not wait for perfect certainty.
3. **Contain before repairing.** Stop ongoing harm before attempting complex recovery.
4. **Preserve evidence.** Do not delete logs, provider references, snapshots, affected objects or audit data during response.
5. **One incident commander.** A named person coordinates; specialists execute within assigned responsibilities.
6. **Use one timeline and one source of updates.** Record UTC times, decisions, evidence, owners and next actions.
7. **Do not assume external effects can be rolled back.** Gateway charges, refunds, SMS/email and object-storage operations are independent effects.
8. **Unknown is a valid state.** A payment, refund, webhook, storage delete or provider send with ambiguous outcome must be reconciled, not guessed.
9. **No destructive fix without approval.** Data repair, bulk changes, restore, secret rotation, retention overrides and ledger corrections require documented scope and approval.
10. **Re-open gradually.** Restore read-only service, non-financial work and financial mutation in controlled stages.
11. **Audit high-risk actions.** Privileged access, support access, exports, customer-data access, recovery, financial correction and permission changes must be attributable.
12. **Learn and update.** Every material incident produces corrective actions, regression tests and updated runbooks.

## 3. What qualifies as an incident

Examples include:
- public or private application outage;
- database unavailability, corruption, accidental deletion or migration failure;
- Redis loss, queue backlog or repeated worker failure;
- payment provider outage, duplicate charge, missing payment or refund mismatch;
- verified webhook failure or unauthenticated event reaching a sensitive handler;
- tenant/organization isolation failure;
- private document exposure, suspicious signed URL or unauthorized export;
- compromised administrator, API key, session, webhook secret or storage credential;
- wrong rent invoice, duplicate invoice, incorrect allocation or unbalanced ledger;
- OTP delivery/verification abuse or inability to sign in;
- personal-data loss, unauthorized disclosure or deletion failure;
- backup failure, restore failure or data reintroduced after deletion;
- deployment defect causing unsafe business state;
- third-party provider event that materially affects customer data or money.

A routine user support request or isolated validation error is not necessarily a production incident. Repeated or systemic occurrences may be.

## 4. Incident severity and declaration

Use severity to coordinate response, not to minimize scope. The thresholds below are qualitative starting definitions. Numeric alert thresholds and response targets must be set from actual service objectives, traffic, risk appetite and legal obligations.

| Severity | Description | Examples | Expected coordination |
|---|---|---|---|
| SEV-1 Critical | Ongoing or credible large-scale harm, major security/privacy incident, broad outage, or financial integrity at risk | Cross-organization data exposure; widespread duplicate charges; ledger corruption; production credentials compromised; core service unavailable with no safe workaround | Immediate incident commander, relevant technical/security/finance leads, executive escalation and customer/legal review |
| SEV-2 High | Significant customer/workflow impact or contained but material security/financial risk | Gateway unavailable; payment confirmation backlog; OTP outage; document service unavailable for many users; serious worker backlog | Incident commander and domain lead; regular updates and documented mitigation |
| SEV-3 Moderate | Limited impact, workaround exists, no evidence of broad sensitive-data or financial corruption | One integration degraded; isolated export failures; partial notification delay | Owning team lead, incident record and tracked resolution |
| SEV-4 Low | Minor operational degradation with negligible customer/business impact | Non-critical dashboard metric delay; cosmetic admin issue | Normal engineering queue unless risk increases |

### 4.1 Severity escalation rules

Escalate immediately when:
- personal data may have been exposed outside its intended scope;
- money may have been charged/refunded incorrectly or balances are unreliable;
- one organization can see another organization's resources;
- platform admin/support privileges may be compromised;
- immutable audit evidence is missing or appears altered;
- a restore or deletion operation may have destroyed evidence;
- the blast radius is unknown and could include multiple organizations.

Downgrade only after evidence supports reduced impact and the incident commander records the reason. Do not downgrade just because user traffic is temporarily stopped.

### 4.2 Incident declaration fields

Every incident record needs:
- incident ID and severity;
- short neutral title;
- declaration time (UTC);
- reporter and incident commander;
- affected service/environment;
- suspected start time and detection source;
- initial scope and confidence;
- customer/organization impact if known;
- security/financial/privacy flags;
- current containment;
- next update time;
- incident channel/record reference;
- linked tickets, traces, alerts, audit events and provider references.

## 5. Roles and decision rights

| Role | Main responsibility | Must not do |
|---|---|---|
| Incident Commander (IC) | Declare severity, assign work, coordinate timeline, approve operational phase changes | Perform every specialist task or bypass required approvals |
| Technical Lead | Diagnose application/system behavior and coordinate engineering work | Make unreviewed destructive production changes |
| Database/Recovery Lead | PostgreSQL diagnosis, PITR/restore, data validation, migrations | Unilaterally approve their own production recovery |
| Finance/Reconciliation Lead | Provider evidence, payment/refund/settlement matching, ledger sign-off | Infer money movement from UI or notification status |
| Security/Privacy Lead | Containment, access revocation, evidence, privacy assessment and legal escalation | Promise a statutory outcome without the responsible legal owner |
| Infrastructure Lead | Vercel, DNS, database, Redis, storage, network and secrets | Share production secrets in incident chat |
| Product/Support Lead | Customer impact, workarounds, support scripts and updates | Disclose another tenant/organization's data |
| Communications Owner | Status page, customer/admin/provider communications and update cadence | Speculate or claim unverified recovery |
| Independent Approver | Approve high-impact restoration, financial release, privileged access or destructive action | Approve own execution where separation is required |

One person may cover multiple roles in a small initial team, but the same person should not be sole executor and approver for high-risk restore, financial correction, privileged grant or evidence deletion.

### 5.1 Escalation contacts

Maintain a private, access-controlled contact register containing:
- primary and backup on-call;
- incident commander rotation;
- database and infrastructure provider escalation;
- Razorpay merchant/provider support contacts;
- storage/KMS support contacts;
- transactional email and SMS support;
- security/privacy/legal contact;
- finance decision-maker;
- DNS/domain and Vercel account recovery contacts.

Do not place personal phone numbers, secret recovery codes or passwords in this public repository document.

## 6. First response checklist

Use this checklist for every production incident.

1. **Acknowledge and declare.** Create the incident record and assign the IC.
2. **Confirm environment.** Production, staging or development; verify account/project/region before touching resources.
3. **Identify symptoms.** Use metrics, logs, traces, support reports, provider dashboards and audit events.
4. **Set severity and flags.** Availability, financial, privacy, security, data integrity and legal concerns.
5. **Contain ongoing harm.** Pause affected jobs, disable dangerous endpoint/feature, restrict access, or place affected workflows read-only.
6. **Preserve evidence.** Save trace/request IDs, timestamps, relevant provider references, database snapshots/logs and audit ranges.
7. **Set owners.** Assign technical diagnosis, customer impact, finance/security review and communication.
8. **Create a timeline.** Record every decision, command/change, approver and result in UTC.
9. **Choose a safe mitigation.** Prefer reversible feature flags, traffic shaping, read-only mode or queue pause over destructive data changes.
10. **Validate before reopening.** Use the runbook-specific acceptance gates.
11. **Communicate verified facts.** Separate confirmed facts, unknowns and next update time.
12. **Close with actions.** Root cause, impact, recovery evidence, regressions, owners and deadlines.

## 7. Containment options and safety boundaries

Prefer the least disruptive safe action.

| Control | Use when | Safeguard |
|---|---|---|
| Read-only mode | Writes may corrupt data or financial state | Keep reads permission-scoped; communicate that actions cannot be completed |
| Pause worker group | A job class repeats incorrect effects | Keep PostgreSQL durable intent; do not delete queue/outbox records |
| Disable schedule | Recurring invoice or reminder run may duplicate | Record last successful occurrence and resume point |
| Disable one provider adapter | Provider is unhealthy or credential compromised | Preserve local attempts; reconcile ambiguous external outcomes |
| Rate-limit/throttle | Abuse, queue pressure or provider 429 | Do not block legitimate critical flows unnecessarily |
| Revoke session/credential | Account or secret compromise suspected | Capture evidence and audit revocation |
| Disable signed downloads | Private object disclosure suspected | Preserve object and logs; invalidate or expire existing URLs where supported |
| Block affected organization/resource | Confirmed tenant boundary or moderation problem | Scope tightly and preserve access to unrelated records |
| Roll back application | Reversible code regression and schema compatibility known | Verify rollback compatibility with deployed migrations |
| Restore database | Corruption or loss requires recovery | Use BACKUP-AND-DISASTER-RECOVERY.md; do not restore as a routine code rollback |

Never:
- delete inbox/outbox/idempotency records to clear a queue;
- mark an unknown payment failed to unblock the UI;
- ask tenants to retry a payment before duplicate-charge risk is checked;
- edit a posted ledger entry in place;
- bulk-delete customer files while investigating exposure;
- disable audit controls to make a failing operation succeed;
- run an unreviewed database query across all organizations;
- post credentials, OTPs, payment payloads or private documents in incident chat.

## 8. Common incident record and timeline template

Capture a consistent timeline:

| Field | Example content |
|---|---|
| Timestamp | UTC timestamp |
| Event | Alert, customer report, mitigation, deploy, query, provider response |
| Actor | Named operator/system identity |
| Action/decision | What changed or was decided |
| Scope | Service, environment, organization/resource references |
| Evidence | Request ID, trace ID, job ID, provider event/reference, audit event ID |
| Result | Verified result or unresolved |
| Approval | Approver and approval reference |
| Next action | Owner and due time |

Incident notes must avoid raw PII and secrets. Use opaque identifiers and restricted evidence links. Preserve separate private evidence where sensitive source material is necessary.

## 9. Runbook A — Payment gateway outage or degraded provider

**Triggers**
- elevated provider timeouts/5xx/429;
- inability to create orders or query payment status;
- provider dashboard reports service degradation;
- payment completion or webhook processing becomes delayed;
- customer reports of pending/unknown payment outcomes.

**Risks**
- duplicate charges from unsafe retry;
- tenant sees an incorrect outstanding balance;
- a payment is captured but not recorded locally;
- stale payment orders remain open;
- refund/settlement reconciliation backlog.

**Immediate response**
1. Declare severity based on affected payment volume, duration and evidence of financial impact.
2. Check provider status/dashboard and merchant account configuration.
3. Separate failures by operation: order creation, checkout/capture, webhook, status query, refund, settlement.
4. Record affected time window and provider/account identity.
5. Stop aggressive retries and avoid creating a second payment attempt for the same intent.
6. Keep attempts with ambiguous outcome in `unknown`/reconciliation state.
7. Display clear “Payment status is being confirmed” messaging; do not say failed without evidence.
8. If the provider is broadly unavailable, put online payment initiation into a controlled unavailable state while preserving invoice viewing and allowed offline processes.
9. Preserve merchant/provider references, request IDs and webhook event IDs.

**Diagnosis**
- provider incident versus Nestora network/credential/configuration issue;
- invalid merchant key/webhook secret or account restrictions;
- request rate limiting;
- signature verification failures;
- database commit failures after provider success;
- callback delivery delay or webhook route outage;
- recent deployment or environment mismatch.

**Recovery**
1. Verify provider health with a controlled non-customer test, preferably sandbox first.
2. Query provider state for affected payment attempts using original references.
3. Reconcile every ambiguous attempt before enabling new attempts/retries.
4. Recover missing local confirmations through the idempotent payment-finalization use case.
5. Verify allocations and ledger postings.
6. Re-enable new payment attempts gradually.
7. Keep reconciliation exception queue open until all affected attempts are resolved.

**Do not**
- create a replacement order simply because the first create-order request timed out;
- issue a receipt from a browser redirect;
- mutate invoice balance to hide an uncertain payment;
- refund a payment based only on a customer screenshot;
- retry a refund with a new identity before checking provider state.

**Exit criteria**
- provider operation health is stable;
- affected attempts are categorized as confirmed, failed, unknown or exception;
- no unsafe duplicate order/charge retry is queued;
- payment allocations and journals reconcile;
- finance approves resumption of the affected payment operation.

## 10. Runbook B — Delayed, missing, duplicated or invalid webhook

**Triggers**
- webhook inbox age increases;
- provider shows delivery attempts but Nestora has no matching inbox event;
- signature verification failures spike;
- duplicate/out-of-order callbacks produce processing errors;
- payment/refund state remains unknown despite provider evidence.

**Immediate response**
1. Separate callback receipt failure from event-processing failure.
2. Preserve provider event ID, event type, provider account, signature verification result and receipt time.
3. Check edge/API route status, raw body handling, body-size limits and secret configuration.
4. Verify provider callback settings and event subscription.
5. Do not weaken signature verification or accept unsigned requests as a workaround.
6. If the callback is verified and durably stored but worker processing is delayed, keep it in the inbox and restore worker capacity.
7. If provider proves a successful event but webhook delivery is missing, use trusted provider lookup/reconciliation and re-ingest with original provider identity.

**Diagnosis**
- route 4xx/5xx or timeout;
- incorrect raw-body parsing;
- wrong environment secret;
- secret rotated on one side only;
- provider/account endpoint mismatch;
- inbox unique-constraint conflict;
- worker schema-version incompatibility;
- database unavailable before durable inbox commit.

**Recovery**
1. Restore endpoint availability or correct secret with approved change.
2. Request provider redelivery where supported.
3. Persist event to durable inbox before acknowledging.
4. Process asynchronously with idempotent consumer.
5. Reconcile payment/refund/order state against provider API/report.
6. Replay only event IDs known to be missing or safe to reprocess.
7. Monitor unmatched, duplicate and dead-lettered callbacks.

**Do not**
- accept an unverified callback to reduce queue age;
- delete deduplication rows;
- replay every historical event without state checks;
- infer capture from a callback body before signature and amount/order validation.

**Exit criteria**
- callback signatures validate;
- durable inbox age returns to approved threshold;
- duplicate events do not produce duplicate money effects;
- provider and local financial status match or have owned exceptions.

## 11. Runbook C — PostgreSQL outage, saturation or data corruption

**Triggers**
- database connection failures/timeouts;
- pool saturation, lock contention or replication/failover alert;
- failed writes or elevated transaction rollback;
- corruption, accidental deletion or destructive migration suspected.

**Immediate response**
1. Confirm the affected database, environment and provider/project.
2. Check provider status, connection health, pool usage, CPU/memory/storage, locks, slow queries and recent migration/deploy.
3. If writes may worsen corruption, place affected app functions read-only and pause financial mutation workers/schedulers.
4. Preserve DB logs, query IDs, deployment SHA, migration record and timeline.
5. Do not run improvised repair SQL against production until scope and backup are known.

**For saturation without corruption**
- identify connection leaks, long transactions, N+1 bursts and worker concurrency;
- throttle non-critical queries/jobs;
- scale within provider limits where appropriate;
- terminate sessions only with reviewed ownership/impact;
- keep migration and analytics workloads separate from user traffic;
- monitor DB connection pool and lock wait recovery.

**For corruption/deletion**
1. Follow BACKUP-AND-DISASTER-RECOVERY.md.
2. Select a known-good PITR point.
3. restore into isolation;
4. validate migrations, constraints and financial invariants;
5. replay later deletion tombstones/legal holds;
6. reconcile gateway and provider side effects;
7. obtain independent approval before promotion.

**Exit criteria**
- transaction success and latency stable;
- connection pool and locks within approved limits;
- data invariants and migrations verified;
- no unresolved corruption;
- financial/tenant boundary checks pass;
- restore or failover decision documented.

## 12. Runbook D — Redis outage, queue backlog or worker failure

**Triggers**
- Redis unavailable or connection errors;
- oldest job age rises;
- outbox remains unpublished;
- lease recovery/dead-letter count spikes;
- workers repeatedly crash, stall or duplicate attempts.

**Immediate response**
1. Determine whether PostgreSQL is healthy and whether durable inbox/outbox/job rows are safe.
2. Pause affected worker groups if repeated execution may cause harm.
3. Keep business writes enabled only where synchronous domain state remains safe.
4. Avoid deleting queue keys or clearing the namespace until evidence and recovery plan are captured.
5. Separate financial, security/OTP, retention/deletion, notification and low-priority export queues.

**Diagnosis**
- Redis outage/memory eviction;
- invalid queue credentials/TLS;
- worker release mismatch;
- unhandled exception or poison job;
- database pool pressure;
- expired lease or concurrency race;
- provider rate limiting;
- scheduler duplicate occurrence.

**Recovery**
1. Restore Redis or provision a clean namespace.
2. inspect durable PostgreSQL outbox/inbox and operation ledger.
3. identify jobs pending, leased, completed, retryable, unknown and dead-lettered.
4. republish eligible jobs with original stable IDs/idempotency keys.
5. ensure old Redis entries cannot duplicate the rebuilt jobs.
6. start non-financial low-risk worker group and verify health.
7. start high-priority security and financial queues according to their domain gates.
8. verify recurring invoice occurrence IDs and prior commit status before resuming scheduler.
9. drain backlog with bounded concurrency and rate limits.

**Exit criteria**
- oldest job age and queue backlog are within approved bounds;
- outbox/inbox records are progressing;
- no unexplained repeated job effect;
- financial jobs pass reconciliation checks;
- dead-letter items have owners and explicit replay/closure decisions.

## 13. Runbook E — OTP, SMS or email provider failure / abuse

**Triggers**
- OTP send failures, delivery delays or verification drop;
- provider authentication/rate-limit errors;
- unusual destination volume/SMS pumping signals;
- password reset or account verification unavailable;
- email bounce/complaint spike or compromised sending credential.

**Immediate response**
1. Identify whether the fault is Nestora, provider, destination formatting, DLT/template/sender configuration or carrier delivery.
2. Preserve request/challenge IDs and masked destinations only.
3. Apply rate limits and abuse controls; do not relax limits globally to improve conversion.
4. Keep authentication responses generic to avoid account enumeration.
5. Do not expose OTP values to support staff or logs.
6. For suspected SMS pumping, throttle destination/IP/device/account patterns and escalate provider fraud controls.
7. If one provider is unavailable, use another only if approved and if the verification policy safely supports it.

**Recovery**
- verify sender IDs, approved templates, DLT configuration and provider credentials;
- test with controlled internal destination;
- classify timeout as potentially delivered/unknown;
- maintain challenge expiry and single-use policy;
- do not invalidate a possibly delivered OTP purely because provider response timed out;
- restore send volume gradually and monitor abuse/verification success.

**Exit criteria**
- provider acceptance/delivery signals recover;
- security limits remain active;
- no OTP secrets leaked;
- ambiguous sends are reconciled under VERIFICATION-FLOWS.md;
- authentication success and abuse metrics return to approved ranges.

## 14. Runbook F — Private file/document storage outage or exposure

**Triggers**
- S3/provider outage or elevated transfer errors;
- checksums or object/database metadata mismatch;
- suspicious signed URL access or public bucket/ACL;
- tenant document or rental agreement accessible outside authorized scope;
- malware scanner or quarantine workflow failure.

**Immediate response**
1. Classify the event as availability, integrity or confidentiality (or multiple).
2. For exposure, disable new signed URL issuance/public object access for affected category/bucket/resource.
3. Revoke credentials/keys or bucket policy where compromise is suspected.
4. Preserve object access logs, version IDs, storage key references, signed-access issuance audit and CDN logs.
5. Do not bulk-delete exposed objects; preserve evidence and legal-hold state.
6. Identify exact organization/resource/object scope and whether objects were actually retrieved.

**Availability recovery**
- check provider status, DNS, permissions, KMS, upload completion and signed URL expiry;
- retry safe GET operations with bounded backoff;
- preserve upload intents and do not mark unverified uploads available;
- restore only from trusted versions and verify checksums.

**Exposure recovery**
- revoke access and invalidate CDN caches;
- inspect signed URL TTL and provider access logs;
- rotate storage credentials and update bucket policy;
- identify affected subjects/resources and notify security/privacy/legal owner;
- re-check authorization for every link and export;
- execute approved incident/notification procedures.

**Exit criteria**
- no unauthorized access path remains;
- affected objects' access and integrity are verified;
- private files remain private;
- impact assessment and evidence are preserved;
- legal/privacy owner approves customer communication and incident closure.

## 15. Runbook G — Suspected cross-organization access or tenant data exposure

<badge>Critical security incident</badge>

**Triggers**
- user can query another organization's record;
- object signed URL issued without proper scope check;
- tenant views another tenant's document or invoice;
- API/cache/query key ignores organization/user boundary;
- bulk export contains out-of-scope records.

**Immediate response**
1. Declare at least SEV-1 pending assessment.
2. Stop the affected endpoint, feature, export or file-signing path; use a feature flag/deny rule where possible.
3. Do not shut down unrelated services unless required to contain risk.
4. Revoke affected sessions/tokens and signed access as appropriate.
5. Preserve request IDs, user/organization/resource IDs, query traces, audit events, export object and access evidence in restricted storage.
6. Identify first known exposure and last known exposure time.
7. Notify security/privacy lead and incident commander immediately.
8. Do not let a support agent inspect all exposed records without an approved case/grant and evidence process.

**Investigation**
- determine whether the issue is query scoping, authorization policy, composite relationship, cache-key, search-index or storage URL failure;
- test as an affected user and as unrelated organization users in an isolated environment;
- identify requests and objects that may have returned data;
- distinguish attempted access, successful response, downloaded file and confirmed external disclosure;
- check whether the client received data in HTML, API JSON, server-rendered cache or CDN response.

**Recovery**
1. Patch and add regression tests for all affected access paths.
2. invalidate caches and CDN entries;
3. revoke affected access capabilities and sessions;
4. verify database composite FK/policy assumptions;
5. run targeted access-control tests across owner, staff, tenant, applicant and platform roles;
6. legal/privacy owner determines notification and reporting actions under law applicable at the event date;
7. retain incident-specific hold and evidence.

**Exit criteria**
- root authorization/cache/storage fault fixed;
- cross-tenant negative tests pass;
- access tokens/URLs invalidated or expired within controlled limits;
- impact and affected data subjects assessed;
- security/privacy approval to reopen endpoint.

## 16. Runbook H — Compromised credential, session, admin account or secret

**Triggers**
- suspicious privileged sign-in or MFA reset;
- API/database/storage/gateway/webhook key exposed;
- unexpected platform-admin grant or support access;
- session theft, token replay, secret in logs/Git/chat;
- unusual exports or destructive activity.

**Immediate response**
1. Declare security incident and assign security lead.
2. Preserve authentication/audit/provider/CI/CD/secret-manager logs.
3. Identify the exact credential, scope, last known safe time and systems that trust it.
4. Revoke/disable credential or session using a controlled process.
5. Rotate dependent secrets, starting with the highest-risk exposed material.
6. Remove malicious deployment/webhook endpoint or privileged grants where verified.
7. Restrict production access and require MFA/step-up for recovery operators.
8. Do not paste the exposed credential into incident notes.

**Recovery**
- inspect changes made with the credential;
- review role/grant, database, object storage, payment provider and deployment activity;
- rotate webhook secrets consistently on provider and Nestora sides;
- reissue sessions and revoke stale tokens;
- confirm no attacker-created persistence or integration remains;
- run clean deployment and credential verification;
- assess data access, data alteration, payment effects and legal notifications.

**Exit criteria**
- compromised material invalidated;
- dependent systems rotated and verified;
- unauthorized access removed;
- audit/evidence gaps assessed;
- security lead approves restored access.

## 17. Runbook I — Ledger mismatch, duplicate charge or incorrect rent balance

**Triggers**
- ledger does not balance;
- provider capture/settlement differs from Nestora;
- invoice allocation exceeds payment or duplicate allocation occurs;
- refund exceeds refundable amount;
- tenant/owner reports incorrect balance;
- duplicate invoice or recurring rent charge detected.

**Immediate response**
1. Declare financial integrity incident; severity depends on scope and money at risk.
2. Pause affected financial posting/reconciliation workers and any schedule creating duplicate invoices.
3. Mark affected records as under review using a non-destructive status/exception mechanism.
4. Preserve payment attempt IDs, provider refs, invoice IDs, allocation IDs, journal IDs, webhook events and settlement references.
5. Prevent new customer payment retry if an existing provider outcome is uncertain.
6. Notify finance lead; establish affected organization/time/amount scope.

**Diagnosis**
- duplicate external capture vs duplicate local payment;
- repeated webhook/finalizer;
- idempotency scope or uniqueness defect;
- allocation/partial-payment race;
- missing ledger posting after restored or failed transaction;
- incorrect offline payment entry;
- refund state ambiguity;
- settlement fee/tax/date mismatch;
- schedule occurrence/invoice uniqueness defect.

**Recovery**
1. Query trusted provider records and settlement reports.
2. reconstruct a timeline from durable inbox, idempotency, application and audit records.
3. confirm actual money movement and local business effect separately.
4. compute correct invoice/payment/allocation/deposit/ledger state.
5. correct using approved reversal, adjustment or reallocation workflow—not direct deletion/edit of posted rows.
6. preserve source and correction references.
7. notify tenant/owner with verified facts where appropriate.
8. run ledger balance, allocation cap, refund cap and invoice balance invariants.
9. obtain finance approval before resuming affected workers.

**Exit criteria**
- every affected payment/refund is in a known state or owned exception;
- no duplicate financial effect remains unaccounted;
- journals balance and reference correct sources;
- invoice and deposit balances reconcile;
- affected users receive approved correction communication;
- regression and concurrency tests pass.

## 18. Runbook J — Deployment, application regression or migration failure

**Triggers**
- error/latency spike after deployment;
- authentication, API or dashboard routes fail;
- new build crashes at runtime;
- database migration is blocked or partially applied;
- worker and web release are schema-incompatible;
- financial or tenant behavior changes unexpectedly.

**Immediate response**
1. Stop rollout and identify exact commit, deployment ID, environment, migration and feature flags.
2. Check whether schema changes have already been applied.
3. disable affected feature if a safe flag exists.
4. preserve logs and deployment/build output.
5. determine if application rollback is compatible with current schema.
6. avoid automatic database restore for a code-only regression.

**Recovery**
- if code-only and schema compatible, roll back to known-good release;
- if migration is additive/expand, deploy compatible code and complete forward repair;
- if destructive/partial migration, follow DATABASE-MIGRATIONS.md recovery strategy and use an isolated restore only if required;
- align web and worker versions with event/schema compatibility;
- validate auth, payments, organization isolation, file access and core rental workflows;
- roll out gradually and monitor.

**Exit criteria**
- known-good/forward-fixed release is healthy;
- schema and code compatibility confirmed;
- migration state is recorded;
- critical smoke and authorization tests pass;
- no duplicate job/payment effect from rollout retry.

## 19. Runbook K — Notification delivery failure or incorrect message

**Triggers**
- email/SMS backlog or provider outage;
- duplicate notifications;
- stale rent reminder after payment;
- wrong tenant/member receives a message;
- sensitive data appears in subject, push preview or message body.

**Immediate response**
1. Pause the affected template, event type or channel.
2. Do not disable all notification delivery unless scope is unknown and risk requires it.
3. preserve template version, event/delivery IDs, recipient resolution facts and provider IDs.
4. suppress stale reminders after re-checking authoritative invoice state.
5. assess whether the issue is delivery availability, wrong audience, content leak or duplicate processing.

**Recovery**
- fix recipient policy/template and test;
- invalidate queued deliveries where they are still unsent and safe to cancel;
- do not assume an accepted message can be recalled;
- do not resend ambiguous OTPs/critical notices without verification policy;
- issue correction message only after approval;
- review consent/preferences and delivery status.

**Exit criteria**
- affected template/event dispatch is safe;
- recipient scoping and escaping tests pass;
- stale/duplicate queue items are resolved;
- privacy/security review completed where sensitive data was exposed.

## 20. Runbook L — Data deletion, retention or legal-hold failure

**Triggers**
- deletion job has failed or backlog is beyond policy;
- deleted data reappears after restore;
- file remains publicly accessible after deletion;
- processor has not acknowledged deletion;
- active legal hold is bypassed or has incorrect scope;
- retention worker is deleting data prematurely.

**Immediate response**
1. Pause destructive lifecycle workers for affected category/scope.
2. Preserve lifecycle request, policy version, tombstones, hold records, audit events and processor references.
3. Restrict affected data access if necessary.
4. determine whether data has been deleted, retained, exposed or restored.
5. notify privacy/legal owner for legal-hold or premature-deletion risk.

**Recovery**
- re-run scope and hold evaluation before any destructive action;
- apply missing tombstones/restrictions before re-enabling service after restore;
- retry provider deletion only with stable request identity;
- verify object versions, derivatives, exports, indexes, CDN caches and vendor copies;
- do not claim deletion complete based only on job acceptance;
- preserve exceptions and explain residual backup/processor copies under approved policy.

**Exit criteria**
- no prohibited deletion occurs;
- required deletion/restriction has propagated or has an owned, approved residual-copy exception;
- legal holds are intact;
- lifecycle status and evidence are consistent.

## 21. Runbook M — Backup failure or disaster recovery activation

**Triggers**
- backup/PITR freshness falls outside approved objective;
- restore smoke test fails;
- region/account unavailable;
- corruption, ransomware, mass deletion or provider disaster requires recovery.

**Immediate response**
1. Declare incident and assign recovery lead.
2. verify last known-good restorable point and provider status;
3. preserve evidence and avoid deleting backups;
4. classify whether this is backup pipeline degradation or active data-loss incident;
5. if active disaster, follow BACKUP-AND-DISASTER-RECOVERY.md in full.

**Recovery**
- restore isolated environment;
- validate schema, business data, financial invariants, file checksums, audit archive and keys;
- replay newer deletion tombstones/legal holds;
- reconcile provider payments/refunds/settlements;
- rebuild Redis and read models;
- require finance/security approval before production mutation resumes.

**Exit criteria**
- approved restore point and measured recovery gap recorded;
- validation checklist passes;
- external reconciliation complete or exceptions owned;
- RPO/RTO actuals recorded;
- independent production-release approval.

## 22. Runbook N — Platform administrator misuse or support access anomaly

**Triggers**
- support agent views data outside approved case/scope;
- privileged access exceeds expiry;
- Super Admin or Admin grant changes unexpectedly;
- step-up/MFA bypass suspected;
- organization suspension, moderation or global setting changed without approval.

**Immediate response**
1. Treat as security/governance incident.
2. revoke or suspend the specific platform grant/session where safe;
3. stop active support grant/impersonation-like access;
4. preserve approval, access grant, audit, case and session records;
5. preserve affected customer data without copying it into incident chat;
6. escalate to independent platform governance approver and security lead.

**Recovery**
- determine which resources were viewed or changed;
- review dual-approval and break-glass evidence;
- verify organization financial and permission state;
- reverse unauthorized mutable settings through approved audited actions;
- do not rewrite audit history or remove the original grant evidence;
- notify affected organization/privacy owner if required by contract/law;
- review administrator access and approval controls.

**Exit criteria**
- unauthorized grant/session revoked;
- all affected actions and data access scoped;
- customer impact determined;
- governance/security lead signs off;
- corrective control and access review completed.

## 23. Customer and stakeholder communications

### 23.1 Communication rules
- State only verified facts.
- Distinguish impact from suspected cause.
- Do not expose internal security details that help an attacker.
- Do not disclose another tenant's or organization's data.
- Do not promise an exact restoration time unless an approved estimate exists.
- Do not state a payment failed or succeeded without authoritative provider/local reconciliation.
- Provide a next update time and support route.
- Record all outbound incident communications and their audience.

### 23.2 Status update structure

Use this structure:
- **Current status:** investigating / identified / mitigating / recovering / monitoring / resolved.
- **Affected capability:** exact service or workflow.
- **Customer impact:** confirmed scope or “still being assessed.”
- **Safe action:** what users should or should not do.
- **Financial guidance:** do not retry payment until status is confirmed, where relevant.
- **Next update:** timestamp/timezone.
- **Support route:** approved case/helpdesk channel.

### 23.3 Internal update structure

Include:
- incident ID and severity;
- current hypothesis and confidence;
- confirmed facts;
- actions completed and their evidence;
- outstanding risks;
- decisions requiring approval;
- named owners and next checkpoint.

### 23.4 Legal and regulatory notifications

The security/privacy/legal owner must determine notification duties, recipients, required content, deadlines and evidence under the law and contracts applicable at the time of the incident. Do not hard-code an assumed statutory deadline in this document. Keep the legal applicability/commencement register current and seek qualified counsel.

## 24. Incident closure and postmortem

Do not close an incident until:
- containment is stable;
- service has passed runbook-specific acceptance gates;
- financial/provider exceptions are resolved or assigned with an owner and due date;
- privacy/security scope and notification assessment are complete;
- recovery and audit evidence is retained;
- customer communication is completed as approved;
- monitoring is stable for the agreed observation window;
- incident commander accepts residual risk.

### 24.1 Postmortem sections
1. Summary and severity.
2. Customer/organization impact.
3. Detection source and time to detect.
4. Timeline in UTC.
5. Technical and process root causes.
6. Contributing factors and missing safeguards.
7. Data/financial/security impact assessment.
8. What worked and what did not.
9. Recovery steps and measured RPO/RTO where relevant.
10. Evidence and uncertainty.
11. Corrective/preventive actions with owner and due date.
12. Regression tests/monitoring/runbook changes.
13. Follow-up review date.

Postmortems focus on systems and decisions. They must not become a way to conceal individual misconduct, evade governance or blame the person who first reported the issue.

## 25. Evidence preservation and privacy

- Store incident evidence in access-controlled systems separate from ordinary chat.
- Keep raw provider reports, database snapshots, storage access logs and forensic files only where needed.
- Record hash/checksum, acquisition time, source, operator and evidence access.
- Redact secrets and unrelated personal data.
- Apply legal holds only to defined scope.
- Keep evidence copies from accidental mutation.
- Audit access and export of incident evidence.
- Follow DATA-LIFECYCLE.md and AUDIT-LOGGING.md for retention and deletion.

Do not store passwords, OTP values, raw session tokens, API secrets, full payment credentials, full identity documents or unrestricted tenant exports in a general incident tracker.

## 26. Monitoring and alert-to-runbook mapping

Every production alert must have:
- stable alert name and severity;
- owner/on-call route;
- metric/log/trace condition;
- environment and affected dependency;
- runbook link;
- dashboard link;
- mitigation guardrails;
- escalation condition;
- customer-impact question;
- clear recovery/closure condition.

Suggested mapping:

| Alert/signal | Primary runbook |
|---|---|
| Razorpay timeout, order failure, payment unknown spike | A — Payment gateway |
| Webhook signature errors, inbox lag, missing events | B — Webhook |
| PostgreSQL unavailable, pool saturation, corruption | C — Database |
| Redis outage, queue age, dead-letter growth | D — Queue/worker |
| OTP send failure, SMS abuse, email bounce spike | E — OTP/communications |
| Storage 5xx, signed URL anomaly, checksum mismatch | F — File/storage |
| Cross-org query, tenant document leak, export scope error | G — Data exposure |
| Secret exposure, unusual admin login, session compromise | H — Credential compromise |
| Unbalanced journal, duplicate allocation, settlement mismatch | I — Financial integrity |
| Deployment error, migration failure, incompatible worker | J — Deployment |
| Wrong recipient, duplicate/stale notification | K — Notification |
| Purge failure, hold bypass, deleted record restored | L — Data lifecycle |
| Backup freshness/restore failure, region outage | M — Backup/DR |
| Unapproved support/admin activity | N — Platform governance |

## 27. Drills and readiness exercises

Before production and after material architecture/provider changes, rehearse:
- provider outage with ambiguous payment outcome;
- delayed/duplicated webhook and worker crash;
- database failover/PITR in isolation;
- Redis loss and queue reconstruction;
- OTP provider outage and SMS abuse;
- private object exposure containment;
- cross-organization access test and incident tabletop;
- compromised platform admin/API secret;
- ledger mismatch and finance sign-off;
- migration failure and safe code rollback;
- deletion/hold replay after a restore;
- administrator support access anomaly.

Each drill records:
- scenario and expected trigger;
- participants/roles;
- detection and declaration times;
- containment time;
- runbook steps completed/skipped;
- measured recovery and impact;
- decisions/approval gaps;
- evidence and follow-up actions;
- regression test or automation added.

## 28. Production readiness requirements

Do not claim on-call readiness until:
- primary/secondary owners and escalation contacts are assigned;
- every alert has an actionable runbook and dashboard;
- production access and break-glass controls are tested;
- provider accounts and support escalation paths are documented;
- read-only/worker-pause/provider-disable controls are understood and tested;
- finance and security approval gates are defined;
- backup/restore, deletion tombstone and legal-hold procedures are rehearsed;
- status communications and support scripts are approved;
- incident evidence access is controlled;
- legal notification process is maintained by qualified owner;
- incident drills produce measurable results and corrective work is closed.

## 29. Open decisions

| ID | Decision | Required owner/input |
|---|---|---|
| IR-OD-01 | On-call model, coverage hours and escalation contacts | Engineering/product |
| IR-OD-02 | Numeric severity thresholds and update cadence | Product/operations |
| IR-OD-03 | Availability/payment read-only mode and feature flags | Engineering/finance |
| IR-OD-04 | Payment incident financial approval and customer reimbursement policy | Finance/legal |
| IR-OD-05 | Provider escalation/support contacts and contracted response | Operations |
| IR-OD-06 | Customer status-page and incident communication channel | Product/support |
| IR-OD-07 | Security/privacy incident legal notification decision owner | Legal/privacy |
| IR-OD-08 | Evidence store, legal hold and access-control configuration | Security |
| IR-OD-09 | Production rollback and migration forward-fix approvers | Engineering |
| IR-OD-10 | Recovery observation windows and service release thresholds | SRE/operations |
| IR-OD-11 | Tabletop/drill cadence and incident closure authority | Product/security |
| IR-OD-12 | Cross-organization exposure containment and customer notice process | Security/legal |

Do not mark a decision complete until it has a named owner, approved policy, operational implementation and tested evidence.

## 30. Cross-document consistency

- PAYMENT-INTEGRATION and PAYMENT-RESILIENCE-AND-RECOVERY own payment state, provider evidence and compensation mechanics.
- WEBHOOKS-AND-IDEMPOTENCY owns durable inbox/outbox, deduplication and replay.
- BACKGROUND-JOBS owns queue/worker retry and lease behavior.
- DATABASE-MIGRATIONS owns migration failure and forward-fix policy.
- BACKUP-AND-DISASTER-RECOVERY owns restore point, PITR, object recovery, queue reconstruction and DR validation.
- AUDIT-LOGGING owns event evidence and privileged access history.
- DATA-LIFECYCLE owns legal holds, deletion and tombstone propagation.
- ADMIN-GOVERNANCE owns platform admin/support access and approvals.
- SECURITY owns threat controls and credential safeguards.
- OBSERVABILITY owns telemetry, dashboards and alert definitions.
- DEPLOYMENT owns release, environment and rollback operations.
- FINANCIAL-DOMAIN owns ledger and accounting invariants.

A runbook must not override a canonical domain invariant. If an incident requires an exception, record its approval, exact scope, compensating controls, expiry and audit evidence.

---

**Operational rule:** Stop ongoing harm, preserve evidence, establish authoritative state, recover idempotently, validate independently, and reopen only when the appropriate technical, finance, security and privacy owners approve.
