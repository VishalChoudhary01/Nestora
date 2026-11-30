# Nestora — Architecture Decision Record (ADR)

**Document status:** Accepted architecture baseline  
**Decision date:** 2026-11-29  
**Scope:** Product architecture, application stack, identity, tenancy, marketplace, financial domain, and operations  
**Supersedes:** Earlier high-level architecture notes in this repository

This document is the decision source of truth. Each ADR records the context, decision, alternatives considered, consequences, and implementation guardrails. A later change must add a new ADR or explicitly supersede an existing one; do not silently rewrite a decision after implementation has started.

## Decision summary

| Area | Approved decision |
|---|---|
| Product | India-first rental property management SaaS with integrated rental marketplace |
| Web | Next.js App Router |
| Language | TypeScript with strict compiler checks |
| UI styling | Tailwind CSS v4 |
| Backend | Modular monolith |
| API | Versioned Route Handlers at `/api/v1` |
| Database | PostgreSQL |
| ORM/migrations | Prisma plus reviewed custom SQL where required |
| Authentication | Custom server-managed sessions |
| Registration identity | Email and required mobile number; mobile number verified by OTP |
| Password hashing | Argon2id |
| Runtime validation | Zod |
| Forms | React Hook Form + Zod |
| Server state | TanStack Query where client-side fetching/caching is useful |
| Shared client state | Local React state first; Redux Toolkit only for justified cross-feature state |
| Jobs | Redis-backed durable queue + separately deployed TypeScript worker |
| Payments | Online and offline; Razorpay initially behind a provider adapter |
| Offline persistence | Separate `offline_payment_submissions`; create confirmed `payments` only after authorized confirmation (ADR-020) |
| File storage | Private S3-compatible object storage |
| Initial platform | Responsive web / PWA |
| Future platform | Expo / React Native using the same API |
| Deployment | Vercel web, managed PostgreSQL/Redis, separate worker host |
| Market defaults | INR and Asia/Kolkata; international phone format supported |

---

## ADR-001 — Use a modular monolith

**Status:** Accepted

### Context
The product contains connected workflows across inventory, marketplace, tenancy, rent, invoices, payments, deposits, accounting, and operations. Many workflows require atomic database transactions. A microservice architecture would introduce distributed transactions, service discovery, deployment overhead, and operational complexity before there is a proven need.

### Decision
Build one modular backend application with clear domain boundaries. The initial web application uses Next.js Route Handlers as transport adapters. A separately deployed worker handles durable asynchronous work. The application and worker use shared domain/application packages and PostgreSQL.

### Alternatives considered
- Microservices from day one: rejected due to operational and consistency cost.
- A single unstructured codebase: rejected because ownership of business rules and data access would become unclear.
- Next.js route handlers containing all business logic: rejected because workflows would be difficult to test and reuse.

### Consequences and guardrails
- Route handlers stay thin.
- Domain and application modules must not depend on React or Next.js request objects.
- Prisma access stays behind repository/data-access modules.
- Cross-domain workflows use explicit application services and transaction boundaries.
- Extract marketplace search, notifications, payments, or analytics only when operational measurements justify it.

## ADR-002 — Use Next.js App Router for the initial web application

**Status:** Accepted

### Context
The product needs public marketplace routes, authenticated role-based workspaces, server-rendered public content, and API endpoints. The repository already contains a Next.js App Router TypeScript starter.

### Decision
Use Next.js App Router for the responsive web product and initial versioned API. Keep server-only modules isolated from client bundles. Use Route Handlers for HTTP APIs and application use cases for business workflows.

### Consequences
- Public listing pages can use server rendering and appropriate caching.
- Protected routes still require server-side authorization; middleware/layout guards are not the security boundary.
- The API remains independently consumable by a future mobile client.
- Follow the Next.js version and conventions pinned by the repository; check the locally installed Next.js documentation before relying on version-sensitive APIs.

## ADR-003 — TypeScript is the only application language

**Status:** Accepted

### Context
The earlier engineering note contained a JavaScript instruction. The project decision has since been finalized as TypeScript, and the current starter includes TypeScript configuration.

### Decision
Use TypeScript across web, API, workers, shared packages, domain modules, tests, configuration, and scripts. Enable strict type checking. New application source should use `.ts` and `.tsx`; do not introduce JavaScript modules except narrowly justified tooling files where the tool requires them.

### Consequences and guardrails
- Enable `strict`, `noImplicitAny`, and `strictNullChecks`.
- Avoid `any`; use `unknown` at trust boundaries and narrow it.
- Use discriminated unions for stateful workflows.
- Use explicit request/response DTOs.
- TypeScript does not validate runtime input; use Zod at external boundaries.
- Keep domain types independent of generated Prisma model types where practical.

## ADR-004 — PostgreSQL is the source of truth

**Status:** Accepted

### Context
Rental inventory, tenancy, access control, invoices, payments, and accounting are strongly relational and require reliable transactions and constraints.

### Decision
Use PostgreSQL as the primary transactional database.

### Consequences and guardrails
- UUID primary keys.
- `TIMESTAMPTZ` for instants; store UTC instants and apply workspace timezone for calendar/billing rules.
- `NUMERIC` for persisted monetary values.
- Explicit currency on every financial record.
- Composite foreign keys for organization-scoped relationships.
- Custom SQL for exclusion constraints, partial indexes, deferred triggers, or invariants Prisma cannot represent.
- Index actual query patterns and review query plans before premature denormalization.

## ADR-005 — Prisma is the ORM and migration tool

**Status:** Accepted

### Decision
Use Prisma Client behind repository/data-access modules. Prisma schema and migrations are committed with the code that depends on them.

### Guardrails
- Review generated SQL before merging.
- Test migrations on a clean database and an upgrade path.
- Use `prisma migrate deploy` in production.
- Never use `prisma db push` in production.
- Never edit an already-applied migration; create a corrective migration.
- Run production migrations once in a dedicated deployment job, not from every web/worker instance.
- Use custom SQL migrations for PostgreSQL constraints that Prisma schema cannot express.
- Ensure raw SQL writes maintain audit fields such as `updated_at`.

## ADR-006 — Build custom server-managed authentication

**Status:** Accepted

### Context
The product needs owner, staff, applicant, and tenant account flows, phone verification, account invitations, and server-controlled session revocation.

### Decision
Implement application-owned authentication with secure, opaque, server-managed sessions. Do not implement cryptographic algorithms manually.

### Security requirements
- Argon2id for password hashing.
- Cryptographically random opaque session tokens; store only token hashes.
- HttpOnly cookies; Secure in production; appropriate SameSite and Path attributes.
- Server-side expiry, rotation, and revocation.
- CSRF protection for cookie-authenticated state-changing requests.
- Single-use, expiring, hashed password-reset and verification challenges.
- Rate limits and abuse monitoring for login, registration, OTP, and recovery.
- Generic public responses where needed to reduce account enumeration.

## ADR-007 — Mobile number is mandatory at registration

**Status:** Accepted

### Context
A verified phone number is a core contact and identity channel for India-first rental workflows, notifications, tenant coordination, and account recovery.

### Decision
Registration requires a mobile number in addition to the required account fields. Normalize it to E.164 using a maintained phone-number parsing library. Store it as a string, never a numeric type. A number must be OTP-verified before workspace creation and protected product use.

### Rules
- Default the registration UI country to India (+91), but support valid international numbers.
- Enforce uniqueness on the canonical phone identity according to the account policy.
- A pending/unverified challenge cannot confer verified status.
- OTPs are short-lived, single-use, attempt-limited, and resend-rate-limited.
- Store a keyed hash or a trusted provider challenge reference, never plaintext OTP.
- Changing a number requires verification of the new number; retain the old verified value until the new one succeeds.
- Do not merge two accounts solely because a user submitted an unverified matching number.

### Consequences
Registration, verification, login/recovery policy, tenant invitations, and account linking must all account for verified phone identity. SMS delivery is an external dependency and requires retry/status handling without logging codes.

## ADR-008 — Use shared-database organization multi-tenancy

**Status:** Accepted

### Decision
Multiple independent owner workspaces share one PostgreSQL database. Organization-owned records carry `organization_id` directly or reference a parent through an explicitly documented, safe ownership path.

### Guardrails
- Resolve the active organization from the authenticated server-side membership context.
- Never trust a client-supplied organization ID as authorization.
- Require organization scope in repository methods.
- Use composite foreign keys to prevent cross-organization relationships.
- Add PostgreSQL Row-Level Security only as defense in depth after evaluating connection pooling and transaction-local context.
- Test isolation at API, application, and database levels.

## ADR-009 — One primary owner per workspace; role-based staff access

**Status:** Accepted

### Decision
Each organization has exactly one primary owner. Other users are organization members with explicit roles and, where applicable, property assignments. A user may own more than one organization.

### Roles
Platform administrator, primary owner, manager, accountant, operations staff, tenant, and public visitor are separate security principals/capabilities. Tenant is not an organization staff role.

### Guardrails
- Primary owner must be an active owner member of the same organization.
- Owner transfer is a controlled transaction and audit event.
- Managers are restricted to assigned properties.
- Tenant access derives from tenant profile and tenancy relationships, not staff membership.
- Authorization is enforced in application use cases, not only UI routes.

## ADR-010 — Integrate marketplace with inventory and tenancy

**Status:** Accepted

### Decision
The marketplace is a first-class module in the same product and database. A listing advertises an existing rental unit; it is not a separate property, unit, or tenancy.

### Consequences
- Listing lifecycle is separate from unit lifecycle and tenancy lifecycle.
- Unpublishing a listing never deletes inventory or rental history.
- Only eligible units may be published.
- Public API uses an explicit allow-list and must never expose tenant PII, agreements, internal notes, or private documents.
- Applications and viewing requests are not tenancies. A tenancy is created only after owner approval and the required onboarding/agreement steps.

## ADR-011 — Web/PWA first; native mobile later

**Status:** Accepted

### Decision
Deliver a responsive web application and PWA first. Native mobile is a later phase using Expo / React Native and the same versioned API.

### Consequences
- Keep APIs client-agnostic.
- Do not put business rules only in browser components.
- Reuse API contracts and domain/application behavior.
- Do not introduce mobile-specific infrastructure before the mobile milestone.

## ADR-012 — Keep API contracts versioned and explicit

**Status:** Accepted

### Decision
Expose APIs under `/api/v1`. Validate inputs with Zod and serialize explicit DTOs rather than returning Prisma records.

### Guardrails
- Consistent success/error envelope and request IDs.
- Cursor pagination for large or frequently changing lists.
- Rate limiting on authentication, OTP, applications, search, and payments.
- Idempotency keys for financial mutations.
- No stack traces or internal database errors in production responses.
- Future mobile clients consume the same contracts.

## ADR-013 — Use durable background jobs and an outbox

**Status:** Accepted

### Decision
Use a Redis-backed durable queue and a separate TypeScript worker for recurring invoice generation, reminders, notifications, document processing, and reconciliation. Where a DB transaction must reliably trigger a job, persist an outbox event in that transaction and publish it asynchronously.

### Guardrails
Jobs must be idempotent, retryable with bounded backoff, observable, and recoverable after worker restart. Failed jobs need explicit handling/replay. Do not use in-process timers in serverless request handlers.

## ADR-014 — Support online and offline payments through adapters

**Status:** Accepted

### Decision
Support online gateway payments and owner-entered offline collections. Start with Razorpay behind an internal payment-provider interface.

### Guardrails
- Browser redirects do not prove payment success.
- Verify provider webhook signatures against the raw request body.
- Deduplicate provider events.
- Validate amount, currency, order reference, and payment reference server-side.
- Manual payments record entering actor, confirmer where required, method, date, and audit event.
- Keep gateway API calls outside open database transactions.
- Reconcile provider state and bank settlement.

## ADR-015 — Separate financial records and use double-entry accounting

**Status:** Accepted

### Decision
Invoices, invoice items, payments, payment allocations, refunds, security deposits, expenses, and ledger journals are separate records.

### Guardrails
- One payment can allocate to multiple invoices; one invoice can receive partial/multiple payments.
- Posted invoice and ledger history is immutable; use credit notes, reversals, and adjustments.
- Security deposits are not rental income.
- Every posted journal balances debits and credits per currency.
- Allocation and refund totals cannot exceed valid amounts.
- Financial writes use transactions, idempotency, and auditable actors.
- Rental billing is distinct from Nestora SaaS subscription billing.

## ADR-016 — Use private object storage for documents and media

**Status:** Accepted

### Decision
Use private S3-compatible storage. Persist object keys and metadata, not permanent public URLs. Deliver private documents through short-lived signed URLs after authorization.

### Consequences
Identity documents and agreements require strict access checks, audit events, retention policy, content/type validation, and safe upload limits.

## ADR-017 — Use explicit frontend state and form tools

**Status:** Accepted

### Decision
Use React Hook Form + Zod for forms and TanStack Query where client-side server-state fetching/caching is useful. Prefer local React state for local UI behavior. Add Redux Toolkit only when a concrete cross-feature client-state requirement justifies it.

### Consequences
- Do not duplicate server records in a global store without a clear need.
- Server remains source of truth for authorization, tenancy, billing, and payment state.
- Loading, empty, validation, and error states are part of feature acceptance.

## ADR-018 — Deploy web, database, queue, and worker separately

**Status:** Accepted

### Decision
Use Vercel for web, managed PostgreSQL, managed Redis, a separately hosted worker, private object storage, GitHub Actions, and Sentry/structured logging.

### Guardrails
Separate local, staging, and production infrastructure and secrets. Run migrations in a dedicated step. Verify backup restoration, queue retry, webhook reconciliation, and incident procedures before production launch.

## ADR-019 — Use explicit currency and timezone semantics

**Status:** Accepted

### Decision
Default new Indian workspaces to INR and Asia/Kolkata. Persist timestamps as UTC instants. Evaluate rent billing periods, due dates, and reminders using the workspace's configured timezone. Store money as PostgreSQL NUMERIC / Prisma Decimal or integer minor units; never use JavaScript floating-point arithmetic for monetary calculations.

### Consequences
Currency conversion is not implicit. Any future multi-currency feature must define exchange-rate source, date, precision, and accounting treatment in a new ADR.

## ADR-020 — Use a separate submission aggregate for offline collections

**Status:** Accepted technical persistence baseline; Product/Finance launch-policy ratification required  
**Decision date:** 2026-11-30

### Context

A pending owner-entered cash, bank or UPI assertion is not yet a confirmed payment. The earlier schema offered two alternatives: a pending row in `payments` plus an optional confirmation row (Option A), or a separate pending intent that creates the canonical payment only after approval (Option B). The domain vocabulary defines `payments` as confirmed receipts, so Option A would put an unverified claim into the confirmed-collection aggregate and create two mutable status sources.

### Decision

Select **Option B**. Persist unverified offline collection claims in `offline_payment_submissions` with `offline_submission_status`. Create a canonical `payments` row only after an authorized confirmation command succeeds. Link it using unique `payments.offline_payment_submission_id`. Remove `payment_status.pending_confirmation`, `offline_payment_confirmations` and `offline_confirmation_status` from the target schema.

### Alternatives considered

- **Option A — pending payment plus confirmation table:** rejected because the payment aggregate would contain a non-payment claim and the two status representations could disagree.
- **Option B — separate submission then confirmed payment:** accepted because it preserves domain vocabulary and makes it structurally impossible for a pending submission to allocate, settle an invoice, post a collection journal or generate a payment receipt.

### Guardrails and consequences

- Submission, confirmation, rejection and confirmed-payment reversal are separate commands/states.
- Confirmation creates one payment and approved downstream financial facts transactionally and idempotently.
- Rejection preserves the submission and creates no confirmed financial effect.
- Default maker-checker denies submitter self-confirmation. Primary Owner exception, role grants, thresholds, evidence rules, cash custody and unapplied-funds treatment require Product/Finance/Security approval; no numeric thresholds are invented.
- Actual bank/UPI receiving-account evidence is required under the approved method policy; screenshots/typed references alone are not independent proof.
- This is a technical persistence decision, not authorization for a regulated funds flow or a claim that the feature is implemented.
- See `OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md` for the complete operating and implementation contract.

