# Database Schema Specification

PostgreSQL is the source of truth; Prisma is the access/migration layer. Use UUID primary keys, snake_case DB names, TIMESTAMPTZ(3), explicit status enums, organization_id scoping, and NUMERIC for money. Store phone numbers as canonical E.164 strings.

## Identity
- users: id, name, normalized unique email, required unique phone_e164, phone_verified_at, email_verified_at, status, timestamps.
- credentials: user_id, password_hash, changed_at.
- sessions: user_id, token_hash, expires_at, revoked_at, last_used_at, user-agent/IP metadata subject to retention.
- phone_verification_challenges: user/destination, token_hash or provider reference, purpose, expiry, attempts, consumed_at.
- password_reset_tokens, login_attempts.

## Workspace and authorization
- organizations: primary_owner_id, name, slug, currency INR, timezone Asia/Kolkata, status.
- organization_members: organization_id, user_id, status; unique org/user.
- invitations; roles; permissions; role_permissions; member_roles; property_assignments.

## Inventory
- properties: organization_id, name, type, address, city/state/pincode/country, status.
- buildings and floors are optional.
- rental_units: organization_id, property_id, optional building/floor, unit number/type, beds/baths/area, furnishing, occupancy, default rent, currency, status.
- amenities and join tables; property_media/unit_media store private object keys and metadata.

## Marketplace
- listings: organization_id, rental_unit_id, title, public description, rent/deposit display, available_from, status, publish/unpublish timestamps.
- listing_media; saved_listings unique user/listing; rental_applications; property_viewings; listing_reports.
Listing is an advertisement, not inventory or tenancy. Public serializers expose allow-listed fields only.

## Tenant and tenancy
- tenant_profiles: optional user link, legal/display name, contact, verification state.
- tenant_documents: organization scope, private storage key, type, verification.
- tenancies: organization_id, rental_unit_id, primary tenant, start/end dates, status, move-in/out.
- tenancy_occupants; rental_agreements with immutable versions; tenant_invitations.
Tenant profile is distinct from login account. Preserve historical tenancy.

## Billing
- rent_schedules; rent_schedule_versions with rent, billing/due day, grace period, effective_from/to.
- invoices with tenancy, invoice number/type, billing period, issue/due date, subtotal/tax/discount/total/currency/status.
- invoice_items with description, quantity, unit/total amount.
Issued invoice snapshots remain stable. Unique billing-period identity prevents duplicates.

## Payments and accounting
- payments: organization, payer, amount/currency/method/provider IDs/status, received time, actor/confirming user, idempotency key.
- payment_allocations: payment, invoice, allocated amount.
- refunds; payment_webhook_events unique provider/event ID.
- security_deposits and deposit_transactions.
- accounts, ledger_transactions, ledger_entries, financial_adjustments.
A payment can allocate to multiple invoices; an invoice can receive partial/multiple payments. Posted journals balance per currency. Deposits are not rent income.

## Operations and platform
expense_categories, expenses, maintenance_requests/comments/attachments, notifications/deliveries/preferences, subscription_plans, subscriptions, subscription_invoices/payments, audit_logs, support_tickets, moderation_actions, idempotency_records, outbox_events, invoice_number_sequences.

## Integrity requirements
Composite FKs prevent cross-org references. Owner must be active member. Exclusive tenancy date ranges cannot overlap. Rent schedule effective ranges cannot overlap. Payment allocations/refunds cannot exceed available amounts. Posted ledger entries balance. Critical state transitions are validated in domain services and constrained in DB where possible.
