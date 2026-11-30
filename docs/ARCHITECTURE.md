# Nestora — System Architecture

**Status:** System-level target architecture aligned with the accepted ADR baseline  
**Product:** India-first rental property management SaaS with an integrated rental marketplace  
**Web/API runtime:** Next.js App Router · TypeScript strict · versioned /api/v1 Route Handlers  
**Backend style:** Modular monolith with a separately deployed durable worker  
**System of record:** PostgreSQL, accessed through Prisma and reviewed SQL  
**Asynchronous infrastructure:** Redis-backed queue plus transactional outbox/inbox records  
**Initial client:** Responsive web/PWA; future mobile clients consume the same API contracts

> This document is the system map. Detailed module ownership, request behavior, frontend conventions, schema, security, payment processing, and operations belong to the linked specifications. The architecture describes the approved target, not proof that each dependency or runtime is already implemented or deployed.

---

## 1. Purpose and system boundary

Nestora brings property inventory, rental discovery, applications, tenant onboarding, tenancy, rent billing, collections, accounting, maintenance, and workspace operations into one multi-tenant SaaS product.

The system has four principal user-facing surfaces:

1. **Public marketplace:** visitors discover published rental listings and submit applications or viewing requests.
2. **Organization workspace:** a Primary Owner and permitted staff manage properties, units, listings, applicants, tenants, tenancies, billing, payments, documents, and operations through one shared workspace.
3. **Tenant portal:** a verified tenant relationship grants access to the tenant's own profile, tenancy, agreements, invoices, receipts, and maintenance requests.
4. **Platform control plane:** separately authorized platform staff handle governance, moderation, support cases, and platform financial operations.

The primary security boundary is the server. A browser route, hidden navigation item, client-side role, or supplied organization ID never grants access. Every protected operation resolves the authenticated principal and evaluates the relevant platform, organization, tenant, applicant, property, and resource relationship server-side.

### In scope

- Responsive Next.js web application and versioned HTTP API.
- Modular backend application and domain modules.
- PostgreSQL persistence, relational integrity, and migrations.
- Durable asynchronous processing and scheduled work.
- Private object storage and external provider adapters.
- Identity, authorization, tenant isolation, financial integrity, auditability, and operational recovery.

### Out of scope for the initial system

- Microservices as a default deployment model.
- A separate search cluster before PostgreSQL search is measured and found insufficient.
- Native mobile delivery before the web/API workflows are stable.
- Client-owned financial or tenancy state.
- Distributed transactions spanning PostgreSQL, Redis, object storage, or external providers.

---

## 2. System context

```mermaid
flowchart TB
  Public["Public visitor"]
  Owner["Primary Owner / Organization Staff"]
  Tenant["Tenant"]
  Platform["Platform Admin / Support / Finance / Trust & Safety"]
  Mobile["Future mobile client"]
  Nestora["Nestora Platform"]
  PG[("PostgreSQL system of record")]
  External["External providers"]

  Public -->|"Browse / apply"| Nestora
  Owner -->|"Manage workspace"| Nestora
  Tenant -->|"Tenant self-service"| Nestora
  Platform -->|"Governance / support"| Nestora
  Mobile -.->|"Future /api/v1 client"| Nestora
  Nestora --> PG
  Nestora --> External
```

The future mobile client is a separate consumer of the versioned API. It does not introduce a second implementation of rental, authorization, billing, or payment rules.

### Primary actors and authority

| Actor | Entry surface | Authority source |
|---|---|---|
| Public visitor | Public marketplace | Published, public allow-listed data only |
| Applicant | Public/authenticated application flows | Own applicant/application relationship |
| Primary Owner | Organization workspace | Active owner membership in the selected organization |
| Manager / Accountant / Operations Staff | Same organization workspace | Permission grant plus organization/property scope |
| Tenant | Tenant portal | Verified tenant profile and active/authorized tenancy relationship |
| Platform Super Admin / Admin | Platform control plane | Explicit platform grant and required step-up/MFA |
| Support / Finance / Trust & Safety | Restricted platform surfaces | Case-, function-, and scope-limited platform grants |
| Background workload | Worker runtime | Explicit workload identity and job-specific authorization |

Platform and organization security planes are separate. Platform role assignment does not create organization membership; organization membership does not grant platform administration. Tenant access is relationship-based and is not an organization staff role.

---

## 3. Container and runtime topology

```mermaid
flowchart TB
  Browser["Browser / PWA"]
  Mobile["Future mobile client"]
  Web["Next.js App Router"]
  Pages["Pages / Layouts / Server Components"]
  API["Versioned Route Handlers /api/v1"]
  Server["Server composition + application use cases"]
  Domain["Domain modules and policies"]
  Adapters["Infrastructure adapters"]
  PG[("PostgreSQL")]
  Outbox[("Transactional outbox / webhook inbox")]
  Redis[("Redis queue")]
  Worker["Separate TypeScript worker"]
  Storage[("Private S3-compatible object storage")]
  Gateway["Razorpay adapter / gateway"]
  Messaging["SMS and email providers"]
  Telemetry["Logs / metrics / traces / error reporting"]

  Browser --> Web
  Mobile --> API
  Web --> Pages
  Web --> API
  Pages --> Server
  API --> Server
  Server --> Domain
  Server --> Adapters
  Domain --> Adapters
  Adapters --> PG
  Server --> Outbox
  Outbox --> Redis
  Redis --> Worker
  Worker --> Server
  Worker --> Adapters
  Adapters --> Storage
  Adapters --> Gateway
  Adapters --> Messaging
  Worker --> Storage
  Worker --> Gateway
  Worker --> Messaging
  Web -.-> Telemetry
  API -.-> Telemetry
  Server -.-> Telemetry
  Worker -.-> Telemetry
```

### Runtime responsibilities

| Runtime/container | Owns | Must not own |
|---|---|---|
| Next.js web runtime | Public pages, authenticated UI composition, Server Components, static/public rendering where safe | Durable scheduling, unbounded work, or authoritative client-side business policy |
| Route Handler transport | HTTP parsing, authentication/context resolution, validation, rate limiting, use-case invocation, DTO/error serialization | Domain orchestration duplicated inside route files |
| Application composition | Use-case wiring, transaction boundary, actor context, ports/adapters | Framework-specific UI behavior |
| Domain modules | Business invariants, state transitions, domain policies and errors | Prisma, Next.js, React, Redis or provider SDK dependencies |
| Infrastructure adapters | PostgreSQL/Prisma, SQL, queue, storage and provider integration | Independent business decisions that bypass application/domain rules |
| Worker | Durable jobs, outbox dispatch, scheduled work, provider callbacks and retryable processing | Trusting job payload as proof of user authorization or payment success |
| Migration/release job | Apply reviewed database migrations in a controlled release step | Running schema changes from every web/worker process |
| External providers | Payment processing, SMS/email delivery, object storage | Being treated as Nestora's sole source of truth |

The web and worker may share application/domain packages and the PostgreSQL system of record, but they have separate process lifecycles and deployment responsibilities. A worker calls application use cases directly through the composition root; it does not pretend to be an HTTP request and must construct a workload actor/context appropriate to the job.

---

## 4. Layered architecture and dependency direction

```mermaid
flowchart TB
  UI["Presentation: Next.js pages and components"]
  Transport["Transport: Route Handlers / DTOs / schemas"]
  Application["Application: commands, queries, workflows"]
  Domain["Domain: aggregates, policies, invariants"]
  Ports["Ports: repository / provider / queue / clock contracts"]
  Infrastructure["Infrastructure: Prisma, SQL, Redis, SDK adapters"]
  Database[("PostgreSQL")]
  Services["External providers / object storage"]

  UI --> Transport
  UI --> Application
  Transport --> Application
  Application --> Domain
  Application --> Ports
  Infrastructure --> Ports
  Infrastructure --> Database
  Infrastructure --> Services
```

The arrows describe allowed calls/dependencies, not every data movement. Infrastructure implements ports declared inward. Domain and application code do not import concrete infrastructure.

### Layer responsibilities

1. **Presentation:** route composition, accessible UI, forms, navigation and user feedback.
2. **Transport:** HTTP concerns, parsing, session/context, Zod validation, request controls, DTO and error mapping.
3. **Application:** use-case orchestration, actor requirements, transaction coordination, idempotency and side-effect intent.
4. **Domain:** entities/aggregates, value objects, invariants, transition guards, domain policies and domain errors.
5. **Ports/contracts:** explicit interfaces for repositories, provider operations, storage, queue, clock, IDs and module interaction.
6. **Infrastructure:** Prisma repositories, custom SQL, payment/SMS/email/storage/queue adapters and telemetry implementations.
7. **Persistence/runtime:** PostgreSQL, Redis, private object storage and separately deployed provider/workload integrations.

**Hard dependency rules**

- UI does not import database clients, Prisma, provider SDKs, secrets or privileged server modules.
- Route Handlers stay thin and call application use cases.
- Domain modules do not depend on Next.js, React, HTTP request/response objects, Prisma-generated models or provider SDK types.
- Other modules do not write another module's owned tables through ad hoc Prisma calls.
- Cross-module commands call an exported use case/contract; cross-module reads use explicit query services/read models.
- Circular module dependencies are prohibited. A coordinating application workflow owns multi-module orchestration.
- Shared packages expose deliberate public entry points. Deep imports into another module's internals are prohibited.

Detailed module structure and examples are defined in [BACKEND-ARCHITECTURE.md](BACKEND-ARCHITECTURE.md) and [FOLDER-STRUCTURE.md](FOLDER-STRUCTURE.md).

---

## 5. Domain capability map

Each domain owns its business capability, authoritative writes, state transitions, and public module contract.

| Domain | Authoritative responsibility | Important relationships |
|---|---|---|
| Identity | Users, credentials, sessions, contact verification | Organizations, applicants, tenant linking |
| Organizations | Workspaces, memberships, invitations, owner transfer | Access Control, Audit |
| Access Control | Platform grants, organization roles, permission and resource-scope evaluation | Every protected domain |
| Properties | Properties, buildings, floors, rental units, inventory metadata | Marketplace, Tenancy, Operations |
| Marketplace | Listings, publication lifecycle, saved listings, moderation state | Properties, Applications, Search |
| Applications | Applicant submissions, review, viewing requests | Marketplace, Tenant Profiles |
| Tenant Profiles | Tenant profile and verified account relationship | Tenancy, Documents |
| Tenancy | Tenancy lifecycle, occupants, agreements and rent schedule ownership | Properties, Billing, Documents |
| Billing | Rent invoices, invoice items, credits and adjustments | Tenancy, Payments, Accounting |
| Payments | Payment attempts, captured payment references, allocations coordination and refunds | Billing, Accounting, Webhooks |
| Accounting | Journals, deposit liability, expenses, reconciliation and financial reporting | Billing, Payments, Operations |
| Operations | Maintenance requests, inspections, tasks and operational workflows | Properties, Tenancy, Notifications |
| Documents | Upload intent, metadata, classification and access policy | Properties, Tenancy, Storage |
| Notifications | Preferences, templates, delivery attempts and provider callbacks | Identity, Billing, Tenancy, Worker |
| Platform Administration | Platform governance, support cases, moderation and privileged access | Identity, Organizations, Audit |
| SaaS Billing | Nestora subscription, plan and entitlement lifecycle | Organizations, Platform Finance |

A table's existence does not grant every module permission to modify it. The owning domain exposes a supported write path. Cross-domain workflows must explicitly state transaction ownership, lock order, events and recovery semantics.

---

## 6. Request and data flow

### 6.1 Protected HTTP request

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Web as Route Handler
  participant Auth as Session and Policy
  participant App as Application Use Case
  participant Domain as Domain Policy
  participant DB as PostgreSQL

  User->>Web: HTTP request
  Web->>Auth: Resolve session and active security context
  Auth-->>Web: Trusted actor/context or deny
  Web->>Web: Parse and validate request
  Web->>Auth: Check permission and resource relationship
  Auth-->>Web: Allow or safe denial
  Web->>App: Invoke typed use case
  App->>Domain: Validate business transition
  Domain-->>App: Domain result
  App->>DB: Scoped transaction and invariant checks
  DB-->>App: Committed result
  App-->>Web: Application result
  Web-->>User: Explicit DTO and stable HTTP response
```

Canonical processing order:

1. Apply route-specific request size, content-type, origin/CSRF and rate-limit controls.
2. Create a server-owned request/correlation identifier.
3. Parse input and validate path, query and body with runtime schemas.
4. Resolve the server-managed session and current account status.
5. Resolve the security plane and active organization/tenant/platform context from authoritative records.
6. Load resources through scope-aware queries without disclosing unrelated records.
7. Check required permission, relationship, assignment, and action-specific policy.
8. Invoke the application use case with trusted context and validated input.
9. Apply domain rules and transaction/concurrency controls.
10. Persist mutation, required audit history and transactional outbox records atomically where required.
11. Serialize an explicit response DTO and canonical error shape.
12. Emit privacy-safe logs, metrics and traces.

A UI layout guard is a navigation convenience, not an authorization boundary. Every Server Action (if used), Route Handler and application use case that handles a protected operation must enforce its own trust and resource requirements.

### 6.2 Server-rendered page data

Server Components should call an authorized server-side loader/application boundary directly rather than making an unnecessary HTTP request to the same application's Route Handler. Both the loader and the API transport must call the same authoritative application use cases.

Never pass session tokens, secret configuration, unfiltered persistence objects, private documents or unrestricted permission data to Client Components. The frontend owns presentation state; the backend owns business state.

### 6.3 Future mobile client

A future Expo/React Native client uses /api/v1 DTOs and the same authentication, authorization and use-case behavior. Mobile must not introduce a separate business rules engine or direct database access. The mobile milestone remains deferred until responsive web workflows and API contracts stabilize.

---

## 7. Security planes and multi-tenancy

### 7.1 Two separate control planes

```mermaid
flowchart TB
  Principal["Authenticated user"]
  Session["Server-managed session"]
  Principal --> Session
  Session --> PlatformGrant["Platform grant evaluation"]
  Session --> OrgMembership["Organization membership evaluation"]
  Session --> TenantLink["Tenant / applicant relationship evaluation"]
  PlatformGrant --> PlatformData["Platform-scoped resources"]
  OrgMembership --> ResourceScope["Permission + property/resource assignment"]
  ResourceScope --> OrgData["Organization-scoped resources"]
  TenantLink --> TenantData["Own tenant/application resources"]
```

These paths are mutually non-substitutable. A platform grant is not an organization membership. An organization role is not a tenant relationship. A tenant link does not authorize access to another household member's account unless an explicit policy permits it.

### 7.2 Shared-database tenancy

The accepted baseline is a shared PostgreSQL database with organization-scoped records.

- Resolve active organization from the authenticated server-side membership/context.
- Treat every organization ID from a client as a requested selector, never as proof of authorization.
- Require explicit organization/resource scope in repository methods.
- Use composite foreign keys or other reviewed database constraints to prevent cross-organization references.
- Enforce property assignment and tenant/applicant relationship where relevant.
- Use non-disclosing 404 behavior where revealing resource existence would leak information.
- Consider PostgreSQL Row-Level Security only as defense in depth after connection-pooling and transaction-local context behavior are tested.
- Test tenant isolation at API, application, and database layers.

### 7.3 Public/private data boundary

Public listing/search responses are explicit allow-listed projections. They must not expose tenant identity or contact details, agreements, internal notes, owner-only financial records, private documents, or moderation evidence. Private storage objects are not made public by placing an object key in a response; every download requires resource authorization and short-lived access.

See [AUTHORIZATION.md](AUTHORIZATION.md), [SECURITY.md](SECURITY.md), [SEARCH-AND-MARKETPLACE.md](SEARCH-AND-MARKETPLACE.md), and [FILE-STORAGE.md](FILE-STORAGE.md).

---

## 8. Synchronous and asynchronous communication

### 8.1 Synchronous request path

Use synchronous HTTP/application execution for work that must provide an immediate bounded result, such as:
- Authentication and authorization decisions.
- Property/unit CRUD and safe state transitions.
- Listing draft validation and publication command acceptance.
- Invoice/payment status queries from authoritative records.
- Payment order intent creation where the API contract needs an immediate provider order result.
- User-visible operations whose transaction and response fit request time limits.

Keep synchronous operations bounded. Do not keep a PostgreSQL transaction open while calling a payment gateway, SMS/email provider, object-storage API or another network service.

### 8.2 Asynchronous durable path

Use a durable worker for retryable or long-running operations:
- Outbox dispatch and webhook inbox processing.
- Recurring invoice generation and reminders.
- Email/SMS notifications and provider delivery callbacks.
- Media scanning, document processing and safe transformations.
- Payment/refund status reconciliation and settlement imports.
- Large exports and other bounded background work approved by product.

Use a transactional outbox when a committed database change must reliably produce a downstream job/event. A dispatcher publishes outbox items to Redis; workers process idempotently and mark completion or schedule bounded retry. A durable inbox records and deduplicates inbound provider events before business processing.

### 8.3 Event delivery semantics

Assume **at-least-once delivery** and design idempotent consumers. Do not promise exactly-once execution across PostgreSQL, Redis, object storage and external services.

Every job/event contract needs:
- Stable event/job ID, schema version and aggregate reference.
- Minimal payload; re-fetch authoritative data before consequential writes.
- Workload identity and permitted action.
- Idempotency/deduplication key.
- Bounded retry/backoff, maximum attempts and dead-letter/manual review path.
- Lease/visibility timeout and concurrency policy.
- Correlation/causation IDs and redacted observability.
- Replay and retention policy.

A queue message is a delivery mechanism, not the source of truth. PostgreSQL remains authoritative for business and financial outcomes.

---

## 9. Critical financial and payment boundary

Financial records are separate from the operational state of a tenancy or listing. Invoices, invoice lines, payment attempts, captured payments, allocations, refunds, deposits, expenses and ledger journals have distinct identities and lifecycle rules.

### 9.1 Payment processing flow

```mermaid
sequenceDiagram
  autonumber
  actor Tenant
  participant API as Nestora API
  participant DB as PostgreSQL
  participant GW as Payment Gateway
  participant Hook as Webhook Inbox
  participant Worker as Worker / Finalizer

  Tenant->>API: Request payment for invoice
  API->>DB: Persist idempotent payment attempt
  DB-->>API: Attempt ID
  API->>GW: Create provider order (outside DB transaction)
  GW-->>API: Provider order result or uncertain timeout
  API->>DB: Persist provider reference / unknown outcome
  API-->>Tenant: Checkout details or status-pending response
  GW->>Hook: Signed provider webhook
  Hook->>DB: Verify and persist deduplicated event
  Hook-->>GW: Acknowledge accepted event
  Hook->>Worker: Durable processing via outbox/queue
  Worker->>GW: Query provider if outcome is ambiguous
  GW-->>Worker: Verified provider result
  Worker->>DB: Idempotent payment finalization and ledger transaction
  DB-->>Worker: Committed financial result
```

The exact gateway sequence, raw-body signature verification and provider-specific statuses are defined in PAYMENT-INTEGRATION.md and PAYMENT-RESILIENCE-AND-RECOVERY.md; the diagram is conceptual rather than a provider API specification.

### 9.2 Non-negotiable financial boundaries

- A browser redirect or client callback never proves payment success.
- Persist internal attempt/idempotency intent before an external provider call.
- Do not hold database transactions open across provider network calls.
- Treat timeouts and missing callbacks as unknown outcomes, not automatic failures.
- Verify signature, merchant account, order/payment reference, amount and currency.
- Deduplicate webhook events and make finalization idempotent.
- Enforce allocation/refund limits transactionally and with database protections where practical.
- Record reversals, refunds, adjustments and corrections; do not delete successful financial history to simulate rollback.
- Post balanced journal entries per currency and reconcile provider settlement separately.
- Receipt/notification failure must not undo a committed payment.
- Keep rental collections separate from Nestora subscription billing.

An external payment cannot be rolled back by a PostgreSQL rollback. Recovery uses provider status lookup, webhook replay, reconciliation, refunds or compensating accounting entries. Never ask a customer to submit a second charge while the first outcome remains unknown.

---

## 10. Data ownership and consistency model

| Data category | Authoritative source | Consistency expectation |
|---|---|---|
| Users, sessions, grants and memberships | PostgreSQL | Transactionally current for every protected request |
| Property, unit and tenancy state | PostgreSQL | Authoritative; transitions guarded and audited |
| Listings and public search projection | PostgreSQL source state; derived projection may be asynchronous | Projection freshness measured; publication eligibility checked against current source state |
| Invoices, payments, allocations, refunds and journals | PostgreSQL | Transactional, idempotent, immutable/compensating history |
| Upload metadata and access policy | PostgreSQL; object bytes in private storage | Metadata/authorization authoritative; object processing tracked as a state machine |
| Notification delivery | PostgreSQL delivery intent/status plus provider status | Eventually consistent; retries do not duplicate business mutations |
| Queue delivery | Redis as transport; PostgreSQL outbox/inbox as durable business handoff | At-least-once delivery; idempotent processing |
| Dashboards/reports | Source records and explicitly defined read models | Freshness and accounting cut-off must be disclosed |
| Logs/metrics/traces | Observability platform | Diagnostic copy only; never source of business truth |

Use read models/projections for expensive queries when measured need justifies them. Every projection needs a source, owner, rebuild strategy, freshness target and safe fallback. Caches never grant authorization and must be scoped by user/security context/organization where private data is involved.

---

## 11. Deployment and network topology

```mermaid
flowchart TB
  Git["GitHub repository"]
  CI["GitHub Actions CI / release checks"]
  Vercel["Vercel web deployment"]
  DB["Managed PostgreSQL"]
  Redis["Managed Redis"]
  Worker["Separate worker host"]
  Object["Private S3-compatible object storage"]
  Gateway["Razorpay / external providers"]
  Monitor["Sentry / logs / metrics / alerts"]

  Git --> CI
  CI --> Vercel
  CI --> Worker
  CI -->|"Dedicated migration job"| DB
  Vercel --> DB
  Vercel --> Redis
  Vercel --> Object
  Vercel --> Gateway
  Worker --> DB
  Worker --> Redis
  Worker --> Object
  Worker --> Gateway
  Vercel -.-> Monitor
  Worker -.-> Monitor
```

### Deployment responsibilities

- **Vercel:** web application and Route Handler runtime.
- **Managed PostgreSQL:** primary transactional database, backups and point-in-time recovery according to the selected provider plan.
- **Managed Redis:** queue/broker/cache infrastructure; Redis is not the business source of truth.
- **Worker host:** separately supervised TypeScript worker with graceful shutdown, concurrency limits and health checks.
- **Private object storage:** document/media bytes with restricted bucket policy, versioning/retention as approved, and signed access.
- **GitHub Actions:** repeatable lint/typecheck/test/build and controlled release orchestration.
- **Observability platform:** structured logs, metrics, traces, alerting and error reporting.

This topology is the accepted deployment direction, not a statement that accounts, providers, credentials, infrastructure or CI workflows are already provisioned. Environment separation, process-specific configuration and promotion rules belong in ENVIRONMENT-CONFIGURATION.md and DEPLOYMENT.md.

### Network and secret boundaries

- Browser communicates with public HTTPS surfaces only; no database, Redis, private storage credentials or provider secret is exposed.
- Web and worker use private/service credentials with least-privilege access.
- Webhook endpoints accept only provider-specific signed requests after raw-body verification.
- Object storage buckets remain private; download authorization is mediated by Nestora.
- Migration credentials are isolated from normal application credentials where provider support allows.
- Local, preview, staging and production environments do not share secrets or data stores by default.
- Logs and traces must not contain passwords, OTP values, session tokens, authorization headers, payment secrets or unnecessary personal data.

---

## 12. Failure boundaries and degraded behavior

| Failure | System response | Invariant to preserve |
|---|---|---|
| PostgreSQL unavailable | Fail closed for writes and protected reads requiring DB authority; return safe unavailable response | No stale cache grants access or creates financial truth |
| Redis unavailable | Persist business intent/outbox where possible; pause or defer dispatch; expose readiness/degradation | Do not silently lose committed work |
| Worker stopped | Queue/outbox backlog grows and alerts; restart/replay safely | No duplicate financial side effects |
| Payment provider timeout | Mark outcome unknown and reconcile using same attempt/order | No blind second charge |
| Webhook delayed/duplicated/out of order | Persist inbox, deduplicate and apply valid monotonic transitions | No duplicate capture/allocation/ledger posting |
| Email/SMS provider outage | Keep delivery intent, retry with bounded policy, expose delivery state | OTP/business state not inferred from delivery success |
| Object storage unavailable | Fail upload/download safely; retain metadata/job state for retry | Private content never falls back to public access |
| Media scan failure | Keep object quarantined or unavailable for publication | Unscanned content is not publicly served |
| Search projection stale | Rebuild/retry and expose freshness; validate publication against source state | Stale search is not authorization or inventory truth |
| Observability outage | Continue core operation only if safe; local structured error path and health checks | Telemetry failure does not fabricate business success |
| Deployment/migration failure | Stop promotion; follow reviewed recovery/forward-fix process | Never run destructive ad hoc schema changes |

Degraded behavior must be explicit per use case. A read-only fallback is acceptable only when its staleness and authorization implications are understood. Financial mutations, identity changes and access-control changes must not proceed on stale assumptions.

---

## 13. Scalability and evolution strategy

Start with the simplest architecture that preserves clear module ownership and data integrity.

1. **Database first:** indexes from real query patterns, bounded pagination, query-plan review, connection pooling and measured transaction duration.
2. **Worker capacity:** bounded concurrency, queue backpressure, per-job timeouts, retries and dead-letter review.
3. **Caching:** cache public content where safe; scope and invalidate private data carefully. Re-check authorization on every protected operation.
4. **Search:** begin with PostgreSQL search and appropriate indexes. Add a dedicated search engine only after measured query/scale needs and an ADR.
5. **Read models:** introduce projections for expensive dashboards/reporting while preserving source-of-truth definitions and rebuildability.
6. **Module extraction:** extract a service only when independent scaling, team ownership, reliability boundary or deployment constraints justify distributed-system cost.
7. **Mobile:** reuse API contracts and server use cases; add client-specific UX without duplicating business authority.

Potential future extraction candidates are not commitments. Payments, notifications, search and analytics remain modules/adapters until measurements justify separation.

---

## 14. Architecture quality attributes

| Attribute | Required architectural response | Evidence |
|---|---|---|
| Security | Server-derived actor context, least privilege, separate security planes, scoped repositories | Threat model and cross-tenant tests |
| Integrity | PostgreSQL transactions, constraints, immutable financial history, idempotency | Constraint/concurrency and ledger tests |
| Reliability | Outbox/inbox, retryable idempotent jobs, reconciliation and recovery runbooks | Failure-injection, replay and restore drills |
| Privacy | Data minimization, explicit public DTOs, private files, retention/deletion workflows | Privacy/security review and access tests |
| Performance | Query indexes, bounded concurrency, cache boundaries and measured SLOs | Load tests, query plans and dashboards |
| Maintainability | Modular monolith, inward dependencies, public module contracts | Architecture/dependency tests and review |
| Accessibility | Semantic UI, keyboard access, responsive behavior and reduced-motion support | Automated and manual accessibility review |
| Operability | Health/readiness, correlation, metrics, alerts and ownership | Alert drills, runbooks and release evidence |

Targets and numerical SLOs must be defined in PERFORMANCE-AND-SCALING.md and OBSERVABILITY.md; this system map does not invent achieved performance numbers.

---

## 15. Architecture governance and authoritative documents

Use this document to understand how the system fits together. Use the domain-specific documents below to implement details.

| Topic | Authoritative specification |
|---|---|
| Product intent and scope | [PRD.md](PRD.md) |
| Accepted technology and architecture decisions | [ADR.md](ADR.md) |
| Backend boundaries, layers and use-case implementation | [BACKEND-ARCHITECTURE.md](BACKEND-ARCHITECTURE.md) |
| Frontend route/UI/server-client boundaries | [FRONTEND-ARCHITECTURE.md](FRONTEND-ARCHITECTURE.md) |
| Physical repository layout | [FOLDER-STRUCTURE.md](FOLDER-STRUCTURE.md) |
| Business invariants and ownership | [BUSINESS-RULES.md](BUSINESS-RULES.md) |
| State transitions | [STATE-MACHINES.md](STATE-MACHINES.md) |
| Schema and relationships | [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md), [ERD.md](ERD.md) |
| Database enforcement | [DATABASE-CONSTRAINTS.md](DATABASE-CONSTRAINTS.md) |
| API paths and wire contracts | [API-ROUTES.md](API-ROUTES.md), [API-CONTRACTS.md](API-CONTRACTS.md) |
| Application use cases | [API-BUSINESS-LOGIC.md](API-BUSINESS-LOGIC.md) |
| Identity and verification | [AUTHENTICATION.md](AUTHENTICATION.md), [VERIFICATION-FLOWS.md](VERIFICATION-FLOWS.md) |
| Authorization and platform governance | [AUTHORIZATION.md](AUTHORIZATION.md), [ROLE-PERMISSIONS-MATRIX.md](ROLE-PERMISSIONS-MATRIX.md), [ADMIN-GOVERNANCE.md](ADMIN-GOVERNANCE.md) |
| Payment and accounting correctness | [PAYMENT-FLOWS.md](PAYMENT-FLOWS.md), [PAYMENT-INTEGRATION.md](PAYMENT-INTEGRATION.md), [PAYMENT-RESILIENCE-AND-RECOVERY.md](PAYMENT-RESILIENCE-AND-RECOVERY.md), [FINANCIAL-DOMAIN.md](FINANCIAL-DOMAIN.md) |
| Jobs, storage and notifications | [BACKGROUND-JOBS.md](BACKGROUND-JOBS.md), [FILE-STORAGE.md](FILE-STORAGE.md), [NOTIFICATIONS.md](NOTIFICATIONS.md), [WEBHOOKS-AND-IDEMPOTENCY.md](WEBHOOKS-AND-IDEMPOTENCY.md) |
| Security, privacy and audit | [SECURITY.md](SECURITY.md), [DATA-LIFECYCLE.md](DATA-LIFECYCLE.md), [AUDIT-LOGGING.md](AUDIT-LOGGING.md) |
| Environment and release | [ENVIRONMENT-CONFIGURATION.md](ENVIRONMENT-CONFIGURATION.md), [DEPLOYMENT.md](DEPLOYMENT.md), [IMPLEMENTATION-ROADMAP.md](IMPLEMENTATION-ROADMAP.md) |
| Testing and operations | [TESTING.md](TESTING.md), [OBSERVABILITY.md](OBSERVABILITY.md), [MONITORING-AND-ALERTING.md](MONITORING-AND-ALERTING.md), [INCIDENT-RUNBOOKS.md](INCIDENT-RUNBOOKS.md), [BACKUP-AND-DISASTER-RECOVERY.md](BACKUP-AND-DISASTER-RECOVERY.md), [PRODUCTION-READINESS-CHECKLIST.md](PRODUCTION-READINESS-CHECKLIST.md) |

### Conflict resolution

- The accepted ADR defines technical architecture decisions. A change requires a new ADR or explicit supersession.
- The PRD defines product intent, scope and approved product policy.
- Domain specifications define detailed business and technical contracts within those decisions.
- The implementation roadmap defines delivery order and acceptance gates.
- Actual code/configuration is evidence of implementation, not permission to silently override an accepted decision. Conflicts must be recorded and resolved through review.

Do not duplicate detailed provider status enums, every API route, every database column or every UI page in this system map. Link to the owning document and keep this architecture document focused on system boundaries and interaction patterns.

---

## 16. Implementation status and change control

This file defines the target system architecture. It does **not** assert that PostgreSQL, Prisma, Redis, worker hosting, object storage, payment providers, email/SMS providers, telemetry accounts, or deployment workflows are configured or running in the repository.

Before implementation or a major architecture change:

1. Inspect the actual repository branch, package manifest, lockfile, source tree, environment files and CI workflows.
2. Mark each component present, partial, absent or unknown using observable evidence.
3. Compare actual code and versions against ADR.md, BACKEND-ARCHITECTURE.md, FRONTEND-ARCHITECTURE.md and ENVIRONMENT-CONFIGURATION.md.
4. Record any change in module boundaries, data ownership, security planes, financial behavior, provider behavior or deployment topology in an ADR.
5. Update the relevant domain specifications, tests and operational runbooks with the code.
6. Update IMPLEMENTATION-ROADMAP.md with linked acceptance evidence; document completion alone never marks a milestone implemented.

A proposed folder, package, service or diagram is not a reason to create it preemptively. Build incrementally around the first accepted vertical slice and preserve the current deployable application while introducing boundaries.
