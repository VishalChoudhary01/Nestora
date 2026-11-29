# Engineering Standards — Nestora Rental SaaS

**Status:** Active engineering standard  
**Language:** TypeScript (strict mode)  
**Architecture:** Modular monolith  
**Database:** PostgreSQL + Prisma

This document supplements the formal architecture and product specifications. If an implementation detail conflicts with an accepted ADR, the ADR takes precedence until formally amended.

## Architecture and boundaries
- Follow the modular monolith; do not introduce microservices without an approved ADR.
- Keep Next.js Route Handlers thin and transport-focused.
- Put workflows in application use cases and invariants/state transitions in domain modules.
- Keep Prisma access inside repositories or dedicated data-access modules.
- Domain/application logic must not depend on React or Next.js request/response objects.
- Do not return raw Prisma records from API endpoints.
- External services (payments, SMS, email, storage, queues) are accessed through adapters.

## TypeScript
- Use TypeScript for all application, worker, domain, shared, test, and script code.
- Enable strict mode, noImplicitAny, and strictNullChecks.
- Prefer unknown over any at untrusted boundaries; validate and narrow values.
- Use explicit DTOs, discriminated unions, and typed domain errors.
- Use Zod for runtime validation. TypeScript types alone do not validate HTTP, webhook, environment, or queue input.
- Keep generated Prisma types at the infrastructure boundary where practical.
- New UI files use .tsx; non-UI modules use .ts.

## Database and data integrity
- PostgreSQL is the source of truth; Prisma manages schema and migrations.
- Every organization-owned record must be organization-scoped directly or through a documented safe parent relationship.
- Use composite foreign keys for organization-scoped relationships where appropriate.
- Use reviewed custom SQL for exclusion constraints, partial indexes, and deferred invariants Prisma cannot model.
- Use decimal-safe monetary calculations; never JavaScript floating-point for money.
- Use UTC timestamps and workspace timezone for billing calendar rules.
- Never destructively edit issued invoices, posted payments, ledger entries, executed agreements, or audit history.
- Every schema change must include a committed migration and migration tests.
- Never use db push in production or edit an already-applied migration.

## Identity and security
- Mobile number is mandatory at registration, normalized to E.164, and verified by OTP.
- Passwords use Argon2id; opaque session tokens are stored only as hashes.
- Sessions must support expiry, rotation, revocation, and secure HttpOnly cookies.
- Every protected API performs server-side authentication and authorization.
- Every workspace resource checks organization membership and permission; staff property assignments are enforced.
- Tenant access derives from the tenant profile/tenancy relationship, not staff role.
- Never trust client-supplied organization IDs.
- Do not expose secrets, OTPs, session tokens, private documents, or sensitive tenant data to clients/logs.
- Verify payment webhooks against raw request bodies and deduplicate provider events.
- Record sensitive owner, membership, payment, refund, and moderation actions in audit history.

## Frontend and state management
- Use Next.js App Router with TypeScript and Tailwind CSS v4.
- Build accessible, reusable components and feature-owned UI modules.
- Use React Hook Form + Zod for complex forms and consistent validation.
- Use TanStack Query for client-side server-state fetching/caching where needed; prefer Server Components for suitable initial server data.
- Prefer local React state for local UI interactions.
- Use Redux Toolkit only for a justified shared client-state requirement; do not duplicate server state unnecessarily.
- Frontend state is never the source of truth for permissions, tenancy, invoices, or payments.
- Every feature includes loading, empty, error, validation, success, and permission-denied states as appropriate.

## Financial domain
- Use database transactions for payment allocation, refund, ledger posting, and invoice issuance workflows.
- Use idempotency for retryable financial operations and provider webhook events.
- Support partial payments and multi-invoice allocation.
- Preserve issued invoice snapshots and posted financial history.
- Keep security deposits separate from rental income.
- Use balanced double-entry ledger entries per currency.
- Use reversals, credit notes, and adjustments instead of deleting posted transactions.
- Reconcile gateway captures, fees, refunds, and settlement to bank records.

## Background processing
- Use a durable Redis-backed queue and a separately deployed TypeScript worker for recurring or retryable tasks.
- Use an outbox for reliable publication of jobs/events caused by database transactions.
- Workers must be idempotent, retryable, observable, and safe under duplicate delivery.
- Do not use in-process timers for scheduled billing in serverless functions.

## Testing and quality gates
- Unit-test domain rules and state transitions.
- Integration-test PostgreSQL constraints, transactions, and migrations.
- E2E-test registration, authorization, marketplace, tenancy, billing, payments, and maintenance.
- Test cross-organization and cross-tenant access independently of frontend behavior.
- Test duplicate/out-of-order payment events, invoice generation retries, and worker restarts.
- CI must run formatting, ESLint, TypeScript checks, tests, Prisma validation, and production build.

## Git and delivery
- Branch from the agreed base and use focused feature/documentation branches.
- Keep commits descriptive and reviewable.
- Require tests and migration review before merge.
- Never commit secrets or production data.
- Do not merge unreviewed financial or authorization schema changes.

## Documentation and definition of done
- Update PRD, architecture, ERD/schema, migration plan, API contracts, and ADRs when affected.
- Record significant technical decisions in ADRs.
- Maintain milestone acceptance criteria and implementation checklist.
- A change is done only when code, runtime validation, authorization, isolation, tests, migration, observability, and documentation are complete.
