# Product Requirements

## Vision
Nestora is an India-first rental property management SaaS with an integrated marketplace. Owners manage rental inventory and financial/operational workflows; tenants discover homes, apply, manage tenancy, and pay rent.

## Actors
- Public visitor / rental seeker.
- Registered applicant.
- Tenant.
- Organization primary owner.
- Manager / accountant / operations staff.
- Platform administrator.

A workspace has one primary owner and multiple properties. Staff are invited with roles and optional property assignments. A user may own multiple workspaces and may be tenant in one organization while staff in another.

## Owner capabilities
Create properties, buildings, floors, and units; upload media; invite staff; publish eligible units; review applications/viewings; create tenants and tenancies; version agreements and rent schedules; issue invoices; record/confirm offline payments; receive online payments; track deposits, expenses, maintenance, occupancy, and reports.

## Marketplace capabilities
Browse published listings; filter by location, rent, type, availability, amenities; view public details/media; save listings; apply; request viewings. Owner can publish/unpublish listing from existing rental unit. Listing is an advertisement, not separate inventory.

## Tenant capabilities
Register with required verified mobile number; accept invitation/link profile; view own tenancy/agreement/invoices/payment history/receipts; pay online; submit maintenance requests; receive reminders.

## Product invariants
One primary owner per workspace; strict org isolation; manager property assignment; tenant sees own records; no overlapping exclusive tenancy; rent changes affect future invoices only; issued invoices stable; invoice/payment separate; immutable financial history; deposit not rent income; gateway success verified by webhook; recurring jobs idempotent; phone required and verified before workspace/protected use.

## Initial scope
Responsive web/PWA, marketplace, owner/manager portal, tenant portal, property/tenancy/billing/payment/operations foundations. Native mobile later. No microservices initially. No legal/tax advice or card credential storage.

## Non-functional
TypeScript strict, PostgreSQL integrity, secure auth, privacy-aware document handling, decimal-safe finance, accessible responsive UI, observable/recoverable workers, API reusable by future mobile.
