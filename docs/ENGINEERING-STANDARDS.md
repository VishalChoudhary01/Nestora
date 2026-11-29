# Engineering Standards

## TypeScript
Use TypeScript in all application, worker, domain, shared, test, and script code. Keep strict mode enabled, add the reviewed strictness options from the [TypeScript Handbook](TYPESCRIPT-HANDBOOK.md), and require a CI typecheck. Avoid any; use unknown at untrusted boundaries. Prefer discriminated unions and explicit DTOs. Zod validates runtime input; compile-time types alone are not validation. Follow the handbook for React component props/state, API guard typing and Redux Toolkit conventions.

## Boundaries
Route handlers are thin transport adapters. Application use cases orchestrate workflows. Domain modules own invariants and state transitions. Infrastructure adapters own Prisma, queue, payment, SMS, email, and storage integrations. UI features never import Prisma. Do not return Prisma records directly from APIs.

## Data and money
Every organization-owned query is scoped by server-resolved organization. Use explicit currency and decimal-safe arithmetic. Do not use JS floating-point for money. Do not destructively edit posted financial history. Use transactions and idempotency for financial writes.

## Migrations
Commit reviewed Prisma migrations. Add custom SQL for critical PostgreSQL constraints. Never edit applied migrations or use db push in production. Test clean database creation and upgrade paths.

## Reliability and security
Validate with Zod; authorize in application layer; rate-limit public/auth/payment endpoints; use request IDs; audit sensitive operations; enqueue durable jobs through outbox where required. No secrets in source control or logs.

## Definition of done
Requirements and docs updated; UI/API implemented; validation/authz/isolation tested; migration committed/reviewed; loading/empty/error states handled; unit/integration/E2E tests added for critical flows; logs/audit added; lint, typecheck, tests, and production build pass.
