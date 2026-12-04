# Nestora — Role and Permissions Matrix

**Status:** Proposed authorization baseline for product-owner and security review  
**Product:** Nestora  
**Market:** India first  
**Language:** TypeScript strict  
**Architecture:** Modular monolith  
**Authentication:** Custom server-managed sessions  
**Authorization model:** RBAC + resource/relationship-based policy checks  
**Database:** PostgreSQL + Prisma

> This document defines role templates, permission keys, scope rules, and privilege boundaries for Nestora. It is the authorization design target, not a statement that roles or permissions are implemented. High-risk approval thresholds and support-access policies require explicit approval before launch.

---

# 1. Purpose and security model

Nestora has two separate security planes:

1. **Platform control plane:** operates Nestora as a SaaS platform.
2. **Organization control plane:** operates one property owner's workspace.

These planes must never be merged into one role hierarchy.

- A Platform Super Admin does not automatically become a member or owner of any organization.
- A Platform Admin does not automatically receive access to owner rent records.
- An Organization Owner does not receive platform moderation or user-administration privileges.
- A Tenant is not an organization staff role.
- A user's role in one organization does not imply the same role in another organization.
- A role name alone never authorizes a request. Authorization requires permission plus scope, resource relationship, and state checks.

Use role-based access control (RBAC) to assign permission bundles, combined with attribute/resource-based checks (ABAC/ReBAC) for organization, property, tenancy, ownership, assignment, actor relationship, status, and sensitive-action policies.

Default decision: **deny** unless every required check passes.

# 2. Security principals

| Principal | Security plane | How authority is established |
|---|---|---|
| Platform Super Admin | Platform | Active platform grant, MFA/step-up, platform permission and required approval |
| Platform Admin | Platform | Active platform grant and permitted platform action |
| Support Agent | Platform | Active support grant plus assigned case and narrow time-limited customer access grant, where approved |
| Finance Operations | Platform | Active grant and platform finance permission; only Nestora SaaS financial scope by default |
| Trust & Safety Moderator | Platform | Active moderation grant and listing/report scope |
| Primary Owner | Organization | Authenticated user is current primary owner and active member |
| Manager | Organization | Active membership, role grant, permission and assigned property scope |
| Accountant | Organization | Active membership, finance role grants, configured organization/property scope |
| Operations Staff | Organization | Active membership, operational permissions, assigned property scope |
| Custom Role Member | Organization | Active membership and explicitly granted allowed permissions/scope |
| Tenant | Relationship-based | Verified linked tenant profile plus applicable tenancy/resource relationship |
| Applicant | Relationship-based | Verified/authenticated identity or approved guest token plus own application/viewing relationship |
| Public Visitor | Public | No workspace authority; published allow-listed marketplace data only |
| System Worker | Service | Workload identity, job authorization and scope from durable trusted job payload |

A server-created actor context is required. Never accept role, permission, member ID, tenant profile ID, platform grant ID, or actor type from client claims as authoritative.

# 3. Scope model

A permission must be evaluated against resource scope.

| Scope | Meaning | Typical examples |
|---|---|---|
| platform | Specific platform operation | Suspend an abusive listing, manage platform admin grants |
| organization | Resources within one organization, subject to permission | Workspace settings, organization reports |
| assigned_properties | Only properties explicitly assigned to member | Manager updates units or handles maintenance |
| single_property | One resolved property resource | Read/update an assigned property |
| related_tenancy | Tenancy tied to authenticated tenant profile | Tenant reads own invoice/agreement |
| own_resource | Resource created/owned by authenticated principal | Applicant reads own application |
| public_published | Currently published listing public fields | Public marketplace search/detail |
| case_scoped | Specific support case and temporary grant | Support Agent reads minimum necessary customer data |
| system_job_scope | Resource IDs explicitly granted to worker job | Invoice worker processes one organization/period |

## 3.1 Organization scope

For any organization-owned operation, check:
1. Session belongs to an active authenticated user.
2. Organization is resolved from a route selector and active membership, or a separately authorized tenant relationship.
3. Organization status permits the action.
4. Member has the required permission.
5. Resource belongs to that organization.
6. If role is property-limited, member has an active assignment to that property.
7. Resource state permits requested operation.
8. Action-specific policy passes.

An organization ID in a URL is a selector, not proof of access. Repository queries must filter by both organization and resource ID.

## 3.2 Property scope

- Owner scope normally includes every property in the owner's organization.
- Manager and Operations Staff are restricted to assigned properties unless an explicit organization-wide grant is approved.
- Accountant property scope is configurable; some accountants may see organization-wide finance, others only assigned properties.
- Property read does not automatically grant access to tenant identity documents, agreements, full payment references, or private notes.
- Property assignment does not grant permissions the member does not otherwise hold.
- A role permission without the required property assignment is insufficient.

## 3.3 Tenant and applicant scope

- Tenant may access only records linked to their verified tenant profile and permitted tenancy relationship.
- Co-occupancy does not automatically disclose another occupant's private documents or payment information.
- Applicant may access only their own application and viewing information.
- Tenant cannot use an organization staff endpoint by supplying a tenancy ID.
- Public visitor can access only explicitly published public listing fields.

# 4. Platform role catalogue

Platform roles operate Nestora itself. They do not grant organization membership.

| Role | Purpose | Baseline access |
|---|---|---|
| **Platform Super Admin** | Highest platform governance | Global platform configuration and privileged platform operations, protected by MFA, step-up and audit; customer content access remains purpose-limited |
| **Platform Admin** | Platform operations | Organization lifecycle controls, user safety controls, moderation escalation, admin operations within assigned permissions |
| **Support Agent** | Customer support | Assigned tickets and minimum necessary case-scoped read access; no unrestricted tenant/financial document access |
| **Finance Operations** | Nestora SaaS finances | Platform subscription billing, provider reconciliation, subscription adjustments and finance reports |
| **Trust & Safety Moderator** | Marketplace integrity | Listing reports, moderation review, pause/remove decisions, appeals and moderation audit |

## 4.1 Platform Super Admin rules

- Grant to very few named, trusted operators.
- Require MFA and step-up authentication for sensitive actions.
- Record grant issuer, approver, reason, start time, expiry where applicable, and revocation.
- Platform Super Admin must not self-create or silently promote another Super Admin.
- Break-glass access must be time-limited, reason-coded, alerted, and reviewed.
- Super Admin authority is not a justification for casual browsing of customer personal, identity, rental, or financial data.
- Access to customer organization data must have a documented operational purpose and audit trail.

## 4.2 Platform Admin rules

Platform Admin may perform only platform permissions assigned to that grant. It does not inherently grant:
- unrestricted tenant identity document access;
- owner rent ledger or private bank details;
- arbitrary customer impersonation;
- ability to change an organization's primary owner;
- ability to post/edit customer financial entries;
- ability to grant Super Admin.

## 4.3 Support Agent rules

- Access only assigned support tickets.
- Customer-owned `/me/support-cases` routes use the authenticated requester relationship, not a platform permission.
- Customer-visible replies, internal notes, resolution and reopen are distinct commands and permissions.
- `platform.support.reply`, `platform.support.note`, `platform.support.resolve` and `platform.support.reopen` are separately assignable; none implies a support access grant to the customer's workspace.
- Default access is ticket metadata/status and customer-provided context.
- Deeper customer access requires a separate support_access_grant with case, scope, reason, approver, expiry, and audit.
- Prefer read-only access; write operations require a separately defined permission.
- No support impersonation by default.
- Every customer-resource view under support access must be logged.

## 4.4 Finance Operations rules

- Scope is Nestora subscription revenue, gateway settlement, provider fees, refunds, and platform payouts if applicable.
- Does not grant access to an owner's rental income, tenant invoices, tenant documents, or organization expenses.
- Financial adjustments require reason and approval under platform finance policy.
- Organization metadata is limited to what is necessary for reconciliation/support.

## 4.5 Trust & Safety rules

- Read submitted listing reports and public listing content.
- Apply approved listing moderation actions.
- Review appeals and evidence.
- Cannot edit property inventory, tenancy, rent schedules, payments, or customer subscription ledgers.
- Temporary moderation requires reason, actor, effective time and expiry/review date.

# 5. Organization role catalogue

| Role | Purpose | Default resource scope |
|---|---|---|
| **Primary Owner** | Ultimate control of one organization | Organization-wide |
| **Manager** | Day-to-day property and tenant operations | Assigned properties by default |
| **Accountant** | Rent billing, collection records, expenses and financial reporting | Organization-wide or assigned properties as configured |
| **Operations Staff** | Property operations and maintenance | Assigned properties |
| **Custom Role** | Delegated access for a specific job | Explicitly configured and limited by grant ceiling |

The primary owner is a unique ownership relationship, not merely a role string. Each organization has exactly one primary owner at a time. A user can own multiple organizations.

## 5.1 Primary Owner

Default: all ordinary organization permissions, including workspace/team/property/tenant/tenancy/billing/payment/expense/reporting control.

Protected actions still require safeguards:
- owner transfer;
- platform role assignment (never available through organization permissions);
- destructive/irreversible financial correction;
- refund approval where maker-checker policy requires another approver;
- security setting changes;
- legal data export/deletion;
- workspace closure.

Owner cannot grant platform permissions or bypass database-level financial/tenancy invariants.

## 5.2 Manager

Base Manager grants are operational and property-scoped:
- read/manage assigned properties and units;
- manage listings, applications and viewings for assigned properties;
- manage tenant profiles and tenancy workflows for assigned properties;
- read/manage agreements as permitted;
- create/assign/resolve maintenance requests;
- view limited operational dashboards.

Manager does **not** automatically receive:
- workspace billing/subscription administration;
- member role management or ownership transfer;
- organization-wide audit access;
- unrestricted financial reports;
- refund approval;
- reconciliation close;
- ledger adjustment/posting;
- access to unassigned properties;
- tenant identity-document verification unless explicitly granted.

Optional finance grants (for example, recording offline payment) must be separately assigned and not implied by the Manager title. `payment.record_offline` creates only a pending submission; `payment.confirm` is a separate grant. Submitter self-confirmation is denied by default. Primary Owner exception and any thresholds require explicit Product/Finance/Security approval.

## 5.3 Accountant

Base Accountant grants are finance-focused:
- read tenants/tenancies to the extent needed for billing and reconciliation;
- manage rent schedules/invoices if owner enables this;
- read payment records and allocations;
- record or confirm offline payments only according to separation-of-duties policy;
- manage permitted expenses;
- review financial reports and reconciliation items.

Accountant does not automatically receive:
- ownership transfer;
- team/role management;
- publication/moderation authority;
- private identity document access;
- maintenance assignment;
- tenancy activation/termination;
- arbitrary property edits.

## 5.4 Operations Staff

Base Operations Staff grants:
- read assigned property/unit information;
- update approved operational metadata;
- manage maintenance request assignment/status/comment;
- coordinate viewing/inspection where granted;
- view minimum tenant contact information required for assigned work.

No automatic permission for:
- issuing/voiding invoices;
- recording/confirming payments;
- refunds;
- ledger/accounting access;
- tenant identity documents;
- workspace settings/team roles;
- financial reports.

## 5.5 Custom Roles

Custom Roles are permission bundles created by an authorized Owner or delegated role manager.

Guardrails:
- Custom roles can contain only organization-scoped permissions.
- They can be limited to assigned properties or organization scope.
- They cannot contain platform.* permission keys.
- They cannot grant permissions the creator is not allowed to delegate.
- They cannot grant organization.owner.transfer, primary-owner designation, or platform administrator grants.
- High-risk capabilities may be excluded by product policy.
- Custom role changes are versioned/audited and re-evaluated on subsequent requests.
- Deleting a custom role with active assignments requires explicit reassignment/revocation; never silently orphan or elevate members.

**Decision required:** Whether owners can create arbitrary custom roles in MVP or only after predefined templates are stable.

# 6. Permission catalogue

Permission keys are stable capabilities. Keep them in a central typed registry. Avoid ad hoc string literals scattered across routes and UI.

Legend:
- **R** = read/list/detail.
- **C** = create.
- **U** = update.
- **A** = archive/restore.
- **M** = workflow management action.
- **✓** = baseline grant within stated scope.
- **Config** = individually granted by Owner/authorized role administrator.
- **Protected** = high-impact action with additional state, identity, approval or accounting guards.
- **—** = not granted by baseline role.

Permission grants never override explicit deny, invalid state, organization mismatch, or resource relationship failure.

## 6.1 Organization and membership permissions

| Permission key | Owner | Manager | Accountant | Operations |
|---|:---:|:---:|:---:|:---:|
| organization.read | ✓ | ✓ | ✓ | ✓ |
| organization.settings.read | ✓ | Config | Config | — |
| organization.settings.update | ✓ | — | — | — |
| organization.owner.transfer | Protected | — | — | — |
| member.read | ✓ | — | — | — |
| member.invite | ✓ | — | — | — |
| member.suspend | ✓ | — | — | — |
| member.remove | ✓ | — | — | — |
| role.read | ✓ | — | — | — |
| role.assign | ✓ | — | — | — |
| role.manage | ✓ | — | — | — |
| property.assignment.read | ✓ | Own scope | — | Own scope |
| property.assignment.manage | ✓ | — | — | — |
| audit.read | ✓ | — | Config | — |

Owner transfer requires the separate ownership-transfer workflow, identity step-up and any approved incoming-owner acceptance; it is not an ordinary permission-only action.

## 6.2 Property and unit permissions

| Permission key | Owner | Manager | Accountant | Operations |
|---|:---:|:---:|:---:|:---:|
| property.read | ✓ | Assigned | Finance need only | Assigned |
| property.create | ✓ | — | — | — |
| property.update | ✓ | Assigned/Config | — | Limited Config |
| property.archive | ✓ | — | — | — |
| property.restore | ✓ | — | — | — |
| unit.read | ✓ | Assigned | Finance need only | Assigned |
| unit.create | ✓ | Config | — | — |
| unit.update | ✓ | Assigned/Config | — | Limited Config |
| unit.archive | ✓ | — | — | — |
| unit.restore | ✓ | — | — | — |
| unit.availability.manage | ✓ | Assigned/Config | — | Assigned/Config |

Assigned always requires an active property assignment. Unit access is derived through the unit's property.

## 6.3 Marketplace, applications and viewings

| Permission key | Owner | Manager | Accountant | Operations |
|---|:---:|:---:|:---:|:---:|
| listing.read | ✓ | Assigned | — | Assigned |
| listing.create | ✓ | Assigned | — | — |
| listing.update | ✓ | Assigned | — | — |
| listing.publish | ✓ | Assigned/Config | — | — |
| listing.pause | ✓ | Assigned | — | — |
| listing.unpublish | ✓ | Assigned | — | — |
| listing.archive | ✓ | — | — | — |
| listing.media.manage | ✓ | Assigned | — | — |
| application.read | ✓ | Assigned | — | Assigned/Config |
| application.review | ✓ | Assigned | — | Config |
| application.approve | ✓ | Assigned/Config | — | — |
| application.note | ✓ | Assigned | — | Config |
| viewing.read | ✓ | Assigned | — | Assigned |
| viewing.manage | ✓ | Assigned | — | Assigned/Config |
| viewing.confirm | ✓ | Assigned | — | Config |

Applicant-facing own-resource capabilities are separate from organization staff permissions.

## 6.4 Tenant, tenancy and agreement permissions

| Permission key | Owner | Manager | Accountant | Operations |
|---|:---:|:---:|:---:|:---:|
| tenant.read | ✓ | Assigned | Finance need only | Limited assigned |
| tenant.create | ✓ | Assigned | — | — |
| tenant.update | ✓ | Assigned/Config | Limited finance fields | Limited operational fields |
| tenant.invite | ✓ | Assigned | — | — |
| tenant.archive | ✓ | — | — | — |
| tenant.document.read | ✓ | Config/Assigned | — | — |
| tenant.document.upload | ✓ | Config/Assigned | — | — |
| tenant.document.verify | ✓ | Config/Assigned | — | — |
| tenancy.read | ✓ | Assigned | Finance need only | Assigned |
| tenancy.create | ✓ | Assigned | — | — |
| tenancy.update | ✓ | Assigned/Config | — | — |
| tenancy.submit | ✓ | Assigned | — | — |
| tenancy.approve | ✓ | Config/Assigned | — | — |
| tenancy.activate | Protected | Config/Assigned | — | — |
| tenancy.move_in | ✓ | Assigned/Config | — | Assigned/Config |
| tenancy.notice | ✓ | Assigned | — | — |
| tenancy.move_out | Protected | Config/Assigned | — | — |
| tenancy.terminate | Protected | — | — | — |
| tenancy.occupant.manage | ✓ | Assigned | — | — |
| agreement.read | ✓ | Assigned | Finance need only if necessary | — |
| agreement.create | ✓ | Assigned | — | — |
| agreement.version.create | ✓ | Assigned/Config | — | — |
| agreement.issue | ✓ | Assigned/Config | — | — |
| agreement.signature.record | ✓ | Assigned/Config | — | — |
| agreement.execute | Protected | Config/Assigned | — | — |
| agreement.void | Protected | — | — | — |

Tenant access is not provided by tenant.read or tenancy.read; tenants use dedicated relationship-based self-service policies.

## 6.5 Rent, invoice, payments and refunds

| Permission key | Owner | Manager | Accountant | Operations |
|---|:---:|:---:|:---:|:---:|
| rent_schedule.read | ✓ | Assigned | ✓ | — |
| rent_schedule.create | ✓ | Config/Assigned | Config | — |
| rent_schedule.update | ✓ | Config/Assigned | Config | — |
| rent_schedule.version.create | ✓ | Config/Assigned | Config | — |
| rent_schedule.activate | Protected | —/Config | Config | — |
| rent_schedule.end | ✓ | Config/Assigned | Config | — |
| invoice.read | ✓ | Assigned | ✓ | — |
| invoice.create | ✓ | Config/Assigned | Config | — |
| invoice.update | Draft only | Draft only/Config | Draft only/Config | — |
| invoice.issue | ✓ | Config/Assigned | Config | — |
| invoice.void | Protected | — | Config/approval | — |
| invoice.credit | Protected | — | Config/approval | — |
| invoice.notify | ✓ | Assigned | ✓ | — |
| payment.read | ✓ | Assigned | ✓ | — |
| payment.initiate | ✓ | — | — | — |
| payment.record_offline | ✓ | Config/Assigned | Config | — |
| payment.confirm | Protected | Config/Assigned | Config/approval; maker-checker separation | — |
| payment.allocate | ✓ | Config/Assigned | ✓ | — |
| payment.allocate.reverse | Protected | — | Config/approval | — |
| payment.reverse | Protected | — | Config/approval | — |
| refund.read | ✓ | Assigned/Config | ✓ | — |
| refund.request | ✓ | Config/Assigned | Config | — |
| refund.approve | Protected | —/Config | Config/approval | — |
| refund.cancel | ✓ | Config | Config | — |
| reconciliation.read | ✓ | Config | ✓ | — |
| reconciliation.create | ✓ | —/Config | ✓ | — |
| reconciliation.resolve | Protected | — | Config/approval | — |
| reconciliation.close | Protected | — | Config/approval | — |

Important:
- Manager finance access is optional and separately granted.
- Accountant does not automatically receive refund approval, payment reversal or ledger posting.
- Owner actions may still require dual approval based on amount/risk policy.
- No role can mark an online payment successful from a client callback.
- Provider webhook processing uses a trusted system principal, not a human role.
- Authorization does not override payment/invoice ceilings or state-machine constraints.

## 6.6 Deposit, expense, maintenance and reporting

| Permission key | Owner | Manager | Accountant | Operations |
|---|:---:|:---:|:---:|:---:|
| deposit.read | ✓ | Assigned/Config | Finance need only | — |
| deposit.manage | ✓ | Config/Assigned | Config | — |
| deposit.receive | ✓ | Config/Assigned | Config | — |
| deposit.deduct | Protected | —/Config | Config/approval | — |
| deposit.refund | Protected | — | Config/approval | — |
| expense.read | ✓ | Assigned/Config | ✓ | — |
| expense.create | ✓ | Assigned/Config | ✓ | — |
| expense.update | ✓ | Draft/Assigned | Draft/Config | — |
| expense.submit | ✓ | Assigned | ✓ | — |
| expense.approve | Protected | Config | Config/approval | — |
| expense.mark_paid | Protected | —/Config | Config | — |
| expense.reverse | Protected | — | Config/approval | — |
| expense.category.manage | ✓ | — | Config | — |
| maintenance.read | ✓ | Assigned | — | Assigned |
| maintenance.create | ✓ | Assigned | — | Assigned |
| maintenance.update | ✓ | Assigned | — | Assigned |
| maintenance.assign | ✓ | Assigned/Config | — | Config |
| maintenance.resolve | ✓ | Assigned | — | Assigned |
| maintenance.close | ✓ | Assigned/Config | — | Config |
| maintenance.reopen | ✓ | Assigned/Config | — | Config |
| maintenance.comment | ✓ | Assigned | — | Assigned |
| notification.read | ✓ | Own/assigned | Own/assigned | Own/assigned |
| notification.retry | ✓ | — | — | — |
| notification.preference.read | Own/user | Own/user | Own/user | Own/user |
| notification.preference.update | Own/user | Own/user | Own/user | Own/user |
| report.read | ✓ | Operational only | Finance only | — |
| report.occupancy.read | ✓ | Assigned | — | — |
| report.financial.read | ✓ | Explicit Config only | ✓ | — |
| report.expense.read | ✓ | Assigned/Config | ✓ | — |
| report.operations.read | ✓ | Assigned | — | Assigned/Config |
| export.create | ✓ | Config/Assigned | Config | — |
| export.read | ✓ | Own/authorized | Own/authorized | — |
| export.download | ✓ | Own/authorized | Own/authorized | — |
| subscription.read | ✓ | — | — | — |
| subscription.manage | ✓ | — | — | — |
| subscription.invoice.read | ✓ | — | — | — |
| subscription.payment.read | ✓ | — | — | — |
| audit.read | ✓ | — | Config | — |

Own/user means the authenticated user's own notification preferences, not permission to edit another member's preferences.

## 6.7 Platform permission catalogue

Platform permission keys use the platform.* namespace. They must never be assigned to organization custom roles.

| Platform permission | Super Admin | Platform Admin | Support Agent | Finance Ops | Trust & Safety |
|---|:---:|:---:|:---:|:---:|:---:|
| platform.organization.read | ✓ | ✓ | Case-scoped | Finance metadata only | — |
| platform.organization.suspend | ✓ | Config | — | — | — |
| platform.organization.reinstate | ✓ | Config | — | — | — |
| platform.organization.close | Protected | —/approval | — | — | — |
| platform.user.read | ✓ | ✓ | Case-scoped | — | — |
| platform.user.suspend | ✓ | Config | — | — | — |
| platform.user.reinstate | ✓ | Config | — | — | — |
| platform.admin_grant.read | ✓ | Limited | — | — | — |
| platform.admin_grant.create | Protected | — | — | — | — |
| platform.admin_grant.manage | Protected | — | — | — | — |
| platform.permission.read | ✓ | ✓ | — | — | — |
| platform.moderation.read | ✓ | ✓ | — | — | ✓ |
| platform.moderation.act | ✓ | Config | — | — | ✓ |
| platform.moderation.resolve | ✓ | Config | — | — | ✓ |
| platform.support.read | ✓ | ✓ | Assigned tickets | Finance tickets | — |
| platform.support.assign | ✓ | ✓ | — | — | — |
| platform.support.reply | ✓ | Config | Assigned cases | — | — |
| platform.support.note | ✓ | Config | Assigned cases | — | — |
| platform.support.resolve | ✓ | Config | Assigned cases | — | — |
| platform.support.reopen | ✓ | Config | Assigned cases | — | — |
| platform.support.access_request | ✓ | Config | ✓ | — | — |
| platform.support.access_revoke | ✓ | ✓ | Own grant/case request | — | — |
| platform.audit.read | ✓ | Config | Own case audit only | Finance audit only | Moderation audit only |
| platform.subscription.read | ✓ | Limited | Case-scoped metadata | ✓ | — |
| platform.subscription.manage | ✓ | — | — | Config | — |
| platform.subscription.adjust | Protected | — | — | Config/approval | — |

Legend: ✓ baseline grant within scope; Config separately granted through platform governance; Protected requires step-up, approval, reason and audit; — denied by default.

Platform Super Admin still cannot bypass payment-provider verification rules or rewrite customer ledger records through generic administration tools.

# 7. Tenant and applicant self-service permissions

These are relationship-based capabilities, not workspace staff roles.

| Capability | Tenant | Applicant | Public visitor |
|---|:---:|:---:|:---:|
| Browse published listings | ✓ | ✓ | ✓ |
| Read unpublished listing | — | — | — |
| Save listing | ✓ | ✓ | — |
| Submit application | Policy | ✓ | Policy |
| Read own application | Own only | Own only | — |
| Update/withdraw own application | Own + state rules | Own + state rules | — |
| Request viewing | Own/eligible listing | Own/eligible listing | Policy |
| Read own linked tenant profile | Own only | — | — |
| Read own current tenancy | Own verified tenancy | — | — |
| Read own agreements | Entitled agreements | — | — |
| Read own invoices | Own tenancy only | — | — |
| Initiate online payment | Own payable invoice | — | — |
| Read own payments/receipts | Own payments only | — | — |
| Request refund | Policy; not guaranteed | — | — |
| Create maintenance request | Own active tenancy scope | — | — |
| Read own maintenance requests | Own/authorized tenancy | — | — |
| View internal staff notes | — | — | — |
| Read workspace reports | — | — | — |

Policy means guest/account or refund policy must be approved before implementation. Public visitors never receive private resource access.

# 8. High-risk actions and approval controls

Permission to execute a command is necessary but not always sufficient.

| Action | Minimum control |
|---|---|
| Transfer primary ownership | Current-owner proof, incoming-owner acceptance, transaction-safe transfer, audit; dual approval/cooling-off to be decided |
| Grant platform Super Admin | Separate governance process, MFA, reason, independent approval and audit |
| Grant Platform Admin | Platform grant management permission, approver and expiry/review policy |
| Support access to customer data | Case, minimum scope, explicit request/approval, time limit, audit; read-only default |
| Suspend organization/user | Reason, scope, review/appeal process; preserve customer records |
| Publish listing | Listing permission, unit eligibility, public media allow-list, audit |
| Activate tenancy | Tenancy permission, valid dates, no overlap, approved prerequisites, audit |
| Issue/void/credit invoice | Billing permission, immutable issued snapshot, reason and accounting policy |
| Confirm offline submission | Separate payment confirmation permission, current scope/policy, evidence verification and maker-checker check; submitter cannot self-confirm by default |
| Refund payment | Refund permission, original payment verification, refundable balance reservation, approval policy, provider confirmation |
| Deduct/refund deposit | Deposit permission, tenancy link, evidence/reason, balance ceiling and approval policy |
| Post/reverse ledger | Accounting permission, balanced journal, immutable reversal, separate approval as configured |
| Export personal/financial data | Export permission, scope, purpose, short-lived link, access audit |
| Change security/contact/payment settings | Re-authentication/step-up and verified contact where required |
| Close organization | Owner request, tenancy/liability/deposit/payment/legal-retention checks, explicit confirmation |

## 8.1 Maker-checker / separation of duties

Recommended baseline:
- A user who creates a refund should not approve that same refund when separation is required.
- A user who records a disputed/high-value offline payment should not be the only confirmer if threshold policy requires another person.
- A user who submits a financial adjustment should not approve their own adjustment when maker-checker is enabled.
- A small workspace with only one eligible owner needs an explicit fallback (for example owner approval plus step-up and enhanced audit), not a silent bypass.

**Decision required:** INR thresholds, whether maker-checker applies to every workspace, owner self-approval for small workspaces, and escalation when no second approver exists.

# 9. Permission evaluation algorithm

A protected action is allowed only when all applicable checks succeed:

1. Actor is authenticated and account status is active.
2. Security plane matches route/domain (platform vs organization vs tenant/applicant).
3. Relevant platform grant or organization membership is active.
4. Required permission is present in effective grants.
5. Organization is active or the action is explicitly permitted during suspension/read-only mode.
6. Resource belongs to the expected organization.
7. Property assignment passes when required.
8. Tenant/applicant relationship passes for self-service requests.
9. Current state allows the requested transition.
10. High-risk step-up/approval policy passes.
11. No explicit deny or security restriction applies.

Conceptual TypeScript contract:

~~~ts
type SecurityPlane = "platform" | "organization" | "tenant" | "applicant" | "public";

type ResourceScope =
  | { kind: "platform" }
  | { kind: "organization"; organizationId: string }
  | { kind: "property"; organizationId: string; propertyId: string }
  | { kind: "tenancy"; organizationId: string; tenancyId: string }
  | { kind: "own_application"; applicationId: string }
  | { kind: "public_listing"; listingId: string };

interface AuthorizationDecision {
  allowed: boolean;
  reasonCode:
    | "ALLOWED"
    | "UNAUTHENTICATED"
    | "WRONG_SECURITY_PLANE"
    | "GRANT_INACTIVE"
    | "PERMISSION_MISSING"
    | "ORGANIZATION_SCOPE_MISMATCH"
    | "PROPERTY_NOT_ASSIGNED"
    | "RESOURCE_RELATIONSHIP_MISMATCH"
    | "RESOURCE_STATE_BLOCKED"
    | "STEP_UP_REQUIRED"
    | "APPROVAL_REQUIRED"
    | "EXPLICIT_DENY";
}

interface AuthorizationPolicy {
  authorize(input: {
    actor: TrustedActorContext;
    permission: string;
    resource: ResourceScope;
  }): Promise<AuthorizationDecision>;
}
~~~

This is illustrative, not complete implementation. TrustedActorContext must be created server-side as a discriminated union. Do not accept arbitrary client-supplied roles or authorization facts.

Example use:

~~~ts
const decision = await authorizationPolicy.authorize({
  actor: requestContext.actor,
  permission: "tenancy.activate",
  resource: {
    kind: "property",
    organizationId: tenancy.organizationId,
    propertyId: tenancy.propertyId,
  },
});

if (!decision.allowed) {
  throw new ForbiddenError(decision.reasonCode);
}

await activateTenancy.execute({
  tenancyId,
  organizationId: requestContext.activeOrganizationId,
  actor: requestContext.actor,
});
~~~

The use case must still validate current state and database invariants inside its transaction. An earlier policy check is not permission to skip transaction-time validation.

# 10. Role assignment and delegation rules

1. Only Primary Owner manages all organization roles by default.
2. A delegated role manager may grant only permissions within a configured delegation ceiling.
3. No organization member may grant platform permissions.
4. Custom roles cannot include owner-transfer or platform-admin permissions.
5. A member cannot grant a permission they do not possess or are not allowed to delegate.
6. Property assignment cannot exceed assigner's own assignment authority unless owner grants organization-wide assignment management.
7. Role changes take effect server-side on subsequent authorization checks.
8. Revocation invalidates cached decisions within a bounded documented propagation window; sensitive permissions must not rely on long-lived caches.
9. Role changes record actor, target, previous/new grants, scope, reason, and timestamp.
10. Primary owner cannot be demoted or removed except through ownership transfer/closure.
11. Suspended/revoked members cannot use stale sessions to continue workspace operations.
12. Custom role deletion requires active grants to be migrated/revoked explicitly.

# 11. API route enforcement map

| Route/domain group | Expected authorization |
|---|---|
| /auth/* | Public/authenticated identity policy; rate limit; CSRF for cookie-authenticated mutations |
| Public /listings GET | public_published listing policy and allow-listed DTO |
| Public /listings/:id/applications POST | Applicant/guest submission policy; identity and rate limit |
| /organizations GET/POST | Authenticated user; memberships for list; verified user + idempotency for create |
| /organizations/:organizationId/* | Active membership + exact permission + resource/property scope |
| Property/unit routes | property.* / unit.* plus assignment |
| Listing management routes | listing.* plus unit eligibility and assignment |
| Application/viewing routes | application.* / viewing.* plus applicant or staff relationship |
| Tenant/tenancy/agreement routes | tenant.* / tenancy.* / agreement.* plus organization/property scope |
| Billing/invoice routes | rent_schedule.* / invoice.* plus finance scope |
| Payment/refund routes | payment.* / refund.* plus maker-checker and balance policy |
| Deposit routes | deposit.* plus tenancy relationship and settlement limits |
| Expense routes | expense.* plus property scope and approval policy |
| Maintenance routes | maintenance.* plus assigned property or own-tenancy policy |
| Tenant /me/* routes | Verified linked tenant profile + own tenancy/resource relationship |
| Platform /platform/* routes | Active platform grant + exact platform.* permission + MFA/step-up where required |
| Provider /webhooks/* | Provider signature + event deduplication; no browser/user role |
| Internal worker routes/jobs | Workload identity or trusted queue; narrow job scope; no public access |

Do not use a broad middleware rule that assumes every authenticated user can access all organization routes.

# 12. Data model and cache implications

The role/permission persistence model must support:
- Separate platform_roles, platform_role_permissions and platform_admin_grants.
- Separate organization_roles, organization_role_permissions and member_roles.
- organization_members and property_assignments.
- Stable permission catalogue with security-plane classification.
- Grant history/revocation timestamps.
- Support access grants separate from organization membership.
- Audit events for assignment, revocation, approval and privileged access.

Permission cache keys include user, security plane, organization, member/grant version and relevant property scope. Invalidate on membership, role, assignment, platform grant or organization status changes. Sensitive commands should read current grants inside the transaction or check an authorization version reliably.

Do not trust role claims stored in a long-lived JWT. The session authenticates the user; current grants are resolved server-side.

# 13. Audit and observability

Record:
- request ID;
- actor ID, actor type and security plane;
- organization/resource scope;
- permission key;
- allow/deny and stable reason;
- property assignment result where relevant;
- policy version and timestamp.

Never log full identity documents, phone OTPs, raw tokens, payment credentials or complete private payloads.

Alert on:
- repeated cross-organization access attempts;
- platform permission escalation attempts;
- support access outside ticket scope;
- repeated denied refund/payment/ledger attempts;
- unusual export activity;
- Super Admin grant/revocation;
- anomalous role grants;
- attempts to access unassigned properties.

# 14. Authorization test matrix

Run policy/API tests and real-PostgreSQL integration tests for membership and assignment.

## Platform plane
1. Super Admin has platform capabilities but no automatic organization membership.
2. Platform Admin cannot promote self or another user to Super Admin.
3. Support Agent cannot read organization financial data without a valid case-scoped grant.
4. Expired/revoked support grant denies access immediately.
5. Finance Operations can access platform subscription reconciliation but not owner rent invoices.
6. Trust & Safety can moderate listings but cannot edit owner rent/payment data.
7. Organization Owner cannot invoke platform admin operations.

## Organization plane
8. Owner can manage only organizations where they are primary owner/active member.
9. User may have different roles in two organizations; permissions do not leak across.
10. Manager can read/update only assigned properties.
11. Manager cannot grant permissions above delegation ceiling.
12. Manager finance action is denied unless separately granted.
13. Accountant can access permitted invoices/payments but cannot manage members or ownership.
14. Operations Staff can manage assigned maintenance but cannot issue refunds or read financial reports.
15. Custom role cannot contain platform.* or protected owner-transfer permissions.
16. Revoked membership and removed assignment deny future requests, including replayed API calls.

## Tenant and applicant plane
17. Tenant can read own invoice but cannot read another tenant's invoice by ID substitution.
18. Co-occupant cannot read another occupant's private identity documents.
19. Applicant can read/withdraw own application only while state allows.
20. Applicant cannot access internal staff notes.
21. Public visitor cannot read unpublished listing or private owner fields.
22. Tenant cannot call staff tenancy/payment routes solely by supplying a tenancy ID.

## Sensitive actions and concurrency
23. Refund requester cannot self-approve where maker-checker applies.
24. Expired step-up proof cannot approve a sensitive action.
25. Ownership transfer preserves exactly one primary owner.
26. Role revocation concurrent with sensitive mutation cannot leave an unauthorized committed action under the defined transaction policy.
27. Export permission is checked at creation and download.
28. Organization suspension enforces the approved read-only/blocked policy.

# 15. Unresolved decisions before authorization implementation

| ID | Decision | Blocks |
|---|---|---|
| RBAC-DEC-001 | Which predefined organization roles ship in MVP? | Role seeding |
| RBAC-DEC-002 | Are custom roles available in MVP or later? | Role editor/schema |
| RBAC-DEC-003 | Which Managers/Accountants may submit or confirm offline submissions, with what scope/thresholds? Submit and confirm are separate grants; ADR-020 fixes persistence. | Payment permissions |
| RBAC-DEC-004 | Can Managers create/approve/activate tenancies? | Tenancy permissions |
| RBAC-DEC-005 | Accountant scope: organization-wide or property-assigned by default? | Finance queries |
| RBAC-DEC-006 | Who may issue/void/credit invoices? | Billing permissions |
| RBAC-DEC-007 | Refund maker-checker thresholds and sole-owner fallback? | Refund workflow |
| RBAC-DEC-008 | Deposit deduction/refund approval roles? | Deposit workflow |
| RBAC-DEC-009 | Owner transfer dual approval, OTP and cooling-off rules? | Ownership transfer |
| RBAC-DEC-010 | Exact Super Admin grant and emergency elevation governance? | Platform security |
| RBAC-DEC-011 | Support access/impersonation policy and permitted fields? | Support tools |
| RBAC-DEC-012 | Platform Admin organization suspension/reinstatement powers? | Platform operations |
| RBAC-DEC-013 | Export and document-download permissions by role? | Data privacy |
| RBAC-DEC-014 | Permission cache propagation target and sensitive-action recheck policy? | Performance/security |
| RBAC-DEC-015 | Organization suspended mode: no access vs owner read-only? | Protected routes |

Do not resolve these by silently adding broad grants. Use deny-by-default behavior until the owner decides.

# 16. Implementation acceptance checklist

Authorization is ready only when:
- Platform and organization grants are stored separately.
- Permission keys are centrally defined and typed.
- Every route has explicit authorization requirements.
- Every resource query is organization/relationship scoped.
- Property assignment is enforced in backend policy and repositories.
- Tenant/applicant access is relationship-based.
- Custom-role grant ceilings are enforced server-side.
- High-risk actions have step-up and approval controls.
- Permission revocation invalidates stale access.
- Audit captures grants, revocations, denied privileged access, and sensitive reads/actions.
- Tests cover every role/security plane and resource substitution.
- No platform role is assignable through organization role APIs.
- Typecheck, lint, tests and production build pass.

# 17. Related documents

- [Canonical Product Requirements](PRD.md)
- [Business Rules](BUSINESS-RULES.md)
- [State Machines](STATE-MACHINES.md)
- [API Route Inventory](API-ROUTES.md)
- [API Business Logic](API-BUSINESS-LOGIC.md)
- [API Contracts](API-CONTRACTS.md)
- [Authentication](AUTHENTICATION.md)
- [Authorization Model](AUTHORIZATION.md)
- [Database Schema](DATABASE-SCHEMA.md)
- [Database Constraints](DATABASE-CONSTRAINTS.md)
- [Security](SECURITY.md)
- [Payment Flows](PAYMENT-FLOWS.md)
- [Financial Domain](FINANCIAL-DOMAIN.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)

**Next recommended document:** expand AUTHENTICATION.md and create VERIFICATION-FLOWS.md. The required mobile registration contract needs phone/email change, delivery ambiguity, rate limits, account recovery, resend, replay, lockout and session lifecycle specifications.


---

# 18. Route-catalogue reconciliation and missing permission keys

The initial route inventory uses the following organization-scoped keys that were not represented in the earlier permission tables. These keys are now part of the proposed canonical permission registry and must be added to the typed permission catalogue before API implementation.

| Permission key | Purpose | Owner | Manager | Accountant | Operations | Additional guard |
|---|---|:---:|:---:|:---:|:---:|---|
| `amenity.read` | Read allowed global/workspace amenity catalogue | ✓ | Assigned | — | Assigned | Catalogue visibility and organization scope |
| `amenity.manage` | Create/manage workspace amenities | ✓ | Config/Assigned | — | — | Global catalogue is platform-owned |
| `billing.run.read` | Read recurring billing run history | ✓ | Config/Assigned | ✓ | — | Organization scope; no unrelated tenant records |
| `billing.run.preview` | Preview eligible billing periods without mutation | ✓ | Config/Assigned | Config | — | Read-only calculation; no invoice side effect |
| `billing.run.execute` | Execute an approved/manual recurring billing run | Protected | —/Config | Config/approval | — | Server-computed periods, idempotency, audit and invoice uniqueness |
| `document.read` | Read/download an authorized organization document | ✓ | Config/Assigned | — | — | Resource-specific policy; tenant identity/agreement docs use dedicated tenant-document checks |
| `maintenance.attachment.upload` | Create private maintenance attachment upload intent | ✓ | Assigned | — | Assigned | Request and property scope; tenant uploads use tenant relationship policy |
| `media.delete` | Detach/archive eligible media from its parent | ✓ | Assigned/Config | — | — | Cannot delete executed agreement or financial evidence |
| `media.upload.complete` | Complete a previously authorized media upload intent | ✓ | Config/Assigned | — | Assigned only for permitted maintenance target | Must match the original upload intent, parent and uploader; not a standalone attachment permission |
| `member.invitation.read` | Read invitation history and pending invitations | ✓ | — | — | — | Organization member administration scope |
| `member.manage` | Reinstate a suspended membership where policy allows | ✓ | — | — | — | Cannot reinstate a platform grant or override account suspension |
| `property.media.upload` | Create property-media upload intent | ✓ | Assigned | — | — | Property assignment and private/public media policy |
| `unit.media.upload` | Create rental-unit media upload intent | ✓ | Assigned | — | — | Parent unit must resolve to assigned property |

The table uses the existing conservative role baseline. `Config` means an explicit permission grant by an authorized role administrator; it is not implied by a role title. Protected billing-run execution requires its independent approval/step-up policy to be decided before enablement.

### 18.1 Upload intent and completion rules

- `property.media.upload`, `unit.media.upload`, and `maintenance.attachment.upload` authorize creation of an upload intent for the specific parent resource.
- `media.upload.complete` is evaluated against the persisted upload intent. It does not allow an actor to choose a different parent, organization, visibility, or storage key during completion.
- The completing actor must be the original authorized uploader or a separately authorized service principal, according to the upload workflow.
- A completion request must re-check that the parent still exists, remains in scope, and permits the media category/visibility.
- `media.delete` is detach/archive permission, not permission to delete the underlying object if another historical record references it.
- Private agreement, tenant identity and financial evidence downloads require their own relationship/purpose authorization even when an organization document permission is present.

### 18.2 Billing-run rules

- `billing.run.read` does not authorize execution or mutation.
- `billing.run.preview` must be read-only and disclose only periods/resources in the actor's scope.
- `billing.run.execute` is a high-impact command. It must use server-calculated eligibility, stable billing keys, safe catch-up bounds, idempotency, invoice uniqueness and audit.
- A billing-run permission does not permit editing an issued invoice or changing rent schedule terms.
- Manual billing execution must not bypass the tenancy state, effective-dated schedule, organization timezone or invoice period rules.

---

# 19. Effective permission grant model

A permission assignment is not simply a string on a role. The effective grant must retain enough context to answer who can do what, to which resource, in which organization, under which grant version, and whether the grant can still be delegated.

Recommended conceptual model:

~~~ts
type SecurityPlane = "platform" | "organization";

type OrganizationPermissionKey =
  | "organization.read"
  | "organization.settings.read"
  | "organization.settings.update"
  | "organization.owner.transfer"
  | "member.read"
  | "member.invite"
  | "member.invitation.read"
  | "member.manage"
  | "member.suspend"
  | "member.remove"
  | "role.read"
  | "role.assign"
  | "role.manage"
  | "property.read"
  | "property.create"
  | "property.update"
  | "property.archive"
  | "property.restore"
  | "property.assignment.read"
  | "property.assignment.manage"
  | "property.media.upload"
  | "unit.read"
  | "unit.create"
  | "unit.update"
  | "unit.archive"
  | "unit.restore"
  | "unit.availability.manage"
  | "unit.media.upload"
  | "amenity.read"
  | "amenity.manage"
  | "listing.read"
  | "listing.create"
  | "listing.update"
  | "listing.publish"
  | "listing.pause"
  | "listing.unpublish"
  | "listing.archive"
  | "listing.media.manage"
  | "application.read"
  | "application.review"
  | "application.approve"
  | "application.note"
  | "viewing.read"
  | "viewing.manage"
  | "viewing.confirm"
  | "tenant.read"
  | "tenant.create"
  | "tenant.update"
  | "tenant.invite"
  | "tenant.archive"
  | "tenant.document.read"
  | "tenant.document.upload"
  | "tenant.document.verify"
  | "tenancy.read"
  | "tenancy.create"
  | "tenancy.update"
  | "tenancy.submit"
  | "tenancy.approve"
  | "tenancy.activate"
  | "tenancy.move_in"
  | "tenancy.notice"
  | "tenancy.move_out"
  | "tenancy.terminate"
  | "tenancy.occupant.manage"
  | "agreement.read"
  | "agreement.create"
  | "agreement.version.create"
  | "agreement.issue"
  | "agreement.signature.record"
  | "agreement.execute"
  | "agreement.void"
  | "document.read"
  | "media.upload.complete"
  | "media.delete"
  | "rent_schedule.read"
  | "rent_schedule.create"
  | "rent_schedule.update"
  | "rent_schedule.version.create"
  | "rent_schedule.activate"
  | "rent_schedule.end"
  | "billing.run.read"
  | "billing.run.preview"
  | "billing.run.execute"
  | "invoice.read"
  | "invoice.create"
  | "invoice.update"
  | "invoice.issue"
  | "invoice.void"
  | "invoice.credit"
  | "invoice.notify"
  | "payment.read"
  | "payment.initiate"
  | "payment.record_offline"
  | "payment.confirm"
  | "payment.allocate"
  | "payment.allocate.reverse"
  | "payment.reverse"
  | "refund.read"
  | "refund.request"
  | "refund.approve"
  | "refund.cancel"
  | "reconciliation.read"
  | "reconciliation.create"
  | "reconciliation.resolve"
  | "reconciliation.close"
  | "deposit.read"
  | "deposit.manage"
  | "deposit.receive"
  | "deposit.deduct"
  | "deposit.refund"
  | "expense.read"
  | "expense.create"
  | "expense.update"
  | "expense.submit"
  | "expense.approve"
  | "expense.mark_paid"
  | "expense.reverse"
  | "expense.category.manage"
  | "maintenance.read"
  | "maintenance.create"
  | "maintenance.update"
  | "maintenance.assign"
  | "maintenance.resolve"
  | "maintenance.close"
  | "maintenance.reopen"
  | "maintenance.comment"
  | "maintenance.attachment.upload"
  | "notification.read"
  | "notification.retry"
  | "notification.preference.read"
  | "notification.preference.update"
  | "report.read"
  | "report.occupancy.read"
  | "report.financial.read"
  | "report.expense.read"
  | "report.operations.read"
  | "export.create"
  | "export.read"
  | "export.download"
  | "subscription.read"
  | "subscription.manage"
  | "subscription.invoice.read"
  | "subscription.payment.read"
  | "audit.read";

type GrantScope =
  | { kind: "organization"; organizationId: string }
  | { kind: "assigned_properties"; organizationId: string; propertyIds: readonly string[] }
  | { kind: "single_property"; organizationId: string; propertyId: string };

interface EffectiveOrganizationGrant {
  grantId: string;
  userId: string;
  organizationId: string;
  membershipId: string;
  permission: OrganizationPermissionKey;
  scope: GrantScope;
  grantedByMemberId: string;
  grantVersion: number;
  grantedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  delegationAllowed: boolean;
}
~~~

This is an illustrative contract, not a complete permission list for application code. The implementation must generate the union from one canonical registry (or derive it from a const registry) and validate that every route permission exists. Do not independently maintain the same list in frontend, backend and docs.

### 19.1 Permission registry metadata

Each key must have registry metadata:

| Field | Meaning |
|---|---|
| key | Immutable namespaced capability |
| securityPlane | `organization` or `platform`; never both |
| resourceType | Resource family evaluated by the policy |
| action | Read/create/update/transition/download/admin action |
| sensitivity | Routine, sensitive, high-risk or critical |
| defaultRoleGrants | Explicit role templates; default deny when absent |
| delegable | Whether a permitted role administrator may grant it |
| scopeMode | Organization, assigned property, relationship, own resource, or platform |
| stepUpClass | Optional action class for fresh authentication |
| approvalPolicy | Optional maker-checker/independent approval policy |
| auditRequired | Whether every allow/deny or completed sensitive action is recorded |
| version | Registry version for auditing and cache invalidation |

A permission key is not a UI navigation flag. UI may use effective capabilities to hide unavailable actions, but every backend request re-evaluates the actual policy.

---

# 20. Role templates, grant ceilings and delegation

## 20.1 Role template constraints

- Built-in role templates are code-owned and versioned. Organization administrators cannot mutate the meaning of a system role.
- Custom roles are data-defined bundles limited to organization permission keys.
- Custom roles cannot contain `platform.*`, ownership designation, platform-grant management, or privileged support access.
- A custom role cannot exceed the delegator's effective permission set and delegation ceiling.
- A role can narrow scope from organization to assigned properties; it cannot expand the delegator's scope.
- A grant must never create circular delegation where two users grant each other permissions neither is authorized to delegate.
- Removing a permission from a role must invalidate effective cached grants and affect subsequent requests.
- Role version changes must be audited with before/after permission diffs.

## 20.2 Delegation ceiling algorithm

A role administrator may grant permission `p` to target member `m` only when all conditions hold:

1. Actor has `role.assign` for the target organization and role-management scope.
2. Actor has `p` as an effective permission.
3. Registry marks `p` as delegable by this actor class.
4. Requested resource scope is a subset of actor's own scope.
5. `p` is not in the protected/forbidden delegation set.
6. Target member is active in the same organization.
7. Target role is not a platform or primary-owner role.
8. No explicit deny, organization suspension or approval restriction blocks the change.

A manager's grant ceiling is not “all permissions in the Manager role” unless the owner explicitly configured that delegation policy. Delegation authority is a separate capability.

## 20.3 Permission removal and downgrade

- Revoking a grant does not delete its history.
- Removing a property assignment removes all access that depends on that assignment, even if the base role still includes the permission.
- Role downgrade must be atomic with grant version invalidation.
- If a member is removed/suspended, all organization membership-derived access is denied, including cached server actions and future worker/user requests.
- Active exports, signed download links and long-running jobs must re-check authorization at download/commit boundaries or use an explicitly approved immutable authorization snapshot with expiry.
- Revoking access does not retroactively erase audit attribution.

---

# 21. Route permission coverage and registry drift

Every authenticated route in `API-ROUTES.md` must reference either:
- one registered permission key;
- an explicit relationship-based self-service policy;
- an explicit public allow-list policy;
- a verified provider identity policy;
- a workload identity and narrow job scope.

No route may rely on “authenticated” alone when it accesses organization, tenant, platform or financial resources.

The API route inventory and matrix permission catalogue must be checked in CI. A simple static test can compare route metadata permission strings to the registry key set. Fail CI when:
- a route references an unknown key;
- a registered permission has no owner/security plane;
- a platform key appears in an organization role;
- a permission is added without a scope policy;
- a high-risk permission lacks step-up/approval metadata as required.

Do not auto-grant newly added permissions to all roles. Unknown or missing permission metadata means deny.

---

# 22. Additional authorization decision register

This section supplements RBAC-DEC-001..015; it does not silently resolve them.

| ID | Decision | Blocks |
|---|---|---|
| RBAC-DEC-016 | Do predefined role templates ship as immutable permission bundles or owner-editable templates? | Role registry/schema |
| RBAC-DEC-017 | Are billing-run execution rights Owner-only or delegable to Accountant/Manager? | Recurring billing command |
| RBAC-DEC-018 | Who may upload/delete property, unit and maintenance media? | Media endpoints |
| RBAC-DEC-019 | Can Operations Staff read applicant contact details and upload maintenance evidence? | Application/privacy scope |
| RBAC-DEC-020 | Does document.read cover only generic organization documents, or are agreement/tenant document permissions fully separate? | Document download policy |
| RBAC-DEC-021 | Which actions require audit on denied attempts vs completed sensitive actions only? | Audit volume/privacy |
| RBAC-DEC-022 | Revocation propagation target for server caches, queued exports and signed downloads? | Cache/worker controls |
| RBAC-DEC-023 | Can a delegated role administrator create another role administrator? | Delegation chain |
| RBAC-DEC-024 | Who may reinstate membership and under which suspension reason classes? | Member lifecycle |
| RBAC-DEC-025 | Which sensitive permission grants require maker-checker even when owner performs them? | Separation of duties |

---

# 23. Role matrix acceptance checklist

- [ ] Every permission used by API routes exists in the registry.
- [ ] Every permission has one security plane and one resource/scope policy.
- [ ] Platform roles and organization roles remain separate.
- [ ] Baseline role grants are explicit and conservative.
- [ ] `Config` grants are explicit, bounded and audited.
- [ ] Custom roles cannot contain platform/primary-owner/protected governance permissions.
- [ ] Grant ceiling is enforced against delegator's current effective permission and scope.
- [ ] Property assignment further restricts Manager/Operations/Config grants.
- [ ] Tenant/applicant access is relationship-based, not organization staff RBAC.
- [ ] Upload intent completion cannot change the original target or scope.
- [ ] Document read never bypasses sensitive-document relationship policies.
- [ ] Billing-run preview is read-only; execution is separately protected/idempotent.
- [ ] Role/assignment revocation invalidates access promptly.
- [ ] Export and background jobs re-check authority at the specified boundary.
- [ ] Authorization registry drift tests run in CI.
- [ ] Every sensitive operation has positive, negative, cross-scope and concurrency tests.
