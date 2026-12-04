# Nestora — Authorization Architecture and Enforcement Contract

**Status:** Proposed server-side authorization specification  
**Product:** Nestora · **Market:** India first  
**API:** Versioned under `/api/v1` · **Language:** TypeScript strict  
**Architecture:** Modular monolith · **Persistence target:** PostgreSQL / Prisma

> This document defines how Nestora decides whether a principal may perform an operation on a specific resource. It is not a claim that authorization middleware, permission tables, policies, or RLS are implemented. Permission keys and role grants are owned by [ROLE-PERMISSIONS-MATRIX.md](ROLE-PERMISSIONS-MATRIX.md); route requirements are owned by [API-ROUTES.md](API-ROUTES.md). Unresolved policy decisions remain gates, not implicit grants.

---

## 1. Purpose and security objective

Authentication answers **who is making the request**. Authorization answers **whether that principal may perform this exact action on this exact resource, in this context, at this time**.

Nestora has independent authorization contexts:
- Platform operation of the Nestora SaaS.
- Owner/staff operation of a particular organization.
- Tenant self-service through a verified tenant profile and tenancy relationship.
- Applicant self-service through ownership of an application/viewing.
- Public access to explicitly published marketplace projections.
- Background execution through narrowly scoped workload identities.

The authorization system must prevent:
1. Cross-organization access and ID substitution.
2. Property-scope escalation by managers or operations staff.
3. Tenant-to-tenant disclosure.
4. Applicant access to internal review notes or another applicant's data.
5. Platform privilege being granted through organization role APIs.
6. Custom-role delegation beyond the delegator's authority.
7. Privilege persistence after membership, assignment, session, or grant revocation.
8. Sensitive actions without required step-up or independent approval.
9. Asynchronous workers acting on stale or caller-forged authority.
10. UI visibility or client-supplied claims being treated as a security boundary.

**Default: deny.** Every applicable authentication, security-plane, permission, resource-scope, relationship, state, risk, and approval check must pass.

## 2. Source-of-truth documents

| Concern | Canonical document | Authorization responsibility |
|---|---|---|
| Product intent and actors | PRD.md | Establishes features and user types |
| Business invariants | BUSINESS-RULES.md | Defines what must remain true |
| Role templates and permission keys | ROLE-PERMISSIONS-MATRIX.md | Defines grants, scope and delegation |
| Platform governance | ADMIN-GOVERNANCE.md | Defines privileged grants, support and break-glass |
| Authentication | AUTHENTICATION.md | Defines identity/session assurance, MFA and CSRF |
| Lifecycle guards | STATE-MACHINES.md | Defines allowed transitions |
| API inventory | API-ROUTES.md | Binds routes to permission/self-service/provider policy |
| Application use cases | API-BUSINESS-LOGIC.md | Defines request context and transaction-time checks |
| Data relationships | ERD.md and DATABASE-SCHEMA.md | Defines membership, grants and resource relations |
| Database integrity | DATABASE-CONSTRAINTS.md | Prevents cross-organization relational corruption |
| Privacy/retention | DATA-LIFECYCLE.md | Defines access, export, retention and legal hold |

If these documents conflict, do not resolve the issue by adding a broad permission. Identify the owner of the decision, update the affected contracts, and record technical decisions in ADR.md.

## 3. Security planes and principal types

Security planes are separate authorization contexts, not levels in one hierarchy.

| Plane | Principal | Authority source | Scope |
|---|---|---|---|
| Platform | Super Admin | Active platform grant, strong MFA/step-up and governance | Explicit platform permission |
| Platform | Platform Admin | Active platform grant | Exact assigned platform permissions |
| Platform | Support Agent | Platform grant plus assigned case and separate support access grant | Case-scoped minimum customer data |
| Customer self-service support | Authenticated user | Current user is the case requester; no platform grant | Own support case and customer-visible messages only |
| Platform | Finance Operations | Platform grant | Nestora SaaS finance scope only |
| Platform | Trust & Safety Moderator | Platform grant | Listing reports and moderation actions |
| Organization | Primary Owner | Current owner relationship and active membership | One organization |
| Organization | Manager | Active membership plus permissions | Assigned properties by default |
| Organization | Accountant | Active membership plus finance permissions | Organization or assigned-property scope |
| Organization | Operations Staff | Active membership plus operational permissions | Assigned properties |
| Organization | Custom Role Member | Active membership plus explicit allowed grants | Explicit organization/property scope |
| Tenant | Linked Tenant | Verified user-to-tenant-profile link and tenancy relationship | Own eligible tenant resources |
| Applicant | Applicant | Authenticated identity or approved guest claim capability | Own application/viewing |
| Public | Public visitor | No authenticated grant | Published public allow-list only |
| System | Worker/service principal | Workload identity plus trusted durable job scope | Specific job/resource/organization |

Prohibitions:
- Platform grants do not create organization membership.
- Organization membership does not create platform grants.
- Tenant status does not imply organization staff privileges.
- Co-occupancy does not grant access to every occupant's private records.
- Support access does not make the agent the customer.
- Customer support self-service is not platform support access: `/me/support-cases` is scoped by `requester_user_id = current authenticated user` and cannot read internal notes or linked customer business records.
- A customer-supplied organization/resource ID is routing context only; validate the caller's current relationship before creating a typed case link.
- Case requester ownership does not confer access to another participant, proxy or co-occupant; those relationships require an approved participant policy.
- A job payload does not become a human actor or prove authorization by itself.

## 4. Trusted actor context

Authorization consumes a server-created discriminated actor context. Build it from verified session state and current database-backed grants; never deserialize it from request JSON, query parameters, headers, or browser state.

Illustrative TypeScript contract:

~~~ts
type PlatformPermissionKey = `platform.${string}`;
type OrganizationPermissionKey = string & {
  readonly __brand: "OrganizationPermissionKey";
};

interface ActorBase {
  userId: string;
  requestId: string;
  sessionId: string | null;
  authenticatedAt: string;
  securityContextVersion: number;
}

interface PlatformActor extends ActorBase {
  kind: "platform";
  grantId: string;
  grantVersion: number;
  permissions: readonly PlatformPermissionKey[];
  mfaAssurance: "none" | "totp" | "webauthn" | "hardware_key";
  privilegedSessionExpiresAt: string;
}

interface OrganizationActor extends ActorBase {
  kind: "organization";
  organizationId: string;
  membershipId: string;
  membershipVersion: number;
  permissions: readonly OrganizationPermissionKey[];
  propertyIds: readonly string[];
  roleGrantVersion: number;
}

interface TenantActor extends ActorBase {
  kind: "tenant";
  tenantProfileId: string;
  tenantLinkVersion: number;
}

interface ApplicantActor extends ActorBase {
  kind: "applicant";
  applicationIds: readonly string[];
  claimVersion: number;
}

interface PublicActor {
  kind: "public";
  requestId: string;
}

interface WorkloadActor {
  kind: "workload";
  workloadId: string;
  allowedJobTypes: readonly string[];
  organizationIds: readonly string[];
  requestId: string;
  traceId: string;
}

type TrustedActorContext =
  | PlatformActor
  | OrganizationActor
  | TenantActor
  | ApplicantActor
  | PublicActor
  | WorkloadActor;
~~~

The production type must derive permission unions from the canonical permission registry rather than arbitrary strings. Do not use a universal `isAdmin` or caller-provided role flag.

### 4.1 Actor context construction

For a cookie-authenticated human request:

1. Parse the opaque session cookie.
2. Hash/lookup the session token.
3. Verify session is unexpired and unrevoked.
4. Verify the user is active and required authentication assurance is satisfied.
5. Resolve the security plane from the route, not from client claims.
6. For organization routes, resolve current membership and organization status.
7. Load current grants and property assignments, or validate a short-lived cache against current versions.
8. For tenant routes, resolve verified tenant-profile link and relevant tenancy/occupant relation.
9. For platform routes, resolve an active platform grant and privileged-session/MFA assurance.
10. Construct a trusted discriminated context with request and trace metadata.

An organization ID in the URL is a requested context selector. It must match current authorized membership. The browser cannot set the actor's organization or permission list.

### 4.2 Request context is not durable authority

Do not serialize the whole actor context into a long-lived JWT and assume it remains valid. Sessions authenticate; grants, memberships, assignments, organization state and resource relationships are re-evaluated according to risk and freshness policy.

A delayed job or approval must not reuse request-time permission indefinitely. Re-resolve the actor and current policy at execution time, or validate an approved authorization snapshot with explicit scope, expiry and revocation behavior.

## 5. Permission model: RBAC plus resource/relationship policy

Nestora combines:
- **RBAC:** a role bundles stable capability keys.
- **ABAC:** attributes such as organization status, resource state, actor assurance, risk tier, grant expiry and policy version affect the decision.
- **ReBAC:** membership, property assignment, tenant-profile link, tenancy/occupant relation, applicant ownership and support-case relation connect actor to resource.

A role permission is necessary but not sufficient. A manager with `invoice.read` still reads only invoices whose tenancy belongs to an assigned property. A tenant needs the verified tenant-profile and tenancy relationship, not merely an invoice ID.

### 5.1 Permission registry metadata

Every permission key must have one central registry entry:

| Field | Required meaning |
|---|---|
| key | Stable namespaced capability; immutable once used |
| securityPlane | Exactly one: platform or organization |
| resourceType | Resource family evaluated |
| action | Read/create/update/transition/download/admin action |
| sensitivity | Routine, sensitive, high-risk or critical |
| scopeMode | Platform, organization, assigned property, relationship, own resource |
| defaultRoleGrants | Explicit role templates; absent means deny |
| delegable | Whether and by whom it may be delegated |
| stepUpClass | Required recent authentication assurance |
| approvalPolicy | Maker-checker/independent approval requirement |
| auditPolicy | Successful/denied/sensitive-read audit requirement |
| registryVersion | Version for audit and cache invalidation |

The registry is not a substitute for the role matrix. The role matrix decides which templates receive each permission and what scope is permitted.

### 5.2 Permission namespaces

- Organization permissions use keys such as `property.read`, `tenancy.activate`, `payment.confirm`.
- Platform permissions use `platform.*`.
- Tenant/applicant/public access is represented by relationship/public policies, not organization staff grants.
- Workload capabilities are job permissions with explicit job-type and resource scope.
- Unknown keys fail closed.
- No organization custom role may contain `platform.*`.

## 6. Resource scope model

| Scope | Required proof | Typical operations |
|---|---|---|
| platform | Active platform grant and platform permission | Platform governance |
| organization | Active membership and organization permission | Workspace settings/reports |
| assigned_properties | Organization permission plus active property assignment | Manager/operations work |
| single_property | Scoped resolution to one property | Property/unit/listing mutation |
| related_tenancy | Verified tenant link and eligible tenancy/occupant relation | Tenant invoice/agreement/maintenance |
| own_resource | Ownership/claim relationship | Applicant application/viewing |
| public_published | Canonical record is currently published and allow-listed | Marketplace search/detail |
| case_scoped | Assigned support case plus active temporary grant | Narrow support investigation |
| system_job_scope | Workload identity, job type and trusted target | Billing/notification/reconciliation job |

### 6.1 Organization scope algorithm

For organization resource R:

1. Establish an OrganizationActor.
2. Require actor.organizationId to equal the requested organization selector.
3. Verify organization is active, or this exact action is allowed in a documented suspended/read-only mode.
4. Resolve R by `(organization_id, resource_id)`, not by global ID alone.
5. Check exact permission key.
6. Resolve resource property and ancestry from authoritative records.
7. If the permission is property-limited, require an active assignment for that property.
8. Check resource state and action-specific business guard.
9. Apply step-up/approval where required.
10. Recheck mutable grants/resource facts inside the transaction before commit for sensitive commands.

### 6.2 Property scope inheritance

- A unit inherits property scope only by resolving its canonical parent property.
- Floor/building must belong to the same property and organization.
- A listing inherits scope from its rental unit and property.
- An application/viewing inherits scope from listing/unit/property.
- A tenancy inherits scope from its rental unit/property.
- Tenant financial/document resources inherit scope through tenancy and tenant-profile relationships.
- A client-supplied property ID is never authoritative if the resource's real parent differs.

A mismatch in any ancestry relation denies the request. Do not authorize one parent ID and then load a child attached to a different parent.

### 6.3 Accountant scope

Accountant scope is not universally organization-wide. It is a configured grant. Financial queries must:
- use configured organization/property scope;
- return only fields required for the finance task;
- avoid unrelated identity documents/contact details;
- apply invoice/payment/expense resource relationships;
- not use finance permission to grant maintenance, tenant-document or platform finance access.

An unconfigured scope is deny or the narrowest explicitly approved scope.

## 7. Tenant, co-occupant and applicant authorization

### 7.1 Tenant access

A tenant request must establish:
1. Active authenticated user.
2. Verified user-to-tenant-profile link.
3. Resource belongs to an organization and tenancy.
4. Tenant profile is an eligible occupant/tenant for that tenancy and resource.
5. Requested operation is permitted for that relationship and tenancy state.
6. Data category is visible under business/privacy policy.

Examples:
- Tenant may read their own eligible invoice and receipt.
- Tenant may not read another tenant's invoice by path-ID substitution.
- Co-occupant does not automatically gain another occupant's documents, payment references or private contact information.
- Former-tenant access follows explicit history/retention policy; it is not automatically perpetual.

### 7.2 Applicant access

Applicants access only their own application/viewing:
- authenticated submissions resolve ownership to user ID;
- guest submissions use a high-entropy, purpose-bound, expiring claim capability stored hashed;
- guest capability must not reveal unrelated application fields;
- withdrawal is allowed only in states defined by STATE-MACHINES;
- internal notes, reviewer-only fields and other applicant data are never returned.

### 7.3 Public access

Public listing reads:
- query only canonical published records;
- select an explicit public DTO;
- exclude owner/staff private contacts, tenant details, private documents, moderation notes and unpublished inventory;
- re-check canonical publication state on detail and before application/viewing submission;
- treat search indexes and caches as projections, not proof of authorization.

## 8. Platform governance and support access

Platform authority is separately granted and separately resolved. Even Platform Super Admin access does not create a general entitlement to browse customer financial or identity data.

- Platform Admin performs only assigned platform permissions.
- Finance Operations is limited to Nestora SaaS finance and approved settlement/payout workflows; it does not inherit owner rent books.
- Trust & Safety reviews moderation context and performs moderation actions; it cannot alter customer tenancy, invoice, payment or ledger.
- Support Agent sees assigned ticket metadata and customer-provided context by default.
- Customer-resource access needs a separate support grant bound to case, target scope, reason, approver, start/expiry and permitted operations.
- Support defaults to read-only, no impersonation, minimum necessary data and per-access audit.
- Every support read rechecks case assignment, grant, expiry and requested resource.

Support access must not reuse normal platform permission to access tenant documents or owner ledgers.

## 9. Permission evaluation algorithm

The decision is the conjunction of applicable controls:

1. Actor context is authentic and active.
2. Security plane matches route and action.
3. User/account/session/grant/membership is active.
4. Requested permission exists and is granted in this context.
5. Scope is sufficient and resource ancestry coherent.
6. Required property/tenant/applicant/case relationship exists.
7. Organization and resource states permit the action.
8. Explicit deny, suspension or legal restriction is absent.
9. Required step-up is fresh, action-bound and unused.
10. Required approval is valid and bound to the same payload.
11. Current database facts still satisfy policy inside the transaction.

No check is skipped because a prior check passed in the UI, middleware, cache, search index or an earlier request.

### 9.1 Decision result

~~~ts
type AuthorizationReason =
  | "ALLOWED"
  | "UNAUTHENTICATED"
  | "ACCOUNT_INACTIVE"
  | "SESSION_REVOKED"
  | "WRONG_SECURITY_PLANE"
  | "GRANT_INACTIVE"
  | "PERMISSION_UNKNOWN"
  | "PERMISSION_MISSING"
  | "ORGANIZATION_SCOPE_MISMATCH"
  | "ORGANIZATION_INACTIVE"
  | "RESOURCE_NOT_IN_SCOPE"
  | "PROPERTY_NOT_ASSIGNED"
  | "RELATIONSHIP_NOT_VERIFIED"
  | "RESOURCE_STATE_BLOCKED"
  | "STEP_UP_REQUIRED"
  | "APPROVAL_REQUIRED"
  | "APPROVAL_INVALID"
  | "EXPLICIT_DENY";

interface AuthorizationDecision {
  allowed: boolean;
  reason: AuthorizationReason;
  policyVersion: string;
  auditRequired: boolean;
}
~~~

Internally retain stable reason codes. Externally use ERROR-HANDLING.md/API-CONTRACTS.md. A non-disclosing 404 may be appropriate when 403 would reveal another organization's resource.

## 10. Use-case enforcement pattern

Authorization belongs in the application use case, supported by reusable policies and scoped repositories. Route-level guards improve consistency but do not replace resource checks in use cases.

~~~ts
interface AuthorizeInput<P extends string> {
  actor: TrustedActorContext;
  permission: P;
  resource: {
    organizationId: string;
    resourceType: string;
    resourceId: string;
    propertyId?: string;
    relatedTenancyId?: string;
  };
  actionClass?: string;
}

interface AuthorizationPolicy {
  authorize<P extends string>(
    input: AuthorizeInput<P>,
  ): Promise<AuthorizationDecision>;
}
~~~

Illustrative tenancy command:

~~~ts
async function activateTenancy(input: {
  actor: OrganizationActor;
  organizationId: string;
  tenancyId: string;
}) {
  const tenancy = await tenancyRepository.findForOrganization({
    organizationId: input.organizationId,
    tenancyId: input.tenancyId,
  });
  if (!tenancy) throw new NotFoundError();

  const decision = await authorization.authorize({
    actor: input.actor,
    permission: "tenancy.activate",
    resource: {
      organizationId: tenancy.organizationId,
      resourceType: "tenancy",
      resourceId: tenancy.id,
      propertyId: tenancy.propertyId,
    },
    actionClass: "tenancy.activation",
  });
  if (!decision.allowed) throw new ForbiddenError(decision.reason);

  return transactionRunner.run(async (tx) => {
    const current = await tenancyRepository.findForUpdate({
      tx,
      organizationId: input.organizationId,
      tenancyId: input.tenancyId,
    });
    await tenancyPolicy.assertCanActivate(current);
    await authorization.assertCurrentInsideTransaction({
      tx,
      actor: input.actor,
      permission: "tenancy.activate",
      organizationId: input.organizationId,
      propertyId: current.propertyId,
    });
    const activated = current.activate();
    await tenancyRepository.save(tx, activated);
    await auditRepository.append(tx, buildTenancyActivatedAudit(input, activated));
    await outboxRepository.append(tx, buildTenancyActivatedEvent(activated));
    return tenancyMapper.toResult(activated);
  });
}
~~~

This is architectural pseudocode; the production implementation must use actual module ports and transaction APIs. The initial policy decision does not permit skipping transaction-time state/grant checks.

## 11. Repository and query authorization rules

Repository methods make scope visible in their signatures:

~~~ts
interface InvoiceRepository {
  findByIdForOrganization(input: {
    organizationId: string;
    invoiceId: string;
  }): Promise<Invoice | null>;

  listForAssignedProperties(input: {
    organizationId: string;
    propertyIds: readonly string[];
    cursor?: string;
  }): Promise<InvoicePage>;

  findForTenant(input: {
    tenantProfileId: string;
    tenancyId: string;
    invoiceId: string;
  }): Promise<TenantInvoice | null>;
}
~~~

Avoid unscoped `findById(id)` for organization-facing records. Rules:
- include organization ID in every query and mutation predicate;
- resolve property through authoritative parent relations;
- use same-organization composite FKs;
- never rely only on a globally unique UUID;
- verify update/delete row counts;
- avoid broad ORM include graphs that fetch unnecessary private fields;
- return purpose-specific DTOs, not database rows.

### 11.1 Field-level minimization

Permission to read a resource is not permission to read every field:
- Operations Staff may need a tenant name/contact window, not identity documents or rent ledger.
- Accountant may need rent/payment facts, not private agreement/ID images.
- Support sees only fields within a case grant.
- Public visitors see approved listing fields only.

Projection rules must be testable and versioned with DTOs.

## 12. Role assignment, custom roles and grant ceilings

The role matrix owns baseline role grants. Enforcement requirements:

1. Actor has `role.assign`/`role.manage` for the target organization and action.
2. Actor possesses the permission being delegated.
3. Permission is delegable by actor's grant policy.
4. Requested scope is a subset of actor's authority.
5. Permission is not in protected/forbidden delegation set.
6. Target member is active and belongs to the same organization.
7. Target role is not a platform or primary-owner role.
8. No explicit deny, organization suspension or approval restriction blocks the grant.
9. Built-in templates are versioned/code-owned.
10. Grant/revoke changes are audited with before/after permission and scope diffs.

A role grant does not make its creator owner of the recipient's resources. Property assignments are separate and must be checked in addition to permission.

## 13. Sensitive actions, step-up and maker-checker

Permission is necessary but not sufficient for sensitive commands.

| Action | Minimum authorization controls |
|---|---|
| Ownership transfer | Current-owner proof, incoming-owner acceptance, step-up, atomic owner/membership update, audit |
| Platform grant create/revoke | Platform grant permission, MFA/step-up, independent approval per governance policy |
| Support access | Assigned case, reason, narrow grant, approved scope, expiry, read-only default, audit |
| User/organization suspension | Exact platform permission, reason, review/appeal policy, audit |
| Listing moderation removal | Trust & Safety permission, evidence, action scope/expiry and appeal policy |
| Tenancy activation | Organization/property scope, exact permission, lifecycle guard and overlap control |
| Invoice issue/void/credit | Billing permission, immutable snapshot, reason/accounting rule and idempotency |
| Offline submission confirm/reject | Separate payment.confirm permission, current membership/property scope, evidence verification and maker-checker; submitter self-confirm denied by default |
| Refund | Refund permission, refundable balance reservation, provider evidence and independent approval if required |
| Deposit deduction/refund | Deposit permission, tenancy scope, evidence/reason and held-balance guard |
| Ledger post/reversal | Accounting permission, balanced journal, immutable source and approval |
| Sensitive export/download | Export scope, purpose, permission, authorization at creation and download |
| Security/contact change | Recent re-authentication/step-up and verified destination |

### 13.1 Approval binding

An approval binds action key, requester/grant, target/scope, exact material payload or hash, reason/evidence, approver, policy version, expiry and one-time execution status.

If amount, target, recipient, scope or other material input changes, invalidate the approval. Approval does not bypass execution-time rechecks.

### 13.2 Separation of duties

Where maker-checker applies, requester and approver must be different users. Two sessions or browsers belonging to the same user are not independent approval. Small workspaces need an explicitly approved fallback; never silently turn off separation of duties.

## 14. Revocation, suspension and stale authorization

Authorization reflects current state:
- User suspension/closure denies protected access and revokes/blocks sessions.
- Session revocation is checked server-side.
- Membership removal/suspension denies organization permissions.
- Property assignment revocation denies permissions relying on that assignment.
- Role permission removal invalidates derived grants.
- Platform/support grant expiry or revocation blocks subsequent access.
- Organization suspension follows the approved access policy.
- Tenant link revocation blocks tenant self-service access.
- Applicant claim revocation/expiry blocks guest capability use.

High-risk operations recheck current grant/version under transaction or equivalent reliable concurrency boundary. If role revocation races with a financial/destructive command, the serialization policy defines which operation wins and tests prove it.

## 15. Caching and authorization freshness

Permission caches are optimization only, never source of authority.

Cache keys include applicable dimensions:
- user ID and security plane;
- organization ID or platform grant;
- membership/grant version;
- role template/version;
- property assignment/version;
- account/session security version;
- permission registry/policy version.

Invalidate or version-bump on role grant/revoke, member suspend/remove, assignment change, ownership transfer, platform/support grant change, organization status change, tenant-link revocation and security-sensitive account events.

Rules:
- no long-lived JWT role claims;
- no shared public CDN cache for private decisions;
- sensitive permissions bypass stale caches or verify current version at transaction time;
- cache failure fails closed for protected mutations;
- define measured revocation propagation before production;
- queued jobs/exports re-check at execution/download.

**Decision required:** exact propagation objective and the use of Redis version counters versus direct database checks.

## 16. Asynchronous workers and service principals

Workers do not inherit the enqueuing user's permission indefinitely.

### 16.1 System-owned scheduled work

Example: recurring invoice generation. Worker uses workload identity and approved job capability. It must:
- verify job type is allowed for workload;
- derive organization/period from durable trusted scheduler state;
- check organization/tenancy eligibility from database;
- obey same business rules and database constraints as HTTP command;
- use idempotency and narrow transaction;
- record system actor and source job/event IDs;
- reject arbitrary organization/resource scope from untrusted queue payloads.

### 16.2 User-requested deferred work

Example: export or deferred command. Store a minimal versioned authorization snapshot only when policy permits. At execution:
- re-check user/account and grant/membership state;
- re-check resource relationship and scope;
- reject or pause if access was revoked;
- do not broaden scope beyond original request;
- at download, authorize the current downloader separately.

A system worker can perform a system-owned operation; it cannot impersonate a human requester.

## 17. Uploads, documents and downloads

### 17.1 Upload intents

An upload intent is authorized against a specific organization, parent, actor, object category, visibility, max size/type and expiry.

- `property.media.upload`, `unit.media.upload`, and `maintenance.attachment.upload` authorize creation for a specific parent.
- `media.upload.complete` completes an existing intent; it cannot change parent, organization, visibility or uploader.
- Verify object key belongs to the server-created intent and expected storage prefix.
- Re-check parent still exists and remains in scope at completion.
- Scan/validate object before it becomes trusted or public.
- A client URL is not proof that object is safe or belongs to organization.
- `media.delete` means detach/archive only where historical references permit.

### 17.2 Sensitive document access

`document.read` does not automatically grant access to tenant identity documents, executed agreements, financial evidence or support-case material. Apply the owning module's relationship and purpose policy on every download.

- Resolve document to its parent and organization.
- Verify permission and resource relationship.
- Audit sensitive downloads.
- Issue short-lived private signed access only after authorization.
- Avoid permanent object URLs.
- Consider signed URL revocation limitations; proxy downloads if immediate revocation is required.

## 18. Organization suspension and read-only behavior

Suspension is a business/control state, not deletion. Every organization route consults the approved suspended-mode policy.

Possible policy classes include blocking interactive writes, allowing owner read-only views, permitting limited reconciliation/export, and allowing provider/webhook finalization or system recovery. These examples are not assumed defaults. Do not accidentally block payment finalization or recovery, and do not allow suspended customers to create new obligations.

**Decision required:** suspended-mode read/write actions and platform override governance.

## 19. API enforcement pipeline

For protected routes:
1. Apply request-size/content-type, rate-limit, origin and CSRF checks.
2. Resolve request/correlation ID.
3. Authenticate session, provider or workload identity.
4. Establish route security plane.
5. Resolve current actor context.
6. Parse path/query/body with Zod.
7. Resolve resource with organization/relationship-scoped repository.
8. Evaluate exact permission and scope.
9. Evaluate state-machine/business rules.
10. Evaluate step-up/approval.
11. Invoke one application use case.
12. Revalidate grants/resource facts inside transaction for high-risk commands.
13. Write mandatory audit and outbox atomically with mutation.
14. Serialize explicit DTO and map safe errors.

Route guards are useful for early rejection but do not replace use-case checks. Group-level authenticated middleware is not enough.

## 20. Error behavior and non-disclosure

| Case | External response guidance |
|---|---|
| No valid session | 401 |
| Missing permission | 403 or non-disclosing 404 |
| Resource existence could leak across organization | Prefer stable 404 |
| Invalid lifecycle state | 409 |
| Missing step-up/approval | Stable precondition/conflict code |
| Expired/revoked support grant | Deny and audit as required |
| Rate limited | 429 |
| Unknown permission registry entry | Fail closed; safe server error plus security telemetry |

Never reveal whether a private resource exists in another organization, another user's phone/email, hidden relationships, internal moderation/support notes, policy internals, raw grant IDs, session tokens, OTPs, access tokens or stack traces.

## 21. Audit and observability

Record relevant authorization facts for sensitive actions:
- actor/service identity and security plane;
- request/trace/job/correlation ID;
- permission key and policy version;
- organization/resource type/resource ID where safe;
- allow/deny and stable reason category;
- grant/assignment version where needed;
- step-up/approval reference;
- timestamp and result.

Audit platform grant changes, org role/assignment changes, ownership transfers, support access, sensitive reads/downloads, exports, repeated scope probing and denied critical operations as policy requires.

Do not write raw documents, credentials, OTPs, session tokens, payment credentials or full private request bodies into audit/logs. Metrics must avoid high-cardinality identifiers.

## 22. Database integrity and optional row-level security

Authorization is an application policy; PostgreSQL integrity prevents inconsistent relationships. Use:
- same-organization composite FKs;
- organization predicates in every scoped query;
- uniqueness/exclusion constraints for ownership and tenancy;
- restrictive deletion for financial/legal history;
- transaction-safe checks for balances and approvals.

RLS is optional defense in depth, not assumed. Before enabling:
- document covered tables;
- define application, worker, migration and support DB roles;
- set tenant context safely per transaction/connection;
- ensure pooled connections cannot leak context;
- handle worker contexts without broad bypass;
- test owner, tenant, support and platform contexts;
- understand superuser/BYPASSRLS/table-owner behavior;
- verify migrations and backups with policies enabled.

Do not enable partial RLS and claim complete tenant isolation. Composite FKs and scoped repository methods remain required.

## 23. Authorization decision table

| Request | Required proof | Expected result |
|---|---|---|
| Manager reads assigned unit | Membership + unit.read + property assignment | Allow scoped DTO |
| Manager reads unassigned property | Assignment absent | Deny |
| Accountant reads authorized invoice | Finance permission + configured scope | Allow minimized finance DTO |
| Accountant reads tenant identity document | Finance permission only | Deny |
| Tenant reads own invoice | Verified link + eligible tenancy + invoice relation | Allow own DTO |
| Tenant reads another tenant invoice | Relationship absent | Deny/non-disclosing 404 |
| Applicant reads own application | Own identity/claim + state relation | Allow applicant DTO |
| Applicant reads staff note | Field is staff-only | Deny field |
| Finance Ops reads SaaS subscription reconciliation | Platform grant + finance scope | Allow |
| Finance Ops reads owner rent invoice | Platform role only | Deny |
| Support opens private agreement | No document-scoped case grant | Deny |
| Support reads permitted case metadata | Active case + scoped grant + expiry | Allow and audit |
| Org custom role calls platform route | Wrong plane | Deny |
| Worker processes billing event | Workload identity + allowed job + trusted scope | Allow only eligible period |
| Revoked Manager replays old request | Membership/assignment/grant inactive | Deny |
| Public visitor reads unpublished listing | Not published | Deny/not found |
| Media completion changes upload parent | Parent differs from stored intent | Deny |
| User downloads export after access revoke | Download-time permission absent | Deny |

## 24. Required authorization test strategy

Use unit tests for policy logic, API tests for route wiring and real PostgreSQL integration tests for grant/assignment integrity and concurrency.

### 24.1 Platform plane tests
1. Super Admin has no automatic organization membership.
2. Organization owner cannot call platform administration.
3. Platform Admin cannot promote self to Super Admin.
4. Finance Operations cannot read owner rent books.
5. Trust & Safety cannot change customer invoice/payment/ledger.
6. Support cannot read customer private data without scoped grant.
7. Expired/revoked support grant blocks the next request.
8. Support reads are audited and case-scoped.

### 24.2 Organization plane tests
9. Same user may have different roles in two organizations; no grant leakage.
10. Organization ID substitution is rejected.
11. Manager is denied on unassigned property and descendants.
12. Revoked assignment blocks unit/listing/application/tenancy/invoice/maintenance access.
13. Accountant finance scope is limited to configured properties.
14. Operations Staff cannot issue/void invoices, confirm refunds or read financial reports without explicit grants.
15. Custom role cannot contain platform/owner-transfer/protected governance keys.
16. Delegated grant cannot exceed actor's permission/scope ceiling.
17. Suspended membership/organization policy is enforced.
18. Owner transfer preserves exactly one owner and invalidates stale context.

### 24.3 Tenant/applicant/public tests
19. Tenant A cannot read tenant B invoice/agreement/payment/receipt/maintenance.
20. Co-occupant cannot read another occupant's private document.
21. Former tenant access follows configured history policy.
22. Applicant cannot read another application or staff-only note.
23. Guest claim capability is hashed, purpose-bound, expiring and revocable.
24. Public visitor cannot access unpublished listing or moderation details.
25. Public DTO contains no private owner/tenant/workspace fields.

### 24.4 Sensitive action and concurrency tests
26. Expired/wrong-action step-up is rejected.
27. Approval bound to a different amount/resource/payload is rejected.
28. Requester cannot approve own maker-checker action.
29. `payment.record_offline` cannot create a confirmed payment; `payment.confirm` is independently required.
30. A pending offline submission has no payment/allocation/ledger/receipt side effect.
29. Revocation racing a sensitive command follows deterministic transaction policy.
30. Export creation and download each check current authority.
31. Worker with forged resource/organization scope is rejected.
32. Upload completion cannot switch parent/visibility/organization.
33. Unknown/missing permission key fails closed.
34. Route-to-registry drift test detects missing keys.
35. RLS (if adopted) resists connection-pool context leakage and privilege bypass misuse.

Use two independent PostgreSQL sessions and synchronization barriers for races. Mocks cannot prove owner, membership, allocation or tenancy constraints under concurrency.

## 25. Authorization implementation rollout

1. Freeze permission registry and security-plane metadata.
2. Decide M0 built-in role templates and seed version.
3. Decide platform grant governance and support access before enabling platform routes.
4. Implement trusted actor discriminated unions and context factories.
5. Implement scoped repository interfaces and resource resolvers.
6. Implement shared authorization policy and unit tests.
7. Validate a property read/update vertical slice end-to-end.
8. Add manager property assignment and tenant relationship checks.
9. Add sensitive-action step-up/approval and audit/outbox integration.
10. Add cache versioning only after direct DB correctness is proven.
11. Add permission-registry vs route drift tests and ID-substitution tests.
12. Add workload/service identity.
13. Evaluate RLS separately; do not bundle partial RLS into initial role implementation.
14. Roll out new permissions as explicit grants; never grant new keys by default.
15. Mark implementation complete only after code, migrations, tests and deployment evidence exist.

## 26. Unresolved authorization decisions

This list supplements RBAC-DEC-001..025 in ROLE-PERMISSIONS-MATRIX.md and GOV-DEC-001..017 in ADMIN-GOVERNANCE.md.

| ID | Decision | Blocks |
|---|---|---|
| AUTHZ-DEC-001 | Exact M0 role templates and built-in grant versions | Role seeding |
| AUTHZ-DEC-002 | Custom role availability and who may delegate role.assign/role.manage | Role editor |
| AUTHZ-DEC-003 | Accountant default scope: organization-wide or assigned properties | Finance query policy |
| AUTHZ-DEC-004 | Manager tenancy approval/activation and offline-payment rights | Sensitive workflows |
| AUTHZ-DEC-005 | Billing-run execution permission and approval model | Manual recurring billing |
| AUTHZ-DEC-006 | Document categories and field-level scope for staff roles | Document download |
| AUTHZ-DEC-007 | Revocation freshness for caches, exports, workers and signed URLs | Cache design |
| AUTHZ-DEC-008 | Organization suspended mode and system recovery exceptions | Suspension enforcement |
| AUTHZ-DEC-009 | Support case data scope, consent/exception and no-impersonation policy | Support tooling |
| AUTHZ-DEC-010 | Audit denied-access classes and retention/volume policy | Authorization audit |
| AUTHZ-DEC-011 | RLS adoption or explicit non-adoption | Database defense in depth |
| AUTHZ-DEC-012 | Step-up freshness/action classes for owner-level operations | Sensitive commands |
| AUTHZ-DEC-013 | Maker-checker thresholds and sole-owner fallback | Financial controls |

Unresolved capabilities stay disabled or deny by default.

## 27. Implementation acceptance checklist

- [ ] Trusted actor context is server-created and discriminated by security plane.
- [ ] Session, account and grant status are current and revocable.
- [ ] Every route maps to permission, self-service, public, provider or workload policy.
- [ ] Every route permission exists in central registry and role matrix.
- [ ] Unknown permissions deny.
- [ ] Organization/resource lookup is scoped with organization ID.
- [ ] Property ancestry/assignment is checked on descendant resources.
- [ ] Tenant/applicant access uses verified relationships.
- [ ] Public DTOs are allow-listed.
- [ ] Platform and organization grants are separate.
- [ ] Custom roles/delegation ceilings are enforced server-side.
- [ ] Sensitive actions require current step-up/approval where configured.
- [ ] Transaction-time checks protect sensitive mutations.
- [ ] Revocation invalidates caches/deferred access within approved targets.
- [ ] Workers use workload identity and narrow job scope.
- [ ] Upload/download/exports re-check resource scope.
- [ ] Audit is privacy-safe and attributable.
- [ ] Composite FKs and constraints support tenant isolation.
- [ ] PostgreSQL integration, negative, concurrency and E2E tests pass.
- [ ] RLS status is explicit; no partial deployment is described as complete.
- [ ] Open decisions are approved or affected capabilities remain gated.
- [ ] Typecheck, lint, tests and build pass after implementation.

## 28. Related documents

- [PRD.md](PRD.md)
- [BUSINESS-RULES.md](BUSINESS-RULES.md)
- [ROLE-PERMISSIONS-MATRIX.md](ROLE-PERMISSIONS-MATRIX.md)
- [ADMIN-GOVERNANCE.md](ADMIN-GOVERNANCE.md)
- [AUTHENTICATION.md](AUTHENTICATION.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [API-ROUTES.md](API-ROUTES.md)
- [API-BUSINESS-LOGIC.md](API-BUSINESS-LOGIC.md)
- [API-CONTRACTS.md](API-CONTRACTS.md)
- [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md)
- [DATABASE-CONSTRAINTS.md](DATABASE-CONSTRAINTS.md)
- [SECURITY.md](SECURITY.md)
- [DATA-LIFECYCLE.md](DATA-LIFECYCLE.md)
- [ERROR-HANDLING.md](ERROR-HANDLING.md)
- [TESTING.md](TESTING.md)

**Next recommended work:** implement permission-registry and API-route drift tests only after the TypeScript source baseline exists. Until then, keep these as documented requirements and reconcile changed route keys in both this contract and ROLE-PERMISSIONS-MATRIX.md.
