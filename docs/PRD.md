# Nestora — Product Requirements Document (PRD)

**Document status:** Canonical product definition and implementation reference  
**Product:** Nestora  
**Market:** India first  
**Product category:** Multi-tenant rental property management SaaS with an integrated rental discovery marketplace  
**Initial client:** Responsive web application / PWA  
**Future client:** Expo / React Native mobile application  
**Primary language:** TypeScript (strict mode)  
**Last reviewed:** 2026-11-29

> This document explains the product to a new human contributor or AI coding agent without requiring them to reconstruct product intent from code. It defines what Nestora is, who it serves, what must be built, how its parts work together, and what completion means. It is a product specification, not evidence that the described features are already implemented.

---

# 1. Product in one minute

Nestora is a rental property operating platform for independent property owners and the teams that help them. It gives each owner a private workspace to manage properties, rental units, tenants, occupancy, agreements, rent schedules, invoices, payments, security deposits, expenses, maintenance, and reports.

Nestora also contains a public rental marketplace. Rental seekers can discover available units, compare listing details, save properties, submit applications, and request visits. Owners publish listings from the same inventory they manage in their workspace. When an application is accepted, the owner can onboard the applicant into a tenant profile and create a tenancy. The listing, unit, tenant, tenancy, invoice, and payment records remain connected rather than being copied into disconnected systems.

Tenants receive a separate, restricted experience where they can view their own tenancy information, agreements, invoices, payment history, receipts, and maintenance requests, and pay rent online when online payments are enabled. Owners and authorized staff can also record offline collections such as cash, bank transfer, or directly collected UPI payments.

Nestora is not merely a property listing website, a spreadsheet replacement, a payment gateway, or a generic CRM. It is the operational system of record for the rental lifecycle, with marketplace discovery connected to that lifecycle.

## 1.1 The core product promise

**One connected system for discovering, managing, occupying, and paying for rental properties.**

The product must make it possible to answer these questions reliably:
- What properties and rental units does this owner manage?
- Which units are vacant, occupied, reserved, under maintenance, or advertised?
- Who is occupying a unit, under which agreement, and for what dates?
- What rent is due, when is it due, and how was it calculated?
- Which invoices are unpaid, partially paid, paid, overdue, credited, or cancelled?
- Which payments were collected online or offline, by whom, and against which invoices?
- What security deposit is held and what happened to it?
- What expenses and maintenance issues belong to a property or unit?
- Which public listings are available and what is their application status?

These answers must be supported by traceable records, not inferred from dashboard counters or mutable UI state.

# 2. Why Nestora exists

## 2.1 Problems in the current rental workflow

The product is intended to reduce common operational fragmentation:

1. **Scattered property information:** Owners maintain property, unit, tenant, and rent details across spreadsheets, paper records, messaging apps, and personal notes.
2. **Unclear availability:** Owners may not have a reliable view of which units are vacant, occupied, advertised, under repair, or becoming available soon.
3. **Weak tenancy history:** Tenant changes, move-in/move-out dates, occupants, agreement versions, and rent changes are difficult to reconstruct.
4. **Unreliable rent tracking:** Monthly dues, partial payments, overdue amounts, adjustments, and receipts can be mixed together.
5. **Confused deposits:** Security deposits can be mistaken for rental income or lack a clear refund/deduction history.
6. **Disconnected discovery and operations:** A listing is created in one place, while tenant onboarding and rent management happen somewhere else.
7. **Limited tenant self-service:** Tenants repeatedly ask owners for invoices, receipts, agreement copies, balances, and maintenance updates.
8. **Uncontrolled staff access:** Owners need help from managers and accountants but should not expose every property or financial record to every staff member.
9. **Poor auditability:** It can be difficult to establish who changed a rent amount, recorded a payment, approved an application, or refunded money.

## 2.2 Product outcomes

Nestora should:
- Give owners a reliable overview of their rental business.
- Reduce repetitive manual work in tenant onboarding and monthly rent collection.
- Preserve the history of units, tenancies, agreements, rent schedules, invoices, payments, and deposits.
- Give tenants secure access to their own information and self-service actions.
- Connect public rental discovery to real, owner-managed inventory.
- Allow multiple independent owner businesses to use the platform without seeing each other's data.
- Provide a foundation that can later support native mobile clients without duplicating business rules.

# 3. Product principles

1. **Inventory is the source of truth.** A property and rental unit exist independently of whether a public listing exists.
2. **A listing is an advertisement, not an asset.** Publishing or unpublishing a listing must not create or delete the underlying rental unit.
3. **An application is not a tenancy.** Approval is a workflow state; an actual tenancy requires explicit onboarding, terms, dates, and activation.
4. **A tenancy is historical.** Move-out closes an occupancy period; it does not erase it.
5. **Invoices are financial snapshots.** A later rent change must not rewrite an issued invoice.
6. **Payments and invoices are separate.** Payments are allocated to invoices; partial payments and one-to-many allocations are supported.
7. **Deposits are separate from rent.** Deposit receipt, deduction, and refund must be traceable independently.
8. **Security is server-enforced.** Hiding a button is not authorization.
9. **Organization isolation is mandatory.** Every organization-owned resource is accessed within an authenticated and authorized workspace context.
10. **Financial history is append-oriented.** Correct mistakes with reversals, credits, refunds, and adjustments, not destructive edits.
11. **Mobile-responsive web comes first.** Native mobile applications are a later client of the same API and domain capabilities.
12. **Do not overbuild.** Start with a modular monolith; do not introduce microservices, AI scoring, or complex automation before core workflows are reliable.

# 4. Market, platform, and business model context

## 4.1 Initial market

- Initial geography: India.
- Initial currency default: INR.
- Initial organization timezone default: Asia/Kolkata.
- Phone numbers: store normalized international format (E.164); collect a required mobile number at registration and verify it with OTP.
- Addresses: support Indian state, city, PIN code, and locality fields while keeping the model extensible.
- Date/time: store timestamps in UTC; render according to the organization timezone. Rental billing dates are calendar/business dates and must not be shifted by UTC conversion.
- Language/locale: English (India) is the initial source-language proposal; additional Indian languages require an approved product and translation plan. UI locale, organization timezone and source currency are separate settings.
- Localization: display formatting must not change persisted money, currency, UTC instants, business dates, E.164 phone values or legal document snapshots. See [LOCALIZATION-AND-I18N.md](LOCALIZATION-AND-I18N.md).

The product must not assume that every future organization is in India, but India is the initial product and compliance context.

**Legal release boundary:** Legal classification is activity- and entity-specific. Nestora's combined rental marketplace and payment plans require a written assessment of intermediary/e-commerce status, merchant/fund flows and the RBI payment-aggregator boundary before enabling collection for landlords. State tenancy, stamp and registration requirements must be resolved for each property jurisdiction. See [LEGAL-AND-COMPLIANCE-CHECKLIST.md](LEGAL-AND-COMPLIANCE-CHECKLIST.md). This is a release gate, not a claim that any registration, approval or compliance control already exists.

## 4.2 Revenue model

Nestora is a SaaS product. Subscription plans, entitlements, usage limits, subscription invoices, and subscription payments may be introduced after the core rental workflows are stable.

**Important separation:** money tenants pay owners for rent is not money an owner pays Nestora for a SaaS subscription. These are separate financial domains, invoice types, payment flows, permissions, and reports.

The initial specification does not lock final plan names, pricing, free-tier limits, commissions, or marketplace monetization. Those require a separate commercial decision.

# 5. Users, actors, and responsibilities

| Actor | What they need to do | What they must not access by default |
|---|---|---|
| Public visitor | Browse public listings and view public property details | Owner workspace, private tenant data, internal financial records |
| Applicant / rental seeker | Save listings, apply, request a viewing, track own applications | Other applicants' data or owner-only notes |
| Tenant | View own tenancy, agreement, invoices, receipts, payments, deposits where disclosed, and maintenance requests | Other tenants' data, workspace-wide financial reports, staff controls |
| Primary owner | Control one organization workspace, inventory, team, financial and operational settings | Another organization's private data |
| Manager | Perform delegated property and tenancy operations | Unassigned properties or financial actions not granted |
| Accountant | Manage permitted invoices, payment records, expenses, and reports | Property/tenant operations outside granted scope |
| Operations staff | Handle assigned maintenance and operational tasks | Unrelated financial data and unassigned properties |
| Platform administrator | Perform platform support, moderation, and safety actions under audited procedures | Unnecessary access to private customer data |

## 5.1 Workspace and identity rules

- An organization/workspace is the business boundary for owner-managed data.
- Each organization has exactly one primary owner at a time.
- A user may own more than one organization.
- A user may be a staff member in one organization and a tenant in another.
- Tenant status is not an organization staff role.
- A tenant profile can exist before the person creates or claims a login account.
- Account linking must avoid duplicate tenant identities and must verify control of the relevant contact channel.
- Membership, role, property assignment, and tenancy are separate relationships.

# 6. Product surfaces and navigation areas

Nestora has connected experiences with different permission boundaries.

## 6.1 Public marketplace

Purpose: help rental seekers find relevant available units and begin contact/application workflows.

Expected areas:
- Marketplace landing/search page.
- Search results with filters and sorting.
- Listing detail page.
- Saved listings (authenticated user).
- Application form and application status.
- Viewing request and schedule status.
- Sign-in/registration where an action requires an account.

Public pages must show only explicitly approved listing fields. Do not expose owner phone numbers, tenant names, private property documents, internal notes, exact access instructions, or unpublished inventory.

## 6.2 Owner workspace

Purpose: give the primary owner control of the rental business.

Expected areas:
- Overview/dashboard.
- Properties.
- Buildings/floors and rental units.
- Marketplace listings.
- Applicants and viewing requests.
- Tenants.
- Tenancies and agreements.
- Rent schedules and invoices.
- Payments, refunds, and receipts.
- Security deposits.
- Expenses.
- Maintenance.
- Team members, invitations, roles, and property assignments.
- Reports.
- Workspace settings and subscription (when launched).

Dashboard metrics must be calculated from domain records and have clear definitions. A dashboard number must not become a separate source of truth.

## 6.3 Manager/staff workspace

Purpose: expose only delegated work.

Expected areas depend on permission:
- Assigned properties and units.
- Tenant and tenancy operations.
- Applications/viewings.
- Maintenance requests.
- Authorized payment recording.
- Limited reports.

A manager must not gain access to all organization resources simply because they know an ID or can navigate to a URL.

## 6.4 Tenant portal

Purpose: give a tenant a safe self-service view.

Expected areas:
- Current and historical tenancy summary.
- Agreement/document access.
- Invoices and outstanding balance.
- Payment history and receipts.
- Online rent payment where enabled.
- Deposit status where the owner chooses to disclose it and the product policy allows it.
- Maintenance requests and updates.
- Profile and notification preferences.

A tenant must only see resources connected to their verified tenant identity and authorized tenancy relationship.

## 6.5 Platform administration

Purpose: support platform operations, listing moderation, support requests, abuse reports, subscription operations, and platform-level controls.

Admin access must be separate from organization roles and protected by stronger authentication and audit requirements. Support access to customer data should be purpose-limited and logged. Customer self-service support cases are a separate authenticated `/me` surface: users see only cases they created and customer-visible replies. Agent workspace access remains assigned-case and permission scoped; deeper customer-data access requires a separate approved grant. Anonymous intake, proxy/participant access, attachments and statutory grievance registration remain gated decisions.

# 7. End-to-end product lifecycle

The main connected lifecycle is:

1. **Owner joins Nestora:** registers with required mobile number, verifies OTP, and creates a workspace.
2. **Owner sets up inventory:** creates properties and rentable units, optionally grouped into buildings and floors.
3. **Owner advertises a unit:** creates a listing from an eligible unit and publishes it to the marketplace.
4. **Rental seeker discovers it:** searches, reviews details, saves it, applies, or requests a visit.
5. **Owner reviews the applicant:** accepts, rejects, requests more information, or schedules a viewing.
6. **Owner onboards a tenant:** creates or links a tenant profile, confirms occupants and terms, prepares an agreement, and creates a tenancy.
7. **Unit becomes occupied:** tenancy activation changes the unit's operational availability and listing eligibility.
8. **Rent is billed:** versioned rent schedules drive idempotent monthly invoice generation.
9. **Tenant pays:** online gateway or offline collection is recorded and allocated to invoices.
10. **Owner operates the property:** tracks deposits, expenses, maintenance, and reports.
11. **Tenancy changes or ends:** renewal, rent revision, move-out, deposit settlement, and unit availability are handled without deleting historical records.

Not every tenancy must originate from the marketplace. Owners must also be able to onboard a tenant directly.

# 8. Functional scope by product module

## 8.1 Identity, registration, and authentication

Required capabilities:
- Registration with name, email, required mobile number, and password.
- Canonical phone normalization to E.164.
- OTP verification through an SMS provider.
- Duplicate verified phone identity prevention.
- Email verification where required by account policy.
- Login, logout, password reset, session listing/revocation, and secure session rotation.
- Rate limits for registration, OTP send/resend, verification, login, and reset.
- Clear states for invalid, expired, consumed, or rate-limited OTP challenges.

Rules:
- Mobile number is mandatory; it cannot be silently omitted.
- Store canonical phone separately from any display-formatted value.
- OTPs and session secrets must not be stored in plaintext.
- An unverified phone cannot satisfy the required verified-registration condition.
- Do not log OTPs, passwords, session tokens, or full sensitive payloads.

## 8.2 Organization/workspace setup

Required capabilities:
- Create workspace after the required registration verification flow.
- Set workspace name, slug, currency, timezone, and business details.
- Create primary owner membership atomically with workspace creation.
- Support multiple workspaces per user.
- Switch active workspace only after verifying membership.
- Invite staff and transfer ownership through controlled workflows.

## 8.3 Team, roles, and permissions

Required capabilities:
- Invite staff by email/phone according to supported invitation policy.
- Assign role bundles and granular permissions.
- Assign managers to one or more properties.
- Revoke invitations and memberships.
- Change role and assignment.
- Audit permission-sensitive actions.

Permission examples:
- `property.read`, `property.create`, `property.update`, `property.archive`
- `unit.read`, `unit.manage`
- `listing.create`, `listing.publish`, `application.review`
- `tenant.read`, `tenant.invite`, `tenancy.manage`
- `agreement.read`, `agreement.manage`
- `invoice.read`, `invoice.issue`, `invoice.adjust`
- `payment.read`, `payment.record_offline`, `payment.confirm`, `payment.refund`
- `expense.manage`, `maintenance.assign`, `report.financial.read`

Roles are permission bundles, not hard-coded authorization checks scattered through UI components. Authorization policies must also enforce organization and property scope.

## 8.4 Property and rental inventory

Required capabilities:
- Create, view, update, archive, and restore properties.
- Support residential and future commercial property types.
- Capture address, locality, city, state, PIN code, country, description, and property metadata.
- Optional building and floor hierarchy.
- Create multiple rental units under a property.
- Capture unit number, type, bedrooms, bathrooms, area, furnishing, amenities, rent guidance, and operational status.
- Upload and order property/unit media.
- Track unit availability and occupancy separately from listing publication.
- Prevent destructive deletion where historical tenancy or financial records depend on the unit.

A property is a container/location. A rental unit is the independently rentable inventory item. Do not treat a whole building as one rentable unit if it contains multiple independently rentable flats or rooms.

## 8.5 Integrated marketplace

Required capabilities:
- Create a listing from an existing rental unit.
- Save draft, preview, publish, pause/unpublish, and archive listing.
- Public listing details with approved photos and facts.
- Search by location, rent range, property/unit type, availability date, bedrooms, and amenities.
- Sorting and pagination.
- Save/unsave listing for authenticated users.
- Submit application and request a viewing.
- Owner/staff application review and status history.
- Listing report/moderation workflow.
- Prevent or warn against publishing unavailable or ineligible units.

A listing is not a duplicate property record. A unit may have multiple listing revisions over time, but active public listings must obey the product's uniqueness/publication policy. Unpublishing a listing must not delete the unit or tenancy history.

## 8.6 Applicants, viewings, and conversion

Required capabilities:
- Record applicant identity/contact and application answers.
- Track application lifecycle (submitted, under review, more information requested, approved, rejected, withdrawn, expired).
- Track viewing request lifecycle (requested, proposed, confirmed, completed, cancelled, no-show).
- Record reviewer, timestamps, and internal notes with staff-only visibility.
- Convert an approved applicant into a tenant profile/tenancy through an explicit onboarding action.

Approval must never automatically mark a unit occupied or create a financial obligation without the tenancy workflow.

## 8.7 Tenant profiles and account linking

Required capabilities:
- Create tenant profile for direct onboarding or an approved applicant.
- Store contact details and minimum required identity information.
- Invite tenant to claim/link a portal account.
- Verify account ownership before linking.
- Support multiple occupants on a tenancy.
- Preserve tenant profile and historical relationship after move-out.
- Apply strict document access and retention policy.

Do not require every occupant to have a login account. Distinguish primary tenant, co-tenant, and occupant.

## 8.8 Tenancy and agreements

Required capabilities:
- Create draft tenancy for a rental unit and tenant.
- Define start/end dates, rent terms, billing rules, occupants, and deposit terms.
- Support review/approval and activation.
- Upload agreement documents and retain versions.
- Record signing/execution status and timestamps.
- Support renewal, rent revision, notice, move-out, cancellation, and historical lookup.
- Update unit operational occupancy based on tenancy transitions.
- Prevent overlapping exclusive active tenancies for the same unit.

The tenancy is the historical relationship between unit and occupants. Agreement files are evidence/versions associated with the tenancy; replacing a file must not erase an executed version.

## 8.9 Rent schedules and invoices

Required capabilities:
- Define rent amount, billing frequency, effective date, billing day, due date rule, grace period, and applicable recurring charges.
- Version rent schedules rather than overwrite old terms.
- Generate invoices through a durable worker.
- Include itemized rent and other permitted charges.
- Support invoice number sequence, issue date, billing period, due date, tax/discount/credit policy as configured.
- Track outstanding balance and status.
- Support partial payment, credit note, cancellation/void policy, and adjustment records.
- Generate downloadable receipts/invoices where supported.

Invoice generation must be idempotent by tenancy, invoice type, and billing period. An issued invoice is a snapshot; future rent changes cannot rewrite it.

Tax handling must be configurable and reviewed for applicable Indian requirements before production. Do not invent tax rates or assume every residential rent transaction has the same tax treatment.

## 8.10 Payments, refunds, and reconciliation

Required capabilities:
- Online payment initiation through a provider adapter (Razorpay initially).
- Server-side order creation.
- Verified webhook processing.
- Offline payment recording for cash, bank transfer, and directly collected UPI/other supported methods.
- Actor and confirmation history for manual records.
- Payment allocation to one or more invoices.
- Partial payment support.
- Refund request, approval, provider refund, and status tracking.
- Receipt generation.
- Gateway/bank settlement reconciliation.
- Idempotency for payment creation and webhook processing.

Do not mark payment successful based only on a browser redirect or client callback. Verify provider signature, event identity, amount, currency, order/payment references, and valid state transitions.

## 8.11 Security deposits

Required capabilities:
- Define expected deposit at tenancy creation.
- Record deposit receipt and source payment/reference.
- Record deductions with reason and supporting record.
- Record full or partial refund.
- Show outstanding/held/refunded balance.
- Keep deposit accounting separate from rent income.

Deposit deductions and refunds must be auditable and must not silently mutate the original receipt.

## 8.12 Expenses and property operations

Required capabilities:
- Create expense categories.
- Record expense amount, currency, date, payee/reference, property, optional unit, description, and attachment.
- Track paid/unpaid/reimbursed states where applicable.
- Filter expenses by property, unit, category, and date range.
- Enforce staff permission and property assignment.

## 8.13 Maintenance

Required capabilities:
- Tenant or authorized staff creates maintenance request.
- Link request to property, unit, and tenancy where applicable.
- Set category, priority, description, media, and preferred access time.
- Assign staff/vendor reference.
- Track status, comments, and timeline.
- Notify relevant parties.
- Restrict tenant visibility to their own authorized requests.

## 8.14 Notifications

Required capabilities:
- In-app notification records.
- Email/SMS delivery adapters as configured.
- Notification preferences and opt-out handling where legally/operationally appropriate.
- Delivery attempts, provider references, retry status, and failure visibility.
- Templates for OTP, invitation, application update, viewing, invoice, due reminder, payment receipt, agreement expiry, and maintenance updates.

Notification delivery is asynchronous. A failed email must not roll back a successfully committed rent payment.

## 8.15 Reports and dashboard

Initial reports:
- Property and unit inventory.
- Occupancy/vacancy and upcoming availability.
- Upcoming agreement expiry.
- Invoice outstanding and overdue.
- Collections by received date/property/source.
- Expense summary by property/category, distinguishing incurred and paid dates.
- Maintenance status and age.
- Deposit position and movements.

Reports must define whether they use invoice date, due date, payment received date, allocation date, provider settlement date, bank credit date, expense incurred date or expense paid date. Do not combine gateway order creation with settled cash collections without clear labels.

Dashboard metrics are derived from authoritative domain records. A dashboard number must not become a separate source of truth. Each report must show its scope, date basis, timezone, currency, as-of/generated timestamps and freshness/completeness. Missing or delayed source data must not be represented as zero.

Financial reports distinguish receivable, confirmed receipt, allocation, refund, provider settlement and bank credit. Deposit liability and Nestora SaaS subscription billing remain separate. Accounting statements require approved Finance/Accounting basis and chart-of-accounts mapping; operational dashboard totals must not be presented as audited or statutory statements.

Role-scoped visibility applies before aggregation. Owners receive only their organization data; Managers only assigned-property reports under exact permissions; Accountants receive configured finance reports; Operations Staff receive operational reports; tenants see only their own authorized statement/tenancy data; Platform Finance sees subscription finance rather than owner rent books.

Detailed metric formulas, report APIs, exports, access rules, freshness, reconciliation and testing are specified in REPORTING-AND-ANALYTICS.md.

## 8.16 SaaS subscription and platform administration

Later-phase capabilities:
- Subscription plans and entitlements.
- Usage limits and feature access.
- Subscription invoice and payment lifecycle.
- Upgrade/downgrade and failed-payment handling.
- Authenticated customer support cases for account, rental workflow, billing and platform-service questions; requesters can view their own case and customer-visible conversation.
- Platform support agent triage, assignment and customer replies, with internal notes and case resolution kept separate from customer-visible messages.
- Support tickets and platform moderation.
- Listing reports and abuse response.
- Admin audit trail.

SaaS billing is not part of tenant rent billing. Final commercial packaging and price points remain a separate decision.

# 9. Core workflows and state transitions

## 9.1 Listing lifecycle

`Draft → Published → Paused/Unpublished → Published`  
`Published → Archived`

Publication is allowed only when unit eligibility rules pass. A listing may be unpublished because the unit is rented, withdrawn, under maintenance, or no longer offered. This does not delete inventory.

## 9.2 Application lifecycle

`Submitted → Under review → (More information requested) → Approved / Rejected / Withdrawn / Expired`

Every transition records actor and timestamp. An approved application still requires tenancy creation.

## 9.3 Tenancy lifecycle

Typical lifecycle:

`Draft → Pending approval/signature → Active → Notice period (optional) → Ended`

Cancellation is a separate controlled path. Historical tenancies remain queryable. The system must define whether a unit is exclusive and how end-date inclusivity works before implementing overlap constraints.

## 9.4 Invoice lifecycle

Typical states:

`Draft → Issued → Partially paid → Paid`

Other controlled outcomes include overdue, credited, voided/cancelled, and written-off if the accounting policy supports them. Overdue may be a derived state from due date and balance rather than an independently mutable status. State transitions must be specified in the billing domain.

## 9.5 Payment lifecycle

Typical states:

`Created/Pending → Authorized/Processing → Succeeded`

Alternative outcomes: failed, cancelled, expired, partially refunded, refunded, disputed. Provider events may arrive out of order; transition handling must be idempotent and validate the provider's canonical state.

## 9.6 Maintenance lifecycle

`Open → Assigned → In progress → Resolved → Closed`

Allow reopening with reason and audit history. Cancellation and duplicate request handling must be explicit.

# 10. Important business rules and data invariants

1. Each organization has exactly one primary owner at a time.
2. A user can belong to multiple organizations; every request resolves an authorized active organization context.
3. Every organization-owned record is organization-scoped, including indirect relationships where applicable.
4. Cross-organization foreign-key relationships are rejected by database constraints where practical.
5. Property assignment is checked for staff actions when a permission is property-scoped.
6. Tenant access is based on verified tenant identity and tenancy relationships, not organization staff membership.
7. A rental unit cannot have overlapping exclusive active tenancy date ranges.
8. Listing publication is separate from unit occupancy and does not create a tenancy.
9. Marketplace approval does not automatically activate a tenancy.
10. A tenant profile can exist without a user account.
11. Rent schedule versions are effective-dated.
12. Issued invoices are immutable snapshots.
13. One payment can be allocated to multiple invoices; one invoice can receive multiple payments.
14. Valid allocations cannot exceed the available payment amount.
15. Refunds cannot exceed the refundable amount after previous refunds.
16. Duplicate webhook deliveries and worker retries cannot duplicate financial effects.
17. Security deposits are tracked separately from rental income.
18. Posted double-entry ledger transactions balance per currency.
19. Posted financial records are corrected by reversals/adjustments, not deletion.
20. Registration requires a mobile number, canonicalized and OTP verified.
21. SaaS subscription billing and rental billing remain separate.
22. All money has an explicit currency; calculations avoid JavaScript floating-point arithmetic.
23. All timestamps are stored in UTC; billing and tenancy calendar rules use the organization's timezone and explicit date semantics.
24. Sensitive documents use private object storage and authorization-checked access.
25. Public marketplace responses use an explicit field allow-list.

# 11. Product-wide quality requirements

## Security and privacy
- Custom server-managed sessions with opaque random tokens hashed at rest.
- Argon2id password hashing.
- Secure, HttpOnly, SameSite cookies and CSRF protections for cookie-authenticated mutations.
- OTP and authentication rate limits, expiry, and single-use semantics.
- Server-side authorization on every protected operation.
- Private document storage and short-lived signed URLs.
- Payment webhook signature verification.
- Audit logs for sensitive actions.
- Data minimization, retention, correction, and deletion policy.
- No secrets or sensitive tokens in logs or client bundles.

## Reliability and consistency
- PostgreSQL transactions for multi-record business operations.
- Unique constraints and idempotency keys for critical workflows.
- Durable queue and outbox pattern for asynchronous side effects.
- Retry and dead-letter handling.
- Backup and restore testing.
- Reconciliation of gateway events and financial records.
- Migration review and production migration procedure.

## Performance and usability
- Index common organization-scoped and public-search queries.
- Avoid N+1 queries and unbounded data loading.
- Use cursor pagination for high-volume changing collections.
- Provide responsive layouts for desktop, tablet, and mobile browsers.
- Include loading, empty, validation, success, failure, and permission-denied states.
- Use accessible semantic controls and keyboard navigation.
- Clearly explain money, outstanding balances, payment status, and date ranges.

## Maintainability
- TypeScript strict mode for application and shared packages.
- Zod validation at external boundaries.
- Domain and application use cases separated from route handlers and UI.
- Prisma access isolated behind repositories/infrastructure modules.
- Explicit API contracts and response serialization.
- Tests for critical invariants and user journeys.
- Update docs and ADRs when a decision changes.

# 12. MVP definition and release boundaries

The first usable release should focus on a complete, trustworthy rental lifecycle rather than a large number of disconnected screens.

## MVP must include
- Required mobile registration and verification.
- Secure login, logout, reset, and sessions.
- Workspace creation and primary owner.
- Basic staff membership and authorization.
- Property and rental unit inventory.
- Public listing publish/unpublish and basic search/detail.
- Applications and viewing requests.
- Direct tenant onboarding and account linking.
- Tenancy and agreement records.
- Rent schedule and monthly invoice generation.
- Offline payment recording and allocation.
- Online payment integration only when webhook verification and reconciliation are production-ready.
- Tenant portal for own records.
- Basic expenses and maintenance.
- Audit logging, backups, monitoring, and critical tests.

## Can follow the first usable release
- Advanced accounting and analytics.
- Complex subscription billing and commercial plan enforcement.
- Native mobile apps.
- AI-powered pricing or tenant recommendations.
- Automated background verification.
- Paid listing promotion.
- Multi-country legal/tax workflows.
- Complex multi-currency accounting.

The release owner must explicitly decide whether online payments are enabled at initial launch. If not, the architecture must still preserve the payment-provider abstraction and offline payment model.

# 13. Acceptance criteria by major capability

## Registration
- A registration request without a mobile number is rejected.
- Invalid phone input is normalized/validated or rejected with a clear error.
- Duplicate canonical verified phone identity cannot be registered again.
- OTP expires, is single-use, and is rate-limited.
- Unverified registration cannot create an owner workspace if verification is required by policy.

## Workspace and isolation
- Two independent owners can create separate organizations.
- Owner A cannot read or mutate Owner B's data by changing URL or request IDs.
- A user can switch only to an organization where they have active membership.
- Primary owner and owner membership remain consistent.

## Property and marketplace
- An owner can create multiple properties and units.
- Buildings/floors are optional.
- A listing references an existing unit.
- Unpublishing a listing preserves unit and historical data.
- Public listing APIs do not expose private fields.
- Only eligible units can be published.

## Tenancy
- Direct onboarding works without a marketplace application.
- Approved applicants can be converted through an explicit action.
- Exclusive overlapping tenancies are rejected.
- Move-out preserves tenancy and agreement history.
- Tenant account linking cannot claim another person's profile.

## Billing and payment
- A billing-period retry cannot create a duplicate invoice.
- Rent schedule change does not mutate issued invoices.
- Two partial payments can settle one invoice.
- One payment can be allocated to multiple invoices.
- A duplicate provider webhook cannot create duplicate payment/allocation/ledger effects.
- Offline collection identifies the recording/confirming actor.
- Refund limits are enforced.
- Deposit transactions do not appear as rent revenue.
- Posted ledger transactions balance.

## Operations and privacy
- Managers cannot operate on unassigned properties.
- Tenants cannot view another tenant's invoices, documents, or maintenance requests.
- Private documents require authorization.
- Notification failure does not undo a committed business transaction.
- Critical actions produce audit records.

# 14. Success metrics

Product and operational metrics should include:
- Registration-to-workspace conversion.
- Owner onboarding completion.
- Time from registration to first property and first unit.
- Percentage of units with valid occupancy/availability.
- Listing publication and listing-to-application conversion.
- Application-to-viewing and application-to-tenancy conversion.
- Tenant portal activation.
- Invoice generation success and duplicate invoice count (target: zero).
- Payment allocation and reconciliation accuracy.
- Outstanding balance aging.
- Maintenance first-response and resolution time.
- OTP delivery/verification success and abuse rates.
- Worker retry and dead-letter rates.
- Webhook processing failure rate.
- Cross-organization authorization incidents (target: zero).
- Backup restore success.

Metrics must be defined consistently and collected without exposing unnecessary personal information.

# 15. Product decisions still requiring explicit confirmation

The following are not to be silently invented by an implementation agent:

1. Exact initial MVP launch boundary and whether online payments are enabled at first launch.
2. OTP delivery provider, SMS sender registration, resend policy, and OTP length.
3. Whether email verification is mandatory in addition to phone verification.
4. Guest applications versus account-required applications.
5. Exact application questions and document requirements.
6. Viewing calendar, time-slot, cancellation, and reminder rules.
7. Agreement signing provider and legal acceptance workflow.
8. Rent due-day semantics, proration, grace periods, late fees, and billing timezone rules.
9. Tax/GST treatment and invoice legal fields after professional review.
10. Overpayment handling and payment allocation priority.
11. Refund approval roles and owner/tenant refund policy.
12. Deposit deduction evidence, dispute, and settlement workflow.
13. Exact staff role templates and permission defaults.
14. Subscription plans, pricing, trial, quotas, and payment-failure grace period.
15. Marketplace moderation, listing expiry, ranking, and contact disclosure policy.
16. Data retention, deletion, export, and document retention schedule.
17. Platform support access and customer data access policy.

When a decision affects data modelling or financial correctness, record it in an ADR before implementation.

# 16. AI coding agent and contributor instructions

This section is normative for anyone implementing Nestora, including AI coding agents.

## Before changing code
1. Read this PRD first to understand the product and scope.
2. Read `ADR.md` for approved technical decisions.
3. Read `ARCHITECTURE.md` and `FOLDER-STRUCTURE.md` for boundaries and project layout.
4. Read `ERD.md`, `DATABASE-SCHEMA.md`, and `DATABASE-MIGRATIONS.md` before changing persistence.
5. Read `AUTHENTICATION.md`, `AUTHORIZATION.md`, `FINANCIAL-DOMAIN.md`, and `PAYMENT-FLOWS.md` before touching those domains.
6. Read `IMPLEMENTATION-ROADMAP.md` and work only within the active approved milestone.
7. Inspect the actual repository and existing implementation. Do not assume documentation means a feature already exists.

## Implementation rules
- Use TypeScript, not JavaScript, for new application source files.
- Keep TypeScript strict; do not silence errors with `any`, broad assertions, or disabled compiler checks without a documented reason.
- Use Zod for runtime validation; TypeScript types alone do not validate untrusted input.
- Keep route handlers thin and invoke application use cases.
- Keep Prisma access in repositories/infrastructure, not React components.
- Enforce organization and property scope on the server for every protected operation.
- Never trust organization IDs, user IDs, payment statuses, or role claims supplied by the browser.
- Use transactions and idempotency for financial or multi-record state transitions.
- Do not destructively edit issued invoices, posted ledger entries, payments, refunds, or executed agreements.
- Do not add a new dependency or architectural pattern without checking existing standards and explaining why it is needed.
- Do not build native mobile screens in the web milestone.
- Do not introduce microservices or duplicate business logic in the client.
- Add tests for authorization boundaries, database invariants, state transitions, and failure/retry scenarios.
- Update the relevant documentation when behavior or an approved decision changes.

## Required output for each implementation task
- State the milestone and requirements being implemented.
- Summarize inspected existing behavior.
- Provide a plan before broad changes.
- List files and migrations changed.
- Explain security and authorization checks.
- Report tests, lint, typecheck, and build results honestly.
- List unresolved product decisions; do not invent answers.
- Do not claim a feature is complete unless its acceptance criteria are tested.

## Source-of-truth hierarchy
- This PRD defines product intent, user problems, scope, and functional requirements.
- Accepted ADRs define technical decisions.
- ERD and database specifications define intended data relationships and invariants.
- Implementation roadmap defines sequencing and milestone gates.
- Actual code, migrations, and tests show what is currently implemented.
- If actual code conflicts with an approved document, report the discrepancy; do not silently rewrite either side.

# 17. Related documentation

- [Architecture Decision Record](ADR.md)
- [System Architecture](ARCHITECTURE.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)
- [Entity Relationship Diagram](ERD.md)
- [Database Schema](DATABASE-SCHEMA.md)
- [Database Migration Plan](DATABASE-MIGRATIONS.md)
- [Folder Structure](FOLDER-STRUCTURE.md)
- [Authentication](AUTHENTICATION.md)
- [Authorization](AUTHORIZATION.md)
- [API Contracts](API-CONTRACTS.md)
- [Financial Domain](FINANCIAL-DOMAIN.md)
- [Payment Flows](PAYMENT-FLOWS.md)
- [Security and Privacy](SECURITY.md)
- [Testing Strategy](TESTING.md)
- [Deployment](DEPLOYMENT.md)
- [Implementation Standards](ENGINEERING-STANDARDS.md)

---

**Product definition:** Nestora is the connected system of record for an owner's rental inventory and lifecycle, paired with a public marketplace for discovering and applying to available rental units. Every implementation decision should preserve that product model.
