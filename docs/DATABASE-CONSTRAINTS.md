
# Nestora — PostgreSQL Database Constraints and Integrity Specification

**Status:** Proposed SQL integrity design for engineering review  
**Database:** PostgreSQL · **ORM:** Prisma  
**Related source of truth:** DATABASE-SCHEMA.md, ERD.md, BUSINESS-RULES.md, STATE-MACHINES.md

> This document defines database-enforced invariants that must not rely only on frontend validation or ordinary application checks. SQL examples are templates: verify table/column names against the final Prisma schema, run them against the supported PostgreSQL version, and test both success and failure paths before production. Do not paste the full document into a production console.

# 1. Enforcement strategy

Use the strongest practical enforcement layer:

1. **NOT NULL / CHECK** for row-local facts (positive amount, valid date order, bounded counters).
2. **UNIQUE / partial UNIQUE** for identity and deduplication (phone, membership, provider event, active listing).
3. **Foreign keys / composite foreign keys** for existence and organization scope.
4. **EXCLUDE constraints** for non-overlapping date/time ranges.
5. **Transactions + row locks / optimistic version checks** for aggregate limits and multi-row state changes.
6. **Deferred constraint triggers or controlled posting procedures** for commit-time cross-row invariants (balanced journals, primary-owner membership).
7. **RLS as defense in depth**, never as a substitute for server authorization and scoped queries.
8. **Reconciliation jobs** for invariants involving external providers or asynchronous side effects.

An application service must still validate business intent, actor permissions, state transitions, and useful error messages. Database constraints are the final integrity barrier.

# 2. Extensions and migration prerequisites

Potential extensions:
- `btree_gist` for exclusion constraints combining UUID equality and daterange/tstzrange overlap.
- `citext` only if selected for case-insensitive email uniqueness.
- `pgcrypto` only if database-side UUID/random utilities are intentionally used; application-generated secure tokens are preferred.
- PostGIS only if location search requires it.

Example extension migration:

~~~sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
-- CREATE EXTENSION IF NOT EXISTS citext; -- only if selected and supported operationally
~~~

Extension creation may require elevated migration privileges. Provision and test extensions in every environment before dependent migrations.

# 3. Common row-level checks

Examples (adapt names to final schema):

~~~sql
ALTER TABLE phone_verification_challenges
  ADD CONSTRAINT phone_challenges_attempt_count_nonnegative
  CHECK (attempt_count >= 0),
  ADD CONSTRAINT phone_challenges_send_count_nonnegative
  CHECK (send_count >= 0);

ALTER TABLE rental_units
  ADD CONSTRAINT rental_units_bedrooms_nonnegative
  CHECK (bedrooms IS NULL OR bedrooms >= 0),
  ADD CONSTRAINT rental_units_bathrooms_nonnegative
  CHECK (bathrooms IS NULL OR bathrooms >= 0),
  ADD CONSTRAINT rental_units_area_positive
  CHECK (area_value IS NULL OR area_value > 0),
  ADD CONSTRAINT rental_units_default_rent_nonnegative
  CHECK (default_rent IS NULL OR default_rent >= 0);

ALTER TABLE tenancies
  ADD CONSTRAINT tenancies_valid_date_range
  CHECK (end_date IS NULL OR end_date > start_date);

ALTER TABLE rent_schedule_versions
  ADD CONSTRAINT rent_versions_valid_range
  CHECK (effective_to IS NULL OR effective_to > effective_from),
  ADD CONSTRAINT rent_versions_positive_amount
  CHECK (base_rent >= 0),
  ADD CONSTRAINT rent_versions_valid_days
  CHECK (
    billing_day BETWEEN 1 AND 31
    AND due_day BETWEEN 1 AND 31
    AND grace_period_days >= 0
  );

ALTER TABLE invoices
  ADD CONSTRAINT invoices_org_number_uq UNIQUE (organization_id, invoice_number),
  ADD CONSTRAINT invoices_valid_dates
  CHECK (due_date >= issue_date),
  ADD CONSTRAINT invoices_nonnegative_totals
  CHECK (
    subtotal >= 0 AND tax_total >= 0
    AND discount_total >= 0 AND total_amount >= 0
  );

ALTER TABLE invoice_items
  ADD CONSTRAINT invoice_items_invoice_line_uq UNIQUE (organization_id, invoice_id, line_number),
  ADD CONSTRAINT invoice_items_positive_quantity
  CHECK (quantity > 0),
  ADD CONSTRAINT invoice_items_nonnegative_amounts
  CHECK (
    unit_amount >= 0 AND line_subtotal >= 0
    AND tax_amount >= 0 AND discount_amount >= 0
    AND line_total >= 0
  );

ALTER TABLE payment_allocations
  ADD CONSTRAINT payment_allocations_positive_amount
  CHECK (amount > 0);

ALTER TABLE payments
  ADD CONSTRAINT payments_positive_amount
  CHECK (amount > 0);

ALTER TABLE payment_attempts
  ADD CONSTRAINT payment_attempts_positive_amount
  CHECK (amount > 0);

ALTER TABLE refunds
  ADD CONSTRAINT refunds_positive_amount
  CHECK (amount > 0);

ALTER TABLE deposit_transactions
  ADD CONSTRAINT deposit_transactions_positive_amount
  CHECK (amount > 0);

ALTER TABLE ledger_entries
  ADD CONSTRAINT ledger_entries_positive_amount
  CHECK (amount > 0);

ALTER TABLE maintenance_requests
  ADD CONSTRAINT maintenance_resolved_after_reported
  CHECK (resolved_at IS NULL OR resolved_at >= reported_at);
~~~

Do not use CHECK constraints to enforce sums across rows or relationships between different tables.

# 4. Identity uniqueness and safe indexing

## 4.1 User email and phone

If storing normalized values in dedicated columns:

~~~sql
CREATE UNIQUE INDEX users_email_normalized_uq
  ON users (email_normalized);

CREATE UNIQUE INDEX users_phone_e164_uq
  ON users (phone_e164);
~~~

If email normalization uses CITEXT, use a normal unique index on the CITEXT column instead. Choose one strategy and document it. Do not create two conflicting normalization policies.

**Important pending registration decision:** If a phone is reserved before the account is verified, define reservation expiry and race handling. Do not weaken unique identity protection to allow arbitrary duplicate unverified accounts. A separate pending-registration table can reserve destination identity with an expiry and a unique partial index.

## 4.2 Sessions and active records

~~~sql
CREATE UNIQUE INDEX sessions_token_hash_uq
  ON sessions (token_hash);

CREATE INDEX sessions_user_expiry_idx
  ON sessions (user_id, expires_at);

CREATE INDEX sessions_active_user_idx
  ON sessions (user_id, expires_at)
  WHERE revoked_at IS NULL;
~~~

## 4.3 Membership and roles

~~~sql
ALTER TABLE organization_members
  ADD CONSTRAINT organization_members_org_user_uq
  UNIQUE (organization_id, user_id),
  ADD CONSTRAINT organization_members_org_id_id_uq
  UNIQUE (organization_id, id);

ALTER TABLE member_roles
  ADD CONSTRAINT member_roles_org_member_role_uq
  UNIQUE (organization_id, organization_member_id, organization_role_id);
~~~

For role grants that can be revoked and re-granted historically, prefer a partial unique index over active grants and retain prior grant rows:

~~~sql
CREATE UNIQUE INDEX member_roles_one_active_grant_uq
  ON member_roles (organization_id, organization_member_id, organization_role_id)
  WHERE revoked_at IS NULL;
~~~

## 4.4 Tenant profile links

If one linked tenant profile per user per organization is the approved model:

~~~sql
CREATE UNIQUE INDEX tenant_profiles_org_user_uq
  ON tenant_profiles (organization_id, user_id)
  WHERE user_id IS NOT NULL;
~~~

## 4.5 Saved listings and provider identifiers

~~~sql
ALTER TABLE saved_listings
  ADD CONSTRAINT saved_listings_user_listing_uq UNIQUE (user_id, listing_id);

CREATE UNIQUE INDEX payment_webhook_events_provider_event_uq
  ON payment_webhook_events (provider, provider_account_key, provider_event_id);

CREATE UNIQUE INDEX payments_provider_payment_uq
  ON payments (provider, provider_account_key, provider_payment_id)
  WHERE provider IS NOT NULL AND provider_payment_id IS NOT NULL;

CREATE UNIQUE INDEX payment_attempts_provider_order_uq
  ON payment_attempts (provider, provider_account_key, provider_order_id)
  WHERE provider_order_id IS NOT NULL;

CREATE UNIQUE INDEX refunds_provider_refund_uq
  ON refunds (provider, provider_account_key, provider_refund_id)
  WHERE provider_refund_id IS NOT NULL;
~~~

Provider account/merchant identity must be included if one provider name can represent multiple merchant accounts.

# 5. Organization-scoped composite foreign keys

Every child row must prove its referenced parent belongs to the same organization. Example:

~~~sql
ALTER TABLE properties
  ADD CONSTRAINT properties_org_id_id_uq
  UNIQUE (organization_id, id);

ALTER TABLE rental_units
  ADD CONSTRAINT rental_units_org_id_id_uq
  UNIQUE (organization_id, id),
  ADD CONSTRAINT rental_units_property_same_org_fk
  FOREIGN KEY (organization_id, property_id)
  REFERENCES properties (organization_id, id)
  ON DELETE RESTRICT;

ALTER TABLE listings
  ADD CONSTRAINT listings_unit_same_org_fk
  FOREIGN KEY (organization_id, rental_unit_id)
  REFERENCES rental_units (organization_id, id)
  ON DELETE RESTRICT;

ALTER TABLE tenant_profiles
  ADD CONSTRAINT tenant_profiles_org_id_id_uq
  UNIQUE (organization_id, id);

ALTER TABLE tenancies
  ADD CONSTRAINT tenancies_unit_same_org_fk
  FOREIGN KEY (organization_id, rental_unit_id)
  REFERENCES rental_units (organization_id, id)
  ON DELETE RESTRICT,
  ADD CONSTRAINT tenancies_primary_tenant_same_org_fk
  FOREIGN KEY (organization_id, primary_tenant_profile_id)
  REFERENCES tenant_profiles (organization_id, id)
  ON DELETE RESTRICT;

ALTER TABLE invoices
  ADD CONSTRAINT invoices_tenancy_same_org_fk
  FOREIGN KEY (organization_id, tenancy_id)
  REFERENCES tenancies (organization_id, id)
  ON DELETE RESTRICT;
~~~

Apply equivalent composite references to:
- buildings → properties;
- floors → buildings and properties (and prove the building belongs to that property);
- unit/property amenities;
- property/unit/listing media;
- listings → units;
- applications/viewings → listing;
- tenant documents/invitations → tenant profiles;
- tenancy occupants and agreements → tenancy and tenant profile;
- rent schedules/versions → tenancy/schedule;
- invoice items/credit notes → invoice;
- payments/allocations/refunds → payment/invoice;
- deposits/transactions → tenancy/deposit;
- expenses → property/unit/category;
- maintenance → property/unit/tenancy/assigned member;
- ledger entries → organization-scoped account and transaction.

A composite FK is not a replacement for authorization. It prevents invalid persisted links even if an application query has a bug.

## 5.1 Property/building/floor consistency

A unit's optional building and floor must belong to the same organization and property. Use composite unique keys and FKs such as:
- buildings UNIQUE (organization_id, property_id, id);
- floors UNIQUE (organization_id, property_id, building_id, id);
- rental_units FOREIGN KEY (organization_id, property_id, building_id) REFERENCES buildings (...);
- rental_units FOREIGN KEY (organization_id, property_id, building_id, floor_id) REFERENCES floors (...).

Nullable optional hierarchy columns need careful FK semantics. A nullable composite FK is not checked when any referencing column is null under default MATCH SIMPLE behavior; validate the allowed combinations with CHECK constraints (for example, floor requires building).

# 6. Primary-owner membership invariant

Requirement: an organization must have exactly one primary owner, and that user must be an active member with the owner role. A normal FK from organizations.primary_owner_id to users.id is not enough.

Recommended approach:
1. Add UNIQUE (organization_id, user_id) to organization_members.
2. Add a dedicated owner role or a boolean owner marker with a clear invariant. Do not let arbitrary custom role assignments impersonate primary ownership.
3. Ensure primary owner membership exists and is active.
4. Perform workspace creation and owner transfer through one transaction.
5. Add a deferred constraint trigger or a dedicated owner-membership relation that can be constrained by composite FK.

One possible structural approach is a dedicated table:

~~~sql
CREATE TABLE organization_primary_owners (
  organization_id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  CONSTRAINT primary_owner_member_fk
    FOREIGN KEY (organization_id, user_id)
    REFERENCES organization_members (organization_id, user_id)
    DEFERRABLE INITIALLY DEFERRED
);
~~~

Then either make this table the sole authoritative owner relation or enforce that organizations.primary_owner_id matches it using a deferred constraint trigger. Avoid maintaining two unsynchronized owner sources.

A deferred constraint trigger can check at transaction commit that:
- exactly one primary-owner row exists (PK guarantees at most one; NOT NULL/parent lifecycle guarantees presence);
- referenced membership is active at commit;
- membership has the dedicated owner designation;
- organization and owner fields agree if duplicated.

**Do not** implement a trigger that only checks on organization insert but misses later membership suspension/revocation or owner change. Test owner transfer and member revocation concurrently.

# 7. Exclusive tenancy overlap constraint

If product approves half-open tenancy intervals [start_date, end_date), use PostgreSQL daterange and an exclusion constraint. Half-open ranges allow one tenancy to end on the same date another begins without overlap.

Example for a table whose statuses reserve occupancy while pending approval is excluded:

~~~sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE tenancies
  ADD CONSTRAINT tenancies_no_exclusive_overlap
  EXCLUDE USING gist (
    rental_unit_id WITH =,
    daterange(start_date, end_date, '[)') WITH &&
  )
  WHERE (status IN ('active', 'notice_period', 'suspended'));
~~~

The predicate is a product decision: whether a confirmed future tenancy reserves the unit, and whether suspended/notice-period tenancies continue to occupy it. If approved reservations must block overlap, include that state or use a separate unit_holds table with its own exclusion constraint.

If organization IDs can collide only across different tenant data partitions, include organization_id in the exclusion key. In a shared database with globally unique unit UUIDs, unit_id is already unique, but including organization_id can make intent clearer.

For unbounded end dates, PostgreSQL daterange(start_date, NULL, '[)') creates an unbounded upper range. Validate end_date > start_date.

Do not deploy this until:
- interval boundary semantics are approved;
- active statuses are mapped correctly;
- existing overlapping records are repaired;
- extension availability is tested;
- concurrent activation tests prove only one transaction succeeds.

# 8. Effective-dated rent schedule versions

Prevent overlapping versions for the same schedule:

~~~sql
ALTER TABLE rent_schedule_versions
  ADD CONSTRAINT rent_versions_no_overlap
  EXCLUDE USING gist (
    rent_schedule_id WITH =,
    daterange(effective_from, effective_to, '[)') WITH &&
  );
~~~

Requires btree_gist. If a schedule supports separate charge categories, include the charge category in the exclusion key. A new version must not rewrite issued invoices.

# 9. Active listing uniqueness

If the approved policy is one public listing per rental unit:

~~~sql
CREATE UNIQUE INDEX listings_one_published_per_unit_uq
  ON listings (organization_id, rental_unit_id)
  WHERE status = 'published';
~~~

If paused listings should still reserve the unit against a second listing, include paused status. If multiple concurrent listings are permitted, do not create this index. Confirm the policy before migration.

# 10. Billing and invoice idempotency

Use a stable billing key that identifies the intended invoice generation event:

~~~sql
ALTER TABLE invoices
  ADD COLUMN billing_key VARCHAR(180);

CREATE UNIQUE INDEX invoices_org_billing_key_uq
  ON invoices (organization_id, billing_key)
  WHERE billing_key IS NOT NULL;
~~~

Example semantic key: tenancy + schedule version + charge category + period start/end + invoice type. The exact string is generated server-side from canonical IDs and period values, not accepted from the client.

Invoice number sequence rows must be locked transactionally:

~~~sql
SELECT next_number
FROM invoice_number_sequences
WHERE organization_id = $1
  AND series_key = $2
  AND financial_year_key = $3
FOR UPDATE;
~~~

Increment and issue invoice in the same transaction. Do not use MAX(invoice_number)+1 or process memory counters.

# 11. Payment allocation and refund aggregate limits

A normal CHECK cannot enforce sum(allocation.amount) <= payment.amount because it spans rows and changes concurrently.

Recommended transaction for allocation:
1. Begin transaction.
2. Lock payment row FOR UPDATE.
3. Lock invoice row FOR UPDATE.
4. Verify payment is confirmed and currency matches.
5. Compute active allocation total and invoice outstanding balance from canonical facts/credits.
6. Reject if allocation exceeds either remaining payment amount or invoice outstanding.
7. Insert allocation and ledger effects.
8. Commit.

All allocation paths must lock in a consistent order (for example, payment then invoice sorted by ID) to reduce deadlocks. Retry serialization/deadlock failures safely with the same idempotency key.

Refund transaction:
1. Lock payment row FOR UPDATE.
2. Sum successful refunds and in-flight refund reservations.
3. Reject amount above refundable amount.
4. Insert refund request/reservation with idempotency key.
5. Commit before provider network call.
6. Submit/lookup with provider idempotency support.
7. Confirm via verified webhook or trusted provider lookup.
8. Post balanced accounting compensation and update reservation atomically.

Do not count a failed refund as refunded value; do reserve in-flight value to prevent concurrent over-refund.

# 12. Security deposit aggregate limits

For each deposit, lock the security_deposits row before recording receipt, deduction, refund, or adjustment. Derive held balance from immutable deposit_transactions and enforce:
- total valid receipts do not exceed approved expected amount unless an explicit top-up is recorded;
- cumulative refunds + approved deductions do not exceed received funds;
- reversal references a prior transaction and cannot be applied twice;
- transaction currency equals deposit currency.

If a projection is maintained, update it in the same transaction and run reconciliation against the append-only transaction ledger.

# 13. Balanced ledger enforcement

A row-level CHECK cannot enforce that all entries in a posted transaction balance per currency.

Recommended posting procedure:
1. Insert ledger transaction in draft.
2. Insert debit/credit entries.
3. Lock parent ledger transaction.
4. Verify at least two entries and SUM(debit) = SUM(credit) per currency.
5. Verify all accounts and dimensions belong to the same organization.
6. Change draft → posted and set posted_at.
7. Prevent updates/deletes to entries of posted transactions.

Use a deferred constraint trigger or a controlled database posting function to ensure no transaction commits in posted state without balanced entries. If trigger-based, handle multi-row inserts and validate at transaction commit. Add a trigger to reject update/delete of posted ledger entries except through a controlled reversal/maintenance procedure.

Reversal creates a new balanced journal with opposite entries and reversal_of_id; never edit the original posted journal.

# 14. Immutable financial and audit records

Use database privileges and/or triggers:
- Issued invoice and invoice item values cannot be edited or deleted.
- Executed agreement versions cannot be edited or deleted.
- Posted ledger transactions/entries cannot be edited or deleted.
- Captured payment evidence cannot be destructively overwritten.
- Successful refund/deposit transactions cannot be deleted.
- Audit log rows are append-only for normal application roles.

Corrections use explicit credit notes, adjustments, reversals, and new events.

Example trigger design should be written after exact table names and service role permissions are frozen; avoid broad triggers that block legitimate draft editing.

# 15. Cross-table consistency beyond composite FKs

Additional guards:
- A floor must belong to the same building and property referenced by a unit.
- A maintenance unit must belong to the maintenance property.
- A tenancy unit and primary tenant profile must belong to the same organization.
- An invoice tenant/tenancy relationship must be consistent.
- A payment allocation invoice and payment must share organization and currency.
- A deposit must belong to the same tenancy as any linked transaction/payment allocation policy.
- A ledger entry account, journal, property and tenancy must share organization.
- A property assignment member must be active in that organization.
- A listing can publish only if its organization is active and the unit is eligible; application transition service must enforce this because eligibility spans records.

Use composite FKs where possible. For complex cross-table business guards, use transaction-safe domain commands and targeted triggers only when they add real integrity beyond application logic.

## 15.1 Offline payment submission integrity — ADR-020

The pending aggregate is `offline_payment_submissions`; it is not a payment.

Required constraints and transaction guards:
- Composite FKs bind submission organization, tenant profile, tenancy and property to the same organization.
- `amount > 0`; currency is supported; method/source/status are approved enum values.
- Submitter/confirmer/rejecter reference valid organization memberships; active membership and permission are rechecked at command time.
- Status checks require confirmation actor/time when confirmed and rejection actor/time/reason when rejected.
- `payments.offline_payment_submission_id` is nullable, unique and FK-bound to the same organization. One confirmed payment per submission maximum.
- Confirmed submission must have exactly one payment after the transaction commits; enforce with a deferred constraint trigger or transaction-safe application invariant plus reconciliation test. Pending/rejected/cancelled submissions cannot link a payment.
- Owner-direct method/source must agree with linked submission; do not fabricate provider identity.
- Idempotency uniqueness follows shared organization/command/identity scope; same key with different payload conflicts.
- Duplicate normalized references trigger review; do not add a global unique constraint until Finance approves reference scope and override policy.
- Submission facts/events are append-only; confirmation serializes on submission and invoice/payment balances.
- Pending submissions are excluded from payment lists, invoice balances, receipts and ledger postings.
- PostgreSQL tests use independent connections and real locks.

# 16. Row-Level Security (optional defense in depth)

RLS can reduce accidental cross-organization reads, but it must be introduced carefully with connection pooling and Prisma transaction-local context.

Illustrative pattern:

~~~sql
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties FORCE ROW LEVEL SECURITY;

CREATE POLICY properties_org_scope
ON properties
USING (
  organization_id =
  NULLIF(current_setting('app.current_organization_id', true), '')::uuid
)
WITH CHECK (
  organization_id =
  NULLIF(current_setting('app.current_organization_id', true), '')::uuid
);
~~~

If used:
- Set organization context with SET LOCAL inside the same transaction/connection for every scoped operation.
- Never use session-level SET with pooled connections unless reset is guaranteed.
- Use a separate, audited platform-admin access path.
- Ensure worker jobs set trusted organization context.
- Test missing context (should deny), stale pooled connections, rollback, and cross-org requests.
- Do not assume RLS protects tables that do not have policies.
- Keep application-level authorization and organization-scoped repository methods.

RLS is optional for initial delivery; if chosen, it must be part of M0/M2 design and test coverage, not added casually after launch.

# 17. Concurrency and transaction test matrix

| Invariant | Concurrent test |
|---|---|
| Unique phone/email | Two registrations race for same canonical identity; only one reservation/account wins |
| Primary owner | Concurrent transfer and membership revocation cannot leave zero/two owners |
| Unit tenancy | Two active tenancy commands overlap same unit; only one commits |
| Rent schedule | Two overlapping effective versions; only one commits |
| Listing | Two publish commands for same unit; policy limit enforced |
| Invoice generation | Two worker executions for same billing key; exactly one invoice |
| Invoice numbering | Concurrent issue requests get distinct sequential identifiers |
| Payment allocation | Two allocations race against same remaining payment/invoice balance; no over-allocation |
| Refund | Two refund requests race; combined successful/in-flight amount cannot exceed refundable amount |
| Deposit | Concurrent deduction/refund cannot create negative held balance |
| Ledger | Attempt to post unbalanced journal fails at commit |
| Webhook | Duplicate/out-of-order event is processed once and cannot downgrade captured state |
| Idempotency | Same key/same payload returns same result; same key/different payload conflicts |

Run tests against PostgreSQL, not SQLite substitutes. Use separate connections and synchronization barriers so the race is real.

# 18. Migration and rollout safety

- Create constraints as NOT VALID where PostgreSQL supports it for suitable CHECK/FK constraints, repair historical data, then VALIDATE CONSTRAINT.
- For large tables, consider CREATE INDEX CONCURRENTLY in a non-transactional migration step; Prisma migration transaction behavior must be checked.
- Use expand-and-contract for renames/type changes:
  1. add new nullable column;
  2. deploy dual-write/read compatibility;
  3. backfill in bounded batches;
  4. validate data;
  5. add constraints/indexes;
  6. switch reads;
  7. stop old writes;
  8. drop old column in a later release.
- Never edit an already-applied migration.
- Back up and test restore before risky production migrations.
- Run schema drift checks and migration status checks in CI.
- Use a dedicated migration job, not every web/worker replica.

# 19. Constraint implementation acceptance

Before production:
- Every critical business invariant has a named enforcement mechanism.
- All composite FKs prevent cross-organization references.
- Owner membership is transaction-safe.
- Tenancy/rent effective intervals reject overlap under concurrency.
- Invoice generation and numbering are idempotent.
- Allocation/refund/deposit aggregate limits are race-safe.
- Posted ledger entries are balanced and immutable.
- Provider events and payment IDs are deduplicated.
- RLS (if enabled) is tested with pooled connections and worker jobs.
- All SQL has clean-install and upgrade-path tests.
- Monitoring alerts on constraint violations and reconciliation exceptions.

# 20. Related documents

- [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md)
- [DATABASE-MIGRATIONS.md](DATABASE-MIGRATIONS.md)
- [ERD.md](ERD.md)
- [BUSINESS-RULES.md](BUSINESS-RULES.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [FINANCIAL-DOMAIN.md](FINANCIAL-DOMAIN.md)
- [PAYMENT-FLOWS.md](PAYMENT-FLOWS.md)
- [SECURITY.md](SECURITY.md)


---

# 21. Canonical schema alignment and required constraints

This section reconciles the SQL examples above with the current field-level contract in `DATABASE-SCHEMA.md`. It supersedes older generic examples wherever a column name or provider scope differs. It remains a proposed specification until the final schema decisions are approved and migrations are tested.

## 21.1 Exact field names and optional values

Use the current schema names as the naming baseline:

- User identity: `users.email` and `users.email_normalized` are required at registration and persistence; `users.phone_e164` is also required. Verification timestamps remain nullable until challenges are consumed. Enforce unique normalized email and canonical phone.
- Organization membership: `organization_members(organization_id, user_id)` is unique, and `(organization_id, id)` is a composite candidate key for child references.
- Invoice idempotency: `invoices.billing_key` is nullable for historical/manual records and unique within an organization when present.
- Payment provider identity includes `provider`, `provider_account_key`, and the provider's external identifier. Never assume a provider name alone identifies one merchant account.
- Payment allocations persist `currency`; enforce equality with both payment and invoice through composite keys or a transaction-safe domain command.
- Refund provider identity includes provider and merchant-account scope, and refund request idempotency is scoped by organization.
- Deposit corrections are append-only rows linked by `reversal_of_transaction_id`.
- Ledger entries use one positive `amount`, one `entry_side`, and one `currency`; do not introduce parallel debit/credit amount columns.

## 21.2 Canonical uniqueness indexes

~~~sql
-- Email is optional; phone is the required login identity.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_normalized_uq
  ON users (email_normalized);

CREATE UNIQUE INDEX IF NOT EXISTS users_phone_e164_uq
  ON users (phone_e164);

-- One invoice number and one generated billing event per organization.
CREATE UNIQUE INDEX IF NOT EXISTS invoices_org_billing_key_uq
  ON invoices (organization_id, billing_key)
  WHERE billing_key IS NOT NULL;

-- Provider IDs are unique only inside a provider merchant/account namespace.
CREATE UNIQUE INDEX IF NOT EXISTS payment_attempts_provider_order_uq
  ON payment_attempts (provider, provider_account_key, provider_order_id)
  WHERE provider_order_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS payments_provider_payment_uq
  ON payments (provider, provider_account_key, provider_payment_id)
  WHERE provider IS NOT NULL AND provider_payment_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS refunds_provider_refund_uq
  ON refunds (provider, provider_account_key, provider_refund_id)
  WHERE provider_refund_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS refunds_org_idempotency_uq
  ON refunds (organization_id, idempotency_key);

CREATE UNIQUE INDEX IF NOT EXISTS notification_delivery_attempts_number_uq
  ON notification_delivery_attempts (notification_delivery_id, attempt_number);

CREATE INDEX IF NOT EXISTS notification_delivery_attempts_provider_message_idx
  ON notification_delivery_attempts (provider, provider_account_key, provider_message_id)
  WHERE provider_message_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ledger_transactions_org_idempotency_uq
  ON ledger_transactions (organization_id, idempotency_key);
~~~

Do not create duplicate indexes under different names if an equivalent unique constraint already exists. Confirm Prisma-generated names and PostgreSQL catalog state before applying.

## 21.3 Composite foreign-key pattern catalogue

The following is a required pattern catalogue, not a claim that every relation already exists as SQL. Each referenced parent must expose the matching UNIQUE key. All composite FKs should use `ON DELETE RESTRICT` for business-history records unless a narrowly reviewed exception is documented.

~~~sql
-- Listings, applications and viewings stay within one organization.
ALTER TABLE listings
  ADD CONSTRAINT listings_org_id_id_uq UNIQUE (organization_id, id);

ALTER TABLE rental_applications
  ADD CONSTRAINT applications_listing_same_org_fk
  FOREIGN KEY (organization_id, listing_id)
  REFERENCES listings (organization_id, id) ON DELETE RESTRICT;

ALTER TABLE property_viewings
  ADD CONSTRAINT viewings_listing_same_org_fk
  FOREIGN KEY (organization_id, listing_id)
  REFERENCES listings (organization_id, id) ON DELETE RESTRICT;

-- Tenancy-linked billing cannot point at another organization's tenancy.
ALTER TABLE tenancies
  ADD CONSTRAINT tenancies_org_id_id_uq UNIQUE (organization_id, id);

ALTER TABLE invoices
  ADD CONSTRAINT invoices_org_id_id_uq UNIQUE (organization_id, id);

ALTER TABLE invoice_items
  ADD CONSTRAINT invoice_items_invoice_same_org_fk
  FOREIGN KEY (organization_id, invoice_id)
  REFERENCES invoices (organization_id, id) ON DELETE RESTRICT;

-- Payment allocations must bind to payment and invoice in the same tenant.
ALTER TABLE payments
  ADD CONSTRAINT payments_org_id_id_uq UNIQUE (organization_id, id);

ALTER TABLE payment_allocations
  ADD CONSTRAINT allocations_payment_same_org_fk
  FOREIGN KEY (organization_id, payment_id)
  REFERENCES payments (organization_id, id) ON DELETE RESTRICT,
  ADD CONSTRAINT allocations_invoice_same_org_fk
  FOREIGN KEY (organization_id, invoice_id)
  REFERENCES invoices (organization_id, id) ON DELETE RESTRICT;

-- A ledger line's account and parent journal must be in the same organization.
ALTER TABLE ledger_transactions
  ADD CONSTRAINT ledger_transactions_org_id_id_uq UNIQUE (organization_id, id);

ALTER TABLE accounts
  ADD CONSTRAINT accounts_org_id_id_uq UNIQUE (organization_id, id);

ALTER TABLE ledger_entries
  ADD CONSTRAINT ledger_entries_journal_same_org_fk
  FOREIGN KEY (organization_id, ledger_transaction_id)
  REFERENCES ledger_transactions (organization_id, id) ON DELETE RESTRICT,
  ADD CONSTRAINT ledger_entries_account_same_org_fk
  FOREIGN KEY (organization_id, account_id)
  REFERENCES accounts (organization_id, id) ON DELETE RESTRICT;
~~~

Extend the same pattern to:
- `rent_schedules → tenancies`, `rent_schedule_versions → rent_schedules`;
- `credit_notes → invoices`, `credit_note_items → credit_notes`;
- `payment_attempts → invoices` when the single-invoice mode is selected;
- `refunds → payments`, `payment_attempt_allocations → payment_attempts and invoices`;
- `security_deposits → tenancies`, `deposit_transactions → security_deposits`;
- `gateway_settlement_items → gateway_settlements` and their matched payment/refund facts;
- `expenses → properties/units`, `maintenance_requests → properties/units/tenancies`;
- `notification_deliveries → notifications`, `member_roles → organization_members and organization_roles`;
- `property_assignments → organization_members and properties`.

Where a table carries both organization_id and a parent ID, add a parent candidate key UNIQUE (organization_id, id) before the composite FK. Where it references two related parents (such as a unit and property), use a multi-column composite FK or a trigger to prove the parent-child hierarchy; independent FKs alone do not prove that the selected unit belongs to the selected property.

## 21.4 Cross-column and row-local guards

The following checks should be represented in SQL after final enum names are frozen:

~~~sql
ALTER TABLE tenancies
  ADD CONSTRAINT tenancies_valid_date_range
  CHECK (end_date IS NULL OR end_date > start_date);

ALTER TABLE rent_schedule_versions
  ADD CONSTRAINT rent_versions_valid_range
  CHECK (effective_to IS NULL OR effective_to > effective_from),
  ADD CONSTRAINT rent_versions_valid_days
  CHECK (billing_day BETWEEN 1 AND 31 AND due_day BETWEEN 1 AND 31
         AND grace_period_days >= 0);

ALTER TABLE invoices
  ADD CONSTRAINT invoices_valid_billing_period
  CHECK (billing_period_end IS NULL OR billing_period_start IS NULL
         OR billing_period_end >= billing_period_start);

ALTER TABLE invoice_items
  ADD CONSTRAINT invoice_items_positive_quantity
  CHECK (quantity > 0),
  ADD CONSTRAINT invoice_items_nonnegative_values
  CHECK (unit_amount >= 0 AND line_subtotal >= 0 AND tax_amount >= 0
         AND discount_amount >= 0 AND line_total >= 0);

~~~

A PostgreSQL CHECK passes when its expression evaluates to NULL. Use NOT NULL separately for required columns and explicit `IS NULL OR ...` for nullable columns. Row-local CHECK constraints must not attempt cross-table sums.

## 21.5 Provider identity and webhook inbox

The unique event identity is `(provider, provider_account_key, provider_event_id)`. Add a CHECK that `signature_verified` is true only after cryptographic verification has actually succeeded; do not accept this flag from a public client. Webhook rows must be inserted durably before asynchronous processing. A duplicate event returns the existing inbox record and must not repeat side effects.

Provider order/payment/refund IDs must be scoped by merchant account. A null provider account key should be disallowed for provider-backed records once a real merchant account is configured; historical/manual rows may keep provider fields null. Use CHECK constraints for all-or-none provider identity groups where appropriate.

## 21.6 Financial aggregate concurrency contract

Never implement allocation, refund, or deposit caps as a read-then-write sequence without locking. Every command must:
1. Start a database transaction.
2. Lock the aggregate parent row with `SELECT ... FOR UPDATE`.
3. Lock related invoice/payment/deposit rows in a documented stable order.
4. Recompute available amount from canonical immutable/valid facts, including in-flight reservations where relevant.
5. Insert the allocation/refund/deposit movement and ledger/outbox records atomically.
6. Commit before calling an external provider; never hold a database lock across network I/O.
7. Use an idempotency key and retry deadlock/serialization failures without creating a second business operation.

For allocations, lock payment first and then invoice rows ordered by ID; all services and workers must use the same lock order. For refunds, lock payment and reserve the in-flight amount before provider submission. For deposits, lock the deposit aggregate row. A failed provider refund releases its reservation only through a verified terminal failure transition.

## 21.7 Ledger, reversal and immutability rules

- Ledger journal `reversal_of_id` must reference a journal in the same organization. Add a composite self-FK and a unique partial index on `(organization_id, reversal_of_id)` if only one full reversal is allowed. If partial/multiple reversals are allowed, model explicit reversal allocations instead.
- Deposit `reversal_of_transaction_id` must reference a transaction in the same organization and the same deposit. A unique partial index prevents reversal of the same movement twice.
- Posted journal entries are immutable. A deferred commit-time validation (or controlled posting procedure) must require at least two entries and equal debit/credit totals per currency.
- Issued invoices, issued credit notes, executed agreements, successful payment/refund evidence, posted journals and audit rows are append-only for ordinary application roles. Corrections are new facts, not destructive edits.
- A source/idempotency uniqueness key must have a clearly documented scope; do not rely on polymorphic source IDs without a unique type + ID + organization tuple.

## 21.8 Primary owner and tenant date overlap remain policy-gated

The primary owner must be exactly one active organization member with a non-revoked owner grant. The current organization and membership schema needs one canonical representation: either a single authoritative primary-owner relation with a composite FK to membership plus deferred checks, or an owner marker on membership with a unique partial index. Do not maintain an independently mutable owner ID and owner membership flag without a synchronization constraint.

The tenancy exclusion constraint is gated by the unresolved half-open/inclusive date decision and occupancy states in `STATE-MACHINES.md`. Use a PostgreSQL `daterange` exclusion only after the exact interval convention and reserving statuses are approved. Do not silently decide whether notice-period/suspended/future-confirmed tenancies reserve a unit.

## 21.9 Enum and controlled-vocabulary integrity

- Every PostgreSQL enum column must reference a type defined in DATABASE-SCHEMA.md §4.
- Every enum value must have one canonical owner and a state/classification contract in STATE-MACHINES.md or the owning domain document.
- No column may reference an undefined custom type. Do not infer a type from a suffix such as `_status`; inspect its owning lifecycle.
- Reused generic `record_status` is limited to simple active/archive semantics; do not use it for business workflows.
- Controlled strings such as `signer_type`, `proration_method`, `adjustment_type`, `document_type`, source/reference types, provider keys and event keys require an owning allow-list/catalogue before accepting writes.
- Provider raw status strings are normalized by the adapter; never add provider-specific raw values directly to domain enums.
- Enum additions/renames/removals require an expand-and-contract migration plan and compatibility review for deployed application versions.
- Removing or renaming an enum value is not a routine cleanup: inventory persisted rows, readers, events, jobs, backups and rollback behavior first.
- Tests must cover valid values, invalid values, transition guards and backward-compatible migration behavior.
- Keep optional or decision-gated enum types out of generated migrations until their owning feature decision is approved.

## 21.10 Migration verification checklist

- [ ] Schema column names and enum labels match the current `DATABASE-SCHEMA.md`.
- [ ] No duplicate unique index is created when a unique constraint already supplies the index.
- [ ] Required normalized email and optional provider identifiers use the correct uniqueness strategy.
- [ ] Provider IDs include merchant-account scope.
- [ ] Every tenant-owned child relation has a same-organization composite FK or documented alternative.
- [ ] Hierarchical property/building/floor/unit consistency is enforced.
- [ ] Payment allocations carry currency and cannot exceed payment/invoice balance under concurrency.
- [ ] Refund reservations prevent simultaneous over-refund.
- [ ] Deposit reversal references are same-deposit and single-use.
- [ ] Journal posting is balanced, per-currency, and immutable.
- [ ] All exclusion constraints are gated by approved policy decisions.
- [ ] Clean install, upgrade, invalid-data, and two-connection race tests pass on supported PostgreSQL.

## 21.11 SaaS subscription integrity requirements

These are proposed constraints for the subscription domain. Final SQL/index predicates must be generated only after the plan version, current-subscription and usage policies are approved.

### Plan catalogue and immutable versions
- `subscription_plan_versions` must have a unique `(subscription_plan_id, version_number)` identity.
- A subscription must reference one exact immutable plan version; use a composite FK where the parent key is `(subscription_plan_id, plan_version_id)` or a direct FK to a globally unique version ID plus a consistency constraint.
- `plan_entitlements` must reference the immutable plan version, not a mutable plan identity alone, when entitlements are versioned.
- Published plan versions must not be updated in place by ordinary application roles. Enforce immutability through repository permissions/database role policy and audit publication; create a new version for changed terms.
- Prevent overlapping effective catalogue versions for the same plan only after Product defines effective-time boundaries and whether multiple sales channels may overlap.

### Subscription identity and lifecycle
- Enforce organization/plan-version relationship with same-organization composite keys.
- Enforce the approved one-current-subscription rule with a partial unique index over selected current statuses only after Product approves the exact status set and whether a replacement may overlap a cancel-at-period-end subscription.
- Keep historical subscriptions; do not make `organization_id` globally unique across all subscription history.
- A scheduled plan change must reference the source subscription/version and target immutable plan version. Add uniqueness preventing two active scheduled changes for the same subscription/effective boundary unless an ordered queue is approved.
- Do not combine subscription, invoice, payment, refund and entitlement states in one DB enum/status field.

### Subscription invoices, payments and refunds
- Unique subscription invoice identity by subscription + billing-period/charge identity; `(period_start, period_end)` alone may be insufficient if proration, add-ons or corrections are supported.
- Subscription invoice items must reference their parent invoice and preserve currency/price/quantity snapshots.
- Subscription payment attempts and confirmed payments must reference a subscription invoice through a domain-specific FK. Do not accept an untyped polymorphic `payable_id` that can reference a rental invoice.
- Provider order/payment/refund identity uniqueness must include provider account/merchant and financial product/domain scope.
- Subscription refund reservations must not exceed confirmed refundable subscription payment value under concurrency.
- Subscription journal source identity must be unique and separate from rental payment/allocation source identities.

### Usage and quota integrity
- Usage event ID and source-event/entitlement identity must be deduplicated at the documented scope.
- Usage counters must include organization, entitlement key, period/window identity and unit; unique key must match that complete scope.
- Quota reservation quantity must be positive and bounded; reservations must be consumed/released exactly once.
- A resource create transaction must atomically reserve/check the quota or use an equivalent concurrency-safe conditional update.
- A projection counter is rebuildable and must not become an independent editable source of truth.

### Verification required
- Two subscriptions cannot violate the approved one-current policy under concurrent creation/change.
- Two concurrent renewal workers cannot create duplicate invoices or attempts for the same billing identity.
- Two simultaneous quota reservations cannot exceed a hard limit.
- Duplicate usage events cannot inflate counters.
- Subscription provider events cannot finalize a rental payment or allocate to a rent invoice.
- Two refund commands cannot reserve more than the refundable subscription payment amount.
- A published plan version cannot be mutated through normal application/database roles.

All exact index predicates, FK column lists, effective-date exclusion logic and status sets must be written into the migration only after the corresponding decisions are approved. This section is a target integrity contract, not deployed SQL.

## 21.12 Support case integrity requirements

The detailed model is `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md`. These requirements are mandatory for any support persistence migration.

### Candidate keys, foreign keys and indexes

~~~sql
ALTER TABLE support_tickets
  ADD CONSTRAINT support_tickets_org_id_id_uq UNIQUE (organization_id, id);

ALTER TABLE support_messages
  ADD CONSTRAINT support_messages_case_id_id_uq UNIQUE (support_ticket_id, id);

ALTER TABLE support_case_events
  ADD CONSTRAINT support_case_events_ticket_sequence_uq
  UNIQUE (support_ticket_id, sequence_no);

ALTER TABLE support_case_evidence
  ADD CONSTRAINT support_evidence_message_same_case_fk
  FOREIGN KEY (support_ticket_id, support_message_id)
  REFERENCES support_messages (support_ticket_id, id)
  ON DELETE RESTRICT;

CREATE UNIQUE INDEX support_assignments_one_active_per_case_uq
  ON support_assignments (support_ticket_id)
  WHERE ended_at IS NULL;

CREATE INDEX support_tickets_requester_created_idx
  ON support_tickets (requester_user_id, created_at DESC, id DESC);

CREATE INDEX support_messages_case_visibility_created_idx
  ON support_messages (support_ticket_id, visibility, created_at, id);
~~~

The nullable organization context on a ticket must not be used in a composite link FK. Every typed business-link table requires non-null organization_id and composite FKs to both the ticket and exact target `(organization_id,id)`. Add the parent candidate key before the FK. Do not replace these with a string type + UUID polymorphic reference.

### Row-local checks and actor consistency

- Priority is one of P0–P4; size is positive and bounded; checksum is 64 lowercase hexadecimal characters.
- `expires_at > starts_at` for grants; `due_at >= started_at` for internal SLA.
- Redaction timestamp requires redactor and reason.
- Quarantine state requires quarantine timestamp; clean state is only set by trusted scan completion.
- Human message author requires a user; platform-agent action references the active platform grant and same principal; customer author must equal ticket requester.
- System actor has no human user/grant and may emit only allow-listed system events.
- Evidence message FK must prove the message belongs to the same case.
- Ticket received time is immutable. Closed/resolved timestamps must match allowed lifecycle transitions.

### Append-only and delete restrictions

- Ordinary application DB roles cannot UPDATE/DELETE support messages, case events, assignment history or SLA/statutory clock events.
- Redaction is a separate command with actor/reason/time and immutable event evidence; it does not erase held evidence.
- All history/evidence child FKs use RESTRICT, not cascade.
- Ticket state transition and event insert are one transaction.
- Assignment handoff closes old row, creates new row and appends event atomically.
- Evidence is not downloadable until clean scan and current authorization.
- A support link never authorizes target reads.

### Concurrency requirements

Lock ticket row or use versioned compare-and-swap for create/reply/assign/resolve/close/reopen. Allocate per-case event sequence under the same serialization boundary. A partial unique active-assignment index prevents two current owners. Use idempotency for case create/reply and unique command/event identity for retries. Never hold DB locks while calling storage, mail or other external providers.

### Clock integrity

Internal SLA events can pause/resume only under approved internal policy and must preserve prior target/policy version. Statutory grievance due dates require a counsel-approved instrument/version/applicability record. No internal status, queue pause or support task can pause or reset a statutory clock. Corrections append new calculation evidence and retain old due dates.

Where one legal obligation creates more than one clock, persist separate `support_statutory_clock_instances` with a typed `clock_kind`, trigger event, immutable trigger time, due instant, policy/calculation version and completion evidence. A clock instance must reference exactly one parent: `support_statutory_grievances` OR `support_intermediary_order_responses`; enforce with a CHECK and composite event-to-clock FK so a clock/event cannot be attached to a different grievance/order. Do not create a synthetic support ticket/grievance for a Rule 3(1)(d) order received without a user complaint. A 24-hour acknowledgement, seven-day resolution, eligible 36-hour removal, eligible two-hour individual-content action and validated three-hour Rule 3(1)(d) legal-order action are distinct clock instances; none may overwrite or stand in for another. A 36-hour or two-hour instance cannot be created unless the counsel-approved content classification and statutory inclusion/exclusion evidence are present. A three-hour instance requires a validated `support_intermediary_order_responses` parent, authority evidence, exact instrument and actual-knowledge receipt evidence. Keep trigger/due/policy facts immutable; use append-only correction events and superseding calculations. For a Rule 3(1)(d) written Government/agency intimation, require written delegation and the applicable officer-rank proof: Joint Secretary/equivalent or Director/equivalent where no Joint Secretary-rank officer is appointed; police-administration intimation requires an especially authorised officer not below DIG rank. Require statutory basis, nature of unlawful act and exact URL/identifier/location before a three-hour instance can be created. Rule 3(2)(a)(ii) order/notice/direction acknowledgement is recorded as its own event on the same order aggregate where applicable; that clause has no numeric acknowledgement period, so do not assign a fabricated `due_at`. Rule 3A(6) appeals must retain a digital ODR case reference and the entire filing-to-decision digital path.

For `support_statutory_preservations`, enforce `preserve_until >= removed_or_disabled_at + INTERVAL '180 days'` for Rule 3(1)(g) records, unless a reviewed legal-policy version establishes a longer period; no application role may shorten an active preservation. A preservation row must link to the correct statutory grievance, validated intermediary order response or an approved source event; its source and content-version evidence must be immutable. Release requires a separately authorised event, reason and proof that the minimum/lawful extended period and any other legal holds are satisfied. A GAC appeal and order must link to the correct statutory grievance; appeal/order/compliance updates never overwrite the original grievance clock, acknowledgement, action or redressal facts.

### Required PostgreSQL tests

- cross-org typed link insert fails;
- evidence cannot reference a message from another case;
- duplicate case sequence fails;
- concurrent assignment leaves one active assignment;
- concurrent case/reply idempotency creates one durable result;
- unauthorized requester cannot read another case;
- internal note excluded from requester query;
- revoked/expired support grant blocks next linked-resource access;
- case state and event history roll back together;
- legal hold prevents evidence deletion;
- Rule 3(1)(g) preservation cannot be shortened below the 180-day minimum or an evidenced longer lawful hold;
- a Rule 3(1)(d) three-hour clock cannot be created without validated order authority and actual-knowledge evidence;
- GAC appeal/order records cannot change or delete the original grievance clock/outcome;
- internal SLA pause cannot mutate statutory clock.

These are target constraints and tests, not deployed SQL.

## 21.13 Notification delivery attempt integrity

`notification_deliveries` is the current per-recipient/channel delivery projection; `notification_delivery_attempts` is the per-provider-request history.

- Every outbound provider request has one attempt row inserted before network I/O, with a unique `(notification_delivery_id, attempt_number)`.
- The row begins as `started` and is finalized once as `accepted`, `rejected_retryable`, `rejected_terminal` or `unknown`. A finalized attempt is immutable; a retry creates a new attempt number.
- If a worker lease expires while an attempt is `started`, reconcile the provider using the same delivery/provider identity. If the result cannot be established, finalize that attempt as `unknown` before any retry decision.
- Keep `notification_deliveries.attempt_count` as a rebuildable/current count, not the only attempt history.
- Provider callback events are durably deduplicated through the approved inbox source/event identity. They may advance the delivery projection (for example, `sent` to `delivered` or `failed_terminal`) but must not rewrite the original request-attempt outcome.
- Provider message IDs are unique/indexed only within provider/account scope where the provider guarantees uniqueness. Never assume global uniqueness.
- Do not store raw provider payloads, OTP values, session credentials, full message bodies or unmasked destinations in attempt rows.
- Deleting a delivery must not cascade-delete required attempt evidence. Apply the same approved notification delivery metadata retention/hold policy to attempts.

Required tests: duplicate attempt number rejected; retries create distinct attempt rows; worker crash after provider acceptance is reconciled without erasing the first attempt; callback replay is idempotent; revoked recipient eligibility blocks a later send; and delivery state agrees with the normalized callback outcome.
## 21.14 Related documents and next implementation work

- [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md)
- [DATABASE-MIGRATIONS.md](DATABASE-MIGRATIONS.md)
- [ERD.md](ERD.md)
- [BUSINESS-RULES.md](BUSINESS-RULES.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [FINANCIAL-DOMAIN.md](FINANCIAL-DOMAIN.md)
- [PAYMENT-FLOWS.md](PAYMENT-FLOWS.md)
- [TESTING.md](TESTING.md)

**Next recommended work:** reconcile this contract with final product decisions, then create Prisma models and reviewed PostgreSQL migrations. Do not treat proposed SQL as deployed constraints.
