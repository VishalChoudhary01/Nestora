# Nestora — Backend Architecture

**Status:** Proposed implementation architecture for engineering review  
**Product:** Nestora · **Market:** India first  
**Runtime:** Next.js App Router / TypeScript strict  
**Architecture:** Modular monolith with separately deployed asynchronous worker  
**Persistence:** PostgreSQL + Prisma  
**API:** Versioned Next.js Route Handlers under `/api/v1`

> This document defines backend module boundaries, dependency direction, request execution, transaction ownership, integration adapters, and operational behavior. It is an implementation contract, not evidence that the proposed modules, database, queues, or providers are already deployed. Verify every package and repository path against the implementation branch before coding.

---

## 1. Purpose and architectural goals

Nestora is a multi-tenant rental-management SaaS with a public rental marketplace. The backend is the authority for identity, organization membership, property access, rental lifecycle, financial records, payments, and platform governance.

The backend must:

1. Preserve organization and resource isolation on every read and write.
2. Keep business rules independent of Next.js, React, Prisma, and provider SDKs.
3. Make important state transitions explicit and auditable.
4. Keep financial writes transactional and concurrency-safe.
5. Handle external side effects through durable workflows rather than long database transactions.
6. Support HTTP requests and background jobs using the same application use cases.
7. Expose stable, versioned DTO contracts without leaking persistence models.
8. Start as a modular monolith; split services only when measured operational or organizational needs justify it.
9. Be testable with deterministic unit, integration, contract, concurrency, and failure-injection tests.
10. Distinguish documented target behavior from verified implementation.

### Non-goals

- No premature microservice decomposition.
- No direct database access from browser code.
- No business rules implemented only in Route Handlers or UI components.
- No provider SDK calls from domain entities or value objects.
- No generic repository abstraction that hides important SQL or transaction behavior.
- No distributed transaction claim across PostgreSQL, Redis, object storage, and payment providers.

---

## 2. System topology

```mermaid
flowchart TB
  Client[Browser / Future Mobile Client]
  Next[Next.js App Router]
  Route[Versioned Route Handlers]
  Auth[Session + Context + Policy]
  App[Application Use Cases]
  Domain[Domain Modules]
  Infra[Infrastructure Adapters]
  PG[(PostgreSQL)]
  Outbox[(Outbox / Inbox)]
  Queue[(Redis Queue)]
  Worker[Separate Worker Process]
  Provider[Payment / SMS / Email Providers]
  Storage[Private Object Storage]

  Client --> Next
  Next --> Route
  Route --> Auth
  Auth --> App
  App --> Domain
  App --> Infra
  Infra --> PG
  App --> Outbox
  Outbox --> Queue
  Queue --> Worker
  Worker --> App
  Infra --> Provider
  Infra --> Storage
  Worker --> Provider
  Worker --> Storage
```

### Runtime processes

| Process | Responsibility | Must not do |
|---|---|---|
| Next.js web | Pages, layouts, Server Components, Route Handlers | Run unbounded jobs or own durable scheduling |
| API/Route Handler runtime | Parse, authenticate, authorize, invoke use case, serialize response | Contain domain policy or hold transactions across network calls |
| Worker | Consume durable jobs and execute application use cases | Trust queue payload as authorization or financial truth |
| Migration/release job | Apply reviewed schema changes in controlled deployment | Run opportunistically on every web instance startup |
| Scheduler/dispatcher | Create durable scheduled work and publish outbox records | Be the sole source of truth for whether work is due |

The first implementation may colocate some deployment responsibilities if the hosting platform requires it, but process boundaries and lifecycle contracts remain explicit.

---

## 3. Architectural layers and dependency direction

The logical dependency direction is inward:

```text
Transport / Presentation
          |
          v
      Application
          |
          v
        Domain
          ^
          |
Infrastructure implements ports
```

| Layer | Owns | May depend on |
|---|---|---|
| Presentation | Next.js pages, layouts, UI composition | Application-facing server functions or API contracts; never Prisma |
| Transport | Route Handlers, parsing, authentication context, validation, status mapping, DTO serialization | Application interfaces, schemas, auth/policy services |
| Application | Use cases, orchestration, transaction boundary, authorization coordination, ports | Domain and declared ports |
| Domain | Entities, value objects, invariants, domain policies, domain events/errors | Language/runtime primitives only |
| Infrastructure | Prisma adapters, provider SDKs, queue, storage, email/SMS, clocks, ID generation | Domain/application port contracts |
| Persistence | PostgreSQL schema, constraints, indexes, migrations | Database engine and reviewed migration tooling |
| Worker runtime | Job decoding, lease/ack/retry lifecycle, use-case invocation | Application entry points and infrastructure composition |

**Dependency rule:** domain code must not import `next/*`, `react`, Prisma Client, Redis/BullMQ, Razorpay SDK, storage SDKs, or process environment modules.

Infrastructure may depend inward on interfaces, but application/domain modules must not import concrete infrastructure implementations.

---

## 4. Modular monolith boundaries

Each module owns a business capability and its rules. A module is not simply a folder containing arbitrary CRUD endpoints.

| Module | Owns | Important interactions |
|---|---|---|
| Identity | User identity, credentials, sessions, contact verification | Organizations, invitations, tenant linking |
| Organizations | Workspace lifecycle, membership, owner transfer | Access Control, Audit, Billing |
| Access Control | Role grants, permission evaluation, resource scope | Every protected module |
| Properties | Property/building/floor/unit inventory and media metadata | Marketplace, Tenancy, Operations |
| Marketplace | Public listings, saved listings, moderation-facing listing state | Properties, Applications, Search |
| Applications | Applicant submissions, review, viewing requests | Marketplace, Tenant Profiles |
| Tenant Profiles | Tenant identity/profile and verified account link | Tenancy, Documents |
| Tenancy | Lease lifecycle, occupants, agreements, rent schedule | Properties, Billing, Documents |
| Billing | Invoices, invoice lines, credits/adjustments, balances | Tenancy, Payments, Accounting |
| Payments | Payment attempts, provider references, captured payments, refunds | Billing, Accounting, Webhooks |
| Accounting | Journal entries, allocations, deposits, reconciliation | Billing, Payments, Expenses |
| Operations | Maintenance requests, inspections, tasks | Properties, Tenancy, Notifications |
| Documents | Upload intents, document metadata, access policy | Tenancy, Properties, File Storage |
| Notifications | Preferences, templates, notification delivery state | Identity, Billing, Tenancy, Worker |
| Platform Administration | Platform roles, support cases, moderation governance | Audit, Identity, Organizations |
| SaaS Billing | Nestora plans, entitlements and subscription lifecycle | Organizations, Payments, Accounting |

### Module ownership rules

- A module owns the authoritative write path for its aggregates and state transitions.
- Other modules must not update its tables directly through ad hoc Prisma calls.
- Cross-module reads use explicit query services/read models or documented module contracts.
- Cross-module commands invoke an application service/use case exposed by the owning module.
- Shared database transactions may coordinate multiple modules only through an explicitly owned application workflow.
- Module APIs expose domain-neutral input/output contracts, not Prisma model types.
- Circular module dependencies are prohibited. Resolve orchestration in an application workflow or a dedicated coordinating module.

---

## 5. Suggested module layout

The exact physical tree is governed by `FOLDER-STRUCTURE.md`. The following illustrates ownership, not a claim that these folders already exist.

```text
src/
  app/
    (public)/
    (auth)/
    (workspace)/
    (tenant)/
    (platform)/
    api/v1/
  server/
    composition/
    transport/
      http/
      dto/
      serializers/
    modules/
      identity/
        domain/
        application/
        infrastructure/
        contracts/
      organizations/
      access-control/
      properties/
      marketplace/
      applications/
      tenant-profiles/
      tenancy/
      billing/
      payments/
      accounting/
      operations/
      documents/
      notifications/
      platform-admin/
      saas-billing/
    shared/
      domain/
      application/
      infrastructure/
      security/
      observability/
  worker/
    bootstrap/
    consumers/
    scheduler/
  tests/
    unit/
    integration/
    contract/
    architecture/
```

Do not create empty module folders merely to match this tree. Introduce a module when its first use case is implemented and its ownership boundary is clear.

---

## 6. Module internal structure

A module may use the following structure when complexity warrants it:

```text
payments/
  domain/
    entities/
    value-objects/
    policies/
    events/
    errors/
  application/
    commands/
    queries/
    handlers/
    ports/
    dto/
  infrastructure/
    persistence/
    providers/
    mappers/
  contracts/
    schemas/
    public-types.ts
  index.ts
```

### Domain

Contains pure business behavior:
- Entities and aggregate methods.
- Value objects such as Money, PaymentReference, RentPeriod.
- Invariants and transition guards.
- Domain errors and domain events.
- Policies that do not require infrastructure.

Domain methods should be deterministic where possible. Time, IDs, and external facts are passed in or represented through ports at the application boundary.

### Application

Contains use cases and orchestration:
- Command/query handlers.
- Actor and resource-scope requirements.
- Transaction coordination.
- Repository/provider/storage/clock/ID ports.
- Idempotency and outbox coordination.
- Result types for expected business outcomes.

Application code decides *which* domain behavior to invoke, not how Prisma or a provider SDK performs I/O.

### Infrastructure

Contains adapters:
- Prisma repository implementations.
- SQL for operations that need explicit locking, constraints, or database-specific behavior.
- Payment, SMS, email, storage, queue, and search adapters.
- Clock, ID, cryptographic, and telemetry implementations.
- Mapping between persistence/provider representations and application/domain types.

### Contracts

Contains stable module-facing contracts:
- Input/output DTOs for module-to-module use.
- Runtime schemas where values cross a trust boundary.
- Explicit exported types.
- No leaking of database-generated types or provider SDK objects.

---

## 7. Domain model and aggregate boundaries

Use aggregates to protect invariants, not to mirror every database table.

Candidate aggregate roots include:
- Organization / Membership governance.
- Property and Rental Unit inventory.
- Listing publication lifecycle.
- Application review lifecycle.
- Tenant profile and identity link.
- Tenancy and occupant lifecycle.
- Rent Schedule.
- Invoice and invoice adjustments.
- Payment Attempt.
- Captured Payment and allocations.
- Refund.
- Deposit account/transactions.
- Journal transaction.
- Maintenance Request.

The final aggregate boundaries must be reconciled with `ERD.md`, `DATABASE-SCHEMA.md`, `BUSINESS-RULES.md`, and `STATE-MACHINES.md`.

### Aggregate rules

1. An aggregate protects invariants within its transaction boundary.
2. Do not load an entire organization graph to update one resource.
3. Use explicit commands for lifecycle changes; avoid arbitrary status assignment.
4. Cross-aggregate invariants require an application workflow and database enforcement where possible.
5. Large collections should be queried through read models, not embedded in aggregate state.
6. Never assume a TypeScript object boundary provides database isolation.

---

## 8. Request execution pipeline

Every protected API request follows a predictable pipeline:

1. Apply request-size, content-type, origin/CSRF, and rate-limit controls appropriate to the route.
2. Generate or validate a server-owned request/correlation ID. A client-supplied ID may be recorded as untrusted metadata but must not replace the server ID.
3. Parse the URL, headers, cookies, and body with bounded input handling.
4. Resolve the server-managed session and current user status.
5. Resolve organization context from active membership and server policy. Never trust a client-supplied organization ID as proof of access.
6. Validate route params, query params, and body with runtime schemas.
7. Resolve the resource and its organization/property/tenant relationship using scoped queries.
8. Evaluate the required permission and resource-level policy.
9. Invoke the application use case with a typed actor/context and validated input.
10. Execute the use case's transaction and domain rules.
11. Persist required audit and outbox records in the same transaction as the protected mutation.
12. Map the result to an explicit public DTO and stable HTTP response.
13. Emit structured telemetry without secrets or unnecessary personal data.

A route must not call a repository before authentication and scope resolution when that query could expose protected records.

### Example Route Handler (illustrative)

```ts
// app/api/v1/organizations/[organizationId]/properties/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createPropertySchema } from "@/server/modules/properties/contracts/schemas";
import { requireOrganizationActor } from "@/server/transport/auth";
import { createProperty } from "@/server/composition/use-cases";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await context.params;
  const actor = await requireOrganizationActor({
    request,
    organizationId,
    permission: "property.create",
  });

  const rawBody: unknown = await request.json();
  const input = createPropertySchema.parse(rawBody);

  const result = await createProperty.execute({
    actor,
    organizationId: actor.organizationId,
    input,
  });

  return NextResponse.json(
    { data: result },
    { status: 201 },
  );
}
```

This is a boundary illustration, not a complete handler. Production code must also use the canonical error mapper, request-size limits, request ID, rate limiting, audit behavior, and response serializer specified in `API-CONTRACTS.md` and `ERROR-HANDLING.md`. The route's organization path value is only a selector; the server authorization function must verify membership and scope.

---

## 9. Actor and authorization context

Use a server-created actor object. Never deserialize an actor, role, permission list, or organization scope directly from the request body.

```ts
export type PlatformRole =
  | "platform_super_admin"
  | "platform_admin"
  | "support_agent"
  | "finance_operations"
  | "trust_safety_moderator";

export type OrganizationRole =
  | "primary_owner"
  | "manager"
  | "accountant"
  | "operations_staff"
  | "custom";

export interface RequestActor {
  userId: string;
  sessionId: string;
  platformRoles: readonly PlatformRole[];
  organization?: {
    id: string;
    membershipId: string;
    role: OrganizationRole;
    propertyIds: readonly string[];
    permissionVersion: number;
  };
  requestId: string;
}
```

This type is an internal trusted context only after it is constructed from the verified session and database-backed authorization data. A TypeScript interface does not authenticate the actor.

### Authorization requirements

- Deny by default.
- Check permissions on every server request, including direct API calls.
- Enforce organization scope and property assignment in repository queries and database relationships.
- Tenant access is based on verified tenant identity and active/relevant tenancy relationship, not merely a matching email or unit ID.
- Platform role and organization role remain separate security planes.
- Support access is case-scoped, time-limited, purpose-bound, and audited.
- Re-check privileged operations and permission changes at commit time when race conditions could invalidate the earlier check.
- UI visibility is not authorization.

See `AUTHENTICATION.md`, `AUTHORIZATION.md`, `ROLE-PERMISSIONS-MATRIX.md`, and `ADMIN-GOVERNANCE.md`.

---

## 10. Repository and persistence contracts

Repositories are module-owned ports implemented by infrastructure adapters.

```ts
export interface PropertyRepository {
  findByIdForOrganization(input: {
    propertyId: string;
    organizationId: string;
  }): Promise<Property | null>;

  save(property: Property, tx: UnitOfWork): Promise<void>;
}
```

Rules:
- Organization-scoped methods require organization ID explicitly.
- Never expose an unscoped `findById(id)` for tenant-owned resources to ordinary application code.
- Repository outputs are domain objects or explicit read DTOs, not Prisma records.
- Use explicit methods for important queries; avoid a generic `Repository<T>` that obscures access scope and locking.
- Use database constraints as the final integrity boundary.
- For high-contention operations, use reviewed SQL/locking strategy and deterministic concurrency tests.
- Do not silently catch database errors and return empty collections.

### Prisma boundary

Only infrastructure persistence adapters import Prisma Client. Convert Prisma rows to domain objects at the boundary. Do not pass `Prisma.*` input/output types into domain or browser modules.

Use explicit transaction clients inside a use case's transaction scope. Do not allow a repository to create a nested independent transaction unexpectedly.

---

## 11. Transaction ownership and consistency

The application use case owns the transaction boundary. The transaction should include all local database writes required for one atomic business decision.

Examples:
- Accept invitation and create membership.
- Transfer organization ownership and update related grants.
- Activate tenancy and establish initial rent schedule.
- Issue invoice and persist invoice lines.
- Finalize verified payment, allocate funds, post ledger entries, write audit and outbox.
- Approve refund state transition and persist provider-command intent.
- Apply an expense and its journal transaction.

### Transaction rules

1. Validate input and perform non-mutating provider lookups before opening a transaction where safe.
2. Keep transactions short and bounded.
3. Never call Razorpay, SMS, email, object storage, or Redis network operations while holding a database transaction open.
4. Use appropriate unique/check/foreign-key constraints and row locks for race-sensitive invariants.
5. Treat serialization failures/deadlocks according to a bounded, operation-safe retry policy.
6. Do not retry a transaction that includes a non-idempotent external side effect.
7. Persist audit and outbox rows atomically with the protected business mutation when required.
8. If a transaction result is unknown because the connection drops during commit, resolve by operation/idempotency identity before attempting a new command.

### Example transaction port (illustrative)

```ts
export interface UnitOfWork {
  // Transaction-scoped capability marker.
}

export interface TransactionRunner {
  run<T>(
    work: (tx: UnitOfWork) => Promise<T>,
  ): Promise<T>;
}
```

The concrete adapter may expose a typed Prisma transaction client internally. Keep that concrete type out of the domain and public module contracts.

---

## 12. Financial write path

Financial workflows require stronger invariants than ordinary CRUD.

For a verified payment:
1. Verify provider evidence or an approved offline collection record.
2. Resolve the internal payment attempt and ensure provider order/payment identity matches.
3. Lock or version-check the affected payment/invoice/accounting aggregates.
4. Enforce amount, currency, ownership, duplicate, and remaining-balance rules.
5. Record the captured payment exactly once.
6. Apply allocations without exceeding invoice due amounts or payment available amount.
7. Post balanced ledger entries using immutable/reversal-capable accounting records.
8. Record audit evidence.
9. Write outbox events for notifications and downstream work.
10. Commit the local transaction.
11. Process notifications and other external effects asynchronously.

Never:
- Trust browser checkout success as payment proof.
- Mark a payment successful only because an order was created.
- Convert timeout into failed or successful without authoritative evidence.
- Edit or delete posted journal entries to correct history.
- Hold a database transaction open while calling a payment provider.
- Retry an ambiguous charge/refund with a new idempotency identity.

See `FINANCIAL-DOMAIN.md`, `PAYMENT-FLOWS.md`, `PAYMENT-INTEGRATION.md`, `PAYMENT-RESILIENCE-AND-RECOVERY.md`, and `WEBHOOKS-AND-IDEMPOTENCY.md`.

---

## 13. External integrations use ports and adapters

Application/domain code depends on narrow interfaces. Infrastructure implements them.

| Port | Adapter examples | Safety requirements |
|---|---|---|
| PaymentGateway | Razorpay initially | Idempotency, signature verification, timeout/unknown resolution, reconciliation |
| SmsSender | Approved SMS provider | OTP secrecy, delivery ambiguity, rate limits |
| EmailSender | Approved email provider | Template safety, suppression, retries |
| ObjectStorage | S3-compatible provider | Private-by-default, signed access, scoped keys |
| MalwareScanner | Approved scanner | Quarantine before trusted use |
| JobPublisher | Redis-backed queue adapter | Outbox-backed delivery, duplicate tolerance |
| Clock | System/fake clock | UTC instants, deterministic tests |
| IdGenerator | UUID/ULID implementation | Stable identity and collision-safe use |
| SearchIndex | PostgreSQL first; optional engine later | Projection only; PostgreSQL remains authoritative |

### Adapter rules

- Provider response objects never cross into domain/public DTOs.
- Preserve provider IDs, raw status, and sanitized evidence needed for reconciliation.
- Classify errors as definitive failure, retryable failure, or outcome unknown.
- Set explicit network timeouts and bounded retry policies.
- Retry only operations whose idempotency semantics are understood.
- Verify webhook signatures over the exact raw request body as required by the provider.
- Provider callbacks are untrusted input until signature and resource correlation checks pass.

---

## 14. Outbox, inbox, and asynchronous work

PostgreSQL is the durable source of truth for business events and work intent. Redis is a delivery/execution mechanism, not the only record that a business action must occur.

### Outbox producer

Within the business transaction:
- Persist the aggregate change.
- Persist audit event where required.
- Persist an outbox record with event ID, type, schema version, aggregate reference, occurred-at timestamp, and minimal payload.
- Commit once.

A dispatcher claims pending outbox records, publishes them to the queue, and marks delivery only after a confirmed publish outcome. If publish outcome is unknown, redelivery is allowed; consumers must be idempotent.

### Inbox consumer

A worker:
1. Validates the job envelope and schema version.
2. Claims/leases the durable work record.
3. Checks deduplication identity.
4. Invokes the application use case.
5. Commits business changes and completion/inbox state atomically where possible.
6. Acknowledges the queue message only after durable processing.
7. Retries transient errors with bounded backoff.
8. Moves exhausted or permanently invalid work to a controlled dead-letter/review state.

Never trust a queue message's actor or permission claim. Re-resolve required authority and business eligibility from durable records.

See `BACKGROUND-JOBS.md` and `WEBHOOKS-AND-IDEMPOTENCY.md`.

---

## 15. Idempotency and concurrency

Every externally retried or client-retryable command must define its idempotency scope and retention policy.

Examples:
- Payment attempt creation.
- Refund request.
- Invoice generation for a billing period.
- Invitation acceptance.
- Application submission.
- Webhook event intake.
- Worker event consumption.

An idempotency record should bind the key to:
- Authenticated actor or trusted system principal.
- Organization/resource scope.
- Operation name and API version.
- Canonical request fingerprint.
- In-progress/completed outcome.
- Stored result reference or response snapshot as appropriate.
- Expiry/retention policy.

Reusing a key with a different request fingerprint must fail deterministically. Concurrent duplicate requests must converge on one operation.

Use database unique constraints and locks as appropriate. Application-level "check then insert" without a uniqueness boundary is race-prone.

---

## 16. Domain events and integration events

Keep domain events distinct from integration events.

- **Domain event:** an internal fact meaningful inside a domain, e.g. `TenancyActivated`.
- **Integration event:** a versioned, serialized event intended for another module/process, e.g. `tenancy.activated.v1`.

Rules:
- Events describe facts that have already committed, not commands that might later fail.
- Do not publish an integration event before the owning transaction commits.
- Use an outbox to bridge commit and publish.
- Include stable event ID, type, schema version, occurred-at, aggregate identity, and correlation/causation IDs.
- Avoid sensitive personal or document data in event payloads; publish references and let authorized consumers retrieve necessary data.
- Consumers must tolerate duplicates and event reordering.
- Define schema evolution and compatibility before changing event payloads.

---

## 17. Read models and query services

Not every screen needs aggregate hydration. Use explicit query services/read models for list pages, dashboards, search, and reports.

Rules:
- Query services are read-only and return purpose-built DTOs.
- Every tenant-owned query includes server-resolved organization or tenant scope.
- Public marketplace queries use explicit allow-listed public projections.
- Paginate large datasets with stable cursor ordering.
- Avoid N+1 queries and unbounded includes.
- Financial dashboards must declare their accounting semantics and freshness.
- Redis/search indexes may cache or project data but must not authorize access or become financial truth.
- Use PostgreSQL read replicas only after consistency requirements are documented; never read-after-write critical payment/permission state from a lagging replica without a deliberate strategy.

---

## 18. API transport and DTO boundary

The Route Handler layer owns HTTP-specific behavior:
- Versioned paths and method semantics.
- Request parsing and runtime validation.
- Authentication/session resolution.
- CSRF and origin checks for cookie-authenticated mutations.
- Rate limits and request-size limits.
- Permission and resource-scope enforcement.
- Idempotency header handling.
- Application use-case invocation.
- Stable status/error mapping.
- Explicit DTO serialization and cache headers.

Do not return Prisma rows, domain entities, provider SDK responses, internal exception messages, or raw audit payloads.

The canonical wire contract is in `API-CONTRACTS.md`; route inventory is in `API-ROUTES.md`; error mapping is in `ERROR-HANDLING.md`.

---

## 19. Validation and trust boundaries

TypeScript types disappear at runtime. Validate all untrusted data:
- HTTP body, query, route params, headers where applicable.
- Webhook raw bodies and parsed event payloads.
- Queue messages and persisted job payload versions.
- Provider responses before using them to mutate business state.
- Environment variables at process startup.
- Imported CSV/document metadata and file content.

Use Zod or the approved runtime validation library at boundaries. Keep schemas close to the owning module and derive TypeScript types from schemas where practical.

Do not use `as SomeTrustedType` to bypass validation. Do not use client-supplied status, owner ID, organization ID, price, balance, role, or payment state as authority.

---

## 20. Error handling

Use the canonical error taxonomy from `ERROR-HANDLING.md`.

- Domain errors represent rejected business operations.
- Application errors represent orchestration or expected use-case failures.
- Infrastructure errors represent dependency failures.
- Transport maps known errors to stable HTTP status and error codes.
- Unexpected errors return a generic safe response and are logged with request/trace context.
- Validation details must not echo secrets or sensitive document content.
- Payment/refund ambiguous outcomes remain `outcome_unknown` pending authoritative resolution.
- Workers classify permanent, transient, and outcome-unknown errors separately.

Never leak stack traces, SQL text, credentials, provider secrets, or private resource existence through public errors.

---

## 21. Audit and observability

Audit records and operational telemetry have different purposes.

### Audit

Required for security- or business-significant actions such as:
- Authentication/security events.
- Membership and permission changes.
- Ownership transfer and platform privilege actions.
- Sensitive document reads/downloads.
- Listing moderation and tenancy lifecycle.
- Invoice, payment, allocation, refund, deposit, and ledger mutations.
- Support access and break-glass actions.

Write mandatory audit events atomically with the business mutation when the audit specification requires it.

### Observability

Use structured logs, metrics, and distributed traces with:
- Request ID, trace ID, job ID, event ID, and provider reference where safe.
- Module/use-case and outcome classification.
- Latency and retry count.
- No access tokens, OTP values, passwords, full payment credentials, or unnecessary personal data.

See `AUDIT-LOGGING.md`, `OBSERVABILITY.md`, and `MONITORING-AND-ALERTING.md`.

---

## 22. Caching and consistency

- Cache only data with an explicit owner, key scope, TTL, and invalidation rule.
- Include user/security context in private cache scope where applicable.
- Never use a cache hit as proof of authorization.
- Invalidate or version caches after membership, permission, ownership, tenancy, listing availability, and relevant financial changes.
- Do not cache private responses in shared CDN caches.
- Treat search indexes and projections as eventually consistent; re-check authoritative records before commands.
- Critical payment, refund, permission, and ledger decisions read from the authoritative database/provider workflow.

---

## 23. Security controls

Baseline controls include:
- Server-managed sessions, secure cookies, CSRF defense, session rotation and revocation.
- Runtime input validation and strict DTO allow-lists.
- Deny-by-default authorization and resource-scoped repositories.
- Composite tenant foreign keys and database constraints.
- Parameterized queries and reviewed raw SQL.
- Rate limiting and abuse controls for authentication, search, applications, uploads, and financial commands.
- Private object storage and short-lived signed access.
- Webhook signature verification and replay/deduplication.
- Secret isolation and rotation.
- Least-privilege database, queue, storage, and provider credentials.
- Dependency and CI supply-chain scanning.
- Redacted logs and protected audit access.

Detailed security policy lives in `SECURITY.md`; do not fork or contradict it here.

---

## 24. Testing strategy by layer

| Test type | Primary target | Required evidence |
|---|---|---|
| Domain unit | Invariants, value objects, transitions | Deterministic tests with no database/provider |
| Application unit | Use-case orchestration and port calls | Fakes/spies and failure-path assertions |
| Repository integration | Prisma mapping and scoped queries | Real PostgreSQL, constraints and transaction behavior |
| API contract | DTOs, auth, errors, serialization | Request/response contract tests |
| Isolation/security | Cross-organization/property/tenant access | Negative tests for every protected resource family |
| Concurrency | Duplicate requests, allocations, tenancy overlap | Parallel database-backed tests |
| Provider adapter | Signatures, timeouts, error mapping | Provider sandbox or deterministic contract fixtures |
| Worker | Redelivery, leases, retries, dead-letter | Crash-window and duplicate-consumption tests |
| Architecture | Import/dependency rules | Automated dependency-boundary checks |
| End-to-end | Owner, staff, tenant and marketplace journeys | Isolated browser users and seeded data |

Critical invariants require tests at both application and database boundaries. A mocked repository test alone cannot prove database concurrency safety.

See `TESTING.md` for fixtures, tiers, failure injection, test data isolation, coverage and CI gates.

---

## 25. Performance and capacity rules

- Measure before adding infrastructure.
- Use bounded database query sizes and cursor pagination.
- Keep transactions short; inspect lock contention and query plans.
- Budget Prisma connections across web instances, workers, migration jobs, and administrative tools.
- Bound worker concurrency by database/provider capacity.
- Apply backpressure rather than allowing unbounded queue growth.
- Use indexes based on observed query patterns and documented tenant scope.
- Avoid unbounded in-memory exports; stream or use asynchronous export jobs.
- Keep provider calls outside database transactions.
- Establish measurable SLOs and budgets in `PERFORMANCE-AND-SCALING.md`.

---

## 26. Failure and recovery behavior

Every use case that touches an external system must document:
- Which local state commits before the call.
- What provider outcome can be definitive versus unknown.
- Which idempotency identity is reused on retry.
- How callbacks/webhooks resolve the outcome.
- What durable evidence survives process crashes.
- How an operator reconciles unresolved cases.
- Which compensation is possible and which is not.

A PostgreSQL rollback cannot undo an external charge, SMS, email, or object-store write. Use compensating actions and reconciliation, not imaginary distributed rollback.

Use `INCIDENT-RUNBOOKS.md`, `PAYMENT-RESILIENCE-AND-RECOVERY.md`, `BACKUP-AND-DISASTER-RECOVERY.md`, and `DATA-LIFECYCLE.md` for operational recovery.

---

## 27. Implementation sequence

1. Verify current repository and runtime versions; update this document only when an accepted ADR changes the target.
2. Finalize business rules, state machines, ERD, schema, and database constraints.
3. Establish strict TypeScript and runtime environment validation.
4. Implement composition root, database adapter, transaction runner, and request actor.
5. Implement identity, organization, membership, and authorization foundations.
6. Implement one vertical slice end-to-end (for example property creation) to validate module boundaries.
7. Add audit/outbox persistence and worker delivery before workflows that require durable side effects.
8. Implement tenancy and billing domains with concurrency tests.
9. Implement payment provider adapter and reconciliation only after financial invariants and launch gates pass.
10. Add marketplace, documents, notifications, operations, and platform administration by module.
11. Add architecture tests, observability, performance baselines, and deployment automation.
12. Activate production capabilities only after evidence-based readiness approval.

Do not scaffold every module in advance. Build vertical slices and keep the architecture proportional to demonstrated complexity.

---

## 28. Open decisions requiring explicit approval

The following must be resolved in their governing documents before affected implementation:
- Exact runtime and deployment topology for the separate worker and scheduler.
- Queue technology/version and durable outbox dispatch strategy.
- Prisma version and supported transaction/client APIs.
- Database hosting, pooling mode, region, and backup/PITR plan.
- Payment provider capabilities, idempotency guarantees, webhook retry behavior, and reconciliation API availability.
- Search engine adoption threshold; PostgreSQL is the initial source.
- Object storage provider, region, malware scanning service, and retention schedule.
- Audit archive storage, integrity verification, and retention.
- Exact platform support access and dual-approval policy.
- Module ownership and cross-module transaction boundaries where business workflows span domains.

Record accepted decisions in `ADR.md`. Do not turn a proposed example into an approved production setting without review.

---

## 29. Related source-of-truth documents

- [PRD](PRD.md) — product intent and scope.
- [ADR](ADR.md) — accepted technical decisions.
- [ARCHITECTURE](ARCHITECTURE.md) — high-level system topology.
- [FOLDER-STRUCTURE](FOLDER-STRUCTURE.md) — physical repository layout and import boundaries.
- [BUSINESS-RULES](BUSINESS-RULES.md) — domain invariants.
- [STATE-MACHINES](STATE-MACHINES.md) — legal lifecycle transitions.
- [ERD](ERD.md) and [DATABASE-SCHEMA](DATABASE-SCHEMA.md) — data relationships and persistence.
- [DATABASE-CONSTRAINTS](DATABASE-CONSTRAINTS.md) — database-enforced invariants.
- [API-ROUTES](API-ROUTES.md) and [API-CONTRACTS](API-CONTRACTS.md) — HTTP surface and wire format.
- [AUTHENTICATION](AUTHENTICATION.md), [AUTHORIZATION](AUTHORIZATION.md), and [ROLE-PERMISSIONS-MATRIX](ROLE-PERMISSIONS-MATRIX.md) — identity and access policy.
- [FINANCIAL-DOMAIN](FINANCIAL-DOMAIN.md), [PAYMENT-FLOWS](PAYMENT-FLOWS.md), [PAYMENT-INTEGRATION](PAYMENT-INTEGRATION.md), [PAYMENT-RESILIENCE-AND-RECOVERY](PAYMENT-RESILIENCE-AND-RECOVERY.md), and [WEBHOOKS-AND-IDEMPOTENCY](WEBHOOKS-AND-IDEMPOTENCY.md) — money movement and recovery.
- [BACKGROUND-JOBS](BACKGROUND-JOBS.md), [FILE-STORAGE](FILE-STORAGE.md), and [NOTIFICATIONS](NOTIFICATIONS.md) — infrastructure adapters and async workflows.
- [ERROR-HANDLING](ERROR-HANDLING.md), [AUDIT-LOGGING](AUDIT-LOGGING.md), and [SECURITY](SECURITY.md) — cross-cutting controls.
- [TESTING](TESTING.md), [OBSERVABILITY](OBSERVABILITY.md), [DEPLOYMENT](DEPLOYMENT.md), and [PRODUCTION-READINESS-CHECKLIST](PRODUCTION-READINESS-CHECKLIST.md) — verification and operations.

---

## 30. Acceptance checklist

- [ ] Module ownership and cross-module APIs are explicit.
- [ ] Domain/application code has no framework, ORM, or provider imports.
- [ ] Route Handlers remain thin and use server-created actor context.
- [ ] Every protected repository operation is scoped.
- [ ] Transaction boundaries and concurrency controls are documented.
- [ ] External calls are outside database transactions.
- [ ] Audit and outbox writes are atomic where required.
- [ ] Worker consumers tolerate duplicates and reordering.
- [ ] Financial workflows preserve unknown outcomes and immutable history.
- [ ] Runtime validation exists at every untrusted boundary.
- [ ] DTOs do not expose persistence/provider models.
- [ ] Architecture, isolation, failure, and concurrency tests are planned.
- [ ] Open decisions are tracked in the correct source-of-truth document.
- [ ] Implementation status is verified from code and tests, not inferred from this document.
