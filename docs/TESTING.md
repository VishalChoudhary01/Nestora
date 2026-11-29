# Testing Strategy

## Tooling
Vitest for unit/integration; real PostgreSQL test DB; React Testing Library; Playwright E2E; k6 load tests; TypeScript compiler and ESLint.

## Layers
1. Domain unit tests: tenancy state, overlap, billing, permissions, money.
2. Application tests: use cases with controlled repositories/adapters.
3. Integration: PostgreSQL constraints, Prisma transactions, migrations, indexes, outbox.
4. Contract: Zod schemas and payment/SMS/email adapters.
5. E2E: registration, owner, manager, tenant, marketplace, invoice, payment.
6. Load: listing search, dashboards, invoice jobs, webhook bursts, worker concurrency.

## Mandatory scenarios
- Registration requires mobile; normalize to E.164; reject duplicate canonical number.
- Invalid, expired, reused OTP rejected; resend/attempt rate limits.
- Two independent owners; exactly one active primary owner per workspace.
- Cross-organization access denied.
- Manager limited to assigned properties; revocation effective.
- Tenant A cannot read Tenant B records/documents.
- Application approval precedes tenancy activation.
- Exclusive tenancy overlap rejected; adjacent date semantics tested.
- Unpublishing listing preserves inventory.
- Invoice generation idempotent across retries/parallel workers.
- Rent increase does not mutate issued invoices.
- Partial/multiple payments and split allocations settle accurately.
- Duplicate/out-of-order webhook does not double-post.
- Refund bounded; deposit not rent revenue; ledger balances.
- Worker restart/retry does not lose or duplicate effects.
- Migrations work from empty and representative existing DB.

## CI gates
Formatting, ESLint, tsc --noEmit, Prisma schema validation, unit/integration tests, and production build on every PR. Critical flows require E2E/staging validation.
