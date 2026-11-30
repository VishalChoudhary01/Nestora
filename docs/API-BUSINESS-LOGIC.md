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
| Reporting | Scoped report queries, metric definitions, dashboard summaries, financial/operational read models and asynchronous export orchestration | Mutating authoritative source records or granting access by report filter |
| Subscriptions | Nestora plans/immutable versions, entitlements, usage, subscription invoices/payments/refunds, platform subscription accounting | Tenant rent billing |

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
| Authentication | AUTHENTICATION_REQUIRED, SESSION_EXPIRED, SESSION_REVOKED | 401 |
| Authorization | PERMISSION_DENIED | 403 when disclosure is safe; concealed resources use RESOURCE_NOT_FOUND (404) |
| Step-up/approval | STEP_UP_REQUIRED | 403; APPROVAL_REQUIRED, APPROVAL_INVALID | 409 |
| Resource | RESOURCE_NOT_FOUND | 404 |
| Conflict | RESOURCE_CONFLICT, INVALID_STATE_TRANSITION, TENANCY_DATE_CONFLICT, IDEMPOTENCY_KEY_REUSED, OPERATION_IN_PROGRESS | 409 |
| Preconditions | PRECONDITION_REQUIRED | 428 when required precondition is missing; VERSION_CONFLICT | 412 when stale |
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

- Require the exact command permission (`listing.pause`, `listing.unpublish`, `listing.archive`, or `listing.update`) plus property scope. Publishing requires `listing.publish`; do not use an umbrella `listing.manage` permission.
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

- Require `tenant.create` for tenant-profile creation or the exact tenancy command permission (`tenancy.create`, `tenancy.update`, etc.). Do not use an umbrella `tenancy.manage` permission.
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
- If the approved overlap constraint fails, return canonical `TENANCY_DATE_CONFLICT` (409); do not disclose another tenancy's private dates or tenant identity.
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
6. Insert payment_attempt with internal ID, amount, currency, provider, request hash, idempotency and state `order_requested`.
7. Persist provider-order creation command/outbox or a durable work item.
8. Commit.
9. Worker/application adapter calls provider outside DB transaction with internal attempt reference.
10. Persist the verified provider order ID and transition to `order_created`; when checkout configuration is available, transition to `checkout_pending`.
11. If order creation is ambiguous, transition to `provider_order_outcome_unknown` and query the same provider/account/attempt identity; do not create another attempt/order automatically.
12. Return safe checkout DTO when ready, or a durable 202 attempt/operation reference while creation is unresolved. Reauthorize each status read.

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
- If provider evidence confirms capture but allocation is impossible because an invoice was separately paid, preserve provider evidence and confirmed collection. Keep funds unapplied/in suspense or in an exception workflow under the approved policy; never discard money or over-settle the invoice.
- Receipt failure: retry independently; payment remains successful.

## 14.4 Poll provider status / reconcile unknown outcome

- Use same provider order/attempt reference.
- Query provider status outside database transaction.
- Authenticate provider response through adapter credentials/TLS and validate merchant, amount, currency and references.
- Apply only allowed monotonic/verified state transition.
- Never downgrade a verified collection/attempt success to failure because a stale event arrives later.
- If still pending/unknown, retain state and schedule bounded retry.
- If status cannot be established within the approved reconciliation window, transition to `review_required`, preserve evidence/reservations, create an operator-visible case and alert finance/on-call.
- Do not ask user to pay again until original attempt is resolved or safely closed under provider evidence.

## 14.5 Allocate payment

- Only a persisted confirmed `payments` collection record can be allocated. Attempt `succeeded` means provider collection is verified and local finalization committed; a raw provider capture not yet finalized is not allocatable.
- Use transaction with row locks in deterministic order (payment then invoice IDs sorted).
- Recompute available payment amount and invoice outstanding balance under lock.
- Validate same organization and currency.
- Insert allocation and required ledger effect.
- Enforce allocation sums not above payment amount or invoice outstanding (except a separately approved credit/overpayment model).
- Idempotency prevents duplicate allocation.
- If a transaction fails, no partial allocation/ledger update commits.

## 14.6 Record and confirm offline payment — ADR-020 Option B

### Submit

- Require `payment.record_offline`, active organization membership and property/resource scope.
- Validate positive Decimal amount, currency, allowed method, tenant/tenancy/invoice relationship and workspace receiving-account alias.
- Verify any evidence upload belongs to this organization and passed private-storage validation.
- Create only `offline_payment_submissions(status = pending_confirmation)`.
- Persist submitter, asserted received instant, server recorded instant, policy version, idempotency identity and request hash.
- Do not create `payments`, allocations, receipt or collection journal.

### Confirm

- Require `payment.confirm`, current membership, current property scope, actor eligibility, policy version and expected version.
- Enforce maker-checker; submitter self-confirm is denied by default. Primary Owner exception only if policy expressly enables it with step-up and audit.
- Verify recipient-side bank/UPI evidence or approved cash custody/receipt evidence; payer screenshot/typed reference alone is insufficient.
- Lock the submission and perform duplicate reference checks.
- In one transaction create exactly one confirmed `payments` row with unique `offline_payment_submission_id`, create approved allocations, balanced journal, update submission to confirmed, append audit/events and insert receipt outbox intent.
- If invoice balance changed, never over-allocate; follow approved unapplied-funds handling or block confirmation for Finance review.
- On rollback, submission remains pending and no partial payment effects survive.

### Reject

- Require `payment.confirm`, current scope and a reason key.
- Transition pending submission to rejected with actor/time/evidence; create no payment, allocation, receipt or journal.
- A later verified real-world receipt uses a new linked submission/correction path; do not rewrite rejected history.

### Reverse

- Use canonical `payment.reverse` on the confirmed payment with reason, approval and balanced compensating journal.
- Preserve original submission as confirmed. Do not add `reversed` to `offline_submission_status`.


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
- Staff create/update requires `maintenance.create` or `maintenance.update` plus property assignment; assignment, resolution and reopen use their own exact permission keys.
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
- PaymentCaptured (only after verified collection and atomic local finalization)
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



---

# 28. Canonical use-case and transition reconciliation

This section aligns application behavior with the route, role, authorization, state-machine, schema, error and business-rule contracts. It supersedes earlier generic examples where they use broad permission names, mixed lifecycle states or obsolete public error aliases.

## 28.1 Source-of-truth and ownership

| Question | Canonical owner | Required behavior here |
|---|---|---|
| Product intent and acceptance criteria | PRD.md | Implement only in-scope use cases |
| Business invariant and unresolved policy | BUSINESS-RULES.md | Reference BR IDs; do not invent unresolved rules |
| Legal source/target state and transition guard | STATE-MACHINES.md | Use named command and explicit transition |
| Route, HTTP verb, actor and permission | API-ROUTES.md | Every public use case maps to a route or documented internal trigger |
| Permission key, role grant and resource scope | ROLE-PERMISSIONS-MATRIX.md | Exact registered key; role title alone is never authority |
| Actor resolution, tenant/property/support relationship | AUTHORIZATION.md | Server-created actor and scoped authorization |
| DTO and public recovery semantics | API-CONTRACTS.md | Stable DTO/error/retry behavior |
| Public error code and HTTP mapping | ERROR-HANDLING.md | One canonical taxonomy |
| Persisted field and enum | DATABASE-SCHEMA.md | Exact names, values and nullability |
| Race-safe constraint/transaction invariant | DATABASE-CONSTRAINTS.md | Application pre-check never replaces DB enforcement |
| Provider recovery behavior | PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, WEBHOOKS-AND-IDEMPOTENCY.md | Preserve unknown outcomes; no blind repeat |
| Implementation truth | Source, migrations, tests, deployment evidence | Documentation is not implementation evidence |

When specifications conflict, do not choose the easiest implementation. The decision owner must approve the change; update affected contracts and ADRs together.

## 28.2 Canonical use-case invocation contract

Every application use case receives typed input and a trusted invocation context. It must not accept actor, permission list, organization scope, property assignment, tenant profile, approval or provider result from an untrusted request body.

Illustrative TypeScript contract:

~~~ts
interface UseCaseContext {
  requestId: string;
  correlationId: string;
  causationId?: string;
  occurredAt: Date;
  actor: TrustedActorContext; // shared contract from AUTHORIZATION.md
  idempotency?: {
    key: string;
    requestFingerprint: string;
    operation: string;
  };
  expectedVersion?: number;
}

interface UseCaseResult<T> {
  value: T;
  aggregateVersion?: number;
  eventIds: readonly string[];
  replayed: boolean;
}
~~~

Rules:
- Construct context in server-side transport or worker bootstrap only.
- The active organization selector is resolved into a verified actor; it is not an authorization claim.
- Tenant/applicant context resolves the verified relationship and resource scope from persistence.
- Platform and organization-member actors are separate security planes.
- Workload identity receives a specific job type and target scope; it cannot inherit every permission of the enqueuing user.
- Result contains safe domain identifiers/DTO data only, not Prisma records or raw provider objects.
- A replayed idempotent result is returned only after current authorization for the result/resource has been checked.

## 28.3 Exact command permission contract

Use keys from ROLE-PERMISSIONS-MATRIX.md. This table shows command capability and scope; it does not grant every role listed here.

| Use case/command | Exact permission or principal policy | Resource scope |
|---|---|---|
| registerAccount / verifyPhone / login | Public registration plus purpose-bound proof / authenticated identity | Own identity and challenge destination |
| createWorkspace | Active verified user policy | New organization; membership/owner created atomically |
| inviteMember / acceptInvitation | member.invite / intended verified invitee policy | One organization, recipient and grant ceiling |
| changeMemberRole / assignProperty | role.assign, property.assignment.manage | Same organization; delegated scope subset |
| transferOrganizationOwnership | organization.owner.transfer | Current organization and eligible memberships |
| grant/revoke platform role | Exact platform.admin_grant capability and governance controls | Platform plane only |
| createProperty / updateProperty / archiveProperty | property.create, property.update, property.archive | Organization and authorized property scope |
| createRentalUnit / updateRentalUnit / archiveRentalUnit | unit.create, unit.update, unit.archive | Parent property and organization |
| createListingDraft / updateListing | listing.create, listing.update | Listing's canonical unit/property |
| publishListing / pauseListing / unpublishListing / archiveListing | listing.publish, listing.pause, listing.unpublish, listing.archive | Unit/property scope and live eligibility |
| submitApplication | Applicant own-resource/guest-claim policy | Published listing and own application |
| reviewApplication / approveApplication | application.review / application.approve | Listing/property scope |
| createTenantProfile / updateTenant | tenant.create / tenant.update | Organization and tenant profile |
| linkTenantProfile | Verified tenant-link or authorized invitation workflow | Exact tenant profile and verified user |
| createTenancyDraft / submitTenancy | tenancy.create / tenancy.submit | Tenant, unit and property in one organization |
| activateTenancy / moveIn / moveOut | tenancy.activate, tenancy.move_in, tenancy.move_out | Tenancy and property; exact lifecycle guard |
| issueAgreement / executeAgreement | agreement.issue, agreement.execute | Agreement/version and signer evidence |
| create/update/activate rent schedule | rent_schedule.create, rent_schedule.update, rent_schedule.activate | Tenancy and effective version |
| createManualInvoice / issueInvoice / voidInvoice | invoice.create, invoice.issue, invoice.void | Organization/property/tenancy and invoice state |
| previewBillingRun / executeBillingRun | billing.run.preview, billing.run.execute or workload schedule capability | Organization and server-computed periods |
| createPaymentAttempt (tenant) | Tenant own-invoice relationship policy | Own eligible invoice(s) |
| recordOfflinePayment / confirmOfflinePayment | payment.record_offline, payment.confirm | Organization/property/tenancy and payment |
| allocatePayment / reverseAllocation | payment.allocate, payment.allocate.reverse | Same organization/currency and payment/invoice aggregate |
| requestRefund / approveRefund / cancelRefund | refund.request, refund.approve, refund.cancel | Source payment and refundable reservation |
| settleGatewayBatch / resolveReconciliation | reconciliation.create, reconciliation.resolve, reconciliation.close | Organization/provider settlement scope |
| receiveDeposit / deductDeposit / refundDeposit | deposit.receive, deposit.deduct, deposit.refund | Tenancy and deposit aggregate |
| postJournal / reverseJournal | Approved accounting capability | Organization, currency and open period |
| createExpense / approveExpense / markExpensePaid | expense.create, expense.approve, expense.mark_paid | Property/category and separation-of-duties |
| createMaintenance / assignMaintenance / resolveMaintenance | maintenance.create, maintenance.assign, maintenance.resolve | Tenant relationship or assigned property |
| createExport / downloadExport | export.create, export.download | Current actor organization/property/resource scope |
| platform support access | Platform support grant capability plus case-bound grant | Case, target organization/resource and expiry |

A permission key absent from the registry is a specification defect and fails closed. Do not introduce umbrella permissions such as listing.manage, maintenance.manage or tenancy.manage when the registry exposes command-specific keys.

## 28.4 State transition contract for each command

Every state-changing use case follows this order:

1. Resolve trusted actor and route/workload security plane.
2. Resolve aggregate by canonical resource scope.
3. Apply permission, relationship, property/tenant and organization-state policy.
4. Validate command DTO and expected version.
5. Claim idempotency when command can be retried or duplicated.
6. Begin the database transaction.
7. Lock/re-read aggregate and contested parent records in deterministic order.
8. Recheck state/version, mutable business guards and current authorization where required.
9. Apply exactly one allowed transition through domain policy.
10. Persist aggregate, transition history, mandatory audit and outbox in the same transaction.
11. Commit and return safe result.
12. Deliver notifications, call providers, index search or generate documents only through durable post-commit work, except an external workflow that first requires a persisted intent.
13. Persist verified external result through a new idempotent command/transition.

A transaction may include multiple aggregates only when one invariant requires atomicity. Do not bundle unrelated domain writes merely because they appear on the same screen.

## 28.5 Transaction ownership and lock-order rules

- The application use case owns the transaction boundary; route handlers and repositories do not open independent nested transactions.
- Repository methods receive an explicit transaction-scoped unit-of-work/client when multiple writes must commit together.
- The domain layer remains persistence-agnostic; lock/SQL details live behind repository/transaction ports.
- Use an agreed deterministic lock order for aggregate families (for example, organization/parent → primary aggregate → payment/invoice IDs sorted → ledger/source key). The global order must be documented in the implementation ADR and tested; do not invent independent lock orders in each handler.
- Use conditional updates/version predicates or row locks/appropriate isolation for contested aggregates.
- Keep transactions short; no HTTP, provider, email/SMS, storage or broker network call inside a database transaction.
- A transaction retry reuses the same idempotency identity. External side effects are not repeated by a DB retry.
- If commit outcome is unknown, query by idempotency/source key and reconcile physical state before another attempt.
- Unique/exclusion/FK violations map to stable domain conflict only when the failing constraint is known; do not map every Prisma error to 409.

## 28.6 Identity and verification orchestration

### Registration
1. Require name, normalized email, E.164 mobile and password; validate consent/terms only where product policy requires it.
2. Apply abuse/rate checks without account enumeration.
3. Atomically create pending account/credential or approved pending-registration reservation plus purpose-bound challenge and delivery outbox.
4. Keep challenge state (pending, verified, expired, locked, superseded) separate from message delivery (queued, processing, sent, delivery_unknown, delivered, retryable/terminal failure, cancelled).
5. Deliver asynchronously. Provider timeout updates delivery only; it does not invalidate a code that may have arrived.
6. Return generic pending-verification result. Do not create organization/member or privileged session during registration.

### Verify phone / resend
- Verify uses a single conditional consume/row lock. Two concurrent submissions cannot both consume one challenge.
- Challenge must match user/destination/purpose and be pending, unexpired, unlocked and not superseded.
- Attempt counter/lockout update and challenge consumption commit atomically.
- Successful phone verification and account/session eligibility update commit with history/audit.
- Resend creates a new challenge/version, supersedes prior pending challenge and writes delivery job in one transaction.
- Delayed delivery callback updates delivery evidence only; it cannot revive expired/superseded challenge or undo verification.
- OTP TTL/attempt/cooldown remain SM-DEC-002; email verification as activation gate remains SM-DEC-001.

### Sessions and contact changes
- Login creates an opaque random session; only its hash is persisted.
- Session rotation/logout/logout-all/password reset update revocation facts and security-context version.
- Contact change verifies new destination before replacing current verified contact, then records audit and required security notifications.
- Recovery/identity merge requires dedicated proof and review; never use name or unverified contact match as identity evidence.

## 28.7 Organization, member, role and owner commands

### Workspace creation
- One transaction creates organization, active creator membership, primary-owner designation/grant relation, default settings, audit and outbox.
- Organization moves from provisioning to active only after owner invariant is satisfied within the same commit.
- Failure leaves no ownerless active organization. Provisioning retry uses an idempotent operation identity.
- Physical primary-owner representation remains a database decision; keep one authoritative owner source and enforce exactly one active owner at commit.

### Invitation acceptance
- Invitation pending is not a membership state. Membership is created/activated only after recipient verification and acceptance.
- Lock/conditionally consume invitation and unique membership key.
- Recheck organization active state, recipient identity, expiry/revocation, role grant ceiling and property scope.
- Create membership, role/property grants, history/audit and consume invitation atomically.
- Duplicate acceptance returns existing safe result; it must not create another membership/grant.
- Invitation delivery state is separate from invitation lifecycle.

### Role and property assignment changes
- Validate actor has role-management authority and the specific permission being delegated.
- Enforce delegationAllowed, protected permission exclusions and scope-subset rule.
- Target member is active in the same organization.
- Property assignment references a property in that organization.
- Revoke/replace grant with immutable history, version bump and cache invalidation.
- Future requests and transaction boundaries re-evaluate revocation according to AUTHORIZATION.md.
- Generic role PATCH cannot set owner flags, platform roles or arbitrary permission lists.

### Ownership transfer
- Transfer request, target acceptance, approval and owner switch are explicit lifecycle facts.
- Require current owner and eligible target membership; step-up/independent approval only as approved.
- Final transaction locks organization and both memberships, checks competing transfer, updates canonical owner relation/roles, completes transfer history, audit and outbox.
- Exactly one current active primary owner remains true at commit.
- Failed transfer keeps previous owner; notification failure does not undo committed transfer.

## 28.8 Property inventory and media commands

- createProperty validates address and organization settings; persist property/audit/history atomically.
- updateProperty uses scoped lookup, allow-listed DTO and ETag/expectedVersion; it cannot implicitly change tenancy, availability or public listing state.
- archiveProperty checks active tenancy/legal/history policy and invokes explicit listing/unit transitions; no cascade deletion of historical facts.
- createRentalUnit proves organization/property/building/floor ancestry and relies on unique normalized unit identifier.
- Operational availability, record archive, derived occupancy and listing publication remain separate dimensions.
- Media creation stores a parent-bound upload intent with uploader, organization, category, size/type, visibility and expiry.
- Completion rechecks intent, uploader/service identity, parent ancestry, object key, scan/validation and current parent state. It cannot change parent/organization/visibility.
- media.delete means detach/archive only; retention deletion of underlying object is a separate governed process.
- Private tenant/agreement/financial documents never use public listing-media permission.

## 28.9 Marketplace, application and viewing commands

### Listing publication
- publishListing re-resolves organization/property/unit, live operational eligibility, tenancy occupancy, media state and public DTO allow-list inside the transaction.
- One-active-listing uniqueness is enforced only if product decision is approved; do not invent a unique constraint.
- Persist listing state/revision/history, audit and outbox together.
- Search index/cache is a projection. Index failure retries asynchronously; public detail/apply rechecks canonical state.

### Application submission and review
- Guest vs registered applicant rules and required documents remain gated by product decisions.
- Deduplicate submissions by approved applicant/listing policy plus idempotency.
- Store applicant-visible answers separately from staff-only notes.
- Review/approval requires exact property-scoped permission, valid source transition, reviewer identity, reason and append-only status history.
- Application approved does not reserve, occupy, activate tenancy or issue invoice.
- Conversion is a separate idempotent use case: verify/resolve applicant, create/link tenant profile, create tenancy draft, record conversion result/history. If same-DB facts must be atomic, use one orchestrator transaction or durable saga with explicit intermediate state; never leave a falsely converted application.

### Viewing
- Requested/proposed/confirmed/completed/cancelled/no-show are distinct schedule facts.
- Only confirmed slots reserve time under approved calendar conflict policy.
- Staff assignment, property/unit relation and applicant ownership are rechecked on confirm/cancel.
- Calendar-provider success is not proof that application is approved or tenancy activated.
- Confirmation/cancellation notifications are outbox events after viewing transition commits.

## 28.10 Tenant, tenancy and agreement commands

### Tenant profile/account link
- Create profile under organization; do not auto-merge ambiguous duplicate candidates.
- Link requires verified user control and authorized tenant-link flow.
- Enforce organization-scoped uniqueness only if approved; never match by name/unverified phone alone.
- Tenant documents use separate document-category and relationship permissions.
- Co-occupants are evaluated per document/financial resource; no blanket household access.

### Tenancy
- Draft creation is not occupancy or rent debt.
- Submission/approval/activation are separate transitions. Application approval alone is insufficient.
- Activation rechecks organization, unit, tenant, date range, required agreement/verification/deposit prerequisites and effective schedule inside the transaction.
- Half-open date boundary and occupancy-reserving statuses remain SM-DEC-009; do not install exclusion constraint until approved.
- Use PostgreSQL exclusion/locking to prevent overlapping exclusive tenancy intervals under concurrent activation after policy approval.
- Occupancy is derived from tenancy facts; do not independently trust a mutable unit occupancy field.
- Move-in, renewal, notice, move-out and termination use explicit commands and append-only history. Move-out does not call a provider synchronously; final invoice/deposit work is durable follow-up.
- Ended tenancy is not reopened through generic PATCH; correction uses a new audited amendment/compensating fact.

### Agreements
- Agreement aggregate, immutable version and per-signer evidence are independent records.
- Issue freezes document hash and signer set.
- Signature callback is verified against provider, signer, agreement version and exact document hash; duplicate callback is idempotent.
- Partial signature is not execution. Execute only when all required signer/evidence rules pass.
- Executed versions are immutable; amendment/renewal creates a new version.
- Termination and tenancy move-out are distinct facts. Never rewrite or delete signed evidence.

## 28.11 Rent schedule, invoice and billing-run commands

### Rent schedule
- createRentSchedule creates a draft; createScheduleVersion records immutable effective terms.
- activateScheduleVersion verifies tenancy eligibility, currency/decimal policy, effective boundary and no prohibited overlap.
- Old version is superseded only for eligible future billing periods. Issued invoices preserve calculation snapshots.
- Mid-period proration, due-date fallback, month-end handling and late fees remain decisions; do not calculate by guess.

### Recurring invoice generation
- Trigger from durable scheduler/job, not an HTTP timer.
- Compute organization-local period and effective schedule from canonical records.
- Generate deterministic billing key (organization, tenancy, schedule version, invoice type, period).
- Claim key and allocate invoice number atomically with invoice document/items/history/audit/outbox.
- Persist invoice draft then issued only if all issue guards pass; direct-to-issued is acceptable only when transaction persists exact immutable document outcome once.
- Issued total/currency/lines/dates are immutable snapshots.
- unpaid, partially_paid, paid, overdue and outstanding balance are derived from issued total, valid allocations/credits/adjustments and business date. They are not invoice document statuses.
- Duplicate job returns existing invoice; invalid schedule goes to exception/review, never zero/guessed invoice.
- Delivery/index failure never reverses issue.

### Manual issue/void/credit
- Manual invoice creation uses server-side decimal calculations and scoped allowed item DTOs.
- Issue freezes legally relevant facts and uses a unique issue/idempotency identity.
- Void/credit requires exact command permission, reason, accounting/tax policy and audit. An issued document is never deleted or silently edited.
- Credit note is its own immutable document; partial credit reduces derived outstanding balance, full credit may derive invoice credited under approved model.

## 28.12 Online payment attempt, collection, allocation and settlement

Canonical payment_attempt_status values:
- created
- order_requested
- order_created
- provider_order_outcome_unknown
- checkout_pending
- payment_outcome_unknown
- awaiting_reconciliation
- review_required
- succeeded
- failed
- cancelled
- expired

Rules:
- order_requested is persisted before provider order creation.
- provider_order_outcome_unknown represents ambiguous order creation; query/reconcile the same internal/provider attempt reference.
- checkout_pending means checkout reference is available; it does not mean tenant paid.
- payment_outcome_unknown means customer/provider may have submitted and collection is not authoritative.
- awaiting_reconciliation means automated recovery has not resolved it within the configured window.
- review_required is a controlled operator queue for conflicting/unresolved evidence. Do not use legacy manual_review.
- failed requires authoritative evidence that no collection succeeded. Timeout is never enough.
- cancelled/expired do not erase provider evidence. A late capture moves to review_required; authorized reconciliation decides whether to record unapplied funds or allocate.
- succeeded means verified provider collection and successful local finalization transaction. It is not gateway settlement.
- Refund is separate and never moves successful attempt backward.

### Provider event and finalization
1. Verify raw webhook signature and merchant account before trusting payload.
2. Insert unique provider/account/event inbox row with payload hash and safe evidence reference.
3. Acknowledge duplicate events without repeating money effects.
4. Resolve attempt by provider-account plus order/payment reference; never create an unlinked payment for an unknown attempt.
5. Validate amount, currency, provider account, order, payment identity and allowed transition.
6. Lock attempt and contested invoice/payment aggregate in deterministic order.
7. Create/finalize one confirmed payments record and allocations only when policy/availability allows.
8. Post balanced ledger entries, mark inbox processed, write transition history/audit/outbox in one transaction.
9. On local transaction failure, leave durable inbox/evidence retryable; replay same event/identity.
10. On amount/currency/reference mismatch, quarantine and set review_required; never rewrite expected amount or silently allocate.

### Allocation
- Only confirmed payment rows are allocatable.
- Lock payment/invoice aggregates in deterministic order, recompute available/outstanding amounts, verify same organization/currency and invoice eligibility.
- Allocation rows have immutable/reversible history; reversal is a new fact and cannot exceed active allocations.
- Enforce payment and invoice aggregate ceilings under PostgreSQL concurrency.
- Multi-invoice checkout intent is distinct from one confirmed payment later split across invoices; do not infer one from the other.

### Settlement
- Gateway settlement is a separate provider/bank aggregate: pending, partially settled, settled or exception, plus fees/tax/net/bank reference.
- A payment may be confirmed while settlement remains pending or mismatched.
- Settlement reconciliation never rewrites payment capture amount or payment-attempt success.

## 28.13 Offline payment, refund, deposit and ledger commands

### Offline payment
- recordOfflinePayment records submitter, method, amount, currency, date, tenancy/invoice reference and evidence.
- Exact persistence mapping remains gated by SM-DEC-014: pending payment plus confirmation record, or separate confirmation intent then confirmed payment.
- Do not maintain two independently mutable pending/confirmed status fields.
- Pending offline record cannot settle invoice, allocate payment, issue confirmed receipt or post collection journal.
- confirmOfflinePayment checks permission, independent approver if required, evidence/reference and balance; then writes confirmed collection, allocations, ledger, history/audit/outbox atomically.
- Rejection preserves pending record/reason and creates no confirmed financial effect.
- Correction of confirmed payment is reversal/adjustment, never deletion.

### Refund
- Create refund request/reservation only after locking source payment and calculating refundable balance after successful refunds plus every in-flight reservation.
- Approval is separate from permission and binds exact payment, amount, currency, requester and policy version.
- Provider call occurs outside the transaction using stable refund identity.
- Timeout becomes outcome_unknown; query the same refund identity. Reservation remains active.
- review_required retains evidence/reservation until authorized resolution.
- Only verified success writes refund success and balanced compensation/ledger facts once.
- Definitive provider failure releases reservation; unknown does not.
- Never delete source payment; correction is a new adjustment/reversal.

### Deposit
- Calculate held position from immutable receipts, approved deductions, refunds and reversals.
- Each deduction/refund requires exact scope, reason/evidence and maker-checker if policy requires.
- Lock deposit aggregate and enforce non-negative held balance under concurrency.
- Deposit is a liability/held-funds concept, not rental revenue.
- Close only after expected receipt/deduction/refund/dispute workflows are resolved.

### Ledger
- One source event/idempotency identity posts at most one journal.
- Journal balances per currency and has valid accounts/dimensions/period.
- Posted entries are immutable; reversal creates a linked new journal.
- Never post from browser totals or rewrite history to force reconciliation.

## 28.14 Expenses and maintenance commands

- Expense transitions follow approved draft/submitted/approved/rejected/paid/voided/reversed policy. Self-approval is denied where separation applies.
- Expense incurred date, approved date and paid date are distinct.
- Maintenance tenant creation requires verified tenant/tenancy/unit relation; staff creation/update requires exact maintenance permission plus assigned property.
- Assignment verifies active same-organization staff membership and property assignment.
- Maintenance commands use exact states: open, assigned, in_progress, blocked, resolved, closed, reopened, cancelled.
- Reopen requires reason and audit; it does not erase prior resolution evidence.
- Opening a request does not automatically make a unit unavailable. Availability is a separate authorized inventory command.
- Tenant-visible comments and staff-only notes have separate DTO/persistence scope.
- Attachments are private; completion rechecks current scope and scan result.
- Notification failure never rolls back the maintenance request.

## 28.15 Authorization, field-level scope and error mapping

- Use exact permission keys; do not invent *.manage or Owner permission abstractions.
- Every resource query includes organization and resource IDs; descendants resolve parent property/tenancy from persistence.
- Tenant reads require verified tenant-profile link plus eligible tenancy/occupant relation; applicant reads require own application or purpose-bound guest claim; support reads require current case assignment and active scoped grant.
- Read permission is field-projected: Operations, Accountant, Tenant, Applicant, Support and Public DTOs are not interchangeable.
- Recheck access on command, operation status, export/download and sensitive document read.
- Stable public codes include AUTHENTICATION_REQUIRED, SESSION_EXPIRED, SESSION_REVOKED, ACCOUNT_RESTRICTED, PERMISSION_DENIED, RESOURCE_NOT_FOUND, STEP_UP_REQUIRED, APPROVAL_REQUIRED, APPROVAL_INVALID, INVALID_STATE_TRANSITION, RESOURCE_CONFLICT, IDEMPOTENCY_KEY_REUSED, OPERATION_IN_PROGRESS, PRECONDITION_REQUIRED, VERSION_CONFLICT, RATE_LIMITED, DEPENDENCY_UNAVAILABLE, UPSTREAM_TIMEOUT, PAYMENT_OUTCOME_UNKNOWN and REFUND_OUTCOME_UNKNOWN.
- 401 is authentication only. 403 is used when denial disclosure is safe. Concealed out-of-scope resources return equivalent 404. Step-up is 403; approval/domain/idempotency conflicts are 409; missing precondition is 428; stale version is 412.
- Internal policy reason codes are not public details. Do not expose identity/resource enumeration, hidden tenant/owner info, approver identity, provider object, secret or stack.

## 28.16 Async job identity, current authorization and replay

Every durable job includes stable job/event ID, schema version, type, aggregate/resource ID, organization ID where scoped, idempotency key, retry/lease metadata, correlation/causation ID and minimal payload.

At execution:
- Validate workload identity and allow-listed job type.
- Re-load canonical source records; do not trust mutable totals or role/tenant scope serialized in job.
- For user-requested deferred work, reauthorize current requester/grant/scope at execution; for system-owned scheduled work, use narrow workload capability and approved system policy.
- Recheck business state and database invariants.
- Use inbox/outbox deduplication and one local transaction for finalization.
- External network call is outside transaction and uses stable external idempotency/reference.
- Lease expiry may cause duplicate worker execution; only one business effect may commit.
- Replay preserves original event/causation and writes operator/replay audit evidence.

## 28.17 Transition history, audit and event contract

For every material transition, persist aggregate type/ID and organization; from/to state; command/event name and schema version; actor class and actor/member/grant identity; exact permission/policy version; reason/evidence/approval reference; occurred/recorded timestamps and aggregate version; request/correlation/causation/job/provider-event reference; idempotency reference (never raw secret); and safe provider evidence hash where needed.

Aggregate mutation, required history, audit and outbox commit atomically. Events describe committed facts, not commands. Consumers are idempotent and tolerate duplicates/out-of-order arrival. Never include OTPs, credentials, session tokens, payment credentials, raw identity documents or full provider payload in event/audit.

## 28.18 Use-case coverage and traceability matrix

| Domain/use case family | Rule/state owner | Route/trigger | Persistence/atomic boundary | Critical failure/test |
|---|---|---|---|---|
| Registration, verify, resend, login, recovery | BR-ID; SM-3.1–3.3 | Authentication routes | Account/challenge/session/history/audit/outbox | Required email/mobile; challenge replay; resend/verify race; revocation |
| Workspace/member/invitation/roles | BR-ORG; SM-4.1–4.4 | Organization routes | Org/member/invitation/grant/owner/audit | Duplicate acceptance; grant-ceiling violation; exactly one owner |
| Platform admin/support/moderation | BR-PLAT; SM-4.5, 5.5, 8.6 | /platform | Platform grant/support/moderation/audit | Wrong plane; expired support grant; maker-checker |
| Property/unit/media | BR-INV; SM-5.1 | Property/unit/media routes | Inventory/media intent/history/audit/outbox | Cross-org ancestry; upload target substitution; duplicate unit |
| Listing/search | BR-MKT; SM-5.2 | Marketplace/listing routes | Listing/revision/history/audit/outbox | Publish vs availability/tenancy race; index retry |
| Application/viewing | BR-APP; SM-5.3–5.4 | Application/viewing routes | Application/viewing history/audit/outbox | Duplicate submit/conversion; slot collision; notes isolation |
| Tenant profile/link/documents | BR-TEN; SM-6.1 | Tenant/admin routes | Profile/link/invitation/document/audit | Name-only link denied; co-occupant document isolation |
| Tenancy/move-in/notice/out | BR-LEASE; SM-6.2 | Tenancy routes | Tenancy/occupant/history/schedule relation | Overlapping activation; date policy gate |
| Agreements/signatures | BR-AGR; SM-6.3 | Agreement routes/provider callbacks | Aggregate/version/signatures/evidence/history | Duplicate callback; wrong hash/signer |
| Rent schedules/invoices | BR-BILL; SM-7.1–7.2 | Billing/invoice routes + scheduler | Schedule versions/invoice/items/number sequence/audit/outbox | Duplicate period; schedule-version race; immutable invoice |
| Online payment/capture/allocation | BR-ONPAY/BR-PAY; SM-7.3–7.4 | Tenant payment routes/webhook/worker | Attempt/inbox/payment/allocation/journal/audit/outbox | Unknown timeout; duplicate/out-of-order capture; concurrent invoice payment |
| Offline payment | BR-OFFPAY; SM-7.5 | Organization offline routes | Selected confirmation model/payment/allocation/journal | Unconfirmed allocation denied; duplicate reference; confirmer race |
| Refund | BR-REF; SM-7.6 | Refund routes/provider event/worker | Reservation/provider evidence/refund/journal | Two refund race; success + DB failure; unknown remains reserved |
| Deposit | BR-DEP; SM-7.7 | Deposit routes | Deposit movements/approval/journal | Negative held balance denied; reversal single-use |
| Ledger/settlement reconciliation | BR-ACC; SM-7.4/7.8 | Settlement/reconciliation/jobs | Batch/items/journal/reversal | Unbalanced journal; mismatch; duplicate source post |
| Expenses | BR-EXP; SM-8.1 | Expense routes | Expense/approval/attachment/journal | Self-approval; paid correction requires reversal |
| Maintenance | BR-MNT; SM-8.2 | Maintenance routes/tenant self-service | Request/assignment/comment/attachment/history/outbox | Tenant relationship; assignment; reopen audit |
| Notifications/jobs | BR-NOT/BR-CON; SM-8.3–8.4 | Outbox/worker | Outbox/inbox/job/delivery | Duplicate delivery; lease expiry; poison job |
| Subscriptions/entitlements | BR-SUB; SM-8.5 | Subscription routes/provider/worker | Subscription/entitlement/invoice/payment | Quota bypass; downgrade with existing resources |
| Audit/retention/exports | BR-AUD; data lifecycle | Export/account/organization routes and scheduled jobs | Audit/export/deletion manifest/tombstone | Download after revoke; legal hold; secret redaction |

This is a family-level index. Each implementation PR must link its precise BR ID, SM transition, route, permission, DTO, schema constraint and test IDs; family mapping is not proof by itself.

## 28.19 Required use-case implementation template

~~~text
Use case:
Module/owner:
Business Rule IDs:
State machine + source -> target:
Route/worker trigger:
Actor/security plane:
Permission + resource/relationship scope:
Request DTO + Zod schema:
Response DTO:
Idempotency scope + request fingerprint:
Expected version/If-Match:
Preconditions and state guards:
Transaction owner and lock order:
Rows/facts written atomically:
Database constraints relied upon:
Transition history/audit:
Outbox/domain events:
External calls (outside DB transaction):
Retry/unknown outcome behavior:
Compensation/forward recovery:
Public error codes/status:
Field-level response scope:
Positive/negative/security/concurrency tests:
Observability and evidence:
Unresolved decisions / ADR:
Implementation status (planned/in progress/verified):
~~~

A PR that cannot fill actor, transition, transaction, idempotency, recovery and test fields is not ready to implement.

## 28.20 Decision gates that block affected use cases

| Decision | Affected use cases | Safe implementation boundary until approved |
|---|---|---|
| SM-DEC-001 email verification gate | Account activation/workspace creation | Email required; do not assume verification is mandatory |
| SM-DEC-002 OTP limits/provider | Verify/resend/recovery | Use approved secure configuration; no undocumented TTL/threshold |
| SM-DEC-003 suspended organization mode | Organization mutations/system recovery | Constrain writes; preserve provider/ledger recovery |
| SM-DEC-004 owner transfer approval/cooling-off | Transfer owner | Enforce current owner/target acceptance; no invented delay |
| SM-DEC-005 holds/reservations | Availability/listing/application | No implicit reservation from application approval |
| SM-DEC-006 listing expiry/republish | Publish/expire/archive | Explicit transition; no automatic republish |
| SM-DEC-007 guest application | Application submit/claim | Disable unsupported guest path until claim policy approved |
| SM-DEC-008 viewing policy | Viewing request/confirm/cancel | Do not infer slot duration/cancellation threshold |
| SM-DEC-009 date interval/reserving states | Tenancy activation/overlap constraints | No exclusion rule or activation under guessed semantics |
| SM-DEC-010 tenancy prerequisites | Tenancy activation | Require approved prerequisites; defer activation if essential policy unresolved |
| SM-DEC-011 signature evidence | Agreement execute | Upload/provider acceptance is not execution |
| SM-DEC-012 billing calendar/proration | Schedule/invoice | No invented proration, due-day or late fee |
| SM-DEC-013 refund/invoice allocation impact | Refund/allocation/invoice balance | Preserve original documents; no automatic invoice reopen |
| SM-DEC-014 offline confirmation model | Record/confirm offline payment | Choose persistence strategy before schema generation |
| SM-DEC-015 refund thresholds | Refund approve/submit | Gate by approved permissions/thresholds |
| SM-DEC-016 deposit dispute/deduction | Deposit settlement | No automatic forfeiture/deduction |
| SM-DEC-017 expense thresholds | Expense approval/payment | No assumed amount threshold |
| SM-DEC-018 maintenance SLA/closure | Maintenance close/reopen | Require reason/evidence; no invented SLA |
| SM-DEC-019 subscription entitlement | Metered features/downgrade | Enforce approved plan policy only |

Subscription use-case detail is specified in `SAAS-SUBSCRIPTIONS.md`. Before implementation, add each selected command to this canonical use-case inventory with its exact route/worker trigger, permission, transaction, idempotency, audit/outbox and tests. Do not treat this family-level row as a completed use case.
| SM-DEC-020 support elevation | Support customer access | Deny without active case-scoped support grant |

Unresolved policy does not block unrelated foundation work; it blocks only commands whose correctness depends on that decision.

## 28.21 Use-case test oracle and release acceptance

For each command, test:
- Allowed path: correct actor, grant, resource ancestry and source state produce the documented target state.
- Unauthorized path: wrong plane, missing permission, assignment, tenant link or applicant ownership is denied without state mutation.
- Invalid transition: unlisted source/target path is rejected with stable code.
- Duplicate path: same key/fingerprint produces one effect; different fingerprint conflicts.
- Concurrency path: separate sessions race for aggregate limit and only valid serial result commits.
- External failure: unknown outcome remains explicit; no duplicate charge/refund.
- Partial local failure: business fact/audit/outbox commit atomically or none do; external provider evidence remains durable if provider already acted.
- Replay path: webhook/worker replay creates no duplicate ledger/allocation/notification intent.
- Privacy path: Public/Tenant/Applicant/Support DTO contains no out-of-scope fields.
- Revocation path: membership/assignment/role/support/tenant-link revocation is enforced at command/status/download boundaries.

Acceptance evidence includes exact code commit, migration version, PostgreSQL integration output, API/contract tests, provider fault-injection result and runbook link. Documentation checklist is not runtime evidence.

## 28.22 Reporting and analytics use-case boundaries

Detailed report definitions and metric semantics are owned by REPORTING-AND-ANALYTICS.md. Application query families should remain separate from source-domain mutation use cases:

- getOrganizationOverviewReport;
- getOccupancyReport;
- getCollectionsReport;
- getOutstandingInvoicesReport;
- getExpenseReport;
- getMaintenanceReport;
- getDepositReport;
- getTenantStatement;
- getPlatformSubscriptionFinanceReport;
- createReportExport;
- getReportExportStatus;
- authorizeAndDownloadReportExport.

Each query declares actor/security plane, exact report permission, organization/property/tenant scope, report key/metric version, date basis, timezone, currency, as-of semantics, source freshness and allowed output fields. Scope must be applied in the repository query before aggregation.

Report queries do not mutate invoice, payment, allocation, refund, deposit, expense, tenancy, subscription or ledger source facts. Export creation is a separate command with idempotency, purpose, durable job/outbox, authorization re-check, private storage, expiry, audit and download-time authorization. Heavy report work runs outside the interactive request path.

Do not implement a generic report endpoint that accepts arbitrary table names, SQL fragments, select fields or group-by expressions. Do not let the frontend calculate authoritative financial metrics. Dashboard, detail and export surfaces must call the same backend metric definitions and test oracles.

## 28.23 Implementation sequence and related documents

1. Resolve decisions required by the first vertical slice only.
2. Pin TypeScript/Prisma/PostgreSQL module baseline and derive types from canonical permission registry.
3. Implement identity/session/actor context and shared authorization/error infrastructure.
4. Implement property/unit inventory and same-organization constraints.
5. Implement listing draft/publish with canonical source rechecks.
6. Add tenant/applicant workflows and tenancy only after date/prerequisite decisions.
7. Add schedule/invoice, then payment attempt/capture/allocation/refund and ledger in separate milestones.
8. Add workers/outbox/inbox, observability and failure-injection tests before external providers.
9. Complete security, migration, backup and production-readiness gates before live money flow.

Related source-of-truth documents:
- [PRD.md](PRD.md)
- [BUSINESS-RULES.md](BUSINESS-RULES.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [API-ROUTES.md](API-ROUTES.md)
- [API-CONTRACTS.md](API-CONTRACTS.md)
- [ERROR-HANDLING.md](ERROR-HANDLING.md)
- [AUTHORIZATION.md](AUTHORIZATION.md)
- [ROLE-PERMISSIONS-MATRIX.md](ROLE-PERMISSIONS-MATRIX.md)
- [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md)
- [DATABASE-CONSTRAINTS.md](DATABASE-CONSTRAINTS.md)
- [DATABASE-MIGRATIONS.md](DATABASE-MIGRATIONS.md)
- [PAYMENT-INTEGRATION.md](PAYMENT-INTEGRATION.md)
- [PAYMENT-RESILIENCE-AND-RECOVERY.md](PAYMENT-RESILIENCE-AND-RECOVERY.md)
- [WEBHOOKS-AND-IDEMPOTENCY.md](WEBHOOKS-AND-IDEMPOTENCY.md)
- [TESTING.md](TESTING.md)

---

# 29. Related documentation and next steps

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
- [SaaS Subscriptions, Plans and Entitlements](SAAS-SUBSCRIPTIONS.md)
- [Reporting and Analytics](REPORTING-AND-ANALYTICS.md)
- [Payment Flows](PAYMENT-FLOWS.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)

**Next recommended implementation slice:** create property → create rental unit → create listing draft → publish listing, after the product/schema decisions and TypeScript module baseline are approved. Require real PostgreSQL tenant-scope and authorization tests, API contract tests, audit/outbox verification, and evidence from the exact implementation commit before marking this slice complete.


---

# 30. Customer support self-service use cases — authenticated requester baseline

This section defines the application behavior for the authenticated customer routes in `API-ROUTES.md` §16.1. It does not approve anonymous/public intake, email/phone ingestion, attachments, proxy participants, statutory grievance registration or a staffed support service. The case/message/evidence persistence design is specified in `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md` and `DATABASE-SCHEMA.md` §12.12; approval, actual Prisma/SQL migration, backfill, tests and release evidence remain open under AUD-004.

## 30.1 Actor and repository scope

Customer commands use a server-created authenticated-user actor. They do not use a platform Support Agent actor or organization membership as the authorization basis.

For every requester query or command, the repository predicate must include the current actor:

```ts
const caseRecord = await supportCaseRepository.findByIdAndRequester({
  caseId,
  requesterUserId: actor.userId,
});
if (!caseRecord) return err("RESOURCE_NOT_FOUND");
```

The case ID is a selector, never a credential. Do not first fetch an unrestricted case and rely on a later UI filter. Missing and foreign-requester cases use the same concealed not-found behavior. A requester may only read their own case and customer-visible messages.

A supplied organization, property, listing, application, tenancy, invoice or payment reference is optional routing context. Before linking it, validate that the actor has the exact current relationship required for that resource. Do not disclose whether an invalid/foreign resource exists. A case link does not grant access to that resource.

## 30.2 Create support case

**Route:** `POST /api/v1/me/support-cases`  
**Actor:** authenticated user  
**Idempotency:** required

Command DTO (illustrative):

```ts
type CreateSupportCaseCommand = {
  category: SupportCategory;
  subject: string;
  description: string;
  relatedResource?: {
    type: "organization" | "listing" | "application" | "tenancy" | "invoice" | "payment" | "maintenance";
    id: string;
  };
  locale?: string;
};
```

Never accept `requesterUserId`, `status`, `priority`, `queue`, `assignedTo`, `complaintFlag`, `statutoryFlag`, `visibility`, or staff-only classification from the customer. Derive requester from the authenticated actor; assign initial state/priority and routing on the server using approved policy. Do not promise a response time that has not been approved and staffed.

Transaction:
1. Validate strict DTO, content limits, category and locale.
2. Resolve the idempotency key and canonical request fingerprint.
3. If a related resource was supplied, perform relationship validation and store only an allowed typed link.
4. Insert the support case with server-derived requester, initial state and policy version.
5. Append the initial case event and durable notification/outbox intent in the same transaction.
6. Persist idempotency result and return the safe customer DTO.
7. Deliver acknowledgement asynchronously; delivery failure must not erase the case.

A duplicate key with the same fingerprint returns the same case/result. Same key with a different fingerprint returns the canonical idempotency conflict. A retry must not create a second case.

## 30.3 List and read own cases

**Routes:** `GET /api/v1/me/support-cases`, `GET /api/v1/me/support-cases/{caseId}`

- Scope every query by `requester_user_id = actor.userId`.
- Apply cursor pagination with a stable sort such as `created_at DESC, id DESC`; bind the cursor to the requester scope and filters.
- Return customer-safe fields only: public reference, subject, category label, customer-visible status, created/updated timestamps, last customer-visible activity and next customer action if approved.
- Do not expose internal queue, agent private notes, staff-only priority/severity, internal statutory review, access grants, organization-private metadata or raw linked-resource data.
- Case counts and unread indicators must be computed from customer-visible events only.
- Return the same not-found response for a foreign case and a nonexistent case.

## 30.4 Read customer-visible messages

**Route:** `GET /api/v1/me/support-cases/{caseId}/messages`

1. Resolve case by both ID and current requester.
2. Query only messages with the customer-visible classification.
3. Exclude internal notes at repository/projection level.
4. Serialize sender as a safe display class (for example, `you` or `Nestora support`); do not expose staff personal details unless an approved policy explicitly allows it.
5. Preserve message ordering and immutable creation time.
6. Never include private attachment URLs or raw evidence object keys. Secure evidence metadata and storage relationships are specified in `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md`; requester attachment routes remain disabled until CS-DEC-013, SUP-DB-005, the upload threat model, Security/Privacy approval, implementation and scanner/access/deletion tests are complete.

## 30.5 Customer reply

**Route:** `POST /api/v1/me/support-cases/{caseId}/messages`  
**Idempotency:** required

Command DTO:

```ts
type CreateCustomerSupportMessageCommand = {
  body: string;
};
```

The server derives sender and visibility. Reject unknown fields including `senderId`, `visibility`, `internal`, `recipientId`, `status`, `assignedTo` and attachment object keys. Apply content length, encoding, abuse and rate controls. Escape content on rendering; do not interpret customer content as HTML or Markdown with unsafe links.

Transaction:
1. Lock/read the case under requester scope.
2. Check case state allows a customer reply.
3. Deduplicate by idempotency key and fingerprint.
4. Insert a customer-visible message and append a case event.
5. Apply only the explicitly allowed reply transition (for example, `waiting_for_user` to `triaged`); do not allow the customer to set an arbitrary status.
6. Insert outbox notification intent for the assigned queue.
7. Commit message, event, transition, outbox and idempotency result atomically.

If the case is closed or a reply is not permitted in the current state, return a stable conflict. Never create an implicit new case as a retry fallback.

## 30.6 Customer reopen request

**Route:** `POST /api/v1/me/support-cases/{caseId}/reopen`

- Only the requester can issue the command.
- Only a `resolved` case is eligible in the initial policy; `closed` is not customer-reopenable.
- Require a concise reason and validate against the approved reopen window/policy version. The exact time window remains a Product/Support decision; until approved, do not invent a numeric duration or enable automatic reopen.
- Lock case, validate current state and policy, append event and outbox intent atomically.
- Reopen must not erase prior resolution, reset original received time or clear linked statutory/payment/security workflows.
- Reopen may return 409 when policy is unresolved or the case is outside the approved window.

## 30.7 Platform-agent commands remain separate

Platform routes use a current platform grant, exact `platform.support.*` permission and assigned-case scope. The customer requester actor cannot invoke agent commands. Agent reply and internal-note commands use distinct DTOs and projections; an internal note can never be converted into a customer message by changing a visibility field.

- `platform.support.reply`: create a customer-visible staff reply.
- `platform.support.note`: create an internal-only note.
- `platform.support.resolve`: record outcome and resolution event.
- `platform.support.reopen`: privileged staff reopen only if governance policy permits.
- `platform.support.assign`: assign/handoff with reason and assignment history.
- `platform.support.access_request`: request a separate narrow grant; it does not grant access immediately.
- `platform.support.access_revoke`: revoke an existing grant and block the next access.

Every agent command rechecks assignment, grant, permission, case state and any required step-up/approval at execution time.

## 30.8 Audit, events and tests

Required event/audit facts include case creation, customer reply, agent reply, internal note, status transition, assignment, reopen request, resolution, closure, authorization denial, idempotency replay and notification intent. Store actor, case, timestamp, request/correlation ID and policy version. Do not copy full message bodies into general audit logs.

Required negative tests:
- requester A cannot list/read/reply/reopen requester B's case;
- changing path ID, query, cursor or body requester ID cannot change scope;
- customer cannot set priority, status, assignee, queue, sender or message visibility;
- customer-visible message endpoint never returns internal notes;
- customer cannot access agent assignment, grant or internal audit metadata;
- customer cannot reopen a closed case;
- duplicate create/reply commands produce one case/message/event/outbox intent;
- same idempotency key with changed body conflicts;
- linked foreign organization/tenant/financial resource is concealed and not linked;
- support agent without assignment/grant cannot read customer records;
- grant expiry/revocation blocks the next protected access;
- notification failure does not roll back the durable case/message.

**Implementation status:** proposed application contract. It is not evidence that route handlers, persistence tables, notifications, staffing or the support desk are implemented.
