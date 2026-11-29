# Nestora — Platform Admin Governance and Privileged Access

**Status:** Proposed platform-governance specification for product-owner, security, and legal review  
**Product:** Nestora  
**Market:** India first  
**Language:** TypeScript strict  
**Authentication:** Custom server-managed sessions  
**Authorization:** Separate platform security plane  
**Database:** PostgreSQL · **ORM:** Prisma

> This document governs people who administer Nestora itself. It defines privileged role grants, Super Admin protection, MFA/step-up, dual approval, support access, emergency access, moderation, account/workspace suspension, audit, and recovery. It is a design contract, not a claim that these controls exist in code. Policies marked Decision required must be approved before the affected capability is enabled.

---

# 1. Purpose and governing principles

Nestora must distinguish operating the SaaS platform from operating a property owner's workspace. Platform administration is a separate trust boundary.

Mandatory principles:

1. **Separate security plane:** platform administrator grants are not organization memberships or organization roles.
2. **Deny by default:** every platform action requires a current grant, exact permission, scope, active privileged session, and any required approval.
3. **Least privilege:** assign only the minimum platform permissions and customer-data scope needed for a person's job.
4. **No self-elevation:** an administrator cannot grant themselves a higher privilege or approve their own privileged grant.
5. **No silent customer impersonation:** no generic "log in as owner/tenant" endpoint or invisible session substitution.
6. **Purpose-limited customer access:** support access must be linked to a case, narrow in scope, time-limited, approved, and audited.
7. **Step-up for sensitive operations:** ordinary login is not enough for high-impact platform actions.
8. **Independent approval:** high-risk changes require a different eligible approver where policy says dual control.
9. **Immutable accountability:** privileged requests, decisions, access, actions, denials, and revocations are recorded.
10. **Preserve customer records:** suspension or moderation never deletes or rewrites tenancy, invoice, payment, agreement, deposit, or ledger history.
11. **Reversible controls where possible:** prefer temporary suspension/restriction with review and appeal over irreversible deletion.
12. **Emergency access is controlled:** break-glass access is rare, time-limited, alerted, scoped, and reviewed after use.
13. **No bypass of domain invariants:** platform privilege cannot forge payment-provider evidence, bypass balanced ledger checks, create overlapping tenancies, or rewrite issued financial history.
14. **Separation of duties:** requesters, approvers, and executors are separated for high-risk actions when staffing and policy require it.
15. **No privilege from possession of an identifier:** knowing an organization ID, user ID, listing ID, ticket ID, or payment reference never grants access.

This document supplements ROLE-PERMISSIONS-MATRIX.md, AUTHENTICATION.md, AUTHORIZATION.md, SECURITY.md, BUSINESS-RULES.md, and STATE-MACHINES.md. It does not replace domain-specific financial or tenancy controls.

# 2. Platform security plane and role boundaries

## 2.1 Platform principals

| Role | Primary purpose | Default access boundary |
|---|---|---|
| Platform Super Admin | Highest platform governance and emergency control | Platform-wide configuration and grant governance; customer content still purpose-limited |
| Platform Admin | Routine platform operations | Only assigned platform organization/user operations and escalations |
| Support Agent | Customer service | Assigned support tickets and minimum case-scoped customer data |
| Finance Operations | Nestora SaaS financial operations | Platform subscription billing, platform settlements, fees, and reconciliation |
| Trust & Safety Moderator | Marketplace integrity | Listing reports, moderation evidence, moderation actions and appeals |
| Security/Incident Responder | Security investigation, if this role is approved | Incident-scoped security metadata and narrowly approved response actions |
| System Worker | Automated platform processes | Exact workload identity and job/resource scope, never an interactive human grant |

A user may also be a customer/organization member, but that relationship is separate. If one account holds both a customer membership and platform grant, each request must explicitly resolve the security plane and must not carry platform permissions into customer routes.

## 2.2 Platform Super Admin

Super Admin is a protected governance capability, not a normal user-facing role.

Recommended safeguards:
- Very small number of named people.
- Strong phishing-resistant MFA where practical; authenticator-based MFA is a minimum fallback.
- Step-up authentication for grants, emergency access, security settings, and customer-data access.
- No self-grant, self-approval, or unilateral silent promotion.
- Every grant has an issuer, independent approver, reason, start time, review/expiry policy, and immutable audit record.
- A standing Super Admin grant is periodically reviewed and can be revoked immediately.
- Privileged access to customer records remains purpose-limited and logged.
- Break-glass access is separately recorded, even for a Super Admin.

Super Admin cannot:
- mark an unverified online payment as captured;
- edit/delete posted ledger entries;
- alter issued invoice snapshots;
- erase audit records;
- fabricate tenant consent, signatures, or provider webhooks;
- bypass PostgreSQL integrity constraints;
- use customer support access without a purpose, scope, and audit event.

## 2.3 Platform Admin

Platform Admin handles approved operational tasks such as:
- reviewing organizations and account status;
- applying policy-based organization/user restrictions;
- operational escalation;
- viewing approved platform metadata;
- coordinating moderation/support workflows;
- managing assigned operational cases.

Platform Admin does not automatically receive:
- Super Admin grant management;
- unrestricted access to customer documents or rental ledgers;
- customer impersonation;
- authority to change primary owner;
- authority to edit owner-created rental payments or expenses;
- authority to override a provider payment result;
- full platform finance adjustment authority.

Every privilege beyond baseline must be an explicit platform permission grant.

## 2.4 Support Agent

Support Agent access is ticket-first:
- View assigned tickets and customer-provided messages.
- View a minimal account/workspace status summary if needed.
- Request additional scoped access rather than browsing the customer workspace.
- No direct access to identity documents, private agreements, tenant PII, rent ledger, bank details, or payment evidence by default.
- No password reset on behalf of a user.
- No changing verified phone/email on behalf of a user.
- No session creation or session-token disclosure for a customer.
- No hidden impersonation.

Support Agents may guide customers through self-service recovery. A support ticket is not identity proof.

## 2.5 Finance Operations

Finance Operations handles Nestora's own SaaS money movement:
- platform subscription invoices and payments;
- provider account settlements and fees for Nestora revenue;
- platform subscription refunds/adjustments under approval;
- subscription reconciliation and finance reports.

This role does not automatically expose:
- owner rental income;
- tenant rent invoices;
- owner security deposits;
- organization expense data;
- tenant payment credentials or identity documents.

The finance data plane must distinguish Nestora subscription transactions from customer rental transactions in both routes and repositories.

## 2.6 Trust & Safety Moderator

Trust & Safety may:
- review marketplace reports;
- inspect public listing content and report evidence submitted for moderation;
- apply defined listing warning, hide, pause, or removal actions;
- communicate moderation decisions;
- review appeals.

Trust & Safety may not:
- edit owner property/unit facts;
- activate/end tenancies;
- issue rent invoices;
- allocate or reverse customer payments;
- access private tenant documents without a separately approved, case-specific purpose;
- modify owner ledger entries.

## 2.7 Security/Incident Responder

A dedicated security role is optional until the team requires it. If enabled:
- permissions are incident-scoped;
- access is limited to security telemetry and the affected accounts/resources;
- customer business data is not included unless necessary and approved;
- sensitive response actions require a reason and, where feasible, a second approver;
- incident access expires when the incident is closed.

Do not create an all-powerful generic "internal staff" role.

# 3. Privileged identity, MFA, and sessions

## 3.1 Separate privileged authentication state

Platform grants must not rely on a role claim copied into a long-lived session cookie or client-side token.

The server resolves:
- active user state;
- current platform grant;
- granted platform role and permissions;
- privileged session/MFA assurance;
- grant expiry/revocation;
- current step-up proof for the requested action.

A regular customer session may be eligible to start a separate platform authentication/elevation flow only after the identity is explicitly granted a platform role. A customer login never becomes a platform session merely because a URL uses /platform.

## 3.2 MFA baseline

Recommended baseline:
- MFA is mandatory for Platform Super Admin and Platform Admin.
- Prefer phishing-resistant WebAuthn/passkeys or hardware security keys.
- TOTP authenticator is an acceptable supported fallback.
- SMS OTP alone is not sufficient as the only MFA factor for Super Admin.
- Recovery codes are single-use, generated with high entropy, stored hashed, and shown only once.
- MFA enrollment/removal requires recent re-authentication and security notification.
- Resetting another admin's MFA requires a separate reviewed recovery process.
- Support Agents should use MFA before any case-scoped customer data access.
- Finance Operations should use MFA before refund/adjustment/reconciliation-close actions.

**Decision required:** supported MFA methods, required roles, fallback policy, recovery reviewer, and whether hardware security keys are mandatory for Super Admin.

## 3.3 Step-up authentication

Step-up means the person proves control of an additional factor or re-authenticates immediately before a sensitive action.

A step-up proof must be:
- bound to user, privileged session, security plane, and intended action class;
- short-lived;
- single-use for high-risk commands where practical;
- stored/validated server-side;
- invalidated on logout, session rotation, grant revocation, or account suspension.

A successful step-up for viewing a ticket must not authorize a platform grant change or customer financial access.

Suggested step-up action classes:
- platform grant create/revoke;
- Super Admin governance;
- support access approval/use;
- user/organization suspension or reinstatement;
- moderation removal or appeal override;
- platform finance refund/adjustment;
- data export;
- break-glass activation;
- security configuration changes.

## 3.4 Privileged session lifecycle

Suggested states:
- requested;
- mfa_pending;
- active;
- step_up_required;
- suspended;
- revoked;
- expired.

Rules:
- Privileged session has a shorter absolute lifetime than ordinary sessions.
- Idle timeout is separately enforced.
- Session is invalidated when the grant expires/revokes or the account is suspended.
- MFA assurance and authentication time are server-side facts.
- A privileged session is not reusable for another security plane.
- Elevation is logged; successful and failed step-up attempts are logged safely.

**Decision required:** privileged absolute/idle timeout, maximum devices, step-up freshness window, and whether platform admin access uses a separate login origin.

# 4. Platform grant lifecycle and approval

## 4.1 Grant lifecycle

Suggested states:
- requested;
- pending_approval;
- approved;
- active;
- suspended;
- revoked;
- expired;
- rejected.

Grant creation must record:
- target user;
- platform role;
- exact permission bundle or policy version;
- requested scope;
- requester;
- independent approver;
- reason and ticket/incident reference if applicable;
- requested start and expiry/review date;
- MFA requirement;
- grant version;
- timestamps and audit event references.

## 4.2 Grant rules

1. Target account must be active and verified under the account policy.
2. Target must enroll/confirm required MFA before activation.
3. Requester cannot approve their own grant.
4. An existing admin cannot grant a role above their own grant ceiling.
5. Platform Admin cannot create or promote Super Admin.
6. Super Admin grant requires an independent governance path; no self-approval and no default one-click grant.
7. Role/permission changes create a new grant version or new grant record; do not rewrite historical grant facts.
8. Expiry/revocation invalidates privileged access promptly.
9. A grant with an expired approver/requester authority cannot be activated.
10. Grant reviews are periodic and are recorded even when access remains unchanged.

## 4.3 Recommended approval model

| Grant/change | Requester | Approver | Additional guard |
|---|---|---|---|
| Support Agent | Platform Admin / authorized HR/governance process | Different Platform Admin | MFA and ticketing/training requirements |
| Finance Operations | Platform Admin / finance lead | Different eligible finance/platform approver | Scope and financial conflict review |
| Trust & Safety | Platform Admin / moderation lead | Different eligible admin | Moderation policy training |
| Platform Admin | Super Admin or governance authority | Different Super Admin/governance approver | MFA, reason, time/review limit |
| Platform Super Admin | Existing governance authority | Independent second authorized Super Admin or out-of-band governance process | Strong MFA, emergency contact, recorded approval |
| Permission expansion | Grant owner/requester | Independent approver for sensitive scope | Diff of old/new permissions |

This matrix is a recommended governance design, not a final staffing policy. If the team is too small for independent approvers, do not silently remove the control. Use a documented fallback with out-of-band approval, notification, enhanced audit, and later review.

# 5. Privileged action approval framework

## 5.1 Action risk tiers

| Tier | Typical actions | Minimum controls |
|---|---|---|
| P0 — Routine | Read platform dashboards, view assigned support tickets, view public report metadata | Active grant, exact permission, scope, audit where sensitive |
| P1 — Operational mutation | Assign tickets, request customer information, pause a listing temporarily | Active grant, reason where relevant, audit |
| P2 — High impact | Suspend/reinstate user or organization, remove listing, approve scoped support access, export restricted data | Step-up, reason, scoped permission, second approval for configured cases, alert |
| P3 — Critical governance/financial | Grant/revoke Platform Admin/Super Admin, break-glass activation, platform refund/large adjustment, irreversible moderation override | Strong MFA, step-up, independent approval, out-of-band alert, immutable audit, post-action review |

Risk tier is not a substitute for the action-specific permission. Every action still checks its exact permission and state transition.

## 5.2 Approval request record

For actions requiring approval, create a durable request before execution containing:
- action key;
- requester user and grant;
- target resource/scope;
- reason and evidence references;
- safe request summary/hash;
- risk tier;
- approver policy/version;
- eligible approvers;
- expiry;
- status;
- approval/rejection reason;
- execution reference and result;
- timestamps.

Approval must be bound to an immutable action payload. If the requester changes target, scope, amount, or material parameters, invalidate the approval and require a new one.

## 5.3 Approval rules

- Requester and approver must be different users for maker-checker controls.
- Approver must have current permission to approve that exact action.
- Approver must not be the target user where conflict policy prohibits it.
- A second approval cannot be replaced by a second browser tab/session of the requester.
- Approval expires after the configured window.
- Rejected/cancelled/expired approval cannot be reused.
- The executed command re-checks resource state, permission, grant, scope, and step-up inside its transaction.
- Approval does not guarantee execution if facts changed after approval.
- Record both approval decision and final execution result.

# 6. Break-glass emergency access

## 6.1 Purpose

Break-glass exists only when ordinary privileged access is unavailable and urgent action is necessary to protect:
- platform availability or integrity;
- customer account security;
- financial data integrity;
- data confidentiality;
- safety/legal response deadlines.

It is not for convenience, routine customer support, forgotten admin passwords, or bypassing an inconvenient approval.

## 6.2 Preconditions and controls

Every break-glass activation requires:
- active named human identity;
- strongest available MFA/step-up;
- incident/ticket reference;
- clear reason and affected systems/resources;
- exact minimum permissions and scope;
- short automatic expiry;
- alert to designated governance/security contacts;
- immutable audit event before access is granted;
- explicit acknowledgement of monitoring;
- post-incident reviewer.

If the normal approval service is unavailable, an approved emergency fallback may allow one designated emergency authority to activate narrow access. That exception must be defined in advance and reviewed immediately after recovery. Do not make every Super Admin a permanent unmonitored break-glass account.

## 6.3 Break-glass lifecycle

Suggested states:
- requested;
- approved;
- active;
- expired;
- revoked;
- review_pending;
- reviewed.

Flow:
1. Operator opens/links incident.
2. Operator requests exact scope, reason and expiry.
3. Policy checks role, MFA, eligible scope and any available independent approval.
4. System writes activation audit and sends alert.
5. System issues a separate privileged session/grant with automatic expiry.
6. Every access/action during the session records incident ID and scope.
7. Session expires or is revoked when need ends.
8. Reviewer examines actions, data accessed, changes, and exceptions.
9. Incident record is marked reviewed with findings and remediation.

## 6.4 Explicit prohibitions

Break-glass must not:
- disable or delete audit logging;
- reveal or create raw customer passwords/session tokens;
- mark provider payments captured without provider evidence;
- edit posted ledger entries or issued invoice snapshots;
- bypass database constraints;
- grant permanent Super Admin status;
- enable unlogged customer impersonation;
- export all customer data when one record is sufficient.

# 7. Customer support access and impersonation policy

## 7.1 Default position: no impersonation

Nestora does not provide a generic endpoint or UI that silently creates a session as a customer. Support agents cannot see customer passwords, raw session tokens, OTPs, or private recovery secrets.

Support should use:
- customer-provided screenshots/diagnostics;
- safe account/workspace status metadata;
- request IDs and redacted error details;
- a customer-initiated screen-share/session where appropriate;
- a narrowly scoped temporary support grant if deeper server-side inspection is approved.

## 7.2 Support access request

A support access request must include:
- assigned support ticket ID;
- customer organization/user;
- precise resource scope (e.g. listing ID, invoice ID, one property);
- purpose and troubleshooting question;
- requested read/write capabilities;
- requester and request timestamp;
- proposed duration;
- data sensitivity classification;
- customer consent/evidence if the policy requires it;
- independent approver;
- final expiry and revocation state.

## 7.3 Support access default permissions

Default is read-only and field-limited:
- account status and verification flags (not secrets);
- workspace status and limited workspace metadata;
- listing publication state and public listing data;
- invoice/payment processing status metadata where needed to investigate a ticket, with sensitive values masked;
- relevant request/error correlation IDs;
- ticket-specific status/history.

Not available by default:
- tenant identity documents;
- full bank details or payment credentials;
- raw provider payloads/secrets;
- full private agreements;
- unrelated tenant records;
- organization-wide financial reports;
- editing property, rent, tenancy, invoice, payment, deposit or ledger data;
- changing account email/phone/password;
- creating/revoking user sessions;
- using the customer application as if the agent were the user.

## 7.4 If a future view-as feature is explicitly approved

The default remains disabled. A future customer-assisted view-as feature would require a separate ADR and security review. Minimum conditions:
- customer explicitly initiates and sees the support session;
- agent identity and support ticket are visibly displayed;
- restricted, read-only view by default;
- no ability to perform payment, ownership, tenancy, password, contact, export, or financial mutation;
- customer can terminate access immediately;
- strict time limit and automatic expiry;
- every resource view and action audited;
- no session cookie/token impersonation;
- no reuse of customer's authentication credentials;
- access is disabled after the support ticket closes or consent is withdrawn.

This section is a future guardrail, not approval to implement view-as.

## 7.5 Support access termination

Revoke support grant when:
- scope/duration ends;
- ticket closes or is reassigned out of scope;
- customer withdraws consent where consent is required;
- requester loses support role or assignment;
- approver revokes grant;
- organization/user is suspended and policy blocks access;
- suspicious access is detected;
- break-glass/security incident supersedes ordinary support access.

Every read under a support grant must include the grant ID and ticket ID in audit metadata. The application must check support grant status on every access, not only when the support page first opens.

# 8. Organization and user suspension/reinstatement

## 8.1 Distinguish the targets

These are different actions and must not share one ambiguous "block" flag:
- Nestora user account suspension;
- organization/workspace suspension;
- organization membership suspension;
- listing moderation pause/hide;
- payment-provider risk/manual review;
- subscription entitlement restriction.

Each has a separate source, reason, lifecycle, owner, and appeal path.

## 8.2 User suspension

Allowed reasons may include credible compromise, abuse, fraud, legal instruction, safety threat, or policy violation. The approved policy must define reason categories and evidence thresholds.

Flow:
1. Resolve the user and affected platform context.
2. Verify platform permission and action scope.
3. Record reason, evidence, risk tier and case/incident.
4. Request independent approval when configured.
5. Apply user status transition to suspended.
6. Revoke active sessions and privileged sessions as policy requires.
7. Block new login and protected user actions.
8. Preserve organization, tenancy, invoice, payment, and audit history.
9. Notify the user safely unless notification would create a documented risk/legal issue.
10. Provide appeal/review route.

A suspended user may retain legal ownership/financial facts; suspension must not silently transfer organization ownership or terminate tenancies.

## 8.3 Organization suspension

Organization suspension can restrict workspace access, marketplace publication, new tenancy creation, or new actions based on a defined policy.

Flow:
1. Record target organization, reason code, evidence and ticket/incident.
2. Distinguish temporary protective hold from a formal policy suspension.
3. Apply the configured approval/notice policy.
4. Set organization status to suspended and record actor/time.
5. Revoke/block active workspace operations according to suspension mode.
6. Pause/unpublish public listings only through explicit listing/moderation transitions.
7. Preserve existing agreements, active tenancy facts, invoices, collections, deposits, expenses, ledger and audit.
8. Allow only the documented owner read-only/appeal path, if approved.
9. Notify owner and provide appeal/reinstatement process unless prohibited.
10. Review and reinstate/continue/close through an explicit command.

Never:
- delete property/unit inventory;
- cancel rent invoices automatically;
- mark payments failed or refund them automatically;
- forfeit/deduct security deposits;
- erase owner or tenant records;
- silently change the primary owner.

**Decision required:** suspended workspace mode (fully blocked vs limited read-only for owner), marketplace effect, rent collection access during suspension, notice/appeal timeline, and suspension criteria.

## 8.4 Reinstatement

Before reinstating:
- confirm reason is resolved or suspension no longer required;
- verify actor permission and any second approval;
- check account/workspace security and current ownership/membership integrity;
- re-evaluate listings individually before republishing;
- do not automatically republish previously hidden listings without eligibility checks;
- restore only the permissions/features covered by the reinstatement;
- preserve original suspension and reinstatement events;
- notify affected parties safely.

Reinstatement does not reverse financial events or delete suspension audit history.

# 9. Marketplace moderation and appeals

## 9.1 Moderation triggers

A listing may enter review because of:
- user report;
- suspicious content or prohibited listing;
- duplicate/misleading advertisement;
- repeated abuse signals;
- legal/safety complaint;
- platform policy automation.

A report is an allegation, not proof of wrongdoing.

## 9.2 Moderation workflow

1. Create report with category, reporter, listing reference, details and evidence references.
2. Apply rate limiting and duplicate-report controls.
3. Queue for Trust & Safety review.
4. Moderator checks published facts and evidence within assigned scope.
5. Choose one of: no action/dismiss, request clarification, temporary hold, warning, pause/hide, remove/archive under policy, escalate.
6. Record reason, evidence reference, policy version, actor, timestamp and expiry/review date.
7. Notify owner with safe reason and appeal path unless disclosure is legally restricted.
8. Preserve listing, application and unit history.
9. Review appeal by an independent moderator where feasible.
10. Resolve moderation action with explicit outcome.

Do not automatically suspend an entire organization because one listing is reported unless a separate risk/legal policy requires an emergency hold.

## 9.3 Temporary moderation action

A moderation action must specify:
- target type and ID;
- action type;
- reason code and narrative;
- evidence reference;
- effective time;
- expiry or scheduled review;
- actor/platform grant;
- affected visibility/operation;
- appeal deadline where applicable;
- state and final resolution.

An expired temporary action should not blindly republish the listing. Run fresh listing eligibility and organization/unit status checks first.

## 9.4 Appeal process

- Only eligible owner/authorized representative can appeal an organization listing action.
- Appeal references original moderation action.
- Capture reason and supporting evidence.
- Reviewer should not be the original actor for high-impact cases where feasible.
- Appeal may uphold, modify, or revoke the moderation action.
- A successful appeal creates a new action/result; do not erase the original decision.
- Republish is a separate command and requires listing eligibility.
- Appeal outcome and notification are audited.

**Decision required:** listing policy categories, warning/removal thresholds, appeal window, reviewer separation, temporary hold expiry, and urgent legal/safety takedown path.

# 10. Platform financial and subscription administration

Finance Operations controls Nestora's subscription business, not customer rent ledgers.

Required controls:
- Separate platform subscription invoices/payments from rental invoices/payments.
- Use provider-verified collection/refund outcomes.
- Use idempotency and provider event inbox.
- Record approval for subscription credits/refunds and exceptional plan adjustments.
- Reconciliation changes must preserve original evidence and create adjustment records.
- No direct edit/delete of posted subscription ledger entries.
- Restrict export of customer billing contact/transaction records to required fields.
- Record maker, checker, reason, amount, currency, provider reference and result.
- Never use platform finance permission to access customer rent payment data.

Any platform payout/settlement capability requires a distinct reviewed flow, provider contract, and finance-accounting model before implementation.

# 11. Audit, monitoring, and evidence

## 11.1 Required privileged audit events

At minimum record:
- platform admin grant requested, approved, activated, changed, suspended, revoked, expired;
- MFA enrollment/removal/recovery and failed step-up;
- privileged session start, elevation, expiry and revocation;
- support access request, approval, use, denied access and revocation;
- each customer resource read under support access;
- break-glass request, activation, each privileged action, expiry and review;
- user/organization suspension and reinstatement;
- moderation report review, action, expiry and appeal;
- platform subscription financial adjustment/refund/reconciliation;
- sensitive export creation and download;
- policy/permission catalogue changes;
- failed or denied privileged actions;
- emergency configuration/security changes.

Audit event fields:
- event ID and event version;
- actor user ID and platform grant ID;
- approver ID where relevant;
- security plane;
- action/permission key;
- target resource type/ID and organization ID if relevant;
- case/incident ID;
- reason and policy version;
- before/after state summary where safe;
- request/correlation ID;
- timestamp and outcome;
- source IP/user agent where lawful and useful.

Do not store credentials, OTPs, raw cookies/tokens, full payment credentials, identity document contents, or unrestricted provider payloads in audit metadata.

## 11.2 Audit integrity and access

- Append-only to ordinary application roles.
- Separate permission for audit read.
- Restrict audit export and monitor it.
- Consider tamper-evident archival or external immutable log storage for critical privileged events.
- Retention is defined in DATA-LIFECYCLE.md and legal review; do not invent a statutory period.
- Database administrators must not silently alter audit history; operational access itself should be logged where feasible.

## 11.3 Alerting

High-priority alerts:
- new Super Admin or Platform Admin grant;
- grant scope expansion or unusual permission assignment;
- failed/repeated MFA or step-up;
- break-glass activation;
- support access outside normal hours or unexpected data scope;
- mass organization/user suspension;
- mass listing removal;
- platform financial adjustment/refund beyond policy;
- audit/outbox failure;
- repeated cross-organization access denial;
- attempts to invoke disabled impersonation routes;
- privileged access after grant expiry/revocation.

Use privacy-safe metadata and avoid full phone/email or high-cardinality metrics labels.

# 12. Data model implications

The implementation schema should support, as needed:

- platform_roles and platform_role_permissions;
- platform_admin_grants with grant state, requester, approver, reason, scope, start, expiry and revocation;
- platform_privileged_sessions or an explicit privileged-session assurance record;
- MFA factors and single-use recovery codes (secrets stored hashed/encrypted by factor type);
- privileged_action_approvals with immutable action payload hash, requester, approver, expiry, decision, execution reference;
- support_tickets;
- support_access_grants with ticket, target organization/resource scope, capabilities, requester, approver, consent evidence, start, expiry, revocation;
- break_glass_events/access grants with incident, reason, scope, activator, approver/fallback, expiry and review status;
- moderation_actions and moderation_appeals;
- platform_security_events and append-only audit_logs;
- policy versions or permission catalogue versions for reproducibility.

Design rules:
- Platform grant tables are never reused as organization member_roles.
- Support access is a separate grant, not a customer membership or owner impersonation.
- A permission change should be versioned/traceable.
- Approval records bind to a hash of the proposed operation; material payload change invalidates approval.
- Expiry must be enforced server-side on every action.
- Private evidence is stored in private object storage with short-lived access and audited downloads.
- Do not persist generic polymorphic resource access without validating resource type, organization scope, and approved capabilities.

Any new tables/fields must be reconciled with DATABASE-SCHEMA.md and DATABASE-MIGRATIONS.md before implementation.

# 13. API and service boundaries

Platform routes are listed in API-ROUTES.md. They must use named commands and exact platform permissions.

Examples of application use cases:
- requestPlatformGrant;
- approvePlatformGrant;
- activatePlatformGrant;
- suspendPlatformGrant;
- revokePlatformGrant;
- startPrivilegedSession;
- completeStepUp;
- requestSupportAccess;
- approveSupportAccess;
- revokeSupportAccess;
- requestBreakGlassAccess;
- activateBreakGlassAccess;
- reviewBreakGlassUse;
- suspendPlatformUser;
- reinstatePlatformUser;
- suspendOrganization;
- reinstateOrganization;
- createModerationAction;
- appealModerationAction;
- resolveModerationAppeal;
- approvePlatformFinancialAdjustment.

Do not expose a generic endpoint that accepts arbitrary role, permission array, status, customer identity, or target action. Use Zod discriminated command DTOs and server-derived actor context.

Route Handler responsibilities:
- authenticate platform session;
- verify MFA/step-up assurance;
- resolve exact grant;
- validate request and reason;
- invoke application use case;
- serialize safe DTO and request ID.

The use case rechecks grant, scope, approval, resource state, and idempotency in its transaction. The UI is not the authorization boundary.

# 14. Incident and emergency response workflow

For a platform security incident:
1. Create incident record with severity, commander/owner, start time and affected systems.
2. Preserve relevant security logs/evidence.
3. Restrict compromised platform grants/sessions.
4. Activate narrowly scoped emergency access only if needed.
5. Contain affected user/organization/listing through explicit suspension commands.
6. Coordinate legal/privacy/compliance review where relevant.
7. Restore from trusted deployment/configuration or rotate compromised secrets.
8. Verify provider credentials, webhooks, queues, and database integrity.
9. Reconcile payments and financial events before declaring financial recovery complete.
10. Notify affected customers/regulators where required by approved legal/privacy process.
11. Revoke emergency access and rotate temporary credentials.
12. Complete independent post-incident review and corrective actions.

Do not alter customer transactions to make a dashboard look consistent. Preserve evidence and reconcile from source records.

# 15. Revocation and emergency shutdown

A privileged grant must be revocable by an authorized higher-trust operator or approved emergency procedure.

Upon revocation:
- mark grant revoked with actor, time and reason;
- invalidate privileged sessions;
- invalidate outstanding step-up proofs;
- remove active support/break-glass access derived from that grant;
- invalidate permission caches/version;
- stop newly queued privileged jobs that are not yet executed where safe;
- preserve completed audit/history;
- alert governance/security owners.

For compromised platform identities:
- suspend user account and revoke all sessions;
- revoke platform grants;
- rotate affected secrets/credentials;
- review actions since suspected compromise;
- assess customer data access and notify under approved incident policy.

# 16. Required tests and exercises

## Platform grant tests
1. Platform Admin cannot create/promote a Super Admin.
2. Grant requester cannot approve their own grant.
3. Expired/revoked grant cannot start or continue a privileged session.
4. Permission expansion requires reapproval.
5. Grant revocation invalidates active sessions and cache.
6. A user with both customer membership and platform grant cannot use platform role in organization routes.

## MFA and step-up tests
7. Platform Super Admin/Admin without required MFA is denied.
8. Step-up for one action does not authorize another action class.
9. Expired/replayed step-up proof is rejected.
10. MFA recovery requires the approved separate process.

## Support access tests
11. Support Agent cannot read customer resources without assigned case and active support grant.
12. Support grant for one invoice cannot read another tenant/property.
13. Customer data read logs ticket, support grant, agent and resource.
14. Grant expiry, ticket closure or consent withdrawal revokes access.
15. Generic impersonation endpoint does not exist.
16. Support Agent cannot change customer phone/password or create customer session.

## Break-glass tests
17. Break-glass cannot activate without incident reference, reason, scope, expiry and required MFA.
18. Break-glass auto-expires and alerts.
19. Each action under break-glass carries incident/grant audit context.
20. Reviewer can inspect full action list and mark review complete.
21. Break-glass cannot disable logging or mutate immutable financial records.

## Suspension/moderation tests
22. User suspension revokes sessions but preserves ownership/financial history.
23. Organization suspension blocks only policy-defined actions and preserves rent/tenancy/payment facts.
24. Reinstatement does not auto-republish invalid listings.
25. Listing report alone does not automatically prove misconduct.
26. Appeal preserves original moderation decision and creates a new outcome.
27. Trust & Safety cannot mutate customer invoice/payment/ledger.

## Finance and audit tests
28. Finance Operations cannot access owner rent ledgers.
29. Platform subscription adjustment requires reason/approval/idempotency.
30. Audit log is append-only for ordinary application roles.
31. Audit failure on a critical privileged action prevents the action from committing.
32. Concurrent grant revocation and sensitive action follow a defined transaction policy.

Conduct periodic tabletop exercises for Super Admin compromise, provider outage, customer-data exposure, malicious listing, and accidental organization suspension.

# 17. Decisions required before enabling platform administration

| ID | Decision | Recommended direction | Blocks |
|---|---|---|---|
| GOV-DEC-001 | Which humans may hold Super Admin? | Named minimal cohort; no self-grant | Super Admin setup |
| GOV-DEC-002 | Super Admin grant approval count | Two independent approvals/out-of-band governance | Grant flow |
| GOV-DEC-003 | MFA methods | WebAuthn/security key preferred; TOTP fallback; SMS alone insufficient | Platform login |
| GOV-DEC-004 | Privileged session lifetime/idle timeout | Shorter than customer session; explicit expiry | Privileged session |
| GOV-DEC-005 | Step-up freshness by action | Per-action class and single-use for P3 | Sensitive commands |
| GOV-DEC-006 | Break-glass approver and fallback | Independent on-call authority; emergency fallback audited/reviewed | Emergency access |
| GOV-DEC-007 | Support access capability | Case-scoped read-only, no impersonation | Support tooling |
| GOV-DEC-008 | Customer consent requirement | Explicit consent for support access to private records, except approved legal/security emergency | Support access |
| GOV-DEC-009 | Support grant duration | Short bounded grant with auto-expiry | Support tooling |
| GOV-DEC-010 | Organization suspension mode | Blocked vs owner read-only; preserve existing bills and records | Suspension |
| GOV-DEC-011 | Notice/appeal windows | Define per policy category and urgency | Suspension/moderation |
| GOV-DEC-012 | Moderation category/severity thresholds | Written policy matrix | Marketplace moderation |
| GOV-DEC-013 | Platform Admin scope | Explicit permissions; avoid broad default customer access | Admin role |
| GOV-DEC-014 | Finance approval thresholds | INR thresholds and maker-checker | Platform financial controls |
| GOV-DEC-015 | Audit retention and immutable archive | Align with DATA-LIFECYCLE.md and legal review | Audit operations |
| GOV-DEC-016 | Incident notification/legal escalation | Named incident owner and reviewed criteria | Incident response |
| GOV-DEC-017 | Security/Incident Responder role | Add only if staffing requires distinct separation | Role catalogue |

Until these are decided, implement deny-by-default and keep support access, view-as, break-glass and high-risk admin actions disabled or behind explicit feature flags.

# 18. Definition of done

Platform administration is ready for production only when:
- platform and organization security planes are distinct in schema, APIs, request context and tests;
- role grants have issuer/approver/reason/scope/expiry/revocation;
- Super Admin cannot self-grant or self-approve;
- MFA and step-up are enforced server-side;
- privileged sessions expire and are revocable;
- support access is case-scoped, least-privilege and fully audited;
- no generic customer impersonation exists;
- break-glass has incident scope, expiry, alerts and post-review;
- suspension and moderation preserve financial/tenancy history;
- appeals and reinstatement are explicit workflows;
- privileged audit is append-only and monitored;
- sensitive actions enforce approval payload binding and concurrency rules;
- incident runbooks and tabletop exercises are complete;
- PostgreSQL integration, API authorization, concurrency and end-to-end tests pass;
- all remaining governance decisions are approved;
- typecheck, lint, tests and production build pass.

# 19. Related source-of-truth documents

- [Canonical Product Requirements](PRD.md)
- [Business Rules](BUSINESS-RULES.md)
- [State Machines](STATE-MACHINES.md)
- [Authentication](AUTHENTICATION.md)
- [Verification Flows](VERIFICATION-FLOWS.md)
- [Authorization Model](AUTHORIZATION.md)
- [Role and Permissions Matrix](ROLE-PERMISSIONS-MATRIX.md)
- [API Route Inventory](API-ROUTES.md)
- [API Business Logic](API-BUSINESS-LOGIC.md)
- [Database Schema](DATABASE-SCHEMA.md)
- [Database Constraints](DATABASE-CONSTRAINTS.md)
- [Security](SECURITY.md)
- [Data Lifecycle](DATA-LIFECYCLE.md, when authored)
- [Payment Flows](PAYMENT-FLOWS.md)
- [Financial Domain](FINANCIAL-DOMAIN.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)

**Next recommended documents:** PAYMENT-INTEGRATION.md and PAYMENT-RESILIENCE-AND-RECOVERY.md. The platform governance baseline now separates administrative authority; the next high-risk subsystem to specify is provider-backed money movement, webhook trust, ambiguous outcomes, reconciliation, refunds, and recovery.
