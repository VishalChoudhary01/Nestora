
# Nestora — PostgreSQL Database Schema Specification

**Status:** Proposed schema baseline for engineering review  
**Database:** PostgreSQL · **ORM:** Prisma · **Language:** TypeScript strict  
**Architecture:** Modular monolith · **Initial market:** India · **Default currency:** INR

> This is the target logical/physical schema specification, not an implemented Prisma schema or applied migration. Finalize each model against the approved business decisions, then generate and review PostgreSQL SQL. Do not run production migrations directly from this document.

---

# 1. Design principles

1. PostgreSQL is the source of truth for durable business and financial records.
2. Prisma is the primary ORM and migration tool. Custom SQL is allowed for PostgreSQL features Prisma cannot express.
3. Use UUID primary keys for durable domain records.
4. Use PascalCase Prisma models and snake_case PostgreSQL tables/columns via mappings.
5. Use TIMESTAMPTZ(3) for instants and DATE for rental/billing calendar dates.
6. Use NUMERIC for money; never REAL or DOUBLE PRECISION.
7. Serialize money in API contracts as decimal strings or integer minor units, never JavaScript floating-point values.
8. Every organization-owned record must carry organization_id or have a rigorously validated ownership path.
9. Use composite foreign keys to prevent cross-organization references.
10. Keep platform administration separate from organization membership and roles.
11. Keep status dimensions separate: record lifecycle, occupancy, availability, listing state, payment attempt, collection, settlement, and message delivery.
12. Preserve tenancy, legal, audit, and financial history. Prefer archive, reversal, credit, and adjustment over destructive deletion.
13. Store storage keys and metadata, not arbitrary public URLs.
14. Never store raw OTPs, raw session tokens, card data, bank credentials, or provider secrets.
15. Add indexes from real query patterns and verify with representative PostgreSQL query plans.

# 2. PostgreSQL conventions

## 2.1 Common types and mappings

| Concern | PostgreSQL convention | Prisma mapping |
|---|---|---|
| Primary key | UUID | String @db.Uuid |
| Organization ID | UUID | String @db.Uuid |
| Creation/update instants | TIMESTAMPTZ(3) | DateTime @db.Timestamptz(3) |
| Rental/billing calendar date | DATE | DateTime @db.Date |
| Money | NUMERIC(19,4) proposed | Decimal @db.Decimal(19,4) |
| Currency | CHAR(3) | String @db.Char(3) |
| Phone | VARCHAR(16), E.164 | String @db.VarChar(16) |
| Email | VARCHAR(320), normalized | String @db.VarChar(320) |
| Structured metadata | JSONB | Json @db.JsonB |
| IP address | INET | String @db.Inet |
| File size | BIGINT | BigInt |
| Version | INTEGER | Int |

### Money scale decision

Proposed default is NUMERIC(19,4) for stored amounts and intermediate calculations, with currency-specific display/settlement precision handled by a centralized money policy. INR ordinary collection is represented to two decimal places, but calculation precision and rounding must be explicit.

**Decision required:** confirm NUMERIC(19,2) for an INR-only first release versus NUMERIC(19,4) for calculation headroom and future currencies. Do not mix scales between tables.

### Contact normalization

- Phone is normalized to E.164 before persistence. Store it as text, never numeric.
- The registration UI may default to India (+91), but the schema should not assume every valid number starts with +91.
- Normalize email with a documented policy. Do not globally strip plus-tags or dots.
- Use either a reviewed case-insensitive strategy such as CITEXT or a stored normalized email column with a unique index.
- A supplied phone is not a verified phone.

### Timestamp and date semantics

- Store instants in UTC using TIMESTAMPTZ.
- Tenancy start/end and invoice billing periods are calendar dates; use DATE.
- Do not convert a local tenancy date to UTC midnight.
- Billing and reminder calculations use the organization's IANA timezone.
- A tenancy date boundary convention must be approved before adding exclusion constraints.

## 2.2 Delete and update policy

| Relationship | Default policy |
|---|---|
| Parent to historical tenancy/financial child | ON DELETE RESTRICT |
| User to session/challenge | Revoke/expire; delete only under retention policy |
| Organization to business records | Close/archive; do not cascade-delete |
| Listing to application/viewing history | Archive listing; preserve history |
| Issued invoice to invoice items | Immutable; restrict deletion |
| Payment to allocations/refunds/webhook events | Restrict; reverse/compensate |
| Posted ledger transaction to entries | Restrict and immutable |
| Pure join table with no independent history | Cascade only if parent deletion itself is permitted |

Every Prisma relation must declare intentional onDelete behavior. Do not apply blanket Cascade to the organization tree.

---

# 3. Entity catalogue

Common id, created_at, and where applicable updated_at fields are assumed below. Nullable columns are marked NULL; other listed columns are required unless described otherwise.

## 3.1 Identity and authentication

### users

| Column | Type | Nullable | Meaning |
|---|---|---:|---|
| id | UUID PK | No | Global Nestora identity |
| name | VARCHAR(160) | No | Display name |
| email | VARCHAR(320) | No | Normalized email |
| email_verified_at | TIMESTAMPTZ(3) | Yes | Verified timestamp |
| phone_e164 | VARCHAR(16) | No | Required canonical mobile |
| phone_verified_at | TIMESTAMPTZ(3) | Yes | Verified timestamp |
| status | user_status | No | pending_verification, active, suspended, closure_pending, closed |
| last_authenticated_at | TIMESTAMPTZ(3) | Yes | Last successful authentication |

Constraints/indexes: unique normalized email; unique phone under the account reservation policy; index status/created_at. A phone must not be treated as verified merely because it exists. Pending-registration reservation and expiry behavior is a product decision.

### credentials

Columns: id UUID PK; user_id UUID FK users; password_hash TEXT; password_changed_at TIMESTAMPTZ; created_at; updated_at.

Unique user_id for one password credential per user in the initial product. Future passkeys/social credentials should use separate credential-method records rather than weakening password rules.

### sessions

Columns: id UUID PK; user_id UUID FK; token_hash VARCHAR(128) unique; expires_at TIMESTAMPTZ; revoked_at TIMESTAMPTZ NULL; last_used_at TIMESTAMPTZ NULL; user_agent TEXT NULL; ip_address INET NULL; created_at.

Indexes: user_id + expires_at; partial active-session index where revoked_at is null. Never store the raw cookie token.

### phone_verification_challenges

Columns: id UUID PK; user_id UUID NULL; destination_e164 VARCHAR(16); purpose verification_purpose; code_hash TEXT NULL; provider_reference VARCHAR(160) NULL; status verification_status; attempt_count INTEGER default 0; send_count INTEGER default 0; expires_at TIMESTAMPTZ; consumed_at TIMESTAMPTZ NULL; superseded_at TIMESTAMPTZ NULL; created_at.

Nullable user_id supports a pending-registration challenge before a complete account exists. Store a code hash or provider challenge reference, never the OTP itself. Index destination/purpose/time, user/status, and expiry.

### email_verification_challenges

Use a separate email-specific challenge model with destination_email, token_hash/provider_reference, purpose, status, expiry, attempts, consumed_at, superseded_at, and timestamps. Separate models make channel-specific policy easier to enforce.

### password_reset_tokens

id UUID PK; user_id UUID FK; token_hash TEXT unique; expires_at; consumed_at NULL; created_at. Single-use and short-lived.

### login_attempts

id UUID PK; normalized_identifier; user_id UUID NULL; ip_address INET NULL; outcome; risk_metadata JSONB redacted; created_at. Retain only as long as the security policy requires. Never store password/OTP values.

---

## 3.2 Organization and access control

### organizations

| Column | Type | Nullable | Meaning |
|---|---|---:|---|
| id | UUID PK | No | Workspace |
| primary_owner_id | UUID FK users | No | Current primary owner |
| name | VARCHAR(160) | No | Workspace name |
| slug | VARCHAR(100) | No | Unique normalized slug |
| currency | CHAR(3) | No | Default INR |
| timezone | VARCHAR(64) | No | Default Asia/Kolkata; validate IANA value |
| status | organization_status | No | provisioning, active, suspended, closure_pending, closed |

Add unique slug, status/created index, and unique composite (id, primary_owner_id) only if required by a selected constraint strategy. The primary-owner-membership invariant requires a transaction-safe database design described in DATABASE-CONSTRAINTS.md.

### organization_members

id UUID PK; organization_id UUID FK; user_id UUID FK; status membership_status; joined_at TIMESTAMPTZ NULL; created_at; updated_at.

Unique (organization_id, user_id). Add unique (organization_id, id) to support scoped child foreign keys. Index user_id/status.

### organization_invitations

id UUID PK; organization_id; invited_email_normalized VARCHAR(320) NULL; invited_phone_e164 VARCHAR(16) NULL; token_hash TEXT unique; invited_by_member_id; intended_role_id UUID NULL; status invitation_status; expires_at; accepted_by_user_id UUID NULL; accepted_at NULL; revoked_at NULL; created_at.

Require at least one recipient channel. Token is stored hashed. Pending duplicate invitation behavior must be deterministic (reuse/resend or reject).

### Organization role model

Recommended tables:
- permissions: global stable permission key, description, resource/action, security_plane.
- organization_roles: id, organization_id NULL for system templates or non-null for workspace custom roles, key, name, is_system, created_by_member_id NULL, timestamps.
- organization_role_permissions: role_id, permission_id; unique pair.
- member_roles: organization_id, organization_member_id, organization_role_id, granted_by_member_id, granted_at, revoked_at.
- property_assignments: organization_id, property_id, organization_member_id, assigned_by_member_id, status, timestamps.

The same user may belong to several workspaces. Membership/role assignments are scoped to one organization.

### Platform administration — separate security plane

Recommended tables:
- platform_roles: stable platform role definitions (super_admin, admin, support_agent, finance_operations, trust_safety).
- platform_role_permissions: platform role to platform permission mapping.
- platform_admin_grants: id, user_id, platform_role_id, status, granted_by_user_id, approved_by_user_id NULL, reason, starts_at, expires_at NULL, revoked_at NULL, created_at.
- privileged session/MFA records where platform elevation needs distinct security controls.

Platform Super Admin/Admin must not be assigned through organization_roles. Platform role does not create organization membership. Support access to an organization, if approved, must use a separate case-scoped time-limited grant.

### ownership_transfers

id UUID PK; organization_id; current_owner_user_id; proposed_owner_user_id; status; reason; requested_at; accepted_at NULL; approved_at NULL; completed_at NULL; expires_at; created_at; updated_at.

Completed transfer atomically updates organization owner, owner membership/roles, former owner role, transfer record, and audit history.

---

## 3.3 Property inventory

### properties

id UUID PK; organization_id UUID; name VARCHAR(160); property_type property_type; description TEXT NULL; address_line_1 VARCHAR(240); address_line_2 VARCHAR(240) NULL; locality VARCHAR(160) NULL; city VARCHAR(120); state VARCHAR(120); postal_code VARCHAR(16); country_code CHAR(2) default IN; latitude NUMERIC(9,6) NULL; longitude NUMERIC(9,6) NULL; status record_status; archived_at TIMESTAMPTZ NULL; timestamps.

Unique composite (organization_id, id). Index organization/status/created and organization/city/state. Consider PostGIS only when geo-search requirements justify it.

### buildings

id UUID PK; organization_id; property_id; name VARCHAR(120); code VARCHAR(60) NULL; status; timestamps. Composite FK (organization_id, property_id) to properties. Unique property/code when code is not null.

### floors

id UUID PK; organization_id; property_id; building_id; floor_number VARCHAR(30); name VARCHAR(100) NULL; sort_order INTEGER; timestamps. Ensure building and property belong to the same organization and building belongs to the specified property. Unique building/floor_number.

### rental_units

id UUID PK; organization_id; property_id; building_id UUID NULL; floor_id UUID NULL; unit_number VARCHAR(80); unit_number_normalized VARCHAR(80); unit_type rental_unit_type; description TEXT NULL; bedrooms SMALLINT NULL; bathrooms NUMERIC(4,1) NULL; area_value NUMERIC(12,2) NULL; area_unit area_unit NULL; furnishing_status furnishing_status NULL; default_rent NUMERIC(19,4) NULL; currency CHAR(3) default INR; record_status; operational_availability; archived_at TIMESTAMPTZ NULL; version INTEGER default 1; timestamps.

Constraints:
- Unique (organization_id, id).
- Unique (organization_id, property_id, unit_number_normalized).
- Composite FK to property.
- Optional building/floor composite FKs must prove they belong to the same property and organization.
- Occupancy is derived from tenancy intervals; do not treat an editable occupancy field as the source of truth.
- default_rent is a planning/advertised hint, not an issued rent obligation.

### amenities

id UUID PK; organization_id UUID NULL; key VARCHAR(80); label VARCHAR(120); category VARCHAR(80) NULL; is_active BOOLEAN; timestamps.

Decision required: global catalogue, per-organization catalogue, or hybrid. A null organization may identify a global/system amenity.

### property_amenities and unit_amenities

Join rows carry organization_id, parent property/unit ID, amenity_id, created_at; unique parent/amenity pair. If global and scoped amenity records coexist, enforce the allowed ownership relationship.

### property_media, unit_media

id UUID PK; organization_id; parent ID; storage_key TEXT; original_filename VARCHAR(255); mime_type VARCHAR(120); size_bytes BIGINT; media_category; visibility; sort_order INTEGER; uploaded_by_user_id; created_at; archived_at NULL.

Store object keys and metadata. Public listing media is a separately authorized publication decision. Private tenant/agreement documents must not share a public media policy.

---

## 3.4 Marketplace

### listings

id UUID PK; organization_id; rental_unit_id; title VARCHAR(180); description TEXT; advertised_rent NUMERIC(19,4); currency CHAR(3); display_deposit NUMERIC(19,4) NULL; available_from DATE NULL; status listing_status; published_at TIMESTAMPTZ NULL; unpublished_at TIMESTAMPTZ NULL; expires_at TIMESTAMPTZ NULL; created_by_member_id; version INTEGER default 1; timestamps.

Composite FK to rental unit. Proposed policy: at most one active published listing per rental unit, implemented with a partial unique index if approved. Listing rent never overwrites a tenancy rent schedule.

### listing_media

id UUID PK; organization_id; listing_id; storage_key; mime_type; sort_order; created_at. Only explicitly published media is public.

### saved_listings

id UUID PK; user_id; listing_id; created_at. Unique (user_id, listing_id). Saving does not reserve a unit.

### rental_applications

id UUID PK; organization_id; listing_id; applicant_user_id UUID NULL; tenant_profile_id UUID NULL; applicant_name VARCHAR(160); applicant_email VARCHAR(320) NULL; applicant_phone_e164 VARCHAR(16); message TEXT NULL; status application_status; submitted_at; reviewed_by_member_id UUID NULL; reviewed_at NULL; withdrawn_at NULL; timestamps.

The guest/account policy determines required applicant identity. Composite FK to listing; applicant user and tenant profile must be linked only under verified identity policy. Staff-only notes must not be serialized in applicant DTOs.

Recommended supporting tables:
- application_status_history: application, from/to state, actor, reason, timestamp.
- application_internal_notes: organization, application, author member, note, created_at, staff-only access.

### property_viewings

id UUID PK; organization_id; listing_id; rental_application_id UUID NULL; applicant_user_id UUID NULL; requested_start_at TIMESTAMPTZ NULL; proposed_start_at TIMESTAMPTZ NULL; scheduled_start_at TIMESTAMPTZ NULL; duration_minutes SMALLINT NULL; status viewing_status; assigned_member_id UUID NULL; cancellation actor/reason fields; timestamps.

Confirmed-viewing conflicts must be checked with transaction-safe scheduling logic. Slot duration and timezone rules remain product decisions.

### listing_reports and moderation_actions

listing_reports: id, listing_id, reporter_user_id NULL, reason_code, details TEXT NULL, status, created_at, reviewed_by_platform_grant_id NULL, reviewed_at NULL.

moderation_actions: platform actor/grant, target_type, target_id, action, reason, effective_at, expires_at NULL, status, created_at. Moderation must not modify rental financial records.

---

## 3.5 Tenant and tenancy

### tenant_profiles

id UUID PK; organization_id; user_id UUID NULL; full_name VARCHAR(180); email VARCHAR(320) NULL; phone_e164 VARCHAR(16) NULL; date_of_birth DATE NULL (only collect when required); verification_status tenant_verification_status; status tenant_profile_status; created_by_member_id UUID NULL; archived_at NULL; timestamps.

Unique (organization_id, id). Proposed partial unique (organization_id, user_id) where user_id is not null, if one linked profile per user per organization is approved. A tenant may have separate profiles in different organizations.

### tenant_documents

id UUID PK; organization_id; tenant_profile_id; document_type; storage_key; mime_type; size_bytes; verification_status; uploaded_by_member_id; verified_by_member_id UUID NULL; verified_at NULL; expires_at NULL; retention_until NULL; created_at; archived_at NULL.

Private storage only; access must be authorized and audited. Retention periods require explicit policy.

### tenant_invitations

id UUID PK; organization_id; tenant_profile_id; destination_e164; token_hash; status; expires_at; accepted_by_user_id UUID NULL; accepted_at NULL; created_at. Token is single-use; recipient must prove control.

### tenancies

id UUID PK; organization_id; rental_unit_id; primary_tenant_profile_id; start_date DATE; end_date DATE NULL; status tenancy_status; activated_at TIMESTAMPTZ NULL; move_in_at TIMESTAMPTZ NULL; move_out_at TIMESTAMPTZ NULL; created_by_member_id; approved_by_member_id UUID NULL; termination_reason TEXT NULL; version INTEGER default 1; timestamps.

Composite FKs ensure unit and tenant profile belong to same organization. Preserve historical tenancies. Date interval semantics must be approved before exclusion constraints are created.

### tenancy_occupants

id UUID PK; organization_id; tenancy_id; tenant_profile_id; occupant_role; is_primary BOOLEAN; valid_from DATE; valid_to DATE NULL; created_at; updated_at.

Retain effective dates. Enforce one primary association and prevent invalid duplicate/overlapping occupant membership as policy requires.

### rental_agreements and agreement_versions

rental_agreements: id UUID PK; organization_id; tenancy_id; agreement_type; status agreement_status; current_version INTEGER; created_at; updated_at.

agreement_versions: id UUID PK; organization_id; rental_agreement_id; version INTEGER; storage_key; checksum; effective_from DATE; effective_to DATE NULL; status agreement_version_status; issued_at NULL; executed_at NULL; created_by_member_id; signature_provider_reference TEXT NULL; created_at.

Unique (rental_agreement_id, version). Executed versions are immutable. Upload is not execution.

### agreement_signatures (when signing is implemented)

id UUID PK; organization_id; agreement_version_id; signer identity/type; provider/reference; status; signed_at NULL; evidence storage key/reference; created_at. Do not store signature secrets or unnecessary personal payload.

### tenancy_status_history

id UUID PK; organization_id; tenancy_id; from_status NULL; to_status; actor_type; actor_user_id NULL; actor_member_id NULL; reason TEXT NULL; request_id NULL; created_at. Append-only transition history.

---

## 3.6 Rent schedules and billing

### rent_schedules

id UUID PK; organization_id; tenancy_id; status rent_schedule_status; currency CHAR(3); created_by_member_id; timestamps.

Decide whether one tenancy may have multiple independent schedules (e.g. separate rent and recurring charges) or one primary rent schedule with versioned terms.

### rent_schedule_versions

id UUID PK; organization_id; rent_schedule_id; version INTEGER; base_rent NUMERIC(19,4); billing_frequency; billing_day SMALLINT; due_day SMALLINT; grace_period_days SMALLINT; effective_from DATE; effective_to DATE NULL; proration_method NULL; created_by_member_id; created_at.

Unique (rent_schedule_id, version). Effective ranges must not overlap. Billing day, month-end fallback and proration need explicit decisions.

If additional recurring charges are needed, use rent_schedule_items with typed item, description, amount, tax category, and effective dates rather than adding many one-off columns.

### invoices

id UUID PK; organization_id; tenancy_id; invoice_number VARCHAR(80); invoice_type; billing_period_start DATE NULL; billing_period_end DATE NULL; issue_date DATE; due_date DATE; currency CHAR(3); subtotal NUMERIC(19,4); tax_total NUMERIC(19,4); discount_total NUMERIC(19,4); total_amount NUMERIC(19,4); status invoice_document_status; issued_at TIMESTAMPTZ NULL; voided_at TIMESTAMPTZ NULL; void_reason TEXT NULL; created_by_member_id; timestamps.

Constraints:
- Unique invoice numbering within organization and approved series/fiscal-year scope.
- Unique recurring billing identity per organization, tenancy, invoice type and period. Handle null periods with a dedicated billing key or partial unique indexes.
- Issued invoice values/items are immutable.
- Settlement state/balance must be derived from invoice, allocations, credits and adjustments or maintained as a reconcilable projection.

### invoice_items

id UUID PK; organization_id; invoice_id; line_number SMALLINT; item_type; description VARCHAR(500); quantity NUMERIC(12,4); unit_amount NUMERIC(19,4); line_subtotal NUMERIC(19,4); tax_amount NUMERIC(19,4); discount_amount NUMERIC(19,4); line_total NUMERIC(19,4); source_reference_type NULL; source_reference_id UUID NULL; created_at.

Unique (invoice_id, line_number). Preserve the complete calculation snapshot.

### credit_notes and credit_note_items

Recommended separate immutable post-issue correction documents:
- credit_notes: organization, invoice_id, credit_number, reason, currency, total_amount, status, issued_at, created_by_member_id, timestamps.
- credit_note_items: credit_note_id, description, amount, tax/discount allocation.

Tax/legal document behavior requires accountant review.

### invoice_number_sequences

id UUID PK; organization_id; series_key; financial_year_key; next_number BIGINT; updated_at. Unique organization/series/year. Allocate transactionally under row lock; never use a process-local counter.

### invoice_balance_projection (optional)

If used for read performance, this projection must be rebuildable from invoice totals, credit notes, payment allocations, reversals and adjustments. It is never the sole financial source of truth.

---

## 3.7 Payments and provider integration

A reliable design separates payment attempt, confirmed payment, allocations, refunds, provider event inbox, and gateway settlement. Do not compress all provider workflow into one payments.status.

### payment_attempts

id UUID PK; organization_id; payer_user_id UUID NULL; tenant_profile_id UUID NULL; invoice_id UUID NULL; provider VARCHAR(40); channel payment_channel; idempotency_key VARCHAR(160); request_hash CHAR(64); amount NUMERIC(19,4); currency CHAR(3); status payment_attempt_status; provider_order_id VARCHAR(160) NULL; provider_payment_id VARCHAR(160) NULL; checkout_expires_at TIMESTAMPTZ NULL; outcome_checked_at TIMESTAMPTZ NULL; failure_code VARCHAR(100) NULL; failure_message_safe TEXT NULL; timestamps.

Constraints:
- Unique idempotency scope/key, finalized in DATABASE-CONSTRAINTS.md.
- Unique provider order/payment identities within provider account scope where present.
- Unknown outcome remains explicit until reconciliation.
- Attempt is not proof money was received.
- Never include raw card/bank data or provider secrets.

### payments

id UUID PK; organization_id; payment_attempt_id UUID NULL; payer_tenant_profile_id UUID NULL; amount NUMERIC(19,4); currency CHAR(3); method payment_method; source payment_source; provider VARCHAR(40) NULL; provider_payment_id VARCHAR(160) NULL; status payment_status; received_at TIMESTAMPTZ NULL; recorded_by_member_id UUID NULL; confirmed_by_member_id UUID NULL; external_reference VARCHAR(180) NULL; timestamps.

- Verified online provider evidence is required for online confirmation.
- Authorized manual confirmation is required for offline collection.
- One provider capture maps to at most one canonical payment.
- Unique provider/provider-payment identity where present.
- Capture and gateway settlement are different facts.
- Corrections use explicit reversal/refund/adjustment.

### payment_allocations

id UUID PK; organization_id; payment_id; invoice_id; amount NUMERIC(19,4); status allocation_status; allocated_at; created_by_member_id UUID NULL; reversed_at NULL; reversal_reason TEXT NULL; created_at.

Composite FKs ensure payment and invoice share organization. Allocation ceilings require transaction-safe aggregate checks; a row CHECK cannot enforce sums across rows.

### refunds

id UUID PK; organization_id; payment_id; idempotency_key VARCHAR(160); request_hash CHAR(64); amount NUMERIC(19,4); currency CHAR(3); reason TEXT; status refund_status; provider_refund_id VARCHAR(160) NULL; requested_by_member_id UUID NULL; approved_by_member_id UUID NULL; submitted_at NULL; succeeded_at NULL; failure_code NULL; timestamps.

Unique scoped idempotency key and provider refund identity. Cumulative refund ceilings require transaction-safe enforcement.

### payment_webhook_events — durable inbox

id UUID PK; provider VARCHAR(40); provider_account_key VARCHAR(100); provider_event_id VARCHAR(180); event_type VARCHAR(120); provider_event_created_at TIMESTAMPTZ NULL; received_at TIMESTAMPTZ; signature_verified BOOLEAN; payload_hash CHAR(64); payload_storage_key TEXT NULL; processing_status webhook_processing_status; attempt_count INTEGER; processed_at NULL; last_error_code NULL; created_at.

Unique (provider, provider_account_key, provider_event_id). Persist minimum required payload in encrypted private storage if retention is necessary. Unverified event cannot mutate money.

### gateway_settlements and gateway_settlement_items

gateway_settlements: id UUID PK; organization_id; provider; provider_settlement_id; currency; gross_amount; fee_amount; tax_on_fee_amount; net_amount; status; expected_at NULL; settled_at NULL; bank_reference NULL; timestamps.

gateway_settlement_items: id UUID PK; organization_id; gateway_settlement_id; payment_id UUID NULL; provider_reference; gross_amount; fee_amount; net_amount; currency; match_status; created_at.

Settlement mismatch enters an exception queue; never rewrite captured payment amount to force a match.

### offline_payment_confirmations (conditional)

If manual payment can be pending confirmation, use a record with payment_id, submitted_by_member_id, confirmed_by_member_id NULL, status, evidence_storage_key NULL, reference, confirmed_at NULL, rejected_at NULL, reason NULL, created_at. If owner entry confirms immediately, this table may be unnecessary, but actor and confirmation history must still be retained.

---

## 3.8 Security deposits and financial adjustments

### security_deposits

id UUID PK; organization_id; tenancy_id; currency CHAR(3); expected_amount NUMERIC(19,4); status deposit_status; timestamps.

### deposit_transactions

id UUID PK; organization_id; security_deposit_id; transaction_type deposit_transaction_type; amount NUMERIC(19,4); currency CHAR(3); reason TEXT NULL; payment_id UUID NULL; recorded_by_member_id UUID NULL; approved_by_member_id UUID NULL; occurred_at TIMESTAMPTZ; created_at.

Append-oriented transaction history. Deductions/refunds cannot exceed available held balance.

### financial_adjustments

id UUID PK; organization_id; source_type; source_id UUID; adjustment_type; amount NUMERIC(19,4); currency CHAR(3); reason TEXT; status; requested_by_member_id; approved_by_member_id NULL; posted_ledger_transaction_id UUID NULL; timestamps.

Prefer typed source FKs or dedicated adjustment tables for critical financial relationships. Generic polymorphic IDs alone do not provide referential integrity.

---

## 3.9 Accounting ledger

### accounts

id UUID PK; organization_id; account_code VARCHAR(40); name VARCHAR(160); account_type; currency CHAR(3) NULL; is_system BOOLEAN; status; timestamps. Unique (organization_id, account_code).

### ledger_transactions

id UUID PK; organization_id; source_type VARCHAR(60); source_id UUID; transaction_date DATE; description VARCHAR(500); status ledger_transaction_status; idempotency_key VARCHAR(180); posted_at TIMESTAMPTZ NULL; reversal_of_id UUID NULL; created_by_member_id UUID NULL; created_at.

Unique source/idempotency identity under a documented scope. Reversal references the original journal.

### ledger_entries

id UUID PK; organization_id; ledger_transaction_id; account_id; entry_side debit_or_credit; amount NUMERIC(19,4); currency CHAR(3); property_id UUID NULL; tenancy_id UUID NULL; created_at.

Use positive amount plus entry_side, not both debit/credit columns and entry_side simultaneously. Every posted journal balances per currency. A deferred constraint trigger or controlled posting procedure may be required.

### reconciliation_batches and reconciliation_items

Batch: source, provider/account, period, status, imported file/reference, totals, actor, created/closed timestamps.

Item: external reference, amount/currency/date, matched internal payment/refund/settlement, match status, exception reason.

Unmatched items remain visible until resolved.

### financial_periods (optional)

Organization, period start/end, status, closed_by, closed_at, reopened_by, reason. Define adjustment-period policy before enforcing period locks.

---

## 3.10 Expenses and maintenance

### expense_categories

id UUID PK; organization_id; name VARCHAR(120); code VARCHAR(40) NULL; status; timestamps. Unique organization/normalized name or code.

### expenses

id UUID PK; organization_id; property_id UUID NULL; rental_unit_id UUID NULL; category_id; description VARCHAR(500); amount NUMERIC(19,4); currency CHAR(3); incurred_on DATE; paid_at TIMESTAMPTZ NULL; vendor_name VARCHAR(180) NULL; reference VARCHAR(160) NULL; status expense_status; recorded_by_member_id; approved_by_member_id UUID NULL; timestamps.

Composite FKs prove property, unit, category all belong to same organization; if unit is supplied, prove it belongs to supplied property.

### expense_attachments

id UUID PK; organization_id; expense_id; storage_key; mime_type; size_bytes; uploaded_by_member_id; created_at.

### maintenance_requests

id UUID PK; organization_id; property_id; rental_unit_id UUID NULL; tenancy_id UUID NULL; requested_by_user_id UUID NULL; requested_by_tenant_profile_id UUID NULL; title VARCHAR(180); description TEXT; priority maintenance_priority; status maintenance_status; assigned_member_id UUID NULL; reported_at TIMESTAMPTZ; resolved_at TIMESTAMPTZ NULL; version INTEGER default 1; timestamps.

Composite FKs prove property/unit/tenancy/assignee share organization and compatible property/unit relationships.

### maintenance_comments

id UUID PK; organization_id; maintenance_request_id; author_user_id; body TEXT; visibility comment_visibility; created_at. Staff-only notes must not be exposed to tenants.

### maintenance_attachments and maintenance_status_history

Attachments: organization_id, request_id, storage_key, mime_type, size_bytes, uploader, visibility, created_at.

History: organization_id, request_id, from_status, to_status, actor, reason, created_at. Append-only lifecycle history.

---

## 3.11 Notifications and communication

### notifications

id UUID PK; organization_id UUID NULL; recipient_user_id UUID; type VARCHAR(100); title VARCHAR(180); body TEXT with minimum sensitive information; resource_type NULL; resource_id UUID NULL; read_at NULL; created_at.

A generic resource reference does not grant resource access; every linked resource must be independently authorized.

### notification_deliveries

id UUID PK; notification_id UUID NULL; recipient_user_id UUID; channel notification_channel; provider VARCHAR(40); provider_message_id NULL; deduplication_key VARCHAR(180); status delivery_status; attempt_count INTEGER; next_attempt_at NULL; sent_at NULL; delivered_at NULL; last_error_code NULL; timestamps.

Unique deduplication key in documented scope. Provider acceptance is not handset delivery.

### notification_preferences

id UUID PK; user_id; organization_id UUID NULL; preference representation; updated_at. Define security/transactional messages that cannot be disabled separately from marketing/optional notices.

---

## 3.12 Audit, idempotency, and asynchronous infrastructure

### audit_logs

id UUID PK; organization_id UUID NULL; actor_user_id UUID NULL; actor_member_id UUID NULL; platform_admin_grant_id UUID NULL; action VARCHAR(120); resource_type VARCHAR(100); resource_id UUID NULL; reason TEXT NULL; request_id VARCHAR(100) NULL; ip_address INET NULL; user_agent TEXT NULL; safe_metadata JSONB; created_at.

Append-only to ordinary application roles. Never store secrets or full sensitive payloads. Platform-level actions may have null organization.

### idempotency_records

id UUID PK; scope VARCHAR(160); idempotency_key VARCHAR(180); request_hash CHAR(64); status idempotency_status; resource_type NULL; resource_id UUID NULL; response_code INTEGER NULL; response_reference JSONB NULL; expires_at; created_at; updated_at.

Unique (scope, idempotency_key). Same key with different request hash is a conflict.

### outbox_events

id UUID PK; aggregate_type VARCHAR(100); aggregate_id UUID; event_type VARCHAR(140); event_version SMALLINT; organization_id UUID NULL; payload JSONB; occurred_at; published_at NULL; attempt_count INTEGER; next_attempt_at NULL; last_error_code NULL; created_at.

Index unpublished events by published_at/next_attempt_at/created_at. Payload must be minimal and secret-free.

### inbox_events

id UUID PK; source VARCHAR(80); external_event_id VARCHAR(180); event_type VARCHAR(140); payload_hash CHAR(64); received_at; processing_status; processed_at NULL. Unique (source, external_event_id). Payment webhooks may use the dedicated payment_webhook_events table.

---

## 3.13 SaaS subscriptions and platform support

These are later milestones and remain separate from tenant rent billing.

### subscription_plans

id UUID PK; plan_key VARCHAR(80) unique; name VARCHAR(120); description TEXT NULL; status; timestamps.

### plan_entitlements

id UUID PK; subscription_plan_id; entitlement_key VARCHAR(120); limit_value BIGINT NULL; enabled BOOLEAN; configuration JSONB NULL. Unique plan/entitlement.

### subscriptions

id UUID PK; organization_id; subscription_plan_id; status subscription_status; current_period_start DATE; current_period_end DATE; trial_ends_at NULL; cancel_at_period_end BOOLEAN; cancelled_at NULL; timestamps. Enforce one effective subscription per organization according to final policy.

### subscription_invoices and subscription_payments

Separate numbering and payment records for Nestora's own subscription billing. Do not reuse tenant rent invoice/payment records without a separate, approved financial model.

### support_tickets

id UUID PK; requester_user_id; organization_id UUID NULL; category; priority; status; subject; description; assigned_platform_admin_grant_id UUID NULL; timestamps.

### support_access_grants (only if support access is approved)

id UUID PK; support_ticket_id; platform_admin_grant_id; organization_id; scope; reason; approved_by; starts_at; expires_at; revoked_at; created_at. Time-bound, least-privilege, audited.

---

# 4. Proposed enum catalogue

Use PostgreSQL enums for small, stable, code-owned states. Use lookup tables for owner-managed taxonomies and permission catalogues.

Proposed states (final names must align exactly with STATE-MACHINES.md):
- user_status: pending_verification, active, suspended, closure_pending, closed.
- verification_purpose: registration, phone_change, email_change, recovery, tenant_link, invitation_acceptance.
- verification_status: created, delivery_pending, sent, delivery_unknown, delivery_failed, verified, expired, locked, superseded.
- organization_status: provisioning, active, suspended, closure_pending, closed.
- membership_status: invited, active, suspended, revoked.
- invitation_status: pending, accepted, declined, expired, revoked.
- record_status: active, archived.
- property_type: apartment_building, independent_house, gated_community, commercial, mixed_use, other.
- rental_unit_type: apartment, room, independent_house, studio, shop, office, other.
- operational_availability: available, reserved, maintenance, unavailable.
- listing_status: draft, published, paused, unpublished, expired, archived.
- application_status: submitted, under_review, more_information_requested, approved, rejected, withdrawn, expired, converted.
- viewing_status: requested, proposed, confirmed, completed, cancelled, declined, no_show, expired.
- tenant_verification_status: unverified, pending, verified, rejected, expired.
- tenant_profile_status: draft, active, restricted, archived.
- tenancy_status: draft, pending_approval, active, notice_period, suspended, ended, rejected, cancelled.
- agreement_status: draft, pending_signature, partially_signed, executed, superseded, terminated, voided.
- rent_schedule_status: draft, scheduled, active, superseded, ended, cancelled.
- billing_frequency: monthly initially; expand only after product decision.
- invoice_type: rent, utility, maintenance_charge, fee, credit_note, other; tax/legal review required.
- invoice_document_status: draft, issued, voided, credited.
- allocation_status: active, reversed.
- payment_channel: online_gateway, offline_manual.
- payment_attempt_status: created, order_creation_pending, order_created, awaiting_customer, provider_processing, captured, failed, cancelled, expired, outcome_unknown, awaiting_reconciliation, manual_review.
- payment_method: card, net_banking, upi, cash, bank_transfer, other.
- payment_source: gateway, owner_direct, manual_adjustment, other.
- payment_status: pending_confirmation, confirmed, reversed, disputed.
- refund_status: requested, pending_approval, provider_submission_pending, submitted, outcome_unknown, succeeded, failed, rejected, manual_review.
- webhook_processing_status: received, signature_verified, processing, processed, retry_wait, failed_terminal, ignored.
- deposit_status: expected, partially_received, held, settlement_pending, partially_refunded, refunded, partially_deducted, closed, disputed.
- deposit_transaction_type: receipt, deduction, refund, adjustment, reversal.
- account_type: asset, liability, equity, income, expense.
- ledger_transaction_status: draft, posted, reversed.
- expense_status: draft, submitted, approved, rejected, paid, voided, reversed.
- maintenance_priority: low, normal, high, urgent.
- maintenance_status: open, assigned, in_progress, blocked, resolved, closed, reopened, cancelled.
- comment_visibility: tenant_visible, staff_only.
- notification_channel: in_app, email, sms, push_later.
- delivery_status: queued, processing, sent, delivered, failed_retryable, failed_terminal, cancelled.
- subscription_status: trialing, active, past_due, grace_period, suspended, cancel_at_period_end, cancelled, expired.
- idempotency_status: processing, completed, failed_retryable, failed_terminal.

Do not use enums for amenities, expense categories, custom tags, or admin-managed document categories.

---

# 5. Composite-key and relationship requirements

Every organization-owned parent referenced by another organization-owned table should expose UNIQUE (organization_id, id), allowing children to use composite foreign keys.

Examples:
- rental_units (organization_id, property_id) → properties (organization_id, id).
- listings (organization_id, rental_unit_id) → rental_units (organization_id, id).
- tenancies (organization_id, rental_unit_id) → rental_units (organization_id, id).
- tenancies (organization_id, primary_tenant_profile_id) → tenant_profiles (organization_id, id).
- invoices (organization_id, tenancy_id) → tenancies (organization_id, id).
- payments and allocations must ensure payment and invoice share organization.
- expenses must ensure property, unit and category share organization.
- maintenance must ensure property, unit, tenancy and assignee share organization.

A single-column FK to id does not prevent cross-organization linkage. Use composite FKs or a documented equivalent. The exact SQL and limitations are defined in DATABASE-CONSTRAINTS.md.

# 6. Prisma implementation conventions

## 6.1 Naming and relations

- Prisma model: RentalUnit; database table: rental_units using @@map.
- Prisma field: organizationId; database column: organization_id using @map.
- Explicit relation names where multiple relations target the same model.
- Explicit onDelete behavior for every relation.
- Avoid exposing raw Prisma models directly from APIs.
- Prefer Decimal for money and explicit DTO serialization.
- Keep platform-role assignments out of organization member roles.

## 6.2 Illustrative Prisma model

This is a convention example, not a complete schema:

~~~prisma
model RentalUnit {
  id             String   @id @default(uuid()) @db.Uuid
  organizationId String   @map("organization_id") @db.Uuid
  propertyId     String   @map("property_id") @db.Uuid
  unitNumber     String   @map("unit_number") @db.VarChar(80)
  unitType       RentalUnitType @map("unit_type")
  defaultRent    Decimal? @map("default_rent") @db.Decimal(19, 4)
  currency       String   @default("INR") @db.Char(3)
  createdAt      DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt      DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)

  property Property @relation(
    fields: [organizationId, propertyId],
    references: [organizationId, id],
    onDelete: Restrict
  )

  @@unique([organizationId, id])
  @@index([organizationId, propertyId])
  @@map("rental_units")
}
~~~

The referenced Property must expose @@unique([organizationId, id]). Verify that Prisma supports the exact relation shape and generated migration. Use custom SQL for constraints that Prisma cannot represent. If raw SQL updates timestamped rows, maintain updated_at explicitly.

## 6.3 Repository access

Repository methods for organization-owned records must require server-resolved organization scope. Prefer findById({ organizationId, id }) over generic findById(id). Feature UI must not import Prisma.

## 6.4 Transaction boundaries

Use Prisma transactions for same-database operations such as:
- Workspace plus primary owner membership.
- Ownership transfer.
- Tenancy activation.
- Invoice issue and sequence allocation.
- Offline payment plus allocation, ledger, audit and outbox.
- Verified webhook event plus payment, allocation, ledger and outbox.
- Refund/deposit settlement.
- Journal posting.

Never hold a database transaction open while calling Razorpay, SMS, email, or object storage APIs.

---

# 7. Indexing and query design

Initial patterns:
- Users: unique normalized email and phone; status/created.
- Sessions: user/expiry; partial active-session lookup.
- Memberships: user/status; organization/status.
- Properties: organization/status; organization/city/state.
- Units: organization/property; unit record/availability filters where used.
- Listings: status/publication/availability; add search-specific indexes after search design.
- Applications: organization/listing/status/submitted time.
- Tenant profiles: organization plus verified phone/email lookup.
- Tenancies: organization/unit/date; exclusion constraint index.
- Invoices: organization/tenancy/due date/status; unique billing identity.
- Payments: organization/received date/status; unique provider payment identity.
- Webhooks: provider/event unique; unprocessed events by status/time.
- Allocations: payment ID and invoice ID.
- Ledger: organization/transaction date/account; unique source/idempotency.
- Maintenance: organization/status/priority/created; assigned member.
- Outbox: unpublished events by next attempt/created.
- Audit: organization/time and resource type/id/time.

Do not index every column. Each index costs storage and write time. Verify real query plans and remove unused indexes deliberately.

# 8. Retention and privacy

- Apply DATA-LIFECYCLE.md once authored.
- Identity documents and agreements are private.
- Do not guess legal retention periods.
- Account deletion may require anonymizing PII while preserving legally required financial/audit facts.
- Backups contain personal data and require encryption, access controls, and expiry.
- Audit/log payloads must never contain secrets or full sensitive request bodies.

# 9. Decisions that affect final schema

Do not finalize affected migrations until these are approved:
1. Money scale: NUMERIC(19,2) vs NUMERIC(19,4), with currency rounding policy.
2. Phone uniqueness/reservation behavior for pending unverified registration.
3. Whether email verification is mandatory.
4. Amenities: global, workspace-specific, or hybrid.
5. One active listing per unit and listing revision model.
6. Guest application identity and duplicate policy.
7. Tenancy date semantics: half-open [start_date, end_date) is recommended but not yet approved.
8. One or multiple independent rent schedules per tenancy.
9. Billing frequency and proration/month-end rules.
10. Invoice credit-note and tax/legal fields.
11. Payment attempt idempotency-key scope and uniqueness dimensions.
12. Offline payment confirmation process.
13. Platform support access model.
14. Applicant/tenant document, financial, and audit retention.
15. Currency changes after first invoice.
16. Accounting periods/chart of accounts in MVP.

# 10. Schema acceptance checklist

Before migrations:
- Every table/column has purpose, PostgreSQL type, nullability and default.
- Every FK has explicit delete/update behavior.
- Organization-owned references use composite scope constraints.
- States align with STATE-MACHINES.md.
- Money uses exact decimal representation.
- Calendar date vs timestamp semantics are correct.
- Unique/partial unique indexes protect identities and idempotency.
- Financial and tenancy history cannot cascade-delete.
- Prisma generation and SQL are reviewed.
- Clean PostgreSQL can migrate from zero.
- Integration tests exercise constraints under concurrency.
- No unresolved decision is silently encoded as an irreversible default.

# 11. Related documents

- [Canonical Product Requirements](PRD.md)
- [Architecture Decision Record](ADR.md)
- [System Architecture](ARCHITECTURE.md)
- [Business Rules](BUSINESS-RULES.md)
- [State Machines](STATE-MACHINES.md)
- [Entity Relationship Diagram](ERD.md)
- [Database Constraints](DATABASE-CONSTRAINTS.md)
- [Database Migration Plan](DATABASE-MIGRATIONS.md)
- [Authentication](AUTHENTICATION.md)
- [Authorization](AUTHORIZATION.md)
- [Financial Domain](FINANCIAL-DOMAIN.md)
- [Payment Flows](PAYMENT-FLOWS.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)
