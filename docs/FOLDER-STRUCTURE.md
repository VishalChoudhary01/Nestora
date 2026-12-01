
# Nestora — Repository and Monorepo Folder Structure

**Status:** Target repository structure and module ownership contract; staged adoption is required.
**Application language:** TypeScript strict mode
**Web:** Next.js App Router
**Backend:** Modular monolith exposed through versioned Route Handlers
**Database:** PostgreSQL + Prisma
**Async processing:** Separate TypeScript worker with durable Redis-backed queues
**Web state/forms:** TanStack Query where required; React Hook Form + Zod
**Package manager:** Current repository uses npm; future workspace/package-manager migration requires an explicit implementation decision.

**Related source of truth:** ARCHITECTURE.md, FRONTEND-ARCHITECTURE.md, FRONTEND-STATE-MANAGEMENT.md, UI-ROUTES-AND-NAVIGATION.md, API-ROUTES.md, API-BUSINESS-LOGIC.md, DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, DATABASE-MIGRATIONS.md, BACKGROUND-JOBS.md, TESTING.md, ENGINEERING-STANDARDS.md, MOBILE-APP-ARCHITECTURE.md

> This document describes the intended structure, ownership and dependency rules. It is not evidence that the target folders, packages, worker, queues or services already exist. The repository currently contains a root-level Next.js application, npm lockfile and app/ directory. Adopt the target layout incrementally; do not move or generate files solely to make the tree resemble this document.

---

## 1. Purpose

This file is the canonical answer to:
- Where does a new frontend page, component, hook, API service or form belong?
- Where do route handlers, use cases, domain rules and repositories belong?
- Which package owns the Prisma schema and migrations?
- Where do provider adapters, queue processors and scheduled jobs belong?
- Where are shared contracts, Zod schemas, UI primitives and configuration maintained?
- Where do unit, integration, contract and end-to-end tests live?
- Which imports are forbidden?
- How should optional features be added without leaving broken imports or empty architecture?

The structure should make module ownership obvious to people and AI coding agents. A feature must not be spread across arbitrary folders because the author prefers a particular file type.

## 2. Current repository state versus target state

### 2.1 Current state observed on the documentation branch

The inspected branch currently has:
- Root-level app/ containing Next.js App Router entry points: layout.tsx, page.tsx, globals.css and favicon.
- Root-level components/ui/ containing the shared status presentation primitives.
- Root-level package.json and package-lock.json using npm.
- Root-level tsconfig.json, next.config.ts, eslint.config.mjs and public/.
- docs/ including the design-owned specification group under docs/design/, plus AGENTS.md.
- No src/ directory, no apps/web/, no worker app, no pnpm workspace file and no Turbo configuration in the inspected root listing.

The current package manifest contains the Next.js/React application baseline and Tailwind-related tooling. Its existing tsconfig.json has strict: true, but also currently has allowJs: true; the target implementation standard is TypeScript-only and should close that gap as part of a reviewed implementation/configuration change. The existing alias maps @/* to the repository root and will need deliberate revision if the app is moved under apps/web/.

The current AGENTS.md contains repository-specific Next.js agent guidance: before changing code, inspect the installed Next.js documentation under the installed package's node_modules/next/dist/docs/ directory, because the installed Next.js release may have breaking or changed conventions. Preserve and follow that instruction.

### 2.2 Target state

The proposed destination is a small workspace monorepo with:
- apps/web: Next.js UI and versioned HTTP transport.
- apps/worker: separate background worker process.
- packages/domain: business entities, value objects, invariants, policies and state transitions.
- packages/application: use cases and ports/orchestration.
- packages/infrastructure: Prisma repository adapters, providers, queues, storage and notification integrations.
- packages/database: Prisma schema, migrations, generated client boundary and database lifecycle utilities.
- packages/contracts: transport DTOs, request/response schemas and event contracts.
- packages/shared: genuinely cross-cutting primitives that do not belong to a business domain.
- packages/ui: reusable presentation components and design tokens.
- packages/config: shared TypeScript/ESLint/build configuration where workspace reuse is justified.
- docs/ and scripts/.

Do not introduce a package for every folder. A workspace package is justified when it has a clear owner, public API, dependency boundary and consumer.

### 2.3 Migration rule

Keep the current root-level Next.js app runnable while architecture and product contracts are being defined. Before moving the app to apps/web/:
1. Approve package manager/workspace tooling and the repository migration plan.
2. Confirm the Next.js version's supported monorepo/file-tracing behavior from installed docs.
3. Move the root app in a dedicated change; do not combine it with a feature implementation.
4. Move/adjust package manifest, lockfile, scripts, TypeScript config, aliases, lint config, environment loading, deployment root and CI paths together.
5. Preserve AGENTS.md, public assets, metadata, generated types and Next.js config behavior.
6. Verify clean install, dev, lint, typecheck, tests and production build from a fresh checkout.
7. Verify Vercel root directory/build settings and preview deployment before merging.

Do not maintain two active lockfiles or two competing package managers.

## 3. Canonical target repository tree

The tree below is the long-term target. Feature-specific internal files are expanded in later sections.

    nestora/
    ├── apps/
    │   ├── web/
    │   │   ├── app/
    │   │   │   ├── (public)/
    │   │   │   ├── (auth)/
    │   │   │   ├── (workspace)/
    │   │   │   ├── (tenant)/
    │   │   │   ├── (platform)/
    │   │   │   ├── api/v1/
    │   │   │   ├── layout.tsx
    │   │   │   ├── globals.css
    │   │   │   ├── error.tsx
    │   │   │   ├── not-found.tsx
    │   │   │   └── global-error.tsx
    │   │   ├── src/
    │   │   │   ├── components/
    │   │   │   │   ├── ui/
    │   │   │   │   ├── layouts/
    │   │   │   │   └── shared/
    │   │   │   ├── features/
    │   │   │   │   ├── authentication/
    │   │   │   │   ├── account/
    │   │   │   │   ├── workspace/
    │   │   │   │   ├── properties/
    │   │   │   │   ├── marketplace/
    │   │   │   │   ├── applications/
    │   │   │   │   ├── viewings/
    │   │   │   │   ├── tenants/
    │   │   │   │   ├── tenancy/
    │   │   │   │   ├── agreements/
    │   │   │   │   ├── billing/
    │   │   │   │   ├── payments/
    │   │   │   │   ├── deposits/
    │   │   │   │   ├── expenses/
    │   │   │   │   ├── maintenance/
    │   │   │   │   ├── notifications/
    │   │   │   │   ├── reports/
    │   │   │   │   └── platform-admin/
    │   │   │   ├── hooks/
    │   │   │   ├── lib/api/
    │   │   │   ├── lib/auth/
    │   │   │   ├── lib/errors/
    │   │   │   ├── lib/formatting/
    │   │   │   ├── lib/routing/
    │   │   │   ├── providers/
    │   │   │   ├── server/auth/
    │   │   │   ├── server/context/
    │   │   │   ├── server/loaders/
    │   │   │   ├── server/transport/
    │   │   │   ├── store/
    │   │   │   └── styles/
    │   │   ├── public/
    │   │   ├── tests/e2e/
    │   │   ├── next.config.ts
    │   │   ├── tsconfig.json
    │   │   └── package.json
    │   │
    │   └── worker/
    │       ├── src/bootstrap/
    │       ├── src/jobs/
    │       ├── src/processors/
    │       ├── src/schedules/
    │       ├── src/consumers/
    │       ├── src/health/
    │       ├── src/main.ts
    │       ├── tests/
    │       └── package.json
    │
    ├── packages/
    │   ├── domain/src/
    │   │   ├── identity/
    │   │   ├── organizations/
    │   │   ├── access-control/
    │   │   ├── properties/
    │   │   ├── marketplace/
    │   │   ├── applicants/
    │   │   ├── tenants/
    │   │   ├── tenancy/
    │   │   ├── agreements/
    │   │   ├── billing/
    │   │   ├── payments/
    │   │   ├── accounting/
    │   │   ├── deposits/
    │   │   ├── expenses/
    │   │   ├── maintenance/
    │   │   ├── notifications/
    │   │   └── subscriptions/
    │   ├── application/src/
    │   │   ├── identity/
    │   │   ├── organizations/
    │   │   ├── access-control/
    │   │   ├── properties/
    │   │   ├── marketplace/
    │   │   ├── applicants/
    │   │   ├── tenants/
    │   │   ├── tenancy/
    │   │   ├── agreements/
    │   │   ├── billing/
    │   │   ├── payments/
    │   │   ├── accounting/
    │   │   ├── deposits/
    │   │   ├── expenses/
    │   │   ├── maintenance/
    │   │   ├── notifications/
    │   │   └── subscriptions/
    │   ├── infrastructure/src/
    │   │   ├── persistence/prisma/
    │   │   ├── providers/razorpay/
    │   │   ├── providers/sms/
    │   │   ├── providers/email/
    │   │   ├── storage/
    │   │   ├── queue/
    │   │   ├── observability/
    │   │   └── clock/
    │   ├── database/
    │   │   ├── prisma/schema.prisma
    │   │   ├── prisma/migrations/
    │   │   ├── prisma/seed.ts
    │   │   └── src/client.ts
    │   ├── contracts/src/
    │   │   ├── api/
    │   │   ├── events/
    │   │   ├── pagination/
    │   │   └── index.ts
    │   ├── shared/src/
    │   │   ├── errors/
    │   │   ├── ids/
    │   │   ├── result/
    │   │   ├── time/
    │   │   └── index.ts
    │   ├── ui/src/
    │   │   ├── components/
    │   │   ├── primitives/
    │   │   ├── tokens/
    │   │   └── index.ts
    │   └── config/
    │       ├── eslint/
    │       ├── typescript/
    │       └── package.json
    │
    ├── docs/
    │   ├── design/
    │   │   ├── README.md
    │   │   ├── DESIGN-SYSTEM.md
    │   │   ├── DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md
    │   │   ├── DESIGN-SYSTEM-IMPLEMENTATION-AUDIT.md
    │   │   ├── ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md
    │   │   └── ADR-023-THEME-BOOTSTRAP.md
    │   └── domain-and-architecture-docs (*.md)
    ├── scripts/
    ├── .github/workflows/
    ├── AGENTS.md
    ├── package.json
    ├── pnpm-workspace.yaml
    ├── pnpm-lock.yaml
    ├── turbo.json
    ├── tsconfig.base.json
    └── README.md

This tree is intentionally a target proposal. Exact package names, package manager and workspace build tooling require an ADR before repository migration. If npm workspaces are selected instead of pnpm, keep the same ownership boundaries and use the matching workspace/lockfile conventions; never mix tools casually.

## 4. Root directory ownership

| Path | Responsibility | Must not contain |
|---|---|---|
| apps/ | Deployable runtime applications | Shared domain rules duplicated across apps |
| packages/ | Reusable modules with explicit public APIs | App-specific page composition |
| docs/ | Product, architecture, API, database, operations and decision documents | Generated implementation copies that drift |
| scripts/ | Local development, validation, maintenance and controlled admin scripts | Unreviewed production data mutation scripts |
| .github/workflows/ | CI and repository automation | Production secrets in plaintext |
| AGENTS.md | Repository-wide coding-agent constraints | Claims that planned packages already exist |
| Root package manifest | Workspace scripts, tool orchestration and repository metadata | Business dependencies that belong in a package/app |
| Workspace lockfile | One resolved dependency graph | Multiple package-manager lockfiles |

## 5. Web application structure

### 5.1 App Router owns URL composition

apps/web/app/ contains:
- Route segments, pages, layouts, templates, loading/error/not-found files.
- Route Handlers under api/v1/.
- Metadata and route-specific composition.
- No reusable business rules, database repositories or payment calculations.

Recommended route groups follow UI-ROUTES-AND-NAVIGATION.md:
- (public): marketing and published marketplace discovery.
- (auth): registration, login, verification and recovery.
- (workspace): shared organization workspace for owner/staff permission contexts.
- (tenant): tenant self-service.
- (platform): privileged platform administration.

Do not create both (owner) and (manager) route trees for the same resource. Permissions and resource scope determine actions within one workspace.

### 5.2 Page composition

A page should normally:
1. Resolve safe route/search params.
2. Load authenticated actor/context on the server where required.
3. Invoke an approved server loader/application boundary.
4. Receive a minimal frontend DTO.
5. Compose feature-owned components.
6. Render route-specific loading/error/empty/not-found states.

A page must not:
- Import Prisma or call repositories directly.
- Compute authoritative rent/invoice/payment values.
- Trust a role or organization ID from local storage.
- Return entire database records to the browser.
- Put private data in static/shared caches.
- Contain large business workflows inline.

### 5.3 Route Handler structure

Keep each Route Handler thin. Example target paths:

    apps/web/app/api/v1/organizations/[organizationId]/properties/route.ts
    apps/web/app/api/v1/organizations/[organizationId]/properties/[propertyId]/route.ts
    apps/web/app/api/v1/webhooks/razorpay/route.ts

A Route Handler should:
1. Parse URL, headers and request body.
2. Authenticate the session or verify the provider webhook.
3. Resolve trusted actor/request context.
4. Validate input using the relevant contract/Zod schema.
5. Apply route-level rate limiting and idempotency requirements.
6. Invoke an application use case.
7. Map known domain/application errors into the API error envelope.
8. Serialize an explicit response DTO and request ID.

Route Handlers must not implement business transaction logic or import concrete Prisma repositories.

## 6. Frontend feature module convention

Feature-specific UI belongs under apps/web/src/features/<feature>/.

Example:

    features/properties/
    ├── api/
    │   └── properties.api.ts
    ├── queries/
    │   ├── properties.keys.ts
    │   └── properties.queries.ts
    ├── mutations/
    │   ├── create-property.mutation.ts
    │   └── update-property.mutation.ts
    ├── components/
    │   ├── PropertyCard.tsx
    │   ├── PropertyTable.tsx
    │   └── PropertyStatus.tsx
    ├── forms/
    │   ├── property-form.schema.ts
    │   └── PropertyForm.tsx
    ├── view-models/
    │   └── property-list.vm.ts
    ├── utils/
    │   └── property-display.ts
    ├── types/
    │   └── property-ui.types.ts
    ├── __tests__/
    │   ├── property-form.test.tsx
    │   └── property-display.test.ts
    └── index.ts

Ownership:
- api/: feature API functions using the shared typed API client; no scattered raw fetch.
- queries/: query keys/options and read hooks; TanStack Query only where needed.
- mutations/: mutation options, idempotency wiring, invalidation and safe conflict behavior.
- components/: feature-only UI.
- forms/: React Hook Form composition and Zod form schemas.
- view-models/: transform API DTOs for presentation; no domain decision-making.
- utils/: pure feature-specific formatting/helpers, not authoritative domain rules.
- types/: presentation-only types not already owned by shared contracts.
- __tests__/: feature unit/component tests.
- index.ts: intentionally public exports only.

Do not force a feature to contain every folder. Create a folder only when needed. Avoid empty placeholder files.

### 6.1 Feature boundary rule

A feature may use shared UI and shared contracts, but it must not import another feature's private files. If two features need the same capability:
- Move generic UI to components/ui or packages/ui.
- Move a shared transport DTO/schema to packages/contracts.
- Move reusable business behavior to the owning backend domain/application module.
- Expose a narrow public API from the owning feature if the behavior remains UI-specific.

Do not create features/shared as a way to avoid deciding ownership.

## 7. Backend modular-monolith package boundaries

The backend remains a modular monolith. The package split organizes ownership and dependencies; it does not create microservices or separate databases.

### 7.1 Domain modules

Each domain module under packages/domain/src/<module>/ may contain:

    properties/
    ├── entities/
    ├── value-objects/
    ├── policies/
    ├── services/
    ├── events/
    ├── errors/
    ├── state/
    └── index.ts

Domain owns:
- Business concepts and invariants.
- Value objects and domain-safe identifiers.
- State transition rules and policies.
- Pure calculations and domain events.
- Domain errors and invariant checks.

Domain does not import:
- Next.js or React.
- Prisma Client or raw database connection libraries.
- Redis/queue SDKs.
- Razorpay/SMS/email/storage SDKs.
- HTTP request/response objects.
- Frontend feature code.

A domain module should not become a mirror of every database table. Model meaningful business concepts, not persistence-shaped bags.

### 7.2 Application use cases

Each application module under packages/application/src/<module>/ contains orchestration:

    properties/
    ├── commands/
    │   ├── create-property/
    │   │   ├── create-property.command.ts
    │   │   ├── create-property.handler.ts
    │   │   └── create-property.input.ts
    │   └── archive-property/
    ├── queries/
    │   ├── get-property/
    │   └── list-properties/
    ├── ports/
    │   ├── property-repository.port.ts
    │   └── unit-of-work.port.ts
    ├── policies/
    ├── mappers/
    └── index.ts

Application owns:
- Command/query use cases.
- Actor and organization context requirements.
- Permission/resource-scope orchestration through policy ports.
- Transaction boundaries and repository contracts.
- Idempotency/outbox coordination.
- Cross-domain workflows through explicit interfaces.
- Application errors and result mapping.

Application does not import Next.js Route Handler types, React UI, or concrete Prisma/provider SDK types.

### 7.3 Infrastructure adapters

packages/infrastructure/src/ implements application ports:
- persistence/prisma/: Prisma repository implementations and transaction adapters.
- providers/razorpay/: payment provider adapter and provider payload mapping.
- providers/sms/: SMS/OTP provider.
- providers/email/: email delivery provider.
- storage/: private S3-compatible storage adapter.
- queue/: Redis queue publisher/consumer adapter and worker integration.
- observability/: logger, tracing and metrics adapters.
- clock/: production clock adapter if domain/application needs deterministic time abstraction.

Infrastructure may depend on Prisma/SDK packages. Domain and application layers depend on interfaces, not concrete adapters.

### 7.4 Composition roots

Runtime applications wire concrete implementations:
- Web server bootstrap/route composition wires application ports to infrastructure adapters.
- Worker bootstrap wires queue processors and the same application use cases.
- Tests may wire in-memory/fake adapters.

Do not instantiate a Prisma client, Razorpay SDK, Redis connection or email provider independently in every feature/route. Use one well-defined lifecycle-managed adapter per runtime process.

## 8. Domain module ownership catalogue

| Module | Owns | Typical collaboration |
|---|---|---|
| Identity | Users, phone/email verification, credentials/session policies | Access Control, Notifications |
| Organizations | Organization lifecycle, workspace membership, ownership transfer | Identity, Access Control |
| Access Control | Platform grants, org roles, permissions, scope evaluation | All protected use cases |
| Properties | Properties, buildings, floors, rental units, unit inventory | Marketplace, Tenancy, Operations |
| Marketplace | Public listings, publication rules and public listing projections | Properties, Applicants, Moderation |
| Applicants | Applications, applicant conversion, applicant relationship | Marketplace, Tenants, Viewings |
| Tenants | Tenant profiles, verified account linking, tenant relationship | Identity, Tenancy |
| Tenancy | Tenancy terms, occupancy lifecycle, occupants, move-in/out | Properties, Agreements, Billing |
| Agreements | Agreement versions, issue/sign/execute/void lifecycle | Tenancy, Storage |
| Billing | Rent schedules, billing periods, invoices, credits and dues | Tenancy, Payments, Accounting |
| Payments | Attempts, provider references, confirmed collections, allocations and refunds | Billing, Accounting, Integrations |
| Accounting | Accounts, journal transactions/entries, deposit liabilities, reconciliation support | Billing, Payments, Expenses, Deposits |
| Deposits | Security deposit obligation, receipt, deduction and refund workflow | Tenancy, Payments, Accounting |
| Expenses | Expense records, approvals and payment status | Properties, Accounting |
| Maintenance | Requests, assignments, status and communication rules | Properties, Tenants, Notifications |
| Notifications | Notification preference/policy and message intent | Identity, all domain events |
| Subscriptions | Nestora SaaS plans, entitlements, subscription lifecycle | Organizations, Payments (separate billing purpose) |

Do not merge rental tenant payments with Nestora SaaS subscription billing merely because both use a payment gateway.

## 9. Database package and Prisma ownership

packages/database/ is the only owner of:
- Prisma schema and generated client configuration.
- Prisma migration history.
- Seed entry point and controlled reference-data seed logic.
- Prisma client creation and lifecycle management.
- Transaction helper/adapter implementation where approved.

Target:

    packages/database/
    ├── prisma/
    │   ├── schema.prisma
    │   ├── migrations/
    │   │   └── <timestamp>_<descriptive_name>/
    │   │       └── migration.sql
    │   └── seed.ts
    ├── src/
    │   ├── client.ts
    │   ├── transaction.ts
    │   └── index.ts
    ├── tests/
    └── package.json

Rules:
- No app, worker, domain or feature owns a separate Prisma schema/migration history.
- Repository implementations access Prisma through the approved database package.
- Do not export raw Prisma model types as public API/transport DTOs.
- Do not import database package from browser modules or domain package.
- Keep generated Prisma code out of hand-authored domain folders.
- Review SQL for constraints Prisma cannot express.
- Commit migrations; production uses the approved migration deploy command.
- Never use production db push, edit an already applied migration, or execute undocumented direct schema changes.
- One database client/pool per runtime process with explicit lifecycle and connection budget.

Follow DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md and DATABASE-MIGRATIONS.md for schema-level rules.

## 10. Contracts and shared packages

### 10.1 Contracts

packages/contracts/ owns shared transport/event contracts that cross runtime boundaries:

    contracts/src/
    ├── api/
    │   ├── common/
    │   ├── auth/
    │   ├── organizations/
    │   ├── properties/
    │   ├── marketplace/
    │   ├── tenancy/
    │   ├── billing/
    │   ├── payments/
    │   └── platform/
    ├── events/
    │   ├── envelope.ts
    │   ├── identity.events.ts
    │   ├── tenancy.events.ts
    │   ├── billing.events.ts
    │   └── payment.events.ts
    ├── pagination/
    └── index.ts

Owns:
- Zod schemas for API request/response contracts where shared.
- DTO interfaces/types inferred from schemas.
- Event envelopes and versioned event payload schemas.
- Pagination/filter contracts shared across clients.
- Shared error code definitions if approved.

Does not own:
- Prisma entities or generated models.
- Domain policies or money calculations.
- Provider-native webhook payload as the public Nestora API.
- React components or feature-specific UI state.

Do not duplicate the canonical route inventory from API-ROUTES.md in package code comments; contract files define concrete payload shapes.

### 10.2 Shared primitives

packages/shared/ is intentionally small. It may contain generic, dependency-light primitives such as:
- Result/error primitives.
- Opaque ID brands if used consistently.
- Clock/time abstractions that are truly cross-domain.
- Small serialization helpers with no business ownership.

A utility belongs in a domain package if it expresses domain semantics (for example, money/rent/tenancy rules). Do not create a giant shared/utils folder or use shared as a dumping ground.

### 10.3 UI package

packages/ui/ owns reusable presentation-only components and design tokens that are genuinely shared across app surfaces or future clients.
- Components remain domain-agnostic.
- Feature-specific compositions stay in apps/web/src/features.
- No API calls, Prisma imports, permission decisions or financial calculations in UI primitives.
- Components support accessibility and responsive states.
- Avoid publishing the UI package until a real consumer and stable public API exist.

## 11. Worker structure

Worker is a separate process, not a second implementation of domain logic.

Target:

    apps/worker/src/
    ├── bootstrap/
    │   ├── create-worker.ts
    │   ├── connections.ts
    │   └── shutdown.ts
    ├── jobs/
    │   ├── billing/
    │   ├── payments/
    │   ├── refunds/
    │   ├── reconciliation/
    │   ├── notifications/
    │   ├── documents/
    │   └── exports/
    ├── processors/
    │   ├── inbox/
    │   ├── outbox/
    │   └── dead-letter/
    ├── schedules/
    │   ├── recurring-billing.schedule.ts
    │   └── reconciliation.schedule.ts
    ├── consumers/
    ├── health/
    └── main.ts

Rules:
- Job handlers call application use cases; they do not reimplement business policies.
- Job payloads contain stable IDs and minimal trusted metadata, not entire mutable aggregates.
- Re-load and validate server-side scope at processing time.
- Every job has a versioned payload schema, idempotency identity and documented retry classification.
- Worker concurrency and database pool use must be bounded.
- Worker shutdown drains/stops accepting work, completes or releases leases safely and closes connections.
- Queue delivery is at-least-once; processors must be idempotent.
- A failed job moves to retry, review or dead-letter according to its contract; it is never silently discarded.
- Do not place payment/provider logic in the web app's client bundle.

See BACKGROUND-JOBS.md and WEBHOOKS-AND-IDEMPOTENCY.md for queue, inbox/outbox, retry and replay behavior.

## 12. API Route Handler file conventions

Use the Next.js App Router's supported file conventions for the installed version. A Route Handler directory may contain:
- route.ts: HTTP methods and transport orchestration.
- schemas.ts: only when transport schema is route-local and not shared in contracts.
- mapper.ts: route-specific transport mapping only when not better owned by a feature/application contract.

Prefer keeping reusable schemas in contracts and use cases in application packages. Do not create a parallel controllers/ framework unless an ADR justifies it.

Example route ownership:
- Route path and HTTP semantics: apps/web/app/api/v1/.../route.ts.
- Request/response schema: packages/contracts/src/api/<domain>/....
- Authenticated actor/request context: web server transport/context.
- Use case: packages/application/src/<domain>/commands|queries/....
- Domain invariant: packages/domain/src/<domain>/....
- Repository implementation: packages/infrastructure/src/persistence/prisma/....
- Prisma schema/migration: packages/database/prisma/....

## 13. Authentication, authorization and server-only modules

Target web server-only folders:
- apps/web/src/server/auth/: session resolution and auth adapters for web transport.
- apps/web/src/server/context/: trusted request/actor/organization context.
- apps/web/src/server/loaders/: authorized page data loaders.
- apps/web/src/server/transport/: HTTP parsing, response/error mapping and route helpers.

Rules:
- Client code cannot import anything under a server-only folder.
- Use the Next.js-supported server-only guard for modules containing secrets or privileged data access.
- Browser receives only minimal capability summaries, never internal grant/policy evaluation structures.
- Every request re-checks permission and resource scope in the application/API path.
- Never accept role, organization membership or tenant profile identity from client state as authority.
- Platform admin access remains distinct from organization membership.

## 14. Environment, configuration and secrets

Target:
- packages/config/: shared lint/type/build configurations, if multiple packages/apps require them.
- Web/worker runtime examples: documented variable names and safe placeholders only.
- A shared typed config package may validate names/types, but secret values stay in the runtime environment/secret manager.

Rules:
- Keep actual .env files out of Git.
- Do not put credentials in sample files, docs, test fixtures or screenshots.
- Client-exposed variables must be explicitly public and non-secret.
- Validate required environment variables at startup.
- Keep local, preview/staging and production credentials separate.
- Do not allow the worker to inherit every web environment secret by default.
- Give each runtime only the credentials it needs.
- Never pass secrets as job payloads.

## 15. Testing structure and ownership

Tests live close to the code they protect, with cross-runtime end-to-end tests owned by the relevant app.

| Test level | Suggested location | What it proves |
|---|---|---|
| Domain unit | Domain module tests or colocated __tests__ | Pure rules, value objects, transitions |
| Application unit | Application module tests | Use-case orchestration with fake ports |
| Repository integration | Infrastructure tests | Prisma/PostgreSQL mappings and transaction behavior |
| Database integrity | Database tests | Constraints, migrations, isolation, indexes |
| API/contract | Web tests/api or contracts package | DTO validation, error envelopes, route authorization |
| UI unit/component | Feature __tests__ near component | Rendering, interactions, accessibility |
| Frontend E2E | apps/web/tests/e2e | Public/auth/workspace/tenant/platform journeys |
| Worker integration | apps/worker/tests | Retry, redelivery, lease, shutdown and idempotency |

Use the project's approved test runner; do not hardcode Vitest/Jest/Playwright until dependency decisions are confirmed. Tests that prove PostgreSQL constraints, row locks, transaction behavior or concurrent writes must run against real PostgreSQL, not only mocks.

Test names should describe behavior:
- create-property.handler.test.ts
- payment-finalization.integration.test.ts
- workspace-switch.cache-isolation.test.tsx
- razorpay-webhook.signature.test.ts

Avoid tests that merely duplicate implementation details or snapshot entire complex pages without asserting critical behavior.

## 16. File naming and export conventions

| Item | Convention | Example |
|---|---|---|
| React component | PascalCase | PropertyCard.tsx |
| App Router convention file | Next.js required lowercase name | page.tsx, layout.tsx, route.ts |
| Hook | use + camelCase | usePropertyFilters.ts |
| Utility/function | camelCase | formatCurrency.ts |
| Type/interface | PascalCase | PaymentAttemptDto |
| Constant | UPPER_SNAKE_CASE for true constants | DEFAULT_PAGE_SIZE |
| Zod schema | descriptive camelCase + Schema | createPropertySchema |
| Query key factory | feature + keys | propertyKeys |
| Use-case handler | verb-object-handler | createProperty.handler.ts |
| Repository port | domain + RepositoryPort | property.repository.port.ts |
| Event | past-tense fact | payment-confirmed.v1.ts |
| Migration folder | timestamp + snake_case intent | 20261129120000_add_payment_inbox |

Additional rules:
- Use .ts for non-React TypeScript and .tsx for React components.
- Keep file names consistent within a feature; avoid mixing equivalent casing styles. App Router special filenames remain framework-defined.
- Use named exports for ordinary modules; default exports only where framework conventions require or a library contract is explicit.
- Keep index.ts barrels narrow and explicit. Avoid deep barrel chains and circular re-exports.
- Do not export internal repository adapters, secrets, generated database models or privileged types from public package entry points.
- Prefer small cohesive files; split by responsibility, not arbitrary line count.

## 17. Import and dependency rules

### 17.1 Allowed dependency direction

    apps/web (presentation + transport) ─────┐
                                             ├──> application ───> domain
    apps/worker (runtime) ───────────────────┘          │
                                                       │ ports
    infrastructure adapters ──────────────────────────┘
            │
            ├──> database / Prisma
            ├──> provider SDKs
            ├──> queue/storage/observability SDKs
            └──> contracts/shared

    contracts ───> shared primitives only
    ui ──────────> presentation dependencies only
    domain ──────> no framework/ORM/provider dependencies

The application package defines ports; infrastructure implements them. Runtime apps perform dependency wiring.

### 17.2 Forbidden imports

- apps/web/src/features/** must not import Prisma Client, database package, infrastructure repositories, queue clients, Razorpay SDK or private provider adapters.
- apps/web/app/** Route Handlers must not import concrete Prisma repositories directly.
- packages/domain/** must not import Next.js, React, Prisma, Redis, Razorpay, SMS, email or storage SDKs.
- packages/application/** must not import Next request/response objects or concrete provider/database SDKs.
- packages/contracts/** must not import domain database models, React components or infrastructure implementations.
- packages/ui/** must not import feature APIs, business rules, payment logic or authorization services.
- apps/worker/** must not import web UI, React components or Next page modules.
- No package may import another package's private src path; consume the declared package export.
- Avoid circular imports between business domains. Cross-domain use cases coordinate through application ports/events or explicit orchestration.

### 17.3 TypeScript path aliases

- Define base compiler settings once where workspace support is approved.
- Each package has its own tsconfig.json extending the base.
- Use package names for cross-package imports (for example, @nestora/contracts), not relative traversal across package boundaries.
- App-local aliases may resolve inside the web app only (for example, @/features/...).
- Do not create aliases that allow browser code to reach server-only internals.
- Keep TypeScript aliases aligned with bundler/runtime package exports; a typecheck-only alias is not enough.

## 18. Conditional feature and file generation rules

AI agents and scaffolding scripts must generate only files required by selected capabilities.

### 18.1 Feature dependency manifest

Before generating a feature, define:
- Feature enabled/disabled.
- Runtime owner (web, worker, backend package).
- Required domain/application modules.
- Required API routes/contracts.
- Database models/migrations.
- Infrastructure adapters.
- UI routes/components/forms.
- Background jobs/events.
- Tests and docs.
- Required environment variables.

Example: disabling online payments must not create imports of a Razorpay adapter, checkout components, webhook route, payment queue processor or payment-specific environment variables unless another enabled feature explicitly needs them. Offline payment recording may still exist if product scope enables it.

### 18.2 Generation rules

- No file imports an optional package/file unless the selection guarantees it exists.
- Do not create route navigation entries for disabled modules.
- Do not create worker processors for jobs not registered in queue configuration.
- Do not create provider environment variables for unselected providers.
- Keep common contracts separate from provider-specific adapters.
- If a module is partially enabled, generate the minimum complete vertical slice and mark unresolved capabilities clearly.
- Generate tests for generated behavior; do not generate inert placeholder tests.
- Run typecheck/build after generation and inspect missing imports, dead exports and unused configuration.
- Feature disablement must remove or adjust corresponding imports, routes, queue registrations and docs in one coherent change.
- Never conditionally import based on an unvalidated client string; feature flags/config are validated server-side.

## 19. Scripts and developer tooling

scripts/ may contain:
- check-env: validate developer environment requirements.
- db/: controlled local database setup/reset/seed scripts.
- data/: deterministic development fixtures (never production PII).
- docs/: documentation consistency/link validation.
- codegen/: reviewed type/contract/code generation.
- maintenance/: safe repository maintenance tasks.

Every script documents purpose, environment, side effects and safe usage. Destructive scripts require explicit confirmation/guard and must refuse production by default. Do not put one-off unreviewed data repair scripts in deployable application paths. Use package scripts as supported entry points.

## 20. Documentation and decision ownership

Design-owned specifications are grouped under `docs/design/`. This is an organizational boundary for Markdown source-of-truth documents; it does not create a frontend source folder or authorize implementation.

| Concern | Canonical document |
|---|---|
| Product intent/scope | PRD.md |
| Architecture decisions/trade-offs | ADR.md |
| System/module architecture | ARCHITECTURE.md |
| Repository ownership/tree | FOLDER-STRUCTURE.md |
| Frontend component/server boundary | FRONTEND-ARCHITECTURE.md |
| UI paths/navigation | UI-ROUTES-AND-NAVIGATION.md |
| Visual design tokens, shell/component appearance and icon/motion policy | `docs/design/DESIGN-SYSTEM.md` |
| Design-system implementation sequence and repository-specific UI gap audit | `docs/design/DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md`, `docs/design/DESIGN-SYSTEM-IMPLEMENTATION-AUDIT.md` |
| Cross-client accessibility requirements and evidence | `docs/design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md` |
| Theme bootstrap architecture decision (registered in the global ADR catalogue) | `docs/design/ADR-023-THEME-BOOTSTRAP.md` |
| Frontend state/cache | FRONTEND-STATE-MANAGEMENT.md |
| API routes/permissions | API-ROUTES.md |
| API payload contracts | API-CONTRACTS.md |
| Use-case orchestration | API-BUSINESS-LOGIC.md |
| Domain invariants | BUSINESS-RULES.md |
| Lifecycle transitions | STATE-MACHINES.md |
| Persistence schema | DATABASE-SCHEMA.md |
| DB constraints | DATABASE-CONSTRAINTS.md |
| Migration procedure | DATABASE-MIGRATIONS.md |
| Queue/worker lifecycle | BACKGROUND-JOBS.md |
| Provider events/idempotency | WEBHOOKS-AND-IDEMPOTENCY.md |
| Financial integration/recovery | PAYMENT-INTEGRATION.md and PAYMENT-RESILIENCE-AND-RECOVERY.md |
| Verification/security | AUTHENTICATION.md, AUTHORIZATION.md, SECURITY.md, ADMIN-GOVERNANCE.md |
| Quality and testing | TESTING.md, ENGINEERING-STANDARDS.md |

If a change crosses boundaries, update all affected canonical documents together. Avoid duplicating full specifications in several files; link to the owner document.

## 21. Repository configuration ownership

| File | Responsibility |
|---|---|
| Root package.json | Workspace scripts, shared tool orchestration and repository metadata |
| App package.json | Web runtime dependencies/scripts |
| Worker package.json | Worker runtime dependencies/scripts |
| Package package.json | Package dependencies, exports and build scripts |
| Root tsconfig.base.json | Shared compiler defaults after workspace adoption |
| App/package tsconfig.json | Runtime/package-specific compiler settings |
| Root/shared ESLint config | Consistent lint rules across workspace |
| next.config.ts | Web-specific Next.js behavior only |
| Prisma schema/migrations | Database package only |
| Workspace manifest/lockfile | One approved package manager |
| turbo.json or chosen task config | Build/test task graph only after tool adoption |
| .env.example | Names and non-secret examples only |
| AGENTS.md | Repository coding-agent instructions, including installed Next.js docs check |

Do not move Next.js-specific configuration into a generic package unless the framework explicitly supports it and the reason is documented.

## 22. Package manager and build orchestration

The current repository is npm-based. The target tree illustrates a pnpm-style workspace and a Turbo task file as candidate tooling, not approved existing setup.

Before migration, compare:
- Workspace linking and dependency isolation.
- Lockfile reproducibility and CI install speed.
- Filtered per-app builds/tests.
- Next.js output tracing and deployment root.
- Worker deployment independently from web.
- Package build order and TypeScript project references.
- Vercel integration.

Choose one package manager and one task orchestrator. If pnpm/Turborepo is selected, commit the workspace manifest, one lockfile, package scripts and task graph in a dedicated migration. If npm workspaces are selected, document equivalent workflow and keep a single npm lockfile.

Do not introduce Turborepo simply because the repository is a monorepo; use it if its task graph/caching materially helps.

## 23. Implementation and migration sequence

### Stage 0 — Current starter hardening

- Preserve the root Next.js app and existing functionality.
- Review current package versions and installed Next.js documentation before any code edit.
- Align TypeScript strict rules; decide and test removal of allowJs.
- Establish environment schema and safe .env.example.
- Define route/feature/service boundaries inside the current app before adding many files.
- Ensure lint/typecheck/build baseline is green.

### Stage 1 — Modular monolith foundation

- Approve package manager/workspace migration.
- Move web app into apps/web/ only in a dedicated refactor.
- Create domain/application/infrastructure/database/contracts packages with explicit exports.
- Add import-boundary lint rules or dependency tests.
- Centralize Prisma client and migrations.
- Establish DI/composition root for web runtime.
- Implement one vertical slice end-to-end (for example property create/list) before copying the pattern.

### Stage 2 — Worker foundation

- Add apps/worker/ and independent bootstrap/shutdown.
- Add durable outbox dispatch and queue connections.
- Add worker health/telemetry and one idempotent job.
- Set independent environment variables, deployment and concurrency limits.

### Stage 3 — Feature rollout

Implement each capability as a complete slice:
1. Domain rules/state.
2. Application commands/queries and ports.
3. Database migrations/repository adapter.
4. API contracts/Route Handler.
5. Frontend feature/page/forms.
6. Worker jobs/events where required.
7. Unit/integration/E2E tests.
8. Observability and docs.

Do not scaffold all future domains as empty packages. Introduce a module when it has real product scope and a consumer.

## 24. Acceptance checklist

- [ ] Current repository state and target tree are clearly distinguished.
- [ ] Workspace/package-manager migration is an explicit reviewed change.
- [ ] Exactly one lockfile/package manager is used.
- [ ] Web and worker are independently runnable/deployable when both exist.
- [ ] Domain/application/infrastructure dependency direction is enforced.
- [ ] Browser features cannot import Prisma or infrastructure adapters.
- [ ] Route Handlers remain thin transport adapters.
- [ ] Database schema/migrations have one canonical owner.
- [ ] Provider SDKs remain inside infrastructure adapters.
- [ ] Shared contracts contain DTO/schema/event boundaries, not domain policy.
- [ ] UI package remains presentation-only.
- [ ] Domain modules have clear ownership and public exports.
- [ ] Worker jobs use application use cases and idempotent payloads.
- [ ] Tests are placed at the correct architectural layer.
- [ ] Optional features do not leave broken imports, routes, environment variables or job registrations.
- [ ] TypeScript aliases and runtime package exports agree.
- [ ] Fresh install, lint, typecheck, tests and production build pass after migration.
- [ ] Deployment root, environment and CI workflow match the chosen workspace layout.

## 25. Decisions requiring approval

1. Final workspace migration timing and whether the monorepo is introduced before the first functional vertical slice.
2. Package manager: remain on npm workspaces or migrate to pnpm.
3. Build orchestration: native package scripts or Turbo.
4. Exact package naming/export strategy and whether package source is compiled or consumed as TypeScript.
5. Whether domain and application are separate packages or directories within a unified backend package; proposed structure separates them for clear import constraints.
6. Exact test runner and E2E tooling.
7. Prisma schema file organization supported by the chosen Prisma version.
8. Runtime dependency injection/composition strategy.
9. Whether UI components remain app-local initially or move into a shared package at first real second consumer.
10. CI build/test matrix and Vercel monorepo deployment configuration.

Record choices in ADRs before the corresponding migration. Do not silently create a monorepo, change package manager or move the current app as a documentation-only task.

---

## AI coding agent and developer instructions

- Read this entire document and relevant linked source-of-truth docs before creating or moving files.
- Inspect the current repository tree and package manifests; never assume the target tree already exists.
- Follow the installed Next.js documentation referenced in root AGENTS.md before writing Next.js code.
- Use TypeScript strict mode; do not introduce JavaScript files for application logic.
- Keep one owner per module, DTO, migration, provider adapter and state machine.
- Keep Route Handlers thin; call application use cases.
- Keep domain logic free from framework, ORM, queue and provider SDK dependencies.
- Keep Prisma and infrastructure out of browser feature imports.
- Keep provider SDKs inside infrastructure adapters.
- Do not add a package, folder, global store or framework without a real requirement and owner.
- Do not scaffold disabled/unused features or leave dangling imports when optional features are off.
- Never create a second Prisma schema/migration history.
- Never add another lockfile or package manager during an unrelated feature change.
- For monorepo migration, update scripts, aliases, deployment root, CI, env loading, package exports and docs together; verify a clean checkout.
- Add unit/integration/contract/E2E tests at the layer that owns the behavior.
- Update this document when package ownership or dependency rules change.
