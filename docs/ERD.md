# Entity Relationship Diagram

## Core relationships

```mermaid
erDiagram
  USERS ||--o{ ORGANIZATION_MEMBERS : joins
  USERS ||--o{ ORGANIZATIONS : owns
  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : contains
  ORGANIZATIONS ||--o{ PROPERTIES : owns
  PROPERTIES ||--o{ BUILDINGS : contains
  PROPERTIES ||--o{ RENTAL_UNITS : contains
  BUILDINGS ||--o{ FLOORS : contains
  FLOORS ||--o{ RENTAL_UNITS : groups
  RENTAL_UNITS ||--o{ LISTINGS : advertised_as
  LISTINGS ||--o{ RENTAL_APPLICATIONS : receives
  USERS ||--o| TENANT_PROFILES : may_link
  TENANT_PROFILES ||--o{ TENANCIES : occupies
  RENTAL_UNITS ||--o{ TENANCIES : rented_through
  TENANCIES ||--o{ RENTAL_AGREEMENTS : documents
  TENANCIES ||--o{ RENT_SCHEDULES : billed_by
  RENT_SCHEDULES ||--o{ INVOICES : generates
  INVOICES ||--o{ PAYMENT_ALLOCATIONS : receives
  PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : allocates
  PAYMENTS ||--o{ REFUNDS : may_have
  TENANCIES ||--o{ SECURITY_DEPOSITS : secures
  ORGANIZATIONS ||--o{ EXPENSES : records
  LEDGER_TRANSACTIONS ||--|{ LEDGER_ENTRIES : contains
```

## Relationship rules
- One user can belong to many organizations; each organization has one primary owner.
- Organization owns properties, and property contains one or more rental units. Buildings/floors are optional hierarchy.
- A rental unit may have listing history and multiple non-overlapping tenancies over time.
- Listing applications and viewings are not tenancies.
- Tenant profile can exist without a login user and can later link to one.
- Tenancy has occupants, agreement versions, rent schedules, invoices, and deposits.
- Payment-to-invoice is many-to-many through payment_allocations, enabling partial and split payments.
- Ledger transaction has two or more balanced ledger entries.
- Organization scope is present on all tenant/workspace-owned records or enforced through safe parent relations.

## Integrity annotations
Use composite organization foreign keys; exclusion constraint for exclusive tenancy date ranges; unique billing-period key; unique provider webhook event; effective-dated rent schedule constraints; immutable posted journals. See DATABASE-SCHEMA.md and DATABASE-MIGRATIONS.md.
