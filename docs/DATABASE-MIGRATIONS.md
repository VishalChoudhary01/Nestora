
# Nestora — PostgreSQL and Prisma Migration Plan

**Status:** Proposed execution plan  
**Database:** PostgreSQL · **ORM:** Prisma  
**Schema source:** DATABASE-SCHEMA.md  
**Integrity source:** DATABASE-CONSTRAINTS.md  
**Business/lifecycle sources:** BUSINESS-RULES.md and STATE-MACHINES.md

> Migrations are versioned code. They must be committed, reviewed, tested against real PostgreSQL, and deployed through a dedicated migration job. This plan is not evidence that migrations already exist or have been applied.

# 1. Migration principles

1. One logical schema change per migration; use descriptive names.
2. Commit Prisma schema and generated SQL migration together.
3. Review generated SQL before merging; Prisma schema is not a substitute for SQL review.
4. Never edit a migration that has been applied to a shared environment.
5. Never use `prisma db push` in staging/production.
6. Production uses `prisma migrate deploy` from one dedicated CI/CD job, not every web or worker instance.
7. Use expand-and-contract for destructive or incompatible changes.
8. Add custom SQL for composite constraints, exclusion constraints, deferred triggers, partial indexes, and other PostgreSQL-specific integrity.
9. Backfill in bounded, restartable batches; do not lock large tables for long-running application-level updates.
10. Test clean install, upgrade from previous release, rollback/recovery, and concurrent behavior.
11. Backups and restore verification precede high-risk production changes.
12. Migration failure must stop deployment; do not start app code that assumes a schema change did not complete.

# 2. Dependency order

Identity → workspace → access control → property inventory → marketplace → tenant/tenancy → rent/invoices → payments/refunds → deposits/accounting → operations → SaaS/platform administration → hardening.

Some infrastructure tables (audit, idempotency, outbox, inbox) should be introduced before the first domain feature that relies on them, not postponed until the final phase.

# 3. Ordered migration phases

## Phase 00 — Database baseline and extensions

Create:
- PostgreSQL baseline and schema ownership/roles.
- UUID and timestamp conventions.
- Required extensions such as btree_gist if exclusion constraints will be used.
- Optional CITEXT only if the email normalization ADR chooses it.
- Migration metadata/permissions and environment connection settings.

Acceptance:
- Clean local PostgreSQL instance can connect.
- CI migration identity has only required privileges.
- Extensions can be provisioned consistently in local, staging, and production.
- Backup/restore process is documented.

## Phase 01 — Shared infrastructure primitives

Create:
- audit_logs
- idempotency_records
- outbox_events
- inbox_events (or durable payment inbox in the relevant phase)
- request/correlation ID conventions
- initial permission catalogue tables if needed by identity/workspace

Acceptance:
- Append-only audit role permissions tested.
- Outbox event can be inserted atomically with a domain write.
- Duplicate idempotency key is rejected or returns the original result through application service.
- Worker can safely retry an event.

## Phase 02 — Identity and authentication

Create:
- users
- credentials
- sessions
- phone_verification_challenges
- email_verification_challenges if email verification is required
- password_reset_tokens
- login_attempts
- optional pending_registrations / phone reservations if pending uniqueness policy needs it

Then add:
- normalized email and unique index
- unique phone identity/reservation strategy
- positive attempt/send count checks
- session token-hash uniqueness and active-session indexes
- expiry/consumption indexes

Acceptance:
- Required phone registration and OTP challenge are supported.
- Concurrent registrations cannot claim the same canonical identity.
- Expired, locked, consumed, or superseded challenges cannot verify.
- Raw OTPs/session tokens are never persisted.
- Session revocation and password reset are tested.

## Phase 03 — Organization/workspace and ownership

Create:
- organizations
- organization_members
- organization_invitations
- ownership_transfers
- dedicated organization primary-owner relation/marker as selected
- organization status history if required

Then add:
- unique organization slug
- unique organization/user membership
- composite unique keys for scoped relations
- transaction-safe primary-owner invariant

Acceptance:
- Workspace and primary owner membership are created atomically.
- Exactly one active primary owner exists.
- Transfer cannot leave zero or two owners, including concurrent requests.
- Closed/suspended organization policies do not delete financial/tenancy records.

## Phase 04 — Authorization and platform security plane

Create:
- permissions
- organization_roles
- organization_role_permissions
- member_roles
- property_assignments
- platform_roles
- platform_role_permissions
- platform_admin_grants
- privileged session/MFA/elevation records if selected
- support_access_grants only after support-access policy approval

Acceptance:
- Platform roles are not assignable through organization membership tables.
- Organization roles are scoped to one workspace.
- Property assignment is organization-safe.
- Revoked/suspended memberships cannot be used for protected operations.
- Privileged grants have actor, reason, approval, expiry, and audit.

## Phase 05 — Property inventory

Create:
- properties
- buildings
- floors
- rental_units
- amenities
- property_amenities
- unit_amenities
- property_media
- unit_media

Then add:
- organization-scoped composite FKs
- unique unit number within property
- hierarchy consistency constraints
- nonnegative bedroom/area/rent checks
- explicit archive behavior

Acceptance:
- Units cannot reference another organization's property/building/floor.
- Floor/building must belong to the same property.
- Occupancy is not editable as the authoritative source of truth.
- Referenced inventory cannot be cascade-deleted.

## Phase 06 — Marketplace

Create:
- listings
- listing_media
- saved_listings
- rental_applications
- application_status_history
- application_internal_notes
- property_viewings
- listing_reports
- moderation_actions

Then add:
- saved listing unique user/listing
- provider/search indexes
- optional partial unique published listing per unit only after decision
- public/private media constraints and access policies

Acceptance:
- Listing is separate from unit and tenancy.
- Public listing cannot leak private tenant/owner data.
- Duplicate save/application behavior is deterministic.
- Application approval does not activate tenancy.

## Phase 07 — Tenant and tenancy

Create:
- tenant_profiles
- tenant_documents
- tenant_invitations
- tenancies
- tenancy_occupants
- rental_agreements
- agreement_versions
- agreement_signatures if needed
- tenancy_status_history

Then add:
- composite FKs for unit, tenant, occupant, agreement and organization scope
- valid date-range check
- tenant-profile linking uniqueness if approved
- tenancy overlap exclusion constraint only after date and occupancy semantics are approved

Acceptance:
- Two overlapping exclusive tenancies cannot both activate.
- Concurrent activation race is tested with separate PostgreSQL connections.
- Tenant profiles can exist without login accounts.
- Executed agreement versions and tenancy history are immutable.
- Move-out does not delete financial or agreement history.

## Phase 08 — Rent schedules and invoices

Create:
- rent_schedules
- rent_schedule_versions
- optional rent_schedule_items
- invoice_number_sequences
- invoices
- invoice_items
- credit_notes
- credit_note_items

Then add:
- non-overlapping schedule version exclusion constraint
- invoice period/billing-key uniqueness
- invoice numbering sequence locking
- exact money checks and immutable issued invoice enforcement

Acceptance:
- Concurrent invoice-generation jobs create one invoice per billing key.
- Rent changes affect future invoices only.
- Issued invoice lines/totals cannot be edited.
- Invoice number allocation is race-safe.
- Due/overdue balance semantics match the state machine.

## Phase 09 — Payment collection and provider inbox

Create:
- payment_attempts
- payments
- payment_allocations
- payment_webhook_events
- offline_payment_confirmations if manual pending confirmation is selected
- gateway_settlements
- gateway_settlement_items
- provider reconciliation tables

Then add:
- provider account + event unique identity
- provider order/payment/refund unique identities
- positive amount checks
- allocation/refund transactional aggregate enforcement
- payment attempt idempotency
- currency consistency constraints

Acceptance:
- Provider timeout is represented as unknown, not failed.
- Verified webhook and trusted provider lookup are the only online confirmation paths.
- Duplicate/out-of-order webhook does not duplicate/downgrade a capture.
- Payment allocation cannot exceed payment or invoice outstanding.
- Offline payment cannot be allocated before confirmation.
- Capture and gateway settlement remain distinct.

## Phase 10 — Refunds, deposits, and accounting

Create/complete:
- refunds
- security_deposits
- deposit_transactions
- financial_adjustments
- accounts
- ledger_transactions
- ledger_entries
- reconciliation_batches
- reconciliation_items
- optional financial_periods

Then add:
- deposit balance transactional checks
- balanced ledger posting trigger/procedure
- posted journal immutability
- reversal references and idempotency
- reconciliation exception indexes

Acceptance:
- Concurrent refunds cannot exceed refundable capture.
- Deposit deductions/refunds cannot exceed received held value.
- Every posted journal balances per currency.
- Posted journal correction is a new reversal/adjustment.
- Gateway fee and net settlement are separately accounted.

## Phase 11 — Expenses, maintenance, notifications

Create:
- expense_categories
- expenses
- expense_attachments
- maintenance_requests
- maintenance_comments
- maintenance_attachments
- maintenance_status_history
- notifications
- notification_deliveries
- notification_preferences
- notification_templates if managed templates are approved

Then add:
- organization/property/unit/member composite FKs
- maintenance scope constraints
- delivery deduplication key
- worker retry indexes
- private attachment metadata and access boundaries

Acceptance:
- Manager assignment is property-scoped.
- Tenant can access only requests related to authorized tenancy/profile.
- Internal maintenance notes are not tenant-visible.
- Delivery retry cannot duplicate the business event or notification.
- Provider acceptance is not reported as confirmed handset delivery.

## Phase 12 — SaaS billing and platform administration

Create:
- subscription_plans
- plan_entitlements
- subscriptions
- subscription_invoices
- subscription_payments
- support_tickets
- support_access_grants if approved
- platform moderation/admin history

Acceptance:
- SaaS subscription billing is separate from rent billing.
- Subscription entitlement changes do not delete rental data.
- Support access is case-scoped, time-bound, least-privilege, and audited.
- Super Admin and Admin actions are separately permissioned.

## Phase 13 — Hardening and optional defense in depth

Complete:
- missing composite FKs
- check constraints
- partial/unique indexes
- exclusion constraints
- deferred triggers
- immutable financial/audit triggers
- optional RLS policies
- query-performance indexes
- retention/partitioning strategy where justified
- schema drift and restore verification

Acceptance:
- All critical invariants are enforced or have an explicitly accepted alternative.
- All concurrency tests pass on PostgreSQL.
- RLS (if selected) works with pooled connections and worker contexts.
- Migration and restore are tested from a production-like backup.

# 4. Prisma migration workflow

Development:

~~~bash
npx prisma format
npx prisma validate
npx prisma migrate dev --name add_identity_core
npx prisma generate
npx prisma studio
~~~

Review the generated SQL under prisma/migrations before committing. Add custom SQL to the migration folder for unsupported PostgreSQL features; do not make untracked manual production edits.

CI/staging:
- Install pinned dependencies.
- Validate Prisma schema.
- Start disposable PostgreSQL matching production major version.
- Apply all migrations from an empty database.
- Apply upgrade path from previous release snapshot.
- Run schema constraints/integration/concurrency tests.
- Run migration status and schema drift checks.

Production:
- Take/verify backup as required by risk classification.
- Run one dedicated migration job using `npx prisma migrate deploy`.
- Verify migration status and critical smoke queries.
- Deploy application version compatible with expanded schema.
- Run backfill/reconciliation jobs.
- Remove old columns/constraints only in a later contract migration.

Never run migrations automatically in every web or worker replica. Never use `db push` in production.

# 5. Expand-and-contract strategy

For a rename/type change/removal:
1. Add new nullable column/table/index.
2. Deploy code that can read old and new representations.
3. Dual-write where necessary.
4. Backfill in bounded batches with checkpoints.
5. Validate row counts, checksums, and semantic equality.
6. Add FK/check/unique constraints; use NOT VALID then VALIDATE where supported.
7. Switch reads to new representation.
8. Stop old writes.
9. Monitor through at least one safe release window.
10. Drop old representation in a separate migration.

For large indexes, CREATE INDEX CONCURRENTLY may be necessary. It cannot run inside a transaction block; confirm Prisma migration transaction handling and split the operational step if needed.

# 6. Rollback and recovery policy

Database rollback is not always a reverse SQL migration. For data-bearing changes, prefer forward repair.

Before each production migration classify:
- **Reversible:** schema-only additive change with no destructive data rewrite.
- **Recoverable:** backfill or transformation can be rerun/repaired from source.
- **Forward-only:** destructive/irreversible data transformation; requires backup/restore or compensating migration.

Required:
- Migration runbook with owner, expected duration, locks, monitoring, stop conditions.
- Backup and restore point for high-risk migrations.
- Tested restore to an isolated environment.
- Feature flag/compatibility plan for app rollback.
- Explicit handling if migration partially succeeds.
- Never manually delete Prisma migration history to force deployment.
- Never run an old application binary against a schema it cannot safely understand.

# 7. Migration naming and review checklist

Use names that express intent:
- 20261130_add_identity_core
- 20261201_add_workspace_membership
- 20261202_add_org_scoped_property_fks
- 20261203_add_tenancy_overlap_constraint

Checklist:
- [ ] Prisma schema validates.
- [ ] SQL matches intended schema and indexes.
- [ ] Defaults/nullability are safe for existing rows.
- [ ] FK delete/update behavior is intentional.
- [ ] Composite organization scope is preserved.
- [ ] Backfill is bounded, restartable, observable.
- [ ] Locking and downtime impact are understood.
- [ ] Migration applies to empty PostgreSQL.
- [ ] Upgrade applies from prior release.
- [ ] Constraints fail correctly on invalid data.
- [ ] Concurrency tests run with separate connections.
- [ ] Rollback/recovery classification is documented.
- [ ] Documentation and ERD are updated.

# 8. Related documents

- [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md)
- [DATABASE-CONSTRAINTS.md](DATABASE-CONSTRAINTS.md)
- [ERD.md](ERD.md)
- [BUSINESS-RULES.md](BUSINESS-RULES.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [IMPLEMENTATION-ROADMAP.md](IMPLEMENTATION-ROADMAP.md)
- [DEPLOYMENT.md](DEPLOYMENT.md)
- [TESTING.md](TESTING.md)
