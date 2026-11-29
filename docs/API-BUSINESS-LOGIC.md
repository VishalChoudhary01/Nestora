# Nestora — API Business Logic and Application Use-Case Specification

**Status:** Proposed backend implementation contract  
**Product:** Nestora  
**API:** Versioned HTTP API under /api/v1  
**Language:** TypeScript strict  
**Backend:** Next.js Route Handlers + modular monolith  
**Database:** PostgreSQL · **ORM:** Prisma  
**Validation:** Zod  
**Authentication:** Custom server-managed sessions  
**Async processing:** Durable queue + separate worker

> This document defines what happens behind Nestora's HTTP routes. It specifies application use cases, authorization, domain validation, repository operations, transaction boundaries, events, retries, and compensation. It is an implementation blueprint, not a claim that these services or routes already exist. The accepted PRD defines product intent, BUSINESS-RULES defines rules, STATE-MACHINES defines transitions, and DATABASE-SCHEMA/DATABASE-CONSTRAINTS define persistence and integrity.

---

# 1. Purpose and architecture contract

Route Handlers are transport adapters. They must not become the place where rental, tenancy, billing, payment, accounting, or permission rules are implemented.

The backend follows these layers:

1. **HTTP transport:** Next.js Route Handlers parse requests, authenticate, validate transport input, invoke a use case, and serialize DTOs.
2. **Application layer:** orchestrates a user/business action, loads required context, invokes domain policies, manages transaction boundaries, and publishes durable events.
3. **Domain layer:** contains state transitions, invariants, calculations, permission decisions, and domain errors. It must not depend on Next.js, Prisma, Redis, or Razorpay SDKs.
4. **Repository/infrastructure layer:** implements persistence interfaces using Prisma, PostgreSQL queries, storage, provider adapters, and queue/outbox dispatch.
5. **Worker layer:** executes durable asynchronous jobs and calls application use cases or domain services without depending on web request state.

Dependency direction:

~~~text
Route Handler
    |
    v
Authentication / Request Context
    |
    v
Zod Transport Validation
    |
    v
Application Use Case
    |
    +----> Authorization Policy
    |
    +----> Domain Rules / State Transition
    |
    +----> Repository Interfaces
    |           |
    |           v
    |        Prisma / PostgreSQL
    |
    +----> Outbox / Idempotency
                |
                v
             Worker
                |
                +----> SMS / Email / Razorpay / Storage
~~~

## 1.1 Non-negotiable implementation rules

- All new application source files use TypeScript strict mode.
- All untrusted input is validated at runtime with Zod. TypeScript alone is not runtime validation.
- Route Handlers do not contain direct Prisma queries for domain operations.
- Domain packages do not import Next.js, React, Prisma Client, Redis clients, or provider SDKs.
- Every organization-owned resource lookup includes server-resolved organization scope.
- Every state transition uses an explicit use case/command; clients cannot PATCH arbitrary status values.
- Financial commands use idempotency, database transactions, concurrency controls, audit, and ledger posting as specified.
- Never keep a database transaction open while making a network request to Razorpay, SMS/email, or object storage.
- External event processing must tolerate duplicates, delays, retries, missing events, and out-of-order delivery.
- Side effects are durable through outbox/jobs; do not rely on fire-and-forget promises.
- Do not expose Prisma records directly. Return explicit response DTOs.
- Do not silently invent any product decision marked unresolved in PRD/BUSINESS-RULES/STATE-MACHINES.

# 2. Application module boundaries

| Module | Owns | Must not own |
|---|---|---|
| Identity | Users, credentials, sessions, verification challenges | Workspace roles, tenancy identity |
| Organizations | Workspaces, primary owner, memberships, invitations, transfers | Platform admin grants |
| Access Control | Permission catalogue, role grants, policy decisions, property assignments | User authentication/session verification |
| Platform Administration | Platform grants, support access, moderation, suspension | Owner rent books unless specifically authorized and audited |
| Properties | Property, building, floor, unit, amenities, media metadata | Public listing review rules, tenancy history |
| Marketplace | Listings, search publication state, applications, viewings, reports | Source-of-truth property inventory or tenancy activation |
| Tenants | Tenant profiles, identity/account linking, tenant documents | Organization staff memberships |
| Tenancy | Occupancy periods, occupants, move-in/out, lifecycle | Rent calculation implementation |
| Agreements | Agreement metadata, versions, signing evidence | Identity proof or payment collection |
| Billing | Rent schedules, versions, invoice calculation and issue | Payment gateway execution |
| Payments | Attempts, confirmed payments, allocations, refunds, webhooks, settlements | SaaS subscription entitlement |
| Accounting | Accounts, journals, balancing, reversals, reconciliation | Provider checkout UI |
| Deposits | Deposit obligations and movements | Rental income |
| Expenses | Expense records and approvals | Rent invoices unless explicitly converted through billing policy |
| Maintenance | Requests, assignment, comments, attachments | Property/unit availability without explicit inventory command |
| Notifications | Notification intent and delivery status | Primary business transaction success |
| Reporting | Read models and aggregates | Mutating authoritative source records |
| Subscriptions | Nestora plans, entitlements, subscription invoices/payments | Tenant rent billing |

A module may expose application use cases through a small public interface. Other modules must not import its private repository implementation or mutate its tables directly.

# 3. Request execution pipeline

Every protected mutation should follow this sequence:

1. Generate or validate request ID.
2. Parse method, route parameters, headers, and body with bounded size.
3. Resolve session from HttpOnly cookie.
4. Reject revoked, expired, suspended, or invalid session.
5. Resolve authenticated user and security principal.
6. Resolve active organization membership when the route is organization-scoped.
7. Validate requested resource belongs to that organization.
8. Evaluate permission and property assignment policy.
9. Parse body/query/params using the route's Zod schema.
10. Validate idempotency key for retryable mutations.
11. Invoke exactly one application use case.
12. Use transaction and concurrency guard inside the use case.
13. Commit state, audit/event/outbox atomically where required.
14. Map domain errors to stable API error codes.
15. Serialize an explicit DTO.
16. Emit structured metrics/logs with request ID and safe correlation metadata.

Validation may occur before or after authentication according to information-disclosure policy, but protected resource existence must not be leaked to unauthorized principals. For most protected routes, authenticate and authorize scope before returning resource-specific validation details.

## 3.1 Request context

A trusted server-created request context may look conceptually like:

~~~ts
type RequestActor =
  | { kind: "user"; userId: string }
  | { kind: "organization_member"; userId: string; organizationId: string; memberId: string }
  | { kind: "tenant"; userId: string; organizationId: string; tenantProfileId: string }
  | { kind: "platform_admin"; userId: string; grantId: string; roleKey: string }
  | { kind: "system"; service: string; jobId?: string };

interface RequestContext {
  requestId: string;
  actor: RequestActor;
  sessionId?: string;
  activeOrganizationId?: string;
  ipAddress?: string;
  userAgent?: string;
  occurredAt: Date;
}
~~~

This is illustrative. The actual implementation must use discriminated unions and constructors that cannot be called with untrusted browser claims. A client-supplied role, actor kind, member ID, or organization ID is never authoritative.

## 3.2 Organization context

- Resolve organization membership from the session user and requested workspace selector.
- Check organization status and membership status.
- Check action permission.
- When a resource belongs to a property, resolve its property and check property assignment.
- Scope repository queries using both organizationId and resource ID.
- Return a consistent not-found/forbidden policy that avoids cross-organization existence disclosure.
- Re-evaluate authorization at mutation time, not just when a page is loaded.

## 3.3 Tenant context

Tenant self-service must resolve:
- authenticated user;
- verified linked tenant profile;
- organization/tenancy relationship;
- requested resource link to that tenancy;
- operation-specific tenant permission/policy.

Do not treat possession of a tenancy ID as authorization. Co-occupants do not automatically see another occupant's private identity documents or payment records.

## 3.4 Platform context

Platform Super Admin/Admin/Support/Finance Operations use a separate platform grant and permission policy. A platform role must not be converted into organization membership. Support access, if approved, is case-scoped, time-limited and audited.

# 4. Command, query, repository, and transaction patterns

## 4.1 Commands and queries

Commands change durable state:
- create workspace;
- invite member;
- publish listing;
- activate tenancy;
- issue invoice;
- record offline payment;
- create payment attempt;
- process verified webhook;
- request refund;
- settle deposit.

Queries read state:
- list properties;
- search listings;
- read tenant invoice;
- view payment history;
- calculate occupancy report.

Queries may use optimized read models, but must still enforce resource authorization. A read model is never permission to mutate source records.

## 4.2 Repository contract

Application use cases depend on interfaces, not Prisma Client directly.

~~~ts
interface PropertyRepository {
  findById(input: {
    organizationId: string;
    propertyId: string;
  }): Promise<PropertyRecord | null>;

  create(input: CreatePropertyRecord): Promise<PropertyRecord>;
}
~~~

Use organization-scoped methods for organization-owned records. Avoid unscoped methods such as findById(id) unless the repository method is internal and the scope has already been proven. Repository results should be domain/persistence records mapped to application DTOs; do not return Prisma model objects across module boundaries.

## 4.3 Transaction policy

Use one database transaction for same-database facts that must commit together.

Examples:
- workspace + primary owner membership + audit;
- ownership transfer + member role update + audit;
- tenancy activation + status history + required schedule linkage + outbox;
- invoice number allocation + invoice + items + audit/outbox;
- offline payment + allocations + ledger + audit/outbox;
- verified payment event + payment + allocations + ledger + outbox;
- refund success + accounting compensation + audit;
- deposit transaction + balance projection + ledger.

Do not put network calls inside transactions. For gateway/SMS/email/storage interactions, persist intent, commit, call external service, then persist verified result in another transaction.

## 4.4 Transaction retry

Retry only recognized transient database errors such as serialization failures/deadlocks, with:
- a bounded retry count;
- jitter/backoff;
- same idempotency identity;
- no duplicate external call inside the retry loop;
- structured logging.

Do not retry validation, authorization, insufficient balance, illegal state transition, or uniqueness conflicts as if they were transient.

# 5. Idempotency and concurrency contract

## 5.1 Required idempotency

Use idempotency for:
- workspace creation where client retry might duplicate;
- invitation acceptance;
- listing publication transition where repeated command matters;
- tenancy activation;
- invoice generation/issue;
- offline payment recording;
- gateway order/payment attempts;
- payment webhook processing;
- allocations;
- refunds;
- deposit movements;
- ledger posting;
- export/job creation where duplicate cost or disclosure is harmful.

A stable key is scoped by actor/organization/domain operation. Store request hash and result reference.

Behavior:
- Same key + same semantic request: return the original result (or stable in-progress status).
- Same key + different semantic request: conflict.
- Concurrent same-key calls: one execution claims the key; others observe in-progress/completed state.
- An idempotency record must not be marked completed before the business transaction commits.
- Retention must exceed the maximum retry/reconciliation window for the operation.

## 5.2 Concurrency controls

Use database enforcement for critical invariants:
- unique normalized phone/email;
- one active membership key;
- one primary owner membership;
- no overlapping exclusive tenancy intervals;
- no overlapping effective schedule versions;
- unique invoice billing key;
- unique provider event;
- allocation ceilings;
- refund/deposit ceilings;
- balanced ledger.

Use row locks or appropriate isolation for multi-row aggregate limits. Two concurrent payment allocations must not both spend the same remaining balance. Two tenancy activations must not overlap. Client-side button disabling is not a concurrency control.

# 6. Error and result handling

Application use cases return typed success/failure outcomes or throw typed domain/application errors that are mapped once at the transport boundary.

Suggested error categories:

| Category | Example codes | HTTP mapping |
|---|---|---:|
| Input | VALIDATION_ERROR, INVALID_PHONE, INVALID_AMOUNT | 400 or 422 per contract |
| Authentication | UNAUTHENTICATED, SESSION_EXPIRED, ACCOUNT_SUSPENDED | 401 |
| Authorization | FORBIDDEN, PROPERTY_ACCESS_DENIED | 403 or non-disclosing 404 |
| Resource | RESOURCE_NOT_FOUND | 404 |
| Conflict | DUPLICATE_PHONE, INVALID_STATE_TRANSITION, TENANCY_OVERLAP, IDEMPOTENCY_CONFLICT | 409 |
| Preconditions | VERIFICATION_REQUIRED, AGREEMENT_REQUIRED, PAYMENT_CONFIRMATION_REQUIRED | 412 or 409 by contract |
| Rate limit | RATE_LIMITED, OTP_COOLDOWN | 429 |
| External dependency | OTP_PROVIDER_UNAVAILABLE, PAYMENT_PROVIDER_UNAVAILABLE | 502/503/504 |
| Internal | INTERNAL_ERROR | 500 |

Error messages must not reveal phone/email existence, private resource existence, provider secrets, raw SQL, stack traces, or sensitive payloads. Include requestId and stable code. Validation details should identify safe field paths only.

# 7. Identity and authentication use cases

## 7.1 Register account

Input: name, normalized email, required mobile, password, terms/consent evidence where required.

Flow:
1. Validate Zod schema, password policy and phone formatting.
2. Normalize email and phone.
3. Apply registration abuse/rate limits.
4. Check existing verified identity and pending reservation policy.
5. Hash password using Argon2id.
6. Create pending user/credential and phone challenge (or pending registration record) in a transaction.
7. Persist OTP delivery outbox job; do not call SMS provider while holding the transaction.
8. Commit.
9. Worker sends SMS and updates delivery outcome without exposing OTP.
10. Return generic pending verification response.

Rules:
- Registration without mobile is rejected.
- Duplicate verified phone/email must not create a second account.
- A provider timeout is delivery-unknown, not proof that no SMS was sent.
- Repeating registration with same idempotency identity must not create duplicate pending users/challenges.
- Pending registration has no owner/workspace privileges.

## 7.2 Verify phone

1. Resolve challenge by safe challenge ID/destination and purpose.
2. Lock or atomically consume challenge.
3. Check not consumed, not expired, not superseded, not locked.
4. Compare code hash/provider verification result in constant-time/provider-safe manner.
5. Increment failed attempts under transaction-safe controls; lock when threshold reached.
6. Mark challenge consumed and user phone_verified_at/status in one transaction.
7. Create session only after required verification policy passes.
8. Queue welcome/next-step notification through outbox.

A valid challenge cannot be consumed twice. Verification must be bound to destination and purpose.

## 7.3 Resend OTP

- Apply per-phone, per-account, per-IP/device and provider-level rate limits.
- Invalidate/rotate prior active challenge according to accepted policy.
- Persist new challenge and send job transactionally.
- Do not extend old challenge expiry silently.
- Do not disclose whether an account exists.
- Return stable cooldown/retry-after metadata.

## 7.4 Login/logout/session management

Login:
1. Normalize identifier.
2. Rate-limit and evaluate abuse signals.
3. Fetch account/credential without leaking existence.
4. Verify Argon2id hash.
5. Check account status and required verification.
6. Create opaque random session token; persist only token hash.
7. Set HttpOnly Secure SameSite cookie per environment/policy.
8. Rotate session ID at login; return safe profile DTO.

Logout revokes current session. Logout-all revokes all user sessions. Password reset consumes a single-use reset token, updates hash, and revokes appropriate sessions. Session status is checked server-side on protected requests.

## 7.5 Change phone/email and recover account

- Verify new destination before replacing current verified contact.
- Require re-authentication or step-up for sensitive changes.
- Notify old verified channel when safe and policy requires.
- Revoke sessions or rotate credentials when compromise is suspected.
- Account recovery cannot use unverified matching contact data alone.
- Identity merge is a separate audited process.

**Decision required:** Email mandatory verification, OTP provider/TTL/length/retry caps, account recovery policy, and whether new phone verification invalidates old number immediately or after confirmation.

# 8. Organization and access-control use cases

## 8.1 Create workspace

Input: workspace name, optional business profile/preferences.

Use case:
1. Require active verified user.
2. Normalize/validate slug and settings.
3. Begin transaction.
4. Create organization in provisioning state.
5. Create active organization membership for creator.
6. Grant dedicated primary-owner role/owner designation.
7. Establish primary-owner relation/invariant.
8. Write audit and outbox.
9. Move organization to active inside transaction only when required records exist.
10. Commit and return workspace DTO.

If any step fails, no orphan organization without owner may remain.

## 8.2 Switch/list workspace

List only active memberships. On switch, verify membership and organization status server-side, then issue/return active context. A client active-workspace selection is only a selector, not proof of access.

## 8.3 Invite member

1. Require organization member with team-invite permission.
2. Validate recipient and role permission boundary.
3. Confirm inviter cannot grant permissions above their own grant ceiling.
4. Create hashed single-use invitation with expiry and intended role.
5. Queue delivery.
6. Acceptance requires authenticated identity matching recipient policy.
7. In one transaction activate membership, assign permitted role/property scope, consume invitation, and audit.
8. Duplicate/revoked/expired invite cannot be accepted.

## 8.4 Change roles and property assignment

- Check actor's role-management permission and grant ceiling.
- Never allow custom role to include protected platform permission.
- Ensure member is active in same organization.
- Ensure property belongs to organization.
- Write new grant/revoke history; do not overwrite historical actors.
- Re-evaluate permissions on every request so revocation is effective promptly.
- Removing/revoking primary owner is forbidden until transfer is complete.

## 8.5 Transfer ownership

1. Create transfer request with current and proposed owner.
2. Verify current owner, proposed user, membership and acceptance.
3. Apply step-up/dual approval if configured.
4. Transactionally lock organization and involved memberships.
5. Update owner reference, owner role designation, former owner role, transfer status, and audit.
6. Validate one active primary owner before commit.
7. Send notifications after commit.

If transaction fails, original owner remains owner. No partial role/owner update.

## 8.6 Platform admin operations

- Authenticate platform grant separately from workspace role.
- Require platform permission, MFA/step-up, and active grant.
- Support access requires case, reason, scope, expiry, and audit.
- Moderation actions affect listing visibility or platform status, not owner financial source records.
- Suspension is reversible status control; it must not delete history.
- Platform Admin cannot create/promote Super Admin unless a separately approved governance path allows it.

# 9. Property inventory use cases

## 9.1 Create/update/archive property

Create:
- Validate property details and organization preference.
- Authorize property.create.
- Normalize address fields and validate country/state/PIN rules according to locale.
- Persist property and audit in transaction.
- Queue search/geocode/notification only through outbox if enabled.

Update:
- Load by organizationId + propertyId.
- Check permission and optimistic version.
- Validate immutable/controlled fields and normalize.
- Update allowed fields and audit change.
- Do not change unit tenancy or published listing implicitly.

Archive:
- Verify no product rule blocks archive.
- Preserve units and historical records.
- Decide whether active listings must pause and whether active tenancies allow archive; perform explicit listing transitions if needed.
- Do not cascade-delete.

## 9.2 Create/update rental unit

- Ensure property belongs to organization.
- If building/floor provided, ensure both belong to same property and organization.
- Normalize unit identifier and enforce unique unit number.
- Validate area/bedroom/bathroom/rent values and currency.
- Keep record lifecycle and operational availability separate.
- Do not manually set authoritative occupancy; derive it from tenancy date intervals.
- Updates that change listing-visible fields enqueue index refresh after commit.

## 9.3 Media upload

1. Authorize upload against parent property/unit and operation.
2. Create upload intent with allowed MIME, size, target, and expiry.
3. Issue short-lived signed upload URL or use controlled upload endpoint.
4. Verify uploaded object metadata, file signature/scanning policy and ownership.
5. Mark media ready and attach to parent transactionally.
6. Publish to public listing only through listing publication policy.
7. Private documents use separate access policies and buckets/prefixes.

An orphan object is cleaned by a bounded cleanup job; database reference must not point to an unverified upload.

# 10. Marketplace use cases

## 10.1 Create listing draft

- Require listing.create and unit/property scope.
- Confirm unit belongs to organization.
- Copy/validate public display facts from inventory; avoid copying private fields.
- Store listing as draft.
- Create audit event.
- No search visibility until publish succeeds.

## 10.2 Publish listing

Use case must re-check all mutable facts inside transaction:
- organization active and publication allowed;
- property and unit active;
- unit operationally eligible;
- occupancy/tenancy does not conflict with advertised availability;
- rent/currency and minimum public content valid;
- media are verified and marked public;
- no conflicting active listing under approved one-per-unit policy.

Then:
- transition listing draft/paused/unpublished → published;
- write published timestamp and audit;
- write outbox event for search indexing/cache invalidation/notification;
- commit.

Search indexing failure does not rollback the DB publication. Retry index job; public detail endpoint still checks canonical publication state.

## 10.3 Unpublish/pause/archive listing

- Require listing.manage or higher permission.
- Validate allowed transition and reason.
- Change listing state and audit in transaction.
- Outbox removes from active search.
- Preserve applications, viewings, unit, tenancy and financial history.
- Do not delete inventory.

## 10.4 Public listing search/detail

- Query only published, eligible listings.
- Use allow-listed public DTO; never include organization/member/tenant private fields.
- Apply rate limits, page size limits, filter allow-lists and anti-scraping controls.
- Re-check source record on detail and before application; search index may lag.
- Return stable not-found behavior for hidden/unpublished listings.

## 10.5 Save listing

- Require authenticated user according to product rule.
- Insert unique user/listing row idempotently.
- Saving does not reserve a unit or guarantee current availability.
- Remove saved state through idempotent delete/soft state as appropriate.

## 10.6 Submit application

- Validate listing is currently published and eligible.
- Apply guest/account policy and verify applicant contact according to selected policy.
- Validate required answers/consent and file policy.
- Deduplicate using idempotency plus approved duplicate application rule.
- Persist application and submitted status history.
- Notify owner/staff asynchronously.
- If listing becomes unavailable during request, re-check in transaction and return conflict.
- Never create tenancy or invoice during application submission.

## 10.7 Review application

- Require application.review permission and property assignment.
- Load application scoped to organization/listing.
- Validate transition according to STATE-MACHINES.
- Record reviewer, reason, status history, and internal notes separately from applicant-visible content.
- Notify applicant after commit.
- Approval does not activate tenancy or reserve unit unless a separately approved hold model exists.

## 10.8 Viewing request/schedule

- Validate listing/application and actor relationship.
- Create requested/proposed schedule.
- Confirm only after slot and assigned staff availability checks.
- Prevent overlapping confirmed bookings according to scheduling policy.
- Cancellation/no-show records actor and reason.
- Notifications are outbox jobs.
- Viewing completion does not approve an application or activate tenancy.

# 11. Tenant and tenancy use cases

## 11.1 Create tenant profile

- Require tenant.create or tenancy.manage permission.
- Validate minimum information and organization scope.
- Check possible duplicates using verified contact; do not auto-merge ambiguous candidates.
- Create profile with unverified/pending status as appropriate.
- Create audit record.
- Keep user account link null until proof of control.

## 11.2 Link tenant profile to login account

- Require authorized staff workflow or verified tenant claim.
- Verify destination control and identity-link policy.
- Check profile belongs to the organization.
- Ensure the target user does not already have another linked tenant profile if uniqueness policy says one per organization.
- Transactionally set link and consume invitation/claim token.
- Audit link actor and verification evidence reference.
- Notify relevant parties.
- Never link by name or unverified phone/email match.

## 11.3 Create tenancy draft

- Require tenancy.create and property scope.
- Verify rental unit and primary tenant profile belong to same organization.
- Validate dates, rent terms, occupants, agreement prerequisites and availability.
- Create draft only. Draft does not occupy unit, create rent debt or automatically publish/unpublish a listing.
- Store intended terms snapshot or references to versioned schedule/agreement drafts.

## 11.4 Activate tenancy

Activation is a high-integrity command.

Preconditions:
- actor has tenancy.activate permission and property assignment;
- organization and unit are active;
- tenant profile belongs to organization and is eligible;
- dates are valid;
- no overlapping exclusive tenancy exists;
- required approval/agreement/verification/deposit prerequisites are satisfied per approved policy;
- rent schedule is valid/effective;
- listing/hold state is reconciled where applicable.

Transaction:
1. Lock or rely on PostgreSQL exclusion constraint for unit occupancy.
2. Re-read tenancy and all mutable guards.
3. Transition pending_approval → active.
4. Set activation/move-in facts.
5. Activate rent schedule according to effective date.
6. Update unit occupancy projection if one exists (derived source remains tenancy).
7. Transition or queue listing pause/unpublish according to policy.
8. Write status history, audit and outbox events.
9. Commit.

Failure:
- If overlap constraint fails, return TENANCY_OVERLAP conflict.
- If another guard fails, leave tenancy unchanged.
- Notification/search failure after commit retries independently.
- No invoice is generated unless billing schedule and period policy require it.

## 11.5 Move-in, renewal, notice and move-out

Move-in:
- Record actual move-in timestamp/date and condition/inspection data if supported.
- Do not rewrite tenancy start date without amendment/audit.
- Notify relevant parties.

Renewal:
- Create a new term/version or linked tenancy according to approved legal/product policy.
- Preserve previous dates and executed agreements.
- Create new rent schedule version with effective date.
- Do not mutate prior invoices.

Notice:
- Validate actor and notice policy, record effective date/reason, schedule final billing/deposit tasks.
- Withdrawal requires explicit allowed transition and audit.

Move-out:
- Verify actor and tenancy state; record actual end date, reason, inspection/keys/handover facts as product scope allows.
- Close occupancy interval under approved date semantics.
- End or close future rent schedule versions.
- Prevent future recurring invoices beyond the eligible period.
- Create final bill/credit/deposit settlement intents according to policy.
- Update unit availability by considering maintenance, future tenancy/hold and owner settings.
- Pause/unpublish any listing that no longer matches availability.
- Preserve agreements, invoices, payments, occupants and audit history.
- Notifications and statement generation are asynchronous.

**Decision required:** Activation prerequisites, tenancy date boundaries, renewal representation, proration, early termination penalties, notice period and final bill policy.

# 12. Agreement use cases

- Create draft agreement metadata tied to a tenancy.
- Generate/upload document through private storage workflow.
- Issue for signature using the selected signing method.
- Record each signer and evidence reference.
- Mark executed only when required signatures/evidence are verified.
- Executed versions are immutable.
- Amendment or renewal creates a new version and supersedes prior version only through explicit transition.
- Termination records reference effective legal/business event.
- Document access always re-checks tenant/member relationship and resource scope.
- Uploading a file never automatically marks it executed.

# 13. Rent schedule and invoice use cases

## 13.1 Create/version rent schedule

- Require billing.manage and property scope.
- Verify tenancy is eligible and organization matches.
- Validate exact decimal amount, currency, billing frequency/day, due rule, grace period and effective date.
- Check no conflicting effective period.
- Create new version; never overwrite prior version.
- Future invoices resolve the version effective for their billing period.
- Schedule change does not mutate issued invoices.
- Write audit and outbox schedule refresh event.

## 13.2 Generate recurring invoices

Run through durable worker, not a request timer.

For each due tenancy:
1. Determine organization-local billing period using its timezone and approved calendar rules.
2. Load active tenancy and schedule version effective for the period.
3. Check eligibility, start/end dates, pause/cancel state and any approved free/hold rules.
4. Calculate amount using exact decimal policy and deterministic rounding.
5. Create server-generated billing key from organization, tenancy, schedule version, invoice type and period.
6. Begin DB transaction.
7. Claim idempotency/billing key.
8. Lock sequence row and allocate invoice number.
9. Insert invoice draft and item snapshots.
10. Validate totals and due date.
11. Transition draft → issued if issue rules pass.
12. Write audit and outbox invoice-issued event.
13. Commit.
14. Deliver notifications/documents asynchronously.

Failure behavior:
- Duplicate job returns existing invoice result.
- Unique billing key prevents duplicate invoice under concurrency.
- Serialization/deadlock can retry with same key.
- Invalid schedule goes to an operator-visible exception queue; do not issue a zero/guessed invoice.
- Worker downtime triggers bounded catch-up based on persisted billing periods, not duplicate generation.
- Notification failure does not undo issued invoice.

## 13.3 Issue manual invoice/adjustment

- Require invoice.issue permission and property scope.
- Validate items, totals, dates, currency and references.
- Snapshot all calculation inputs.
- Freeze invoice items once issued.
- Post accounting entries only when accounting policy says the invoice is a posted financial event.
- Corrections after issue use credit note, void/cancel policy, or new adjustment document.
- Never silently PATCH an issued total.

## 13.4 Invoice balance query

Compute or read a rebuildable projection from:
- issued invoice total;
- active payment allocations;
- approved credit notes;
- permitted write-offs/adjustments;
- reversals and refunds according to explicit allocation policy.

Overdue is derived from due date, organization's current business date, and positive outstanding balance. Do not set overdue merely because a worker ran. Keep document status separate from settlement status.

# 14. Payment and accounting use cases

Payment workflows have the highest reliability requirements. The application must separate:
1. payment attempt/order;
2. verified collection/payment;
3. payment allocations;
4. refund;
5. gateway settlement;
6. accounting journal;
7. notification/receipt delivery.

A browser callback is not provider proof. A database rollback cannot reverse an external payment.

## 14.1 Create online payment attempt/order

Input should identify invoice(s) or intended billable balance. Do not trust client amount/currency.

Flow:
1. Authenticate tenant and resolve own tenancy/invoice access.
2. Validate idempotency key and request hash.
3. Load canonical invoice balance and currency.
4. Validate amount is positive and not above permitted payable amount; apply approved split/multi-invoice policy.
5. Begin short DB transaction.
6. Insert payment_attempt with internal ID, amount, currency, provider, request hash, idempotency and state order_creation_pending.
7. Persist provider-order creation command/outbox or a durable work item.
8. Commit.
9. Worker/application adapter calls provider outside DB transaction with internal attempt reference.
10. Persist provider order ID and order_created/awaiting_customer on verified response.
11. If response times out ambiguously, set outcome_unknown and schedule provider lookup/reconciliation; do not create another attempt automatically.
12. Return attempt/order DTO to client when ready, or a stable processing response if asynchronous creation is used.

Provider adapter must isolate Razorpay SDK types. Domain uses stable internal result:
- accepted with provider order/reference;
- definitive rejection with safe code;
- outcome unknown with correlation/reference.

## 14.2 Customer checkout completion

- Client receives checkout configuration/reference only; no secret key.
- Client callback may display “processing” and poll a safe status endpoint.
- Never mark payment successful from a client callback.
- Do not allow tenant to change amount, currency, owner, invoice, or provider order reference in the callback.
- If customer closes browser, webhook/status reconciliation continues.

## 14.3 Verify and process payment webhook

HTTP webhook route:
1. Preserve exact raw request bytes as required by provider signature scheme.
2. Verify signature using correct environment secret before parsing trusted event fields.
3. Validate provider account/merchant identity.
4. Extract provider event ID/type/reference/amount/currency.
5. Insert durable inbox event with unique provider/account/event ID.
6. Acknowledge duplicate event safely without repeating side effects.
7. Enqueue/process event idempotently.
8. Worker loads associated payment attempt and checks provider order/payment references, expected amount/currency, merchant account, and allowed transition.
9. If event ordering is ambiguous, query canonical provider state; do not trust event arrival order alone.
10. In one transaction:
    - lock attempt and relevant invoices;
    - mark capture result only from verified canonical provider evidence;
    - create one canonical payment for provider capture;
    - allocate according to approved allocation plan;
    - ensure neither payment nor invoice is over-allocated;
    - post balanced ledger transaction;
    - persist event processed state;
    - write audit and outbox receipt event.
11. Commit.
12. Receipt/notification and reconciliation jobs run after commit.

Failure:
- Invalid signature: no financial mutation, record safe security/metric event, return provider-appropriate rejection.
- Duplicate event: no-op and acknowledge according to provider contract.
- Unknown attempt: retain event for investigation; never create an unlinked payment from untrusted data.
- Amount/currency mismatch: quarantine for manual review; do not allocate.
- DB transaction failure: durable event remains unprocessed/retryable; idempotent retry.
- Provider says captured but allocation is impossible because invoice was paid separately: preserve capture; keep unallocated/suspense balance or exception per approved policy. Never discard money or over-settle the invoice.
- Receipt failure: retry independently; payment remains successful.

## 14.4 Poll provider status / reconcile unknown outcome

- Use same provider order/attempt reference.
- Query provider status outside database transaction.
- Authenticate provider response through adapter credentials/TLS and validate merchant, amount, currency and references.
- Apply only allowed monotonic/verified state transition.
- Never downgrade captured to failed because a stale event arrives later.
- If still pending/unknown, retain state and schedule bounded retry.
- If status cannot be established within policy threshold, move to manual_review and alert operations.
- Do not ask user to pay again until original attempt is resolved or safely closed under provider evidence.

## 14.5 Allocate payment

- Only confirmed/captured eligible payment can be allocated.
- Use transaction with row locks in deterministic order (payment then invoice IDs sorted).
- Recompute available payment amount and invoice outstanding balance under lock.
- Validate same organization and currency.
- Insert allocation and required ledger effect.
- Enforce allocation sums not above payment amount or invoice outstanding (except a separately approved credit/overpayment model).
- Idempotency prevents duplicate allocation.
- If a transaction fails, no partial allocation/ledger update commits.

## 14.6 Record and confirm offline payment

Record:
- Require payment.record_offline and property scope.
- Validate tenant, tenancy, invoice(s), currency, amount, date, method, external reference.
- Store submitted_by actor.
- Depending on policy, either create pending_confirmation or immediately confirmed by an authorized owner.
- Duplicate reference warning and idempotency check.
- If pending, no invoice settlement/ledger income until confirmed.

Confirm:
- Require payment.confirm or owner permission.
- Apply separation-of-duties/threshold policy if configured.
- Lock payment and invoice rows.
- Validate payment data and balances.
- Mark confirmed, create allocations, post journal, audit and outbox in one transaction.
- Receipt job follows commit.

Rejected manual payment remains auditable and creates no confirmed collection. Correction of confirmed record uses reversal/adjustment.

## 14.7 Refund request and processing

Request:
1. Require refund.request permission; verify original payment and refundable balance.
2. Validate amount/currency/reason and idempotency.
3. Lock original payment.
4. Include successful refunds and in-flight refund reservations in available refundable calculation.
5. Create refund request/reservation and audit.
6. Commit.

Approval:
- Apply configured approval matrix; requester must not bypass their own required approval.
- Record approver/reason.
- If rejected, release reservation under transaction and retain history.

Provider submission:
- Call provider outside DB transaction using stable refund idempotency/reference.
- On definitive acceptance, persist submitted provider reference.
- On timeout, set outcome_unknown and query same refund identity.
- Do not blindly submit a second refund.

Success:
- Verify provider webhook/status.
- Transactionally mark success, apply allocation/accounting correction policy, post balanced reversal/compensating journal, release reservation, audit/outbox.
- Notify after commit.

Failure:
- Definitive provider failure releases reservation after transaction and remains visible.
- Unknown outcome remains reserved until reconciled; otherwise concurrent refunds could exceed refundable amount.

## 14.8 Gateway settlement reconciliation

- Import provider settlement report via authenticated, validated file/API.
- Create reconciliation batch and source items.
- Match by provider references, amount, currency and date under tolerance policy.
- Record gross, fees, tax on fees, net settlement and bank reference separately.
- Unmatched/mismatched items enter an exception queue.
- Never change captured payment amount to force settlement totals.
- Reconciliation resolution requires actor, evidence, reason and journal adjustment if needed.

## 14.9 Ledger posting

- Domain command creates draft journal with source identity.
- Validate organization/account/currency and required dimensions.
- Insert debit/credit lines.
- Validate total debit equals total credit for each currency.
- Post through a controlled transaction/DB mechanism.
- Idempotency prevents duplicate source posting.
- Posted journal is immutable.
- Correction creates a balanced reversing journal linked to the original.
- A journal cannot be posted by a browser-supplied total or generic amount.

# 15. Deposit use cases

Create deposit obligation with tenancy terms. Record receipt as a separate deposit transaction; do not treat it as rent income.

Move-out settlement:
1. Require deposit.manage and tenancy scope.
2. Start settlement record.
3. Load deposit transaction history and calculate held balance.
4. Record proposed deductions with reasons/evidence and approval if needed.
5. Validate deductions do not exceed held funds.
6. Request refund for remaining amount or record separate partial refund transactions.
7. Verify external refund when a gateway/provider is used.
8. Post appropriate liability/accounting movements.
9. Close only when all expected receipts, deductions, disputes and refunds are resolved.
10. Preserve all original transactions.

Deposit status may be a projection; transaction history is authoritative. No automatic forfeiture or deduction without approved policy.

# 16. Expense and maintenance use cases

## 16.1 Expense

- Require expense.create and property assignment.
- Validate category/property/unit organization consistency, amount/currency, incurred date and evidence.
- Save draft or submitted according to approval policy.
- Approval checks actor scope and any self-approval restrictions.
- Mark paid only with valid payment/evidence workflow.
- Corrections to posted expense use reversal/adjustment.
- Reports distinguish incurred date from paid date.

## 16.2 Maintenance

- Tenant request verifies linked tenant/tenancy and unit relationship.
- Staff create/update requires maintenance.manage and property assignment.
- Assignment only to active staff with relevant property scope.
- Status transitions go through state machine; internal notes separate from tenant-visible comments.
- Mark unit unavailable only through explicit inventory availability command, not implicit side effect of opening a maintenance ticket.
- Attachments stay private and access-checked.
- Notifications are outbox jobs; failure cannot undo maintenance request.

# 17. Notifications and background jobs

## 17.1 Outbox pattern

For a business event:
1. In the same transaction as the domain write, insert outbox event.
2. Commit.
3. Dispatcher claims unpublished events with lock/lease.
4. Publish to durable queue or process safely.
5. Mark published after broker acknowledgement.
6. Worker processes idempotently.
7. Retry transient failures with bounded exponential backoff + jitter.
8. Dead-letter terminal/permanently failing jobs.
9. Support operator replay with original correlation and audit.

Outbox event payloads contain stable IDs and minimal data. Worker re-loads authorized source records; do not serialize credentials or unnecessary PII.

## 17.2 Worker job contract

Every job includes:
- stable job/event ID;
- job type and version;
- aggregate/resource ID;
- organization ID when scoped;
- created/occurred timestamp;
- idempotency/deduplication key;
- retry metadata;
- correlation/request ID.

Processors must handle duplicate jobs, worker crash, lease expiry, partial side-effect failure and poison messages.

## 17.3 Core jobs

| Job | Trigger | Idempotency key concept |
|---|---|---|
| Send phone OTP | Verification challenge created | challenge ID + delivery channel |
| Send invitation | Invitation created/resend | invitation ID + version |
| Index listing | Listing published/changed | listing ID + publication version |
| Generate invoice | Billing schedule tick/catch-up | organization + tenancy + schedule + billing period |
| Send invoice notice | Invoice issued | invoice ID + template/channel |
| Payment status reconcile | Unknown/pending attempt | payment attempt ID + check sequence/window |
| Process provider webhook | Verified inbox event | provider + account + event ID |
| Send receipt | Payment confirmed | payment ID + receipt version |
| Process refund | Refund approved | refund ID |
| Reconcile settlement | Settlement file/event received | provider + settlement ID |
| Agreement reminder | Date-based schedule | agreement version + reminder type |
| Send maintenance update | Request transition | request ID + transition event ID |
| Cleanup abandoned upload | Upload expiry | upload intent ID |
| Export report | Export requested | actor + export request ID |

## 17.4 Failure classification

- Retryable: network timeout, temporary provider unavailability, rate limit with retry-after, transient database contention, storage 5xx.
- Non-retryable: invalid input, permission denied, unsupported transition, malformed provider event, invalid signature.
- Reconciliation/manual review: ambiguous payment/refund outcome, amount mismatch, unknown provider reference, repeated settlement discrepancy.
- Worker jobs must not retry forever; define max attempts, dead-letter and alert.

# 18. Read use cases and reporting

- Use scoped repositories for workspace reports.
- Tenant reports resolve tenant identity and tenancy first.
- Platform reports require platform permission and audit.
- Dashboard totals are derived/read models, not independent business truth.
- Define report date basis: invoice issue date, due date, payment received/captured date, gateway settlement date, expense incurred date, or paid date.
- Reports that join large operational tables may use materialized/read models; refresh asynchronously and label freshness where material.
- Export generation is an asynchronous job; authorize at creation and download time, use short-lived private links, and audit access.
- Exports must not include fields beyond requested permission scope.

# 19. Route Handler responsibilities

Route Handler may:
- parse URL params/query/body;
- enforce body size/content type;
- resolve request ID;
- call authentication/context factory;
- call reusable policy enforcement;
- validate Zod DTO;
- parse idempotency header;
- invoke one use case;
- map result/error to HTTP response;
- set session/CSRF-related headers;
- serialize safe DTO.

Route Handler must not:
- contain multi-step business workflows;
- calculate authoritative rent/payment totals ad hoc;
- write payment status from browser callback;
- update arbitrary status fields;
- call Prisma directly for complex business actions;
- make irreversible external calls inside DB transaction;
- enqueue only in memory after committing critical records;
- leak full database models or provider payloads.

# 20. Suggested use-case and module file structure

~~~text
packages/domain/
  identity/
    application/
      register-account.ts
      verify-phone.ts
      resend-phone-challenge.ts
      authenticate-user.ts
      revoke-session.ts
      request-password-reset.ts
      reset-password.ts
    domain/
      identity-policy.ts
      verification-rules.ts
      identity-errors.ts
    ports/
      user-repository.ts
      session-repository.ts
      verification-provider.ts
    infrastructure/
      prisma-user-repository.ts
      argon2-password-hasher.ts
      sms-verification-adapter.ts

  organizations/
    application/
      create-workspace.ts
      invite-member.ts
      accept-invitation.ts
      transfer-owner.ts
    domain/
      organization-policy.ts
      membership-policy.ts
    ports/
      organization-repository.ts
      invitation-delivery.ts

  payments/
    application/
      create-payment-attempt.ts
      process-payment-webhook.ts
      reconcile-payment-attempt.ts
      record-offline-payment.ts
      confirm-offline-payment.ts
      allocate-payment.ts
      request-refund.ts
      process-refund-result.ts
    domain/
      payment-state-machine.ts
      allocation-policy.ts
      refund-policy.ts
      payment-errors.ts
    ports/
      payment-repository.ts
      payment-gateway.ts
      ledger-poster.ts
      event-inbox.ts
    infrastructure/
      prisma-payment-repository.ts
      razorpay-payment-adapter.ts

apps/web/app/api/v1/
  auth/
  organizations/
  marketplace/
  tenant/
  payments/
  webhooks/

apps/worker/src/
  processors/
  schedules/
  dispatchers/
~~~

Names illustrate responsibility; align exact paths with FOLDER-STRUCTURE.md and module packaging.

# 21. Cross-module orchestration rules

Use application orchestration through public module interfaces:

- Marketplace may request a unit eligibility decision from Properties; it must not directly update unit occupancy.
- Application conversion may call Tenants to create/link a profile, then Tenancy to create a draft.
- Tenancy activation may request Rent Schedule activation and Marketplace listing pause through explicit application services/events.
- Billing owns invoice calculation/issue; Payments owns collection and allocation; Accounting owns journal posting.
- Payments must not directly mutate invoice totals. It requests allocation through the billing/payment allocation policy and posts accounting through ledger interface.
- Deposit settlement uses Deposit module plus Payment refund/Accounting workflows.
- Notifications consume committed events; they do not own the success/failure of the primary operation.
- Platform administration invokes explicit suspension/moderation commands; it does not directly patch another module's tables.

Avoid cyclic module calls. For asynchronous cross-domain effects, use versioned domain events/outbox. For a same-database atomic invariant, coordinate through a dedicated application use case and one transaction rather than eventual consistency.

# 22. Audit, event, and observability requirements

Audit:
- actor and security plane;
- organization/resource scope;
- action and state transition;
- reason/approval where required;
- request/correlation ID;
- timestamp;
- safe metadata.

Domain events represent committed facts, not requested commands. Examples:
- UserPhoneVerified
- OrganizationCreated
- OrganizationOwnershipTransferred
- ListingPublished
- ApplicationApproved
- TenancyActivated
- TenancyEnded
- RentScheduleVersionActivated
- InvoiceIssued
- PaymentCaptured
- OfflinePaymentConfirmed
- PaymentAllocated
- RefundSucceeded
- SecurityDepositSettled
- MaintenanceAssigned
- OrganizationSuspended

Events should have version, aggregate ID, organization scope, occurredAt, and minimal payload. Consumers must tolerate duplicate delivery and schema evolution.

Metrics:
- request latency/error by route/use case;
- authorization denials;
- OTP send/verify/lockout rates;
- outbox age and failure count;
- job queue depth/oldest age/dead-letter count;
- invoice generation success/duplicate conflicts;
- unknown payment/refund count and age;
- webhook signature failure and processing lag;
- allocation/refund/deposit conflicts;
- reconciliation mismatch value/count;
- database transaction/deadlock/constraint violation metrics.

Never use phone/email/payment IDs as high-cardinality metric labels. Redact PII in logs.

# 23. Integration failure and compensation matrix

| Operation/failure | Required application behavior | Compensation/recovery |
|---|---|---|
| SMS provider timeout | Verification delivery_unknown | Query delivery if supported; controlled resend, challenge rotation |
| Email delivery failure | Business record remains committed | Retry notification only |
| Storage upload abandoned | Upload intent remains pending/expired | Cleanup orphan object; no document attached until verified |
| Search indexing failure | Listing remains published in DB | Retry index event; canonical detail still checks DB |
| Invoice email fails | Invoice remains issued | Retry delivery |
| Payment order timeout | Attempt outcome_unknown | Query same provider attempt/order; no blind second charge |
| Webhook duplicated | Inbox unique key prevents duplicate processing | Return safe acknowledgement |
| Webhook invalid signature | No money mutation | Security metric/log, provider-appropriate rejection |
| Provider capture + DB failure | Event/attempt remains recoverable | Retry idempotent transaction and reconcile |
| Allocation transaction fails | No partial allocation/ledger commit | Retry same idempotency key if transient |
| Payment notification fails | Payment remains confirmed | Retry notification |
| Refund timeout | Refund outcome_unknown and amount reserved | Query same refund reference before retry |
| Refund captured + local failure | Durable provider evidence retained | Idempotent retry/reconciliation |
| Settlement mismatch | Keep exception open | Investigate and post auditable adjustment |
| Worker crash | Job lease expires; event stays durable | Reclaim and retry idempotently |
| DB migration/deploy mismatch | Block incompatible app rollout | Restore/forward-fix according to migration runbook |

Do not call an external charge “rolled back” because an application transaction rolled back. Once external money movement may have occurred, use verified provider refund/reversal or reconciliation.

# 24. Testing requirements by layer

## Unit tests
- Domain state transitions and policies.
- Rent calculation/rounding.
- Allocation/refund/deposit limit calculations.
- Permission policy functions.
- DTO serialization and safe error mapping.

## Integration tests against PostgreSQL
- Composite FKs and organization isolation.
- Primary owner membership.
- Exclusion constraint tenancy overlap.
- Rent schedule effective-date overlap.
- Invoice billing key/idempotency.
- Concurrent allocations/refunds/deposit transactions.
- Balanced ledger posting and immutability.
- Outbox/inbox transaction behavior.

## API tests
- Authentication/session expiry and CSRF.
- Role/property/tenant scope for every route group.
- Validation and error envelope.
- Same idempotency key/same payload and different payload.
- Request IDs and rate limits.
- Public DTO allow-list.
- No arbitrary state changes.

## Provider contract/fault-injection tests
- Razorpay adapter timeout, rejection, invalid signature, duplicate event, out-of-order event, amount mismatch, unknown reference, capture followed by DB failure, refund timeout and settlement mismatch.
- SMS/email temporary/permanent errors, rate-limit, delayed delivery.
- Storage upload failure, invalid MIME, abandoned upload.
- Queue/Redis outage, worker restart, poison job and dead-letter replay.

## End-to-end scenarios
1. Register with mandatory phone → verify OTP → create workspace.
2. Owner creates property/unit → publishes listing.
3. Applicant submits → owner reviews → creates tenant → activates tenancy.
4. Rent schedule creates invoice → tenant pays partially → later payment settles invoice.
5. Payment webhook duplicates/out of order → one confirmed payment and one set of ledger effects.
6. Gateway capture with local DB fault → automatic retry/reconciliation, no second charge.
7. Owner records offline payment → confirmation and receipt.
8. Refund request → approval → provider result → ledger compensation.
9. Move-out → final billing/deposit settlement → unit re-availability.
10. Manager with unassigned property ID is denied.
11. Tenant cannot access another tenant's invoice/agreement/maintenance.
12. Platform Support Agent cannot use organization staff routes without an explicit support grant.

# 25. Decisions required before implementation

Do not invent:
1. Email verification requirement in addition to required mobile OTP.
2. OTP provider, length, TTL, retry and cooldown policy.
3. Guest vs registered marketplace applications.
4. Required applicant and tenant document fields.
5. Viewing slot, cancellation, and no-show rules.
6. Tenancy date boundary semantics and activation prerequisites.
7. Agreement signing provider and evidence standard.
8. Proration, due dates, late fee and billing calendar.
9. Invoice tax/GST treatment and required legal fields.
10. Payment amount/overpayment/advance rent allocation policy.
11. Whether offline payment requires second confirmation and thresholds.
12. Refund approval thresholds, fees, and offline refund handling.
13. Deposit deduction/dispute process.
14. Chart of accounts, accounting period close and reporting basis.
15. Whether online payments are enabled at initial launch.
16. Platform support access/impersonation and break-glass policy.
17. Exact role-to-permission grants and custom role limits.
18. Subscription plans, entitlements, grace and downgrade behavior.
19. Retention periods for identity documents, financial records, audit and exports.

# 26. Definition of done for an application use case

A use case is complete only when:
- It references relevant Business Rule IDs and state transitions.
- It has input/output DTOs and Zod validation at boundary.
- Authentication and authorization checks are explicit.
- Resource organization/property/tenant scope is enforced.
- Repository methods use scoped queries.
- Transaction boundary and concurrency strategy are documented.
- Idempotency is added where retry/duplicate execution is possible.
- Audit and outbox behavior are defined.
- External calls are outside database transactions.
- Failure and compensation paths are implemented and tested.
- Unit, PostgreSQL integration, API and E2E tests cover critical behavior.
- Metrics/logs redact sensitive data.
- Documentation and roadmap are updated.
- Typecheck, lint, test and build pass.

# 27. Related documentation and next step

- [Canonical Product Requirements](PRD.md)
- [API Route Inventory](API-ROUTES.md)
- [API Contracts](API-CONTRACTS.md)
- [Backend/System Architecture](ARCHITECTURE.md)
- [Folder Structure](FOLDER-STRUCTURE.md)
- [Business Rules](BUSINESS-RULES.md)
- [State Machines](STATE-MACHINES.md)
- [Database Schema](DATABASE-SCHEMA.md)
- [Database Constraints](DATABASE-CONSTRAINTS.md)
- [Database Migrations](DATABASE-MIGRATIONS.md)
- [Authentication](AUTHENTICATION.md)
- [Authorization](AUTHORIZATION.md)
- [Financial Domain](FINANCIAL-DOMAIN.md)
- [Payment Flows](PAYMENT-FLOWS.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)

**Next recommended document:** ROLE-PERMISSIONS-MATRIX.md. Define every platform and organization role against stable permission keys and resource scopes before implementing authorization middleware/policies.
