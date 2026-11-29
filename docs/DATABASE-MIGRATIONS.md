# Database Migration Plan

Migrations are incremental, reviewed, committed, and tested against PostgreSQL. Prisma schema is not a substitute for SQL review.

## Ordered migration sequence
1. Identity: users, credentials, sessions, verification challenges, reset tokens, login attempts.
2. Workspace: organizations, organization_members, invitations.
3. Access control: roles, permissions, role_permissions, member_roles, property_assignments.
4. Inventory: properties, buildings, floors, rental_units, amenities, media.
5. Marketplace: listings, listing_media, saved_listings, applications, viewings, reports.
6. Tenant/tenancy: tenant_profiles, documents, tenancies, occupants, agreements, tenant invitations.
7. Billing: rent_schedules, schedule_versions, invoices, invoice_items, invoice number sequences.
8. Payments: payments, allocations, refunds, webhook events, idempotency records.
9. Deposits/accounting: security_deposits, deposit_transactions, accounts, ledger_transactions, ledger_entries, adjustments.
10. Operations: expenses, maintenance, notifications, audit logs.
11. SaaS: plans, subscriptions, subscription invoices/payments, support and moderation.
12. Integrity/hardening: composite FKs, owner enforcement, tenancy exclusion constraints, check/unique constraints, performance indexes, optional RLS.

## Critical SQL constraints
- Composite organization-scoped foreign keys.
- Primary owner must be active owner member (transaction-safe trigger or equivalent).
- Exclusion constraint prevents overlapping exclusive tenancy date ranges per unit.
- Non-overlapping effective rent schedule versions.
- Unique billing-period identity to prevent duplicate invoices.
- Unique provider + provider_event_id.
- Allocation/refund limits and balanced ledger rules.
- Partial unique index where only one active listing per unit is allowed.

## Workflow
Development: `npx prisma migrate dev --name descriptive_name`, `npx prisma generate`, test migration against clean and representative DBs. Production: `npx prisma migrate deploy` in a dedicated CI job. Never run migrations independently from every app instance. Never use `db push` in production or edit an applied migration.

Use custom SQL migrations for exclusion constraints, deferred triggers, and unsupported features. For large tables use expand-and-contract. Concurrent index creation may require migration steps outside a transaction. Document recovery/rollback; prefer forward corrective migrations.
