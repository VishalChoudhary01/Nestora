# Nestora — Engineering Standards

**Status:** Canonical day-to-day coding, implementation, and review standard  
**Language:** TypeScript, strict mode  
**Web:** Next.js App Router and React  
**Styling:** Tailwind CSS v4  
**Runtime validation:** Zod at untrusted boundaries  
**Persistence target:** PostgreSQL through Prisma and reviewed SQL migrations  
**Architecture:** Modular monolith with a separately deployed durable worker  
**API:** Versioned, explicit contracts under /api/v1

> This document describes the engineering rules for implementing Nestora. It is not evidence that a library, folder, test runner, database, worker, provider or CI workflow is already installed or deployed. Verify the actual repository and package manifest before using a proposed dependency or command. Where this document and an accepted ADR disagree, stop and resolve the conflict; do not silently choose a new architecture.

---

## 1. Purpose and authority

These standards apply to application code, UI, API transport, domain modules, infrastructure adapters, database changes, workers, tests, scripts, CI workflows and AI-assisted contributions.

The standards have five goals:

1. Preserve the product and business invariants documented in the PRD and business-rule specifications.
2. Keep security, tenant isolation and financial correctness enforced on the server and database.
3. Make code understandable, testable and safe to change.
4. Keep the actual repository incrementally deployable instead of creating target folders and dependencies prematurely.
5. Require evidence for claims that a feature works or a milestone is complete.

### 1.1 Source-of-truth hierarchy

| Concern | Authority |
|---|---|
| Product intent, scope and approved user behavior | PRD.md |
| Accepted technical decisions and trade-offs | ADR.md |
| Domain invariants and ownership | BUSINESS-RULES.md |
| Legal lifecycle transitions | STATE-MACHINES.md |
| Module responsibilities and dependency direction | ARCHITECTURE.md and BACKEND-ARCHITECTURE.md |
| Physical repository layout | FOLDER-STRUCTURE.md |
| HTTP paths, permissions and wire contracts | API-ROUTES.md, API-CONTRACTS.md and ROLE-PERMISSIONS-MATRIX.md |
| Application use-case behavior | API-BUSINESS-LOGIC.md |
| Database structure and enforcement | DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md and ERD.md |
| Test strategy | TESTING.md |
| Milestone sequence and acceptance | IMPLEMENTATION-ROADMAP.md |

When two documents conflict, identify the exact statements and affected behavior. Follow the accepted ADR for technical architecture and PRD for product intent, then update the owning domain documents through a reviewed change. Do not use a coding standard to invent a product policy.

### 1.2 Required status language

Use **implemented and verified** only when code and the required tests or operational evidence exist. Use **proposed**, **planned**, **partially implemented**, **not configured**, or **unknown** accurately. A document, type declaration, mock, screenshot or compiling component is not proof of an end-to-end feature.

---

## 2. Repository-first workflow

Before changing code:

1. Confirm repository, branch, base branch and working-tree status.
2. Read the local contributor instructions and relevant source-of-truth documents.
3. Inspect the actual folder tree, package manifest, lockfile, TypeScript configuration and scripts.
4. Search for existing components, utilities, schemas, API contracts and tests before creating replacements.
5. Confirm installed package names and versions before importing them.
6. Identify the smallest set of files and domains that must change.
7. Identify security, database, migration, audit, asynchronous and operational consequences.
8. Record unresolved product or architecture decisions before implementation.

### 2.1 Do not assume the target tree already exists

The architecture and folder documents describe a staged target. The inspected baseline described by the TypeScript handbook is a root-level Next.js application with npm, Next.js 16.4.6, React 19.3.0, Tailwind CSS 4.3.3, TypeScript 5.x and an existing TypeScript configuration. Re-check these values on the implementation branch before relying on them; package ranges and lockfiles can change.

Do not create an entire monorepo, duplicate route tree, empty module hierarchy, provider abstraction or infrastructure service just to match a diagram. Introduce a boundary when a real vertical slice needs it.

### 2.2 Protect existing work

- Never overwrite unrelated user changes.
- Do not run destructive generators, reset commands or broad formatters without reviewing their scope.
- Do not delete existing files because a proposed architecture uses a different name.
- Do not change lockfiles manually.
- Do not combine broad migrations with unrelated features.
- If an unexpected repository state appears, stop and report the discrepancy.

---

## 3. TypeScript rules

Use TypeScript for new application, domain, server, worker, shared, test and script code. Follow TYPESCRIPT-HANDBOOK.md for the complete language and React type reference.

### 3.1 Type safety

- Keep strict mode enabled.
- Add stronger compiler options only after validating them against the existing project and fixing resulting errors deliberately.
- Do not claim recommended compiler flags are active until tsconfig and CI prove it.
- Do not introduce explicit any in new application code.
- Use unknown for untrusted values and narrow them with runtime checks.
- Avoid non-null assertions, unsafe double casts and broad type assertions.
- Prefer discriminated unions for mutually exclusive states and outcomes.
- Use literal unions for domain/API states unless an accepted schema decision requires another representation.
- Use readonly types for values that should not be mutated.
- Use generics only when they preserve a useful relationship between input and output.
- Export explicit types for stable module and API boundaries.
- Avoid leaking generated ORM or provider SDK types into domain/public contracts.

### 3.2 Branded identifiers

Use branded IDs only where they reduce real category errors and are consistently constructed at validated boundaries. A type assertion alone does not prove that an ID exists or belongs to the current organization.

~~~ts
declare const organizationIdBrand: unique symbol;

export type OrganizationId = string & {
  readonly [organizationIdBrand]: true;
};

// Construct only after validating the runtime value and resolving
// the organization from an authoritative server-side relationship.
~~~

Do not use branded types as a substitute for authentication, authorization, database foreign keys or resource-scope checks.

### 3.3 Null and optional values

- Distinguish missing, undefined and null deliberately.
- In PATCH contracts, omitted normally means unchanged; null means clear only when the contract explicitly allows it.
- Do not use empty strings, zero values or fake IDs to represent absence.
- Handle array and dictionary lookup as potentially missing.
- Keep optionality consistent between TypeScript DTOs, Zod schemas and persisted fields.

### 3.4 TypeScript and runtime trust

TypeScript does not validate JSON, browser storage, webhook payloads, database values, queue messages or provider responses. External values enter as unknown, are validated/narrowed, and only then become trusted application input.

---

## 4. Naming and file conventions

Follow the existing repository convention where it is coherent. New code should use predictable names and avoid abbreviations that obscure domain meaning.

| Item | Convention | Example |
|---|---|---|
| React component | PascalCase | PropertySummary.tsx |
| Hook | camelCase with use prefix | usePropertyFilters.ts |
| Function/variable | camelCase | createProperty |
| Type/interface | PascalCase | CreatePropertyInput |
| Constant | UPPER_SNAKE_CASE for true module constants | MAX_UPLOAD_BYTES |
| Zod schema | descriptive name with Schema suffix | createPropertySchema |
| Test | source name plus test/spec suffix | createProperty.test.ts |
| Route segment | Next.js route convention, lowercase | app/api/v1/properties/route.ts |
| Domain module | singular/plural according to domain vocabulary | properties, payments |
| Environment variable | UPPER_SNAKE_CASE | DATABASE_URL |

### 4.1 File organization

- Co-locate feature-specific UI, schemas, hooks and tests with the feature when the established tree supports it.
- Keep reusable global components genuinely reusable; do not place business-specific widgets in a generic UI folder.
- Keep API transport separate from application use cases.
- Keep persistence implementation behind the owning module's data-access boundary.
- Use barrel exports only when they clarify a deliberate public API; avoid circular imports and oversized catch-all index files.
- Prefer one obvious implementation over aliases, duplicate utilities or multiple versions of the same component.

### 4.2 Naming domain concepts

Use the canonical terms from the PRD and domain documents. Do not casually interchange property, unit, listing, application, tenant, tenancy, invoice, payment, allocation, refund, deposit and subscription. Similar words may represent different aggregates or security relationships.

---

## 5. React and Next.js standards

### 5.1 Server-first component design

- Prefer Server Components for data-backed pages, layouts and static content.
- Add Client Components only where interaction, browser APIs or client-side state is required.
- Keep client boundaries as small as possible.
- Do not convert an entire page/layout to a Client Component to support one modal or input.
- Fetch protected data through an authorized server-side loader/application boundary.
- Do not make a needless request from a Server Component to its own Route Handler when a supported server-side use-case boundary can be called directly.
- Pass explicit, minimal, serializable DTOs into Client Components.

### 5.2 Server/client boundary

Client code must never import or receive:
- Prisma clients or repository implementations.
- Database connection configuration.
- Payment, SMS, email, object-storage or signing secrets.
- Server session tokens or password hashes.
- Private internal notes or unrestricted user/tenant records.
- Privileged authorization context that is not intended for the user.

Use the framework's supported server-only boundary for secret-bearing modules. Review imports and generated client bundles when changing server/client boundaries.

### 5.3 Component design

- Keep components focused on one coherent responsibility.
- Extract repeated UI when doing so improves consistency, accessibility or maintenance; do not abstract one-off markup prematurely.
- Keep domain decisions out of presentational components.
- Prefer explicit props over components that read unrelated global state.
- Use controlled state only when the parent needs to coordinate or inspect it; otherwise local state is appropriate.
- Keep state minimal and derive display values rather than storing duplicated derived state.
- Avoid effects for calculations that can be derived during render.
- Effects synchronize with external systems; they are not a general mechanism for orchestrating business workflows.
- Provide stable keys from domain IDs, not array indexes for mutable collections.
- Never use a component's visual disabled/hidden state as security enforcement.

### 5.4 Hooks

- Follow the Rules of Hooks.
- Keep custom hooks focused on a coherent behavior.
- Do not hide network requests or business operations in effects with unclear lifetimes.
- Clean up subscriptions, event listeners and resources created by effects.
- Avoid stale closures by using correct dependencies and stable callbacks only when needed.
- Do not add memoization by default. Measure or identify a real referential/performance requirement first.

### 5.5 Forms

The target form stack is React Hook Form plus Zod where those packages have been installed and configured.

- Define input schemas at the owning feature or API boundary.
- Derive TypeScript input types from schemas where practical.
- Validate in the browser for helpful feedback and again on the server for authority.
- Distinguish field validation, form-level business errors and network/provider errors.
- Preserve safe user input after recoverable errors.
- Do not submit a financial command repeatedly just because a button can be clicked again.
- Keep mutation idempotency at the server even when the UI disables a submit button.
- Label inputs semantically; placeholders are not labels.
- Provide pending, success, validation, conflict and error feedback accessibly.

### 5.6 Accessibility and inclusive implementation

Follow `design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md` for the target standard, semantic component contract, keyboard/focus, screen-reader behavior, contrast, zoom/reflow, reduced motion, form errors, charts/maps and native accessibility. Do not add ARIA where native semantics suffice, remove focus indicators without an equivalent, rely on color alone, or use hover-only information. Every shared interactive primitive must document accessible name/role/state, keyboard model, focus entry/exit, error/status announcements and tests. WCAG 2.2 AA is the proposed web engineering baseline, not proof of legal compliance or IS 17802 conformity.

### 5.6 Styling and UI consistency

- Use the approved Tailwind CSS v4 configuration and existing design tokens.
- Prefer shared spacing, typography, color and responsive conventions over arbitrary one-off values.
- Avoid inline styles for values already represented by design tokens unless a dynamic value requires them.
- Do not add a UI library or animation dependency without checking existing dependencies and ADRs.
- Respect keyboard interaction, visible focus, contrast, reduced motion and mobile layouts.
- Do not let animation delay navigation or conceal financial/security information.

---

## 6. State and data-fetching standards

Every piece of state has one clear owner.

| State | Preferred owner |
|---|---|
| Canonical business state | Backend and PostgreSQL |
| Initial route data | Authorized Server Component/server loader |
| Interactive remote cache | TanStack Query when installed and justified |
| Shareable filters, page and sort | URL/search parameters |
| Form editing state | Form library or local component state |
| Local menu/dialog/input interaction | React state/reducer |
| Cross-feature client-only state | Context or Redux Toolkit only with a documented use case |
| Derived display state | Pure function/selector |

Rules:
- Do not mirror server records in Redux by default.
- Never use local storage as authority for permission, tenant, payment, invoice or tenancy state.
- Scope private query keys by user/security context and active organization/tenant.
- Clear or invalidate private cache after logout, account switch, membership revocation or security-context change.
- Do not optimistically mark a payment successful, a tenancy active or an invoice settled.
- For unknown payment outcomes, show a verification-pending state and query the existing operation; do not initiate another charge automatically.
- Use retries only when the operation is safe and the server contract permits them.
- Keep URL state serializable and avoid placing secrets or personal data in query strings.

See FRONTEND-STATE-MANAGEMENT.md for SSR isolation, query keys, invalidation, retries, optimistic updates and Redux boundaries.

---

## 7. API and transport standards

### 7.1 Thin Route Handlers

A Route Handler should:
1. Apply request controls appropriate to the route.
2. Resolve session and trusted actor/security context.
3. Parse and runtime-validate route, query and body input.
4. Resolve resource scope and authorize the operation.
5. Invoke the owning application use case.
6. Map its result to an explicit DTO and canonical status/error response.
7. Emit safe request correlation/telemetry.

It should not contain a second implementation of domain rules, arbitrary Prisma writes, financial orchestration or provider-specific logic.

### 7.2 DTOs and serialization

- Use explicit request and response DTOs.
- Never return raw Prisma records or provider SDK objects.
- Allow-list fields; do not serialize a full entity and try to remove secrets later.
- Serialize dates and money according to API-CONTRACTS.md.
- Do not return secrets, password/session hashes, OTPs, internal moderation notes, private storage keys or unrelated tenant information.
- Keep API versioning and route names consistent with API-ROUTES.md.
- Treat additions/removals/renames to public fields as contract changes requiring review.

### 7.3 Runtime validation

- Use Zod for untrusted request input and configuration as documented.
- Parse path/query/body separately where their semantics differ.
- Set reasonable request/body size bounds.
- Validate enum values, dates, numeric ranges, string lengths and cross-field conditions.
- Do not trust client-provided actor IDs, permissions, organization IDs, prices, balances or state transitions.
- Validate provider and webhook responses before applying them.
- Treat queue payloads as untrusted persisted messages: validate schema version and re-fetch authoritative records.

### 7.4 Error mapping

- Use the canonical public error envelope and code catalogue.
- Keep internal exceptions separate from public messages.
- Use the correct distinctions for unauthenticated, forbidden, concealed not-found, validation, conflict, stale version, rate limit and unknown provider outcome.
- Never return stack traces, SQL text, secrets or raw provider error bodies to clients.
- Include a safe request/correlation ID for support diagnostics.
- Do not map every error to 200 or a generic 500.

---

## 8. Authentication and authorization standards

- Authentication is resolved from the server-managed session.
- A browser-supplied user ID, organization ID, role, permission or tenant ID is never proof of identity or access.
- Resolve the active security plane: public, platform, organization, tenant, applicant or workload.
- Check current account/session/membership/grant status at the authoritative server boundary.
- Authorize the action and the specific resource relationship, not just the route or role name.
- Managers and staff must be restricted to assigned property/resource scope where required.
- Tenant access is derived from verified tenant profile/tenancy relationships, not staff membership.
- Platform access is separate from organization membership and must use platform-specific grants and governance.
- Enforce permissions in application use cases as well as at transport boundaries for sensitive operations.
- Use scoped repositories/queries to avoid loading unrelated data before denial.
- Re-check permission/resource state inside the transaction when concurrent changes could invalidate the authorization decision.
- Treat permission summaries in UI as presentation hints only.
- Revocation, suspension and grant expiry must invalidate access promptly; do not rely on long-lived client role caches.
- Privileged actions follow step-up/MFA, approval and audit requirements in ADMIN-GOVERNANCE.md.

Never add a generic admin bypass, hidden query flag, undocumented support impersonation or client-side authorization shortcut.

---

## 9. Domain and backend standards

### 9.1 Ownership and dependency direction

- Each domain module owns its aggregates, transitions and authoritative write path.
- Application use cases coordinate domain behavior and transactions.
- Domain code remains framework- and infrastructure-independent.
- Infrastructure implements inward-facing ports.
- Other modules call published contracts/use cases; they do not mutate another module's tables through ad hoc queries.
- Avoid circular imports and "shared" modules that become a dumping ground.
- Cross-domain workflows name the coordinator, transaction boundary, locks, audit records and events.

### 9.2 Explicit transitions

- Change lifecycle state only through named commands/use cases.
- Validate source state, target state, actor, preconditions and domain guards.
- Reject invalid transitions with typed domain outcomes.
- Record required transition history/audit events.
- Emit domain/outbox events only after the authoritative state change is committed.
- Never let a generic update endpoint set arbitrary status fields.

### 9.3 Time and external inputs

- Inject or pass a clock when logic depends on time; make timezone decisions explicit.
- Persist instants as UTC and apply the configured workspace timezone for billing/calendar rules.
- Validate external provider status against an explicit mapping; do not trust arbitrary raw strings as internal states.
- Use stable IDs and idempotency boundaries for retryable commands.
- Distinguish user-initiated actor from system/worker actor in audit records.

---

## 10. Persistence and Prisma standards

- PostgreSQL is the source of truth for durable business and financial records.
- Use Prisma through the owning module's persistence adapter/repository.
- Keep Prisma-generated types out of domain and public API contracts.
- Map persistence records to domain objects/DTOs explicitly.
- Use reviewed custom SQL for PostgreSQL features Prisma cannot represent.
- Enforce tenant relationships with organization-scoped keys/constraints.
- Use database constraints for invariants that must survive concurrent requests.
- Add indexes for demonstrated queries and review query plans.
- Avoid unbounded relationship includes and N+1 query patterns.
- Use bounded pagination for large collections.
- Use database-level uniqueness/idempotency where appropriate; a prior SELECT alone does not prevent races.
- Avoid destructive cascades on financial, tenancy, identity or audit history.
- Use explicit deletion/retention policy and preserve references required for lawful/financial history.

### 10.1 Transaction boundaries

Use a database transaction for related local writes that must commit or roll back together, such as:
- Membership/owner transfer.
- Tenancy activation and required history.
- Invoice issuance and invoice-line creation.
- Payment finalization, allocation and ledger posting.
- Deposit adjustment and corresponding ledger entries.
- Audit/outbox writes that must be atomic with a protected mutation.

Keep transactions bounded. Do not call a gateway, SMS/email provider, object storage, queue broker or another network service while holding a database transaction open.

### 10.2 Concurrency

- Identify the rows/aggregates that must be serialized.
- Select explicit lock/optimistic-version/unique-constraint strategy.
- Establish stable lock ordering for multi-record financial workflows.
- Expect deadlocks and serialization failures; retry only the safe transaction boundary with bounded attempts.
- Enforce allocation, refund, owner, tenancy-overlap and invoice uniqueness invariants in the database where practical.
- Write concurrency tests against PostgreSQL, not only an in-memory mock.

### 10.3 Migrations

- Commit reviewed Prisma migrations and required custom SQL.
- Test both clean-database install and supported upgrade paths.
- Use expand/backfill/contract for risky changes where old and new application versions may overlap.
- Make backfills resumable and observable.
- Review table locks, index build behavior, defaults, nullability and data-loss risk.
- Never edit a migration that has been applied in a shared environment; write a corrective migration.
- Never use db push in production.
- Run production migrations once in a dedicated controlled step, not at every web/worker startup.
- Do not claim a migration is safe without SQL review and rehearsal evidence.

---

## 11. Money, dates and financial correctness

- Never use JavaScript floating-point arithmetic for persisted or authoritative money calculations.
- Use the approved Money/value-object and decimal-safe database representation.
- Every financial amount has an explicit currency; INR is the initial default, not an excuse to omit currency fields.
- Define rounding and precision at the domain boundary and test it.
- Do not use binary floating-point to calculate rent, fees, tax, deposit deductions, allocations or refunds.
- Persist timestamps as UTC instants; use workspace timezone for billing-period and calendar rules.
- Do not derive billing periods from the browser's local timezone.
- Keep invoices, payments, allocations, refunds, deposits, expenses and journals as distinct records.
- Posted financial history is immutable; correct it with credits, reversals, adjustments or compensating entries.
- Deposit liability is not rent revenue.
- Each posted journal balances debits and credits per currency.
- A successful provider payment is not the same thing as bank settlement.
- Keep rental collections distinct from Nestora subscription billing.
- Never claim that an external provider charge can be rolled back by a database rollback.

All financial behavior must follow FINANCIAL-DOMAIN.md, PAYMENT-FLOWS.md, PAYMENT-INTEGRATION.md and PAYMENT-RESILIENCE-AND-RECOVERY.md.

---

## 12. Payment, webhook and idempotency standards

Payment flows are distributed workflows with uncertain outcomes.

1. Persist a stable internal attempt/command intent before contacting the provider.
2. Do not hold a PostgreSQL transaction open during gateway calls.
3. Use idempotency keys with payload binding for financial mutations.
4. Verify provider signatures using the documented raw request bytes and secret handling.
5. Validate merchant account, provider order/payment reference, amount and currency.
6. Persist inbound provider events to a durable inbox and deduplicate them.
7. Handle duplicate, delayed and out-of-order events safely.
8. Finalize captured payment, allocation and ledger effects idempotently.
9. Treat timeouts and missing callbacks as outcome unknown until verified.
10. Use provider status queries and reconciliation before asking a customer to pay again.
11. Handle refund as its own idempotent lifecycle and verify provider outcomes.
12. Keep notification/receipt failure separate from payment success.
13. Preserve original payment history and use reversal/adjustment records for correction.

A repeated request with the same idempotency key and same semantic payload should return the original operation/result. Reuse with a materially different payload must be rejected according to API-CONTRACTS.md. Do not implement idempotency as a client-only button lock.

---

## 13. Background jobs and external services

- Use a durable queue and separately supervised worker for retryable/long-running work.
- Persist outbox intent in the same transaction as the business mutation that requires delivery.
- Assume at-least-once delivery; consumers must be idempotent.
- Validate every job payload and version.
- Re-fetch authoritative business records before consequential actions.
- Define retryable versus terminal errors explicitly.
- Use bounded exponential backoff with jitter where appropriate and a maximum attempt policy.
- Define per-job timeout, concurrency/lease behavior and dead-letter/manual review path.
- Make jobs safe under duplicate delivery and worker crash/restart.
- Do not put durable jobs in untracked in-process timers or serverless request lifetimes.
- Keep provider-specific SDK code inside adapters.
- Keep provider credentials server-only and isolated by environment.
- Do not log secrets, raw OTP values, bearer/session tokens, payment credentials or full sensitive payloads.
- Record provider correlation/reference IDs when safe and useful for reconciliation.

See BACKGROUND-JOBS.md, WEBHOOKS-AND-IDEMPOTENCY.md, FILE-STORAGE.md and NOTIFICATIONS.md.

---

## 14. Security, privacy and audit

Security is part of implementation, not a final QA phase.

- Validate and normalize all untrusted input.
- Apply authentication and resource authorization server-side on every protected operation.
- Defend cookie-authenticated mutations against CSRF using the accepted session/origin policy.
- Use output encoding and safe rendering; do not inject untrusted HTML.
- Validate upload size/type/content and scan/quarantine according to FILE-STORAGE.md.
- Protect against SSRF, path traversal, IDOR/BOLA, injection, mass assignment and unsafe redirects.
- Apply rate limits to login, OTP, recovery, public search/application and payment-sensitive endpoints.
- Use least-privilege service credentials and rotate secrets through approved configuration systems.
- Keep private documents and storage buckets private; authorize every access.
- Minimize personal data in responses, logs, analytics and telemetry.
- Apply retention, export, correction and deletion behavior from DATA-LIFECYCLE.md and reviewed legal policy.
- Write audit events for sensitive identity, membership, role, financial, support, moderation and document-access actions as specified.
- Treat audit history as protected evidence; ordinary application code must not silently rewrite or delete it.
- Do not expose internal moderation or fraud evidence to ordinary workspace/tenant users.

Every PR touching authentication, authorization, data scope, payment, file access or personal data must include a security/privacy review note.

---

## 15. Error handling and observability

### 15.1 Errors

- Expected domain failures should use typed results/errors.
- Unexpected infrastructure failures should be logged with safe context and mapped to the canonical public error contract.
- Do not swallow exceptions or return success-shaped fallbacks.
- Do not expose SQL, stack traces, internal service names or provider payloads to users.
- Preserve the distinction between known failure and unknown external outcome.
- A retry hint is valid only when repeating the operation is safe.
- Include request/operation correlation IDs without exposing secrets.

### 15.2 Logs, metrics and traces

- Use structured logs with timestamp, level, service/process, environment, request/job ID and safe actor/resource identifiers where permitted.
- Redact credentials, tokens, OTPs, payment secrets and unnecessary personal fields.
- Correlate HTTP request, application use case, outbox event, worker attempt and provider reference where useful.
- Record queue lag, retries, dead-letter counts, provider failures, DB transaction/query health and financial reconciliation exceptions.
- Never log full request bodies by default for authentication, payment, identity or document endpoints.
- Do not use logs as an authoritative audit trail or financial ledger.
- Alert on user-impacting and integrity-impacting conditions with a documented owner/runbook.

---

## 16. Testing standards

Tests must prove behavior at the layer that owns it. Mocks are useful, but they do not replace database, authorization or provider-boundary tests.

| Test layer | Required focus |
|---|---|
| Unit/domain | Invariants, transitions, calculations, permission policies and value objects |
| Application | Use-case orchestration, transaction invocation, audit/outbox intent and expected failures |
| Component | Accessible rendering, form validation, pending/error/empty/unknown states |
| API/contract | DTO shape, validation, error envelope, auth/permission and pagination |
| PostgreSQL integration | Composite FKs, unique constraints, transactions, migrations and real concurrency |
| Worker/provider | Duplicate delivery, retry, timeout, webhook verification and replay |
| E2E | Real user journey across identity, workspace, inventory, tenancy and financial workflows |
| Security | Cross-organization/tenant access, role boundaries, IDOR/BOLA, CSRF, XSS and upload abuse |
| Accessibility | Keyboard, focus, labels, status announcement, contrast and reduced motion |
| Operations/recovery | Restore, reconciliation, alert, dead-letter replay and incident drills |

### 16.1 Required test qualities

- Tests are deterministic and isolated.
- Use fixtures/builders with explicit relationships; avoid shared mutable global state.
- Use a dedicated test database and fake/test provider credentials.
- Never connect test suites to production data/services.
- Assert negative cases and unauthorized access, not only happy paths.
- Test money, timezone, date boundaries and rounding.
- Test concurrent operations against PostgreSQL for critical uniqueness/financial rules.
- Test duplicate and out-of-order webhook/job processing.
- Test migration from an empty database and supported prior schema version.
- Avoid snapshots as the only assertion for business-critical behavior.
- A test named after a requirement must assert the requirement, not just that a handler returned.

### 16.2 Test status claims

Report exactly which command ran, its exit result and relevant scope. Do not say "all tests pass" when only a single file or lint command ran. Do not claim a test exists because an implementation plan mentions it.

Follow TESTING.md for fixtures, test environment, CI tiers and release gates.

---

## 17. Performance, accessibility and maintainability

- Measure before optimizing.
- Use indexed, bounded and scoped queries.
- Avoid N+1 reads, unbounded list endpoints and loading whole organization graphs.
- Use cursor pagination for large/changing collections where specified.
- Keep connection pools and worker concurrency bounded.
- Scope cache keys to the correct public/private and user/security context.
- Never cache an authorization decision as a durable permission grant.
- Use graceful loading and empty states; never display missing data as zero.
- Keep public pages SEO-friendly without leaking private data.
- Meet the WCAG 2.2 AA target in critical workflows unless a reviewed compliance decision supersedes it.
- Support keyboard interaction, clear focus, semantic forms, sufficient contrast and reduced motion.
- Ensure mobile workflows work with long Indian addresses/names, phone numbers and monetary amounts.
- Keep abstractions proportional to actual reuse and complexity.
- Prefer readable control flow and explicit domain naming over clever one-liners.

---

## 18. Dependencies and package changes

Before adding a package:

1. Search the existing repository for an equivalent capability.
2. Confirm the package is maintained, compatible with the pinned framework/runtime and appropriate for the license/security requirements.
3. Read the official package documentation for the installed major version.
4. Explain why native platform/framework features are insufficient.
5. Check bundle/runtime impact, server/client compatibility and transitive dependencies.
6. Add it through the repository's package manager and commit the lockfile.
7. Add tests and update environment/configuration documentation if it introduces secrets or services.

Do not add Redux Toolkit, TanStack Query, React Hook Form, Zod, a queue library, a payment SDK or a storage SDK simply because it appears in a target document. Verify installation and version first. Do not mix package managers or regenerate lockfiles without an explicit migration plan.

---

## 19. Git branches, commits and pull requests

Follow the team's agreed branch flow. Do not guess the base branch or force-push shared work.

### 19.1 Branches

- Create a focused branch from the explicitly agreed base.
- Use a descriptive name such as feature/property-unit-creation, fix/payment-webhook-replay or docs/update-architecture.
- Keep one coherent capability or correction per branch.
- Do not mix generated lockfile churn, formatting of unrelated files and business feature changes.
- Do not merge to the protected/default branch without the required review and checks.

### 19.2 Commits

Use short, imperative messages with a clear scope. Conventional Commit prefixes may be used if the repository adopts them consistently, for example:

- feat: add property creation use case
- fix: prevent duplicate payment allocation
- docs: clarify maintenance lifecycle
- test: cover organization scope denial
- refactor: isolate listing publication policy
- chore: update verified tooling configuration

A commit message must describe what changed, not claim tests or deployment that did not happen.

### 19.3 Pull request requirements

Every PR must include:

- User/operational outcome and scope.
- Related issue and PRD/business-rule traceability.
- Affected modules and files.
- API/DTO/permission changes.
- Schema/migration/backfill/lock impact.
- Security, privacy and tenant-isolation review.
- Payment/idempotency/ledger effects where relevant.
- Audit/outbox/job/notification effects where relevant.
- Tests and exact commands/results.
- Screenshots or recordings for meaningful UI changes.
- Deployment, configuration and rollback/forward-fix notes.
- Known limitations and unresolved decisions.

Do not mark a PR ready while the implementation is knowingly inconsistent with the source-of-truth documents.

---

## 20. Code review checklist

Reviewers must consider all applicable items:

### Correctness and maintainability
- Does the change solve the stated user outcome?
- Are domain terms, module ownership and state transitions correct?
- Is the smallest coherent implementation used?
- Are edge cases and invalid states handled?
- Are types and runtime schemas consistent?

### Security and access
- Is actor/security context server-derived?
- Are organization, property, tenant and applicant scopes enforced?
- Can IDs be swapped to read or mutate another user's resource?
- Are sensitive reads/actions audited?
- Are public DTOs and logs free of private fields/secrets?

### Data and financial integrity
- Are relationships protected by database constraints?
- Are transaction boundaries and lock order explicit?
- Are retries/idempotency and concurrency safe?
- Are financial values decimal-safe and currency explicit?
- Are historical records corrected through reversals/adjustments rather than deletion?

### Reliability and operations
- Are external side effects outside open DB transactions?
- Are outbox, retry, dead-letter and reconciliation behaviors defined?
- Are failure/unknown states visible and recoverable?
- Are logs, metrics, alerts and runbooks updated?

### Quality
- Are tests meaningful at the owning layer?
- Does lint/typecheck/build pass?
- Are accessibility and responsive states covered?
- Are docs/ADR/roadmap and environment requirements updated?

A reviewer should request changes when a critical security, tenant-isolation, data-integrity or payment invariant is unproven.

---

## 21. AI coding-agent operating contract

AI agents contributing to Nestora must follow the same standards as human engineers and must not treat a prompt as authority to bypass repository safeguards.

### 21.1 Before coding

- Read this file and every relevant source-of-truth document.
- Inspect the actual repository and current branch state.
- Confirm installed packages and versions.
- Summarize the smallest implementation plan and files likely to change for substantial work.
- Identify blockers and policy decisions; do not invent answers.
- Preserve existing user code and uncommitted changes.

### 21.2 While coding

- Implement one vertical slice at a time.
- Follow module ownership and import boundaries.
- Validate untrusted input at runtime.
- Derive actor and organization context on the server.
- Add database constraints and migration tests for persistent invariants.
- Add positive, negative, concurrency and recovery tests.
- Keep secrets out of source, output, logs and generated artifacts.
- Do not create placeholder code that reports success without performing the operation.
- Do not claim that mocks represent real provider integration.
- Update the docs that own changed behavior.

### 21.3 After coding

- Run the relevant formatting, lint, typecheck, unit/integration/E2E tests and production build that are actually configured.
- Inspect the final diff for unrelated or generated churn.
- Report commands run and outcomes accurately.
- List tests not run and why.
- Identify migration and deployment instructions.
- Link commits/PRs only when they actually exist.
- Do not claim implementation, verification or deployment without evidence.

### 21.4 Prohibited agent behavior

- Do not fabricate repository files, package versions, environment variables, route paths, permission keys or command output.
- Do not infer implementation from documentation.
- Do not bypass authorization to make a test pass.
- Do not weaken TypeScript, lint, tests or database constraints merely to silence failures without a reviewed reason.
- Do not store secrets in code or examples that resemble real credentials.
- Do not invent legal, payment, tax or privacy policy.
- Do not delete user data, rewrite applied migrations or force-update shared branches without explicit authorization.
- Do not mark a milestone complete because a PR was opened or a build passed.

---

## 22. Definition of done

A change is complete only when all applicable requirements below are satisfied:

- [ ] User-visible or operational acceptance criteria are met.
- [ ] Source-of-truth documents and traceability are updated.
- [ ] Types and runtime validation agree at trust boundaries.
- [ ] Server-side authentication, authorization and resource scope are enforced.
- [ ] Database relationships, constraints and migration are reviewed.
- [ ] Transactions, idempotency and concurrency behavior are correct.
- [ ] Audit, outbox, worker and external side effects are handled where required.
- [ ] Loading, empty, success, error, conflict and unknown UI states are handled.
- [ ] Unit, integration, contract, security and E2E tests are added as applicable.
- [ ] Accessibility and responsive behavior are reviewed for UI changes.
- [ ] Logs/metrics/traces redact secrets and unnecessary personal data.
- [ ] Deployment/configuration and recovery/runbook changes are documented.
- [ ] Lint, typecheck, relevant tests and production build pass.
- [ ] Final diff is focused and reviewed.
- [ ] Known limitations and unrun checks are disclosed.

Production readiness additionally requires the environment, security, performance, payment, backup/restore, monitoring and incident-response gates in PRODUCTION-READINESS-CHECKLIST.md.

---

## 23. Related standards

- TYPESCRIPT-HANDBOOK.md — language, React typing, runtime validation and Redux Toolkit typing.
- ARCHITECTURE.md — overall system context, topology and dependency direction.
- BACKEND-ARCHITECTURE.md — backend layers, module ownership and use-case patterns.
- FRONTEND-ARCHITECTURE.md — Server/Client boundaries, routes, accessibility and UI architecture.
- FOLDER-STRUCTURE.md — current versus target repository organization.
- API-CONTRACTS.md and API-ROUTES.md — transport contracts, status codes, DTOs and permission mapping.
- BUSINESS-RULES.md and STATE-MACHINES.md — domain invariants and legal transitions.
- DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md and DATABASE-MIGRATIONS.md — persistence and migration rules.
- AUTHENTICATION.md, AUTHORIZATION.md, ROLE-PERMISSIONS-MATRIX.md and ADMIN-GOVERNANCE.md — identity and access controls.
- FINANCIAL-DOMAIN.md, PAYMENT-FLOWS.md, PAYMENT-INTEGRATION.md and PAYMENT-RESILIENCE-AND-RECOVERY.md — money and provider correctness.
- BACKGROUND-JOBS.md, WEBHOOKS-AND-IDEMPOTENCY.md, FILE-STORAGE.md and NOTIFICATIONS.md — asynchronous and external integrations.
- SECURITY.md, DATA-LIFECYCLE.md and AUDIT-LOGGING.md — security, privacy and evidence.
- TESTING.md, OBSERVABILITY.md, MONITORING-AND-ALERTING.md, DEPLOYMENT.md and INCIDENT-RUNBOOKS.md — quality and operations.
- IMPLEMENTATION-ROADMAP.md and PRODUCTION-READINESS-CHECKLIST.md — sequencing and release evidence.

---

## 24. Maintenance and change control

This document should change when the accepted architecture or engineering workflow changes. Update it together with the relevant ADR, domain specification, CI rule or test when the change affects implementation behavior.

Do not weaken a standard because current code has not yet reached it. Record staged migration steps, owners and acceptance evidence in IMPLEMENTATION-ROADMAP.md. Do not describe future standards as already enforced by tooling until repository configuration and CI demonstrate enforcement.
