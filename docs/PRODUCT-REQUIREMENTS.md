# Nestora — Product Requirements Document (PRD)

**Status:** Approved product baseline for phased implementation  
**Market:** India first  
**Product:** Rental property management SaaS + integrated rental discovery marketplace  
**Primary clients:** Responsive web first; mobile application later

## 1. Product vision

Nestora provides one reliable workspace for property owners and their teams to manage rental inventory, occupants, agreements, rent billing, collections, deposits, expenses, maintenance, and reporting. A connected public marketplace lets rental seekers discover available units and apply. Tenants can access their own tenancy and financial records.

The system must preserve financial and tenancy history, enforce strict workspace isolation, and make everyday owner/tenant workflows clear on desktop and mobile-sized screens.

## 2. Problem and outcomes

### Problems to solve
- Owners manage multiple properties and units using disconnected spreadsheets, chats, and payment records.
- Occupancy, availability, lease dates, and rent revisions are difficult to track.
- Rent invoices, partial payments, deposits, and outstanding balances are easily confused.
- Tenants lack a consistent place to view agreements, invoices, receipts, and maintenance requests.
- Rental discovery and owner-managed operations are disconnected.

### Product outcomes
1. An owner can understand property inventory, occupancy, due rent, overdue balances, and operational issues from one workspace.
2. An owner/team can onboard tenants, create tenancy records, and maintain agreement and rent history.
3. Rent invoices and collections are traceable, auditable, and reconciliation-friendly.
4. Tenants can securely access only their own records and pay online where enabled.
5. Rental seekers can discover eligible public listings and submit applications/viewing requests.
6. The product can support many independent organizations without cross-tenant data leakage.

## 3. Users, actors, and terminology

| Actor | Description |
|---|---|
| Public visitor | Browses public listings without workspace membership. |
| Applicant | Registered or guest-eligible seeker who applies or requests a viewing. |
| Tenant | Person linked to a tenant profile and active/historical tenancy. |
| Primary owner | Exactly one primary owner of an organization/workspace. |
| Manager | Staff member with permission and property assignment scope. |
| Accountant | Staff member with granted financial capabilities. |
| Operations staff | Staff member with assigned maintenance/operational capabilities. |
| Platform administrator | Nestora-level support, moderation, and platform administration. |

**Organization/workspace:** independent owner-managed business boundary. A user may own multiple organizations. A user may be a tenant in one organization and staff in another. Tenant is not an organization staff role.

**Property:** real-world building/estate/address grouping. **Rental unit:** independently rentable apartment, room, house, or commercial unit. **Listing:** public advertisement for a rental unit. **Tenancy:** legally/operationally tracked occupancy relationship for a unit and tenant(s).

## 4. Product scope

### Included in initial product
- Registration, login, phone verification, password recovery, session management.
- Organization/workspace setup and owner membership.
- Staff invitations, roles, permissions, and property assignments.
- Property, building, floor, unit, amenity, and media management.
- Integrated marketplace listings, public details/search/filter, saved listings, applications, and viewing requests.
- Tenant profiles, account linking/invitations, tenancy lifecycle, occupant management, and agreement versions.
- Versioned rent schedules, invoice generation, invoice items, overdue tracking, and receipts.
- Online gateway payments and owner-entered offline payments.
- Partial payment, payment allocation, refund, deposit, and accounting foundations.
- Expenses, maintenance requests, notifications, and basic operational/financial reports.
- Audit trail and platform subscription foundations in a later milestone.

### Explicitly deferred
- Native iOS/Android apps (Expo/React Native later).
- Microservices and distributed databases.
- Advanced AI rent prediction, automated tenant scoring, and unverified background checks.
- Multi-country tax/legal automation.
- Complex multi-currency accounting and automatic currency conversion.
- Advanced marketplace recommendations and paid listing promotion until core search and moderation are stable.

## 5. Core user journeys

### 5.1 Registration and workspace creation
1. User enters name, email, required mobile number, and password.
2. Server normalizes phone number to E.164 and validates uniqueness.
3. Server creates pending registration and sends OTP through SMS provider.
4. User verifies OTP; challenge is consumed and phone is marked verified.
5. User creates workspace; server creates organization and primary owner membership atomically.
6. User lands in owner onboarding/dashboard.

Registration must not accept an absent mobile number. An unverified phone cannot satisfy the verified registration requirement.

### 5.2 Owner inventory setup
1. Owner creates a property with address and type.
2. Optionally creates buildings/floors.
3. Creates one or more rental units with unit metadata, rent, status, and amenities.
4. Adds media/documents with private storage policy.
5. Unit remains internal until a listing is explicitly published.

### 5.3 Marketplace discovery and application
1. Visitor searches public listings by location, rent range, type, availability, and amenities.
2. Visitor opens listing detail; only allow-listed public fields are shown.
3. Applicant saves listing, applies, or requests viewing.
4. Owner/authorized staff reviews and updates application/viewing status.
5. Approval is not itself a tenancy; owner completes tenant identity, agreement, and move-in workflow before tenancy activation.

### 5.4 Tenant onboarding and tenancy
1. Owner creates or selects a tenant profile.
2. Owner invites tenant to claim/link account; tenant verifies required contact identity.
3. Owner creates tenancy for a unit, tenant, dates, occupants, and agreed terms.
4. Agreement is uploaded/executed and stored as an immutable version.
5. Tenancy transitions through a controlled lifecycle (draft/pending/active/ended/cancelled).
6. Move-out closes the active occupancy and preserves history.

### 5.5 Rent billing
1. Owner configures a rent schedule with effective date, amount, billing frequency, due-day rules, and grace policy.
2. Durable worker generates invoices idempotently for eligible active tenancies.
3. Invoice stores billing period and immutable itemized snapshot.
4. Schedule changes affect future invoices only.
5. Tenant/owner views show issued, due, partially paid, paid, overdue, voided/credited states according to defined transitions.

### 5.6 Payment and reconciliation
- Tenant initiates online payment; server creates provider order.
- Provider webhook is signature-verified and deduplicated before payment is confirmed.
- Offline collection is recorded by authorized staff with actor, method, amount, received date, and confirmation policy.
- Payments allocate to one or more invoices; partial payments are supported.
- Refunds are explicit records; no deletion of original payment.
- Ledger and gateway/bank reconciliation preserve source references.

### 5.7 Maintenance
Tenant or authorized staff creates a maintenance request tied to a property/unit. Staff assigns, comments, updates status, and adds attachments. Tenant sees only requests they are authorized to see.

## 6. Functional requirements

### Identity and access
- FR-001: Mobile number is required at registration.
- FR-002: Phone number is normalized to E.164 and OTP verified before workspace creation/protected use.
- FR-003: Duplicate canonical verified phone identity is rejected.
- FR-004: Passwords use Argon2id; sessions are opaque, hashed-at-rest, revocable, and secure-cookie based.
- FR-005: Organization has exactly one primary owner.
- FR-006: Staff permissions and property assignments are checked server-side.
- FR-007: Tenant access is derived from tenant profile/tenancy, not staff role.
- FR-008: Owner transfer is explicit, transactional, and audited.

### Inventory and marketplace
- FR-009: Owner manages multiple properties and multiple rental units per property.
- FR-010: Building/floor hierarchy is optional.
- FR-011: Listing is an advertisement linked to a rental unit.
- FR-012: Publish/unpublish never deletes underlying inventory or history.
- FR-013: Public listing responses expose only approved public fields.
- FR-014: Search supports location, rent range, unit/property type, availability, and amenities.
- FR-015: Applicant can apply and request viewing; owner/team can review with permission.

### Tenant and tenancy
- FR-016: Tenant profile can exist before login account and can later link safely.
- FR-017: Tenancy records preserve historical occupants and dates.
- FR-018: Exclusive active tenancy date ranges cannot overlap for the same unit.
- FR-019: Agreement versions are retained; replacement does not erase executed history.
- FR-020: Move-in, renewal, move-out, and cancellation use explicit state transitions.

### Billing and payments
- FR-021: Rent schedule is versioned by effective dates.
- FR-022: Recurring invoice generation is durable and idempotent.
- FR-023: Issued invoices are immutable snapshots; corrections use credit/adjustment records.
- FR-024: Partial payments and multi-invoice allocations are supported.
- FR-025: Online success requires verified provider event; client redirect is not proof.
- FR-026: Offline payment records identify actor and confirmation.
- FR-027: Refunds preserve original payment and cannot exceed refundable value.
- FR-028: Security deposits are tracked separately from rent revenue.
- FR-029: Posted ledger transactions balance per currency.
- FR-030: Rental billing and Nestora subscription billing remain separate.

### Operations and platform
- FR-031: Owner/team records property expenses.
- FR-032: Tenant/team creates and manages maintenance requests within authorization scope.
- FR-033: Notification preferences and delivery attempts are tracked.
- FR-034: Sensitive actions create audit records.
- FR-035: Platform subscriptions and entitlements are enforced server-side when subscription billing is introduced.

## 7. Non-functional requirements

| Category | Requirement |
|---|---|
| Security | Server-side authz, secure sessions, OTP rate limits, webhook verification, private documents, secret management. |
| Isolation | No cross-organization or cross-tenant access; database constraints reinforce application policies. |
| Integrity | PostgreSQL constraints for critical invariants; transactional financial writes; immutable posted history. |
| Performance | Index query patterns; cursor pagination for high-volume lists; bounded worker concurrency; avoid N+1 queries. |
| Reliability | Durable idempotent jobs, retries, outbox, reconciliation, backup and restore. |
| Accessibility | Semantic controls, keyboard navigation, clear validation, responsive layouts. |
| Observability | Request/job IDs, structured logs, error tracking, queue metrics, payment reconciliation alerts. |
| Maintainability | TypeScript strict, modular domain boundaries, documented ADRs, automated tests and migrations. |
| Portability | Versioned API suitable for future Expo/React Native client. |
| Privacy | Minimize PII, private object storage, purpose-based access, retention and deletion policy. |

## 8. Business rules and invariants

1. Each organization has exactly one primary owner.
2. A user can belong to multiple organizations; membership never implies membership in another organization.
3. Every organization-owned record is scoped to its organization.
4. Staff permissions are property-scoped where assignments apply.
5. Tenant access is restricted to their own tenant profile and tenancy resources.
6. A rental unit cannot have overlapping exclusive active tenancies.
7. A listing does not create occupancy and may be unpublished without deleting inventory.
8. A tenancy application is not a tenancy.
9. Rent schedule changes do not alter already issued invoices.
10. One payment can settle multiple invoices; one invoice can receive multiple payments.
11. Allocation and refund totals cannot exceed valid source amounts.
12. Deposits are liabilities/held funds, not rent income.
13. Posted journals balance and are immutable.
14. Duplicate webhook or job delivery cannot duplicate financial effects.
15. Phone number is required, canonicalized, and verified for registration.

## 9. Product roles and permissions

Permission keys should be granular (examples: `property.read`, `property.update`, `listing.publish`, `tenant.invite`, `invoice.issue`, `payment.record_offline`, `payment.refund`, `maintenance.assign`, `report.financial.read`). Roles are bundles; managers also require property assignment where relevant. Primary owner has workspace authority but cannot bypass platform safety constraints. Platform administrator actions are separate and audited.

## 10. UX and content requirements

- Separate public marketplace, owner workspace, staff workspace, tenant portal, and platform administration experiences.
- Provide clear status labels and timelines for applications, tenancies, invoices, payments, and maintenance.
- Use consistent currency/date formatting based on organization settings.
- Explain partial payment balances and offline payment pending/confirmed state.
- Provide loading, empty, error, success, and permission-denied states.
- Do not show a tenant's private documents or personal data on public listing pages.
- Design mobile-responsive web first; do not assume native mobile exists in initial launch.

## 11. Success metrics

- Owner onboarding completion and time to first property/unit.
- Percentage of units with accurate occupancy/availability state.
- Invoice generation success and duplicate invoice count (target zero duplicates).
- Payment allocation/reconciliation accuracy.
- Tenant portal activation and successful self-service tasks.
- Marketplace listing-to-application and application-to-viewing conversion.
- Maintenance first-response and resolution time.
- Cross-tenant authorization incidents (target zero).
- Worker retry/dead-letter and webhook processing failure rates.

## 12. MVP release gates

MVP is not ready merely because pages render. It must pass identity/authorization isolation, inventory/tenancy consistency, idempotent billing, verified payment processing, offline collection auditability, backup/restore, and critical end-to-end tests. Detailed milestone gates are in IMPLEMENTATION-ROADMAP.md.
