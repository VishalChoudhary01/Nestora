# Nestora — Documentation Completion Roadmap

**Status:** Documentation backlog and authoring order  
**Repository:** `VishalChoudhary01/Nestora`  
**Branch:** `docs/architecture-baseline`  
**Purpose:** Define the remaining product, architecture, domain, API, security, payment, and operations documents required before feature implementation.

This file is an index and execution plan. It does not claim that a listed specification is already complete or that the corresponding software is implemented.

---

# 1. Current documentation inventory

The table below inventories Markdown documents under `docs/`, including the design-owned `docs/design/` subdirectory. Every file is listed exactly once; folder grouping does not imply runtime implementation. The presence of a document does not mean its proposed behavior is implemented or approved.

| Document | Scope |
|---|---|
| [`design/README.md`](design/README.md) | Entry point, ownership map and remaining design-system gates. |
| [`design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md`](design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md) | Cross-client accessibility requirements, inclusive interaction and release evidence. |
| [`design/ADR-023-THEME-BOOTSTRAP.md`](design/ADR-023-THEME-BOOTSTRAP.md) | Detailed proposed theme-bootstrap architecture decision; indexed from ADR.md. |
| [`design/DESIGN-SYSTEM.md`](design/DESIGN-SYSTEM.md) | Canonical brand, token, component, shell, responsive, icon and motion specification. |
| [`design/DESIGN-SYSTEM-IMPLEMENTATION-AUDIT.md`](design/DESIGN-SYSTEM-IMPLEMENTATION-AUDIT.md) | Observed repository baseline, design gaps and implementation-readiness status. |
| [`design/DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md`](design/DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md) | Future file-by-file implementation plan and validation sequence. |
| [`ADMIN-GOVERNANCE.md`](ADMIN-GOVERNANCE.md) | admin governance.md specification. |
| [`ADR.md`](ADR.md) | Accepted technical decisions and consequences. |
| [`API-BUSINESS-LOGIC.md`](API-BUSINESS-LOGIC.md) | api business logic.md specification. |
| [`API-CONTRACTS.md`](API-CONTRACTS.md) | api contracts.md specification. |
| [`API-ROUTES.md`](API-ROUTES.md) | api routes.md specification. |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | architecture.md specification. |
| [`AUDIT-LOGGING.md`](AUDIT-LOGGING.md) | audit logging.md specification. |
| [`AUTHENTICATION.md`](AUTHENTICATION.md) | authentication.md specification. |
| [`AUTHORIZATION.md`](AUTHORIZATION.md) | authorization.md specification. |
| [`BACKEND-ARCHITECTURE.md`](BACKEND-ARCHITECTURE.md) | backend architecture.md specification. |
| [`BACKGROUND-JOBS.md`](BACKGROUND-JOBS.md) | background jobs.md specification. |
| [`BACKUP-AND-DISASTER-RECOVERY.md`](BACKUP-AND-DISASTER-RECOVERY.md) | backup and disaster recovery.md specification. |
| [`BUSINESS-RULES.md`](BUSINESS-RULES.md) | business rules.md specification. |
| [`CI-CD-PIPELINE.md`](CI-CD-PIPELINE.md) | ci cd pipeline.md specification. |
| [`CODE-REVIEW-AND-PR-CHECKLIST.md`](CODE-REVIEW-AND-PR-CHECKLIST.md) | code review and pr checklist.md specification. |
| [`CUSTOMER-SUPPORT-AND-GRIEVANCE-OPERATIONS.md`](CUSTOMER-SUPPORT-AND-GRIEVANCE-OPERATIONS.md) | customer support and grievance operations.md specification. |
| [`DATA-LIFECYCLE.md`](DATA-LIFECYCLE.md) | data lifecycle.md specification. |
| [`DATABASE-CONSTRAINTS.md`](DATABASE-CONSTRAINTS.md) | database constraints.md specification. |
| [`DATABASE-MIGRATIONS.md`](DATABASE-MIGRATIONS.md) | database migrations.md specification. |
| [`DATABASE-SCHEMA.md`](DATABASE-SCHEMA.md) | database schema.md specification. |
| [`DATABASE-SEEDING-AND-FIXTURES.md`](DATABASE-SEEDING-AND-FIXTURES.md) | database seeding and fixtures.md specification. |
| [`DEPLOYMENT.md`](DEPLOYMENT.md) | deployment.md specification. |
| [`DEVELOPMENT-WORKFLOW.md`](DEVELOPMENT-WORKFLOW.md) | development workflow.md specification. |
| [`DOCUMENTATION-CONSISTENCY-AUDIT.md`](DOCUMENTATION-CONSISTENCY-AUDIT.md) | Cross-document findings and implementation gates. |
| [`DOCUMENTATION-ROADMAP.md`](DOCUMENTATION-ROADMAP.md) | Documentation inventory and remediation pointer. |
| [`ENGINEERING-STANDARDS.md`](ENGINEERING-STANDARDS.md) | engineering standards.md specification. |
| [`ENVIRONMENT-CONFIGURATION.md`](ENVIRONMENT-CONFIGURATION.md) | environment configuration.md specification. |
| [`ERD.md`](ERD.md) | erd.md specification. |
| [`ERROR-HANDLING.md`](ERROR-HANDLING.md) | error handling.md specification. |
| [`Engineering Standards — Rental SaaS.md`](Engineering%20Standards%20%E2%80%94%20Rental%20SaaS.md) | Supplemental legacy engineering note; canonical standard is ENGINEERING-STANDARDS.md. |
| [`FILE-STORAGE.md`](FILE-STORAGE.md) | file storage.md specification. |
| [`FINANCIAL-DOMAIN.md`](FINANCIAL-DOMAIN.md) | financial domain.md specification. |
| [`FOLDER-STRUCTURE.md`](FOLDER-STRUCTURE.md) | folder structure.md specification. |
| [`FRONTEND-ARCHITECTURE.md`](FRONTEND-ARCHITECTURE.md) | frontend architecture.md specification. |
| [`FRONTEND-STATE-MANAGEMENT.md`](FRONTEND-STATE-MANAGEMENT.md) | frontend state management.md specification. |
| [`GIT-AND-BRANCH-PROTECTION.md`](GIT-AND-BRANCH-PROTECTION.md) | git and branch protection.md specification. |
| [`IMPLEMENTATION-ROADMAP.md`](IMPLEMENTATION-ROADMAP.md) | Single source of truth for M0–M11 sequencing and release evidence. |
| [`INCIDENT-RUNBOOKS.md`](INCIDENT-RUNBOOKS.md) | incident runbooks.md specification. |
| [`LEGAL-AND-COMPLIANCE-CHECKLIST.md`](LEGAL-AND-COMPLIANCE-CHECKLIST.md) | legal and compliance checklist.md specification. |
| [`LOCALIZATION-AND-I18N.md`](LOCALIZATION-AND-I18N.md) | localization and i18n.md specification. |
| [`MOBILE-APP-ARCHITECTURE.md`](MOBILE-APP-ARCHITECTURE.md) | mobile app architecture.md specification. |
| [`MONITORING-AND-ALERTING.md`](MONITORING-AND-ALERTING.md) | monitoring and alerting.md specification. |
| [`NOTIFICATIONS.md`](NOTIFICATIONS.md) | notifications.md specification. |
| [`OBSERVABILITY.md`](OBSERVABILITY.md) | observability.md specification. |
| [`OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md`](OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md) | offline payment confirmation and reconciliation.md specification. |
| [`PAYMENT-FLOWS.md`](PAYMENT-FLOWS.md) | payment flows.md specification. |
| [`PAYMENT-INTEGRATION.md`](PAYMENT-INTEGRATION.md) | payment integration.md specification. |
| [`PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md`](PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md) | payment operations and finance runbook.md specification. |
| [`PAYMENT-RESILIENCE-AND-RECOVERY.md`](PAYMENT-RESILIENCE-AND-RECOVERY.md) | payment resilience and recovery.md specification. |
| [`PERFORMANCE-AND-SCALING.md`](PERFORMANCE-AND-SCALING.md) | performance and scaling.md specification. |
| [`PRD.md`](PRD.md) | Canonical product intent and requirements. |
| [`PRODUCT-ANALYTICS-EVENTS.md`](PRODUCT-ANALYTICS-EVENTS.md) | product analytics events.md specification. |
| [`PRODUCT-REQUIREMENTS.md`](PRODUCT-REQUIREMENTS.md) | Legacy requirements overview retained for compatibility; PRD is canonical. |
| [`PRODUCTION-READINESS-CHECKLIST.md`](PRODUCTION-READINESS-CHECKLIST.md) | production readiness checklist.md specification. |
| [`REPORTING-AND-ANALYTICS.md`](REPORTING-AND-ANALYTICS.md) | reporting and analytics.md specification. |
| [`ROLE-PERMISSIONS-MATRIX.md`](ROLE-PERMISSIONS-MATRIX.md) | role permissions matrix.md specification. |
| [`SAAS-SUBSCRIPTIONS.md`](SAAS-SUBSCRIPTIONS.md) | saas subscriptions.md specification. |
| [`SEARCH-AND-MARKETPLACE.md`](SEARCH-AND-MARKETPLACE.md) | search and marketplace.md specification. |
| [`SECURITY.md`](SECURITY.md) | security.md specification. |
| [`STATE-MACHINES.md`](STATE-MACHINES.md) | state machines.md specification. |
| [`STATUTORY-GRIEVANCE-AND-REGULATORY-DEADLINE-CONTROLS.md`](STATUTORY-GRIEVANCE-AND-REGULATORY-DEADLINE-CONTROLS.md) | statutory grievance and regulatory deadline controls.md specification. |
| [`SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md`](SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md) | support data model and db constraints.md specification. |
| [`TESTING.md`](TESTING.md) | testing.md specification. |
| [`TYPESCRIPT-HANDBOOK.md`](TYPESCRIPT-HANDBOOK.md) | typescript handbook.md specification. |
| [`UI-ROUTES-AND-NAVIGATION.md`](UI-ROUTES-AND-NAVIGATION.md) | ui routes and navigation.md specification. |
| [`VERIFICATION-FLOWS.md`](VERIFICATION-FLOWS.md) | verification flows.md specification. |
| [`WEBHOOKS-AND-IDEMPOTENCY.md`](WEBHOOKS-AND-IDEMPOTENCY.md) | webhooks and idempotency.md specification. |

**Inventory check:** 73 Markdown files found under `docs/`; the inventory includes nested design documents and is checked for missing or stale entries. README index verification is tracked separately below.

---

# 2. Implementation readiness backlog — not an authoring list

All files in the current documentation inventory exist. The remaining work is decision approval, implementation, tests and release evidence—not creating another copy of an existing specification. Use `DOCUMENTATION-CONSISTENCY-AUDIT.md` for finding details and `IMPLEMENTATION-ROADMAP.md` for M0–M11 sequencing.

| Finding | Current state | Required evidence / release gate |
|---|---|---|
| AUD-002 — payment/funds-flow legal classification | Open | Written qualified Indian counsel decision for the exact entity, merchant-of-record, provider and funds flow before live rent, deposit or merchant collection. |
| AUD-001 — database custom type inventory | Documentation contract closed; runtime validation pending | Final Prisma type inventory and ORM validation before schema generation/migrations. |
| AUD-006 — offline payment persistence | ADR-020 Option B selected; policy and implementation pending | Product/Finance/Security approval, migration/backfill, API, maker-checker, concurrency and reconciliation tests before M7 offline-payment launch. |
| AUD-003 / AUD-004 — support API and persistence | Partially remediated in specifications | Product/Security/Privacy approval, schema/migration, requester/agent authorization and evidence/retention tests before support launch. |
| AUD-005 — statutory grievance controls | Partially remediated; legal applicability conditional | Counsel applicability decision, officer/operations readiness, effective-dated policy and implementation evidence before any covered workflow. |
| AUD-007 — documentation hygiene | Cleanup applied on this branch; merge evidence pending | Review/merge this cleanup and re-run index checks on the target branch. |

### 2.1 Execution order

1. Resolve AUD-002 before enabling live payment capability.
2. Complete AUD-001 schema/ORM validation before Prisma schema generation.
3. Complete AUD-006 policy and Option B implementation before M7 offline collections.
4. Complete AUD-003/AUD-004 before support feature enablement.
5. Complete AUD-005 before any legally covered grievance workflow.
6. Merge and review AUD-007 cleanup.

Do not author another broad architecture document to compensate for missing implementation evidence. Update an owning source-of-truth document only when a genuine new decision, requirement or implementation drift appears.

---

# 3. Role hierarchy — canonical access model

Do not make one global hierarchy where every role is comparable. Nestora has **two separate security planes**:

1. Platform control plane: roles that administer Nestora itself.
2. Organization control plane: roles that operate one owner's workspace.

A person may have a role in each plane only through explicit assignment. Platform roles do not automatically grant organization membership, and organization roles do not grant platform administration.

## 3.1 Platform roles

| Role | Scope | Intended authority |
|---|---|---|
| **Platform Super Admin** | Entire Nestora platform | Highest platform governance; manage platform admins, global configuration, emergency controls, and critical platform operations |
| **Platform Admin** | Platform operations | Manage organizations' platform status, marketplace moderation, support escalations, and permitted operational settings; cannot grant self Super Admin |
| **Support Agent** | Assigned support cases | View minimum information necessary for support; no unrestricted financial or identity-document access |
| **Finance Operations** | Platform financial operations | Reconcile Nestora subscription transactions and platform payouts where applicable; no automatic access to owner rent books |
| **Trust & Safety Moderator** | Marketplace moderation | Review reported listings/applications according to policy; no general organization administration |

### Platform governance rules

- Super Admin assignment must be rare, explicit, audited, and protected by MFA.
- Platform Admin cannot create or promote another Super Admin.
- Sensitive actions should require step-up authentication and, where appropriate, a second approver.
- Support impersonation must be disabled by default. Prefer time-limited, consented, read-only support access with visible audit records.
- A platform administrator must not silently become an organization owner or staff member.
- All cross-organization support access must have a reason, actor, scope, and expiry.
- Suspending an organization must not delete its data or silently alter its financial records.
- Platform roles are never inferred from email domain, client payload, or a frontend flag.

## 3.2 Organization roles

| Role | Scope | Intended authority |
|---|---|---|
| **Primary Owner** | One organization | Full organization authority, workspace settings, owner transfer, team management, properties, financial and operational oversight |
| **Manager** | Organization plus assigned properties | Delegated property, tenant, tenancy, listing, and maintenance operations; financial actions only when explicitly granted |
| **Accountant** | Organization/property scope as assigned | Invoices, payment records, expenses, reconciliation, and financial reports as granted; no ownership or access-control escalation |
| **Operations Staff** | Assigned properties/tasks | Maintenance, inspections, operational updates, and tenant coordination; no unrestricted financial access |
| **Custom Role** | Explicitly defined scope | Permission bundle built by owner within allowed permission boundaries |

A workspace has exactly one primary owner at a time. Other staff roles do not become co-owners merely by receiving broad permissions. Ownership transfer is an explicit audited workflow.

## 3.3 External principals

| Principal | Access |
|---|---|
| Tenant | Own tenant profile, authorized tenancy, agreements, invoices, payment records, and maintenance requests |
| Applicant | Own applications and viewing requests |
| Public visitor | Published marketplace information only |

A tenant is not placed in the organization staff role table solely because they rent a unit. Tenant access is a separate relationship-based authorization path.

## 3.4 Authorization decision model

Authorization must evaluate all applicable dimensions:

`Authenticated principal + security plane + active status + permission + organization scope + resource relationship + property assignment + action-specific policy`

Default is deny. Hiding UI controls is not enforcement. Every route and use case must authorize independently. Database constraints provide an additional integrity boundary.

# 4. Payment reliability: required design principles

Payment systems cannot be guaranteed to have zero failures. Network timeouts, provider outages, bank/UPI delays, browser closure, duplicate webhooks, and ambiguous provider outcomes are normal distributed-system conditions. Nestora's goal is to prevent **duplicate charges, duplicate financial records, lost confirmations, incorrect balances, and silent mismatches**, and to recover safely when an outcome is uncertain.

## 4.1 Non-negotiable principles

1. **Never treat a browser redirect as payment proof.** Provider verification/webhook or a trusted provider status lookup establishes the outcome.
2. **Use one stable internal payment attempt ID.** Link all retries, provider order IDs, provider payment IDs, webhook events, and reconciliation records.
3. **Idempotency on every financial command.** Repeated requests with the same idempotency key and same payload return the original result; same key with different payload is rejected.
4. **Persist intent before external calls.** Create a durable payment attempt/order intent before calling the gateway.
5. **Never hold a database transaction open across a gateway network request.**
6. **Assume events can be duplicated, delayed, missing, or out of order.**
7. **Verify amount, currency, merchant account, order reference, and provider signature.**
8. **Use an inbox for provider events and an outbox for internal side effects.**
9. **Do not double-allocate one captured payment.** Enforce allocation ceilings transactionally and at database level where practical.
10. **Do not delete a successful payment to “roll back” a local error.** Record a compensating refund/reversal or reconcile the state.
11. **Run periodic reconciliation** between local attempts/payments/refunds and provider settlement/status reports.
12. **Provide an exception queue** for unresolved/ambiguous payments requiring retry or human review.

## 4.2 Required payment attempt states

The dedicated payment state machine must distinguish at least:
- created
- order_creation_pending
- order_created
- awaiting_customer
- provider_processing
- succeeded / captured
- failed
- cancelled
- expired
- outcome_unknown
- partially_refunded
- refunded
- disputed (if provider workflow supports it)
- reconciliation_required
- reconciled

Exact provider states must map to stable internal states without losing the provider's raw status/reference.

## 4.3 Required failure cases

The payment design must specify detection, safe response, retry rule, and reconciliation action for:
- Client submits the pay action twice.
- Browser closes after checkout.
- Client times out but provider order creation succeeded.
- Provider order creation times out with unknown outcome.
- Customer completes UPI/bank authorization but client does not receive success.
- Payment is pending for an extended time.
- Provider sends the same webhook multiple times.
- Provider sends events out of order.
- Webhook endpoint is down or returns non-2xx.
- Webhook signature is invalid.
- Webhook amount/currency/order does not match the internal attempt.
- Provider reports success but local database transaction fails.
- Local payment exists but allocation or ledger posting fails.
- Receipt/notification generation fails after payment succeeds.
- Payment succeeds but invoice was already paid by another payment.
- Two payment attempts race for the same invoice balance.
- Refund request times out or is duplicated.
- Refund succeeds at provider but local update fails.
- Partial refund followed by another refund.
- Gateway settlement amount differs due to fees/adjustments.
- Bank/provider settlement is delayed or missing.
- Provider API, SMS, Redis, database, or object storage is unavailable.

## 4.4 Correct compensation and rollback model

A local PostgreSQL transaction can roll back local writes before commit. It cannot reverse a charge that has already occurred at an external payment provider.

Use these separate recovery paths:

- **Before provider success:** fail/cancel the attempt safely, release internal reservations where applicable, and keep the audit record.
- **Provider outcome unknown:** do not create a second charge blindly. Mark `outcome_unknown`, query provider status using the same order/attempt, wait for webhook, and reconcile.
- **Provider success + local commit failure:** retain the durable event/attempt evidence, retry idempotent processing, then reconcile against provider status. Do not ask the tenant to pay again while status is unknown.
- **Payment committed + receipt/email failure:** payment remains successful. Retry notification/document jobs independently.
- **Wrong allocation after capture:** create allocation correction/reversal records and reallocate under an audited transaction; do not erase the payment.
- **Refund required:** initiate a provider refund with its own idempotency key and state machine. Record a refund only from verified provider result/webhook/status, then post compensating ledger entries.
- **Settlement mismatch:** place in reconciliation exception queue. Do not rewrite captured payment amount to force totals to match.

## 4.5 Payment launch gate

Online payments must not be enabled in production until the team has passed:
- Duplicate-submit tests.
- Duplicate/out-of-order webhook tests.
- Provider timeout and unknown-outcome tests.
- Database failure after provider capture tests.
- Refund idempotency tests.
- Multi-payment and partial allocation concurrency tests.
- Provider status reconciliation tests.
- Settlement mismatch runbook.
- Secrets, signature, and raw-body verification review.
- Test-mode and low-value controlled production verification.

# 5. Implementation sequencing and document ownership

`IMPLEMENTATION-ROADMAP.md` is the single source of truth for M0–M11 implementation order, milestone dependencies, vertical slices, status, acceptance evidence and release gates. This documentation roadmap must not create a competing implementation plan.

Use the owning specifications for changes: PRD for product intent; ADR for accepted technical decisions; Business Rules and State Machines for domain invariants; Database Schema/Constraints for persistence; API documents for transport/use cases; Role Permissions and Authorization for access; Financial/Payment documents for money movement; and Implementation Roadmap for sequencing.

The original authoring sequence is historical. All files in the current inventory exist; remaining gaps are approval, implementation, tests and evidence recorded in the audit register.

---

# 6. Documentation acceptance checklist

A document is implementation-ready only when it includes:
- Purpose, scope, and explicit non-goals.
- Approved decisions and unresolved decisions.
- Domain terminology and ownership.
- Data inputs and outputs.
- Authorization requirements and security boundaries.
- State transitions and failure behavior where relevant.
- Happy-path and edge-case workflows.
- API/database/worker dependencies.
- Observability and audit requirements.
- Test scenarios and measurable acceptance criteria.
- Links to related source-of-truth documents.
- A clear statement distinguishing planned behavior from implemented behavior.

Cross-document consistency must be checked before implementation. In particular:
- PRD and BUSINESS-RULES agree on what the product does.
- BUSINESS-RULES and STATE-MACHINES agree on allowed transitions.
- STATE-MACHINES and DATABASE-CONSTRAINTS agree on protected invariants.
- DATABASE-SCHEMA and ERD agree on relationships.
- API-ROUTES and AUTHORIZATION agree on permissions and scope.
- PAYMENT-INTEGRATION, PAYMENT-RESILIENCE, FINANCIAL-DOMAIN, and PAYMENT-FLOWS agree on money movement and recovery.
- FRONTEND documents consume the API contracts and do not reimplement business authority.
- IMPLEMENTATION-ROADMAP links work to the documents and their acceptance checks.

---

# 7. Related source-of-truth documents

- [Canonical Product Requirements Document](PRD.md)
- [Architecture Decision Record](ADR.md)
- [System Architecture](ARCHITECTURE.md)
- [Entity Relationship Diagram](ERD.md)
- [Database Schema](DATABASE-SCHEMA.md)
- [Database Migrations](DATABASE-MIGRATIONS.md)
- [API Contracts](API-CONTRACTS.md)
- [Authentication](AUTHENTICATION.md)
- [Authorization](AUTHORIZATION.md)
- [Financial Domain](FINANCIAL-DOMAIN.md)
- [Payment Flows](PAYMENT-FLOWS.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)
- [Engineering Standards](ENGINEERING-STANDARDS.md)


---

# 8. Historical documentation progress log

Completed on the documentation branch:
- \`AUTHENTICATION.md\` expanded into the account-security specification.
- \`VERIFICATION-FLOWS.md\` authored with provider failure/unknown-delivery and OTP edge cases.
- \`ROLE-PERMISSIONS-MATRIX.md\` authored with platform/organization role separation.
- \`STATE-MACHINES.md\` corrected so an unexpired challenge can verify successfully when provider delivery is unknown.

These are design documents, not implemented functionality. OTP TTL, attempt/send thresholds, provider choice, pending-registration reservation, email-verification requirement, session lifetimes, admin MFA and recovery policy remain explicit decisions.

## Payment reliability specification status

Completed payment reliability specifications on this branch:
1. `PAYMENT-INTEGRATION.md` — provider adapter contract, Razorpay order/payment lifecycle, signature verification, webhook intake, reconciliation, refunds, settlement and security.
2. `PAYMENT-RESILIENCE-AND-RECOVERY.md` — timeout/unknown outcomes, duplicate and out-of-order webhooks, retries, stuck payment recovery, compensation boundaries, ledger integrity, runbooks and fault-injection tests.
3. `WEBHOOKS-AND-IDEMPOTENCY.md` — durable inbox/outbox, API idempotency, consumer deduplication, retries, event versioning, dead-letter handling, replay controls and operational recovery.

These documents are specifications, not implemented functionality. Reconcile them with `PAYMENT-FLOWS.md`, `FINANCIAL-DOMAIN.md`, `BUSINESS-RULES.md`, `STATE-MACHINES.md`, `API-ROUTES.md`, and `DATABASE-SCHEMA.md` before payment implementation.

### Payment operations and finance runbook progress

- Added `PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md` as the human operating companion to the technical payment integration and resilience specifications.
- Defined daily, weekly and period-close workflows; provider/bank import evidence; exact-identity reconciliation; offline cash/bank/UPI confirmation; unapplied-funds ownership; duplicate-capture handling; refund request/approval/completion; chargeback evidence; settlement and bank reconciliation; ledger corrections; emergency payment suspension; audit evidence; case templates and operating checklists.
- Preserved organization/platform finance separation and the role-matrix boundaries. Accountant/Manager titles do not imply sensitive mutation rights; explicit permission, resource scope, step-up and independent approval remain required where configured.
- Numeric limits, refund/confirmation thresholds, materiality, close calendar, accounting treatments, retention periods and operational SLAs remain decision gates. No live finance workflow, accounting control, provider account, bank feed or production staffing is claimed as implemented.
- Indexed the runbook in README. The evidence-driven vertical-slice and release-gate expansion of `IMPLEMENTATION-ROADMAP.md` is complete; that file remains the single implementation-sequencing source of truth.

### API business logic and state-machine reconciliation progress

- Expanded the existing `API-BUSINESS-LOGIC.md` into a 29-section application/use-case contract. Added source-of-truth hierarchy, canonical trusted actor context, exact command permission map, transaction and lock ownership, state-transition execution order, cross-domain use-case traceability, decision gates, async worker authorization/replay, transition/audit/outbox evidence, a mandatory implementation PR template and a detailed test oracle.
- Replaced legacy public error aliases in the business-logic error table with the shared API/error contract codes; aligned tenancy overlap with `TENANCY_DATE_CONFLICT`, and removed umbrella `listing.manage`, `maintenance.manage`, `tenancy.manage` and role-title-only authorization examples.
- Reconciled the use-case payment vocabulary with the schema: `order_requested`, `provider_order_outcome_unknown`, `checkout_pending`, `payment_outcome_unknown`, `awaiting_reconciliation`, `review_required`, `succeeded`, `failed`, `cancelled`, `expired`. Clarified that `succeeded` requires verified provider collection plus committed local finalization and is separate from gateway settlement.
- Updated the earlier state-machine sections to separate agreement aggregate/version/signer states; online payment attempt from confirmed collection and settlement; refund lifecycle from payment lifecycle; offline payment persistence is Option B under ADR-020; policy and implementation gates remain; and maintenance lifecycle uses clean Mermaid syntax.
- Updated `PAYMENT-RESILIENCE-AND-RECOVERY.md` to use the exact persisted lower-snake-case payment-attempt enum and explicitly include `awaiting_reconciliation` and `review_required`.
- These are proposed contracts. No application source, permission registry, provider adapter, migration, database constraint, test suite or live payment integration was implemented by this documentation update.

### Business rules reconciliation progress

- Expanded the existing `BUSINESS-RULES.md` into a 40-section canonical rulebook. Added ownership/source-of-truth boundaries, required traceability fields, canonical cross-document clarifications, module-to-use-case map, enforcement/evidence/test matrix, ten end-to-end workflows, API/command invariants, committed-domain-event contract, BR-to-state-machine decision crosswalk, rule-family test contract, PR checklist and implementation-readiness criteria.
- Reconciled identity requirements: PRD and AUTHENTICATION require both email and mobile at registration; email verification remains a separate decision. Updated `DATABASE-SCHEMA.md` to make user email and normalized email required, and `DATABASE-CONSTRAINTS.md` to use unique normalized-email enforcement rather than nullable partial uniqueness.
- Clarified unresolved but important representations: pending registration storage, OTP challenge vs delivery state, owner-of-record representation, listing uniqueness, tenancy date/status occupancy semantics, offline payment persistence is Option B under ADR-020; multi-invoice checkout vs allocation and retention/legal decisions remain approval-gated. These remain gates rather than invented answers.
- Verified and cross-referenced `API-BUSINESS-LOGIC.md`, `API-ROUTES.md`, `STATE-MACHINES.md`, `FINANCIAL-DOMAIN.md`, `PAYMENT-RESILIENCE-AND-RECOVERY.md`, `AUTHENTICATION.md`, and data/database specifications. No application feature is claimed as implemented.
- Updated the roadmap and README index. No code, migration, or live database was changed.

### API contract authorization reconciliation progress

- Expanded `API-CONTRACTS.md` with Sections 30–39 defining authentication versus authorization outcomes, 403 versus concealed 404, repeated authorization checks at reads/commands/operation status/downloads, revocation behavior, action-bound step-up, independent approval, approval payload binding, safe optional retry/operation/outcome metadata, canonical public codes, resource-family rules for organization/tenant/applicant/platform/support/documents, interaction with ETags/idempotency/concurrency, client recovery behavior and a dedicated test matrix.
- Updated the canonical TypeScript `ApiFailure` examples so optional `retry`, `operationId` and `outcome` metadata matches the public error contract; these fields are never authorization credentials.
- Reconciled `ERROR-HANDLING.md`: added `STEP_UP_REQUIRED`, `APPROVAL_REQUIRED`, `APPROVAL_INVALID`, updated the typed error-code union, documented the public 401/403/404 distinction, and mapped route-inventory domain errors to proposed HTTP statuses.
- Reconciled `API-ROUTES.md` section 21 to remove aliases such as `UNAUTHENTICATED`, `FORBIDDEN`, and `RESOURCE_VERSION_CONFLICT` in favor of canonical names; kept route/domain-specific errors explicit.
- Aligned public recovery rules: 412 is stale If-Match, 428 is missing precondition, 409 is approval/idempotency/domain conflict; operation IDs are reauthorized and are not bearer tokens.
- These are proposed wire contracts. No HTTP middleware, shared error serializer, step-up flow, approval engine, frontend client or automated tests were implemented by this documentation update.

### Authorization and permission-matrix reconciliation progress

- Expanded `ROLE-PERMISSIONS-MATRIX.md` with the route-catalogue reconciliation addendum, all 13 previously missing permission keys, role baseline/scope guidance, upload-intent completion boundaries, billing-run preview/execute controls, a typed organization permission union example, registry metadata, delegation ceiling algorithm, revocation behavior, route-registry drift CI requirements and extra product decision gates.
- Audited permission strings in `API-ROUTES.md` against the role matrix: all 166 extracted route permission keys are now represented in the matrix. Updated `API-ROUTES.md` section 19 to include the additional permission families so its catalogue no longer omits keys used by its own route tables.
- Expanded `AUTHORIZATION.md` from a short overview into a 28-section enforcement contract: trusted actor discriminated unions, security planes, RBAC/ABAC/ReBAC, resource ancestry and scope resolution, tenant/applicant/public access, platform support boundaries, decision results, transaction-time checks, repository scoping, delegation, step-up/approval, revocation/cache freshness, worker/service identities, upload/document policies, suspension behavior, API pipeline, audit, optional RLS, test strategy and unresolved decisions.
- The documents remain proposed specifications. No permission source code, authorization middleware, role seed, migration, RLS policy or automated test was added by this documentation change.

### Database migration expansion progress

- Expanded `DATABASE-MIGRATIONS.md` from an ordered phase list into a 25-section operational specification covering migration governance/status, change classification, preflight SQL and stop conditions, PostgreSQL lock/validation strategy, concurrent index failure handling, resumable backfills, mixed web/worker compatibility, CI migration test architecture, staging rehearsal, production execution, unknown outcomes, recovery/forward-fix/restore, post-migration evidence, enum/money/tenant/financial special cases, least-privilege access, policy decision gates and a migration PR template.
- Clarified that the repository currently has no verified Prisma schema or migration directory and no Prisma dependency; all commands remain target workflow examples.
- Added an explicit Prisma major-version pinning gate. Prisma ORM 7 command examples are version-specific; verify the exact stable CLI/Client version before implementation and do not mix major-version workflows. Official versioned guidance: [Prisma ORM 7 migration workflow](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/development-and-production).
- Updated the roadmap and README to reflect the expanded migration specification. No database migration was generated or applied.

### Database schema expansion progress

- Expanded `DATABASE-SCHEMA.md` from an abbreviated entity catalogue into a detailed field-level contract. Added explicit nullability/normalization, timestamps and date semantics, Prisma/PostgreSQL mappings, organization/platform authorization separation, challenge-versus-delivery state separation, listing/application history options, tenancy/agreement fields, versioned rent schedules, immutable invoice/credit-note contracts, payment-attempt intent, allocations/refunds/webhook inbox/settlement, deposits, ledger, reconciliation, expenses, maintenance, notifications, audit, idempotency, outbox/inbox, and later SaaS subscription/support tables.
- Added an enum/state alignment matrix so invoice document status is not confused with derived balance, payment capture is not confused with gateway settlement, and OTP verification is not confused with SMS delivery.
- Reconciled `ERD.md` with these distinctions and documented that the schema/ERD are proposed specifications, not generated ORM models.
- Verified repository baseline on this branch: root `package.json` does not list Prisma and `prisma/schema.prisma` was not found at the expected path. No Prisma model or migration is claimed as implemented.
- Expanded `DATABASE-CONSTRAINTS.md` to 839 lines with a schema-alignment addendum: exact field names, nullable email and provider identity uniqueness, provider merchant-account scoping, invoice number/billing-key uniqueness, invoice line uniqueness, organization-scoped composite-FK patterns, row-local checks, transaction/locking requirements for allocations/refunds/deposits, reversal integrity, balanced per-currency journals, immutable financial records, and a migration verification checklist.
- Updated `DATABASE-SCHEMA.md` to add the matching invoice `billing_key`, provider-account keys, allocation currency, provider-scoped refund identity, and deposit reversal reference. Updated the README index.
- Remaining before implementation: resolve open policy decisions, complete the full composite-FK inventory against final Prisma models, then generate and test migrations and two-connection concurrency cases against real PostgreSQL. These documents remain proposed specifications, not deployed constraints.

### Historical next-task recommendation — completed

The earlier recommendation to author `CUSTOMER-SUPPORT-AND-GRIEVANCE-OPERATIONS.md` was completed and is recorded in the support-runbook progress section below. It is retained here only as historical authoring context, not as an active task.

### Frontend documentation sequence:
1. `FRONTEND-ARCHITECTURE.md` — authored on this branch; defines App Router topology, Server/Client Component boundaries, feature ownership, API integration, caching, security, accessibility, performance and test gates.
2. `UI-ROUTES-AND-NAVIGATION.md` — authored on this branch; defines canonical public/auth/workspace/tenant/platform route inventory, capability-driven navigation, direct-link authorization, redirects, responsive behavior, SEO and route tests.
3. `FRONTEND-STATE-MANAGEMENT.md` — authored on this branch; defines state ownership, request-scoped server QueryClient, typed query keys, user/workspace/tenant/platform cache isolation, invalidation, retry policy, optimistic-update boundaries, forms, URL state, Redux Toolkit criteria and tests.

Keep the frontend dependent on documented API contracts; never move business or financial authority into the browser.


### Frontend and repository structure progress

- `FRONTEND-ARCHITECTURE.md`, `UI-ROUTES-AND-NAVIGATION.md`, `FRONTEND-STATE-MANAGEMENT.md` and `FOLDER-STRUCTURE.md` have been authored/expanded on this branch. These are target specifications, not proof that the described code structure has been implemented.
- The inspected repository remains a root-level Next.js app using npm. Workspace migration, worker creation, package extraction, lockfile changes and deployment-root changes require a dedicated implementation plan and verification; do not perform them as documentation-only work.


### Background jobs and worker architecture progress

- `BACKGROUND-JOBS.md` has been authored on `docs/architecture-baseline`. It defines the durable PostgreSQL inbox/outbox and Redis queue relationship, job envelopes and lifecycle, recurring billing, payment/refund jobs, notification/OTP delivery, retry classification, leases, concurrency/fairness, scheduling/time semantics, graceful shutdown, health checks, security, metrics/alerts, failure scenarios, tests and operational runbooks.
- The document is a target implementation contract. It does not claim that Redis, a worker process, queue processors, schedulers or the described database tables have already been deployed.
- The earlier sequence to author `FILE-STORAGE.md`, `NOTIFICATIONS.md` and `ERROR-HANDLING.md` is complete; all are present in the current inventory. This is historical, not an active task.


### File storage and document security progress

- `FILE-STORAGE.md` has been authored on `docs/architecture-baseline`. It defines private object storage, upload intent/finalization, quarantine and scanning, MIME/content validation, safe image derivatives, private signed downloads, public listing-media publication, authorization, audit, tenant isolation, retention, deletion, backup/recovery, tests and operational runbooks.
- The existing logical data model already separates property/unit media, listing media, tenant documents and agreement versions. The new storage specification preserves those ownership and privacy distinctions. A storage key is not an authorization grant, and a valid signed URL is a temporary bearer capability.
- This is a target contract only; it does not claim a storage provider, bucket, scanner, upload endpoint or lifecycle policy has been deployed. Provider, region, retention periods, malware scanning service and legal retention schedule require approval before production.

### Frontend state management implementation-contract expansion

- Expanded `FRONTEND-STATE-MANAGEMENT.md` with implementation-level contracts for typed feature query-key factories, browser/server QueryClient lifecycle, SSR isolation, data hydration ownership, security-context transitions and cache epochs.
- Added mutation lifecycle and idempotency-key ownership rules, a command-to-cache invalidation matrix, strict optimistic-update eligibility, payment/refund outcome-unknown UI states, form version-conflict handling, validated URL state, Redux Toolkit approval boundaries, polling/realtime policy, and offline/persistence restrictions.
- Added a required isolation/recovery test matrix and a sequenced implementation/review checklist.
- These are proposed implementation contracts. They do not assert that TanStack Query, Redux Toolkit, cross-tab messaging, polling endpoints or the listed hooks are already implemented or installed.


### Error handling and failure semantics progress

- `ERROR-HANDLING.md` has been authored on `docs/architecture-baseline`. It formalizes the existing API envelope rather than introducing a competing response format.
- `API-CONTRACTS.md` now specifies stable error codes, safe detail fields, the server-generated request ID/`X-Request-Id` relationship and a link to the canonical error-handling specification.
- The new specification covers HTTP status mapping, authentication/authorization concealment, Zod validation, domain conflicts, Prisma/transaction uncertainty, provider failures, idempotency, worker retries, frontend recovery, telemetry redaction, operational escalation and a cross-layer test matrix.
- Payment and refund timeouts remain outcome-unknown until authoritative resolution. No UI, worker or generic retry policy may convert an ambiguous external write into a second charge/refund.
- These documents are target contracts; they do not claim error middleware, handlers, provider integrations, telemetry vendors or frontend boundaries are already implemented.


### API contracts expansion progress

- Expanded `API-CONTRACTS.md` into the shared versioned wire contract for Nestora's web client and future mobile client.
- Formalized HTTP methods/status semantics, headers, cookie-session transport and CSRF boundary, server-resolved principal/scope, success/error envelopes, DTO/Zod ownership, strict input/mass-assignment rules, money/date/phone serialization, null/PATCH semantics, cursor pagination, ETag/If-Match concurrency, idempotency, asynchronous operation resources, webhook handling and private file transfer.
- Added TypeScript envelope/client examples, feature-family constraints, cache/security requirements, compatibility/deprecation policy, implementation sequence and contract acceptance tests.
- The route inventory remains canonical in `API-ROUTES.md`; use-case behavior remains in `API-BUSINESS-LOGIC.md`. This document intentionally does not duplicate all route definitions.
- The expanded contract is a target specification. It does not claim the DTOs, Zod schemas, API middleware, OpenAPI generation or mobile authentication transport are already implemented.


### Security specification expansion progress

- Expanded `SECURITY.md` into a security engineering baseline covering protected assets, data classification, STRIDE-oriented threat modeling and explicit trust boundaries.
- Added identity/session, MFA/step-up, CSRF, tenant/property isolation, platform privilege, API validation, SQL/XSS/SSRF, CSP/security headers, private upload and download, payment/webhook, queue, database, secrets/key rotation, infrastructure and supply-chain controls.
- Added security monitoring, privacy/data lifecycle, backup/recovery, incident response, ownership, negative security test strategy, production release gates, risk exception handling and implementation sequence.
- Aligned the specification with specialist authentication, authorization, file, payment, audit, data lifecycle and incident documents. It describes target controls and does not claim they are already implemented or certified.


### Testing strategy expansion progress

- Preserved the existing 34-section testing strategy and expanded it to 47 sections rather than replacing prior coverage.
- Added fixture/actor factory contracts, isolation/cleanup rules, test tiers and impact mapping.
- Added API/application harness requirements, deterministic PostgreSQL concurrency recipes, trust-boundary failure-injection matrix and payment/ledger test oracle.
- Added Playwright browser isolation, frontend cache/session transition tests, accessibility regression contract, targeted mutation testing, suite ownership and test-platform readiness checklist.
- The testing document remains a target specification. Vitest, Playwright, PostgreSQL/Redis test services, scripts and CI gates must be verified from actual implementation before being marked complete.


### Deployment specification expansion progress

- Expanded `DEPLOYMENT.md` from a short deployment overview into a 29-section release and operations specification.
- Recorded the inspected repository baseline and clearly separated verified files/scripts from target infrastructure that is not yet implemented.
- Added Vercel deployment topology, preview/staging/production isolation, single production release authority, database connection budgets and a version-gated Prisma migration decision.
- Added independent worker deployment, message compatibility, graceful shutdown, environment variable/secret inventory, CI/CD gates, smoke checks, domain/TLS, payment enablement, recurring billing and observability requirements.
- Added rollback/forward-fix policy, disaster recovery coordination, production access controls, open decisions and a sequenced implementation plan.
- The document remains a target specification. No infrastructure, workflow, credentials or live production deployment was provisioned by this documentation change.


### Monitoring and alerting operations expansion

- Added `MONITORING-AND-ALERTING.md` as an operator-facing companion to `OBSERVABILITY.md`, not a replacement or duplicate.
- Defined alert contract, severity, threshold calibration, grouping/deduplication, routing, core service/domain alert catalogues, SLO burn-rate handling, dashboard access, on-call lifecycle, silences, alert pipeline health, privacy, testing, review metrics and open decisions.
- Cross-linked the alert catalogue to existing incident runbooks and domain recovery specifications.
- No alert manager, paging integration, dashboard, metric exporter or production threshold was configured by this documentation change.


### Production readiness checklist expansion

- Added `PRODUCTION-READINESS-CHECKLIST.md` as the consolidated, release-specific evidence and approval gate.
- Distinguished documentation/target architecture from verified implementation and release evidence.
- Added capability activation matrix, PASS/FAIL/BLOCKED/N/A semantics, hard NO-GO invariants, evidence requirements, functional/security/financial/operational gates, payment-specific enablement, final sign-off, release record and post-release verification.
- The checklist is a template, not a claim that the current branch or product is production-ready. Each release must complete it against its exact commit and environment.


### Backend architecture specification progress

- Added `BACKEND-ARCHITECTURE.md` on `docs/architecture-baseline`. It defines Nestora's modular-monolith boundaries, inward dependency direction, domain/application/infrastructure separation, module ownership, suggested module layout, server-derived actor context, request pipeline, scoped repository contracts, transaction ownership, financial write path, provider ports/adapters, durable outbox/inbox, idempotency, read models, error handling, audit/observability, caching, security, testing, failure recovery, implementation sequence, and open decisions.
- The document explicitly distinguishes the proposed target architecture from the inspected root-level Next.js repository. It does not claim that Prisma, Redis, workers, provider integrations, or the proposed module folders are already implemented.
- Cross-document reconciliation work is now recorded in `BUSINESS-RULES.md`, `STATE-MACHINES.md`, `API-ROUTES.md`, `API-CONTRACTS.md`, `AUTHORIZATION.md`, `ROLE-PERMISSIONS-MATRIX.md`, `DATABASE-SCHEMA.md`, `DATABASE-CONSTRAINTS.md`, and `API-BUSINESS-LOGIC.md`. The milestone traceability expansion is now recorded in `IMPLEMENTATION-ROADMAP.md` Section 11. The documentation inventory and milestone traceability work are complete. Remaining work is captured in `DOCUMENTATION-CONSISTENCY-AUDIT.md`; do not create a duplicate implementation plan.




### SaaS subscriptions and entitlements specification progress

- Authored `SAAS-SUBSCRIPTIONS.md` for M9, grounded in BR-SUB-001..005, STATE-MACHINES §8.5, the existing subscription API routes/permissions, first-pass subscription schema and ADMIN-GOVERNANCE/FINANCIAL-DOMAIN boundaries.
- Defined immutable plan versions, server-side entitlement decisions, usage event deduplication, concurrency-safe quota reservation, subscription lifecycle, billing periods, immutable invoices, provider checkout/renewal, unknown-outcome recovery, refunds/credits, scheduled changes, cancellation, suspension, platform finance, accounting, reports, test contracts and release prohibitions.
- Recorded 20 explicit Product/Finance/Engineering/Security/Legal/Tax decision gates. Plan names, prices, quotas, trial/grace durations, tax rates, retries and cancellation rights remain intentionally unselected.
- Identified schema refinements for immutable plan-version references, version-bound entitlements, subscription-specific payment intent identity, usage metering/reservations and subscription invoice items. These are proposed changes, not applied migrations.
- Indexed the document in README and removed it from the un-authored P2 backlog. No code, provider, schema migration or live billing capability was implemented.



### Reporting and analytics specification progress

- Authored `REPORTING-AND-ANALYTICS.md` as the P2 reporting source of truth and removed it from the un-authored backlog.
- Defined operational, financial-operations, accounting, product/platform and audit report families; owner, Manager, Accountant, Operations Staff, Tenant and platform visibility; and scope-before-aggregation authorization.
- Added metric catalogue and calculation guards for occupancy, invoices/aging, confirmed collections, allocations/unapplied funds, refunds, settlement, deposits, expenses, maintenance, marketplace conversion and subscription receivables.
- Specified date basis, organization timezone, inclusive-start/exclusive-end windows, as-of snapshots, currency grouping, freshness/completeness, export authorization/retention, formula-injection defense, projections/cache isolation and reconciliation tests.
- Recorded 20 Product/Finance/Legal/Privacy/Engineering decision gates. Accounting basis, occupancy denominator, aging bands, SLA targets, FX, tax display, small-cohort thresholds and export retention remain approval-gated.
- Updated README, PRD, FINANCIAL-DOMAIN, API-BUSINESS-LOGIC and PERFORMANCE-AND-SCALING. No report UI, API route, database projection, export worker, analytics pipeline or PDF generator is claimed as implemented.

### Product analytics event specification progress

- Authored `PRODUCT-ANALYTICS-EVENTS.md` as the product-analytics event taxonomy and collection contract.
- Defined acquisition, onboarding, workspace activation, property/listing, search/discovery, save, application, viewing, owner response, subscription and retention event families with versioned schemas and stable event identities.
- Specified consent/purpose gating, anonymous-to-authenticated identity linking, bot/internal traffic filtering, deduplication, event ordering, durable delivery, late/lost event handling, privacy-safe dimensions, small-cohort suppression and funnel denominator rules.
- Separated product analytics from audit/security telemetry, domain events, financial records and operational reporting. Product events cannot establish payment, application, tenancy, invoice or entitlement truth.
- Added retention/deletion lineage, processor/vendor review, access controls, event quality observability, schema evolution, test oracles and approval-gated product/privacy decisions.
- Updated README, SEARCH-AND-MARKETPLACE, REPORTING-AND-ANALYTICS, DATA-LIFECYCLE, OBSERVABILITY and SECURITY cross-references. This remains a target contract; no event SDK, collector, warehouse, tracking pixel, consent manager or analytics vendor is claimed as deployed.

### Accessibility and inclusive design specification progress

- Authored `ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md` as a 35-section cross-client engineering contract for the public marketplace, organization workspace, tenant portal, platform administration, documents and future Expo/React Native client.
- Set WCAG 2.2 Level AA as the proposed web engineering baseline; distinguished it from Indian legal applicability and formal conformity.
- Added RPwD Act section 42, amended Rule 15 and BIS IS 17802 Part 1/Part 2 review gates; clarified that GIGW is a government website/app guideline and is not automatically binding on Nestora merely because it operates in India.
- Covered semantic UI, keyboard and focus, screen readers, contrast, zoom/reflow, pointer/touch targets, forms, rental/financial data, tables, charts/maps, media, reduced motion, cognitive accessibility, authentication, loading/unknown states, Next.js/React, native VoiceOver/TalkBack, localization, PDFs, third-party widgets, testing, defect severity and release claims.
- Added 20 approval-gated decisions and explicit no-certification/no-compliance-claim safeguards. No audit, accessibility tooling, code implementation, native app or legal opinion is claimed as completed.
- Updated README and cross-referenced frontend architecture, mobile architecture, testing and engineering standards. Legal applicability remains owned by LEGAL-AND-COMPLIANCE-CHECKLIST.md and requires qualified review.

### Legal and compliance checklist progress

- Authored `LEGAL-AND-COMPLIANCE-CHECKLIST.md` as a 34-section India-first legal applicability and evidence register, dated against official/primary-source material available on 30 November 2026.
- Covered phased DPDP Act/Rules commencement and transitional IT Act/SPDI questions; intermediary and e-commerce classification; consumer grievances and dark patterns; rental/tenancy, State stamp/registration and Bihar review; electronic contracts and BSA evidence; RERA triggers; RBI PA/marketplace separation; payment security; GST ECO/TCS/section 9(5); Income-tax Act 2025/Rules 2026; CERT-In; TRAI; employment; IP; vendors; retention/legal holds; contracts; complaints; 30 decision gates and a source register.
- Highlighted a release-critical legal classification: the RBI PA direction updated 11 November 2026 states that PA business shall not carry out marketplace business. Nestora's actual entity, marketplace, merchant and fund-flow model requires written legal review before any flow in which Nestora receives/aggregates funds for landlords or merchants is implemented.
- Recorded the DPDP phased dates from the 13 November 2025 commencement notification; core provisions are scheduled for 13 May 2027, subject to current Gazette verification and any later change.
- Linked the checklist from README and reconciled the roadmap inventory. Supporting technical specifications remain authoritative for implementation; qualified Indian counsel and tax advisers must approve applicability and obligations.
- This is a legal issue-spotting document, not legal advice, a compliance opinion, evidence of implemented controls or a certification. No payment, tax, privacy or property-law implementation is claimed as complete.

### Localization and internationalization specification progress

- Authored `LOCALIZATION-AND-I18N.md` as the cross-client source of truth for language tags, locale negotiation, user/device preference precedence, shared translation catalogues, glossary/review workflow, pluralization/interpolation, date/number/currency formatting, timezone separation, E.164/address/measurement display, web/native behavior, accessibility/RTL readiness, SEO/search, notifications, PDFs/exports, privacy, tests and release gates.
- Kept English (India) as the source-language proposal and Hindi (India) as a product-approved candidate rather than asserting that translations or language support are already shipped.
- Explicitly separated UI locale, organization timezone, personal display timezone, source currency, country/market and calendar. User locale cannot select currency, change a due date, rewrite timestamps or alter financial/legal source records.
- Added 22 approval-gated decisions covering supported languages, schema ownership, library selection, legal translations, communication locale, SEO, search, provider encoding, fonts, RTL and support readiness.
- Updated README, PRD, API-CONTRACTS, FRONTEND-ARCHITECTURE, MOBILE-APP-ARCHITECTURE, NOTIFICATIONS, REPORTING-AND-ANALYTICS, SEARCH-AND-MARKETPLACE, DATA-LIFECYCLE, TESTING, DATABASE-SCHEMA and FINANCIAL-DOMAIN.
- No locale preference migration, translation library, translation vendor, translated catalogue, localized document template or additional language rollout is claimed as implemented.

### Native mobile architecture specification progress

- Authored `MOBILE-APP-ARCHITECTURE.md` as the target M11 Expo/React Native client contract; the milestone remains deferred until M10 production gates pass.
- Defined app topology, route/security surfaces, API-only integration, shared backend use cases, strict TypeScript package boundaries, query/cache ownership, workspace switching and native platform permissions.
- Preserved the unresolved mobile authentication transport as a required Security/Backend ADR. The existing web HttpOnly-cookie session is not silently reused, and no ad hoc bearer/JWT or plaintext storage fallback is prescribed.
- Specified secure native credential storage, session rotation/revocation, push-token ownership, payload minimization, deep-link allow-list and server reauthorization, private file transfer, payment unknown-outcome recovery, and offline mutation prohibitions.
- Added accessibility, environment/signing, API compatibility, build/release/rollback, real-device E2E and 22 product/security/engineering decision gates.
- Linked README, API-CONTRACTS, AUTHENTICATION, NOTIFICATIONS, FOLDER-STRUCTURE, TESTING, DEPLOYMENT and M11 acceptance criteria. No Expo app, device table, auth transport, push provider, CI build or store release is claimed as implemented.

### Implementation roadmap execution-matrix expansion

- Expanded `IMPLEMENTATION-ROADMAP.md` with an evidence-driven M0–M11 execution matrix.
- Mapped milestone families to canonical BUSINESS-RULES identifiers, STATE-MACHINES sections and unresolved SM-DEC gates, API-ROUTES groups/representative permissions, API-BUSINESS-LOGIC use-case families, DATABASE-SCHEMA logical data groups and DATABASE-MIGRATIONS phases.
- Added milestone-by-milestone implementation order, minimum unit/integration/contract/E2E and failure-injection tests, acceptance evidence, and rollback/forward-fix boundaries.
- Added a required evidence packet for every vertical slice, shared migration/release/recovery policy, dependency and parallel-work constraints, blocking-decision index, and source-to-code drift control.
- Preserved M0–M11 and the existing status evidence table. The roadmap remains a target execution specification: no milestone is marked accepted or released by this documentation-only change.
- No application code, database migration, CI workflow, infrastructure, provider integration or production environment was changed or claimed as implemented.

### Customer support and grievance operations specification progress

- Authored `CUSTOMER-SUPPORT-AND-GRIEVANCE-OPERATIONS.md` as a 43-section customer-support operating contract for owners, organization staff, tenants, applicants, platform users and external reporters.
- Defined support case vs complaint vs statutory grievance vs dispute vs security incident vs marketplace report; intake channels, identity/authority verification, classification, priority, accountable ownership, handoffs, customer communication, evidence, closure/reopen and service recovery.
- Added specialist escalation paths for Finance, Trust & Safety, Security/Privacy, Legal and incident response. Payment support preserves provider/Nestora/bank state distinctions and unknown outcomes; support notes cannot mutate authoritative rent, payment, tenancy or ledger records.
- Reused ADMIN-GOVERNANCE §7, ROLE-PERMISSIONS-MATRIX, STATE-MACHINES §8.6 and the existing platform support routes rather than introducing a competing impersonation, lifecycle or permission model.
- Added statutory-grievance applicability gates, clock governance, safety escalation, privacy-rights routing, retention/legal-hold requirements, case evidence controls, customer message template catalogue, reporting, negative authorization tests, no-go conditions and 22 approval-gated decisions.
- Updated README and this roadmap. The document is a target procedure only: no staffed support desk, grievance officer, ticketing UI, published SLA, support provider or legal compliance is claimed as implemented. Statutory obligations require current qualified legal review.

### Support data model and database constraints specification progress

- Authored `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md` as the canonical proposed persistence contract for support cases.
- Defined case aggregate/requester ownership, customer-visible messages vs internal notes, append-only case events, assignment/handoff history, internal tasks, typed same-organization business links and private evidence metadata.
- Separated internal service SLA instances/events from conditional statutory grievance records and statutory clock evidence; no statutory applicability or deadline is assumed.
- Reconciled `DATABASE-SCHEMA.md`, `DATABASE-CONSTRAINTS.md`, `DATA-LIFECYCLE.md`, `FILE-STORAGE.md` and `AUDIT-LOGGING.md`; indexed the new document in README and added M9 approval/migration gates.
- Kept support access grants in the existing governance model; typed links grant no access to target records. Attachments, external intake, participants and statutory grievance workflows remain disabled pending separate decisions.
- AUD-004 is partially remediated at the documentation-design level. No Prisma models, SQL migration, backfill, object storage, scanner or runtime support implementation is claimed.

### AUD-005 — statutory grievance and regulatory deadline controls

- Created `STATUTORY-GRIEVANCE-AND-REGULATORY-DEADLINE-CONTROLS.md` (25 sections).
- Reviewed the 2020 E-Commerce Rules and 2026 Amendment, including the 1 January 2027 commencement: conditional 48-hour acknowledgement / one-month redressal; amended recorded-complaint-copy and NCH convergence requirements.
- Reconciled Legal checklist §10.3/source register, Support Operations §23.2, proposed support statutory data fields, canonical schema summary, production-readiness §24.1, README and implementation roadmap.
- Defined scoped counsel applicability, receipt semantics, effective-dated policies, independent statutory clocks, officer appointment, acknowledgement/redressal evidence, seller/NCH handoffs, escalation, privacy, audit and tests.
- AUD-005 is partially remediated at the documentation level only. Counsel applicability, officer appointment, NCH readiness, schema/API/worker implementation and release evidence remain open. No compliance or production capability is claimed.

### AUD-006 — offline payment persistence decision resolved

- Created `OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md` (23 sections).
- Added ADR-020 selecting Option B: pending offline claims use `offline_payment_submissions`; a canonical `payments` row is created only after authorized confirmation.
- Reconciled Business Rules, State Machines, Database Schema/Constraints, Payment Flows, Financial Domain, Finance Runbook, API routes/contracts/business logic, role permissions, Authorization, Audit Logging, M7 roadmap and README.
- Removed the two competing persistence options from the canonical specification. Pending submissions cannot allocate, settle invoices, post collection journals or generate payment receipts.
- AUD-006 is resolved at design level but remains partially open for Product/Finance/Security policy ratification, implementation, migration, tests and release evidence.

## 9. Current next action — resolve implementation gates

Documentation authoring is not the current bottleneck. Follow the prioritized findings in `DOCUMENTATION-CONSISTENCY-AUDIT.md` and milestone gates in `IMPLEMENTATION-ROADMAP.md`.

**Immediate priority:** resolve AUD-002 with a written qualified Indian counsel decision for Nestora's exact legal entity, merchant-of-record position, payment provider and funds flow before enabling live rent, deposit or merchant collection.

In parallel, prepare AUD-001's final Prisma type inventory. Then complete AUD-006's Product/Finance/Security policy and Option B implementation before M7, AUD-003/AUD-004 before support launch, and AUD-005 before any legally covered grievance workflow.

AUD-007 inventory and README checks pass on `docs/architecture-baseline` (68/68 each, after URL-decoding paths), and the focused PR review evidence is recorded in `DOCUMENTATION-CONSISTENCY-AUDIT.md`. Independent maintainer review, merge to `main`, and post-merge target-branch verification remain before closure. No code, migration, legal approval or production process is claimed as implemented.
