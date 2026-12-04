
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
- notification_delivery_attempts
- notification_preferences
- notification_templates if managed templates are approved

Then add:
- organization/property/unit/member composite FKs
- maintenance scope constraints
- delivery deduplication key and unique per-delivery attempt number
- worker retry indexes and provider-message lookup indexes for attempt history
- private attachment metadata and access boundaries

Acceptance:
- Manager assignment is property-scoped.
- Tenant can access only requests related to authorized tenancy/profile.
- Internal maintenance notes are not tenant-visible.
- Delivery retry cannot duplicate the business event or notification.
- Every provider request has a durable attempt record; a retry creates a new attempt record without deleting prior history.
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


---

# 9. Migration governance and lifecycle

A migration is a versioned production change, not merely a generated SQL file. Every migration must have an owner, reviewer, change classification, compatibility plan, operational risk assessment, verification plan, and recovery decision.

## 9.1 Migration status model

Use these labels in pull requests, release records, and operational notes:

| Status | Meaning | Evidence required |
|---|---|---|
| Proposed | Data model/change is being discussed | Updated schema/ERD/ADR proposal |
| Draft | Schema or SQL is being authored | Local generation and review |
| Reviewed | SQL, lock effects and data impact reviewed | Reviewer sign-off |
| CI verified | Clean install, upgrade and required tests pass | CI run and test artifacts |
| Staging applied | Exact migration set applied in staging | Migration status and smoke checks |
| Staging verified | Data, performance and application behavior checked | Rehearsal evidence |
| Production approved | Change has release authorization | Approved migration runbook |
| Production applied | Migration runner reports successful application | Deployment job and migration-history evidence |
| Production verified | Post-deploy checks pass | Database/application/worker checks |
| Recovery required | Migration or verification failed | Incident/recovery record |

A document, generated migration file, or successful local command must never be described as a production-applied migration.

## 9.2 Required migration manifest

Every high-risk or data-bearing migration should include a change record with:

| Field | Required content |
|---|---|
| Migration identifier | Exact immutable directory/file identifier |
| Change summary | Tables, columns, indexes, constraints and data affected |
| Domain owner | Accountable engineer/domain owner |
| Reviewer | Database reviewer and affected domain reviewer |
| Release compatibility | Old web/worker versions that remain compatible |
| Risk class | Low, medium, high, or critical, based on impact not convenience |
| Lock profile | Expected lock type, duration assumptions, blocking risk |
| Data profile | Existing rows, expected volume, null/duplicate/orphan analysis |
| Backfill | Strategy, batch size rationale, cursor/checkpoint, resume behavior |
| Feature flag | Flag and default state, or explicit not applicable |
| Preflight | Queries and thresholds that must pass |
| Apply procedure | Ordered commands and environment |
| Verification | SQL checks, application checks, metrics and owner |
| Stop conditions | Conditions that abort before/after apply |
| Recovery | Reversible, resumable, forward-fix, or restore-required |
| Evidence | CI run, staging rehearsal, approval and production execution |

Do not use a migration identifier as a substitute for the business reason or risk analysis.

## 9.3 Change classification

| Change type | Typical examples | Default strategy |
|---|---|---|
| Additive metadata | Nullable column, new table, new enum type | Expand first; deploy compatible code |
| Required field | Add NOT NULL column | Add nullable/default strategy, backfill, validate, then enforce |
| Relationship | Add FK/composite FK | Preflight orphans; add NOT VALID where supported; validate |
| Uniqueness | Add unique index/constraint | Preflight duplicates; build safe index; attach/enforce |
| Large data correction | Normalize phones, populate organization IDs | Resumable backfill with checkpoints and reconciliation |
| Rename | Rename field/table/API contract | Expand-and-contract; do not perform blind destructive rename |
| Type conversion | Text to UUID/date/decimal | New column, dual-write/backfill/validate/cutover |
| Destructive cleanup | Drop column/table/enum value | Separate contract release after all consumers are gone |
| Financial rule | Balance, allocation, refund cap | Application workflow + database enforcement + replay/reconciliation tests |
| High-risk integrity | Exclusion constraint, trigger, RLS | Product approval, staging rehearsal, concurrency and rollback plan |

A migration that combines unrelated changes is harder to review and recover. Keep each migration focused, even when several are deployed in one release.

---

# 10. Preflight and blast-radius assessment

Before generating or applying SQL, inspect the current repository, schema, migrations, data, application versions, workers, and environment.

## 10.1 Required preflight questions

- Is the target database schema already managed by migration history?
- Which application and worker versions will be running while the migration executes?
- Does the migration require a table scan, table rewrite, index build, validation scan, or long-running backfill?
- Could it block INSERT, UPDATE, DELETE, or reads?
- Does it change a unique identity, financial invariant, tenant boundary, or legal/audit record?
- Can the operation be paused and resumed safely?
- Does any old code write a value that new constraints will reject?
- Will a rolling deployment create mixed-version traffic?
- Does the database have sufficient disk headroom for the index/rewrite and temporary growth?
- Are long-running transactions, replication lag, connection exhaustion, or worker backlog likely?
- What happens if the migration process exits after the database statement commits but before the runner records completion?
- What proof demonstrates that the intended schema is present and valid after execution?

## 10.2 Data preflight examples

Run read-only diagnostics first. Adapt table/column names to the finalized schema.

~~~sql
-- Duplicate candidate values before adding uniqueness.
SELECT phone_e164, COUNT(*)
FROM users
GROUP BY phone_e164
HAVING COUNT(*) > 1;

-- Orphaned organization/property references before adding a composite FK.
SELECT u.id, u.organization_id, u.property_id
FROM rental_units AS u
LEFT JOIN properties AS p
  ON p.organization_id = u.organization_id
 AND p.id = u.property_id
WHERE p.id IS NULL;

-- Duplicate invoice generation keys before enforcing idempotency.
SELECT organization_id, billing_key, COUNT(*)
FROM invoices
WHERE billing_key IS NOT NULL
GROUP BY organization_id, billing_key
HAVING COUNT(*) > 1;

-- Overlapping tenancy intervals before introducing an exclusion constraint.
-- This diagnostic is illustrative and must use the final approved date/status policy.
SELECT a.id AS tenancy_a, b.id AS tenancy_b, a.rental_unit_id
FROM tenancies AS a
JOIN tenancies AS b
  ON b.rental_unit_id = a.rental_unit_id
 AND b.id > a.id
 AND daterange(a.start_date, a.end_date, '[)')
     && daterange(b.start_date, b.end_date, '[)')
WHERE a.status IN ('active', 'notice_period', 'suspended')
  AND b.status IN ('active', 'notice_period', 'suspended');
~~~

A preflight query is useful only when its result is acted upon. Define how duplicate/orphan records are corrected, who approves ambiguous cases, and how the final zero-violation result is retained as evidence.

## 10.3 Stop conditions

Do not start a migration when:
- The current migration history is unknown or inconsistent.
- A required backup/restore verification is missing.
- Duplicate/orphan preflight results are unresolved.
- A required product/accounting/legal decision is still open.
- The old/new application compatibility window is not defined.
- The expected lock or storage impact exceeds the approved operating window.
- A critical worker cannot be paused or kept compatible.
- The exact migration artifact differs from the artifact reviewed in CI/staging.
- The migration has no recovery owner or post-apply verification.

---

# 11. Locking, table rewrites, and safe constraint deployment

PostgreSQL schema changes have different lock and scan characteristics. Never classify a migration as safe solely because the SQL is short.

## 11.1 Lock and rewrite review

For every DDL statement, identify:
- Lock mode acquired on each table.
- Whether a full table scan occurs.
- Whether rows or indexes are rewritten.
- Whether concurrent DML is blocked.
- Whether the operation can wait behind long-running transactions.
- Whether lock acquisition itself can block later statements.
- Whether disk usage temporarily increases.
- Whether statement/lock timeouts are configured appropriately for the maintenance window.

Do not use a guessed universal lock duration. Measure on representative staging data and inspect production table size/traffic immediately before a high-risk change.

Use bounded `lock_timeout` and `statement_timeout` values selected for the deployment context. A timeout should fail safely and be reported; never silently remove timeouts merely to force a migration through.

## 11.2 Add foreign keys and CHECK constraints without an immediate full validation scan

For PostgreSQL versions that support the required syntax, a foreign key or CHECK constraint can be added as `NOT VALID`, then validated separately after existing data has been repaired. The new constraint applies to later writes while old rows are checked by the separate validation step.

Illustrative FK rollout:

~~~sql
ALTER TABLE rental_units
  ADD CONSTRAINT rental_units_property_same_org_fk
  FOREIGN KEY (organization_id, property_id)
  REFERENCES properties (organization_id, id)
  ON DELETE RESTRICT
  NOT VALID;

-- Repair any legacy orphans, then:
ALTER TABLE rental_units
  VALIDATE CONSTRAINT rental_units_property_same_org_fk;
~~~

Illustrative CHECK rollout:

~~~sql
ALTER TABLE tenancies
  ADD CONSTRAINT tenancies_valid_date_range
  CHECK (end_date IS NULL OR end_date > start_date)
  NOT VALID;

-- Repair invalid legacy rows, then:
ALTER TABLE tenancies
  VALIDATE CONSTRAINT tenancies_valid_date_range;
~~~

Use `NOT VALID` only where PostgreSQL and the target table type support it. It is not a substitute for cleaning existing violations. Exclusion constraints and all other constraint types have their own rules; do not assume they support this staged mechanism.

## 11.3 Large unique indexes

Before adding uniqueness:
1. Run duplicate-detection queries.
2. Decide an auditable conflict-resolution policy.
3. Repair duplicates using explicit business rules; never delete financial or tenancy history simply to make an index pass.
4. Re-run preflight until no conflicting rows remain.
5. Consider `CREATE UNIQUE INDEX CONCURRENTLY` for large live tables.
6. Inspect index validity and uniqueness.
7. If the index must become a named UNIQUE constraint, use the supported PostgreSQL operation to attach the existing index where appropriate.
8. Verify the index/constraint in PostgreSQL catalogs.

Example only; execute as a separately managed non-transactional database operation where required:

~~~sql
CREATE UNIQUE INDEX CONCURRENTLY users_phone_e164_uq
  ON users (phone_e164);
~~~

Concurrent index creation avoids the normal write-blocking behavior of a regular index build, but takes longer and has important operational caveats. A failed concurrent build can leave an INVALID index that must be inspected and safely dropped/rebuilt before retry. It cannot run inside a transaction block.

Do not put a concurrent index statement inside a migration transaction wrapper. Verify the exact behavior of the selected migration runner/version. If the migration tool cannot safely execute the operation outside a transaction, use a separately controlled, reviewed operational step and record that step in the migration manifest.

## 11.4 Exclusion constraints and extension dependencies

Before adding tenancy/rent schedule overlap constraints:
- Approve half-open or inclusive date semantics.
- Approve which states reserve inventory.
- Resolve all existing overlapping ranges.
- Verify `btree_gist` availability and migration privileges.
- Run separate-connection concurrency tests.
- Verify that expected same-day handover semantics work.
- Test NULL/unbounded range behavior.

Do not assume an exclusion constraint is reversible without considering existing data and application behavior.

---

# 12. Backfill engineering

A backfill is a data-processing job with failure and restart semantics. It should not be hidden inside a single unbounded DDL statement or a long-running deployment command.

## 12.1 Backfill contract

Every backfill must define:
- Source of truth and target transformation.
- Stable primary-key cursor.
- Batch size and bounded transaction duration.
- Idempotent update condition.
- Checkpoint/progress persistence.
- Retry and poison-row behavior.
- Concurrent-write handling.
- Validation query and expected result.
- Completion criteria and responsible owner.
- Whether application reads need dual-read or fallback during the transition.

Prefer primary-key/keyset pagination over OFFSET for large changing tables.

## 12.2 Example resumable batch pattern

Illustrative SQL for adding a normalized contact field. The normalization function and conflict policy must be decided outside this SQL example.

~~~sql
WITH batch AS (
  SELECT id
  FROM users
  WHERE email_normalized IS NULL
    AND id > $1
  ORDER BY id
  LIMIT $2
  FOR UPDATE SKIP LOCKED
)
UPDATE users AS u
SET email_normalized = normalize_email_for_migration(u.email)
FROM batch
WHERE u.id = batch.id
RETURNING u.id;
~~~

This is a pattern, not a ready-to-run implementation. The system needs:
- A committed checkpoint strategy.
- A deterministic normalization routine shared with new writes.
- Collision detection before unique index creation.
- A policy for invalid/null email.
- A final reconciliation query.
- A process to handle rows skipped because another worker held a lock.

Do not set a cursor to the highest returned ID if the batch can skip locked rows and leave gaps unless the algorithm explicitly revisits those gaps. A robust implementation can use a work queue/table of pending IDs or repeat scans until no eligible rows remain.

## 12.3 Dual-write and read compatibility

During an expand-and-contract migration:
- Keep old and new formats valid for the entire compatibility window.
- Ensure writes from every active application version maintain the new representation, or stop old writers before relying on the new field.
- Backfill rows in repeatable batches.
- Compare old and new values using deterministic checks.
- Switch reads only after the new representation meets completeness/consistency thresholds.
- Retain rollback compatibility until the release decision says it is safe to contract.

A database trigger may be considered for short-lived compatibility but adds hidden write behavior and must be versioned, tested, observable, and removed intentionally. Prefer explicit application dual-write when all writers are controlled.

## 12.4 Backfill acceptance thresholds

Do not declare a backfill complete based only on processed-row count. Require:
- Eligible source-row count reconciles with processed + intentionally skipped + documented exceptions.
- No duplicate target identities remain.
- No unexpected NULL target values remain.
- No cross-organization references were introduced.
- Checksums or deterministic samples match.
- Re-running the backfill creates no additional changes.
- Worker/API writes during the backfill did not reintroduce legacy values.

---

# 13. Application and worker compatibility during rollout

Nestora will have more than one runtime over time: Next.js web/Route Handlers, background workers, migration jobs, scheduled dispatchers, and possibly future mobile clients. All must tolerate the migration rollout.

## 13.1 Compatibility matrix

Before rollout, fill in a release-specific matrix:

| Runtime | Current version | New version | Old schema safe? | Expanded schema safe? | Required action |
|---|---|---|---|---|---|
| Web/API | Release N | Release N+1 | Yes/No | Yes/No | Rolling deployment plan |
| Worker | Release N | Release N+1 | Yes/No | Yes/No | Drain/redeploy or dual-compatible |
| Scheduler/dispatcher | Release N | Release N+1 | Yes/No | Yes/No | Prevent incompatible job creation |
| Migration job | N/A | Migration artifact | N/A | N/A | One controlled execution |
| Admin/maintenance scripts | Current commit | Updated scripts | Yes/No | Yes/No | Pin/disable or update |

If any old runtime cannot safely read/write the expanded schema, the deployment order must prevent it from running concurrently. Do not infer compatibility from successful TypeScript compilation.

## 13.2 Safe release sequence

For a backward-compatible additive change:
1. Merge reviewed migration and compatible application code.
2. Apply additive schema migration using the dedicated migration runner.
3. Verify schema and constraints.
4. Deploy web and worker code that can operate with the expanded schema.
5. Enable the new code path behind a feature flag if the domain requires guarded rollout.
6. Monitor errors, query performance, queue health and data integrity.
7. Remove fallback behavior only in a later contract release.

For a destructive or incompatible change:
1. Add new representation.
2. Deploy dual-compatible application and worker versions.
3. Backfill and reconcile.
4. Switch reads to the new representation.
5. Verify all active writers have stopped using the old representation.
6. Wait through the approved rollback/compatibility window.
7. Deploy the contract migration separately.
8. Verify old fields/constraints are no longer referenced by code, workers, scripts, exports or reports.

A mobile client may remain on an older API contract for longer than a web deployment. Do not make a database migration depend on all clients upgrading simultaneously.

---

# 14. Prisma-specific workflow and version gate

The repository's current root package manifest does not include Prisma, and the expected `prisma/schema.prisma` path was not present during inspection. Therefore the commands below are target workflow examples only. First select and pin the Prisma CLI/Client version and database driver strategy in an ADR; do not add Prisma packages as part of this documentation-only change.

## 14.1 Development workflow

After Prisma is adopted and configured:

~~~bash
npx prisma format
npx prisma validate
npx prisma migrate dev --create-only --name add_rental_unit_scope
~~~

Review and edit generated SQL when needed, then apply the migration in the disposable/local development database using the command supported by the pinned Prisma version. Generate Prisma Client as a separate explicit step as required by that version.

The `--create-only` workflow is useful when the generated SQL needs review or custom PostgreSQL features not represented in Prisma Schema Language, such as partial indexes or triggers.

Never edit a migration after it has been applied to a shared environment. If an unapplied local draft is wrong, revise the draft before it is shared.

## 14.2 Production deployment workflow

For Prisma ORM versions that use Prisma Migrate's deploy workflow, the production migration job uses the version-appropriate deploy command (currently documented as `prisma migrate deploy` for Prisma ORM v7):

~~~bash
npx prisma migrate status
npx prisma migrate deploy
npx prisma migrate status
~~~

The exact command, config path, environment variable names, and client-generation behavior must be checked against the pinned version and project configuration at implementation time.

Important limitation: the deploy command applies pending migration files but does not replace independent schema-drift detection, data validation, post-deploy smoke checks, or backup verification. Keep those as separate pipeline gates.

## 14.4 Pin the Prisma major version before adopting command examples

This document uses Prisma ORM 7 command examples as a known stable workflow reference. Do not interpret those examples as a decision that Nestora must adopt Prisma 7 or that the same CLI workflow will remain valid across major versions.

At the time this document was reviewed, Prisma's documentation also surfaced Prisma ORM 8 release-candidate material with a changed migration workflow. A release candidate is not automatically the right production dependency. Before implementation:
- Select the latest supported stable Prisma ORM major version compatible with the project's Node.js version, PostgreSQL version, deployment platform and driver strategy.
- Pin `prisma` and `@prisma/client` to compatible exact versions and commit the lockfile.
- Use the documentation for that exact major/minor version; do not mix CLI commands or config conventions across majors.
- Revalidate migration generation, custom SQL, migration history, deploy behavior, client generation, connection handling and CI commands in a disposable PostgreSQL environment.
- Update this document's commands and external links in the same reviewed change that adopts the chosen version.
- Do not upgrade a production migration toolchain solely because a newer major or release candidate exists.

Prisma ORM 7's `migrate deploy` applies pending migrations but does not detect schema drift or generate Prisma Client artifacts; keep drift checks, generation, post-migration validation and smoke tests as separate explicit steps. See the versioned official workflow reference below.

## 14.3 Migration history controls

- Treat migration directories/files as immutable once applied to any shared environment.
- Store the exact migration artifact in version control.
- Verify checksums/history using the migration tool's supported mechanisms.
- Do not manually delete or rewrite migration-history rows.
- Use a migration resolution command only as part of a documented recovery procedure after inspecting actual database state and tool semantics.
- A migration marked applied in history is not proof that its intended data transformation completed unless that transformation was verified.
- A missing migration file or unexpected database object is a drift incident, not an invitation to regenerate history casually.

---

# 15. CI migration test architecture

A migration pipeline must test the database contract, not only TypeScript compilation.

## 15.1 Required CI stages

| Stage | Action | Fail condition |
|---|---|---|
| Static schema | Format/validate Prisma schema if configured | Invalid schema or generated diff |
| SQL review | Lint/check migration SQL and dangerous operations | Unreviewed destructive/unsafe statement |
| Clean install | Create disposable PostgreSQL and apply all migrations from zero | Any failure or unexpected schema |
| Upgrade path | Restore previous-release database snapshot and apply pending migrations | Failure or data corruption |
| Data migration | Seed representative legacy/edge rows and run backfills | Exceptions not reconciled |
| Constraint tests | Invalid writes must fail; valid writes must pass | Any invariant not enforced |
| Concurrency | Separate connections race on protected aggregates | Double success or over-allocation |
| Compatibility | Run old/new app-worker contract tests against expanded schema | Any active version breaks |
| Recovery | Inject interruption/failure at documented points | Recovery steps cannot resume safely |
| Drift | Compare expected and actual schema using supported tooling | Unexplained difference |
| Performance | Measure query plans/lock duration on representative data | Approved budget exceeded |
| Artifact integrity | Confirm reviewed migration artifact equals deployed artifact | Checksum/commit mismatch |

## 15.2 Minimum PostgreSQL integration scenarios

- Two users register concurrently with the same canonical phone.
- Two owner transfers or owner revocation actions race.
- Two tenancies attempt to reserve an overlapping exclusive unit interval.
- Two rent schedule versions overlap.
- Two invoice jobs use the same billing key.
- Two invoice issuers contend for the same sequence row.
- Two payments allocate against the same remaining invoice balance.
- Two refund requests contend for the same captured payment.
- Two deposit settlement commands consume the same held balance.
- A ledger transaction attempts to commit with unbalanced entries.
- Two workers consume the same inbox/outbox event.
- A failed concurrent unique index build is detected and cleaned up safely.
- A migration process is interrupted after the database statement but before the runner records completion.

Run races with independent PostgreSQL sessions and synchronization barriers. A single connection or mocked repository cannot prove concurrency behavior.

## 15.3 Test data profile

Use:
- Empty database for bootstrap.
- Small deterministic dataset for fast contract tests.
- Large representative dataset for lock/index/backfill rehearsal.
- Adversarial records: duplicates, missing parents, cross-organization references, NULLs, boundary dates, extreme decimal values and old enum values.
- Financial history that includes partial allocations, reversals, pending refunds, failed attempts, deposits, credit notes and settlement exceptions.

Never copy production personal documents, OTPs, credentials, payment data or secrets into CI. Use synthetic data or approved, minimized, de-identified snapshots.

---

# 16. Staging rehearsal and production change window

## 16.1 Staging rehearsal

The rehearsal must use:
- Same PostgreSQL major version and relevant extensions as production.
- Same migration artifact and command.
- Similar schema/data volume for high-risk operations.
- Similar connection pooling and role/permission model.
- Representative web/worker release versions.
- Equivalent backups and restore procedure.
- Representative queue load and scheduled jobs where relevant.

Capture:
- Start/end times for each migration step.
- Lock wait and long-query information.
- Rows processed, failures, retries and checkpoint.
- Index build/validation status.
- Database size before/after.
- Replication lag where applicable.
- API latency/error rate and worker backlog.
- Post-migration consistency query results.

Staging success is necessary but not sufficient if production data volume, lock contention or configuration differs materially.

## 16.2 Production readiness before execution

Before pressing the production migration job:
- Confirm the release commit and migration artifact.
- Confirm one migration authority; prevent parallel jobs.
- Confirm backup/PITR recovery point and restore evidence for high-risk changes.
- Confirm no unresolved duplicate/orphan/overlap data.
- Confirm worker/web compatibility and any drain/pause procedure.
- Confirm operator access, connection route and secret source.
- Confirm the migration runbook and stop conditions.
- Confirm monitoring dashboards and on-call owner.
- Confirm the expected change window and communication.
- Confirm the application release can be paused independently from the migration if required.

## 16.3 Execution sequence

1. Announce the change and record the starting release/schema revision.
2. Pause only the workers/schedulers that could create incompatible writes; keep safe read paths available where appropriate.
3. Run the preflight SQL and capture results.
4. Verify backup/PITR status and restore point.
5. Execute the exact reviewed migration artifact once.
6. Observe lock waits, statement duration, database health and job output continuously.
7. Stop at the documented threshold if lock waits, errors, lag or resource usage exceed the approved limit.
8. Verify migration history, schema objects, constraints and indexes.
9. Run post-migration consistency queries.
10. Deploy/enable compatible web and worker code.
11. Run smoke tests for identity, organization isolation, property, tenancy, invoice, payment and audit paths affected by the change.
12. Resume paused workers and scheduled dispatchers.
13. Monitor business metrics and reconciliation queues.
14. Record completion evidence and close the change only after verification.

The exact order of migration and application deployment depends on compatibility. Do not blindly apply this sequence to a destructive migration; use the release-specific plan.

---

# 17. Failure handling and recovery matrix

| Failure | Immediate action | Recovery rule |
|---|---|---|
| Migration fails before any DDL commits | Stop deployment; preserve logs | Correct draft in a new migration if shared, rerun after review |
| DDL statement times out waiting for lock | Stop/retry only after blocker analysis | Inspect long transactions and choose a safe window; do not remove timeouts blindly |
| Concurrent index build fails | Inspect index validity and catalog state | Drop/rebuild invalid index using reviewed non-transactional procedure |
| Unique constraint fails due to duplicates | Keep constraint unapplied; preserve data | Resolve duplicates with domain-approved merges/adjustments, rerun preflight |
| FK validation finds orphans | Keep FK NOT VALID or unapplied | Repair/archive only through approved ownership policy; revalidate |
| Backfill worker crashes | Stop duplicate runners; inspect checkpoint | Re-run idempotent batches; reconcile gaps and counts |
| Migration applied but runner reports unknown/failure | Do not blindly rerun or edit history | Inspect actual schema and migration history; follow tool-supported resolve/recovery procedure |
| Application deploy fails after additive migration | Keep additive schema if old app remains compatible | Roll back application only if it supports expanded schema |
| Application expects missing column/constraint | Disable feature or stop rollout | Apply forward migration after reviewing exact state |
| Contract migration removes required field too early | Stop dependent deploys | Restore compatibility via forward schema/code change; restore only if data was lost and policy permits |
| Replica/worker remains on old incompatible version | Pause/drain affected process | Upgrade or safely stop old consumer before contract step |
| Financial invariant check fails | Disable affected command/feature | Reconcile records and use compensating ledger entries; never delete to hide mismatch |
| Database resource/latency exceeds threshold | Pause next phase; protect traffic | Resume only after capacity/lock analysis and release owner approval |

## 17.1 Unknown migration outcome

If the client disconnects, runner exits, or deployment logs are missing after SQL may have committed:
1. Do not assume rollback.
2. Do not run the same migration blindly.
3. Inspect the exact target database.
4. Inspect PostgreSQL catalogs and migration history.
5. Identify which statements committed and which did not.
6. Reconcile data/objects with the migration script.
7. Use the migration tool's documented recovery/resolve mechanism only after the state is understood.
8. Capture an incident/change record and add a corrective migration if needed.

The migration ledger and the physical schema must be considered together.

---

# 18. Rollback, forward-fix, and data recovery

## 18.1 Application rollback is not schema rollback

An application rollback may be safe when the schema is backward-compatible. It is unsafe when the old application expects a column, enum value, constraint, or database behavior that was removed or changed.

Keep the database expanded and compatible with both application versions during the rollback window whenever possible.

## 18.2 Migration recovery classes

| Class | Meaning | Preferred response |
|---|---|---|
| Reversible | No user data loss; SQL can be safely reversed | Reviewed reverse migration, if proven safe |
| Additive-retain | Extra nullable table/column/index exists | Usually leave in place; roll application back |
| Recoverable backfill | Transformation can resume or be recomputed from preserved source | Restart/forward repair with checkpoints |
| Forward-only | Data representation/history changed irreversibly | New corrective migration or compensating records |
| Restore-required | Data loss/corruption cannot be repaired safely | Restore to isolated target, reconcile writes, approve controlled recovery |

Never define a rollback script merely because reverse SQL syntax exists. For example, dropping a column may be syntactically reversible only by re-adding an empty column; it does not restore its data.

## 18.3 Forward-fix policy

Prefer forward fixes when:
- Existing rows have been written under the new schema.
- A unique/foreign-key constraint is partially deployed or validated.
- A backfill has partially completed and is resumable.
- An application has observed the new schema.
- Financial/audit history would be destroyed by reversal.

A forward fix must:
- Preserve source facts and audit attribution.
- Be idempotent or safely checkpointed.
- Have its own review, test, and migration ID.
- Define how partially transformed rows are identified.
- Restore compatible operation before any cleanup.
- Add regression tests for the original failure.

## 18.4 Restore procedure

For restore-required incidents:
1. Restore backup/PITR to an isolated database first.
2. Verify schema/migration state and business-critical table counts.
3. Determine the data-loss window.
4. Reconcile post-backup committed business activity from durable source systems: provider events, webhooks, outbox/inbox, audit, application logs and approved exports.
5. Never replay an external payment/refund blindly; query provider state first.
6. Reapply deletion/legal-hold tombstones so erased data is not resurrected without authority.
7. Validate tenant scope, financial balances, ledger balance and idempotency.
8. Obtain explicit operational/finance/security approval before promotion.
9. Preserve the original failed database and incident evidence according to the incident policy.
10. Record the restore point, replay window, exceptions, sign-offs and post-restore monitoring.

See BACKUP-AND-DISASTER-RECOVERY.md and INCIDENT-RUNBOOKS.md.

---

# 19. Post-migration monitoring and evidence

Do not close a migration when the command exits successfully. Close it only after the actual schema and application behavior are verified.

## 19.1 Database checks

- Expected migration history entries exist with successful state.
- Expected tables, columns, constraints, indexes, triggers and extensions exist.
- Unique and exclusion indexes are valid and ready.
- Foreign keys/check constraints are validated where required.
- No invalid indexes or unexpected duplicate constraints remain.
- No unplanned schema objects or hotfix drift exist.
- Row counts and critical aggregates reconcile.
- Query plans use appropriate indexes.
- No unexpected table bloat, disk pressure, replication lag or connection saturation occurs.

## 19.2 Business checks

Where affected, verify:
- One active primary owner per organization.
- Every organization-owned foreign reference belongs to that organization.
- No newly overlapping exclusive tenancies.
- Rent schedule effective ranges remain coherent.
- Invoice billing key/number uniqueness.
- Payment allocation and refund aggregate limits.
- Deposit held balance and reversal integrity.
- Posted ledger balance per currency.
- Webhook and outbox/inbox processing continuity.
- Audit and retention behavior.

## 19.3 Evidence record

Record:
- Repository commit SHA and migration artifact checksum.
- Migration job execution ID and operator.
- Target environment/database identity (never credentials).
- Migration start/end time.
- Schema revision before/after.
- Preflight and postflight query output.
- Backfill progress and exceptions.
- Lock/resource/latency observations.
- Smoke test results.
- Application and worker versions.
- Rollback/forward-fix decision and remaining risk.
- Final approver and time.

Do not include connection strings, access tokens, raw personal data, payment credentials or secrets in the evidence.

---

# 20. Schema changes that require special control

## 20.1 Enum changes

PostgreSQL enum values are persisted schema state. Adding a value may be additive, but application code must tolerate mixed old/new values during a rolling deployment. Removing or renaming an enum value is not a casual code refactor.

For enum retirement:
1. Stop writing the old value.
2. Deploy readers that accept both old and replacement states.
3. Backfill existing rows to the replacement with an auditable policy.
4. Verify no old value remains.
5. Remove old references from all web/worker/API consumers.
6. Recreate/replace the enum type only in a dedicated reviewed migration where required.
7. Retain compatibility and restore plan.

Do not reorder or rename enum values in an already applied migration.

## 20.2 Currency and monetary precision

Changing NUMERIC scale or currency assumptions affects every financial table and all calculations. Before such a migration:
- Define one canonical money policy and rounding rules.
- Inventory every column, Prisma Decimal use, serializer, report and export.
- Prove old-to-new values preserve exact intended amounts.
- Reconcile invoice totals to line items, allocations, refunds, deposits and ledger.
- Never convert money through JavaScript floating-point values.
- Use a dual representation only with a strict source-of-truth and cutover plan.
- Obtain finance/accounting review for financial statement or tax-document effects.

Do not change historical invoice currency/amount to reflect a new organization default.

## 20.3 Organization ownership and tenant keys

Adding or changing organization IDs is a high-risk access-control migration:
- Prove the source ownership relationship for every row.
- Identify ambiguous/orphan resources; do not guess tenant assignment.
- Backfill organization_id only from authoritative parent relations.
- Build candidate composite keys and validate references.
- Add composite FKs, then remove unsafe single-column write paths only after code is compatible.
- Test direct IDs, nested resource IDs, worker events and platform support paths.
- Run cross-organization negative tests before and after rollout.

## 20.4 Financial/audit table changes

For invoices, payments, refunds, deposits, ledger entries and audit logs:
- Preserve original facts and actor attribution.
- Add explicit adjustment/reversal records instead of rewriting posted values.
- Treat provider IDs and webhook identity as reconciliation evidence.
- Never cascade-delete financial history.
- Keep append-only permissions and immutability controls.
- Reconcile before and after migration; preserve exception records.

---

# 21. Security and operational access

- Use separate least-privilege roles for application runtime, migration execution, read-only diagnostics, and backup/restore operations where the hosting topology supports them.
- The application role must not own the schema or have broad DDL authority in production.
- The migration job receives only the DDL/extension privileges approved for that deployment.
- Secrets come from ENVIRONMENT-CONFIGURATION.md; never commit database credentials.
- Do not put DATABASE_URL in migration logs or shell traces.
- Restrict production SQL console access and audit privileged operations.
- Use a controlled break-glass path with reason, expiry, approval, and evidence.
- Keep read-only preflight diagnostics separate from mutating migration steps.
- Do not run ad hoc SQL to patch production without recording it as a reviewed, reconciled change and adding the equivalent migration/history repair.

---

# 22. Product and architecture decisions blocking particular migrations

The following decisions are not solved by SQL syntax and must be approved in their governing documents:

| Decision | Migration affected | Must be decided before |
|---|---|---|
| Mandatory vs optional email | users, challenge tables, unique indexes | Final identity uniqueness migration |
| Pending phone reservation policy | registration identity tables | Concurrent signup constraint |
| Money scale and rounding | all monetary columns | First financial table migration |
| Half-open vs inclusive tenancy dates | tenancy daterange/exclusion | Tenancy overlap constraint |
| States that reserve units | tenancy/hold exclusion predicate | Occupancy integrity migration |
| Primary owner canonical representation | organizations/memberships/owner relation | Workspace ownership constraint |
| Global vs organization amenities | amenity catalog and join FKs | Amenity catalog migration |
| One active listing per unit | partial listing index | Marketplace uniqueness migration |
| Guest application policy | applicant/user/profile references | Application identity constraint |
| One or many rent schedules | schedule relationships and exclusion key | Rent schedule migration |
| Billing/proration/month-end policy | schedule/invoice columns and generation keys | Invoice generator migration |
| Tax/legal invoice fields | invoice and credit note model | Production invoice migration |
| Multi-invoice checkout | payment_attempt_allocations vs single invoice FK | Checkout intent model |
| Offline confirmation policy | payment confirmation records | Offline payment migration |
| Refund approval and fees | refund state/reservations | Refund accounting migration |
| Deposit multiplicity and disputes | deposit aggregates and history | Deposit migration |
| Chart of accounts and period close | accounts/journals/periods | Ledger posting migration |
| Support access | support_access_grants | Platform support migration |
| RLS adoption | every selected tenant-owned table and connection | RLS enablement migration |

Do not block unrelated identity/property foundation work on decisions needed only for later accounting or support workflows.

---

# 23. Migration pull request template

Every schema migration pull request should include:

~~~text
## Migration intent
- Domain:
- Business rule / ADR:
- Tables and fields:
- Why this change is required:

## Change classification
- [ ] Additive
- [ ] Data backfill
- [ ] Constraint / index
- [ ] Rename / type conversion
- [ ] Destructive contract
- Risk: low / medium / high / critical

## Compatibility
- Old web version compatible:
- Old worker version compatible:
- New web version compatible:
- New worker version compatible:
- Mobile/API compatibility:
- Feature flag / kill switch:

## Data safety
- Preflight SQL:
- Duplicate/orphan repair:
- Backfill checkpoint and resume:
- Postflight reconciliation:
- PII/financial data impact:

## Operations
- Expected locks/scans/rewrite:
- Table size and disk headroom:
- Staging rehearsal:
- Production owner/window:
- Stop conditions:
- Backup/restore evidence:

## Recovery
- Reversible / recoverable / forward-only / restore-required:
- Application rollback compatible:
- Forward-fix procedure:
- Migration history resolution:

## Verification
- Clean install:
- Upgrade path:
- Constraint tests:
- Concurrency tests:
- Smoke tests:
- Monitoring and sign-off:
~~~

A pull request that omits data/compatibility/recovery details for a high-risk migration is not ready for production approval.

---

# 24. Implementation status and repository baseline

Verified on `docs/architecture-baseline` during documentation review:
- Root `package.json` declares Next.js, React, Tailwind, ESLint and TypeScript but no Prisma dependency.
- `prisma/schema.prisma` was not found at the expected repository path.
- Therefore there is no verified Prisma schema/migration history at that path to validate or generate from in this documentation change.

This document describes the future workflow. It does not claim a database, migration directory, PostgreSQL extension, CI migration job, backup, or production environment is configured.

Before implementation:
1. Select and pin PostgreSQL hosting/version and Prisma CLI/Client version.
2. Add the approved Prisma dependency/configuration through a separate implementation change.
3. Create the initial Prisma schema from DATABASE-SCHEMA.md after required decisions are approved.
4. Create the baseline migration and custom SQL only after reviewing DATABASE-CONSTRAINTS.md.
5. Configure disposable PostgreSQL CI and migration deployment workflow.
6. Verify actual files, scripts, deployment targets and environment variables before marking any item implemented.

---

# 25. Related source-of-truth documents and external references

Internal:
- [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md)
- [DATABASE-CONSTRAINTS.md](DATABASE-CONSTRAINTS.md)
- [ERD.md](ERD.md)
- [BUSINESS-RULES.md](BUSINESS-RULES.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [BACKEND-ARCHITECTURE.md](BACKEND-ARCHITECTURE.md)
- [ENVIRONMENT-CONFIGURATION.md](ENVIRONMENT-CONFIGURATION.md)
- [DEPLOYMENT.md](DEPLOYMENT.md)
- [TESTING.md](TESTING.md)
- [BACKUP-AND-DISASTER-RECOVERY.md](BACKUP-AND-DISASTER-RECOVERY.md)
- [INCIDENT-RUNBOOKS.md](INCIDENT-RUNBOOKS.md)
- [PRODUCTION-READINESS-CHECKLIST.md](PRODUCTION-READINESS-CHECKLIST.md)

External technical references (verify against the exact pinned versions during implementation):
- [Prisma ORM v7 — Development and production migrations](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/development-and-production)
- [Prisma ORM v7 — Deploying database changes](https://www.prisma.io/docs/orm/v7/prisma-client/deployment/deploy-database-changes-with-prisma-migrate)
- [PostgreSQL — CREATE INDEX](https://www.postgresql.org/docs/current/sql-createindex.html)
- [PostgreSQL — ALTER TABLE and NOT VALID/VALIDATE CONSTRAINT](https://www.postgresql.org/docs/current/sql-altertable.html)
- [Prisma — Expand and contract data migration pattern](https://www.prisma.io/docs/guides/database/data-migration)
