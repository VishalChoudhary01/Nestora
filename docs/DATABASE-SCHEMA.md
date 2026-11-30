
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
| email | VARCHAR(320) | No | Required user-supplied email address |
| email_verified_at | TIMESTAMPTZ(3) | Yes | Verified timestamp |
| phone_e164 | VARCHAR(16) | No | Required canonical mobile |
| phone_verified_at | TIMESTAMPTZ(3) | Yes | Verified timestamp |
| status | user_status | No | pending_verification, active, suspended, closure_pending, closed |
| last_authenticated_at | TIMESTAMPTZ(3) | Yes | Last successful authentication |

Add email_normalized VARCHAR(320) NOT NULL as the canonical comparison value (or adopt a reviewed CITEXT strategy; choose one, not both). Registration requires both email and mobile. Enforce unique normalized email and canonical phone under the verified-identity/reservation policy, with explicit handling for pending registration. Index status/created_at. Email/phone verification timestamps remain nullable until each challenge is successfully consumed.

### credentials

Columns: id UUID PK; user_id UUID FK users; password_hash TEXT; password_changed_at TIMESTAMPTZ; created_at; updated_at.

Unique user_id for one password credential per user in the initial product. Future passkeys/social credentials should use separate credential-method records rather than weakening password rules.

### sessions

Columns: id UUID PK; user_id UUID FK; token_hash VARCHAR(128) unique; expires_at TIMESTAMPTZ; revoked_at TIMESTAMPTZ NULL; last_used_at TIMESTAMPTZ NULL; user_agent TEXT NULL; ip_address INET NULL; created_at.

Indexes: user_id + expires_at; partial active-session index where revoked_at is null. Never store the raw cookie token.

### phone_verification_challenges

Columns: id UUID PK; user_id UUID NULL; destination_e164 VARCHAR(16); purpose verification_purpose; code_hash TEXT NULL; provider_reference VARCHAR(160) NULL; verification_state verification_challenge_state; delivery_state delivery_status; attempt_count INTEGER default 0; send_count INTEGER default 0; expires_at TIMESTAMPTZ; consumed_at TIMESTAMPTZ NULL; superseded_at TIMESTAMPTZ NULL; created_at.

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
- permissions: global stable permission key, description, resource/action, security_plane. Keep organization permission grants and platform permission grants in separate join tables.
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

id UUID PK; organization_id; rent_schedule_id; version INTEGER; base_rent NUMERIC(19,4); billing_frequency; billing_day SMALLINT; due_day SMALLINT; grace_period_days SMALLINT; effective_from DATE; effective_to DATE NULL; proration_method VARCHAR(40) NULL; created_by_member_id; created_at.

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

id UUID PK; organization_id; payer_user_id UUID NULL; tenant_profile_id UUID NULL; invoice_id UUID NULL; provider VARCHAR(40); provider_account_key VARCHAR(100) NULL; channel payment_channel; idempotency_key VARCHAR(160); request_hash CHAR(64); amount NUMERIC(19,4); currency CHAR(3); status payment_attempt_status; provider_order_id VARCHAR(160) NULL; provider_payment_id VARCHAR(160) NULL; checkout_expires_at TIMESTAMPTZ NULL; outcome_checked_at TIMESTAMPTZ NULL; failure_code VARCHAR(100) NULL; failure_message_safe TEXT NULL; timestamps.

Constraints:
- Unique idempotency scope/key, finalized in DATABASE-CONSTRAINTS.md.
- Unique provider order/payment identities within provider account scope where present.
- Unknown outcome remains explicit until reconciliation.
- Attempt is not proof money was received.
- Never include raw card/bank data or provider secrets.

### payments

id UUID PK; organization_id; payment_attempt_id UUID NULL; payer_tenant_profile_id UUID NULL; amount NUMERIC(19,4); currency CHAR(3); method payment_method; source payment_source; provider VARCHAR(40) NULL; provider_account_key VARCHAR(100) NULL; provider_payment_id VARCHAR(160) NULL; status payment_status; received_at TIMESTAMPTZ NULL; recorded_by_member_id UUID NULL; confirmed_by_member_id UUID NULL; offline_payment_submission_id UUID NULL UNIQUE; external_reference VARCHAR(180) NULL; timestamps.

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

id UUID PK; organization_id; payment_id; idempotency_key VARCHAR(160); request_hash CHAR(64); amount NUMERIC(19,4); currency CHAR(3); reason TEXT; status refund_status; provider VARCHAR(40) NULL; provider_account_key VARCHAR(100) NULL; provider_refund_id VARCHAR(160) NULL; requested_by_member_id UUID NULL; approved_by_member_id UUID NULL; submitted_at NULL; succeeded_at NULL; failure_code NULL; timestamps.

Unique scoped idempotency key and provider refund identity. Cumulative refund ceilings require transaction-safe enforcement.

### payment_webhook_events — durable inbox

id UUID PK; provider VARCHAR(40); provider_account_key VARCHAR(100); provider_event_id VARCHAR(180); event_type VARCHAR(120); provider_event_created_at TIMESTAMPTZ NULL; received_at TIMESTAMPTZ; signature_verified BOOLEAN; payload_hash CHAR(64); payload_storage_key TEXT NULL; processing_status webhook_processing_status; attempt_count INTEGER; processed_at NULL; last_error_code NULL; created_at.

Unique (provider, provider_account_key, provider_event_id). Persist minimum required payload in encrypted private storage if retention is necessary. Unverified event cannot mutate money.

### gateway_settlements and gateway_settlement_items

gateway_settlements: id UUID PK; organization_id; provider; provider_settlement_id; currency; gross_amount; fee_amount; tax_on_fee_amount; net_amount; status; expected_at NULL; settled_at NULL; bank_reference NULL; timestamps.

gateway_settlement_items: id UUID PK; organization_id; gateway_settlement_id; payment_id UUID NULL; provider_reference; gross_amount; fee_amount; net_amount; currency; match_status; created_at.

Settlement mismatch enters an exception queue; never rewrite captured payment amount to force a match.

### `offline_payment_confirmations` — removed by ADR-020

Do not create this legacy table. Pending claims live in `offline_payment_submissions`; canonical `payments` rows are created only after confirmation.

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

### notification_delivery_attempts

id UUID PK; notification_delivery_id UUID NOT NULL; attempt_number SMALLINT NOT NULL; provider VARCHAR(40) NOT NULL; provider_account_key VARCHAR(100) NULL; provider_message_id VARCHAR(180) NULL; outcome VARCHAR(40) NOT NULL; started_at TIMESTAMPTZ NOT NULL; completed_at TIMESTAMPTZ NULL; safe_error_code VARCHAR(100) NULL; retry_after_at TIMESTAMPTZ NULL; created_at TIMESTAMPTZ NOT NULL. Unique (notification_delivery_id, attempt_number). Outcome is a controlled string: `started`, `accepted`, `rejected_retryable`, `rejected_terminal`, or `unknown`. Insert before the provider call, finalize once the call is resolved, and treat finalized attempt rows as immutable. Callback evidence is deduplicated in the inbox and updates the delivery projection; it does not rewrite the original send attempt.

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

Use PostgreSQL enums for small, stable, code-owned values. Use lookup tables for owner-managed taxonomies and `VARCHAR` plus a reviewed allow-list for intentionally extensible or policy-pending values.

Every enum below is a distinct PostgreSQL type. Persisted values must match the owning lifecycle or classification contract exactly. Where a workflow is decision-gated, the enum defines the vocabulary only; it does not approve the workflow or enable the feature.

### Identity, actors, and access

- `user_status`: `pending_verification`, `active`, `suspended`, `closure_pending`, `closed`.
- `actor_type`: `user`, `organization_member`, `tenant`, `platform_admin`, `support_operator`, `system`, `provider`, `anonymous`. Actor context is attribution metadata, not an authorization grant.
- `verification_purpose`: `registration`, `phone_change`, `email_change`, `recovery`, `tenant_link`, `invitation_acceptance`.
- `verification_challenge_state`: `pending`, `verified`, `expired`, `locked`, `superseded`.
- `delivery_status`: `queued`, `processing`, `sent`, `delivery_unknown`, `delivered`, `failed_retryable`, `failed_terminal`, `cancelled`. `sent` means provider acceptance; `delivered` requires provider delivery evidence.
- `organization_status`: `provisioning`, `active`, `suspended`, `closure_pending`, `closed`.
- `membership_status`: `active`, `suspended`, `revoked`. Invitation is a separate aggregate.
- `invitation_status`: `pending`, `accepted`, `declined`, `expired`, `revoked`.
- `assignment_status`: `active`, `revoked`. Reassignment creates a new assignment record; revocation is retained as history.
- `ownership_transfer_status`: `requested`, `awaiting_new_owner_acceptance`, `approved`, `completed`, `rejected`, `cancelled`, `expired`.
- `record_status`: `active`, `archived`. Reused only for simple record availability/archive lifecycle, including chart-of-accounts records; it is not a substitute for a domain workflow.

### Inventory, marketplace, and media

- `property_type`: `apartment_building`, `independent_house`, `gated_community`, `commercial`, `mixed_use`, `other`.
- `rental_unit_type`: `apartment`, `room`, `independent_house`, `studio`, `shop`, `office`, `other`.
- `area_unit`: `square_feet`, `square_metre`, `square_yard`.
- `furnishing_status`: `unfurnished`, `semi_furnished`, `fully_furnished`.
- `operational_availability`: `available`, `reserved`, `maintenance`, `unavailable`; `reserved` is gated by the approved hold/reservation model.
- `listing_status`: `draft`, `published`, `paused`, `unpublished`, `expired`, `archived`.
- `media_publication_state`: `private`, `pending_review`, `published`, `unpublished`, `rejected`. `published` requires an approved public derivative and a valid published-listing relationship.
- `application_status`: `submitted`, `under_review`, `more_information_requested`, `approved`, `rejected`, `withdrawn`, `expired`, `converted`.
- `viewing_status`: `requested`, `proposed`, `confirmed`, `completed`, `cancelled`, `declined`, `no_show`, `expired`.
- `moderation_case_status`: `submitted`, `under_review`, `actioned`, `dismissed`, `appealed`, `resolved`.
- `moderation_action_type`: `warning`, `temporary_hold`, `pause_listing`, `hide_listing`, `remove_listing`. Account or organization suspension uses its own governed lifecycle, not this listing-action enum.
- `moderation_action_status`: `scheduled`, `active`, `expired`, `revoked`.

### Tenant, tenancy, and agreements

- `tenant_verification_status`: `unverified`, `pending`, `verified`, `rejected`, `expired`.
- `tenant_profile_status`: `draft`, `active`, `restricted`, `archived`.
- `document_verification_status`: `pending`, `verified`, `rejected`, `expired`. This records a document-review outcome; it does not prove identity or tenancy eligibility by itself.
- `tenancy_status`: `draft`, `pending_approval`, `active`, `notice_period`, `suspended` (only if approved), `ended`, `rejected`, `cancelled`.
- `agreement_status`: `draft`, `active`, `terminated`, `voided` (agreement aggregate).
- `agreement_version_status`: `draft`, `pending_signature`, `partially_signed`, `executed`, `superseded`, `voided`.
- `signature_status`: `pending`, `signed`, `declined`, `expired`, `revoked`.

### Billing, collections, and accounting

- `rent_schedule_status`: `draft`, `scheduled`, `active`, `superseded`, `ended`, `cancelled`.
- `billing_frequency`: `monthly` for the initial specification. Add another persisted value only after the billing policy and schedule-generation tests are approved.
- `invoice_type`: `rent`, `utility`, `maintenance_charge`, `fee`, `credit_note`, `other`; tax/legal review required before a type is used for a tax document.
- `invoice_document_status`: `draft`, `issued`, `voided`, `credited`.
- `credit_note_status`: `draft`, `issued`, `voided`. An issued credit note is an immutable document; voiding is permitted only under the approved accounting/legal procedure.
- `allocation_status`: `active`, `reversed`.
- `payment_channel`: `online_gateway`, `offline_manual`.
- `payment_attempt_status`: `created`, `order_requested`, `order_created`, `provider_order_outcome_unknown`, `checkout_pending`, `payment_outcome_unknown`, `awaiting_reconciliation`, `review_required`, `succeeded`, `failed`, `cancelled`, `expired`.
- `payment_method`: `card`, `net_banking`, `upi`, `cash`, `bank_transfer`, `other`.
- `payment_source`: `gateway`, `owner_direct`, `manual_adjustment`, `other`.
- `payment_status`: `confirmed`, `reversed`, `disputed`. Pending offline claims are not payments.
- `offline_submission_status`: `pending_confirmation`, `confirmed`, `rejected`, `cancelled` (ADR-020; cancellation only when the command/policy is enabled).
- `refund_status`: `requested`, `pending_approval`, `provider_submission_pending`, `submitted`, `outcome_unknown`, `succeeded`, `failed`, `rejected`, `review_required`.
- `settlement_status`: `pending`, `partially_settled`, `settled`, `settlement_exception`. Direct/offline collections have no gateway settlement row; any `not_applicable` display is derived and is not a persisted settlement value.
- `deposit_status`: `expected`, `partially_received`, `held`, `settlement_pending`, `partially_refunded`, `refunded`, `partially_deducted`, `closed`, `disputed`.
- `deposit_transaction_type`: `receipt`, `deduction`, `refund`, `adjustment`, `reversal`.
- `account_type`: `asset`, `liability`, `equity`, `income`, `expense`.
- `debit_or_credit`: `debit`, `credit`.
- `ledger_transaction_status`: `draft`, `posted`, `reversed`.
- `adjustment_status`: `requested`, `pending_approval`, `approved`, `rejected`, `posted`, `cancelled`.
- `financial_period_status`: `open`, `closed`. Reopening a period returns its status to `open` and records the reopening actor/reason in immutable audit history.

### Operations, platform catalogue, and infrastructure

- `expense_status`: `draft`, `submitted`, `approved`, `rejected`, `paid`, `voided`, `reversed`.
- `maintenance_priority`: `low`, `normal`, `high`, `urgent`.
- `maintenance_status`: `open`, `assigned`, `in_progress`, `blocked`, `resolved`, `closed`, `reopened`, `cancelled`.
- `comment_visibility`: `tenant_visible`, `staff_only`.
- `notification_channel`: `in_app`, `email`, `sms`, `web_push`, `mobile_push`. Push channels are future adapters and remain disabled until their launch gate passes.
- `job_status`: `queued`, `scheduled`, `running`, `succeeded`, `retry_wait`, `dead_letter`, `cancelled`.
- `subscription_status`: `trialing`, `active`, `past_due`, `grace_period`, `suspended`, `cancel_at_period_end`, `cancelled`, `expired`.
- `plan_status`: `draft`, `in_review`, `published`, `retired`, `archived`.
- `support_ticket_status`: `open`, `triaged`, `in_progress`, `waiting_for_user`, `resolved`, `closed`, `reopened`.
- `idempotency_status`: `processing`, `completed`, `failed_retryable`, `failed_terminal`.
- `webhook_processing_status`: `received`, `signature_verified`, `processing`, `processed`, `retry_wait`, `failed_terminal`, `ignored`.
- `inbox_processing_status`: `received`, `processing`, `processed`, `retry_wait`, `dead_letter`.
- `reconciliation_batch_status`: `created`, `importing`, `reconciling`, `review_required`, `closed`, `failed`.
- `reconciliation_match_status`: `unmatched`, `matched`, `exception`, `resolved`, `ignored`.

The following fields intentionally are **not** PostgreSQL enums in this specification:
- `signer_type VARCHAR(60)`: agreement-template party role; Legal/Product must approve the allowed role keys and required signer set.
- `proration_method VARCHAR(40)`: billing-policy key; remains unset/NULL or a reviewed value until the proration decision is approved.
- `adjustment_type VARCHAR(60)`, `agreement_type VARCHAR(80)`, `document_type VARCHAR(80)`, `item_type VARCHAR(80)`, `source_type VARCHAR(60)`, `source_reference_type VARCHAR(80)`, `aggregate_type`, `event_type`, `resource_type`, `target_type`, provider keys, MIME types and notification type keys: extensible identifiers, not lifecycle enums.
- Chart-of-accounts `accounts.status` uses `record_status`; there is no separate `account_status` enum.

Do not use enums for amenities, expense categories, custom tags, or admin-managed document categories. Do not add an enum value merely because a UI label or provider status string exists; normalize external statuses at the adapter boundary.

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
- Notification deliveries: recipient/status/next attempt; unique delivery deduplication key.
- Notification attempts: unique delivery/attempt number; provider message reference where supported.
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
- [SaaS Subscriptions, Plans and Entitlements](SAAS-SUBSCRIPTIONS.md)
- [Database Migration Plan](DATABASE-MIGRATIONS.md)
- [Authentication](AUTHENTICATION.md)
- [Authorization](AUTHORIZATION.md)
- [Financial Domain](FINANCIAL-DOMAIN.md)
- [Payment Flows](PAYMENT-FLOWS.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)


---

# 12. Canonical field-level schema contract

This section expands abbreviated entity descriptions in Section 3. It is the field-level reference for implementation planning. Where an earlier shorthand conflicts with this section, use this section and update the affected ERD/constraint/migration document before implementation.

## 12.1 Shared column conventions

| Column pattern | PostgreSQL type | Rule |
|---|---|---|
| `id` | UUID | Primary key; generated by the application or a database-supported UUID default |
| `organization_id` | UUID | Required on organization-owned records; part of composite foreign keys |
| `created_at` | TIMESTAMPTZ(3) | Required; server/database generated |
| `updated_at` | TIMESTAMPTZ(3) | Required only for mutable records; update on every accepted mutation |
| `archived_at` | TIMESTAMPTZ(3) NULL | Soft-archive marker; not an authorization bypass |
| `version` | INTEGER | Optimistic concurrency token on high-contention mutable aggregates |
| `created_by_member_id` | UUID NULL | Organization actor attribution; null only for trusted system/bootstrap workflows |
| `actor_user_id` | UUID NULL | Global user actor where a membership does not apply |
| `currency` | CHAR(3) | Required for every monetary amount; validate ISO 4217 code in application policy |
| `amount` | NUMERIC(19,4) proposed | Exact decimal; final scale is an unresolved global decision |
| `metadata` | JSONB | Only for bounded, versioned, non-authoritative metadata; never replace relational columns for core invariants |

Do not mechanically add `updated_at` to immutable or append-only tables. Audit events, issued invoice lines, posted ledger entries, delivery attempts, webhook evidence, and transition-history records should not be rewritten merely to maintain a uniform timestamp pattern.

### PostgreSQL and Prisma mapping rules

- Use `String @db.Uuid` for UUIDs, `DateTime @db.Timestamptz(3)` for instants, and `DateTime @db.Date` for calendar dates.
- Use `Decimal @db.Decimal(19, 4)` for proposed money storage. Prisma Decimal must be serialized explicitly; never coerce a Decimal to a JavaScript `number` for arithmetic.
- Use `BigInt` for byte counts and monotonic numeric sequence values that may exceed 32-bit integer range.
- Use `Json @db.JsonB` only where the schema calls for JSONB. Validate JSON payload versions at runtime.
- Use `String @db.Inet` for IP addresses only after validating the address syntax at the input boundary.
- Use text for opaque provider references when provider length/character guarantees are not stable; use bounded VARCHAR only after the adapter contract imposes a maximum.
- Use explicit database mappings (`@map`, `@@map`) and explicit delete behavior for every relation.
- Enum values are persisted identifiers. Renaming one requires a migration and compatibility plan.

## 12.2 Identity and authentication tables

### `users`

| Column | Type | Null/default | Contract |
|---|---|---|---|
| id | UUID PK | generated | Global identity |
| name | VARCHAR(160) | NOT NULL | Display name; do not use as unique identity |
| email | VARCHAR(320) | NOT NULL | Required user-entered email; registration requires both email and mobile |
| email_normalized | VARCHAR(320) | NOT NULL | Canonical matching/index value; derived server-side |
| email_verified_at | TIMESTAMPTZ(3) | NULL | Set only after successful email challenge |
| phone_e164 | VARCHAR(16) | NOT NULL | Canonical international phone |
| phone_verified_at | TIMESTAMPTZ(3) | NULL | Set only after a valid challenge |
| status | user_status | NOT NULL | Account lifecycle; access is denied unless active |
| last_authenticated_at | TIMESTAMPTZ(3) | NULL | Successful authentication time |
| created_at / updated_at | TIMESTAMPTZ(3) | NOT NULL | Creation and mutable profile update times |
| closed_at | TIMESTAMPTZ(3) | NULL | Closure marker, if the account lifecycle policy requires it |

**Indexes and constraints:** primary key; unique normalized email and canonical phone according to the pending-registration reservation policy; status/created_at index. Do not unique-index unnormalized display email as an alternative policy.

**Localization preference proposal:** user-level `preferred_locale` (validated BCP 47 tag from the product-supported allow-list) may be added to `users` or a dedicated user-preferences record after Product/Engineering confirms ownership and default/fallback behavior. An organization `default_communication_locale` is a separate optional proposal and must not be conflated with the existing `currency` or `timezone` columns. This document does not apply a migration or select the final persistence shape; see `LOCALIZATION-AND-I18N.md`.

### `credentials`

| Column | Type | Null/default | Contract |
|---|---|---|---|
| id | UUID PK | generated | Credential row |
| user_id | UUID FK users | NOT NULL, UNIQUE | One password credential per user in the initial password-only model |
| password_hash | TEXT | NOT NULL | Argon2id encoded hash; never plaintext or reversible encryption |
| password_changed_at | TIMESTAMPTZ(3) | NOT NULL | Last password change |
| created_at / updated_at | TIMESTAMPTZ(3) | NOT NULL | Lifecycle timestamps |

Credential-method expansion (passkeys/OAuth) must use a separate credential-type model or a clearly versioned extension; do not place provider secrets in this table.

### `sessions`

| Column | Type | Null/default | Contract |
|---|---|---|---|
| id | UUID PK | generated | Session identity |
| user_id | UUID FK users | NOT NULL | Session owner |
| token_hash | VARCHAR(128) | NOT NULL, UNIQUE | Hash of high-entropy opaque cookie token; raw token exists only in the cookie/client handoff |
| created_at | TIMESTAMPTZ(3) | NOT NULL | Session creation |
| expires_at | TIMESTAMPTZ(3) | NOT NULL | Absolute expiry |
| revoked_at | TIMESTAMPTZ(3) | NULL | Explicit revocation |
| last_used_at | TIMESTAMPTZ(3) | NULL | Activity observation; do not extend indefinitely without policy |
| user_agent | TEXT | NULL | Bounded and sanitized diagnostic metadata |
| ip_address | INET | NULL | Security metadata; retention-limited |
| rotated_from_session_id | UUID FK sessions | NULL | Optional lineage for security rotation |

Indexes: user_id/expires_at; partial active-session lookup where revoked_at is null. A session is valid only when unexpired, unrevoked, user active, and any required security-version checks pass.

### `phone_verification_challenges`

| Column | Type | Null/default | Contract |
|---|---|---|---|
| id | UUID PK | generated | Challenge identity |
| user_id | UUID FK users | NULL | Null for pending-registration challenge only when the pending-registration policy uses this table |
| destination_e164 | VARCHAR(16) | NOT NULL | Destination frozen at issuance |
| purpose | verification_purpose | NOT NULL | Prevent challenge reuse for another action |
| code_hash | TEXT | NULL | Server-generated OTP hash; null when provider-managed challenge is used |
| provider_reference | VARCHAR(160) | NULL | Provider challenge identifier; never a secret |
| verification_state | verification_challenge_state | NOT NULL | Pending, verified, expired, locked, superseded (canonical challenge lifecycle) |
| delivery_state | delivery_status | NOT NULL | queued, processing, sent, delivery_unknown, delivered, failed_retryable, failed_terminal, cancelled; independent from verification state |
| attempt_count | INTEGER | NOT NULL DEFAULT 0 | Bounded failed verification attempts |
| send_count | INTEGER | NOT NULL DEFAULT 0 | Bounded issuance/resend count |
| expires_at | TIMESTAMPTZ(3) | NOT NULL | Challenge expiry |
| consumed_at | TIMESTAMPTZ(3) | NULL | Successful single use |
| superseded_at | TIMESTAMPTZ(3) | NULL | Replaced by a newer challenge |
| created_at | TIMESTAMPTZ(3) | NOT NULL | Issuance time |

**Canonical model:** challenge verification state and message delivery state are separate columns and dimensions. A provider timeout can leave `delivery_state = delivery_unknown` while an OTP that reached the handset remains valid for verification. A later delivery callback updates only `delivery_state`; it never changes a verified challenge. Do not reintroduce a combined `verification_status` enum.

### `email_verification_challenges`

Use the same challenge/delivery separation as phone challenges, with `destination_email` VARCHAR(320), optional `user_id`, `purpose`, `token_hash` or provider reference, `verification_state`, `delivery_state`, `attempt_count`, `send_count`, `expires_at`, `consumed_at`, `superseded_at`, and `created_at`. Never persist a raw verification token.

### `password_reset_tokens`

Columns: `id UUID PK`; `user_id UUID NOT NULL FK`; `token_hash VARCHAR(128) NOT NULL UNIQUE`; `expires_at TIMESTAMPTZ(3) NOT NULL`; `consumed_at TIMESTAMPTZ(3) NULL`; `created_at TIMESTAMPTZ(3) NOT NULL`; `request_id VARCHAR(100) NULL`. Enforce single use and short expiry in the application plus conditional update.

### `login_attempts`

Columns: `id UUID PK`; `normalized_identifier VARCHAR(320) NOT NULL`; `user_id UUID NULL FK`; `ip_address INET NULL`; `device_fingerprint_hash VARCHAR(128) NULL`; `outcome login_attempt_outcome NOT NULL`; `risk_metadata JSONB NULL`; `created_at TIMESTAMPTZ(3) NOT NULL`. Never store password/OTP values or raw secrets. Apply strict retention and access controls.

## 12.3 Organization and authorization tables

### `organizations`

Columns: `id UUID PK`; `primary_owner_id UUID NOT NULL FK users`; `name VARCHAR(160) NOT NULL`; `slug VARCHAR(100) NOT NULL`; `currency CHAR(3) NOT NULL DEFAULT 'INR'`; `timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata'`; `status organization_status NOT NULL`; `created_at`; `updated_at`; `closed_at TIMESTAMPTZ NULL`. Slug uniqueness scope (global vs per-account) must be confirmed; do not silently allow ambiguous public workspace URLs. Add `UNIQUE(id, primary_owner_id)` only as part of the selected owner-membership constraint strategy.

### `organization_members`

Columns: `id UUID PK`; `organization_id UUID NOT NULL`; `user_id UUID NOT NULL`; `status membership_status NOT NULL`; `joined_at TIMESTAMPTZ NULL`; `invited_by_member_id UUID NULL`; `created_at`; `updated_at`; `revoked_at TIMESTAMPTZ NULL`. Unique (organization_id, user_id) for one current membership identity; expose UNIQUE (organization_id, id) for composite child FKs. Membership status is distinct from role grants.

### `organization_invitations`

Columns: `id UUID PK`; `organization_id UUID NOT NULL`; `invited_email_normalized VARCHAR(320) NULL`; `invited_phone_e164 VARCHAR(16) NULL`; `token_hash VARCHAR(128) NOT NULL UNIQUE`; `invited_by_member_id UUID NOT NULL`; `intended_role_id UUID NULL`; `status invitation_status NOT NULL`; `expires_at TIMESTAMPTZ(3) NOT NULL`; `accepted_by_user_id UUID NULL`; `accepted_at TIMESTAMPTZ(3) NULL`; `declined_at TIMESTAMPTZ(3) NULL`; `revoked_at TIMESTAMPTZ(3) NULL`; `created_at TIMESTAMPTZ(3) NOT NULL`. Require at least one destination; invitation acceptance must re-verify recipient control and active organization state.

### `permissions`

Columns: `id UUID PK`; `key VARCHAR(120) NOT NULL UNIQUE`; `description VARCHAR(500) NOT NULL`; `resource VARCHAR(80) NOT NULL`; `action VARCHAR(80) NOT NULL`; `security_plane security_plane NOT NULL`; `is_sensitive BOOLEAN NOT NULL DEFAULT false`; `created_at TIMESTAMPTZ(3) NOT NULL`. Permission keys are code-owned identifiers; never accept a new arbitrary key from ordinary clients.

### `organization_roles` and `organization_role_permissions`

`organization_roles`: `id UUID PK`; `organization_id UUID NULL` (null only for approved system templates); `key VARCHAR(80) NOT NULL`; `name VARCHAR(120) NOT NULL`; `description VARCHAR(500) NULL`; `is_system BOOLEAN NOT NULL DEFAULT false`; `created_by_member_id UUID NULL`; `created_at`; `updated_at`; `archived_at NULL`. Unique role key within its ownership scope. System templates cannot be edited by an organization.

`organization_role_permissions`: `organization_role_id UUID NOT NULL`; `permission_id UUID NOT NULL`; `created_at TIMESTAMPTZ(3) NOT NULL`; primary/unique key on role + permission. Only permissions in the organization security plane may be attached.

### `member_roles`

Columns: `id UUID PK`; `organization_id UUID NOT NULL`; `organization_member_id UUID NOT NULL`; `organization_role_id UUID NOT NULL`; `granted_by_member_id UUID NOT NULL`; `granted_at TIMESTAMPTZ(3) NOT NULL`; `revoked_at TIMESTAMPTZ(3) NULL`; `reason VARCHAR(500) NULL`. Enforce all related rows in the same organization. Preserve revoked grants as history; use a partial unique index for one active identical grant when applicable.

### `property_assignments`

Columns: `id UUID PK`; `organization_id UUID NOT NULL`; `property_id UUID NOT NULL`; `organization_member_id UUID NOT NULL`; `status assignment_status NOT NULL`; `assigned_by_member_id UUID NOT NULL`; `assigned_at TIMESTAMPTZ(3) NOT NULL`; `revoked_at TIMESTAMPTZ(3) NULL`. Assignment is scoped authorization metadata, not ownership; an unassigned manager must not gain access from a client-supplied property ID.

### Platform role tables

- `platform_roles`: `id`, unique `key`, `name`, `description`, `is_system`, timestamps. No `organization_id`.
- `platform_role_permissions`: `platform_role_id`, `permission_id`, created_at; only platform-plane permissions.
- `platform_admin_grants`: `id`, `user_id`, `platform_role_id`, `status`, `granted_by_user_id`, `approved_by_user_id NULL`, `reason`, `starts_at`, `expires_at NULL`, `revoked_at NULL`, timestamps. High-risk grants require a distinct approval/audit policy.

### `ownership_transfers`

Columns: `id UUID PK`; `organization_id UUID NOT NULL`; `current_owner_user_id UUID NOT NULL`; `proposed_owner_user_id UUID NOT NULL`; `status ownership_transfer_status NOT NULL`; `reason TEXT NOT NULL`; `requested_at TIMESTAMPTZ(3) NOT NULL`; `accepted_at TIMESTAMPTZ(3) NULL`; `approved_at TIMESTAMPTZ(3) NULL`; `completed_at TIMESTAMPTZ(3) NULL`; `expires_at TIMESTAMPTZ(3) NOT NULL`; `created_at`; `updated_at`. A completed transfer and owner/membership grants must commit atomically.

## 12.4 Property inventory tables

### `properties`

Columns: `id`; `organization_id`; `name VARCHAR(160)`; `property_type`; `description TEXT NULL`; `address_line_1 VARCHAR(240)`; `address_line_2 VARCHAR(240) NULL`; `locality VARCHAR(160) NULL`; `city VARCHAR(120)`; `state VARCHAR(120)`; `postal_code VARCHAR(16)`; `country_code CHAR(2) DEFAULT 'IN'`; `latitude NUMERIC(9,6) NULL`; `longitude NUMERIC(9,6) NULL`; `status record_status`; `archived_at NULL`; `created_at`; `updated_at`. Latitude/longitude must be range-checked; do not infer coordinates from an unverified address.

### `buildings`

Columns: `id`; `organization_id`; `property_id`; `name VARCHAR(120)`; `code VARCHAR(60) NULL`; `status record_status`; `created_at`; `updated_at`; `archived_at NULL`. A building is optional and always belongs to one property.

### `floors`

Columns: `id`; `organization_id`; `property_id`; `building_id`; `floor_number VARCHAR(30)`; `name VARCHAR(100) NULL`; `sort_order INTEGER DEFAULT 0`; `created_at`; `updated_at`; `archived_at NULL`. The model must prevent a floor from referencing a different building/property/organization combination.

### `rental_units`

Columns: `id`; `organization_id`; `property_id`; `building_id UUID NULL`; `floor_id UUID NULL`; `unit_number VARCHAR(80)`; `unit_number_normalized VARCHAR(80)`; `unit_type rental_unit_type`; `description TEXT NULL`; `bedrooms SMALLINT NULL`; `bathrooms NUMERIC(4,1) NULL`; `area_value NUMERIC(12,2) NULL`; `area_unit area_unit NULL`; `furnishing_status furnishing_status NULL`; `default_rent NUMERIC(19,4) NULL`; `currency CHAR(3) DEFAULT 'INR'`; `record_status`; `operational_availability`; `archived_at NULL`; `version INTEGER DEFAULT 1`; timestamps. Check bedrooms >= 0, bathrooms >= 0, area > 0 when supplied, and default_rent >= 0. Do not persist occupancy as a manually editable value.

### `amenities`, `property_amenities`, `unit_amenities`

`amenities`: `id`; `organization_id UUID NULL`; `key VARCHAR(80)`; `label VARCHAR(120)`; `category VARCHAR(80) NULL`; `is_active BOOLEAN DEFAULT true`; timestamps. Null organization is reserved for a platform-wide catalogue if that option is approved.

Join tables each contain `id UUID PK` (or a composite primary key if no independent history is required), `organization_id`, parent id (`property_id` or `rental_unit_id`), `amenity_id`, `created_at`. Unique parent/amenity pair. Composite FKs enforce scope. Global-vs-workspace amenity policy remains unresolved.

### `property_media` and `unit_media`

Each table contains `id`; `organization_id`; parent id; `storage_key TEXT`; `original_filename VARCHAR(255)`; `mime_type VARCHAR(120)`; `size_bytes BIGINT`; `media_category`; `visibility`; `sort_order INTEGER DEFAULT 0`; `uploaded_by_member_id UUID NULL`; `created_at`; `archived_at NULL`. Store object key and verified metadata, not a client-provided URL. A private object must never become public by changing only a UI flag.

## 12.5 Marketplace and applicant tables

### `listings`

Columns: `id`; `organization_id`; `rental_unit_id`; `title VARCHAR(180)`; `description TEXT`; `advertised_rent NUMERIC(19,4)`; `currency CHAR(3)`; `display_deposit NUMERIC(19,4) NULL`; `available_from DATE NULL`; `status listing_status`; `published_at TIMESTAMPTZ(3) NULL`; `unpublished_at TIMESTAMPTZ(3) NULL`; `expires_at TIMESTAMPTZ(3) NULL`; `created_by_member_id UUID NOT NULL`; `version INTEGER DEFAULT 1`; `created_at`; `updated_at`; `archived_at NULL`. Add a check for nonnegative amounts and a publication guard at the use-case layer.

### `listing_revisions` (recommended when edits to live listings must be historically recoverable)

Columns: `id UUID PK`; `organization_id`; `listing_id`; `revision_number INTEGER`; `snapshot JSONB` (versioned, validated, and public-field-only); `created_by_member_id`; `created_at`; `published_at NULL`. Unique (listing_id, revision_number). This is an audit snapshot, not a replacement for normalized current listing fields; approve it only if legal/product history needs the exact public representation.

### `listing_media`

Columns: `id`; `organization_id`; `listing_id`; `storage_key TEXT`; `mime_type VARCHAR(120)`; `size_bytes BIGINT`; `sort_order INTEGER DEFAULT 0`; `publication_state media_publication_state`; `created_at`. A listing media row may point only to an approved media object owned by the same organization. Public projection includes only explicitly published media.

### `saved_listings`

Columns: `id`; `user_id`; `listing_id`; `created_at`. Unique (user_id, listing_id). Saving is a preference only and never creates a hold/reservation.

### `rental_applications`

Columns: `id`; `organization_id`; `listing_id`; `applicant_user_id UUID NULL`; `tenant_profile_id UUID NULL`; `applicant_name VARCHAR(160)`; `applicant_email VARCHAR(320) NULL`; `applicant_phone_e164 VARCHAR(16)`; `message TEXT NULL`; `status application_status`; `submitted_at TIMESTAMPTZ(3)`; `reviewed_by_member_id UUID NULL`; `reviewed_at TIMESTAMPTZ(3) NULL`; `withdrawn_at TIMESTAMPTZ(3) NULL`; timestamps. Keep submitted contact snapshot separate from a later-updated user profile. Public applicant data is not automatically a tenant profile.

### `application_status_history` and `application_internal_notes`

History: `id`, `organization_id`, `application_id`, `from_status NULL`, `to_status`, `actor_type`, `actor_user_id NULL`, `actor_member_id NULL`, `reason_code NULL`, `reason_text NULL`, `created_at`. Append-only.

Internal notes: `id`, `organization_id`, `application_id`, `author_member_id`, `body TEXT`, `created_at`, `edited_at NULL`, `deleted_at NULL` only if note correction/deletion policy permits; keep access staff-only and audit changes.

### `property_viewings`

Columns: `id`; `organization_id`; `listing_id`; `rental_application_id UUID NULL`; `applicant_user_id UUID NULL`; `requested_start_at TIMESTAMPTZ(3) NULL`; `proposed_start_at TIMESTAMPTZ(3) NULL`; `scheduled_start_at TIMESTAMPTZ(3) NULL`; `duration_minutes SMALLINT NULL`; `status viewing_status`; `assigned_member_id UUID NULL`; `cancelled_by_user_id UUID NULL`; `cancelled_by_member_id UUID NULL`; `cancellation_reason TEXT NULL`; timestamps. Enforce duration > 0 when present. Conflict policy must check staff, unit, and time under transaction-safe locking/exclusion rules where required.

### `listing_reports` and `moderation_actions`

Report: `id`; `listing_id`; `reporter_user_id UUID NULL`; `reason_code VARCHAR(80)`; `details TEXT NULL`; `status moderation_case_status`; `created_at`; `reviewed_by_platform_grant_id UUID NULL`; `reviewed_at NULL`.

Action: `id`; `platform_admin_grant_id`; `target_type VARCHAR(80)`; `target_id UUID`; `action moderation_action_type`; `reason TEXT`; `effective_at`; `expires_at NULL`; `status moderation_action_status`; `created_at`. A polymorphic target cannot use a normal FK; for critical targets use typed target FKs or verify existence and scope in a controlled service. Moderation records are immutable evidence.

## 12.6 Tenant, tenancy, and agreement tables

### `tenant_profiles`

Columns: `id`; `organization_id`; `user_id UUID NULL`; `full_name VARCHAR(180)`; `email VARCHAR(320) NULL`; `phone_e164 VARCHAR(16) NULL`; `date_of_birth DATE NULL`; `verification_status tenant_verification_status`; `status tenant_profile_status`; `created_by_member_id UUID NULL`; `archived_at NULL`; timestamps. Collect date of birth only when there is a documented purpose. Partial unique organization/user link may be used if policy permits one profile per user per organization.

### `tenant_documents`

Columns: `id`; `organization_id`; `tenant_profile_id`; `document_type VARCHAR(80)` or approved lookup FK; `storage_key TEXT`; `original_filename VARCHAR(255)`; `mime_type VARCHAR(120)`; `size_bytes BIGINT`; `checksum_sha256 CHAR(64)`; `verification_status document_verification_status`; `uploaded_by_member_id`; `verified_by_member_id UUID NULL`; `verified_at NULL`; `expires_at NULL`; `retention_until NULL`; `created_at`; `archived_at NULL`. Private-only. A document storage key is not an access token.

### `tenant_invitations`

Columns: `id`; `organization_id`; `tenant_profile_id`; `destination_e164 VARCHAR(16)`; `token_hash VARCHAR(128) UNIQUE`; `status invitation_status`; `expires_at`; `accepted_by_user_id UUID NULL`; `accepted_at NULL`; `created_at`. Token is single-use; link profile only after proof of contact control and duplicate-identity checks.

### `tenancies`

Columns: `id`; `organization_id`; `rental_unit_id`; `primary_tenant_profile_id`; `start_date DATE`; `end_date DATE NULL`; `status tenancy_status`; `activated_at TIMESTAMPTZ(3) NULL`; `move_in_at TIMESTAMPTZ(3) NULL`; `move_out_at TIMESTAMPTZ(3) NULL`; `created_by_member_id`; `approved_by_member_id UUID NULL`; `termination_reason TEXT NULL`; `version INTEGER DEFAULT 1`; timestamps. Use DATE for contractual occupancy boundaries; actual move-in/out observations remain timestamps. Decide half-open interval semantics before the exclusion constraint migration.

### `tenancy_occupants`

Columns: `id`; `organization_id`; `tenancy_id`; `tenant_profile_id`; `occupant_role occupant_role`; `is_primary BOOLEAN DEFAULT false`; `valid_from DATE`; `valid_to DATE NULL`; `created_at`; `updated_at`. Unique/partial constraints must prevent duplicate active occupant links and enforce one primary tenant according to the chosen model. Do not assume all occupants are independently liable tenants.

### `rental_agreements` and `agreement_versions`

`rental_agreements`: `id`; `organization_id`; `tenancy_id`; `agreement_type VARCHAR(80)`; `status agreement_status`; `current_version INTEGER`; `created_at`; `updated_at`.

`agreement_versions`: `id`; `organization_id`; `rental_agreement_id`; `version INTEGER`; `storage_key TEXT`; `checksum_sha256 CHAR(64)`; `effective_from DATE`; `effective_to DATE NULL`; `status agreement_version_status`; `issued_at NULL`; `executed_at NULL`; `created_by_member_id`; `signature_provider_reference VARCHAR(180) NULL`; `created_at`. Unique agreement/version; an executed version is immutable; upload/issue is not execution.

### `agreement_signatures`

Columns: `id`; `organization_id`; `agreement_version_id`; `signer_type VARCHAR(60)`; `signer_user_id UUID NULL`; `signer_tenant_profile_id UUID NULL`; `signer_name_snapshot VARCHAR(180)`; `status signature_status`; `provider_reference VARCHAR(180) NULL`; `signed_at TIMESTAMPTZ(3) NULL`; `evidence_storage_key TEXT NULL`; `evidence_checksum_sha256 CHAR(64) NULL`; `created_at`. Do not store private signing secrets or unnecessary biometric/identity payload.

### `tenancy_status_history`

Columns: `id`; `organization_id`; `tenancy_id`; `from_status tenancy_status NULL`; `to_status tenancy_status`; `actor_type actor_type`; `actor_user_id UUID NULL`; `actor_member_id UUID NULL`; `reason TEXT NULL`; `request_id VARCHAR(100) NULL`; `created_at`. Append-only and written in the same transaction as the protected state change.

## 12.7 Rent schedule and invoice tables

### `rent_schedules`

Columns: `id`; `organization_id`; `tenancy_id`; `status rent_schedule_status`; `currency CHAR(3)`; `created_by_member_id`; `created_at`; `updated_at`; `archived_at NULL`. This is the schedule aggregate; values and effective dates live in immutable/versioned schedule versions.

### `rent_schedule_versions`

Columns: `id`; `organization_id`; `rent_schedule_id`; `version INTEGER`; `base_rent NUMERIC(19,4)`; `billing_frequency billing_frequency`; `billing_day SMALLINT`; `due_day SMALLINT`; `grace_period_days SMALLINT DEFAULT 0`; `effective_from DATE`; `effective_to DATE NULL`; `proration_method VARCHAR(40) NULL`; `created_by_member_id`; `created_at`. Unique schedule/version. Check positive rent/nonnegative grace/day ranges. Effective ranges cannot overlap. The final relationship to recurring line items must be approved.

### `rent_schedule_items` (recommended for recurring charges beyond base rent)

Columns: `id`; `organization_id`; `rent_schedule_version_id`; `item_type VARCHAR(80)`; `description VARCHAR(300)`; `quantity NUMERIC(12,4) DEFAULT 1`; `unit_amount NUMERIC(19,4)`; `currency CHAR(3)`; `tax_category VARCHAR(80) NULL`; `effective_from DATE`; `effective_to DATE NULL`; `created_at`. Use for separately itemized recurring utility/parking/service charges; do not store tax rate assumptions without qualified tax review.

### `invoices`

Columns: `id`; `organization_id`; `tenancy_id`; `invoice_number VARCHAR(80)`; `invoice_type invoice_type`; `billing_period_start DATE NULL`; `billing_period_end DATE NULL`; `billing_key VARCHAR(180) NULL` (server-generated identity for an idempotent invoice-generation command); `issue_date DATE`; `due_date DATE`; `currency CHAR(3)`; `subtotal NUMERIC(19,4)`; `tax_total NUMERIC(19,4)`; `discount_total NUMERIC(19,4)`; `total_amount NUMERIC(19,4)`; `status invoice_document_status`; `issued_at TIMESTAMPTZ(3) NULL`; `voided_at TIMESTAMPTZ(3) NULL`; `void_reason TEXT NULL`; `created_by_member_id`; `created_at`; `updated_at`. Store document lifecycle, not a mutable paid/overdue status. Balance and settlement are derived from issued total, credit notes, valid allocations, and approved adjustments.

### `invoice_items`

Columns: `id`; `organization_id`; `invoice_id`; `line_number SMALLINT`; `item_type VARCHAR(80)`; `description VARCHAR(500)`; `quantity NUMERIC(12,4)`; `unit_amount NUMERIC(19,4)`; `line_subtotal NUMERIC(19,4)`; `tax_amount NUMERIC(19,4)`; `discount_amount NUMERIC(19,4)`; `line_total NUMERIC(19,4)`; `source_reference_type VARCHAR(80) NULL`; `source_reference_id UUID NULL`; `created_at`. Persist the calculation snapshot (quantity, unit price, rounding, tax/discount result); do not recompute issued totals from mutable source terms.

### `credit_notes` and `credit_note_items`

Credit note: `id`; `organization_id`; `invoice_id`; `credit_number VARCHAR(80)`; `reason TEXT`; `currency CHAR(3)`; `total_amount NUMERIC(19,4)`; `status credit_note_status`; `issued_at TIMESTAMPTZ(3) NULL`; `created_by_member_id`; `created_at`.

Credit lines: `id`; `organization_id`; `credit_note_id`; `line_number SMALLINT`; `description VARCHAR(500)`; `amount NUMERIC(19,4)`; `tax_amount NUMERIC(19,4)`; `created_at`. Credit notes are separate immutable adjustment documents; their effect on the invoice balance is calculated, not destructive rewriting.

### `invoice_number_sequences`

Columns: `id`; `organization_id`; `series_key VARCHAR(40)`; `financial_year_key VARCHAR(20)`; `next_number BIGINT`; `updated_at TIMESTAMPTZ(3)`. Unique organization/series/year. Allocate under a row lock or atomic update; gaps after rollback may be acceptable depending on legal numbering policy, which requires review.

## 12.8 Payment, provider, and settlement tables

### `payment_attempts`

Columns: `id`; `organization_id`; `payer_user_id UUID NULL`; `tenant_profile_id UUID NULL`; `invoice_id UUID NULL`; `provider VARCHAR(40)`; `provider_account_key VARCHAR(100) NULL` (stable merchant/account namespace); `channel payment_channel`; `idempotency_key VARCHAR(160)`; `request_hash CHAR(64)`; `amount NUMERIC(19,4)`; `currency CHAR(3)`; `status payment_attempt_status`; `provider_order_id VARCHAR(160) NULL`; `provider_payment_id VARCHAR(160) NULL`; `checkout_expires_at TIMESTAMPTZ(3) NULL`; `outcome_checked_at TIMESTAMPTZ(3) NULL`; `failure_code VARCHAR(100) NULL`; `failure_message_safe TEXT NULL`; timestamps. An attempt is intent/progress, not confirmed collection. Internal idempotency record is canonical for replay; attempt key is an optional convenience field with matching unique scope.

### `payment_attempt_allocations` (required only if one checkout attempt can target multiple invoices)

Columns: `id`; `organization_id`; `payment_attempt_id`; `invoice_id`; `intended_amount NUMERIC(19,4)`; `currency CHAR(3)`; `created_at`. Use this table instead of a single `payment_attempts.invoice_id` as the sole intent when the product permits one checkout to pay multiple invoices. The single-invoice field may remain as a convenience only if it cannot disagree with the child rows.

### `payments`

Columns: `id`; `organization_id`; `payment_attempt_id UUID NULL`; `payer_tenant_profile_id UUID NULL`; `amount NUMERIC(19,4)`; `currency CHAR(3)`; `method payment_method`; `source payment_source`; `provider VARCHAR(40) NULL`; `provider_account_key VARCHAR(100) NULL`; `provider_payment_id VARCHAR(160) NULL`; `status payment_status`; `received_at TIMESTAMPTZ(3) NULL`; `recorded_by_member_id UUID NULL`; `confirmed_by_member_id UUID NULL`; `offline_payment_submission_id UUID NULL UNIQUE` (FK to `offline_payment_submissions`, same organization); `external_reference VARCHAR(180) NULL`; timestamps. One canonical confirmed collection per provider-account/payment identity. Settlement is separate. All changes after confirmation use reversal/adjustment facts.

### `payment_allocations`

Columns: `id`; `organization_id`; `payment_id`; `invoice_id`; `amount NUMERIC(19,4)`; `currency CHAR(3)`; `status allocation_status`; `allocated_at TIMESTAMPTZ(3)`; `created_by_member_id UUID NULL`; `reversed_at TIMESTAMPTZ(3) NULL`; `reversal_reason TEXT NULL`; `created_at`. Currency must match payment, invoice, and allocation. Active allocation sum cannot exceed payment available amount or invoice outstanding balance; enforce using serialized transaction/locking, not a row CHECK.

### `refunds`

Columns: `id`; `organization_id`; `payment_id`; `idempotency_key VARCHAR(160)`; `request_hash CHAR(64)`; `amount NUMERIC(19,4)`; `currency CHAR(3)`; `reason TEXT`; `status refund_status`; `provider VARCHAR(40) NULL`; `provider_account_key VARCHAR(100) NULL`; `provider_refund_id VARCHAR(160) NULL`; `requested_by_member_id UUID NULL`; `approved_by_member_id UUID NULL`; `submitted_at TIMESTAMPTZ(3) NULL`; `succeeded_at TIMESTAMPTZ(3) NULL`; `failure_code VARCHAR(100) NULL`; timestamps. Reserve in-flight refund amount to prevent concurrent over-refund; only verified success reduces refundable value.

### `payment_webhook_events`

Columns: `id`; `provider VARCHAR(40)`; `provider_account_key VARCHAR(100)`; `provider_event_id VARCHAR(180)`; `event_type VARCHAR(120)`; `provider_event_created_at TIMESTAMPTZ(3) NULL`; `received_at TIMESTAMPTZ(3)`; `signature_verified BOOLEAN`; `payload_hash CHAR(64)`; `payload_storage_key TEXT NULL`; `processing_status webhook_processing_status`; `attempt_count INTEGER DEFAULT 0`; `processed_at TIMESTAMPTZ(3) NULL`; `last_error_code VARCHAR(100) NULL`; `created_at TIMESTAMPTZ(3)`. Unique provider/account/event. Do not store raw request payload in ordinary logs; retain encrypted evidence only when justified.

### `gateway_settlements` and `gateway_settlement_items`

Settlement: `id`; `organization_id`; `provider`; `provider_settlement_id VARCHAR(180)`; `currency CHAR(3)`; `gross_amount NUMERIC(19,4)`; `fee_amount NUMERIC(19,4)`; `tax_on_fee_amount NUMERIC(19,4)`; `net_amount NUMERIC(19,4)`; `status settlement_status`; `expected_at TIMESTAMPTZ(3) NULL`; `settled_at TIMESTAMPTZ(3) NULL`; `bank_reference VARCHAR(180) NULL`; timestamps.

Settlement item: `id`; `organization_id`; `gateway_settlement_id`; `payment_id UUID NULL`; `provider_reference VARCHAR(180)`; `gross_amount NUMERIC(19,4)`; `fee_amount NUMERIC(19,4)`; `net_amount NUMERIC(19,4)`; `currency CHAR(3)`; `match_status reconciliation_match_status`; `created_at`. A settlement is provider/bank movement, not a new customer payment.

### `offline_payment_submissions` (canonical pending offline aggregate; ADR-020)

Columns: `id UUID PK`; `organization_id UUID NOT NULL`; `payer_tenant_profile_id UUID NULL`; `tenancy_id UUID NULL`; `property_id UUID NULL`; `amount NUMERIC(19,4) NOT NULL`; `currency CHAR(3) NOT NULL`; `method payment_method NOT NULL`; `source payment_source NOT NULL`; `status offline_submission_status NOT NULL`; `received_at TIMESTAMPTZ(3) NOT NULL`; `recorded_at TIMESTAMPTZ(3) NOT NULL`; `submitted_by_member_id UUID NOT NULL`; `received_by_member_id UUID NULL`; `confirmed_by_member_id UUID NULL`; `confirmed_at TIMESTAMPTZ(3) NULL`; `rejected_by_member_id UUID NULL`; `rejected_at TIMESTAMPTZ(3) NULL`; `rejection_reason_key VARCHAR(80) NULL`; `rejection_note TEXT NULL`; `external_reference VARCHAR(180) NULL`; `normalized_reference VARCHAR(180) NULL`; `receiving_account_key VARCHAR(100) NULL`; `evidence_storage_key TEXT NULL`; `evidence_checksum_sha256 CHAR(64) NULL`; `verification_method_key VARCHAR(80) NULL`; `verification_reference VARCHAR(180) NULL`; `self_confirmed BOOLEAN NOT NULL DEFAULT false`; `policy_version VARCHAR(80) NOT NULL`; `idempotency_key_hash CHAR(64) NOT NULL`; `request_hash CHAR(64) NOT NULL`; `version INTEGER NOT NULL DEFAULT 1`; timestamps. Pending/rejected/cancelled submissions are not payments. A confirmed submission has exactly one linked canonical payment; use same-organization FKs, unique payment link, actor/time/status checks and append-only events.

## 12.9 Deposits, adjustments, and accounting tables

### `security_deposits`

Columns: `id`; `organization_id`; `tenancy_id`; `currency CHAR(3)`; `expected_amount NUMERIC(19,4)`; `status deposit_status`; `created_at`; `updated_at`. One or more deposits per tenancy is a product/accounting decision. Prefer position calculations from immutable transactions.

### `deposit_transactions`

Columns: `id`; `organization_id`; `security_deposit_id`; `transaction_type deposit_transaction_type`; `amount NUMERIC(19,4)`; `currency CHAR(3)`; `reason TEXT NULL`; `payment_id UUID NULL`; `reversal_of_transaction_id UUID NULL` (references the original deposit transaction in the same organization); `recorded_by_member_id UUID NULL`; `approved_by_member_id UUID NULL`; `occurred_at TIMESTAMPTZ(3)`; `created_at TIMESTAMPTZ(3)`. Reversals are new append-only rows; do not update the original movement. Append-only. Corrections use reversal rows; enforce aggregate held-balance limits transactionally.

### `financial_adjustments`

Columns: `id`; `organization_id`; `source_type VARCHAR(60)`; `source_id UUID`; `adjustment_type VARCHAR(60)`; `amount NUMERIC(19,4)`; `currency CHAR(3)`; `reason TEXT`; `status adjustment_status`; `requested_by_member_id`; `approved_by_member_id UUID NULL`; `posted_ledger_transaction_id UUID NULL`; timestamps. Because source_id is polymorphic, it is not a true FK; use typed relations or dedicated adjustment tables where referential integrity is required.

### `accounts`

Columns: `id`; `organization_id`; `account_code VARCHAR(40)`; `name VARCHAR(160)`; `account_type account_type`; `currency CHAR(3) NULL`; `is_system BOOLEAN DEFAULT false`; `status record_status`; timestamps. Unique organization/account_code. Chart-of-accounts templates and who can create accounts require accounting policy.

### `ledger_transactions`

Columns: `id`; `organization_id`; `source_type VARCHAR(60)`; `source_id UUID`; `transaction_date DATE`; `description VARCHAR(500)`; `status ledger_transaction_status`; `idempotency_key VARCHAR(180)`; `posted_at TIMESTAMPTZ(3) NULL`; `reversal_of_id UUID NULL`; `created_by_member_id UUID NULL`; `created_at TIMESTAMPTZ(3)`. Posted journals are immutable. Reversal is a new journal referencing the original. Enforce source/idempotency uniqueness under explicit scope.

### `ledger_entries`

Columns: `id`; `organization_id`; `ledger_transaction_id`; `account_id`; `entry_side debit_or_credit`; `amount NUMERIC(19,4)`; `currency CHAR(3)`; `property_id UUID NULL`; `tenancy_id UUID NULL`; `created_at`. Amount is strictly positive; entry_side carries debit/credit meaning. Each posted journal must balance per currency and contain at least two lines. Do not also add debit_amount and credit_amount fields.

### `reconciliation_batches` and `reconciliation_items`

Batch: `id`; `organization_id UUID NULL` (null for platform-level provider reconciliation only when supported); `source VARCHAR(60)`; `provider_account_key VARCHAR(100) NULL`; `period_start DATE`; `period_end DATE`; `status reconciliation_batch_status`; `file_storage_key TEXT NULL`; `import_reference VARCHAR(180) NULL`; `currency CHAR(3) NULL`; `created_by_user_id UUID NULL`; `created_at`; `closed_at NULL`.

Item: `id`; `reconciliation_batch_id`; `external_reference VARCHAR(180)`; `amount NUMERIC(19,4)`; `currency CHAR(3)`; `effective_at TIMESTAMPTZ(3) NULL`; `internal_payment_id UUID NULL`; `internal_refund_id UUID NULL`; `internal_settlement_id UUID NULL`; `match_status reconciliation_match_status`; `exception_code VARCHAR(100) NULL`; `resolved_at NULL`; `created_at`. One item must not match unrelated internal records simultaneously.

### `financial_periods` (optional)

Columns: `id`; `organization_id`; `period_start DATE`; `period_end DATE`; `status financial_period_status`; `closed_by_member_id UUID NULL`; `closed_at TIMESTAMPTZ(3) NULL`; `reopened_by_member_id UUID NULL`; `reopen_reason TEXT NULL`; timestamps. Period close policy and reopening authority require accounting approval.

## 12.10 Expenses, maintenance, notification, and infrastructure tables

### `expense_categories`

Columns: `id`; `organization_id`; `name VARCHAR(120)`; `normalized_name VARCHAR(120)`; `code VARCHAR(40) NULL`; `status record_status`; `created_at`; `updated_at`. Unique normalized category name/code within organization as decided.

### `expenses`

Columns: `id`; `organization_id`; `property_id UUID NULL`; `rental_unit_id UUID NULL`; `category_id`; `description VARCHAR(500)`; `amount NUMERIC(19,4)`; `currency CHAR(3)`; `incurred_on DATE`; `paid_at TIMESTAMPTZ(3) NULL`; `vendor_name VARCHAR(180) NULL`; `reference VARCHAR(160) NULL`; `status expense_status`; `recorded_by_member_id`; `approved_by_member_id UUID NULL`; timestamps. Require unit/property consistency and same-organization category. Keep incurred date and payment date distinct.

### `expense_attachments`

Columns: `id`; `organization_id`; `expense_id`; `storage_key TEXT`; `mime_type VARCHAR(120)`; `size_bytes BIGINT`; `uploaded_by_member_id`; `created_at`. Storage objects are private by default.

### `maintenance_requests`

Columns: `id`; `organization_id`; `property_id`; `rental_unit_id UUID NULL`; `tenancy_id UUID NULL`; `requested_by_user_id UUID NULL`; `requested_by_tenant_profile_id UUID NULL`; `title VARCHAR(180)`; `description TEXT`; `priority maintenance_priority`; `status maintenance_status`; `assigned_member_id UUID NULL`; `reported_at TIMESTAMPTZ(3)`; `preferred_access_from TIMESTAMPTZ(3) NULL`; `preferred_access_to TIMESTAMPTZ(3) NULL`; `resolved_at TIMESTAMPTZ(3) NULL`; `version INTEGER DEFAULT 1`; timestamps. Requester identity must be resolved and authorized; tenant access must tie to an authorized tenancy/occupant relationship.

### `maintenance_comments`

Columns: `id`; `organization_id`; `maintenance_request_id`; `author_user_id`; `body TEXT`; `visibility comment_visibility`; `created_at`; `edited_at NULL`. Staff-only comments are excluded from tenant projections.

### `maintenance_attachments` and `maintenance_status_history`

Attachments: `id`; `organization_id`; `maintenance_request_id`; `storage_key`; `mime_type`; `size_bytes`; `uploaded_by_user_id`; `visibility`; `created_at`.

History: `id`; `organization_id`; `maintenance_request_id`; `from_status maintenance_status NULL`; `to_status maintenance_status`; `actor_user_id UUID NULL`; `actor_member_id UUID NULL`; `reason TEXT NULL`; `created_at`. History rows are append-only.

### `notifications`

Columns: `id`; `organization_id UUID NULL`; `recipient_user_id`; `type VARCHAR(100)`; `title VARCHAR(180)`; `body TEXT`; `resource_type VARCHAR(80) NULL`; `resource_id UUID NULL`; `read_at TIMESTAMPTZ(3) NULL`; `created_at`. A resource reference does not grant access; the linked resource is authorized separately.

### `notification_deliveries`

Columns: `id`; `notification_id UUID NULL`; `recipient_user_id`; `channel notification_channel`; `provider VARCHAR(40)`; `provider_message_id VARCHAR(180) NULL`; `deduplication_key VARCHAR(180)`; `status delivery_status`; `attempt_count INTEGER DEFAULT 0`; `next_attempt_at TIMESTAMPTZ(3) NULL`; `sent_at TIMESTAMPTZ(3) NULL`; `delivered_at TIMESTAMPTZ(3) NULL`; `last_error_code VARCHAR(100) NULL`; `created_at`; `updated_at`. Provider acceptance and user-device delivery are distinct facts.

### `notification_delivery_attempts`

Columns: `id UUID PK`; `notification_delivery_id UUID NOT NULL`; `attempt_number SMALLINT NOT NULL`; `provider VARCHAR(40) NOT NULL`; `provider_account_key VARCHAR(100) NULL`; `provider_message_id VARCHAR(180) NULL`; `outcome VARCHAR(40) NOT NULL`; `started_at TIMESTAMPTZ(3) NOT NULL`; `completed_at TIMESTAMPTZ(3) NULL`; `safe_error_code VARCHAR(100) NULL`; `retry_after_at TIMESTAMPTZ(3) NULL`; `created_at TIMESTAMPTZ(3) NOT NULL`. Unique `(notification_delivery_id, attempt_number)`. The controlled outcome values are `started`, `accepted`, `rejected_retryable`, `rejected_terminal`, and `unknown`; this is not a PostgreSQL enum. Insert before calling the provider and finalize once the request result is resolved; finalized rows are immutable. Keep raw provider payloads out of this table. Provider callbacks are durably deduplicated through `inbox_events` and update the current delivery projection without rewriting the original attempt.

### `notification_preferences`

Recommended normalized shape: `id`; `user_id`; `organization_id UUID NULL`; `notification_type VARCHAR(100)`; `channel notification_channel`; `enabled BOOLEAN`; `updated_at`. Unique user/organization/type/channel. Security-critical verification and transactional notices must follow policy and cannot be silently disabled by a generic marketing preference.

### `audit_logs`

Columns: `id`; `organization_id UUID NULL`; `actor_user_id UUID NULL`; `actor_member_id UUID NULL`; `platform_admin_grant_id UUID NULL`; `action VARCHAR(120)`; `resource_type VARCHAR(100)`; `resource_id UUID NULL`; `reason TEXT NULL`; `request_id VARCHAR(100) NULL`; `ip_address INET NULL`; `user_agent TEXT NULL`; `safe_metadata JSONB`; `created_at TIMESTAMPTZ(3)`. Append-only to application roles; administrative correction must not rewrite historic evidence.

### `idempotency_records`

Columns: `id`; `scope VARCHAR(160)`; `idempotency_key VARCHAR(180)`; `request_hash CHAR(64)`; `status idempotency_status`; `resource_type VARCHAR(80) NULL`; `resource_id UUID NULL`; `response_code SMALLINT NULL`; `response_reference JSONB NULL`; `expires_at TIMESTAMPTZ(3)`; `created_at`; `updated_at`. Unique(scope, idempotency_key). Reuse with a different request_hash is a conflict; retention must exceed the maximum retry horizon.

### `outbox_events`

Columns: `id`; `aggregate_type VARCHAR(100)`; `aggregate_id UUID`; `event_type VARCHAR(140)`; `event_version SMALLINT`; `organization_id UUID NULL`; `payload JSONB`; `occurred_at TIMESTAMPTZ(3)`; `published_at TIMESTAMPTZ(3) NULL`; `attempt_count INTEGER DEFAULT 0`; `next_attempt_at TIMESTAMPTZ(3) NULL`; `last_error_code VARCHAR(100) NULL`; `created_at`. Outbox payloads must contain references and minimum event data, not private documents, secrets, OTPs, or payment credentials.

### `inbox_events`

Columns: `id`; `source VARCHAR(80)`; `external_event_id VARCHAR(180)`; `event_type VARCHAR(140)`; `event_version SMALLINT NULL`; `payload_hash CHAR(64)`; `received_at TIMESTAMPTZ(3)`; `processing_status inbox_processing_status`; `processed_at TIMESTAMPTZ(3) NULL`; `attempt_count INTEGER DEFAULT 0`; `last_error_code VARCHAR(100) NULL`. Unique(source, external_event_id). This is separate from provider-specific webhook evidence when their retention/security requirements differ.

## 12.11 SaaS subscription and support tables

These are later-phase tables. Keep them logically and financially separate from rent billing.

- `subscription_plans`: `id`, `plan_key VARCHAR(80) UNIQUE`, `name VARCHAR(120)`, `description TEXT NULL`, `status plan_status`, `created_at`, `updated_at`.
- `plan_entitlements`: `id`, `subscription_plan_id`, `entitlement_key VARCHAR(120)`, `limit_value BIGINT NULL`, `enabled BOOLEAN`, `configuration JSONB NULL`, timestamps; unique plan/entitlement.
- `subscriptions`: `id`, `organization_id`, `subscription_plan_id`, `status subscription_status`, `current_period_start DATE`, `current_period_end DATE`, `trial_ends_at TIMESTAMPTZ(3) NULL`, `cancel_at_period_end BOOLEAN`, `cancelled_at TIMESTAMPTZ(3) NULL`, timestamps. Enforce the approved one-current-subscription policy.
- `subscription_invoices`: `id`, `organization_id`, `subscription_id`, `invoice_number VARCHAR(80)`, `period_start DATE`, `period_end DATE`, `currency CHAR(3)`, `subtotal NUMERIC(19,4)`, `tax_total NUMERIC(19,4)`, `total_amount NUMERIC(19,4)`, `status invoice_document_status`, `issued_at NULL`, timestamps.
- `subscription_payments`: `id`, `organization_id`, `subscription_invoice_id`, `payment_attempt_id UUID NULL`, `amount NUMERIC(19,4)`, `currency CHAR(3)`, `status payment_status`, `provider_payment_id VARCHAR(160) NULL`, `received_at NULL`, timestamps.
- `support_tickets`: `id`, `requester_user_id`, `organization_id UUID NULL`, `category VARCHAR(80)`, `priority VARCHAR(30)`, `status support_ticket_status`, `subject VARCHAR(180)`, `description TEXT`, `assigned_platform_admin_grant_id UUID NULL`, timestamps.
- `support_access_grants`: `id`, `support_ticket_id`, `platform_admin_grant_id`, `organization_id`, `scope JSONB`, `reason TEXT`, `approved_by_platform_admin_grant_id UUID NULL`, `starts_at`, `expires_at`, `revoked_at NULL`, `created_at`. Build only if the support-access decision is approved; grant expiry and scope must be enforced on each use.

**Subscription schema refinement required before migration generation:** this first-pass list is not sufficient to preserve grandfathered commercial terms. Add an immutable `subscription_plan_versions` identity and bind `plan_entitlements` and `subscriptions` to the exact version (or an immutable equivalent snapshot). Add subscription invoice items with immutable price/quantity/period snapshots and a unique subscription-period charge identity. Add a dedicated subscription payment-attempt identity linked to a subscription invoice; do not use an untyped polymorphic payable ID that can point to either a rent invoice or subscription invoice. Add deduplicated usage-event identity and period counters/reservations if metered quotas are approved. Add scheduled plan-change history and explicit current-subscription uniqueness only after product decisions settle those semantics. Detailed requirements are in `SAAS-SUBSCRIPTIONS.md`. This is a proposed refinement, not an applied migration.

## 12.12 Support case persistence model

The detailed source of truth is `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md`. The tables below replace the minimal first-pass support row list in §12.11. This remains a proposed schema, not an applied migration.

### Core case and conversation records

- `support_tickets`: `id UUID PK`, `public_reference VARCHAR(32) UNIQUE NOT NULL`, `requester_user_id UUID NOT NULL`, `organization_id UUID NULL`, `channel_key VARCHAR(40) NOT NULL`, `category_key VARCHAR(80) NOT NULL`, `priority VARCHAR(2) NOT NULL`, `status support_ticket_status NOT NULL`, `subject VARCHAR(180) NOT NULL`, `locale VARCHAR(35) NULL`, `complaint_flag BOOLEAN NOT NULL DEFAULT false`, `statutory_review_required BOOLEAN NOT NULL DEFAULT false`, `policy_version VARCHAR(80) NULL`, `version INTEGER NOT NULL DEFAULT 1`, `received_at TIMESTAMPTZ(3) NOT NULL`, `resolved_at TIMESTAMPTZ(3) NULL`, `closed_at TIMESTAMPTZ(3) NULL`, timestamps. Requester is server-derived. Initial description is the first message, not a duplicate mutable column. `organization_id` is context only and grants no access.
- `support_messages`: `id UUID PK`, `support_ticket_id UUID NOT NULL`, `author_type actor_type NOT NULL`, `author_user_id UUID NULL`, `author_platform_admin_grant_id UUID NULL`, `visibility support_message_visibility NOT NULL`, `body_text TEXT NOT NULL`, `template_key VARCHAR(100) NULL`, `template_version VARCHAR(40) NULL`, redaction actor/time/reason fields, `created_at TIMESTAMPTZ(3) NOT NULL`. Visibility values are exactly `customer_visible` and `internal_only`; server command selects it.
- `support_case_events`: `id UUID PK`, `support_ticket_id UUID NOT NULL`, `sequence_no BIGINT NOT NULL`, `event_key VARCHAR(100) NOT NULL`, actor attribution, `from_status support_ticket_status NULL`, `to_status support_ticket_status NULL`, `reason_key VARCHAR(80) NULL`, `metadata JSONB NULL`, `request_id VARCHAR(120) NULL`, `correlation_id VARCHAR(120) NULL`, `occurred_at TIMESTAMPTZ(3) NOT NULL`. Append-only; unique case/sequence.
- `support_assignments`: `id UUID PK`, `support_ticket_id UUID NOT NULL`, `queue_key VARCHAR(80) NOT NULL`, `assigned_platform_admin_grant_id UUID NULL`, `assigned_by_platform_admin_grant_id UUID NOT NULL`, `handoff_reason_key VARCHAR(80) NULL`, `accepted_at TIMESTAMPTZ(3) NULL`, `started_at TIMESTAMPTZ(3) NOT NULL`, `ended_at TIMESTAMPTZ(3) NULL`, `created_at TIMESTAMPTZ(3) NOT NULL`. One active assignment per case.
- `support_tasks`: `id UUID PK`, `support_ticket_id UUID NOT NULL`, `task_key VARCHAR(100) NOT NULL`, `title VARCHAR(180) NOT NULL`, `status VARCHAR(24) NOT NULL`, queue/assignee, `due_at TIMESTAMPTZ(3) NULL`, completion fields, creator grant, timestamps and version. Internal only.
- `support_case_evidence` (conditional): `id UUID PK`, `support_ticket_id UUID NOT NULL`, `support_message_id UUID NULL`, `storage_key TEXT NOT NULL`, `object_version_id VARCHAR(180) NULL`, filename/type/size/checksum, `classification VARCHAR(40) NOT NULL` fixed to `PLATFORM_RESTRICTED`, `scan_status VARCHAR(24) NOT NULL`, `source_key VARCHAR(40) NOT NULL`, uploader actor, retention policy/until, quarantine/deletion timestamps and creation time. Attachments remain disabled until upload/security approval.

### Typed support links

Do not use an unconstrained `resource_type + resource_id` pointer. Use typed tables with `id`, `support_ticket_id`, non-null `organization_id`, typed target UUID, `relation_key VARCHAR(60)`, linking actor and timestamp, unique case/target, composite FK to `support_tickets(organization_id,id)` and exact target `(organization_id,id)`:
- `support_case_listing_links → listings`;
- `support_case_application_links → rental_applications`;
- `support_case_tenancy_links → tenancies`;
- `support_case_invoice_links → invoices`;
- `support_case_payment_links → payments`;
- `support_case_maintenance_links → maintenance_requests`;
- `support_case_subscription_links → subscriptions/subscription_invoices` with domain-specific constraints.
A link is context, never authorization. Validate the requester's relationship before creation and require a separate support grant to open private linked data.

### Separate clocks and statutory register

- `support_sla_instances`: one versioned internal target per case/target key, clock kind `internal_service`, policy version, elapsed/business-time basis, timezone where needed, start/due/met/breach timestamps and state.
- `support_sla_events`: append-only start/pause/resume/met/breach/cancel events for internal clocks.
- `support_statutory_grievances` (conditional after Legal approval): case, obligated legal entity and subject kind (`e_commerce_entity`, `marketplace_seller`, `intermediary` where counsel-approved), obligation rule key, service/supplier/consumer/content scope, jurisdiction/regime/instrument version and effective period, counsel applicability decision, designated officer appointment/deputy, source channel/external reference, source/authoritative receipt/ingestion/officer-recorded timestamps and receipt basis, immutable original complaint snapshot, separate officer-recorded snapshot/version/hash, applicable acknowledgement/resolution/recorded-copy evidence and versioned calculation policy.
- `support_intermediary_order_responses` (conditional): validated Rule 3(1)(d) court/Government order records with issuing authority/officer evidence, instrument hash, affected content/version, actual-knowledge time, validated actor, three-hour action deadline and removal/disablement evidence; also records Rule 3(2)(a)(ii) receipt/acknowledgement of Government/competent-authority/court orders, notices and directions without inventing a numeric deadline. Independent of a customer grievance/support ticket.
- `support_statutory_clock_instances` (conditional): one row per independent statutory clock attached to exactly one statutory grievance or authorised-order response, supporting applicable 48-hour/one-month, 24-hour/seven-day, narrow 36-hour, specified two-hour action and three-hour authorised-order clocks without conflating them.
- `support_statutory_clock_events` (conditional): append-only receipt, applicability, policy calculation, clock start/completion, acknowledgement, recorded-copy dispatch, 36-hour removal, two-hour remove/disable action, three-hour order response, preservation, GAC appeal/order/compliance, investigation, redressal, external escalation, breach and corrected-calculation evidence.
- `support_statutory_preservations` (conditional): specific Rule 3(1)(g) preservation records for removed/disabled information and associated records, preserving at least 180 days or longer where a lawful order requires it.
- `support_statutory_appeals` (conditional): digital GAC appeal intake through online dispute resolution, filing reference, decision/order and intermediary compliance-report evidence under Rule 3A(3)–(7).

Statutory clocks are never copied from or paused by internal SLA records. No statutory table/clock is enabled without a dated counsel applicability decision.

### Existing support access grants

Keep `support_access_grants` as the single governance-owned grant model from ADMIN-GOVERNANCE.md. Do not create a duplicate grant table. Every use rechecks case assignment, platform permission, scope, approver, start, expiry and revocation.

### Proposed support enum/controlled values

Add to the canonical enum/controlled vocabulary catalogue only after API/state-machine review:
- `support_message_visibility`: `customer_visible`, `internal_only`.
- `support_ticket_status`: retain the exact lifecycle values in §8.6; do not invent aliases.
- `support_sla_state`: `running`, `paused`, `met`, `breached`, `cancelled`.
- `support_evidence_scan_status`: `pending_scan`, `clean`, `rejected`, `scan_error`, `quarantined`.
- `support_task_status`: `open`, `in_progress`, `waiting`, `completed`, `cancelled`.
- Channel, category, event, relation, source and reason keys remain controlled strings with an owning catalogue; do not create an enum for unapproved intake providers.

## 12.13 Canonical enum and state alignment

The enum catalogue in Section 4 is the proposed persisted vocabulary. These separations are mandatory:

| Concern | Persisted field/type | Notes |
|---|---|---|
| Account lifecycle | `user_status` | `pending_verification`, `active`, `suspended`, `closure_pending`, `closed` |
| Challenge verification | `verification_challenge_state` | `pending`, `verified`, `expired`, `locked`, `superseded` |
| Challenge/message delivery | `delivery_status` | `queued`, `processing`, `sent`, `delivery_unknown`, `delivered`, retryable/terminal failure, `cancelled`; independent of challenge verification |
| Membership and invitation | `membership_status` + `invitation_status` | An invitation is not a membership state |
| Agreement aggregate/version/signature | `agreement_status`, `agreement_version_status`, `signature_status` | Aggregate, immutable version and individual signer are separate dimensions |
| Invoice document | `invoice_document_status` | `draft`, `issued`, `voided`, `credited` |
| Invoice settlement | Derived projection, not document status | Outstanding/unpaid/partial/paid/overdue from totals, credits, allocations and business date |
| Online payment attempt | `payment_attempt_status` | Exact canonical values are listed in Section 4; attempt does not prove collection |
| Confirmed collection | `payment_status` | `confirmed`, `reversed`, `disputed`; no pending state |
| Offline submission | `offline_submission_status` | `pending_confirmation`, `confirmed`, `rejected`, `cancelled`; ADR-020 Option B |
| Offline payment confirmation | `offline_payment_submissions` plus `payments.offline_payment_submission_id` after confirmation | Confirmation is a command and atomic effect, not a separate status enum or parallel confirmation aggregate; ADR-020 Option B |
| Gateway settlement | `settlement_status` | Pending/partial/settled/exception; not payment capture |
| Refund lifecycle | `refund_status` | Includes `outcome_unknown` and `review_required`; unknown remains reserved until authoritative resolution |
| Deposit position | `deposit_status` or reconciled projection | Immutable deposit transactions are balance source; status alone cannot authorize deduction/refund |
| Ledger posting | `ledger_transaction_status` | `draft`, `posted`, `reversed`; posted rows immutable |
| Provider webhook inbox | `webhook_processing_status` | Signature verification and processing are operational evidence, not payment status |
| Generic inbox | `inbox_processing_status` | Separate from provider-specific webhook evidence where retention/security differs |
| Notification delivery | `delivery_status` | Provider accepted/sent is not equivalent to device delivery |
| Background job | `job_status` | Retry/lease/dead-letter state is operational, not business success |
| Occupancy | Derived projection | From tenancy intervals/status and approved reserving states; never client-editable |
| Operational availability | `operational_availability` | Independent from occupancy and listing publication |

### Complete custom enum ownership and usage map

Every enum type declared in Section 4 must be used only for the column/decision shown below. A type with no implemented table yet remains a target specification, not permission to create a parallel field. Lifecycle owners are canonical in `STATE-MACHINES.md`; classification/value owners are the named domain specification.

| Enum type | Current/future column usage | Canonical owner |
|---|---|---|
| `user_status` | `users.status` | STATE-MACHINES §3.1 |
| `actor_type` | transition-history actor attribution | AUDIT-LOGGING §4.3; STATE-MACHINES history contracts |
| `verification_purpose` | phone/email verification challenge purpose | STATE-MACHINES §3.2; BUSINESS-RULES §31.2 |
| `verification_challenge_state` | verification challenge state | STATE-MACHINES §3.2 |
| `delivery_status` | challenge and notification delivery | STATE-MACHINES §8.3 |
| `organization_status` | `organizations.status` | STATE-MACHINES §4.1 |
| `membership_status` | `organization_members.status` | STATE-MACHINES §4.2 |
| `invitation_status` | organization and tenant invitations | STATE-MACHINES §4.3 |
| `assignment_status` | `property_assignments.status` | STATE-MACHINES §4.6 |
| `ownership_transfer_status` | `ownership_transfers.status` | STATE-MACHINES §4.4 |
| `record_status` | simple active/archive lifecycle (properties, buildings, floors, categories, chart accounts) | STATE-MACHINES §5.1 and domain-specific archive guards |
| `property_type` | `properties.property_type` | PRD §8.4; inventory value catalogue |
| `rental_unit_type` | `rental_units.unit_type` | PRD §8.4; inventory value catalogue |
| `area_unit` | `rental_units.area_unit` | PRD §8.4; measurement display contract |
| `furnishing_status` | `rental_units.furnishing_status` | PRD §8.4; inventory value catalogue |
| `operational_availability` | rental-unit operational availability | STATE-MACHINES §5.1 |
| `listing_status` | `listings.status` | STATE-MACHINES §5.2 |
| `media_publication_state` | `listing_media.publication_state` | STATE-MACHINES §5.7; FILE-STORAGE public derivative rules |
| `application_status` | `rental_applications.status` | STATE-MACHINES §5.3 |
| `viewing_status` | `property_viewings.status` | STATE-MACHINES §5.4 |
| `moderation_case_status` | `listing_reports.status` | STATE-MACHINES §5.5 |
| `moderation_action_type` | `moderation_actions.action` | ADMIN-GOVERNANCE §9; STATE-MACHINES §5.6 |
| `moderation_action_status` | `moderation_actions.status` | STATE-MACHINES §5.6 |
| `tenant_verification_status` | `tenant_profiles.verification_status` | STATE-MACHINES §6.1 |
| `tenant_profile_status` | `tenant_profiles.status` | STATE-MACHINES §6.1 |
| `document_verification_status` | `tenant_documents.verification_status` | STATE-MACHINES §6.4; FILE-STORAGE |
| `tenancy_status` | `tenancies.status` and status history | STATE-MACHINES §6.2 |
| `agreement_status` | agreement aggregate | STATE-MACHINES §6.3 |
| `agreement_version_status` | immutable agreement version | STATE-MACHINES §6.3 |
| `signature_status` | individual agreement signer status | STATE-MACHINES §6.3 |
| `rent_schedule_status` | `rent_schedules.status` | STATE-MACHINES §7.1 |
| `billing_frequency` | rent schedule frequency | FINANCIAL-DOMAIN §6; BUSINESS-RULES §12 |
| `invoice_type` | rent invoice/credit document type | FINANCIAL-DOMAIN §7 |
| `invoice_document_status` | immutable invoice document lifecycle | STATE-MACHINES §7.2 |
| `credit_note_status` | credit-note document lifecycle | STATE-MACHINES §7.10; FINANCIAL-DOMAIN §7.4 |
| `allocation_status` | payment-to-invoice allocation | FINANCIAL-DOMAIN §12 |
| `payment_channel` | payment attempt channel | FINANCIAL-DOMAIN §9–10 |
| `payment_attempt_status` | online payment attempt | STATE-MACHINES §7.3 |
| `payment_method` | collection method classification | FINANCIAL-DOMAIN §9–11 |
| `payment_source` | collection source classification | FINANCIAL-DOMAIN §9–11 |
| `payment_status` | confirmed collection record | STATE-MACHINES §7.4 |
| `offline_submission_status` | pending offline submission aggregate | STATE-MACHINES §7.5 |
| `refund_status` | refund operation | STATE-MACHINES §7.6 |
| `settlement_status` | gateway settlement record | STATE-MACHINES §7.4 |
| `deposit_status` | security-deposit position projection | STATE-MACHINES §7.7 |
| `deposit_transaction_type` | append-only deposit movement | STATE-MACHINES §7.7 |
| `account_type` | chart-of-accounts classification | FINANCIAL-DOMAIN §16.5 |
| `debit_or_credit` | ledger-entry side | FINANCIAL-DOMAIN §16.3 |
| `ledger_transaction_status` | journal lifecycle | STATE-MACHINES §7.8 |
| `adjustment_status` | financial adjustment request/posting | STATE-MACHINES §7.9; FINANCIAL-DOMAIN §7.4 |
| `financial_period_status` | optional accounting period control | STATE-MACHINES §7.11; FINANCIAL-DOMAIN period-close policy |
| `expense_status` | `expenses.status` | STATE-MACHINES §8.1 |
| `maintenance_priority` | maintenance priority classification | STATE-MACHINES §8.2 |
| `maintenance_status` | maintenance request lifecycle | STATE-MACHINES §8.2 |
| `comment_visibility` | maintenance comment disclosure | STATE-MACHINES §8.2; tenant/staff authorization |
| `notification_channel` | notification delivery channel | NOTIFICATIONS |
| `job_status` | durable background job lifecycle | STATE-MACHINES §8.4; BACKGROUND-JOBS |
| `subscription_status` | organization subscription lifecycle | STATE-MACHINES §8.5; SAAS-SUBSCRIPTIONS |
| `plan_status` | immutable SaaS plan catalogue lifecycle | STATE-MACHINES §8.7; SAAS-SUBSCRIPTIONS §6.2 |
| `support_ticket_status` | platform support case lifecycle | STATE-MACHINES §8.6 |
| `idempotency_status` | API command idempotency record | API-BUSINESS-LOGIC §5; WEBHOOKS-AND-IDEMPOTENCY |
| `webhook_processing_status` | provider webhook inbox processing | PAYMENT-FLOWS §6; WEBHOOKS-AND-IDEMPOTENCY |
| `inbox_processing_status` | generic durable inbox processing | BACKGROUND-JOBS; WEBHOOKS-AND-IDEMPOTENCY |
| `reconciliation_batch_status` | provider/bank import batch | FINANCIAL-DOMAIN; PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK |
| `reconciliation_match_status` | settlement/reconciliation line match | FINANCIAL-DOMAIN; PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK |

`account_status`, `signer_type` and `proration_method` are deliberately not enum types: the first reuses `record_status`, and the latter two remain controlled string keys until their policy catalogues are approved. Dynamic labels, provider raw values and UI copy must never be added as enum values without a reviewed migration.


Do not add `partially_paid` or `overdue` to the immutable invoice document enum. Do not equate payment-attempt `succeeded` with gateway settlement `settled`. Provider capture and bank settlement are separate facts.

## 12.14 Required relationship and index matrix

The following is the minimum relationship/index baseline; the exact SQL is owned by `DATABASE-CONSTRAINTS.md`.

| Child | Parent key | Required scope/integrity |
|---|---|---|
| organization_members | organizations + users | Unique current membership per organization/user |
| organization_invitations | organizations + inviting membership | Invitation actor belongs to same organization |
| member_roles | organization_members + organization_roles | Same organization; active grant uniqueness |
| property_assignments | properties + organization_members | Same organization |
| buildings | properties | Same organization |
| floors | buildings + properties | Same organization and same property |
| rental_units | properties + optional building/floor | Same organization and property |
| listings | rental_units | Same organization |
| listing_media | listings | Same organization; approved object metadata |
| rental_applications | listings + optional user/tenant profile | Organization copied from listing and checked by FK |
| property_viewings | listings + optional application + assignee | Same organization and resource scope |
| tenant_documents | tenant_profiles | Same organization; private storage |
| tenancies | rental_units + primary tenant profile | Same organization; date-overlap exclusion rule |
| tenancy_occupants | tenancies + tenant_profiles | Same organization; effective dates |
| agreement_versions | rental_agreements | Same organization; unique version |
| rent_schedule_versions | rent_schedules | Same organization; unique version and non-overlapping effective range |
| invoices | tenancies | Same organization; unique billing identity |
| invoice_items | invoices | Same organization; unique line number |
| credit_notes | invoices | Same organization; immutable issued adjustment |
| payment_attempt_allocations | attempts + invoices | Same organization/currency |
| payments | payment_attempts + tenant profiles | Same organization where linked |
| payment_allocations | payments + invoices | Same organization/currency; aggregate caps |
| refunds | payments | Same organization/currency; cumulative cap |
| deposit_transactions | security_deposits + optional payments | Same organization/currency |
| ledger_entries | ledger_transactions + accounts | Same organization/currency |
| expenses | properties + units + categories | Same organization; unit belongs to property |
| maintenance_requests | properties + optional unit/tenancy/assignee | Same organization; coherent property/unit/tenancy |
| notification_deliveries | notifications/users | Recipient identity consistent |
| notification_delivery_attempts | notification_deliveries | Same delivery; unique attempt number; finalized attempt history immutable |
| subscription records | organizations + plans | Subscription billing separated from tenant rent |
| support_messages | support_tickets + user/platform actor | Same case; visibility-specific projection |
| support_case_events | support_tickets + actor | Append-only, unique per-case sequence |
| support_assignments | support_tickets + platform grants | At most one active assignment per case |
| support_tasks | support_tickets + platform grants | Internal-only, case-scoped |
| support_case_evidence | support_tickets + optional support_messages + storage | Same case, private, scanned, retention/hold checked |
| support_case_*_links | support_tickets + typed organization resource | Same organization; link grants no target access |
| support_sla_instances/events | support_tickets + policy versions | Internal clock only; append-only events |
| support_statutory_grievances | support_tickets + legal applicability evidence | Conditional; legal entity/obligation-specific statutory record |
| support_intermediary_order_responses | legal entity + validated court/Government instrument + exact content reference | Conditional; standalone order-response aggregate, no synthetic support ticket |
| support_statutory_clock_instances/events | exactly one statutory grievance OR authorised-order response parent | Conditional; independent rule/obligation clock with matching event parent |
| support_statutory_preservations | statutory grievance OR intermediary order response/source trigger + exact object version | Conditional; Rule 3(1)(g) preservation, 180 days or longer where lawfully required |
| support_statutory_appeals | statutory grievance + digital ODR/GAC reference | Conditional; appeal/order/compliance record separate from grievance outcome |
| support_access_grants | support tickets + platform grants + organization | Case-scoped and time-bound |

Always index FK columns used in joins/authorization queries. Add composite indexes beginning with `organization_id` for common organization-scoped access paths. Do not add indexes speculatively to every column; verify representative plans and write amplification.

## 12.15 Schema generation and release workflow

1. Resolve the product decisions that affect columns, uniqueness, and date/currency semantics.
2. Update ERD and this logical schema together.
3. Translate one dependency-ordered domain slice into `schema.prisma`; do not attempt a one-shot schema dump from this prose.
4. Run Prisma format/validate/generate using the selected pinned version.
5. Generate a migration, inspect every SQL statement, and add PostgreSQL-only constraints/triggers in reviewed SQL.
6. Test a clean database and an upgrade from the previous migration.
7. Run positive, negative, and separate-connection concurrency tests for the new constraints.
8. Verify query plans, index names, FK indexing, and lock impact with representative data.
9. Rehearse migration and restore/forward-fix in a staging-like environment.
10. Update `ERD.md`, `DATABASE-CONSTRAINTS.md`, `DATABASE-MIGRATIONS.md`, tests, and implementation status in the same change set.
11. Only then merge and deploy through the approved migration job.

**Repository baseline note (verified on this documentation branch):** The root `package.json` lists Next.js, React, Tailwind, ESLint, and TypeScript dependencies, but no Prisma dependency. Fetching `prisma/schema.prisma` returned not found. Therefore this specification is not backed by an existing Prisma schema in that path, and no generated Prisma models/migrations are claimed by this documentation update. Recheck the implementation branch before introducing the ORM.

## 12.16 Decisions that must remain open until approved

| Decision | Affected design | Safe interim approach |
|---|---|---|
| Email required vs optional | users, registration | RESOLVED by PRD/AUTHENTICATION: email and mobile are both required at registration; email verification remains a separate decision |
| Money scale and rounding | Every money column, invoice, journal | One scale/policy globally; do not mix; use exact decimal |
| Pending phone reservation | users/challenges | Separate expiring reservation or transaction-safe challenge/account uniqueness |
| Tenant challenge states vs delivery states | verification tables/enums | Store separate state dimensions |
| Role templates vs org custom roles | role tables | Keep platform and org planes separate |
| Global vs organization amenities | amenities | Do not merge namespaces until catalog ownership is decided |
| Listing edits/revisions | listings/history | Keep current listing row and audit history; add revision snapshot only if needed |
| Multiple invoice target per checkout | payment_attempts | Use child attempt-allocation table if product supports multiple invoice intent |
| Tenancy interval inclusivity | tenancies exclusion constraint | Do not apply overlap SQL until half-open/inclusive semantics are approved |
| Multiple rent schedules | rent_schedules | Start with one clearly defined primary schedule only if product owner approves |
| Billing/proration/late fees/tax | schedule and invoice items | No invented tax rate or proration formula |
| Credit note and refund impact | invoice/credit/payment allocation | Keep documents and settlement projections separate |
| Offline confirmation | `offline_payment_submissions` plus canonical `payments` after confirmation | **RESOLVED — ADR-020 Option B.** Pending claims never enter `payments`; create one confirmed payment only after authorized confirmation. Do not add a pending payment row or optional parallel confirmation table. |
| Deposit multiplicity and dispute | deposit tables | Append-only transactions; no destructive balance edits |
| Chart of accounts and period close | accounting | Do not post journals until accountant-approved policy |
| Support elevation | support grants | No broad or implicit support access |
| Retention/erasure | personal documents, audit, financials | Follow DATA-LIFECYCLE and legal review; do not guess statutory durations |

## 12.17 Schema acceptance checklist — expanded

- [ ] Every model has a clear owning domain and lifecycle.
- [ ] Every persisted field has SQL type, nullability, default, normalization, and meaning.
- [ ] Registration rejects missing email or mobile; email verification state remains separate from requiredness.
- [ ] Challenge verification and provider delivery are independent dimensions.
- [ ] Platform and organization role tables cannot be mixed.
- [ ] Organization-owned references use same-organization composite keys.
- [ ] Every date is classified as DATE or TIMESTAMPTZ by business meaning.
- [ ] Every amount has a currency and uses an exact decimal type.
- [ ] Invoice document status is separated from settlement/overdue projection.
- [ ] Payment attempt, confirmed payment, refund, and gateway settlement are separate.
- [ ] Attempt/payment/refund/webhook idempotency has explicit scope and uniqueness.
- [ ] Deposits are not posted as rent income by default.
- [ ] Posted ledger journals balance per currency and are immutable.
- [ ] Polymorphic references are explicitly identified as lacking FK protection.
- [ ] Retention, deletion, archive, and legal-hold policies are referenced.
- [ ] Prisma schema generation, SQL migration, clean install, upgrade, and concurrency tests are completed before implementation is marked ready.
