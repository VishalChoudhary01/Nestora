# Engineering Standards — Rental SaaS

## Architecture
- Follow modular monolith architecture.
- Keep route handlers thin.
- Keep business logic inside domain/application services.
- Keep Prisma access inside repositories or dedicated data-access modules.
- Do not introduce microservices without an approved ADR.

## Database
- PostgreSQL is the source of truth.
- Prisma manages schema and migrations.
- All organization-owned data must be tenant-scoped.
- Use composite foreign keys for organization-scoped relationships where appropriate.
- Use decimal-safe monetary calculations.
- Never destructively edit issued financial records.
- Every schema change must include a migration.

## Security
- All protected APIs require server-side authentication.
- All workspace resources require authorization.
- Property assignments must be checked for staff.
- Tenant data must be restricted to the authenticated tenant.
- Do not expose secrets or sensitive documents to the client.
- Verify all payment webhooks.
- Record sensitive administrative actions.

## Frontend
- Use JavaScript.
- Use Tailwind CSS v4.
- Use reusable components.
- Use React Hook Form and Zod.
- Use TanStack Query for server state.
- Use Redux Toolkit only for appropriate shared client state.
- Never treat frontend state as the source of truth for permissions or finances.

## Financial domain
- Use transactions for payment processing and invoice settlement.
- Use idempotency for retryable financial operations.
- Support partial payments.
- Preserve historical invoice amounts.
- Keep deposits separate from rental income.
- Use balanced ledger entries.
- Use reversals and adjustments instead of deleting financial transactions.

## Testing
- Unit-test domain rules.
- Integration-test database operations.
- E2E-test critical workflows.
- Test cross-organization access.
- Test duplicate payment events.
- Test authorization independently of frontend behavior.

## Git
- Branch from the agreed development base.
- Use focused feature branches.
- Keep commits small and descriptive.
- Require tests before merging.
- Review migrations before deployment.
- Never push secrets.
- Never deploy unreviewed financial schema changes.

## Documentation
- Update relevant architecture documents.
- Update database documentation with schema changes.
- Record significant technical decisions in ADRs.
- Maintain an implementation checklist.
- Keep documentation consistent with the actual implementation.