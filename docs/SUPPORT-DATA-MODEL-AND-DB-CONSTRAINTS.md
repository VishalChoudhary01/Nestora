# Nestora — Support Data Model and Database Constraints

**Status:** Proposed persistence contract for engineering, product, security, privacy and legal review  
**Applies to:** Authenticated customer support cases and platform-agent handling  
**Branch baseline:** `docs/architecture-baseline`  
**Canonical dependencies:** `DATABASE-SCHEMA.md`, `DATABASE-CONSTRAINTS.md`, `DATABASE-MIGRATIONS.md`, `STATE-MACHINES.md`, `API-ROUTES.md`, `API-CONTRACTS.md`, `API-BUSINESS-LOGIC.md`, `AUTHORIZATION.md`, `ROLE-PERMISSIONS-MATRIX.md`, `ADMIN-GOVERNANCE.md`, `CUSTOMER-SUPPORT-AND-GRIEVANCE-OPERATIONS.md`, `FILE-STORAGE.md`, `DATA-LIFECYCLE.md`, `AUDIT-LOGGING.md`

> This is a proposed schema and integrity contract. It is not an applied Prisma schema, PostgreSQL migration, running support desk, staffed grievance operation or legal retention schedule. Finalize approval-gated choices and inspect existing repository code before generating migrations.

---

## 1. Purpose

The original `support_tickets` row and conditional `support_access_grants` row are not sufficient for the customer-facing API and operating model. A durable support system needs separate records for:

- the case aggregate and requester ownership;
- customer-visible messages and internal-only notes;
- append-only case history;
- assignment and handoff history;
- internal follow-up tasks;
- private evidence and attachment lifecycle;
- typed links to business records;
- internal service clocks; and
- statutory grievance records and clocks, only when qualified legal review confirms applicability.

This document makes those records explicit and defines the database constraints needed to protect their boundaries.

## 2. Design principles

1. The case row is the current workflow projection; messages, events, assignments and evidence are separate durable records.
2. The authenticated requester owns the customer-visible case surface. A case ID or public reference is never an access credential.
3. Platform-agent access is authorized independently through current platform grant, exact permission, case assignment and any separate support-access grant.
4. Customer-visible messages and internal notes are different data classes, not a client-controlled visibility toggle.
5. Case events and message records are append-only to ordinary application roles. Corrections are new events or controlled redactions.
6. Support links provide operational context, not authorization to read the linked organization, tenant, invoice, payment, document or account.
7. Prefer real foreign keys and same-organization composite foreign keys. Do not rely on an untyped `resource_type + resource_id` polymorphic pointer for critical relationships.
8. Internal service targets, provider deadlines and statutory grievance deadlines are separate clock domains.
9. Evidence is private, scanned, checksummed, access-audited and retained under an approved policy.
10. No attachment route or public intake channel becomes enabled merely because the database can represent it.
11. Preserve original received time, message history, assignments, statutory evidence and legal holds across reassignment, reopen, merge or closure.
12. No support record can mutate a rental invoice, payment, allocation, tenancy, agreement, deposit, ledger or subscription source record.

## 3. Scope and release boundaries

### 3.1 Included in the first authenticated requester contract

- Create a case from an authenticated user session.
- List and read only the current user's cases.
- Read customer-visible messages only.
- Send a customer-visible reply.
- Request reopening from `resolved` only, when a Product/Support reopen policy is approved.
- Platform agents triage, assign, reply, add internal notes and resolve under separate platform permissions.

### 3.2 Represented but not enabled until separately approved

- Anonymous/public intake and email/phone ingestion.
- Guest applicant or unauthenticated case claims.
- Proxy, guardian, co-occupant or additional participants.
- Customer evidence attachments and agent uploads.
- Statutory grievance registration and statutory clocks.
- Provider-originated or regulator-originated intake.
- Call recording, chat vendors and external support processors.

The database may include optional records for approved future capabilities. Application routes and workers must still reject unsupported operations until the exact policy, staffing, security and legal decisions are approved.

## 4. Security planes and ownership model

| Record family | Ownership / security plane | Default access |
|---|---|---|
| Support case | Platform case domain | Requester-owned projection; assigned platform-agent workspace |
| Customer message | Platform case domain | Requester and authorized assigned support roles |
| Internal note | Platform restricted | Authorized assigned platform roles only |
| Case event | Platform audit/workflow | Restricted support/governance roles; requester gets only selected customer-safe events |
| Assignment/task | Platform operations | Assigned support roles and authorized supervisors |
| Evidence | Platform restricted object storage | Case-scoped, purpose-bound, time-limited access |
| Typed business link | Link metadata only | Requester sees only a safe label where allowed; link grants no target access |
| Support access grant | Platform governance | Grant requester/approver and permitted governance/audit roles |
| Internal SLA | Support operations | Support leads and approved operations reports |
| Statutory grievance | Legal/compliance | Designated grievance/legal staff; not ordinary support by default |

A requester may be the tenant, applicant, owner, staff member or platform user. The case requester does not become an organization member and does not receive access to the linked organization's private workspace.

## 5. Canonical table inventory

| Table | Purpose | Required / conditional |
|---|---|---|
| `support_tickets` | Case aggregate and requester owner | Required |
| `support_messages` | Customer-visible messages and internal notes | Required for conversational support |
| `support_case_events` | Append-only workflow history | Required |
| `support_assignments` | Assignment and handoff history | Required for agent workflow |
| `support_tasks` | Internal follow-up actions | Required before task/next-action UI |
| `support_case_evidence` | Private evidence references and scan metadata | Conditional; attachments disabled until upload flow approved |
| `support_case_organization_links` | Organization context link | Conditional |
| `support_case_listing_links` | Typed link to listing | Conditional |
| `support_case_application_links` | Typed link to application | Conditional |
| `support_case_tenancy_links` | Typed link to tenancy | Conditional |
| `support_case_invoice_links` | Typed link to rental invoice | Conditional |
| `support_case_payment_links` | Typed link to payment | Conditional |
| `support_case_maintenance_links` | Typed link to maintenance request | Conditional |
| `support_case_subscription_links` | Typed link to Nestora subscription/invoice | Conditional |
| `support_sla_instances` | Versioned internal support target | Conditional on approved internal SLA |
| `support_sla_events` | Append-only internal clock history | Conditional with internal SLA |
| `support_statutory_grievances` | Separate legally classified grievance aggregate | Conditional on counsel decision |
| `support_statutory_clock_events` | Immutable evidence of statutory clock calculation/response | Conditional with statutory grievance |
| `support_access_grants` | Case/resource-scoped temporary support access | Only if governance decision approves support data access |

A table may be represented by a reviewed equivalent, but the invariants and query boundaries in this document still apply.

## 6. `support_tickets` — case aggregate

### 6.1 Proposed columns

| Column | Type | Nullable | Notes |
|---|---|---:|---|
| `id` | UUID PK | No | Internal case ID |
| `public_reference` | VARCHAR(32) UNIQUE | No | High-entropy human-safe reference; not a bearer credential |
| `requester_user_id` | UUID FK users | No | Authenticated requester for the initial release |
| `organization_id` | UUID FK organizations | Yes | Validated context only; not authority or access grant |
| `channel_key` | VARCHAR(40) | No | Controlled channel key; initial route is authenticated in-product |
| `category_key` | VARCHAR(80) | No | Controlled support taxonomy key |
| `priority` | VARCHAR(2) | No | Server-set P0–P4; never accepted from requester |
| `status` | support_ticket_status | No | Canonical lifecycle from STATE-MACHINES §8.6 |
| `subject` | VARCHAR(180) | No | Customer-supplied, normalized text |
| `locale` | VARCHAR(35) | Yes | Validated BCP-47 tag |
| `complaint_flag` | BOOLEAN | No | Internal classification, default false |
| `statutory_review_required` | BOOLEAN | No | Internal routing flag; not customer-controlled |
| `policy_version` | VARCHAR(80) | Yes | Intake/priority/clock policy snapshot reference |
| `version` | INTEGER | No | Optimistic concurrency version, default 1 |
| `received_at` | TIMESTAMPTZ(3) | No | Immutable original receipt instant |
| `resolved_at` | TIMESTAMPTZ(3) | Yes | Set by resolution command |
| `closed_at` | TIMESTAMPTZ(3) | Yes | Set by closure command |
| `created_at` | TIMESTAMPTZ(3) | No | Row creation |
| `updated_at` | TIMESTAMPTZ(3) | No | Projection update |

### 6.2 Requester and channel policy

- `requester_user_id` is derived from the authenticated server actor, never request JSON.
- It is NOT NULL for the initial authenticated requester contract.
- Anonymous/external contact must not be represented by a fake user or a nullable requester until a separately approved `support_external_contacts` model, identity policy and intake channel exist.
- `organization_id` is a validated context hint and can be null for account/platform issues. It never grants organization access.
- If the case concerns an organization-owned resource, use a typed link table and verify the requester's current relationship before creating it.
- `channel_key` is a controlled string (not a provider-controlled enum). Enable only reviewed values; for the initial web contract, use the agreed authenticated in-product channel.
- `subject` is plain text. The first case description is stored as the first `support_messages` row, not duplicated in a mutable ticket description column.

### 6.3 Case lifecycle and timestamps

- Only named application commands can change `status`.
- `received_at` never changes on reassignment, handoff, reopen, merge or customer reply.
- `resolved_at` is populated only for `resolved`; a permitted reopen records a new event and clears the current resolution projection only if the state-machine contract explicitly defines that projection. Historical resolution events remain.
- `closed_at` is populated only when the case enters `closed`.
- Customer cannot set `priority`, `queue`, `status`, `complaint_flag`, `statutory_review_required`, `assigned` fields or policy versions.
- `priority` must pass a database CHECK of P0, P1, P2, P3 or P4. The server derives it from approved triage rules.
- Internal category and statutory classifications are not returned in requester DTOs unless an approved public-safe mapping exists.

## 7. `support_messages` — conversation and internal notes

### 7.1 Proposed columns

| Column | Type | Nullable | Notes |
|---|---|---:|---|
| `id` | UUID PK | No | Message ID |
| `support_ticket_id` | UUID FK | No | Parent case |
| `author_type` | actor_type | No | `user`, `support_operator` or `system` as permitted |
| `author_user_id` | UUID FK users | Yes | Required for human author |
| `author_platform_admin_grant_id` | UUID FK platform_admin_grants | Yes | Required for platform support author |
| `visibility` | support_message_visibility | No | `customer_visible` or `internal_only` |
| `body_text` | TEXT | No | Plain text; no trusted raw HTML |
| `template_key` | VARCHAR(100) | Yes | Reviewed template identity |
| `template_version` | VARCHAR(40) | Yes | Template version snapshot |
| `redacted_at` | TIMESTAMPTZ(3) | Yes | Redaction projection |
| `redacted_by_user_id` | UUID FK users | Yes | Authorized redactor |
| `redaction_reason_key` | VARCHAR(80) | Yes | Controlled reason |
| `created_at` | TIMESTAMPTZ(3) | No | Immutable message timestamp |

### 7.2 Visibility and author invariants

- `support_message_visibility` has exactly `customer_visible` and `internal_only`.
- Customer-created messages are always `customer_visible`; the requester cannot submit visibility or author fields.
- Agent replies use `platform.support.reply` and are customer-visible.
- Agent internal notes use `platform.support.note` and are internal-only.
- The server chooses the visibility from the command; it does not trust a visibility field in the body.
- Internal notes never appear in requester SQL projections, counts, unread indicators, cursors, notification payloads or exports.
- Human authors require an authenticated user ID. A platform agent message also records the active platform grant used. System messages require `author_type = system` and no human grant.
- The author user and platform grant must resolve to the same principal when both are present.
- The customer projection returns sender as a safe class (for example `you` or `nestora_support`), not staff personal details.

### 7.3 Immutability and redaction

- Ordinary roles cannot UPDATE/DELETE message body, author, visibility, case ID or created time.
- A message correction creates a new message or a controlled redaction record/event.
- Redaction hides content from normal projections but does not silently erase evidence under a legal hold.
- Redaction must record actor, reason, time and policy/legal basis in the event/audit system.
- Message bodies must not be copied into generic audit JSON, traces, metrics or error logs.

## 8. `support_case_events` — append-only case history

### 8.1 Proposed columns

| Column | Type | Nullable | Notes |
|---|---|---:|---|
| `id` | UUID PK | No | Event ID |
| `support_ticket_id` | UUID FK | No | Parent case |
| `sequence_no` | BIGINT | No | Per-case monotonic sequence |
| `event_key` | VARCHAR(100) | No | Controlled event catalogue |
| `actor_type` | actor_type | No | Human, system or provider attribution |
| `actor_user_id` | UUID FK users | Yes | Actor identity |
| `actor_platform_admin_grant_id` | UUID FK platform_admin_grants | Yes | Active platform grant where applicable |
| `from_status` | support_ticket_status | Yes | Previous state, if transition |
| `to_status` | support_ticket_status | Yes | New state, if transition |
| `reason_key` | VARCHAR(80) | Yes | Controlled reason code |
| `metadata` | JSONB | Yes | Allow-listed non-sensitive event metadata only |
| `request_id` | VARCHAR(120) | Yes | Request correlation |
| `correlation_id` | VARCHAR(120) | Yes | Cross-system correlation |
| `occurred_at` | TIMESTAMPTZ(3) | No | Event instant |

### 8.2 Event invariants

- Unique `(support_ticket_id, sequence_no)`.
- Sequence is allocated while locking the case row or using a transactionally safe event-sequence mechanism.
- Case projection update and event insert commit in the same transaction.
- Events are append-only to application roles. Do not UPDATE an old event to rewrite history.
- Event metadata has a strict schema per `event_key`; reject arbitrary customer JSON.
- No secrets, OTP, tokens, raw documents, full message bodies, provider payloads or unnecessary PII in metadata.
- A missing event insert causes the associated command transaction to roll back.
- Event history records assignment, handoff, priority/classification change, resolution, closure, reopen, redaction, evidence state, support access and clock calculation references.

Events do not replace the dedicated message, evidence, assignment or statutory-grievance records.

## 9. `support_assignments` — current owner and handoff history

### 9.1 Proposed columns

- `id UUID PK`
- `support_ticket_id UUID NOT NULL`
- `queue_key VARCHAR(80) NOT NULL`
- `assigned_platform_admin_grant_id UUID NULL`
- `assigned_by_platform_admin_grant_id UUID NOT NULL`
- `handoff_reason_key VARCHAR(80) NULL`
- `handoff_note_reference VARCHAR(120) NULL` (reference to restricted internal note, not a duplicate body)
- `accepted_at TIMESTAMPTZ(3) NULL`
- `started_at TIMESTAMPTZ(3) NOT NULL`
- `ended_at TIMESTAMPTZ(3) NULL`
- `created_at TIMESTAMPTZ(3) NOT NULL`

### 9.2 Invariants

- One active assignment per case at most. Use a partial unique index where `ended_at IS NULL`.
- Queue-only ownership may be allowed before a named agent accepts; the queue must be actively monitored by an approved operating model.
- A named assignee must have a current eligible platform grant with Support Agent capability.
- The assigning actor must have `platform.support.assign` and must not self-elevate.
- Assignment changes close the old assignment and insert a new row in one transaction.
- Handoff preserves ticket `received_at`, open age, SLA instance and statutory deadlines.
- Reassignment/revocation/agent departure cannot silently leave a P0/P1 case without a monitored queue.
- The ticket row must not keep a separately mutable assigned-agent pointer as a second source of truth; query the active assignment.

## 10. `support_tasks` — internal follow-up actions

Proposed columns:

- `id UUID PK`, `support_ticket_id UUID NOT NULL`;
- `task_key VARCHAR(100) NOT NULL`, `title VARCHAR(180) NOT NULL`;
- `status VARCHAR(24) NOT NULL` with an explicit CHECK allow-list: `open`, `in_progress`, `waiting`, `completed`, `cancelled`;
- `assigned_platform_admin_grant_id UUID NULL`, `queue_key VARCHAR(80) NULL`;
- `due_at TIMESTAMPTZ(3) NULL`, `completed_at TIMESTAMPTZ(3) NULL`;
- `completion_reason_key VARCHAR(80) NULL`, `created_by_platform_admin_grant_id UUID NOT NULL`;
- `created_at`, `updated_at`, `version INTEGER DEFAULT 1`.

Tasks are internal workflow data. They are not customer messages and do not create or pause statutory clocks by themselves. Duplicate task prevention uses a case/task key or idempotency identity selected by the use case. Task completion must be an audited command.

## 11. `support_case_evidence` — private evidence references

### 11.1 Proposed columns

- `id UUID PK`, `support_ticket_id UUID NOT NULL`;
- `support_message_id UUID NULL` (optional parent customer-visible or internal message);
- `storage_key TEXT NOT NULL`, `object_version_id VARCHAR(180) NULL`;
- `original_filename VARCHAR(255) NOT NULL`, `mime_type VARCHAR(120) NOT NULL`;
- `size_bytes BIGINT NOT NULL`, `checksum_sha256 CHAR(64) NOT NULL`;
- `classification VARCHAR(40) NOT NULL` fixed to `PLATFORM_RESTRICTED`;
- `scan_status VARCHAR(24) NOT NULL` CHECK: `pending_scan`, `clean`, `rejected`, `scan_error`, `quarantined`;
- `source_key VARCHAR(40) NOT NULL` CHECK: `customer_upload`, `agent_upload`, `provider_reference`, `system_generated`;
- `uploaded_by_user_id UUID NULL`, `uploaded_by_platform_admin_grant_id UUID NULL`;
- `retention_policy_key VARCHAR(100) NOT NULL`, `retention_until TIMESTAMPTZ(3) NULL`;
- `quarantined_at TIMESTAMPTZ(3) NULL`, `deleted_at TIMESTAMPTZ(3) NULL`, `created_at TIMESTAMPTZ(3) NOT NULL`.

### 11.2 Storage and visibility rules

- Evidence is always in private `PLATFORM_RESTRICTED` storage; it never inherits public listing visibility.
- A case attachment does not become readable to every participant or every agent assigned to another case.
- Customer upload must use a server-created upload intent bound to case, actor, object key, size/type limits, expiry and one-time completion.
- Do not create customer attachment API routes until CS-DEC-013 and the file-storage security review are approved.
- Validate actual object size, checksum and MIME/content signature after upload; browser metadata is not authoritative.
- Malware scan and quarantine run before staff preview/download.
- Download rechecks current requester/agent role, case assignment, evidence visibility, grant scope and legal hold.
- Store object keys and version metadata, never permanent public URLs or client-supplied object keys.
- Signed URLs are short-lived, case-scoped and excluded from logs, analytics, notification previews and support messages.
- Evidence replacement creates a new evidence row/object version. Never overwrite an original without preservation.
- A rejected or quarantined object is not available through the message endpoint.

## 12. Typed resource links — no generic polymorphic pointer

A support case may need operational context about a Nestora resource. A link is a reference for routing/investigation, not authority to read the target.

Use typed link tables with real foreign keys. The initial set is:

| Link table | Target table | Same-org key |
|---|---|---|
| `support_case_listing_links` | `listings` | `(organization_id, listing_id)` |
| `support_case_application_links` | `rental_applications` | `(organization_id, application_id)` |
| `support_case_tenancy_links` | `tenancies` | `(organization_id, tenancy_id)` |
| `support_case_invoice_links` | `invoices` | `(organization_id, invoice_id)` |
| `support_case_payment_links` | `payments` | `(organization_id, payment_id)` |
| `support_case_maintenance_links` | `maintenance_requests` | `(organization_id, maintenance_request_id)` |
| `support_case_subscription_links` | `subscriptions` or `subscription_invoices` | Domain-specific org/version key |

Each link row contains `id`, `support_ticket_id`, `organization_id`, the typed target UUID, `relation_key VARCHAR(60)`, `linked_by_user_id`, `created_at`, and a uniqueness key on case + target. Composite foreign keys must prove that both the case context and target are associated with the same organization. Organization-only context can use the ticket's `organization_id` plus the existing organizations FK; do not create a fake polymorphic target.

Implementation rules:

- Every target row must expose the required composite unique key before a composite FK is added.
- A link cannot be created merely because a requester supplied an ID.
- At link creation, verify requester relationship using the owning domain policy: owner/staff membership and scope, verified tenant/tenancy relation, applicant/listing relationship, or payment-party relation.
- Removing a link is an audited unlink command; it does not delete the target.
- Link DTOs expose only an approved label and minimal safe reference. No related invoice/payment/agreement body is embedded.
- A platform agent needs a separate support-access grant before opening any private target resource.
- Cross-organization multi-target support cases are not part of the initial contract. Create separate cases unless an approved cross-org workflow and privacy model is introduced.

If the existing implementation later chooses a single generic link table, it must add a database-enforced target-type/target-FK consistency mechanism and prove same-organization integrity. A string type + UUID alone is not sufficient.

## 13. `support_sla_instances` — internal service clocks only

Proposed columns:

- `id UUID PK`, `support_ticket_id UUID NOT NULL`;
- `clock_kind VARCHAR(24)` fixed to `internal_service`;
- `target_key VARCHAR(80) NOT NULL`, `policy_version VARCHAR(80) NOT NULL`;
- `clock_basis VARCHAR(24) NOT NULL` CHECK: `elapsed_time` or `business_time`;
- `timezone VARCHAR(64) NOT NULL` when business-time calculation requires it;
- `started_at TIMESTAMPTZ(3) NOT NULL`, `due_at TIMESTAMPTZ(3) NOT NULL`;
- `met_at TIMESTAMPTZ(3) NULL`, `breached_at TIMESTAMPTZ(3) NULL`;
- `current_state VARCHAR(20) NOT NULL` CHECK: `running`, `paused`, `met`, `breached`, `cancelled`;
- `created_at TIMESTAMPTZ(3) NOT NULL`.

One instance represents one specific target (acknowledgement, first substantive response, next update or internal resolution). Store the calculated target and policy version so historical results can be reproduced. Clock calculations do not infer statutory obligations.

## 14. `support_sla_events` — append-only internal clock history

Columns: `id`, `support_sla_instance_id`, `event_key` (`started`, `paused`, `resumed`, `met`, `breached`, `cancelled`), `actor_type`, `actor_user_id NULL`, `reason_key NULL`, `occurred_at`, `metadata JSONB NULL`.

- One event per unique command/idempotency identity.
- Pause/resume is allowed only for the approved internal SLA policy.
- Customer-waiting, provider-waiting and legal-waiting states do not automatically pause an internal clock.
- An event must never move the due timestamp without creating a new policy-versioned SLA instance and retaining the prior instance.
- Clock events are append-only and are not deleted when a case is reopened.

## 15. `support_statutory_grievances` — separate legal register

This table is conditional. Create/use it only after counsel has confirmed the legal regime, Nestora entity/role, designated officer, intake trigger and clock rule.

Proposed fields:

- `id UUID PK`, `support_ticket_id UUID NOT NULL`;
- `legal_entity_key VARCHAR(100) NOT NULL`, `jurisdiction_key VARCHAR(80) NOT NULL`;
- `obligation_subject_kind VARCHAR(40) NOT NULL` (`e_commerce_entity`, `marketplace_seller`, `intermediary` or another counsel-approved subject), `obligation_rule_key VARCHAR(80) NOT NULL` and the exact obligated entity/party reference;
- `regime_key VARCHAR(100) NOT NULL`, `instrument_reference VARCHAR(240) NOT NULL`;
- `instrument_version_date DATE NOT NULL`, `applicability_decision_reference VARCHAR(180) NOT NULL`;
- `applicability_status VARCHAR(24) NOT NULL` CHECK: `under_review`, `applicable`, `not_applicable`;
- `designated_officer_reference VARCHAR(180) NULL`;
- `received_at TIMESTAMPTZ(3) NOT NULL`;
- `acknowledgement_due_at TIMESTAMPTZ(3) NULL`, `redress_due_at TIMESTAMPTZ(3) NULL` (summary/projection only; independent clock instances below are authoritative for each statutory period);
- `acknowledged_at TIMESTAMPTZ(3) NULL`, `response_sent_at TIMESTAMPTZ(3) NULL`, `disposed_at TIMESTAMPTZ(3) NULL`;
- `calendar_policy_version VARCHAR(80) NOT NULL`, `reviewed_by_user_id UUID NOT NULL`, `reviewed_at TIMESTAMPTZ(3) NOT NULL`;
- `created_at`, `updated_at`.

A case may have multiple grievance records only when separate applicable regimes/entities require distinct records. Use a unique key agreed with Legal (for example case + legal entity + regime + instrument version). A not-applicable outcome requires reviewer and reason evidence; it must not silently delete the record.

**Critical separation:** statutory deadline columns are calculated from counsel-approved law/policy and receipt evidence. They are never copied from internal SLA targets. No generic `paused_at`, `snoozed_until` or support-queue pause may stop a statutory clock.

### 15.1 Additional statutory register fields and effective-date evidence

The conditional register must additionally support, where approved:
- `service_scope_key`, `supplier_role_key`, `consumer_scope_key`, `obligation_subject_kind`, `obligation_rule_key` and counsel-defined applicability/content scope;
- `complaint_content_classification_key` and statutory inclusion/exclusion evidence where an IT Rules special clock is considered;
- `source_channel_key`, `external_reference`, `source_received_at`, `received_at`, `ingested_at`, `recorded_by_officer_at`, `source_timezone`, `receipt_basis_key` and receipt evidence reference;
- `legal_decision_version`, `instrument_effective_from`, `instrument_effective_to`, `policy_version`, `deadline_boundary_rule` and `calculation_code_version`;
- `acknowledgement_policy_key`, `acknowledgement_due_at`, `acknowledged_at`, dispatch/delivery evidence;
- `original_complaint_snapshot_ref` and hash; separate `officer_recorded_complaint_snapshot_ref`, hash, version, author and timestamp;
- `recorded_copy_due_at`, `recorded_copy_sent_at` and dispatch/delivery evidence for the amended Rule 4(5) period where applicable;
- `redressal_due_at`, `response_sent_at`, `corrective_action_completed_at`, `redressed_at`, decision reference and evidence; and
- formal officer appointment/deputy reference and appointment version.

Keep source complaint and officer-recorded copy as immutable separate snapshots. A delayed ingest must not overwrite authoritative receipt. A policy amendment must not rewrite historical calculations. Legal approval is required for receipt semantics, one-calendar-month boundary/timezone, transitional cases and what constitutes redressal.

The 2026 E-Commerce Amendment (G.S.R. 789(E), 9 September 2026) commences 1 January 2027. The additional recorded-complaint copy and mandatory NCH convergence requirements must be effective-dated; do not assert they are already operative on 30 November 2026.

### 15.2 Intermediary authorised-order response — conditional on counsel applicability

A Rule 3(1)(d) court order or reasoned written intimation may exist without any user grievance/support ticket. Do not fabricate a `support_tickets` row or `support_statutory_grievances` row merely to represent the order. Use a dedicated controlled aggregate.

Proposed `support_intermediary_order_responses` fields: `id UUID PK`, `legal_entity_key VARCHAR(100) NOT NULL`, `computer_resource_key VARCHAR(120) NOT NULL`, `applicable_rule_keys VARCHAR(80)[] NOT NULL` (controlled values include Rule 3(1)(d) and Rule 3(2)(a)(ii)), `issuing_court_or_authority VARCHAR(180) NOT NULL`, `issuing_officer_name VARCHAR(180) NULL`, `issuing_officer_rank VARCHAR(120) NULL`, `authority_or_delegation_reference VARCHAR(240) NULL`, `statutory_power_reference VARCHAR(240) NOT NULL`, `written_instrument_reference VARCHAR(240) NOT NULL`, `instrument_storage_key TEXT NOT NULL`, `instrument_hash_sha256 CHAR(64) NOT NULL`, `content_identifier TEXT NULL` (required when Rule 3(1)(d) applies), `content_version_reference VARCHAR(240) NULL`, `received_at TIMESTAMPTZ(3) NOT NULL`, `actual_knowledge_at TIMESTAMPTZ(3) NULL` (required for Rule 3(1)(d)), `validated_by_user_id UUID NOT NULL`, `validated_at TIMESTAMPTZ(3) NOT NULL`, `action_due_at TIMESTAMPTZ(3) NULL` (required for Rule 3(1)(d); no numeric deadline is invented for Rule 3(2)(a)(ii)), `removed_or_disabled_at TIMESTAMPTZ(3) NULL`, `action_evidence_reference TEXT NULL`, `acknowledged_at TIMESTAMPTZ(3) NULL` (Rule 3(2)(a)(ii) where applicable), `acknowledgement_evidence_reference TEXT NULL`, `status VARCHAR(32) NOT NULL`, `exception_reason TEXT NULL`, timestamps. Store the original instrument and the exact affected content/version; do not store only a free-text summary. `action_due_at` must be calculated from the legally validated actual-knowledge event under the approved policy, no later than three hours, while the operational instruction remains to act as early as possible.

Validation must establish the issuing court/authority, the officer's written delegation and rank where Rule 3(1)(d) requires an officer intimation, the reasoned written instrument and the exact content/resource scope. Where Rule 3(2)(a)(ii) applies, record receipt and acknowledgement of the order/notice/direction; that clause states no numeric acknowledgement period, so do not create a statutory deadline. For Government/agency intimations, prove that the officer was authorised by written order for this purpose and is not below Joint Secretary/equivalent, or Director/equivalent where no officer at Joint Secretary rank is appointed. For police-administration intimations, prove that the officer is not below Deputy Inspector General of Police and is especially authorised by the Appropriate Government. Verify that the written intimation specifies the legal basis/statutory provision, nature of unlawful act and exact URL/identifier/electronic location. The Rules provide for monthly review of such intimations by an officer not below Secretary of the concerned Appropriate Government; preserve available review/provenance details without making Nestora the authority responsible for that Government review. A user complaint, unsupported email or unverified provider request must not be promoted into a Rule 3(1)(d) order record. Rejected/invalid orders retain provenance and reason without starting a statutory three-hour action clock.

### 15.3 Intermediary preservation and appeal records — conditional on counsel applicability

Where an intermediary is subject to Rule 3(1)(g), retain a specific preservation record for information and associated records removed/disabled after the Rule 3(1)(d) actual-knowledge path, voluntarily on a Rule 3(1)(b) violation, or on a grievance under Rule 3(2). Preserve for at least 180 days for investigation, or longer where a court or lawfully authorised Government agency requires it.

Proposed `support_statutory_preservations` fields: `id UUID PK`, `support_statutory_grievance_id UUID NULL`, `support_intermediary_order_response_id UUID NULL`, `source_trigger_reference TEXT NOT NULL`, `trigger_rule_key VARCHAR(80) NOT NULL`, `legal_entity_key VARCHAR(100) NOT NULL`, `content_reference TEXT NOT NULL`, `object_version_id VARCHAR(180) NULL`, `content_hash_sha256 CHAR(64) NULL`, `associated_record_reference TEXT NULL`, `removed_or_disabled_at TIMESTAMPTZ(3) NOT NULL`, `preserve_until TIMESTAMPTZ(3) NOT NULL`, `legal_hold_reference UUID NULL`, `court_or_authority_order_reference VARCHAR(180) NULL`, `reason_key VARCHAR(80) NOT NULL`, `created_at`, `released_at TIMESTAMPTZ(3) NULL`, `release_actor_reference VARCHAR(180) NULL`, `release_reason TEXT NULL`. Preserve evidence without vitiating integrity; a later lawful extension appends a new hold/extension event and does not shorten the original minimum period. Access is restricted and every view/export is audited.

Rule 3A appeals must not be mixed into the underlying complaint's resolution state. Where an appeal is filed with the Grievance Appellate Committee (GAC), retain a separate appeal record.

Proposed `support_statutory_appeals` fields: `id UUID PK`, `support_statutory_grievance_id UUID NOT NULL`, `appeal_body_key VARCHAR(60) NOT NULL` (for example `grievance_appellate_committee`), `underlying_rule_key VARCHAR(80) NOT NULL`, `trigger_basis_key VARCHAR(80) NOT NULL`, `grievance_officer_decision_reference VARCHAR(180) NULL`, `communication_received_at TIMESTAMPTZ(3) NULL`, `appeal_filed_at TIMESTAMPTZ(3) NOT NULL`, `appeal_reference VARCHAR(180) NULL`, `appeal_status VARCHAR(32) NOT NULL`, `odr_case_reference VARCHAR(180) NULL`, `decision_received_at TIMESTAMPTZ(3) NULL`, `decision_reference VARCHAR(180) NULL`, `compliance_due_at TIMESTAMPTZ(3) NULL`, `compliance_completed_at TIMESTAMPTZ(3) NULL`, `compliance_report_reference TEXT NULL`, `policy_version VARCHAR(80) NOT NULL`, timestamps. Rule 3A(6) requires the entire GAC appeal process from filing to decision to be digital via an online dispute resolution mechanism. Rule 3A(3) gives 30 days from receipt of the Grievance Officer communication; where the grievance is unresolved without such communication, preserve the trigger basis and obtain counsel's interpretation rather than inventing a start date.


## 16. `support_statutory_clock_instances` and `support_statutory_clock_events` — independent statutory clocks

One statutory obligation or authorised-order response may require multiple independent clocks (for example, intermediary 24-hour acknowledgement, seven-day resolution and a separately eligible 36-hour, two-hour or three-hour action). Do not force these into one `redress_due_at` value or reuse an internal support SLA record. A Rule 3(1)(d) three-hour action may have no customer grievance; link it directly to `support_intermediary_order_responses` rather than creating a synthetic complaint.

Proposed `support_statutory_clock_instances` fields: `id UUID PK`, `support_statutory_grievance_id UUID NULL`, `support_intermediary_order_response_id UUID NULL`, `clock_kind VARCHAR(60) NOT NULL`, `trigger_event_key VARCHAR(80) NOT NULL`, `triggered_at TIMESTAMPTZ(3) NOT NULL`, `due_at TIMESTAMPTZ(3) NOT NULL`, `policy_version VARCHAR(80) NOT NULL`, `calculation_code_version VARCHAR(80) NOT NULL`, `timezone_key VARCHAR(80) NULL`, `boundary_rule_key VARCHAR(80) NOT NULL`, `completed_at TIMESTAMPTZ(3) NULL`, `completion_event_key VARCHAR(80) NULL`, `completion_evidence_ref TEXT NULL`, `status VARCHAR(24) NOT NULL`, timestamps. Clock kinds are controlled by the approved policy, for example `acknowledgement`, `resolution`, `specified_content_removal_36h`, `individual_content_action_2h` or `authorised_order_removal_3h`.

Proposed `support_statutory_clock_events` fields: `id`, `support_statutory_grievance_id UUID NULL`, `support_intermediary_order_response_id UUID NULL`, `support_statutory_clock_instance_id UUID NULL`, `event_key`, `event_at`, `actor_user_id`, `legal_reason_reference`, `source_reference`, `policy_version`, `recorded_at`. Events include receipt by each obligated party, applicability, each distinct clock start/calculation, acknowledgement, resolution, recorded-copy dispatch, 36-hour removal completion, two-hour remove/disable action, three-hour authorised-order removal, preservation start/extension/release, GAC appeal filing/decision/compliance and counsel-approved correction. Original receipt and each original due instant remain preserved; corrections append a new calculation event with the legal reason and evidence.

Required relationship/integrity: each `support_statutory_clock_instances` row must reference exactly one parent: a statutory grievance or an authorised-order response; add a CHECK requiring one parent ID and prohibiting both. Each event-to-clock reference must prove that its grievance/order-response parent matches the clock's parent. A clock instance is immutable in its trigger, due instant, policy and calculation version after creation; a legal correction creates a superseding instance/event with a reference to the prior calculation. A 36-hour or two-hour instance cannot be created unless the approved content classification and statutory inclusion/exclusion evidence are present. A three-hour instance requires a validated `support_intermediary_order_responses` parent, authority evidence, exact instrument and actual-knowledge receipt evidence.

## 17. `support_access_grants` relationship

The existing governance-owned `support_access_grants` model remains the sole access-grant system. This document does not create a second grant or impersonation mechanism.

Minimum integrity:
- grant references one case, one platform grant/actor, one organization/resource scope, purpose/reason, approver where required, start, expiry and revocation;
- approval is separate from request and execution;
- grant cannot outlive the case/agent's active assignment or platform grant under approved governance policy;
- every protected resource request rechecks current assignment, platform permission, grant state, expiry and exact scope;
- a case ID, support assignment or evidence record alone never grants organization access;
- grant expiry/revocation blocks the next request; cached authorization cannot extend it;
- case closure/reassignment triggers grant revocation or an explicit policy-proven denial;
- grant, use, denied use, expiry and revocation are audit events.

Do not broaden the existing JSONB scope field without reviewing ADMIN-GOVERNANCE.md and AUTHORIZATION.md. Prefer typed scope rows or a strictly validated versioned schema if the grant scope becomes complex.

## 18. Case participants and proxy access

The initial requester API is requester-only. Do not create participant rows or expose sharing until CS-DEC-014 approves:

- who may add a co-occupant, guardian, employee or representative;
- how authority is verified and expires;
- what message/evidence categories each participant may see;
- who can withdraw or revoke access;
- how legal representative or joint complaint relationships are recorded.

When approved, use a dedicated `support_case_participants` table with case, principal, relationship, visibility policy, verification evidence reference, invited/accepted/revoked times, inviter and audit. A participant must not inherit the requester's access to unrelated business resources. Do not solve proxy access by changing the case's `requester_user_id`.

## 19. Key relationships

- `support_tickets.requester_user_id → users.id`
- `support_tickets.organization_id → organizations.id` (nullable context)
- `support_messages.support_ticket_id → support_tickets.id`
- `support_case_events.support_ticket_id → support_tickets.id`
- `support_assignments.support_ticket_id → support_tickets.id`
- `support_tasks.support_ticket_id → support_tickets.id`
- `support_case_evidence.support_ticket_id → support_tickets.id`
- `support_case_evidence.support_message_id → support_messages.id` (same case)
- Typed link rows → ticket and exact same-organization target.
- `support_sla_instances.support_ticket_id → support_tickets.id`
- `support_sla_events.support_sla_instance_id → support_sla_instances.id`
- `support_statutory_grievances.support_ticket_id → support_tickets.id`
- `support_intermediary_order_responses` — independent legal entity/order/content evidence aggregate; captures Rule 3(1)(d) action and Rule 3(2)(a)(ii) receipt/acknowledgement where applicable; no synthetic customer ticket required
- `support_statutory_clock_instances.support_statutory_grievance_id → support_statutory_grievances.id` OR `support_intermediary_order_response_id → support_intermediary_order_responses.id`; exactly one parent per clock instance
- `support_statutory_clock_events.support_statutory_clock_instance_id → support_statutory_clock_instances.id`; event parent IDs must match the clock instance's parent
- `support_statutory_clock_events.support_statutory_grievance_id → support_statutory_grievances.id` OR `support_intermediary_order_response_id → support_intermediary_order_responses.id`, matching the clock instance parent
- `support_statutory_preservations.support_statutory_grievance_id → support_statutory_grievances.id` where tied to a grievance; `support_statutory_preservations.support_intermediary_order_response_id → support_intermediary_order_responses.id` where tied to a Rule 3(1)(d) order
- `support_statutory_appeals.support_statutory_grievance_id → support_statutory_grievances.id`; retain digital ODR case/decision reference
- `support_access_grants.support_ticket_id → support_tickets.id`

All history/evidence relations use `ON DELETE RESTRICT`; do not cascade-delete case history when a user, organization or platform grant is disabled.

## 20. Required indexes and uniqueness

Recommended indexes (exact names finalized with the migration):

- Unique `support_tickets(public_reference)`.
- `support_tickets(requester_user_id, created_at DESC, id DESC)` for requester case list.
- `support_tickets(status, received_at)` for restricted support queue reporting.
- `support_tickets(organization_id, created_at)` when organization context is present.
- Unique `support_messages(support_ticket_id, id)` candidate key for same-case evidence relation.
- `support_messages(support_ticket_id, created_at, id)` for chronology.
- `support_messages(support_ticket_id, visibility, created_at, id)` for visibility-filtered queries.
- Unique `support_case_events(support_ticket_id, sequence_no)`.
- `support_case_events(support_ticket_id, occurred_at, sequence_no)`.
- Partial unique active assignment per ticket where `ended_at IS NULL`.
- `support_assignments(assigned_platform_admin_grant_id, started_at DESC)` where assigned grant is not null.
- `support_tasks(support_ticket_id, status, due_at)`.
- Unique `support_case_evidence(storage_key, object_version_id)` under the chosen object-store version semantics.
- `support_case_evidence(support_ticket_id, created_at)`.
- `support_sla_instances(support_ticket_id, current_state, due_at)`.
- `support_statutory_grievances(applicability_status, redress_due_at)` for restricted deadline monitoring.
- `support_statutory_clock_instances(status, due_at)` and unique/controlled clock identity per obligation + clock kind + trigger event.
- `support_statutory_preservations(preserve_until, released_at)` and indexed content reference/hash for preservation verification.
- `support_statutory_appeals(appeal_status, appeal_filed_at, decision_received_at)` for restricted GAC tracking.
- `support_intermediary_order_responses(status, actual_knowledge_at, action_due_at)` and unique instrument identity/hash for order-response evidence.
- Unique keys for each typed link table on case + target.
- Partial indexes for unrevoked, unexpired grants and active clock records where useful.

Do not index raw message bodies, filenames or PII-heavy metadata for general search. Full-text search is a separate privacy/retention decision.

## 21. Database checks and foreign-key constraints

### 21.1 Row-local checks

- `priority IN ('P0','P1','P2','P3','P4')`.
- `subject` and message body must be non-empty after normalized whitespace validation in application and, where feasible, DB CHECK.
- `size_bytes > 0` and bounded by the approved upload policy.
- `checksum_sha256` has exactly 64 lowercase hexadecimal characters.
- `redacted_at` requires `redacted_by_user_id` and `redaction_reason_key`.
- `closed_at` is set only when status is closed; `resolved_at` only when status is resolved or a retained resolution projection requires a historical value.
- `expires_at > starts_at` for support access grants.
- `due_at >= started_at` for SLA instance.
- Evidence scan state and timestamps must be consistent (e.g. quarantined requires quarantined_at).

### 21.2 Same-case foreign keys

Use candidate keys and composite FKs:

~~~sql
ALTER TABLE support_tickets
  ADD CONSTRAINT support_tickets_org_id_id_uq UNIQUE (organization_id, id);

ALTER TABLE support_messages
  ADD CONSTRAINT support_messages_case_id_id_uq UNIQUE (support_ticket_id, id);

ALTER TABLE support_case_evidence
  ADD CONSTRAINT support_evidence_message_same_case_fk
  FOREIGN KEY (support_ticket_id, support_message_id)
  REFERENCES support_messages (support_ticket_id, id)
  ON DELETE RESTRICT;
~~~

Where `organization_id` on a ticket is nullable, ordinary composite FKs involving a null organization do not prove an organization relationship. Resource-link tables therefore require a non-null organization context and must use composite FKs to both ticket and target.

### 21.3 Typed link constraints

For each typed link table:

- composite FK to `support_tickets(organization_id, id)`;
- composite FK to the exact target table `(organization_id, id)`;
- `ON DELETE RESTRICT`;
- unique `(support_ticket_id, target_id)`;
- relation key CHECK allow-list;
- no unconstrained target UUID with a `resource_type` string.

If a future link refers to a platform-level incident/moderation record, define a dedicated typed platform link table and platform FK. Do not overload an organization link table.

### 21.4 Actor integrity

For messages, assignments, events and tasks:

- human/system actor class must match actor identifiers;
- a support operator action references an active `platform_admin_grants` row and its authenticated user;
- customer message author equals the ticket requester for the initial self-service contract;
- system messages have no human user/grant and use an allow-listed system event/template;
- the same person cannot satisfy maker-checker with multiple sessions;
- actor attribution is immutable after creation.

### 21.5 Case event and message immutability

- Ordinary application roles get INSERT/SELECT only for append-only event/message tables; no direct UPDATE/DELETE.
- Redaction is a separately authorized command that writes a new event and updates only the controlled redaction projection.
- Ticket status and event insertion occur atomically.
- Assignment closing/opening and corresponding events are atomic.
- Case close/reopen and access-grant revocation are coordinated in one transaction or a safe, fail-closed sequence.
- Database owner/migration role remains a privileged trust boundary and must be separately audited.

## 22. Transaction and concurrency invariants

### 22.1 Case creation

In one database transaction:
1. Resolve idempotency key and normalized request fingerprint.
2. Validate requester and optional resource relationship.
3. Create `support_tickets` with server-derived requester, initial status and priority.
4. Insert first customer-visible `support_messages` row for the initial description.
5. Insert first `support_case_events` event with sequence 1.
6. Insert approved internal SLA instance(s), if policy is active.
7. Insert durable outbox notification intent.
8. Persist idempotency result.
9. Commit and return requester-safe DTO.

A retry with the same key/fingerprint returns the same logical case. Same key/different fingerprint conflicts. No external email/SMS call occurs inside the DB transaction.

### 22.2 Reply and agent note

Lock the ticket row, validate actor/scope/current status, insert message and event, apply only the approved transition, and insert outbox intent in one transaction. Requester replies never choose visibility. Internal notes use a separate command and permission.

### 22.3 Assignment and handoff

Lock the ticket row. End current active assignment, create the new assignment, increment ticket version if the customer-safe representation changed, append assignment event, and enqueue notifications atomically. Do not reset received time or clocks.

### 22.4 Resolve, close and reopen

Use compare-and-swap/version checks or `SELECT FOR UPDATE`. A resolution or closure must append an event and revoke/deny any access grants under governance policy. Reopen does not erase prior resolution or reset the original receipt time. Customer reopen from closed is denied.

### 22.5 Statutory record and clock

Legal classification, statutory clock creation and receipt/acknowledgement evidence must be committed durably. The exact clock must be calculated from counsel-approved legal policy. Do not let ordinary support state changes pause, reset or delete a statutory clock.

## 23. Read-query isolation and DTO projections

### 23.1 Requester projection

Every requester query includes `requester_user_id = authenticated_actor.user_id` in the database predicate. Return:
- public reference;
- subject and approved category label;
- customer-safe status;
- created/updated timestamps;
- customer-visible message stream;
- safe next action and capability hints.

Do not return:
- internal notes;
- queue, assignee, agent grant IDs or platform role metadata;
- staff severity/priority or internal classification;
- support access grant data;
- statutory applicability review, internal due-date notes or legal advice;
- private linked-resource records or storage keys.

### 23.2 Agent projection

Every agent query requires current platform grant, exact permission, active case assignment and any required support grant for linked customer data. An agent may see case messages according to role and message visibility, but this does not automatically authorize linked organization records or evidence downloads.

### 23.3 Pagination and search

- Cursor binds requester or agent scope, filter set, sort and policy version.
- Customer list uses only requester-owned cases.
- Agent queue uses assigned/authorized case scope.
- Internal notes cannot influence customer-visible unread counts or last-customer-visible-activity values.
- Search indexes must be privacy-scoped. No global message search for ordinary Support Agents.

## 24. Retention, legal holds and deletion

No duration is invented here. DATA-LIFECYCLE.md and qualified counsel own the approved retention schedule.

Define distinct retention categories for:
- case metadata and public reference;
- customer-visible messages;
- internal notes;
- case events and audit references;
- assignments and tasks;
- evidence object and metadata;
- notification delivery evidence;
- internal SLA and statutory-grievance evidence;
- support access grants and each sensitive resource-read event.

Required behavior:
- case closure is a lifecycle event, not a deletion trigger;
- evidence may have a shorter retention period than case metadata;
- minimize or redact unnecessary personal data in messages/attachments;
- legal hold applies to exact record/evidence scope and records authority, actor, reason, review date and release;
- deletion worker checks holds and all linked specialist records before deleting object bytes;
- object deletion, metadata tombstone, processor deletion and backup tombstone replay must be consistent;
- preserved financial, statutory or security evidence remains restricted and minimized;
- account deletion/anonymization cannot cascade-delete cases or messages needed for a lawful retention duty;
- a user-facing deletion response distinguishes removed, anonymized, retained-under-duty and pending-backup states.

If the common legal-hold registry is not yet represented in the canonical schema, add and approve that shared model before enabling evidence deletion; do not invent an unlinked boolean `is_legal_hold` as the only control.

## 25. Privacy, security and abuse controls

- Requester case queries are scoped in SQL, not filtered in the frontend.
- Agent queue access checks assignment at every read.
- Support grants are rechecked at every linked-resource access.
- Message visibility is enforced in repository/query and DTO layers.
- Public references do not authenticate callers.
- Idempotency keys are hashed/scoped and do not contain message content in logs.
- Rate-limit create/reply/reopen and prevent case enumeration.
- Validate subject/body length, Unicode normalization and encoding.
- Escape text on display; do not render raw HTML.
- Scrub PII and secrets from telemetry.
- Quarantine evidence until scan passes.
- Signed URLs are short-lived, single-purpose and absent from logs.
- Support agent access, note reads, evidence reads and exports are audited.
- A platform role is not a blanket override of tenant, financial, identity-document or organization access policies.

## 26. Migration and backfill strategy

The current schema has a minimal `support_tickets` definition containing a free-text `description` and a direct assigned-grant pointer. The target model separates initial description into a first message and assignment into history.

Before migration:
1. Inspect actual Prisma models, migrations and production/staging data. Do not assume the docs describe current deployed state.
2. Add new tables and nullable/compatible columns first.
3. Backfill one initial customer-visible message from each non-empty legacy description, preserving original created timestamp and creator where available; record migration source ID.
4. Backfill each existing `assigned_platform_admin_grant_id` into one active `support_assignments` row only after validating the grant and ticket; preserve the original value in a migration audit report.
5. Backfill `received_at` from the earliest reliable existing case timestamp; never fabricate a more precise time.
6. Generate a stable non-guessable public reference for every legacy case and verify uniqueness.
7. Add indexes concurrently where supported and validate FKs with staged `NOT VALID` / `VALIDATE CONSTRAINT` where appropriate.
8. Deploy dual-read/dual-write only if a safe compatibility window is required; define a single cutover point.
9. Stop writing legacy description/assignment columns after successful backfill and verified readers.
10. Drop legacy columns only in a later contract migration after rollback window and deployed-version compatibility are confirmed.

No destructive migration, mass nullification or production migration is authorized by this document.

## 27. Required test matrix

### Referential integrity
- Message/evidence/event/assignment/task cannot reference a nonexistent case.
- Evidence message reference must belong to the same case.
- Typed link cannot reference a resource in another organization.
- Ticket/resource links cannot be created from a client-supplied ID without relationship validation.
- Deleting a case or user with retained history is restricted.

### Visibility and authorization
- Requester A cannot read/list/reply/reopen requester B's case.
- Customer message endpoint never returns an internal note.
- An internal note cannot be created through customer API or changed to customer-visible by PATCH.
- Agent without active assignment cannot read case.
- Agent assignment without a separate support grant cannot read linked customer resource.
- Grant expiry/revocation blocks the next request.
- Case IDs, references and cursors cannot be used as bearer capabilities.

### State and concurrency
- Concurrent case creation with same idempotency key creates one case.
- Concurrent reply retries create one message/event/outbox.
- Concurrent assignment commands leave at most one active assignment.
- Concurrent resolution/reopen commands obey state/version rules.
- Sequence numbers are unique and monotonic per case.
- Case event and ticket state cannot diverge on rollback.
- Reopen preserves original received time and statutory deadline.

### Evidence and retention
- Quarantined/scan-failed evidence cannot be downloaded.
- Wrong case, wrong requester, wrong agent, wrong grant or wrong visibility denies evidence access.
- Signed URL is not persisted in message/audit/analytics.
- Legal hold blocks deletion and is replayed after backup restore.
- Evidence deletion does not delete case/event metadata unless approved retention permits.

### SLA and statutory clocks
- Internal SLA calculation uses the stored policy version and timezone/calendar.
- Pauses/resumes append events and cannot rewrite original start/target.
- No ordinary case state pauses a statutory clock.
- Statutory due dates require a linked applicability decision and instrument version.
- Legal deadline correction preserves prior calculated value and evidence.

Use real PostgreSQL with independent connections for concurrency and RLS/authorization boundary tests. Unit tests alone are not sufficient.

## 28. Approval-gated decisions

| ID | Decision | Owner | Required evidence |
|---|---|---|---|
| SUP-DB-001 | Final table inventory and requester-only baseline | Backend / Product | Reviewed ERD and API traceability |
| SUP-DB-002 | Category/channel allow-lists and priority assignment policy | Product / Support Ops | Approved taxonomy and triage policy |
| SUP-DB-003 | Customer reopen window | Product / Support Ops / Legal | Approved policy and boundary tests |
| SUP-DB-004 | Message retention and redaction rules | Privacy / Legal | Record-category retention schedule |
| SUP-DB-005 | Customer evidence upload and allowed file types/limits | Security / Product | Threat model, scanner/storage tests, CS-DEC-013 |
| SUP-DB-006 | Support participants/proxy access | Product / Legal / Security | CS-DEC-014 decision and relationship model |
| SUP-DB-007 | Internal support SLA clock basis/calendar | Support Ops | Staffed operating model and clock policy |
| SUP-DB-008 | Statutory grievance table and clock applicability | Legal | Dated counsel decision and designated officer |
| SUP-DB-009 | Common legal-hold registry integration | Privacy / Legal / Database | Shared hold schema, scope and restore tests |
| SUP-DB-010 | Exact support-access grant scope schema | Security / Governance | ADMIN-GOVERNANCE alignment and negative tests |
| SUP-DB-011 | Cross-organization/multi-resource case linking | Product / Security | Approved privacy and ownership model |
| SUP-DB-012 | Backfill and compatibility plan for legacy tickets | Backend / Database / Operations | Data inventory, dry-run report, rollback plan |

No approval is implied by authoring this document. Unresolved choices must remain feature-gated.

## 29. Implementation sequence

1. Approve requester-only persistence baseline, category keys, channel and status policy.
2. Review case/message/event/assignment ERD and exact composite FK strategy.
3. Add core case tables, messages, events and assignment history.
4. Add idempotent create/reply/resolution use cases with transactional outbox/audit.
5. Add requester/agent repository projections and authorization tests.
6. Add typed links and verify that linked-resource access remains separate.
7. Approve and implement evidence storage/upload/scan only after security review.
8. Approve internal SLA policy and implement versioned internal clocks.
9. Add statutory grievance persistence only after counsel confirms applicability and exact rules.
10. Execute migration/backfill dry run, PostgreSQL integration tests and restore/retention exercise.
12. Prove Rule 3(1)(g) preservation minimums/extensions, Rule 3(1)(d) authorised-order provenance/three-hour action evidence, and Rule 3A appeal/order compliance where the intermediary regime applies.
11. Obtain Support Operations staffing, Security, Privacy and Legal go-live approval before enabling the customer service.

## 30. Definition of done

AUD-004 is ready to close only when:

- canonical schema and constraints contain the approved table/column contract;
- typed links have real same-organization foreign keys;
- message visibility and requester/agent projections pass negative authorization tests;
- case event and assignment history are append-only and concurrency-safe;
- idempotent create/reply flows persist outbox and audit facts atomically;
- evidence storage, scanning, access and deletion are reviewed before attachments are enabled;
- internal and statutory clocks are distinct and backed by approved policies;
- legal holds and retention are integrated end-to-end;
- migration/backfill and rollback are rehearsed against representative data;
- PostgreSQL constraint, API contract, access-control, race and lifecycle tests pass;
- exact implementation commit and evidence are linked in the audit register.

**This document is a design contract, not proof of implementation or operational readiness.**

## 31. Related source-of-truth documents

- [Database Schema](DATABASE-SCHEMA.md)
- [Database Constraints](DATABASE-CONSTRAINTS.md)
- [Database Migrations](DATABASE-MIGRATIONS.md)
- [State Machines](STATE-MACHINES.md)
- [API Routes](API-ROUTES.md)
- [API Contracts](API-CONTRACTS.md)
- [API Business Logic](API-BUSINESS-LOGIC.md)
- [Authorization](AUTHORIZATION.md)
- [Role and Permissions Matrix](ROLE-PERMISSIONS-MATRIX.md)
- [Admin Governance](ADMIN-GOVERNANCE.md)
- [Customer Support and Grievance Operations](CUSTOMER-SUPPORT-AND-GRIEVANCE-OPERATIONS.md)
- [File Storage](FILE-STORAGE.md)
- [Data Lifecycle](DATA-LIFECYCLE.md)
- [Audit Logging](AUDIT-LOGGING.md)
- [Documentation Consistency Audit](DOCUMENTATION-CONSISTENCY-AUDIT.md)
