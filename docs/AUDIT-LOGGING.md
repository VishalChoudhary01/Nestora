# Nestora — Audit Logging and Activity History

**Status:** Target architecture and implementation specification  
**Product:** Nestora — India-first rental property management SaaS and rental marketplace  
**Architecture:** TypeScript strict · Next.js App Router · modular monolith · PostgreSQL · Prisma  
**Security model:** Separate platform and organization security planes  
**Related documents:** PRD, BUSINESS-RULES, STATE-MACHINES, DATABASE-SCHEMA, DATABASE-CONSTRAINTS, DATABASE-MIGRATIONS, API-ROUTES, API-BUSINESS-LOGIC, AUTHENTICATION, AUTHORIZATION, ROLE-PERMISSIONS-MATRIX, ADMIN-GOVERNANCE, PAYMENT-INTEGRATION, PAYMENT-RESILIENCE-AND-RECOVERY, WEBHOOKS-AND-IDEMPOTENCY, BACKGROUND-JOBS, FILE-STORAGE, NOTIFICATIONS, SECURITY, DATA-LIFECYCLE, OBSERVABILITY, INCIDENT-RUNBOOKS

> This document defines the audit architecture to implement. It is not evidence that an audit pipeline, immutable archive, SIEM integration, or retention policy is already deployed. Decisions requiring legal, privacy, security, or operational approval are explicitly marked as open.

---

## 1. Purpose

Nestora handles financial records, rental agreements, tenant identity documents, personal contact information, owner workspaces, privileged platform operations, and marketplace decisions. The system must be able to answer, with reliable evidence:

- Who or what performed an action?
- Which organization, platform scope, resource, and security context did it affect?
- What action was attempted, and did it succeed, fail, or get denied?
- When did it happen, and which request, job, payment, or event is it associated with?
- Was the action performed directly by a user, by a delegated actor, a platform operator, a worker, or an external provider?
- Was sensitive data accessed, exported, changed, shared, or deleted?
- Was privileged access approved, limited, used, and revoked as intended?

Audit records support accountability, incident investigation, support governance, financial traceability, dispute resolution, and security monitoring. They must not become a second mutable source of business truth.

## 2. Non-negotiable principles

1. **Record consequential actions, not every debug detail.** Audit events represent accountable security or business actions. Ordinary diagnostic logs and high-volume product analytics are separate.
2. **Persist with the state change.** For critical writes, the domain mutation and its audit event commit in the same PostgreSQL transaction.
3. **Append-only to application identities.** Ordinary application code must not update or delete an audit event.
4. **Keep trust planes separate.** Platform actions and organization actions retain different actor and scope context.
5. **Fail closed for critical audited operations.** If a required audit event cannot be persisted, the corresponding high-risk mutation or sensitive disclosure must not proceed.
6. **Do not log secrets or full sensitive payloads.** Audit metadata is allowlisted and redacted.
7. **Resource access is not authorization.** An audit record does not grant access to the resource it describes.
8. **Preserve actor attribution.** A worker acting on behalf of a user records both the executing system identity and the originating actor/cause where supported; it must not pretend the user executed the job.
9. **Assume retries and duplicate delivery.** Audit creation must be idempotent for retried requests, jobs, webhooks, and event consumers.
10. **Make tampering detectable, not merely difficult.** Database controls are supplemented by separately controlled archival and integrity verification.
11. **Restrict audit access.** Audit logs themselves contain sensitive operational metadata and require explicit permissions.
12. **Retention follows an approved policy.** Do not invent statutory retention durations or keep personal data forever by default.

## 3. What audit logging is — and is not

| Record type | Purpose | Source of truth | Expected behavior |
|---|---|---|---|
| Audit event | Accountability for a consequential action or sensitive access | Append-only audit journal | Durable, attributable, restricted, retained by policy |
| Application log | Debugging and operational diagnosis | Logging platform | Structured, redacted, sampled where appropriate |
| Security event | Authentication, authorization, abuse and threat signals | Security event pipeline; selected events also enter audit journal | Alertable, rate-controlled, privacy-aware |
| Activity feed | Human-readable history for an owner, tenant or staff user | Projection derived from domain events/audit-safe facts | Permission-filtered, readable, may be summarized |
| Financial ledger | Monetary accounting and balances | Immutable financial journal | Balanced postings, corrections via reversal/adjustment |
| Domain record history | Business lifecycle and version history | Owning domain model | Domain-specific retention and transition rules |
| Analytics event | Product usage measurement | Analytics pipeline | Aggregated/minimized, consent-aware, not operational evidence |

Do not substitute:
- application logs for audit events;
- an activity feed for the audit journal;
- audit rows for financial ledger postings;
- a notification delivery record for proof that a user read or acted on a message;
- a browser/client event for a verified server-side action.

A payment must be represented in the payment and ledger domains. Its audit event records who initiated, confirmed, reversed, refunded, or administratively corrected the workflow.

## 4. Security planes and scope model

### 4.1 Organization plane

An organization-scoped event has an `organization_id` and must record the authenticated user, the relevant organization membership where applicable, and the resource scope.

Examples:
- property or unit created/archived;
- organization member invited, disabled, or assigned a role;
- permission bundle changed;
- tenant profile or tenancy linked/unlinked;
- agreement uploaded, viewed, verified, replaced, or access revoked;
- invoice issued/voided;
- offline payment recorded, allocation changed, or receipt corrected;
- payment/refund reconciliation exception resolved;
- expense, deposit or ledger adjustment posted;
- maintenance request assigned or closed;
- organization export generated.

A user who belongs to several organizations must generate events in the organization selected and authorized for that operation. Never infer organization from a client-provided ID without server-side membership and resource checks.

### 4.2 Platform plane

Platform events may have null organization scope and must record the platform security context.

Examples:
- platform administrator grant created, changed, suspended, or revoked;
- privileged MFA/step-up challenge outcome;
- organization suspension or reinstatement;
- support access requested, approved, started, expanded, expired, or revoked;
- platform-wide configuration changed;
- marketplace moderation decision or appeal outcome;
- account-level abuse restriction;
- incident break-glass action;
- access to cross-organization data under an approved support grant.

A Platform Super Admin does not automatically become an organization member. Platform access to organization data must be supported by a separate explicit support/access grant with reason, scope, approval and expiry as defined in ADMIN-GOVERNANCE.md.

### 4.3 External and automated actors

Support the following actor classes without pretending all are human users:

| Actor class | Attribution |
|---|---|
| User | User ID and active session context |
| Organization member | User ID plus membership ID and organization scope |
| Tenant principal | User ID plus tenant relationship where applicable |
| Platform administrator | User ID plus active platform admin grant |
| Support operator | Platform grant plus support case/access grant |
| System process | Stable service identity and component name |
| Background worker | Service identity, worker/job name, job ID and originating event/cause |
| External provider | Provider key, provider account scope and verified external event/reference |
| Anonymous/public visitor | Anonymous correlation or abuse identifier only where lawful and necessary; never invent a user ID |

When a worker runs after an owner schedules a future action, record:
- `actor_type = system` for the executor;
- `initiated_by_user_id` or equivalent safe origin reference when known;
- `causation_id` / original event ID;
- job ID and worker component;
- the authorization decision and approval that allowed scheduling, recorded on the initiating action.

The originating user is not treated as the current authenticated actor at worker execution time.

## 5. Event taxonomy and action naming

Use stable, machine-readable event keys. Prefer:

`<domain>.<resource>.<verb>`

Examples:
- `auth.session.created`
- `auth.session.revoked`
- `auth.verification.completed`
- `organization.member.invited`
- `organization.member.role_changed`
- `organization.owner_transfer.approved`
- `property.created`
- `rental_unit.archived`
- `tenant.document.viewed`
- `tenancy.activated`
- `agreement.version_uploaded`
- `invoice.issued`
- `payment.offline_recorded`
- `payment.provider_confirmed`
- `payment.allocation_adjusted`
- `refund.requested`
- `refund.succeeded`
- `ledger.adjustment_posted`
- `support_access.approved`
- `support_access.started`
- `platform.organization_suspended`
- `marketplace.listing_moderated`
- `data.export.created`

Naming rules:
- Use past-tense verbs for completed transitions (`created`, `approved`, `revoked`, `viewed`).
- Use explicit `attempted` or `denied` events for actions that did not succeed.
- Do not use vague names such as `updated` where the field or domain verb is known.
- Do not embed user-supplied strings, email addresses, IDs, or arbitrary descriptions in the event key.
- Version the event schema separately from the event key.
- Do not rename historical event keys casually; add a new version or a documented alias strategy.

## 6. Mandatory audit coverage

### 6.1 Authentication and account security

Audit:
- successful login and logout where required by security policy;
- failed authentication after abuse/security threshold or for privileged accounts;
- session creation, revocation, expiration, and suspicious reuse;
- MFA enrollment, reset, recovery, step-up success/failure;
- phone/email verification state changes, not the OTP value;
- password reset completion and recovery-factor changes;
- account lock, suspension, closure and restoration;
- credential or contact changes.

Never store password, password hash, OTP, verification token, session token, recovery code, or raw authorization header.

High-volume unauthenticated failures may be rate-limited, grouped, or sampled in the security pipeline; retain full evidence for meaningful incidents without allowing attackers to exhaust the audit store.

### 6.2 Organization, roles and permissions

Always audit:
- organization creation and closure/suspension;
- owner transfer request, approval, execution and cancellation;
- member invitation, acceptance, rejection, removal and status change;
- role and custom permission creation, modification, assignment and revocation;
- property-scope/assignment changes;
- changes to payment approval limits or sensitive workflow thresholds;
- API key or integration credential creation, rotation and revocation if later supported.

Record old/new role keys and scope identifiers only where safe. Never store bearer tokens or raw invitation links.

### 6.3 Property, tenant and rental lifecycle

Audit consequential events:
- property/unit creation, archive, restore and ownership/organization association changes;
- listing publication, unpublication, moderation and key edits;
- application submission, withdrawal, acceptance, rejection and reassignment;
- tenant identity/profile merge, link/unlink and verification decisions;
- tenancy activation, date/occupancy changes, termination and transfer;
- agreement upload, version replacement, approval, signature-state update and access grant/revocation;
- maintenance assignment, status changes and closure;
- sensitive document view/download/export/share actions.

Avoid copying full tenant profile, agreement text or identity-document contents into audit metadata.

### 6.4 Financial records

Audit each financially meaningful state transition:
- invoice creation, issue, void, credit, write-off, due-date change and correction;
- payment initiation, provider confirmation, offline collection entry, failure/unknown outcome and reversal;
- payment allocation/unallocation and unapplied balance handling;
- refund request, approval, provider submission, success, failure and reconciliation;
- security deposit receipt, allocation, deduction, refund and settlement;
- expense creation, approval, modification and posting;
- journal creation, approval, posting, reversal and correction;
- gateway settlement import, match, mismatch and resolution;
- manual reconciliation and ledger adjustments.

For monetary events record:
- currency;
- integer minor-unit amount or the canonical decimal-safe amount representation;
- internal payment/invoice/refund/journal identifiers;
- provider reference where safe;
- before/after financial status;
- allocation references and correction reason.

Do not use floating-point values. Never record card data, CVV, bank credentials, full bank account numbers, gateway secrets, raw payment payloads or provider signatures.

An audit event does not create a ledger posting and cannot replace a balanced journal. Corrections must use approved financial reversals/adjustments; audit history is not edited to make the sequence appear cleaner.

### 6.5 Platform governance and support

Always audit:
- platform grant and role lifecycle;
- privileged sign-in/step-up and break-glass activation;
- organization-wide search or access when it reveals private customer data;
- support case creation and access-grant approval;
- support access start, resource viewed, export attempted, scope change, expiry and revocation;
- moderation decisions, takedowns and appeals;
- organization/account suspension and reinstatement;
- privileged configuration changes;
- audit-log searches and exports by privileged operators.

Support access must be time-bound, purpose-bound, least-privilege and visible in the audit record. No silent generic impersonation.

## 7. Read-access and disclosure auditing

Not every ordinary page view needs a permanent audit row. Apply a risk-based policy.

| Access class | Examples | Required treatment |
|---|---|---|
| Public data | Published listing details | Ordinary access log/analytics policy; no personal audit row by default |
| Normal workspace data | Routine property dashboard | Usually application/security logs; audit only if product/legal policy requires |
| Sensitive personal data | Tenant identity/contact details, private tenant notes | Audit high-risk access, bulk views and policy-defined sensitive reads |
| Private documents | Agreement, identity document, proof of payment | Audit each successful authorized view/download/share or signed-access issuance |
| Financial data | Detailed rent ledger, payout, refund, reconciliation records | Audit privileged/bulk/export access and sensitive record disclosure according to policy |
| Cross-organization support access | Support viewing customer data | Always audit grant, access, relevant resource access and end of access |
| Exports | Tenant list, financial report, document archive | Always audit request, authorization, generation, download/access and expiry |

A signed storage URL is a bearer capability. Record its issuance, target object, intended recipient, authorization context, expiry and access purpose without logging the URL or signature itself. Where storage access logs are available, correlate them using a non-secret object/access reference.

For sensitive read events, write the audit record before returning the protected data or issuing the signed URL. If the required audit write fails, deny that sensitive disclosure and return a safe retryable error.

## 8. Audit event envelope

Each event should have a stable envelope. The current DATABASE-SCHEMA.md baseline defines an `audit_logs` table with an ID, organization and actor references, action/resource, reason, request ID, IP/user-agent, safe metadata and creation timestamp. The richer envelope below describes the logical contract; any new first-class columns must be reconciled into DATABASE-SCHEMA.md and migrations before implementation.

```ts
type AuditActor =
  | { type: "user"; userId: string; memberId?: string }
  | { type: "tenant"; userId: string; tenantProfileId?: string }
  | { type: "platform_admin"; userId: string; adminGrantId: string }
  | { type: "support_operator"; userId: string; adminGrantId: string; supportGrantId: string }
  | { type: "system"; service: string; workerName?: string }
  | { type: "provider"; provider: string; providerAccountRef?: string }
  | { type: "anonymous"; correlationId: string };

type AuditEvent = {
  id: string;
  schemaVersion: number;
  eventKey: string;
  outcome: "succeeded" | "denied" | "failed" | "attempted";
  severity: "info" | "warning" | "high" | "critical";
  occurredAt: string; // UTC ISO-8601
  recordedAt: string; // UTC ISO-8601
  actor: AuditActor;
  organizationId?: string;
  resource?: { type: string; id?: string };
  reasonCode?: string;
  requestId?: string;
  correlationId?: string;
  causationId?: string;
  jobId?: string;
  source: "api" | "web" | "worker" | "provider_callback" | "admin_console" | "system";
  safeMetadata: Record<string, unknown>;
};
```

Envelope rules:
- Generate IDs server-side.
- Treat timestamps from clients/providers as untrusted hints; store server receipt/record time separately when useful.
- Store UTC timestamps; localize only in UI.
- Correlation IDs are opaque and non-secret.
- Validate the envelope at the audit-writer boundary.
- Constrain `safeMetadata` by event-specific schemas and byte limits.
- Do not allow arbitrary application code to write unrestricted metadata.
- Do not accept actor, organization, or permission claims from client request bodies.

## 9. Before/after change details

Where a change needs explanatory history, store a minimal allowlisted change summary.

Preferred representation:
- list of safe field names changed;
- safe old/new values for non-sensitive fields;
- immutable resource version or revision identifiers;
- reason code and optional operator justification.

Never capture a serialized ORM entity as a before/after snapshot. It can contain password hashes, tokens, private contact data, identity fields, internal notes or future sensitive columns.

For sensitive values:
- record that a field changed, not its value;
- use a stable keyed digest only when there is an approved need to compare equality without retaining plaintext;
- do not use a plain hash for low-entropy values such as phone numbers or email addresses, since they are guessable;
- do not retain document bytes, signatures, OTPs or full messages.

User-supplied reasons must be length-limited, normalized, output-escaped and treated as untrusted text. Never place them in SQL, log format strings or HTML without safe handling.

## 10. Atomicity and transaction boundaries

### 10.1 Critical write transaction

For a high-risk domain mutation, commit these in one PostgreSQL transaction:
1. validate authorization and business preconditions;
2. update the authoritative domain record;
3. write the audit event;
4. write the outbox event for downstream notifications/analytics/integrity export when required;
5. commit.

If the audit insert fails, roll back the domain mutation. Do not commit a financial, permission, ownership or governance change without its mandatory audit entry.

### 10.2 Example

```ts
await prisma.$transaction(async (tx) => {
  const result = await changeMemberRole(tx, input);

  await auditWriter.append(tx, {
    eventKey: "organization.member.role_changed",
    outcome: "succeeded",
    actor: actorContext,
    organizationId: input.organizationId,
    resource: { type: "organization_member", id: input.memberId },
    requestId: requestContext.requestId,
    correlationId: requestContext.correlationId,
    safeMetadata: {
      previousRoleKey: result.previousRoleKey,
      nextRoleKey: result.nextRoleKey,
    },
  });

  await outboxWriter.append(tx, {
    eventType: "organization.member.role_changed",
    aggregateId: input.memberId,
    organizationId: input.organizationId,
  });
});
```

This is illustrative, not a ready-to-copy implementation. The audit writer must validate actor scope and metadata; application use cases own the transaction.

### 10.3 External provider operations

Never hold a PostgreSQL transaction open during Razorpay, email/SMS, or object-storage network calls.

Instead:
- persist the operation intent and audit event in the local transaction;
- make the external request after commit through the integration/worker flow;
- record provider response, verified callback, and state transition as separate correlated audit events;
- preserve unknown outcomes and reconciliation history.

For a provider webhook, persist the verified callback/inbox event and the corresponding financial/domain mutation plus audit record according to the payment integration contract. A callback that is not authenticated must not cause a trusted financial audit event.

### 10.4 Sensitive reads

Sensitive disclosure auditing occurs before the protected response or signed URL is issued. Do not defer the only record of a sensitive read to a best-effort background job.

### 10.5 Authentication/security failures

Some failed login or denied requests do not have an authenticated user or a domain transaction. Record them through the security event path with rate limits and abuse controls. For privileged access, support access and high-severity events, durable recording is mandatory before granting access.

## 11. Idempotency and duplicate prevention

Audit events must be safe under:
- API client retries;
- reverse-proxy retries;
- worker restarts;
- outbox replay;
- duplicate provider callbacks;
- webhook reprocessing;
- event consumer retry;
- reconciliation replay.

Use a source-event identity or deterministic deduplication key, such as:
`source + source_event_id + event_key`

Requirements:
- enforce a database uniqueness constraint for the chosen deduplication scope;
- do not rely on an in-memory mutex;
- do not create a second success event when the same financial command is replayed idempotently;
- preserve failed/denied attempts separately when they represent distinct attempts;
- keep an explicit link to the original event for retries and corrections;
- never deduplicate distinct state transitions merely because they target the same resource.

A replayed request may emit an operational/security event such as `idempotency.replay_detected`, but it must not fabricate a second domain mutation event.

## 12. Append-only controls and tamper evidence

### 12.1 Application/database controls

The application database identity used for normal writes must have INSERT and SELECT access to the audit journal as needed, but no ordinary UPDATE or DELETE permission.

Additional controls:
- separate database owner/migration identity from runtime application identity;
- restrict direct database access and production console access;
- apply database triggers or equivalent controls to reject UPDATE/DELETE for audit rows;
- log and review privileged DDL, role changes, trigger changes and retention jobs;
- do not expose generic audit update/delete routes;
- require an explicitly controlled retention/erasure workflow with approval and evidence;
- encrypt backups and restrict restore permissions.

A PostgreSQL superuser or database owner can bypass many in-database protections. Triggers and grants alone are not cryptographic immutability.

### 12.2 External integrity archive

For stronger tamper evidence:
1. Select audit rows in a deterministic order for a closed export batch/partition.
2. Canonicalize the event representation using a documented canonical format and schema version.
3. Compute per-event hashes and a batch Merkle root or equivalent integrity digest.
4. Sign the batch manifest using a separately controlled KMS/HSM key.
5. Store event batch and signed manifest in a private immutable/WORM-capable object store with approved retention controls.
6. Store archive batch ID, time range, record count, root hash, signature key version and upload status in the operational index.
7. Periodically verify archived objects, signatures and hash roots.
8. Alert on missing batches, failed verification, unexpected deletion or key-use anomalies.

Avoid a single globally serialized hash chain if it creates a hot-row bottleneck. Partitioned batches can preserve integrity proofs without requiring every tenant event to wait on one global lock. If a per-partition chain is chosen, document its ordering/locking semantics and recovery behavior.

The archive worker must not be the only place where the original event is persisted. PostgreSQL remains the application query journal; immutable archive is an additional tamper-evidence control.

### 12.3 Limitations and key governance

- Hashes demonstrate that archived content matches the signed digest; they do not prove the actor's intent or the truthfulness of the original application input.
- A compromised application identity may create false events; access control, code review, source context and incident detection remain necessary.
- KMS signing keys need least-privilege access, rotation, version retention and break-glass controls.
- Verify backup and archive restoration, not just upload success.
- Legal holds and retention expiry must be applied consistently to both primary and archived records.

## 13. Data model and PostgreSQL guidance

The existing DATABASE-SCHEMA.md baseline includes the conceptual `audit_logs` table:

```text
audit_logs:
  id UUID PK
  organization_id UUID NULL
  actor_user_id UUID NULL
  actor_member_id UUID NULL
  platform_admin_grant_id UUID NULL
  action VARCHAR(120)
  resource_type VARCHAR(100)
  resource_id UUID NULL
  reason TEXT NULL
  request_id VARCHAR(100) NULL
  ip_address INET NULL
  user_agent TEXT NULL
  safe_metadata JSONB
  created_at TIMESTAMPTZ
```

This is the current documented baseline, not a fully finalized physical schema. Before implementation, reconcile the audit envelope with DATABASE-SCHEMA.md and add typed columns where query, indexing, retention or enforcement requires them. Avoid hiding every important attribute in JSONB.

Potential structured additions requiring schema/ADR review:
- `event_key` / action taxonomy field and `schema_version`;
- `actor_type` and `outcome`;
- `severity` and `source`;
- `correlation_id`, `causation_id`, `job_id`;
- `recorded_at` if different from `created_at`;
- `deduplication_key` or source event reference;
- safe target scope / support grant reference;
- archival batch reference or integrity status.

### 13.1 Constraints

- primary key UUID;
- `organization_id` nullable only for platform/global scope, not as a tenant-isolation bypass;
- validate that organization actor membership belongs to the same organization;
- validate platform grant belongs to the platform actor and was active for the event time where possible;
- valid event key, actor type, outcome, severity and schema version;
- safe metadata must be a JSON object with event-specific schema and size limit;
- uniqueness for source event/deduplication identity;
- immutable row policy for ordinary roles.

Cross-table consistency that cannot be guaranteed by a simple FK must be enforced in the application transaction and tested; use composite FKs where supported.

### 13.2 Indexes

Add indexes only for approved access/query patterns. Likely candidates:
- organization + creation time descending + ID;
- platform/global event time descending + ID;
- resource type + resource ID + creation time;
- actor user ID + creation time;
- event key + creation time;
- severity/outcome + creation time for operational review;
- partial index for unarchived/unexported batches if the archive process requires it.

Avoid a broad GIN index on arbitrary metadata by default. It increases write cost and can create accidental PII search surfaces. Validate with PostgreSQL query plans and real retention/partitioning volumes.

### 13.3 Partitioning

Partition by time only when volume and retention operations justify the complexity. If partitioning is adopted:
- ensure uniqueness/deduplication semantics work with the partition key;
- keep platform and organization query performance acceptable;
- use controlled partition creation/retirement jobs;
- coordinate archive verification and legal holds;
- test restore and retention operations against partitioned data.

Do not partition prematurely for a small initial deployment.

## 14. Audit query authorization

Audit access is a privileged permission, not an automatic feature of every dashboard.

Example permission keys (final names must match ROLE-PERMISSIONS-MATRIX.md):
- `audit.view_organization`
- `audit.export_organization`
- `audit.view_platform`
- `audit.export_platform`
- `audit.manage_retention` (restricted platform operations only)
- `audit.verify_archive` (restricted security/operations)

Rules:
- an organization user sees only events in the organization(s) for which the principal has the audit permission;
- resource-level data access still requires its normal permission;
- an owner does not gain platform audit access;
- a platform administrator does not automatically gain access to private organization audit detail;
- support agents see only the audit information necessary for their assigned case and approved grant;
- sensitive metadata is masked or omitted based on field-level policy;
- audit export requires a separate permission and is itself audited;
- access to audit search/export is recorded in a separate protected event path to avoid silent privileged browsing.

Do not let audit search become an unrestricted cross-tenant search endpoint. Enforce scope in the application query and, where adopted, PostgreSQL RLS as defense in depth.

## 15. API and UI behavior

Exact route names belong in API-ROUTES.md. Candidate API capabilities:
- organization audit history with cursor pagination and filter allowlist;
- platform audit search for authorized platform operators;
- audit event detail with safe metadata projection;
- controlled export request/status/download;
- archive integrity verification status for designated operators.

Query constraints:
- cursor pagination, stable sort by timestamp and ID;
- bounded time range and page size;
- allowlisted event/action, actor, resource and severity filters;
- no arbitrary JSON path or SQL filter from clients;
- no raw unbounded export;
- asynchronous export for large data sets with short-lived download capability;
- re-authorize at export creation and download time;
- export metadata includes requester, scope, filters, record count, generation time and expiry.

UI should show:
- timestamp and timezone;
- actor display identity and actor class;
- action/event label;
- target resource;
- outcome/severity;
- reason/approval where present;
- safe before/after summary;
- correlation or reference ID that support can use.

Do not display raw IP, user-agent, technical payloads or sensitive metadata to all organization users. Provide a separate detail view for principals with the relevant permission.

## 16. Activity history projection

The owner workspace and tenant portal may need readable timelines. Build these as purpose-specific projections from authoritative domain events and approved audit facts.

Rules:
- activity feeds are not the audit journal;
- each feed has an audience policy and resource-level authorization;
- hide internal support metadata, security-only details and other tenants' data;
- phrase system actions clearly (for example, “Rent invoice issued automatically”);
- distinguish “payment received”, “payment pending” and “refund requested”;
- keep links subject to authorization at click time;
- do not expose hidden notes or moderation details to marketplace users;
- preserve audit evidence even if the human-readable projection is rebuilt or removed.

A single underlying event may produce different projections for the owner, assigned staff member and tenant. The wording and fields must be audience-specific.

## 17. Privacy, minimization and retention

Audit logs can themselves contain personal data. Apply the same protection discipline as other sensitive records.

- Store only identity references needed for attribution.
- Mask IP addresses where exact network data is not required; define access and retention separately.
- User-agent strings are untrusted and can contain identifying details; cap length and sanitize.
- Avoid storing phone numbers, email addresses, names or document metadata in generic JSON unless an approved case requires it.
- Use safe identifiers rather than copying sensitive resource snapshots.
- Do not store raw provider payloads or document contents.
- Encrypt backups and archive objects; restrict key access.
- Support legal hold and investigation preservation with explicit approval.
- Define correction/anonymization workflows that preserve legitimate integrity and financial evidence while minimizing personal data.
- Ensure deletion/retention policy covers replicas, archives, exports, backups and observability platforms.

Exact retention periods, anonymization rules and legal bases must be defined in DATA-LIFECYCLE.md after qualified legal/privacy review. Do not assume a single retention duration is valid for authentication, financial, support, and ordinary application events.

## 18. Operational monitoring and alerts

Measure:
- audit events written by category and outcome;
- audit-write failures and transaction rollbacks caused by audit failures;
- audit insert latency;
- duplicate/deduplicated event count;
- sensitive read events;
- denied privileged actions;
- support access started/expired/revoked;
- audit export requests and completion;
- archive lag, failed batches, missing ranges and integrity-verification failures;
- retention job outcomes and legal-hold exceptions.

Alert on:
- any failure to persist mandatory critical audit records;
- privileged operation without expected audit correlation;
- unexpected audit table UPDATE/DELETE attempt;
- disabled trigger or changed audit table grants;
- unusual cross-organization query/export volume;
- support access outside approved time/scope;
- archive pipeline lag or integrity mismatch;
- spike in denied role changes, login failures or data exports.

Metrics and logs must not include raw PII or full audit payloads. Use event IDs and safe scope labels.

## 19. Incident investigation workflow

1. Open an incident/case with an owner, severity, scope and start time.
2. Preserve relevant audit partitions, backups, provider references and application/edge logs.
3. Record investigator identity and evidence access in the audit journal.
4. Build a timeline using UTC timestamps, event IDs, request/correlation IDs, job IDs and causation links.
5. Separate confirmed facts from inferred relationships.
6. Verify actor attribution against session, membership, platform grant and approval history.
7. For payment issues, reconcile payment provider events, local payment records, allocations, ledger postings, refunds and settlements; do not infer money movement from audit events alone.
8. For document access, correlate signed URL issuance, storage access logs and relevant authorization decisions.
9. Record containment actions, access revocations, credential rotations and data-correction actions.
10. Preserve chain-of-custody details for exports and evidence copies.
11. Complete root-cause analysis and corrective actions; link them to tests and follow-up work.
12. Apply breach notification and regulatory steps only under the approved incident/legal process.

Never alter or delete historical audit events to resolve an incident. Add new events explaining correction, containment or reversal.

## 20. Failure handling

| Failure | Required behavior |
|---|---|
| Audit insert fails during a critical domain mutation | Roll back the mutation; return a safe retryable error; alert |
| Audit database/table unavailable | Do not perform critical mutation or sensitive disclosure that requires audit |
| Audit insert fails for low-risk non-critical telemetry | Route to operational logging/security pipeline according to policy; do not misrepresent it as audited |
| Worker retries same event | Deduplicate on stable source identity; retain one logical event and delivery/attempt history as applicable |
| Provider callback is unverified | Do not create a trusted provider-confirmed event or mutate financial state |
| Archive worker fails | Keep PostgreSQL journal; retry archive; alert on lag; do not delete source records |
| Archive integrity check fails | Freeze affected retention/deletion; preserve evidence; escalate security incident |
| User requests account erasure | Apply approved data-lifecycle policy; do not bypass legal hold or rewrite the historical record without approved process |
| Clock skew | Preserve server record time; treat untrusted client/provider event times as metadata |
| Duplicate API command | Return idempotent result; do not manufacture a second successful domain-action event |

## 21. Testing requirements

### Unit tests
- event key and envelope validation;
- actor/scope consistency;
- metadata allowlist and redaction;
- before/after diff rules;
- deduplication-key generation;
- severity and mandatory-audit policy;
- resource audience projection;
- export filter validation.

### Database/integration tests
- domain mutation and audit insert commit atomically;
- audit insert failure rolls back a critical mutation;
- ordinary runtime identity cannot UPDATE/DELETE audit rows;
- cross-organization actor/resource mismatch is rejected;
- invalid platform grant is rejected;
- duplicate source event creates one logical audit event;
- audit pagination is stable under concurrent inserts;
- audit export is scoped and audited;
- RLS or query-scope controls block cross-organization access;
- archive batch verifies against signed manifest;
- legal hold prevents archive/partition deletion.

### Security tests
- support operator cannot browse arbitrary customer audit data;
- organization owner cannot access platform audit endpoints;
- Platform Admin cannot use audit APIs to bypass support grants;
- exported files do not contain secret or unmasked sensitive fields;
- client-provided actor, tenant, organization or timestamp claims are ignored;
- event payload injection does not affect log parsing/rendering;
- read-access audit is written before protected file disclosure.

### Failure-injection tests
- PostgreSQL failure during audit insert;
- worker crash after source transaction commit;
- archive upload timeout after object creation;
- duplicate/out-of-order outbox delivery;
- KMS signing service unavailable;
- clock drift between application and provider callbacks;
- retention process interrupted during partition/archive lifecycle.

## 22. Implementation sequence

**A0 — Contract and policy**
- Confirm event taxonomy, actor types, risk classes and mandatory audit coverage.
- Reconcile `audit_logs` fields in DATABASE-SCHEMA.md.
- Define organization/platform audit permissions in ROLE-PERMISSIONS-MATRIX.md.
- Define retention and erasure policy in DATA-LIFECYCLE.md with qualified review.

**A1 — Core append-only journal**
- Implement typed audit-writer service and event schemas.
- Configure runtime database permissions and immutable-row protections.
- Add same-transaction audit writes to organization membership, role, ownership and financial mutations.
- Add request, correlation and actor context propagation.

**A2 — Security and sensitive access**
- Audit privileged authentication, support grants, sensitive document reads and exports.
- Add scoped audit query API/UI and audit-access events.
- Add redaction and abuse protections.

**A3 — Async/system correlation**
- Propagate event IDs, causation IDs, correlation IDs and job IDs through outbox and workers.
- Audit provider-confirmed outcomes, webhook processing and reconciliation transitions.

**A4 — Integrity archive**
- Implement external batch archive, signature and verification only after retention, storage and key-governance decisions are approved.
- Exercise restore, verification and incident procedures.

**A5 — Operations**
- Dashboards, alerts, retention jobs, export workflows, access reviews and incident drills.

## 23. Release gates

Do not launch high-risk financial or platform-governance workflows until:
- mandatory audit events are committed atomically with critical state changes;
- runtime application credentials cannot update/delete historical audit rows;
- organization and platform scopes are separated and tested;
- role changes, ownership transfers, financial corrections and support access are attributable;
- sensitive document access and data exports are audited;
- secrets and full sensitive payloads are excluded;
- audit APIs enforce server-side permissions and tenant scope;
- idempotent retries do not duplicate successful action history;
- audit failure behavior is explicitly tested;
- retention, legal hold, privacy, archive and evidence-access policies are approved;
- incident investigators can correlate API, worker, provider and audit timelines.

## 24. Open decisions

| ID | Decision | Required owner/input |
|---|---|---|
| AUD-OD-01 | Final audit event taxonomy and schema versioning | Engineering/security |
| AUD-OD-02 | Exact audit read permissions for owners, accountants and managers | Product/security |
| AUD-OD-03 | Which sensitive reads require per-record logging | Product/privacy/security |
| AUD-OD-04 | Field-level before/after allowlists by domain | Domain owners/security |
| AUD-OD-05 | Audit retention periods by event category | Legal/privacy |
| AUD-OD-06 | IP address retention, truncation and access rules | Privacy/security |
| AUD-OD-07 | External immutable archive provider and retention mode | Security/operations |
| AUD-OD-08 | Hash/Merkle batch format and KMS signing key ownership | Security/engineering |
| AUD-OD-09 | PostgreSQL partitioning threshold and archive cadence | Engineering/operations |
| AUD-OD-10 | Audit export approval thresholds and notification requirements | Product/security |
| AUD-OD-11 | SIEM/security analytics destination and alert ownership | Security/operations |
| AUD-OD-12 | Legal hold, correction and data-subject request workflow | Legal/privacy |
| AUD-OD-13 | Whether failed authentication attempts are all retained or risk-threshold aggregated | Security/privacy |
| AUD-OD-14 | Exact actor-attribution fields for provider and scheduled worker actions | Engineering |

Do not mark these decisions complete without an approved decision record and corresponding schema, API, policy and test updates.

## 25. Cross-document consistency

- PRD owns product intent and user-facing audit/activity requirements.
- BUSINESS-RULES and STATE-MACHINES own domain invariants and lifecycle transitions.
- DATABASE-SCHEMA and DATABASE-CONSTRAINTS own physical columns, keys, indexes and integrity rules.
- AUTHENTICATION and VERIFICATION-FLOWS own account security and verification semantics.
- AUTHORIZATION and ROLE-PERMISSIONS-MATRIX own permission checks and scope.
- ADMIN-GOVERNANCE owns privileged platform access, support grants, break-glass and approvals.
- PAYMENT-INTEGRATION and PAYMENT-RESILIENCE-AND-RECOVERY own provider and financial state evidence.
- WEBHOOKS-AND-IDEMPOTENCY and BACKGROUND-JOBS own durable event/job processing and retry semantics.
- FILE-STORAGE owns object access; this document defines the audit evidence required for sensitive document access.
- NOTIFICATIONS owns delivery; a notification is not evidence that an action occurred.
- SECURITY, DATA-LIFECYCLE, OBSERVABILITY and INCIDENT-RUNBOOKS own broader controls, retention, operational telemetry and response procedures.

When a conflict is found, update the canonical owning document and record the decision. Do not silently introduce a second incompatible source of truth.

---

**Implementation rule:** The audit journal is the durable, scope-aware record of consequential system actions. It must be attributable, minimally sensitive, append-only to normal application identities, correlated across services, and recoverable under failure.


---

## 25.1 Offline payment submission audit contract — ADR-020

Audit each `offline_submission_created`, `offline_submission_confirmed`, `offline_submission_rejected`, `offline_submission_duplicate_flagged`, `offline_submission_exception_resolved`, `confirmed_payment_created_from_submission`, allocation, receipt dispatch and payment reversal.

Record organization/property, submission/payment IDs, actor and permission, submitter/confirmer separation, policy version, method, amount/currency, reference fingerprint, evidence ID/checksum, reason, idempotency hash, correlation ID and timestamp. Do not log UPI PIN, OTP, account login credentials, full bank statements, signed URLs or unnecessary raw bank data.

Confirmation, payment creation, allocation, journal, audit event and outbox intent share one transaction. A rolled-back command must not leave a success audit event; failed attempts belong in the separate security event channel without asserting a financial state transition.

## 26. Support conversation, assignment and evidence audit contract

The canonical support data model is `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md`. Audit events complement the case/message/event tables; they do not replace them.

### 26.1 Events requiring audit attribution

Record, at minimum:
- case created, customer reply, agent customer-visible reply and internal note;
- case category/priority/classification changes;
- assignment, acceptance, handoff and unassignment;
- task create, assign, due-date change, completion and cancellation;
- resolve, close, customer reopen request and privileged staff reopen;
- evidence upload intent, finalization, scan result, quarantine, preview, download and deletion;
- support access grant request, approval, use, denied use, expiry and revocation;
- typed business link creation/removal;
- internal SLA start, pause, resume, breach and completion;
- statutory grievance applicability decision, clock calculation, acknowledgement, response, correction and disposition, when approved;
- requester/agent authorization denial, export attempt and redaction.

### 26.2 Required attribution and minimization

Include event ID/version, actor principal, active platform grant where applicable, case ID, evidence/resource ID, exact permission, support grant ID, purpose/reason, policy version, request/correlation ID, timestamp and outcome.

- Do not copy full message bodies, internal notes, attachments, identity documents or provider payloads into generic audit metadata.
- Store content in its canonical restricted table/object; audit records carry stable IDs and allow-listed summaries.
- A support-agent read of a linked customer resource must record the case, grant, target resource type/ID, actor and result.
- Customer-visible activity feed is a safe projection, not the raw audit stream.
- Audit read permission is separate from case read and from support access to linked resources.

### 26.3 Atomicity and failure

- Case state transition, case event, message/assignment/task mutation and audit/outbox intent must share the owning transaction or a durable fail-closed design.
- If mandatory audit persistence fails, the sensitive command must not report success.
- Audit retries are idempotent and must not create duplicate evidence.
- Denied sensitive reads are recorded through the security event path with abuse controls.

### 26.4 Tests

Test that internal notes never appear in requester activity feeds; audit metadata contains no body or signed URL; a linked-resource read records case/grant/resource; a revoked grant blocks and records the next denied attempt; event sequence and audit outcome survive retry; and audit failure prevents a critical privileged command from committing.
