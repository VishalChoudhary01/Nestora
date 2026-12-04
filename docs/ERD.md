# Nestora — Entity Relationship Diagram (ERD)

**Purpose:** Logical relational model for the approved product baseline.  
**Database:** PostgreSQL · **ORM:** Prisma  
**Notation:** One-to-many and optional relationships are shown in Mermaid. The diagrams intentionally omit many scalar fields; the entity catalogue and integrity notes define the expected semantics.

> This is a logical ERD, not a final generated Prisma schema. Before migrations, validate every relation, uniqueness rule, delete policy, index, date-range convention, and composite foreign key against PostgreSQL.

## 1. Identity, organization, and authorization

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : authenticates
  USERS ||--o{ CREDENTIALS : has
  USERS ||--o{ PHONE_VERIFICATION_CHALLENGES : verifies
  USERS ||--o{ ORGANIZATION_MEMBERS : joins
  USERS ||--o{ ORGANIZATIONS : primary_owner
  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : contains
  ORGANIZATIONS ||--o{ ORGANIZATION_INVITATIONS : invites
  ORGANIZATION_MEMBERS ||--o{ MEMBER_ROLES : receives
  ROLES ||--o{ MEMBER_ROLES : assigned
  ROLES ||--o{ ROLE_PERMISSIONS : grants
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : included
  ORGANIZATION_MEMBERS ||--o{ PROPERTY_ASSIGNMENTS : scoped
  PROPERTIES ||--o{ PROPERTY_ASSIGNMENTS : assigned
```

## 2. Property inventory and marketplace

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ PROPERTIES : owns
  PROPERTIES ||--o{ BUILDINGS : may_contain
  BUILDINGS ||--o{ FLOORS : may_contain
  PROPERTIES ||--o{ RENTAL_UNITS : contains
  BUILDINGS o|--o{ RENTAL_UNITS : groups
  FLOORS o|--o{ RENTAL_UNITS : groups
  PROPERTIES ||--o{ PROPERTY_MEDIA : has
  RENTAL_UNITS ||--o{ UNIT_MEDIA : has
  RENTAL_UNITS ||--o{ UNIT_AMENITIES : offers
  AMENITIES ||--o{ UNIT_AMENITIES : describes
  RENTAL_UNITS ||--o{ LISTINGS : advertised_by
  LISTINGS ||--o{ LISTING_MEDIA : displays
  USERS ||--o{ SAVED_LISTINGS : saves
  LISTINGS ||--o{ SAVED_LISTINGS : saved
  LISTINGS ||--o{ RENTAL_APPLICATIONS : receives
  USERS o|--o{ RENTAL_APPLICATIONS : applicant_account
  TENANT_PROFILES o|--o{ RENTAL_APPLICATIONS : applicant_profile
  LISTINGS ||--o{ PROPERTY_VIEWINGS : schedules
```

## 3. Tenant, tenancy, billing, and payments

```mermaid
erDiagram
  USERS o|--o| TENANT_PROFILES : account_link
  ORGANIZATIONS ||--o{ TENANT_PROFILES : manages
  TENANT_PROFILES ||--o{ TENANCIES : primary_tenant
  RENTAL_UNITS ||--o{ TENANCIES : occupied_over_time
  TENANCIES ||--o{ TENANCY_OCCUPANTS : includes
  TENANT_PROFILES ||--o{ TENANCY_OCCUPANTS : occupies
  TENANCIES ||--o{ RENTAL_AGREEMENTS : documented_by
  RENTAL_AGREEMENTS ||--o{ AGREEMENT_VERSIONS : versioned
  TENANCIES ||--o{ RENT_SCHEDULES : priced_by
  RENT_SCHEDULES ||--o{ RENT_SCHEDULE_VERSIONS : versioned
  TENANCIES ||--o{ INVOICES : billed
  INVOICES ||--|{ INVOICE_ITEMS : contains
  PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : allocates
  INVOICES ||--o{ PAYMENT_ALLOCATIONS : settled_by
  PAYMENTS ||--o{ REFUNDS : refunded_by
  TENANCIES ||--o{ SECURITY_DEPOSITS : secures
  SECURITY_DEPOSITS ||--o{ DEPOSIT_TRANSACTIONS : movement
```

## 4. Accounting and operations

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ EXPENSES : records
  PROPERTIES o|--o{ EXPENSES : incurred_at
  EXPENSE_CATEGORIES ||--o{ EXPENSES : classifies
  ORGANIZATIONS ||--o{ MAINTENANCE_REQUESTS : manages
  PROPERTIES ||--o{ MAINTENANCE_REQUESTS : located_at
  RENTAL_UNITS o|--o{ MAINTENANCE_REQUESTS : affects
  TENANT_PROFILES o|--o{ MAINTENANCE_REQUESTS : reported_by
  MAINTENANCE_REQUESTS ||--o{ MAINTENANCE_COMMENTS : has
  MAINTENANCE_REQUESTS ||--o{ MAINTENANCE_ATTACHMENTS : includes
  LEDGER_TRANSACTIONS ||--|{ LEDGER_ENTRIES : contains
  ACCOUNTS ||--o{ LEDGER_ENTRIES : posts_to
  ORGANIZATIONS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ NOTIFICATIONS : recipient
  NOTIFICATIONS ||--o{ NOTIFICATION_DELIVERIES : dispatched
  USERS ||--o{ NOTIFICATION_DELIVERIES : recipient
  NOTIFICATION_DELIVERIES ||--o{ NOTIFICATION_DELIVERY_ATTEMPTS : attempts
  ORGANIZATIONS ||--o{ SUBSCRIPTIONS : subscribes
  SUBSCRIPTION_PLANS ||--o{ SUBSCRIPTIONS : selected
  SUBSCRIPTIONS ||--o{ SUBSCRIPTION_INVOICES : billed
```

## 5. Entity catalogue and key attributes

### Identity
| Entity | Important attributes / rules |
|---|---|
| users | id, name, normalized email, required phone_e164, phone_verified_at, email_verified_at, status, timestamps. Unique canonical phone identity and normalized email according to account policy. |
| credentials | user_id, password_hash, changed_at. Password hash only; Argon2id. |
| sessions | user_id, token_hash, expires_at, revoked_at, last_used_at, created_at. Never persist raw cookie token. |
| phone_verification_challenges | user_id or pending-registration reference, destination_e164, purpose, token_hash/provider_ref, expires_at, attempts, consumed_at. Single-use and rate-limited. |
| password_reset_tokens | user_id, token_hash, expires_at, consumed_at. Single-use. |
| login_attempts | normalized identifier, IP/risk metadata, outcome, created_at; retention-limited. |

### Workspace and access control
| Entity | Important attributes / rules |
|---|---|
| organizations | id, primary_owner_id, name, slug, currency, timezone, status. One primary owner. |
| organization_members | organization_id, user_id, status, joined_at; unique (organization_id,user_id). |
| organization_invitations | organization_id, invited email/phone, role intent, token_hash, expiry, accepted_at. |
| roles / permissions | organization or platform role definitions and stable permission keys. |
| role_permissions | role_id, permission_id; unique pair. |
| member_roles | organization_member_id, role_id; unique pair. |
| property_assignments | organization_id, property_id, organization_member_id, assignment status. |

### Inventory and marketplace
| Entity | Important attributes / rules |
|---|---|
| properties | organization_id, name, type, address, city, state, postal_code, country, status. |
| buildings | organization_id, property_id, name/identifier. Optional hierarchy. |
| floors | organization_id, building_id, floor_number/name. Optional hierarchy. |
| rental_units | organization_id, property_id, optional building/floor, unit_number, type, area, bedrooms, bathrooms, furnishing, status, default rent/currency. |
| amenities | catalog entries; scoped or global catalog policy must be chosen before schema implementation. |
| unit_amenities | rental_unit_id, amenity_id; unique pair. |
| property_media / unit_media | private object_key, media type, sort order, metadata, uploader. |
| listings | organization_id, rental_unit_id, public title/description, display rent/deposit, available_from, status, published_at, unpublished_at. |
| listing_media | listing_id, object_key, order, public/private classification. |
| saved_listings | user_id, listing_id; unique pair. |
| rental_applications | listing_id, tenant/applicant identity, status, message, submitted_at, reviewed_by. |
| property_viewings | listing_id, applicant, scheduled_at, status, assigned staff. |
| listing_reports | listing_id, reporter, reason, moderation status. |

### Tenant and tenancy
| Entity | Important attributes / rules |
|---|---|
| tenant_profiles | organization_id, optional user_id, legal/display name, contact, verification state. A profile can exist before account linking. |
| tenant_documents | tenant_profile_id, private object key, document type, verification metadata, retention status. |
| tenancies | organization_id, rental_unit_id, primary_tenant_profile_id, start_date, end_date, status, move-in/out timestamps. Historical record retained. |
| tenancy_occupants | tenancy_id, tenant_profile_id, relationship/occupant metadata. |
| rental_agreements | tenancy_id, current status, agreement type, executed_at. |
| agreement_versions | agreement_id, version, private document key, effective dates, checksum, created_by; immutable versions. |
| tenant_invitations | tenant_profile_id, destination, token hash, expiry, accepted_at. |

### Rent, invoices, and payment
| Entity | Important attributes / rules |
|---|---|
| rent_schedules | tenancy_id, status, billing frequency, currency. |
| rent_schedule_versions | rent_schedule_id, amount, billing day, due day, grace days, effective_from/to. Non-overlapping effective ranges. |
| invoices | organization_id, tenancy_id, invoice_number, type, billing_period_start/end, issue/due date, totals, currency, status, issued_at. Issued snapshot immutable. |
| invoice_items | invoice_id, description, quantity, unit_amount, line_total, tax/discount metadata. |
| payments | organization_id, payer, amount, currency, method, source, provider/order/payment IDs, status, received_at, recorded_by, confirmed_by, idempotency_key. |
| payment_allocations | payment_id, invoice_id, amount, allocated_at. Unique/conditional semantics prevent over-allocation. |
| refunds | payment_id, amount, reason, provider_refund_id, status, initiated_by, timestamps. |
| notification_deliveries | notification_id, recipient_user_id, channel, provider, status, deduplication_key, next_attempt_at. Current delivery projection. |
| notification_delivery_attempts | notification_delivery_id, attempt_number, provider/account/message reference, normalized request outcome and timestamps. Finalized provider-request history is immutable. |
| payment_webhook_events | provider, provider_event_id, payload hash, received_at, processed_at, outcome; unique provider/event. |
| security_deposits | tenancy_id, expected_amount, currency, status. Liability, not rental income. |
| deposit_transactions | deposit_id, type, amount, occurred_at, actor, reference. Append-only movement history. |

### Accounting and operations
| Entity | Important attributes / rules |
|---|---|
| accounts | organization_id, account_code, name, account_type, currency policy. |
| ledger_transactions | organization_id, source_type/source_id, status, posted_at, idempotency key. |
| ledger_entries | ledger_transaction_id, account_id, debit, credit, currency, optional property/tenancy dimension. Posted journal balances per currency. |
| financial_adjustments | source invoice/payment, adjustment type, amount, reason, actor, approval state. |
| expense_categories / expenses | organization_id, property_id optional, category, amount, currency, incurred_at, vendor, receipt key, status, actor. |
| maintenance_requests | organization_id, property_id, rental_unit_id optional, tenant_profile_id optional, title, description, priority, status, assigned member. |
| maintenance_comments / attachments | request_id, author, body or private object key, created_at. |
| notifications / deliveries / preferences | recipient, channel, template, delivery state, attempts, preferences. Avoid storing unnecessary sensitive payload. |
| audit_logs | organization_id optional, actor, action, resource type/id, request id, safe metadata, timestamp. Append-only access-controlled history. |
| outbox_events | aggregate, event type, payload, created_at, published_at, attempts. |
| idempotency_records | scope, key, request hash, result reference, expiry. Unique scoped key. |
| invoice_number_sequences | organization_id, financial year/series, next number; allocate transactionally. |

### SaaS subscription and administration
| Entity | Important attributes / rules |
|---|---|
| subscription_plans | plan key, name, entitlements, limits, active dates. |
| subscriptions | organization_id, plan_id, status, current period, trial/end dates. |
| subscription_invoices / subscription_payments | Nestora platform billing only; distinct from rent invoices/payments. |
| support_tickets / moderation_actions | platform-level support and marketplace moderation with actor and audit history. |
| support_statutory_grievances | Conditional legal obligation record linked to a support ticket; distinguishes e-commerce entity, marketplace seller and intermediary obligations, with separate officer, instrument, receipt and applicability evidence. |
| support_intermediary_order_responses | Conditional Rule 3(1)(d) court/Government order response aggregate and Rule 3(2)(a)(ii) authority-notice receipt/acknowledgement; independent of a user complaint, with written-delegation/rank validation, instrument/content evidence and three-hour action where Rule 3(1)(d) applies. |
| support_statutory_clock_instances / events | Independent immutable clock instances and append-only events; each clock belongs to exactly one grievance or authorised-order response. |
| support_statutory_preservations | Conditional Rule 3(1)(g) preservation records for specified removed/disabled information and associated records, at least 180 days or longer where lawfully required. |
| support_statutory_appeals | Conditional GAC appeal through digital online dispute resolution from filing to decision, with the 30-day communication-based filing window, decision/order and intermediary compliance-report record separate from the underlying grievance outcome. |

## 6. Critical relational constraints

1. **Organization-scoped references:** use composite unique keys and composite FKs, e.g. `(organization_id, property_id)` in rental_units referencing properties. Apply the same pattern to units, listings, tenancy, invoices, expenses, and staff assignments where relevant.
2. **Primary owner:** the organization primary_owner_id must reference an active owner membership in the same organization. Enforce through a controlled transaction plus a database trigger/constraint strategy; test concurrent transfers.
3. **Exclusive tenancy:** use a PostgreSQL exclusion constraint over rental_unit_id and a daterange for active/confirmed exclusive tenancies. Define whether end_date is exclusive; prefer half-open ranges `[start_date,end_date)`. Handle NULL end dates as unbounded. Confirm extension semantics.
4. **Rent schedules:** effective date ranges for a schedule must not overlap; changes apply only to future invoices.
5. **Invoice uniqueness:** unique organization + tenancy + invoice type + billing period (or a stable billing key) so retried jobs cannot duplicate invoices.
6. **Payment allocation:** allocated amount is positive; sum of allocations cannot exceed confirmed payment amount; serialize concurrent allocation using transactions/locking or safe conditional updates.
7. **Refunds:** cumulative successful refunds cannot exceed refundable captured amount.
8. **Ledger:** each posted journal balances debit/credit per currency; posted entries are immutable. Use a deferred constraint trigger or controlled posting function because cross-row aggregate checks cannot be a normal CHECK constraint.
9. **Webhook idempotency:** unique provider + provider_event_id.
10. **Listing eligibility:** enforce allowed state transitions in application service and, where possible, partial unique index for one active listing per unit.
11. **Delete policy:** financial, tenancy, agreement, and audit history is never cascade-deleted. Use archive/status transitions and restrictive FKs.
12. **Money:** NUMERIC with explicit scale and currency. Do not use JavaScript floating point.
13. **Phone:** canonical E.164 string, unique verified identity policy, and re-verification on change.
14. **Indexes:** begin with organization_id + common filters, foreign-key indexes, status/date indexes, marketplace search/filter indexes, and unique constraints. Add indexes from observed query plans.

## 7. Important modelling decisions to settle during schema implementation

- Whether tenant_profiles are strictly organization-scoped (recommended) and how one person is represented across multiple owner workspaces.
- Whether a unit may have more than one listing simultaneously (default: no more than one active public listing per unit).
- Exact tenancy date inclusivity and how renewals/overlaps are modelled.
- Invoice tax/GST and legal invoice requirements with qualified local review.
- Whether payments can be unallocated credits and how unapplied balances are represented.
- Property and amenity taxonomy; avoid hard-coded enum proliferation where admin-managed catalogues are needed.
- Retention and deletion/anonymization treatment for applicant and tenant personal documents.

## 8. Migration readiness

Do not generate production migrations from this ERD alone. Translate each entity into Prisma models, review relation cardinality and onDelete behavior, generate SQL, add custom PostgreSQL constraints, and test all invariants against a real PostgreSQL test database. See DATABASE-MIGRATIONS.md.


---

## 9. Schema alignment addendum

The detailed field/type/enum/index contract is maintained in [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md). This ERD remains the logical relationship overview; it does not duplicate the complete data dictionary.

The following clarifications must be reflected in future generated Prisma models and migration SQL:

1. **Identity:** mobile is mandatory per PRD; email is optional until product owner approval changes that requirement. Store a normalized email value only when supplied and use a partial unique index.
2. **Verification:** phone/email challenge verification state and message-delivery state are independent. Delivery timeout does not mean the challenge is invalid.
3. **Authorization planes:** organization roles/memberships and platform administrator grants are separate relationship graphs. Platform privileges do not create organization membership.
4. **Listing history:** a listing is tied to a rental unit; it is not a duplicate property record. Optional listing revision snapshots preserve published content only if product/legal history requires it.
5. **Tenancy:** occupancy is derived from tenancy intervals. The date boundary convention must be approved before exclusion constraints are finalized.
6. **Invoice state:** immutable invoice document lifecycle is separate from derived settlement/overdue balance. Credits and allocations affect balance without rewriting issued totals.
7. **Payment workflow:** payment attempt, confirmed payment, allocation, refund, webhook inbox, and gateway settlement are separate facts. Settlement is not synonymous with capture.
8. **Multi-invoice checkout:** if one attempt may cover multiple invoices, model intended amounts in `payment_attempt_allocations`; otherwise keep a single invoice intent and explicitly prohibit multi-invoice checkout.
9. **Ledger:** each ledger entry has one positive amount and a debit/credit side. Do not model both a side enum and duplicate debit/credit amount columns.
10. **Idempotency:** internal command idempotency records and provider webhook event deduplication are separate concerns with distinct uniqueness scopes.
11. **Notifications:** user notification, per-channel delivery, and user preference are separate records; provider acceptance is not proof of handset delivery.
12. **Retention:** account closure, documents, audit and financial history follow DATA-LIFECYCLE.md; avoid destructive cascades.

### Repository implementation status

The documentation branch's root package manifest does not currently include Prisma, and `prisma/schema.prisma` was not found at the expected path during schema review. Therefore the ERD and schema remain target specifications, not generated or verified ORM models.
