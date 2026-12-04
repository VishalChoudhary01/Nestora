# Nestora — UI Routes and Navigation Specification

**Status:** Proposed canonical web route and screen map; final paths and labels require product review.
**Client:** Responsive Next.js App Router web application / PWA
**Language:** TypeScript strict mode
**Primary API:** `/api/v1`
**Identity model:** One authenticated user may have organization memberships, tenant relationships, applicant relationships, and/or platform grants; these contexts are not interchangeable.
**Authorization:** Server-enforced RBAC + resource/relationship scope; navigation visibility is a presentation aid only.
**Related documents:** `PRD.md`, `design/DESIGN-SYSTEM.md` (visual shell and responsive pattern authority), `FRONTEND-ARCHITECTURE.md`, `FRONTEND-STATE-MANAGEMENT.md`, `FOLDER-STRUCTURE.md`, `API-CONTRACTS.md`, `API-ROUTES.md`, `AUTHENTICATION.md`, `AUTHORIZATION.md`, `ROLE-PERMISSIONS-MATRIX.md`, `BUSINESS-RULES.md`, `STATE-MACHINES.md`

---

## 1. Purpose

This document is the canonical information architecture and URL map for Nestora's web application. It describes:
- Public pages and rental marketplace discovery.
- Authentication, verification, recovery, and account pages.
- Workspace selection and organization onboarding.
- Owner and staff workspace screens.
- Tenant self-service screens.
- Platform administration screens.
- Route access rules, deep links, redirects, navigation groups, breadcrumbs, responsive navigation, and screen states.

It is a screen/URL contract for product, design, engineering, QA, and AI coding agents. It is not an API specification and does not claim that these screens or routes are already implemented.

**Visual boundary:** this document owns route hierarchy, capability-driven navigation content, direct-link behavior and screen ownership. design/DESIGN-SYSTEM.md owns visual treatment, shell geometry, typography, spacing, surface tokens, responsive shell patterns and component appearance. The route map must not define a second sidebar/header size system or duplicate brand tokens. The four shell contracts in design/DESIGN-SYSTEM.md §24.5 are the visual counterpart to the route/navigation structures specified here.

## 2. Navigation principles

1. **Separate experiences by security context.** Public visitor, applicant, organization member, tenant, and platform administrator experiences must be clearly distinguishable.
2. **One organization workspace, permission-aware capabilities.** Owners, managers, accountants, and operations staff share the same organization URL namespace and shell. Navigation and actions are generated from the current server-derived capabilities and property scope.
3. **Tenant is not staff.** Tenant navigation and resources use a separate namespace and verified tenant relationship.
4. **Platform administration is separate.** Platform grants never imply organization membership or unrestricted access to owner/tenant financial data.
5. **Stable human-readable URLs.** Use organization slugs for workspace context and resource IDs/slugs for resource routes. IDs and slugs are locators, never proof of authorization.
6. **Deep links are first-class.** A user who signs in from a saved URL should return to that URL only after the server confirms access.
7. **No role-only security.** Every protected page data loader and every API command checks current session, permission, resource relationship, organization state, property assignment, and lifecycle state.
8. **Navigation must reflect real capability.** Do not render dead links, and do not infer privileges from labels such as Owner or Admin.
9. **Preserve task context.** Search, filters, pagination, and selected tabs belong in URL parameters when shareable and safe.
10. **Mobile is not a compressed desktop.** Tenant and marketplace flows are mobile-first; owner/staff navigation adapts to touch and narrow viewports.
11. **Financial states must be explicit.** Pending, partially paid, overdue, unknown, refunded, and reconciliation-required states must not be collapsed into generic success/failure labels.
12. **No sensitive route data in navigation metadata.** Breadcrumbs, page titles, search parameters, analytics, and link previews must not reveal private tenant or financial data.

## 3. URL conventions

### 3.1 Canonical prefixes

| Prefix | Experience | Principal |
|---|---|---|
| `/` | Public home | Public |
| `/rentals` | Public rental marketplace | Public / applicant |
| `/register`, `/login`, etc. | Authentication | Public / authenticated |
| `/account` | Personal account and applicant activity | Authenticated user |
| `/workspaces` | Organization discovery/selection and onboarding | Authenticated user |
| `/app/{organizationSlug}` | Organization workspace | Active organization member |
| `/tenant` | Tenant portal | Verified linked tenant identity |
| `/platform` | Platform administration | Active platform grant |
| `/legal`, `/help` | Public information | Public |

### 3.2 URL rules

- Use lowercase kebab-case path segments.
- Use stable IDs for resource detail paths where slugs may change; use readable slugs for public listing URLs.
- An organization slug resolves to an organization server-side. The server must separately verify active membership and current organization status.
- Do not put email addresses, mobile numbers, OTPs, session tokens, payment credentials, bank information, tenant names, or sensitive search terms in URL paths or query parameters.
- Do not trust an ID from a URL as evidence that the current user owns, manages, or is related to the resource.
- Use query parameters for safe, shareable list state; use local state for ephemeral dialogs and temporary input.
- Preserve unknown query parameters only when explicitly safe and allow-listed; do not blindly reflect user-supplied query strings into redirects or links.
- Canonicalize trailing slashes and query parameter ordering according to the app's routing convention.
- Use route-level metadata to prevent indexing of private experiences.

### 3.3 Route pattern placeholders

| Placeholder | Meaning |
|---|---|
| `[organizationSlug]` | Human-readable organization/workspace slug; resolve to internal organization ID on the server |
| `[propertyId]`, `[unitId]`, etc. | Opaque resource identifiers; authorization required after lookup |
| `[listingSlug]` | Public listing slug; only currently published/visible listing fields may be rendered |
| `[applicationId]`, `[tenancyId]`, etc. | Resource ID scoped to caller relationship and permission |
| `[documentId]` | Protected document metadata; downloads require separate authorization and a short-lived signed URL |

## 4. Public website and marketplace routes

Public pages must render only approved, published data. Never expose internal notes, owner private contact details, tenant identity, agreement files, exact access instructions, private property documents, unpublished units, or internal moderation data.

| Route | Screen | Primary actions | Access / data rules |
|---|---|---|---|
| `/` | Home / marketplace entry | Search rentals, browse featured listings, register/login | Public content and featured published listings only |
| `/rentals` | Search results | Search, filter, sort, paginate, open listing | Public listing DTO; bounded filters and cursor pagination |
| `/rentals/[listingSlug]` | Listing detail | Save, apply, request viewing, report listing | Re-check listing is public/published; show allow-listed fields only |
| `/locations/[locationSlug]` | Location landing (optional) | Browse local rentals | Publish only after SEO/content policy is approved |
| `/about` | About Nestora | Learn about service | Public static content |
| `/contact` | Contact | Submit general enquiry | Abuse protection; do not expose support case information |
| `/help` | Help centre entry | Browse help topics | Public help content only |
| `/help/[articleSlug]` | Help article | Read help article | Public/published article |
| `/legal/terms` | Terms | Read terms | Public, versioned content |
| `/legal/privacy` | Privacy | Read privacy notice | Public, versioned content |
| `/legal/cookies` | Cookie notice | Read cookie notice | Public, versioned content |

### 4.1 Marketplace screen structure

**Search results screen**
- Search input with location/query.
- Filter controls only for supported API fields (for example property type, rent range, bedrooms, furnishing, availability date where approved).
- Sort options from the API filter contract.
- Result count only when accurate.
- Listing cards with published image, rent display, location summary, key attributes, and availability text.
- Clear-filters action and meaningful no-results state.
- Pagination/infinite loading uses cursor semantics; never fabricate page numbers if the API uses cursors.
- Preserve safe query/filter/sort state in the URL.

**Listing detail screen**
- Public gallery and accessible image descriptions.
- Rent/fee summary and clearly labelled recurring vs one-time amounts.
- Location at the precision allowed by listing privacy policy.
- Unit/property attributes and published amenities.
- Availability statement with freshness/context.
- Apply/request-visit/save actions.
- Report listing action.
- No direct owner private contact details or tenant information unless product/legal policy explicitly approves a safe field.

**Applicant journey**
- An application or viewing submission may be public-guest or authenticated according to the final PRD decision.
- Guest submission must use an expiring, purpose-bound confirmation/claim flow; do not create a full active account without the approved registration/verification workflow.
- After successful submission, show a receipt/reference and clear next steps.
- An applicant who later registers must be linked only after verifying identity and proving control of the submitted contact channel.
- An applicant may see only their own application/viewing and must never see staff-only notes or other applicants.

### 4.2 Related API routes

- `GET /marketplace/listings`
- `GET /marketplace/listings/{listingId}`
- `GET /marketplace/locations/suggestions`
- `GET /marketplace/filters`
- `GET /marketplace/featured-listings`
- Application/viewing/report commands under `/marketplace/listings/{listingId}`
- Authenticated saved listings and own applications under `/me`

Refer to `API-ROUTES.md` for exact request/response and permission behavior.

## 5. Authentication and verification routes

| Route | Screen | States / behavior |
|---|---|---|
| `/register` | Create account | Name, email, required mobile, password, consent; phone normalization; server validation |
| `/verify-phone` | Verify mobile | Challenge reference, masked destination, expiry/resend state, attempt limits, delivery-unknown state |
| `/verify-email` | Verify email | Only when email verification policy applies; purpose-bound challenge |
| `/login` | Sign in | Generic credential failure; rate limit; safe return destination |
| `/forgot-password` | Start recovery | Enumeration-safe confirmation regardless of whether an account exists |
| `/reset-password` | Set new password | Single-use reset token, expiry and session revocation policy |
| `/account/security/change-password` | Change password | Authenticated; verify current password and step-up policy |
| `/auth/phone-change` | Change mobile | Start verified contact-change flow; do not replace verified phone until confirmed |
| `/auth/phone-change/verify` | Confirm mobile change | Purpose/destination-bound challenge; atomically update verified contact |
| `/session-expired` | Session expired (optional) | Explain expiry and return to safe sign-in flow |

### 5.1 Authentication screen requirements

- Mobile number is required for registration. Display formatting is separate from canonical E.164 storage.
- Password fields support accessible show/hide behavior, autocomplete, and field-level server errors.
- OTP is never placed in URL query parameters, analytics, logs, or client persistent storage.
- Resend controls show cooldown/remaining policy without exposing provider internals.
- A provider timeout or ambiguous delivery must not immediately invalidate an otherwise valid challenge. Follow `VERIFICATION-FLOWS.md`.
- Rate-limit, expired, consumed, invalid, and locked challenge states must have distinct safe UX.
- Use generic login/reset responses to reduce account enumeration.
- On successful authentication, navigate only to a validated same-origin return target or the default authenticated landing route.
- If verification is required, route to the correct challenge flow before granting workspace access.

### 5.2 Authentication-related account routes

Account pages are authenticated but do not assume organization membership:

| Route | Screen |
|---|---|
| `/account` | Personal account overview |
| `/account/profile` | Name and allowed personal profile fields |
| `/account/security` | Security overview and verification status |
| `/account/security/sessions` | Active/recent sessions and revoke actions |
| `/account/security/change-password` | Change password |
| `/account/notifications` | Personal notification preferences |
| `/account/saved-rentals` | Saved public listings |
| `/account/applications` | Applicant's own application list |
| `/account/applications/[applicationId]` | Own application detail/status |
| `/account/viewings` | Applicant's own viewing requests |
| `/account/viewings/[viewingId]` | Own viewing detail/status |
| `/account/close` | Request account closure with eligibility/retention explanation |

Applicant pages require a verified/authenticated link to the applicant resource or an approved expiring guest access token. Account closure must explain blocking tenancy, financial, dispute, and retention conditions; it must not promise immediate hard deletion where records must be retained.

## 6. Workspace selection and onboarding

| Route | Screen | Access / behavior |
|---|---|---|
| `/workspaces` | Workspace selector | Authenticated user; list only active memberships the user may access |
| `/workspaces/new` | Create workspace | Authenticated and verified account; starts organization onboarding |
| `/workspaces/pending` | Pending invitation / setup | Show invitations and incomplete setup relevant to current user |
| `/workspaces/invitations/[token]` | Accept invitation | Public token entry then verification/authentication; token is single-use/expiring and must not grant broad access by itself |
| `/app` | Workspace redirect entry | Resolve one accessible workspace or route to selector/onboarding |
| `/app/[organizationSlug]` | Workspace home redirect | Validate membership, active organization and access; redirect to default allowed screen |

### 6.1 Workspace routing rules

- A user with no active organization membership is routed to workspace onboarding or invitation acceptance, not an empty dashboard.
- A user with one accessible workspace may be redirected to that workspace's dashboard.
- A user with multiple workspaces sees the selector unless a valid current workspace preference exists.
- A saved workspace preference is a hint only; re-check membership and active status on every protected request.
- Suspended/closed organizations show a controlled status page with safe support next steps; do not render operational dashboard data.
- A revoked/suspended member loses access even when opening a previously saved deep link.
- Switching workspace resets workspace-scoped query cache, selected property, filters that are not applicable, and any local draft whose ownership context is different.
- Invitation acceptance does not bypass phone verification, account policy, grant ceiling, or organization owner approval.

## 7. Organization workspace — shared owner and staff experience

Canonical base path:

`/app/[organizationSlug]`

Owners, Managers, Accountants, Operations Staff, and permitted custom-role members use the same URL namespace and base shell. The current server-authorized capability set determines available navigation items, page data, and actions.

A manager must not receive broad access because the screen shares the owner's URL. Conversely, do not create a duplicate manager-only screen if the underlying feature and permission scope are the same.

### 7.1 Workspace overview and core navigation

| Route | Screen | Typical permission | Notes |
|---|---|---|---|
| `/app/[organizationSlug]/dashboard` | Workspace overview | `organization.read` plus scoped report capabilities | Show only metrics caller can access; each metric has a defined date window/source |
| `/app/[organizationSlug]/activity` | Recent activity (optional) | `audit.read` or approved activity capability | User-facing activity feed must not expose sensitive audit evidence |
| `/app/[organizationSlug]/search` | Workspace search (optional) | Resource-specific read permissions | Search results are filtered by scope; no privilege escalation through global search |
| `/app/[organizationSlug]/properties` | Properties list | `property.read` | Owner all permitted properties; staff only assigned scope |
| `/app/[organizationSlug]/properties/new` | Create property | `property.create` | Owner or explicit grant |
| `/app/[organizationSlug]/properties/[propertyId]` | Property overview | `property.read` | Resolve resource within organization and property scope |
| `/app/[organizationSlug]/properties/[propertyId]/edit` | Edit property | `property.update` | Version-aware save and allowed-field validation |
| `/app/[organizationSlug]/properties/[propertyId]/buildings` | Buildings/floors | `property.read` | Optional grouping for multi-building property |
| `/app/[organizationSlug]/properties/[propertyId]/units` | Units within property | `unit.read` | Separate occupancy and operational availability |
| `/app/[organizationSlug]/properties/[propertyId]/units/new` | Create unit | `unit.create` | Validate property scope and uniqueness |
| `/app/[organizationSlug]/units/[unitId]` | Unit overview | `unit.read` | Unit must belong to accessible property |
| `/app/[organizationSlug]/units/[unitId]/edit` | Edit unit | `unit.update` | Cannot rewrite tenancy/financial history |

### 7.2 Marketplace management and leasing pipeline

| Route | Screen | Typical permission | Notes |
|---|---|---|---|
| `/app/[organizationSlug]/listings` | Organization listings | `listing.read` | Draft, published, paused, unpublished and archived states |
| `/app/[organizationSlug]/listings/new` | Create listing | `listing.create` | Listing is created from existing eligible unit; not a second inventory |
| `/app/[organizationSlug]/listings/[listingId]` | Listing management detail | `listing.read` | Public preview plus private workflow metadata |
| `/app/[organizationSlug]/listings/[listingId]/edit` | Edit listing | `listing.update` | Editable fields depend on lifecycle state |
| `/app/[organizationSlug]/applications` | Applicant pipeline | `application.read` | Property assignment and internal-note visibility enforced |
| `/app/[organizationSlug]/applications/[applicationId]` | Application review | `application.read` | Review, request information, approve/reject, conversion actions by permission |
| `/app/[organizationSlug]/viewings` | Viewing calendar/list | `viewing.read` | Date range and property filters |
| `/app/[organizationSlug]/viewings/[viewingId]` | Viewing detail | `viewing.read` | Propose, confirm, complete, decline or cancel as permitted |

Publishing, pausing, unpublishing and archiving are named commands in the API. They are not generic status edits on a frontend form.

### 7.3 Tenant, tenancy and agreement operations

| Route | Screen | Typical permission | Notes |
|---|---|---|---|
| `/app/[organizationSlug]/tenants` | Tenant directory | `tenant.read` | Minimize PII in list; property scope applies |
| `/app/[organizationSlug]/tenants/new` | Create tenant profile | `tenant.create` | Direct onboarding supported even without marketplace application |
| `/app/[organizationSlug]/tenants/[tenantId]` | Tenant profile | `tenant.read` | Contact change uses verification workflow; no unrestricted identity editing |
| `/app/[organizationSlug]/tenants/[tenantId]/documents` | Tenant documents | `tenant.document.read` | Private metadata; individual download authorization |
| `/app/[organizationSlug]/tenancies` | Tenancy list | `tenancy.read` | Filters by property/unit/status/dates |
| `/app/[organizationSlug]/tenancies/new` | Create tenancy | `tenancy.create` | Select existing/new tenant and eligible unit |
| `/app/[organizationSlug]/tenancies/[tenancyId]` | Tenancy overview | `tenancy.read` | Lifecycle status, occupancy timeline, rent, agreement summary |
| `/app/[organizationSlug]/tenancies/[tenancyId]/edit` | Edit draft tenancy | `tenancy.update` | Active tenancy terms change through versioned workflows |
| `/app/[organizationSlug]/tenancies/[tenancyId]/occupants` | Occupants | `tenancy.occupant.manage` | Effective-dated occupancy records |
| `/app/[organizationSlug]/tenancies/[tenancyId]/agreements` | Agreement list | `agreement.read` | Immutable versions and execution status |
| `/app/[organizationSlug]/agreements/[agreementId]` | Agreement detail | `agreement.read` | Issue, signature and execute actions are guarded transitions |
| `/app/[organizationSlug]/agreements/[agreementId]/versions/[versionId]` | Agreement version | `agreement.read` | Version is immutable after issue/execution |

### 7.4 Billing and invoicing

| Route | Screen | Typical permission | Notes |
|---|---|---|---|
| `/app/[organizationSlug]/billing` | Billing overview | `invoice.read` | Outstanding, overdue, collected and upcoming summaries |
| `/app/[organizationSlug]/rent-schedules` | Rent schedules | `rent_schedule.read` | Effective-dated schedule versions |
| `/app/[organizationSlug]/rent-schedules/new` | Create schedule | `rent_schedule.create` | Draft, validate and activate flow |
| `/app/[organizationSlug]/rent-schedules/[scheduleId]` | Schedule detail | `rent_schedule.read` | Current/future versions and history |
| `/app/[organizationSlug]/invoices` | Invoice list | `invoice.read` | Derived balance and status; filters by due period/status/property |
| `/app/[organizationSlug]/invoices/[invoiceId]` | Invoice detail | `invoice.read` | Line items, adjustments, allocations and audit timeline |
| `/app/[organizationSlug]/invoices/[invoiceId]/download` | Invoice document | `invoice.read` | Authorized document retrieval |
| `/app/[organizationSlug]/billing-runs` | Billing runs | `billing.run.read` | Run history, outcomes and failed items |
| `/app/[organizationSlug]/billing-runs/preview` | Billing preview | `billing.run.preview` | Preview only; no invoice mutation |
| `/app/[organizationSlug]/credit-notes` | Credit notes | `invoice.read` | Issued adjustments retained in financial history |

Issued invoices are not editable like ordinary forms. The UI must route users to approved credit-note, void, or adjustment workflows. A displayed balance is returned by the server or derived from authoritative DTO values; it is never manually stored as the frontend's source of truth.

### 7.5 Payments, refunds, deposits and reconciliation

| Route | Screen | Typical permission | Notes |
|---|---|---|---|
| `/app/[organizationSlug]/payments` | Payment register | `payment.read` | Online/offline sources distinguished; filters and export scoped |
| `/app/[organizationSlug]/payments/[paymentId]` | Payment detail | `payment.read` | Amount, invoice allocations, provider refs (safe), ledger and settlement state |
| `/app/[organizationSlug]/offline-payments/new` | Record offline receipt | `payment.record_offline` | Cash/bank/direct UPI evidence and actor captured |
| `/app/[organizationSlug]/offline-payments/[paymentId]` | Offline payment detail | `payment.read` | Pending confirmation, confirm/reject/reverse per separation of duties |
| `/app/[organizationSlug]/refunds` | Refund register | `refund.read` | Full/partial and pending/unknown/confirmed states |
| `/app/[organizationSlug]/refunds/[refundId]` | Refund detail | `refund.read` | Request/approve/reject/status refresh and audit by permission |
| `/app/[organizationSlug]/deposits` | Security deposit register | `deposit.read` | Liability view, not rent income |
| `/app/[organizationSlug]/deposits/[depositId]` | Deposit statement/detail | `deposit.read` | Receipts, deductions, refund, remaining held balance |
| `/app/[organizationSlug]/reconciliation` | Reconciliation batches | `reconciliation.read` | Provider settlement and payment matching |
| `/app/[organizationSlug]/reconciliation/[batchId]` | Reconciliation detail | `reconciliation.read` | Match results, exceptions and evidence |
| `/app/[organizationSlug]/reconciliation/[batchId]/exceptions/[itemId]` | Resolve exception | `reconciliation.resolve` | Reason, evidence, maker-checker and audited resolution |

Payment screens must distinguish:
- Attempt created / checkout pending.
- Provider outcome unknown / verification pending.
- Payment confirmed.
- Partially allocated / unapplied funds.
- Refund pending / refund outcome unknown / refunded.
- Settlement pending / reconciled / exception.

Never show “Payment failed” solely because the browser timed out. Never provide a generic retry that creates a second payment or refund while the first outcome is unknown. Online payment success is established by the server using verified provider evidence.

### 7.6 Property operations

| Route | Screen | Typical permission | Notes |
|---|---|---|---|
| `/app/[organizationSlug]/expenses` | Expense register | `expense.read` | Filters, approval status and date basis |
| `/app/[organizationSlug]/expenses/new` | Create expense | `expense.create` | Draft and submit flow |
| `/app/[organizationSlug]/expenses/[expenseId]` | Expense detail | `expense.read` | Approve/reject/mark-paid/reverse according to permission |
| `/app/[organizationSlug]/maintenance` | Maintenance board/list | `maintenance.read` | Filter by property, priority, assignee and state |
| `/app/[organizationSlug]/maintenance/new` | Create maintenance request | `maintenance.create` | Staff-created request |
| `/app/[organizationSlug]/maintenance/[requestId]` | Maintenance detail | `maintenance.read` | Assignment, progress, comments, resolution and close |
| `/app/[organizationSlug]/documents/[documentId]` | Document access (optional) | `document.read` | Short-lived authorized download or preview |

### 7.7 Reports, team and workspace settings

| Route | Screen | Typical permission | Notes |
|---|---|---|---|
| `/app/[organizationSlug]/reports` | Reports overview | `report.read` | Show only available report categories |
| `/app/[organizationSlug]/reports/occupancy` | Occupancy report | `report.occupancy.read` | Date/property scope |
| `/app/[organizationSlug]/reports/collections` | Collection report | `report.financial.read` | Received date/source/status; define cash vs accrual semantics |
| `/app/[organizationSlug]/reports/outstanding` | Outstanding invoices | `report.financial.read` | Derived collectible balance, as-of date |
| `/app/[organizationSlug]/reports/expenses` | Expense report | `report.expense.read` | Incurred vs paid date explicit |
| `/app/[organizationSlug]/reports/maintenance` | Maintenance report | `report.operations.read` | Status, age and SLA definitions |
| `/app/[organizationSlug]/reports/deposits` | Deposit report | `report.financial.read` | Held/deducted/refunded totals |
| `/app/[organizationSlug]/team` | Members | `member.read` | Owner-controlled management |
| `/app/[organizationSlug]/team/invitations` | Invitations | `member.invitation.read` | Pending/expired/revoked |
| `/app/[organizationSlug]/team/members/[memberId]` | Member detail | `member.read` | Role and assigned properties |
| `/app/[organizationSlug]/team/roles` | Roles | `role.read` | System roles protected; custom roles if enabled |
| `/app/[organizationSlug]/team/roles/[roleId]` | Role detail/edit | `role.manage` | Grant ceiling and protected permission rules |
| `/app/[organizationSlug]/settings` | Workspace settings | `organization.settings.read` | Display only fields allowed to caller |
| `/app/[organizationSlug]/settings/general` | General settings | `organization.settings.update` | Step-up for protected fields where required |
| `/app/[organizationSlug]/settings/audit-log` | Organization audit | `audit.read` | Read-only audit history; never expose secrets |
| `/app/[organizationSlug]/subscription` | Nestora subscription | `subscription.read` | SaaS subscription only; distinct from tenants' rent payments |
| `/app/[organizationSlug]/subscription/plans` | Subscription plans | `subscription.read` | Eligible plans and terms |
| `/app/[organizationSlug]/subscription/invoices` | SaaS invoices | `subscription.invoice.read` | Nestora charges to the owner organization |
| `/app/[organizationSlug]/subscription/payments` | SaaS subscription payments | `subscription.payment.read` | Separate accounting context from rental collections |

Team, role, audit, and protected settings pages may be hidden for roles without permission. Direct access must still return an authorization-safe response.

## 8. Manager, Accountant and Operations Staff navigation

There is no separate manager URL namespace. Staff members operate inside the same organization workspace, with navigation assembled from server-authorized capabilities and property assignments.

Examples:
- A Manager with `property.read`, `unit.read`, `tenant.read`, and `maintenance.*` sees only assigned properties and the relevant operations routes.
- An Accountant may see billing, invoices, payment register, approved finance reports, and expense views without property editing or tenant-document access.
- Operations Staff may see assigned property/unit, applications/viewings if granted, and maintenance queues, but no ledger/refund approval by default.
- A custom role receives only explicitly granted capabilities within its permitted scope.

Do not use a fixed role-to-menu mapping as the authority. Use a server-derived navigation/capability DTO with explicit permission keys and scope hints. Every route and data request re-evaluates permissions.

## 9. Tenant portal routes

The tenant portal has its own URL namespace because a tenant is a relationship-based principal, not an organization staff member. The authenticated user must have a verified tenant-profile link and a valid relationship to the requested tenancy/resource.

| Route | Screen | Typical access rule | Notes |
|---|---|---|---|
| `/tenant` | Tenant home redirect | Verified tenant relationship | Redirect to overview or choose active tenancy if multiple |
| `/tenant/overview` | Tenant overview | Own current tenancy | Upcoming dues, notices, recent payment and maintenance summaries |
| `/tenant/tenancies` | Current and historical tenancies | Linked tenant profile | Show only records allowed by retention policy |
| `/tenant/tenancies/[tenancyId]` | Tenancy detail | Own tenancy relationship | Avoid staff-only internal notes |
| `/tenant/agreements` | Agreements | Own tenancy | Document download separately authorized |
| `/tenant/agreements/[agreementId]` | Agreement detail | Own tenancy/agreement access | Executed version and status |
| `/tenant/invoices` | Rent invoices | Own tenancy | Outstanding balance from authoritative API |
| `/tenant/invoices/[invoiceId]` | Invoice detail | Own invoice | Line items, due date, allocation and balance |
| `/tenant/invoices/[invoiceId]/pay` | Pay invoice | Own payable invoice | Only when payment enabled; server determines payable amount |
| `/tenant/payments` | Payment history | Own tenant payments | Pending and confirmed states distinguished |
| `/tenant/payments/[paymentId]` | Payment detail | Own payment | Provider details minimized |
| `/tenant/payments/[paymentId]/receipt` | Receipt | Own payment | Generate/download if available |
| `/tenant/deposits` | Deposit summary | Own tenancy and disclosure policy | Only approved disclosed balance/history |
| `/tenant/deposits/[depositId]` | Deposit statement | Own deposit and disclosure policy | No owner-only accounting metadata |
| `/tenant/maintenance` | Maintenance requests | Own tenancy-linked requests | Only tenant-visible comments |
| `/tenant/maintenance/new` | Raise request | Current eligible tenancy | Request linked server-side to authorized tenancy/unit |
| `/tenant/maintenance/[requestId]` | Request detail | Own request | Tenant-visible updates only |
| `/tenant/notices` | Notices | Own tenant relationship | Notice visibility and acknowledgement state |
| `/tenant/profile` | Tenant profile | Linked identity | Verified phone change uses authentication workflow |
| `/tenant/notifications` | Notifications | Own notifications | Read/unread state and preferences |

### 9.1 Tenant payment journey

1. Tenant opens their own invoice.
2. Server returns invoice balance, eligibility, and available payment methods.
3. Tenant starts an attempt using the supported payment command.
4. Server creates/reuses the idempotent attempt and provider order.
5. Tenant completes checkout with provider UI.
6. Client returns to a verification/pending screen.
7. The UI polls or refreshes the same attempt; it never creates a new attempt automatically.
8. Server confirms success only after provider evidence; invoice balance refreshes from authoritative API.
9. If outcome remains unknown, show the pending state and safe support reference.

Recommended return route:
- `/tenant/payments/attempts/[attemptId]` — outcome screen for pending, confirmed, failed, expired or review-required attempt.

Tenant routes must not reveal another tenant's invoice, documents, maintenance requests, receipts, or deposit information even if resource IDs are known.

## 10. Platform administration routes

Platform operations use a separate control-plane namespace and layout. All platform routes require an active platform grant, platform permission, step-up/MFA where required, and audit.

| Route | Screen | Typical platform permission | Notes |
|---|---|---|---|
| `/platform` | Platform dashboard redirect | Active platform grant | Redirect to permitted dashboard |
| `/platform/dashboard` | Platform overview | Approved dashboard capability | Aggregates only; no unrestricted customer data |
| `/platform/organizations` | Organization directory | `platform.organization.read` | Minimized PII and safe search |
| `/platform/organizations/[organizationId]` | Organization detail | `platform.organization.read` | Platform metadata and status; owner financial data requires separate justified access |
| `/platform/organizations/[organizationId]/suspension` | Suspension/reinstate action | `platform.organization.suspend` or reinstate capability | Reason, evidence, audit and required approval |
| `/platform/users` | User directory | `platform.user.read` | Minimal account/security fields |
| `/platform/users/[userId]` | User detail | `platform.user.read` | Do not display passwords, OTPs, session tokens or unnecessary PII |
| `/platform/admin-grants` | Privileged access grants | `platform.admin_grant.read` | View grants, status and audit |
| `/platform/admin-grants/new` | Grant platform role | `platform.admin_grant.create` | Separation-of-duties workflow |
| `/platform/admin-grants/[grantId]` | Grant detail | `platform.admin_grant.read` | Suspend/revoke with protected action |
| `/platform/moderation/reports` | Listing reports queue | `platform.moderation.read` | Queue and severity |
| `/platform/moderation/reports/[reportId]` | Report review | `platform.moderation.read` | Minimal evidence; moderation action permission separate |
| `/platform/moderation/listings/[listingId]` | Listing moderation | `platform.moderation.act` | Pause/hide/restrict with reason, scope and expiry |
| `/platform/support-cases` | Support queue | `platform.support.read` | Assigned/authorized cases only |
| `/platform/support-cases/[ticketId]` | Support case detail | `platform.support.read` | Narrow case context; no general organization browsing |
| `/platform/support-cases/[ticketId]/access-request` | Request temporary data access | `platform.support.access_request` | Purpose, scope, expiry, approval, audit |
| `/platform/finance/subscriptions` | SaaS subscription operations | `platform.subscription.read` | Nestora's subscription revenue, not owner rent collections |
| `/platform/finance/subscriptions/[subscriptionId]` | Subscription detail | `platform.subscription.read` | Adjustment only through audited protected command |
| `/platform/audit-log` | Platform audit log | `platform.audit.read` | Read-only; sensitive values redacted |
| `/platform/security` | Admin security overview | Dedicated platform permission | Session/MFA/grant status; no secret disclosure |

### 10.1 Super Admin, Admin, Support, Finance and Trust & Safety

- **Super Admin:** platform control functions only within explicit grant, step-up and approval constraints. The role name does not imply invisible access to tenant/owner financial records.
- **Platform Admin:** only assigned platform permissions; no automatic organization membership.
- **Support Agent:** case-scoped and time-limited access. No global tenant search or unrestricted impersonation.
- **Finance Operations:** platform SaaS financial scope by default; not rental collections held/recorded for an organization.
- **Trust & Safety Moderator:** reported listings and moderation actions; no routine owner billing/tenant access.

If a support workflow requires accessing customer data, it must use the approved support-access grant and audit requirements in ADMIN-GOVERNANCE.md.

## 11. SaaS subscription routes versus rental billing routes

Nestora has two distinct money contexts:
1. **Rental billing:** an organization charges a tenant rent/deposit/approved expenses.
2. **Nestora SaaS subscription:** Nestora charges the owner organization for platform access.

Keep navigation, invoices, payment histories, API resource types, reports and ledger accounts separated. Do not put the owner's Nestora subscription invoice in the tenant rent invoice list. Do not treat platform subscription support as permission to read the organization's rental ledger.

## 12. Navigation structure and menu behavior

### 12.1 Public primary navigation

- Home / Nestora logo.
- Find rentals.
- Help/about links as approved.
- Sign in.
- Create account.
- Authenticated state: account menu and saved-rental shortcut where useful.

### 12.2 Organization workspace navigation

A suggested desktop information architecture:
- Overview.
- Properties & units.
- Marketplace & leasing.
- Tenants & tenancies.
- Billing & payments.
- Operations.
- Reports.
- Team.
- Settings / subscription.

Menu sections and child entries appear only if the current user's server-derived capabilities permit access to at least one child destination.

A suggested mapping:
- **Properties & units:** properties, buildings/floors, units.
- **Marketplace & leasing:** listings, applicants, viewings.
- **Tenants & tenancies:** tenants, tenancy records, agreements.
- **Billing & payments:** rent schedules, invoices, payment register, offline receipts, refunds, deposits, reconciliation.
- **Operations:** expenses, maintenance, documents, notifications.
- **Reports:** occupancy, collections, outstanding, expenses, maintenance, deposits.
- **Team:** members, invitations, roles and property assignments.
- **Settings:** workspace settings, audit and SaaS subscription.

Do not expose every route as a top-level menu item. Use clear grouping, local tabs on detail screens, and contextual actions.

### 12.3 Tenant navigation

Suggested mobile-first navigation:
- Home.
- Rent / invoices.
- Payments.
- Maintenance.
- Account.

Agreements, deposits, notices and notifications are available from the tenant home and account/context sections as appropriate. Do not use a staff-style sidebar for a simple tenant self-service experience on narrow screens.

### 12.4 Platform navigation

Suggested sections:
- Overview.
- Organizations.
- Users and privileged grants.
- Moderation.
- Support cases.
- Platform finance/subscriptions.
- Audit and security.

Show only sections allowed by the active platform grant. Platform finance is not a shortcut to customer rental financial data.

## 13. Navigation capability contract

The server may return a minimal navigation/capability DTO after session and active-context resolution. It can contain:
- Current security context type (organization, tenant, platform, or personal).
- Safe display label for active workspace.
- Allowed navigation permission keys or stable capability identifiers.
- Property-scope summary required for UI selection.
- Step-up requirement state and expiration where relevant.
- Current session/user cache version to invalidate stale UI context.

It must not contain:
- Session token or secrets.
- All organization data.
- Hidden platform grants the current user is not allowed to inspect.
- Tenant profile lists or private financial amounts solely for menu construction.
- Unverified client-authored role labels as authority.

A navigation DTO is a UI hint and may become stale. APIs re-evaluate current authorization on every request.

## 14. Breadcrumbs, page titles and contextual navigation

- Breadcrumbs follow the visible route hierarchy, not necessarily every URL segment.
- Use authorized resource display names fetched from the server; do not display raw internal IDs when a name is available.
- If resource lookup is unauthorized, do not reveal its existence through breadcrumb text.
- Detail pages should provide a clear return path to their parent list while preserving safe filters/cursor.
- Tab navigation should map to nested routes when tabs represent distinct shareable sections or data permission boundaries.
- Use browser history for back navigation, but provide an explicit safe parent link for deep-link arrivals.
- Do not use a breadcrumb to show private property or tenant data in a public context.

## 15. Search, filters, pagination and URL state

Use query parameters for shareable and refresh-safe list state where safe.

Recommended common parameters:
- `q`: validated text search.
- `status`: one or more allow-listed lifecycle statuses.
- `propertyId`: only within the authorized organization/property scope.
- `unitId`: only when the route/filter contract supports it.
- `dateFrom`, `dateTo`: validated ISO dates with timezone policy.
- `sort`: allow-listed field/direction.
- `cursor`: opaque API cursor.
- `limit`: bounded page size; server enforces maximum.

Rules:
- Do not serialize access tokens, contact details, tenant identity, payment IDs tied to sensitive contexts, or private free-text notes in URLs.
- Do not assume client filters are authorization filters.
- Reset cursor when search/sort/filter changes.
- Preserve filters on detail-to-list return only when safe and still valid.
- Use debounced search for user experience, but validate and rate-limit on the server.
- Make date range basis explicit (created date, due date, paid/received date, incurred date, or effective date).

## 16. Redirect and access decision flow

```mermaid
flowchart TD
  A[User opens URL] --> B{Public route?}
  B -->|Yes| C[Render allow-listed public data]
  B -->|No| D[Resolve server session]
  D -->|No session| E[Redirect to sign-in with safe return path]
  D -->|Session| F{Verification required?}
  F -->|Yes| G[Continue verification flow]
  F -->|No| H{Route security context}
  H -->|Workspace| I[Resolve organization slug and active membership]
  H -->|Tenant| J[Resolve verified tenant relationship]
  H -->|Platform| K[Resolve active platform grant and step-up]
  H -->|Personal| L[Resolve own account resources]
  I --> M[Authorize permission + scope + state]
  J --> M
  K --> M
  L --> M
  M -->|Allowed| N[Load minimum DTO and render]
  M -->|Denied| O[Safe forbidden/not-found behavior]
```

### 16.1 Return-path safety

- Return destination must be a relative same-origin path in an allow-listed application namespace.
- Reject protocol-relative URLs, external domains, encoded redirect tricks, control characters and unsupported schemes.
- Revalidate access after sign-in; do not assume the user still has permission.
- If the target is unavailable after authentication, route to the correct context home and show a safe explanation.
- Never return a tenant to an organization workspace unless the authenticated user has an active membership and access.

### 16.2 Unauthorized and unavailable resource behavior

- Use a consistent forbidden experience when the caller is authenticated but lacks permission, except where resource-existence disclosure would be unsafe.
- For cross-tenant IDs or inaccessible resources, a not-found response may be preferable to avoid confirming existence.
- Distinguish expired session, verification-required, suspended membership, suspended organization, step-up-required, and genuine not-found states.
- Do not leak permission keys, organization membership lists, platform grants, provider metadata or private notes in public error UI.

## 17. Responsive navigation behavior

### Desktop
- Organization workspace may use a collapsible sidebar with grouped sections, selected state, workspace switcher and profile menu.
- Platform administration has a visually distinct shell and clear platform context.
- Public marketplace uses a simple site header; tenant navigation remains lighter than staff workspace navigation.

### Tablet
- Sidebar may collapse to an icon rail or drawer only if labels remain available to assistive technology.
- Preserve primary task actions and useful table detail.

### Mobile
- Public marketplace: compact header, search/filter entry points, accessible filter drawer/sheet, and persistent actions only when they do not obscure listing content.
- Tenant portal: simple bottom navigation or compact menu for primary destinations.
- Owner/staff: drawer-based navigation with explicit workspace name, current property scope, and accessible open/close behavior.
- Platform admin: responsive drawer with strong context label; high-risk actions must remain deliberate and not be placed in accidental thumb zones.
- Every menu/drawer must support keyboard focus, Escape, focus return, scroll behavior, and screen readers.
- Do not duplicate the full desktop menu as an oversized mobile vertical list on every page.

## 18. Page-level states and transitions

Every route must define the states that matter to its function:

| State | Required presentation |
|---|---|
| Initial loading | Route/section skeleton with stable layout |
| Empty list | Explain why no records appear and show create/invite/search action only if permitted |
| No search results | Explain filters and provide clear-filters action |
| Loaded | Render authoritative DTO, scoped actions and last-updated context where useful |
| Error | Safe message, correlation ID if useful, retry only if safe |
| Unauthorized | Safe forbidden state or not-found behavior |
| Verification required | Redirect or inline next step without losing safe context |
| Step-up required | Explain re-authentication/MFA requirement and resume same operation safely |
| Organization suspended | Status page with limited support path; no workspace data |
| Membership revoked | Stop workspace rendering, clear cache and switch context |
| Conflict/stale version | Preserve safe input, reload authoritative version, explain conflict |
| Mutation pending | Disable duplicate interaction; show progress |
| Payment outcome unknown | Explicit verification-pending status; refresh the same attempt |
| Payment confirmed | Confirmation only after server authoritative state |
| Partial/unapplied payment | Show allocated vs unapplied amount where disclosure is authorized |
| Refund pending/unknown | Preserve refund identity; no blind second request |
| Document unavailable | Expired/permission/retention state without revealing storage details |

## 19. Notifications and cross-context navigation

- Personal notifications are available in the account/tenant context as authorized.
- Organization notifications must be scoped to current membership and permission.
- Platform alerts are visible only to platform grants.
- Notification links must resolve to a route and resource the recipient can access at click time.
- A notification cannot act as an authorization token.
- If the recipient loses access, the link must resolve to a safe forbidden/not-found or context-switch experience.
- Email/SMS links containing one-time tokens must use their purpose-bound verification flow and must not redirect into arbitrary external destinations.
- Do not expose sensitive invoice amounts, tenant names, or support evidence in lock-screen notification previews unless product/privacy policy explicitly permits it.

## 20. Analytics and SEO boundaries

- Index only public published routes such as home, public rental search, listing detail and approved help/legal content.
- Apply noindex/private metadata to account, workspace, tenant and platform routes; noindex is not authorization.
- Do not include private path/query values or PII in analytics events.
- Track aggregate navigation/task events only when privacy policy and consent requirements allow.
- Avoid recording form input, OTP, password, bank/UPI/card details, invoice private notes, support evidence, or session identifiers.
- Public listing metadata must be rechecked for publication and privacy at rendering time.

## 21. Route-to-API mapping

| UI area | UI route examples | API namespace |
|---|---|---|
| Authentication | `/register`, `/login`, `/verify-phone` | `/auth/*`, `/me/*` |
| Public discovery | `/rentals`, `/rentals/[listingSlug]` | `/marketplace/*` |
| Personal account | `/account/*` | `/me/*` |
| Workspace | `/app/[organizationSlug]/*` | `/organizations/{organizationId}/*` |
| Tenant portal | `/tenant/*` | `/tenant/me/*` |
| Platform control plane | `/platform/*` | `/platform/*` |
| Provider webhooks | No browser UI route | `/webhooks/*` |

The UI route path and API route path are separate contracts. For example, a browser route may be `/app/acme-homes/invoices`, while the API request is `GET /api/v1/organizations/{organizationId}/invoices`. The server resolves the slug to the organization and performs authorization before returning data.

Do not expose internal webhook, worker, health, replay, or privileged operations as navigation destinations.

## 22. Implementation and testing strategy

### Implementation order

1. Establish shared root/public/auth layouts and metadata.
2. Implement safe sign-in/verification and personal account routes.
3. Implement workspace selection and organization context resolution.
4. Implement shared organization shell and permission-derived navigation.
5. Add property/unit and listing/application routes.
6. Add tenant, tenancy and agreement routes.
7. Add rent schedules, invoices and reports.
8. Add payment, refund, deposits and reconciliation routes with explicit unknown states.
9. Add operations, notifications, documents and exports.
10. Implement tenant portal as a separate relationship-based context.
11. Implement platform admin shell with step-up, case-scoped support and audit.
12. Complete mobile, accessibility, deep-link, direct-access and end-to-end tests.

Do not build all menu items before API contracts and permission checks exist. Deliver route groups incrementally behind working server authorization.

### Route test matrix

- Anonymous user opens each protected namespace and is redirected safely.
- User signs in with a workspace deep link and returns only after permission revalidation.
- User with no workspace reaches onboarding/invitation state, not an empty dashboard.
- User with multiple workspaces sees only accessible organizations.
- Revoked membership cannot open a previously valid workspace URL.
- Manager cannot access an unassigned property by changing resource ID.
- Accountant cannot open tenant documents or privileged team settings without grants.
- Tenant cannot read another tenant's invoice/payment/document by guessing its ID.
- User with both tenant and owner roles sees explicit context switching; no permissions bleed.
- Support Agent cannot open general organization finance pages without an approved case grant.
- Platform Finance Operations cannot use platform subscription access to see rental collections.
- Expired step-up session blocks high-risk admin action.
- Public listing unpublish/moderation change stops public page visibility and metadata.
- Return URL blocks external/protocol-relative destinations.
- Search/filter/cursor state survives refresh without exposing PII.
- Mobile navigation supports focus, Escape, and direct links.
- Payment outcome unknown refreshes the same attempt and never creates another charge.
- Subscription invoices never appear in tenant rent invoice history.

## 23. Unresolved product and UX decisions

These must be confirmed and recorded before final visual design or implementation:
1. Final public route vocabulary: `/rentals` versus `/listings`, and whether city landing pages ship in MVP.
2. Whether applications and viewing requests support guest submission or require registration.
3. Whether one user account may have multiple tenant profiles or multiple concurrent tenant relationships.
4. Whether tenant portal is available to all linked tenants at launch or requires an invitation/claim step.
5. Whether a workspace may have a custom domain or only a path-based slug in the first release.
6. Whether staff can select a property scope globally or only within module pages.
7. Which report views are MVP and which require higher subscription tiers.
8. Whether owner subscription/billing ships in MVP.
9. Final mobile primary navigation items for owner/staff and tenant.
10. Public listing location precision and contact/privacy rules.
11. Which notifications deep-link to a specific resource versus a safe context home.
12. Final design labels/translations for status, error and access-denied screens.

Do not let these unresolved items change API authorization or data-isolation rules.

## 24. Acceptance checklist

- [ ] Public, auth, personal account, workspace, tenant and platform route namespaces are documented.
- [ ] Organization owner/staff share a workspace shell with permission-aware capabilities.
- [ ] Tenant and platform contexts remain separate from organization membership.
- [ ] Every protected route defines its required server authorization context.
- [ ] URL identifiers are treated as locators, never proof of access.
- [ ] Workspace slug resolution is server-side and membership is revalidated.
- [ ] Direct deep links and safe return URLs are supported.
- [ ] Menus derive from capabilities and do not enforce security.
- [ ] Payment and refund unknown states cannot trigger duplicate operations.
- [ ] Public SEO/caching excludes private routes and data.
- [ ] Query params do not leak sensitive information.
- [ ] Desktop, tablet and mobile navigation behaviors are defined.
- [ ] Route-level loading, empty, error, conflict and access states are designed.
- [ ] Route-to-API mapping agrees with API-ROUTES.md.
- [ ] End-to-end tests cover direct access, tenant isolation, platform scopes and context switching.

---

## AI and developer implementation instructions

- Treat this file as the canonical proposed UI URL map; check accepted ADRs and product decisions before changing a route.
- Reuse existing feature components and API contracts; do not create duplicate owner/manager copies of the same workspace feature.
- Use one organization workspace URL namespace with server-derived navigation capabilities.
- Keep tenant portal access relationship-based and platform admin access grant-based.
- Revalidate authorization on every page/data/action boundary; layouts and menus alone are not security.
- Resolve organization slug to internal ID on the server and validate active membership.
- Do not put PII, OTPs, session tokens, payment credentials or private notes in URLs.
- Preserve only safe filters/cursors in query parameters.
- Implement explicit pending/unknown/conflict states for financial and asynchronous workflows.
- Keep subscription billing distinct from rental billing.
- Update API-ROUTES.md, FRONTEND-ARCHITECTURE.md, FRONTEND-STATE-MANAGEMENT.md and role permission documents together when routes or access requirements change.
- If a route or role behavior is undecided, record a decision rather than inventing product policy.
