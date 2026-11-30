# Nestora — Canonical State Machines and Lifecycle Transitions

**Status:** Proposed lifecycle specification for product-owner and engineering review  
**Product:** Nestora  
**Market:** India first  
**Language:** TypeScript strict  
**Database:** PostgreSQL · **ORM:** Prisma  
**Architecture:** Modular monolith

> This document defines the proposed states, legal transitions, guards, actors, side effects, retries, and terminal behavior for Nestora. It is a design contract for future domain services, APIs, persistence, workers, and tests. It does not claim the states have already been implemented in code or finalized as Prisma enums. Any unresolved product policy remains marked as a decision rather than silently assumed.

## 1. Purpose and relationship to other documents

This document operationalizes the rule IDs in [BUSINESS-RULES.md](BUSINESS-RULES.md).

- [PRD.md](PRD.md) defines product intent and scope.
- [BUSINESS-RULES.md](BUSINESS-RULES.md) defines invariants and behavioral rules.
- **STATE-MACHINES.md** defines valid lifecycle states and transitions.
- [ERD.md](ERD.md) and [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md) define persistence.
- [API-CONTRACTS.md](API-CONTRACTS.md) defines shared wire semantics; [API-ROUTES.md](API-ROUTES.md) is the canonical route/permission inventory; [API-BUSINESS-LOGIC.md](API-BUSINESS-LOGIC.md) owns application use cases and transaction boundaries.
- [AUTHORIZATION.md](AUTHORIZATION.md) defines policy evaluation; [ROLE-PERMISSIONS-MATRIX.md](ROLE-PERMISSIONS-MATRIX.md) defines role grants and permission scope.
- [PAYMENT-FLOWS.md](PAYMENT-FLOWS.md) summarizes payment flows; [FINANCIAL-DOMAIN.md](FINANCIAL-DOMAIN.md) owns financial concepts; [PAYMENT-RESILIENCE-AND-RECOVERY.md](PAYMENT-RESILIENCE-AND-RECOVERY.md) and [WEBHOOKS-AND-IDEMPOTENCY.md](WEBHOOKS-AND-IDEMPOTENCY.md) define external-event recovery.
- [IMPLEMENTATION-ROADMAP.md](IMPLEMENTATION-ROADMAP.md) defines delivery order and acceptance gates.

If an implementation needs a transition not documented here, it must be proposed, reviewed, documented, and tested. Do not add ad hoc status strings or bypass transitions with direct database updates.

# 2. Global state-machine conventions

## 2.1 State versus derived value

Not everything displayed as a status should be a mutable state.

| Kind | Meaning | Examples |
|---|---|---|
| Persisted lifecycle state | Explicit domain workflow state with allowed transitions | listing, application, tenancy, agreement, payment attempt, refund |
| Derived state | Calculated from source facts and time | invoice overdue, invoice outstanding balance, current occupancy |
| Independent status dimension | Separate concern that must not be overloaded into one enum | unit record lifecycle, occupancy, operational availability, listing publication |
| Delivery/processing state | State of an asynchronous side effect | notification delivery, webhook processing, background job |
| Provider state | Original status reported by external provider | Razorpay order/payment/refund status |

Persist only states that represent a meaningful domain transition. Do not persist a derived status unless there is a clear projection/reconciliation strategy.

## 2.2 Transition command contract

Every state-changing domain command must:
1. Authenticate the principal.
2. Resolve the security plane (platform, organization, applicant, tenant, or public).
3. Resolve organization and resource scope on the server.
4. Check the required permission and resource relationship.
5. Load current state and required facts.
6. Validate the requested transition and business guards.
7. Perform state mutation and same-database side effects in a transaction.
8. Write audit/domain event records where required.
9. Persist an outbox event in the same transaction for asynchronous side effects.
10. Return the canonical resulting state and resource version.

No state transition may rely only on a frontend button being disabled.

## 2.3 Concurrency and idempotency

- Revalidate mutable facts inside the transaction.
- Use unique constraints, row locks, optimistic version checks, or appropriate transaction isolation for contested transitions.
- The same idempotency key and same semantic payload should return the original result.
- The same idempotency key with a different payload must return a conflict.
- A duplicated command must not duplicate invoices, payments, refunds, ownership transfers, or side effects.
- External network calls must not occur while a database transaction is held open.
- Use inbox/outbox and reconciliation for external events and side effects.

## 2.4 Transition metadata

For important transitions, capture:
- Resource ID and organization ID, where applicable.
- Previous state and resulting state.
- Actor type and actor ID.
- Command/reason and optional notes.
- Timestamp.
- Request/correlation ID and idempotency key, when applicable.
- Related event/provider reference.
- Approval actor(s), where required.

Never include passwords, OTP values, raw session tokens, payment secrets, or unnecessary sensitive payloads in audit events.

## 2.5 Notation

- `A → B` means a permitted transition.
- `[guard]` means all listed conditions must pass.
- `/ action` means a side effect is performed after the transition is accepted.
- A transition not listed is rejected by default.
- “Terminal” means no ordinary forward transition. A separate correction/reopen/appeal workflow may exist if explicitly listed.

# 3. Identity and verification state machines

## 3.1 Registration/account lifecycle

A pending registration is not yet a fully verified, privileged account.

```mermaid
stateDiagram-v2
    [*] --> PendingVerification
    PendingVerification --> Active: required verification complete
    PendingVerification --> Expired: registration window expires
    PendingVerification --> Suspended: abuse or policy action
    Active --> Suspended: security or policy action
    Suspended --> Active: authorized reinstatement
    Active --> ClosurePending: user requests closure
    ClosurePending --> Active: cancellation before closure
    ClosurePending --> Closed: retention and closure checks pass
    Expired --> [*]
    Closed --> [*]
```

| Transition | Actor | Guards | Side effects / audit |
|---|---|---|---|
| Start registration → PendingVerification | Public visitor | Required fields valid; phone normalized; uniqueness checks pass | Create restricted pending identity/challenge; queue OTP |
| PendingVerification → Active | Registrant | Required verification complete; account not expired/suspended | Mark verified channels; establish session per auth policy |
| PendingVerification → Expired | System/worker | Expiry reached | Revoke challenges; retain/delete pending data by retention policy |
| Active → Suspended | Platform authorized role / security automation | Reason and scope required | Revoke sessions or deny access; notify where appropriate; audit |
| Suspended → Active | Authorized platform role | Reinstatement review passes | Restore access; rotate/reissue sessions |
| Active → closure_pending | User or authorized support workflow | Identity and closure request verified | Record request, actor and any approved cooling-off policy |
| closure_pending → closed | System after approved workflow | No blocking financial/legal/tenancy retention conditions | Revoke sessions; apply approved anonymization/deletion; preserve required records |
| closure_pending → active | User/authorized reviewer | Cancellation allowed before completion | Cancel closure request; append history/audit |

**Rules:** Required phone OTP must be completed before workspace creation/privileged activation according to the accepted authentication policy. Account closure is not physical deletion of financial facts.

## 3.2 Verification challenge lifecycle

Challenge verification and message delivery are separate dimensions. A provider timeout can leave delivery status unknown even though the SMS reached the handset. Therefore a valid OTP must remain verifiable while the challenge is otherwise active, including when delivery status is unknown.

**Challenge verification lifecycle (security state):**

~~~mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Verified: valid purpose-bound proof consumed
    Pending --> Expired: TTL reached
    Pending --> Locked: attempt limit reached
    Pending --> Superseded: replacement challenge created
    Verified --> [*]
    Expired --> [*]
    Locked --> [*]
    Superseded --> [*]
~~~

**Delivery lifecycle (operational state):**

~~~mermaid
stateDiagram-v2
    [*] --> Queued
    Queued --> Processing: worker claims delivery
    Processing --> Sent: provider accepted
    Processing --> DeliveryUnknown: provider outcome ambiguous
    Processing --> FailedRetryable: transient definitive failure
    Processing --> FailedTerminal: permanent rejection
    DeliveryUnknown --> Sent: provider lookup/callback confirms acceptance
    DeliveryUnknown --> FailedRetryable: provider confirms retryable non-acceptance
    DeliveryUnknown --> FailedTerminal: provider confirms terminal non-acceptance
    Sent --> Delivered: provider delivery receipt
    FailedRetryable --> Queued: bounded retry after backoff
    Queued --> Cancelled: challenge superseded/expired before send
    Delivered --> [*]
    FailedTerminal --> [*]
    Cancelled --> [*]
~~~

| Transition | Guard / behavior |
|---|---|
| Create → DeliveryPending | Valid destination, purpose, normalized identity, cooldown and rate limits pass |
| DeliveryPending → Sent | Provider accepted request; acceptance does not itself verify the user |
| DeliveryPending → DeliveryUnknown | Timeout/no reliable provider response; do not assume SMS was not sent |
| DeliveryPending → DeliveryFailed | Provider definitively rejected delivery |
| Sent/DeliveryUnknown → Verified | Correct code, matching purpose/destination, unexpired challenge, not consumed/locked/superseded; delivery state is not proof of user control |
| Sent/DeliveryUnknown → Expired | Server time exceeds expiry |
| Sent/DeliveryUnknown → Locked | Attempt limit reached |
| Active challenge → Superseded | Controlled resend/rotation creates a new challenge and invalidates old code under the selected policy |

**Canonical persistence rule:** Challenge state and delivery state are separate columns/dimensions. Challenge uses `verification_challenge_state`; message delivery uses `delivery_status`. A provider callback mutates delivery evidence only and never changes challenge verification state.

**Invariants:**
- Only one successful verification consumes a challenge.
- A challenge cannot verify a different destination or purpose.
- OTP values are not logged or stored in plaintext.
- Resend cooldown and rate limits are independent from challenge expiry.
- A delivery timeout is an ambiguous delivery outcome, not proof of non-delivery.
- A valid code may verify an unexpired delivery-unknown challenge.
- Provider callbacks must be authenticated and deduplicated where supported.

**Decision required:** OTP length, TTL, attempt limit, resend cooldown, maximum sends per hour/day, provider-managed versus generated OTP, and supersession policy.
## 3.3 Session lifecycle

Suggested persisted session states: active, revoked, expired (expired may be derived from `expires_at` rather than stored).

```mermaid
stateDiagram-v2
    [*] --> Active: successful authentication
    Active --> Revoked: logout / reset / security action
    Active --> Expired: expires_at reached
    Revoked --> [*]
    Expired --> [*]
```

- Login creates a new opaque, high-entropy token; persist only its hash.
- Logout revokes the current session.
- “Logout all devices” revokes all active user sessions.
- Password reset and account suspension revoke sessions according to policy.
- Privilege elevation rotates the session and may require step-up authentication.
- Expiration is checked server-side on every authenticated request.
- A revoked/expired session cannot be revived; a new login creates a new session.

# 4. Organization, membership, invitation, and admin lifecycles

## 4.1 Organization lifecycle

Suggested states: `provisioning`, `active`, `suspended`, `closure_pending`, `closed`.

```mermaid
stateDiagram-v2
    [*] --> Provisioning
    Provisioning --> Active: owner + defaults committed
    Provisioning --> Failed: setup failure
    Active --> Suspended: policy/security/billing action
    Suspended --> Active: reinstatement
    Active --> ClosurePending: closure requested
    Suspended --> ClosurePending: closure approved
    ClosurePending --> Active: closure cancelled
    ClosurePending --> Closed: retention/financial/legal checks pass
    Failed --> [*]
    Closed --> [*]
```

- `provisioning → active` creates organization, primary owner membership, role assignment, and audit event atomically.
- If setup fails, do not leave an organization without a valid primary owner.
- Suspension restricts access and may unpublish listings according to policy; it never deletes financial/tenancy history.
- Closure requires no unresolved blocking conditions: active tenancies, unpaid liabilities, pending payments/refunds, held deposits, legal holds, or required retention.
- Closed is terminal for ordinary operations. Reopening requires an explicit controlled administrative workflow if product policy supports it.

**Decision required:** Whether suspended organizations retain read-only owner access, what triggers suspension, and exact closure blockers/retention.

## 4.2 Membership lifecycle

Canonical membership states: active, suspended, revoked. Invitation lifecycle is a separate aggregate (pending, accepted, declined, expired, revoked); do not create an active membership row merely because an invitation was sent.

```mermaid
stateDiagram-v2
    [*] --> Active: invitation accepted or approved direct add
    Active --> Suspended: temporary access restriction
    Suspended --> Active: reinstated by authorized actor
    Active --> Revoked: member removed
    Suspended --> Revoked: removed
    Revoked --> [*]
```

An invitation is a separate aggregate and has its own lifecycle in Section 4.3. A membership row does not exist in an invited state.

- Membership activation requires a valid invitation acceptance or approved direct-add command, verified user identity, and organization policy. The invited state belongs to the invitation, not the membership row.
- Suspending/revoking membership blocks subsequent protected requests immediately after the state change commits.
- Revoked membership is not reactivated; issue a new invitation or explicit rejoin workflow.
- Removing the primary owner is prohibited until ownership transfer/closure completes.
- Property assignments and role grants must be disabled/revoked consistently when membership is suspended/revoked.

## 4.3 Invitation lifecycle

Suggested states: `pending`, `accepted`, `declined`, `expired`, `revoked`.

- Create pending invitation with hashed random token, intended destination, organization, inviter, intended role, expiry.
- Accept only when the authenticated/verified identity matches the intended recipient under the invitation policy.
- Acceptance creates/activates membership and role assignments transactionally.
- Declined, expired, and revoked invitations are terminal; issue a new invitation rather than mutating the old token.
- Resending rotates token and invalidates the prior token.
- Duplicate pending invitation to same organization/destination must follow one deterministic policy (reuse/resend or reject).

## 4.4 Owner transfer lifecycle

Suggested states: `requested`, `awaiting_new_owner_acceptance`, `approved`, `completed`, `rejected`, `cancelled`, `expired`.

Transfer must:
1. Verify current owner's authority and identity.
2. Verify proposed owner account and eligibility.
3. Obtain proposed owner's acceptance.
4. Obtain additional approval/step-up if required.
5. In one transaction update primary owner, owner membership/roles, former owner's role, transfer record, and audit event.
6. Ensure exactly one primary owner remains after commit.

A failed transaction has no partial owner transfer. The former owner's historic actions remain attributed to them.

**Decision required:** Whether owner transfer needs dual approval, OTP from both parties, and/or a cooling-off period.

## 4.5 Platform administrator lifecycle

Platform role assignment is separate from account status and organization membership.

Suggested admin grant states: `requested`, `approved`, `active`, `suspended`, `revoked`, `expired`.

- Super Admin grant requires a higher-trust controlled process and MFA.
- Platform Admin cannot self-promote.
- Support elevation is time-bound and case-scoped.
- Break-glass access expires automatically and creates immutable audit/alert events.
- Revocation invalidates active privileged sessions/claims promptly.
- All privileged actions record actor, target, scope, reason, and request ID.

Full policy belongs in ADMIN-GOVERNANCE.md.

# 5. Inventory and marketplace state machines

## 5.1 Property and rental unit — independent dimensions

Do not create one enum that combines record lifecycle, occupancy, availability, and listing state.

### Record lifecycle

`active → archived`; restore `archived → active` only after validation. Physical deletion is prohibited if referenced by retained tenancy/financial history.

### Occupancy

Occupancy is **derived from tenancy facts**, not manually transitioned by a generic status command.

Suggested read model:
- `vacant`: no occupancy interval active on the queried date.
- `occupied`: an active exclusive tenancy covers the queried date.
- `future_occupied`: a confirmed tenancy begins later.
- `unknown/conflict`: integrity issue requiring review.

The exact semantics depend on the approved tenancy date boundary model.

### Operational availability

Suggested states: `available`, `reserved`, `maintenance`, `unavailable`.

- Available → reserved only through an approved hold/reservation workflow with expiry.
- Reserved → available on release/expiry if no conflicting tenancy/maintenance exists.
- Any operational state → maintenance when a valid maintenance/owner action marks it unavailable.
- Maintenance → available only after authorized resolution and tenancy/hold checks.
- Unavailable → available only after eligibility revalidation.

**Decision required:** Whether a formal reservation/hold is in MVP, its expiry, whether any deposit is required, and which actors may create it.

## 5.2 Listing lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Published: publish
    Draft --> Archived: archive
    Published --> Paused: owner/staff pauses
    Published --> Unpublished: unpublish or unit ineligible
    Published --> Expired: listing expiry
    Published --> Archived: archive
    Paused --> Published: resume after eligibility check
    Paused --> Unpublished: withdraw
    Unpublished --> Published: republish after eligibility check
    Unpublished --> Archived: archive
    Expired --> Draft: renew as new revision/draft
    Expired --> Archived: archive
    Archived --> [*]
```

| Transition | Actor | Guards | Side effects |
|---|---|---|---|
| Draft → Published | Owner or permissioned staff | Unit eligible; required public fields/media pass; rent/currency/availability valid; organization active | Set published timestamp; audit; enqueue search indexing |
| Published → Paused | Owner/authorized staff or approved policy automation | Reason required | Remove from active search; preserve applications/history |
| Published → Unpublished | Owner/authorized staff or eligibility automation | Current listing exists | Stop public discovery; record reason/time; audit/index event |
| Published → Expired | Worker | Expiry policy/date reached | Remove from search; notify owner if configured |
| Paused/Unpublished → Published | Owner/authorized staff | Eligibility rechecked at transition time | New publication timestamp/revision policy; index event |
| Draft/terminal eligible → Archived | Owner/authorized staff | Retention and reference rules pass | Retain history; remove from public exposure |

Rules:
- A listing never creates a tenancy.
- Publishing never changes occupancy.
- A search index result is not authority; the detail/application operation rechecks database eligibility.
- Republish must not resurrect an obsolete rent/availability snapshot without review.
- Archive is not deletion.

**Decision required:** Listing expiry duration, automatic pause rules, multiple active listings per unit, moderation review policy, and whether republishing reuses or creates a revision.

## 5.3 Application lifecycle

```mermaid
stateDiagram-v2
    [*] --> Submitted
    Submitted --> UnderReview: staff starts review
    Submitted --> Withdrawn: applicant withdraws
    Submitted --> Rejected: staff rejects
    Submitted --> Expired: policy timeout
    UnderReview --> MoreInformationRequested: staff requests info
    MoreInformationRequested --> UnderReview: applicant responds
    MoreInformationRequested --> Withdrawn: applicant withdraws
    MoreInformationRequested --> Rejected: staff rejects
    MoreInformationRequested --> Expired: timeout
    UnderReview --> Approved: staff approves
    UnderReview --> Rejected: staff rejects
    UnderReview --> Withdrawn: applicant withdraws
    UnderReview --> Expired: timeout
    Approved --> Converted: explicit tenant/tenancy onboarding
    Approved --> Expired: approval expires
    Approved --> Withdrawn: applicant withdraws before conversion
    Rejected --> [*]
    Withdrawn --> [*]
    Expired --> [*]
    Converted --> [*]
```

- Applicant submits through approved guest/account policy; record identity and consent evidence.
- Staff transitions require application-review permission and property scope.
- “More information requested” records what is requested, recipient, due/expiry policy, and visibility.
- Approval is not reservation, occupancy, tenancy activation, or invoice generation.
- Conversion creates/links tenant profile and begins a distinct tenancy workflow; application becomes converted only after the configured conversion transaction succeeds.
- Rejected, withdrawn, expired, and converted records remain historically available under retention rules.
- Duplicate application submission uses idempotency and duplicate policy; do not silently create repeated records on a retry.

**Decision required:** Guest vs authenticated application, application expiry, resubmission policy after rejection/withdrawal, and whether approval reserves a unit temporarily.

## 5.4 Viewing lifecycle

Suggested states: `requested`, `proposed`, `confirmed`, `completed`, `cancelled`, `declined`, `no_show`, `expired`.

- Applicant requests a preferred slot → requested.
- Staff proposes time → proposed; applicant/owner confirmation rules decide confirmed.
- Confirmed slot must pass staff/unit availability conflict checks.
- Confirmed → completed when visit is recorded.
- Applicant/staff may cancel with actor and reason; cancellation notice policy applies.
- No-show is recorded by an authorized actor, not inferred solely from a missed timer.
- Expiry applies only to unconfirmed requests under an explicit timeout policy.
- Viewing does not approve an application or create a tenancy.

**Decision required:** Who confirms proposed slots, slot duration, calendar integration, cancellation cutoff, reminders, and no-show policy.

## 5.5 Listing moderation/report lifecycle

Suggested report states: `submitted`, `under_review`, `actioned`, `dismissed`, `appealed`, `resolved`.

- Any eligible reporter submits a report with reason.
- Moderator reviews with platform moderation permission.
- Temporary hide/hold is a separate moderation action with scope and expiry.
- Actioned may mean warning, listing pause, restriction, or removal under an explicit policy.
- Owner may appeal within a defined period.
- Resolution records moderator, evidence/reference, rationale, and audit.
- Moderators cannot edit owner inventory or financial records as a side effect.

# 6. Tenant, tenancy, and agreement state machines

## 6.1 Tenant profile lifecycle and account linking

Suggested tenant profile states: `draft`, `active`, `restricted`, `archived`.

Account link states: `unlinked`, `invited`, `link_pending_verification`, `linked`, `revoked`.

- Create profile via direct onboarding or approved application conversion.
- Invite requires correct organization scope and verified/target contact according to policy.
- Link only after proof of control; never by name similarity alone.
- Multiple occupants may have profiles but not all need login accounts.
- Restriction/archive does not erase prior tenancy, payment, or agreement history.
- Duplicate profile merge is a separate audited operation with relationship reconciliation.

## 6.2 Tenancy lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> PendingApproval: submit for activation
    Draft --> Cancelled: cancel
    PendingApproval --> Draft: needs correction
    PendingApproval --> Active: all activation guards pass
    PendingApproval --> Rejected: approval denied
    PendingApproval --> Cancelled: withdrawn/cancelled
    Active --> NoticePeriod: valid notice accepted
    Active --> Ended: scheduled/actual end
    NoticePeriod --> Active: notice withdrawn/accepted cancellation
    NoticePeriod --> Ended: effective move-out
    Active --> Suspended: legal/operational restriction if supported
    Suspended --> Active: reinstatement
    Suspended --> Ended: controlled termination
    Rejected --> [*]
    Cancelled --> [*]
    Ended --> [*]
```

| Transition | Actor | Required guards | Effects |
|---|---|---|---|
| Create → Draft | Owner/authorized staff | Correct org/unit and tenant scope | Create draft; no occupancy or rent obligation yet |
| Draft → PendingApproval | Owner/authorized staff | Required terms, dates, primary tenant, occupants, and document prerequisites supplied | Record submitted snapshot; audit |
| PendingApproval → Draft | Reviewer/owner | Missing/correctable data | Record correction reason |
| PendingApproval → Active | Authorized owner/approver/system command | Required approval, date validity, exclusive occupancy constraint, activation prerequisites, agreement policy | Atomically activate; record occupancy; activate rent schedule as applicable; audit/outbox |
| PendingApproval → Rejected/Cancelled | Authorized actor | Reason and policy checks | Retain history; no invoice generation |
| Active → NoticePeriod | Owner/tenant under authorized notice policy | Valid notice and effective date | Record notice actor/date; schedule reminders/final billing policy |
| NoticePeriod → Active | Authorized parties/policy | Notice withdrawal allowed and effective end not reached | Cancel notice; preserve event |
| Active/NoticePeriod → Ended | Owner/authorized staff/system after verified move-out | End date rules; final billing and move-out requirements recorded as applicable | Close occupancy interval; trigger deposit settlement and final billing workflow |
| Active → Suspended | Authorized admin/owner under defined policy | Reason, scope, expiry/review | Restrict selected operations; do not erase occupancy/financial history |
| Suspended → Active | Authorized reviewer | Restriction resolved | Restore allowed operations |
| Suspended → Ended | Authorized termination workflow | Legal/product checks | End occupancy and preserve history |

Critical guards:
- A tenancy cannot become active if another exclusive active tenancy overlaps its interval.
- The overlap constraint must be enforced in PostgreSQL under concurrency.
- **Recommended date model:** half-open interval [start_date, end_date); a null end date is open-ended. Do not implement until product owner approves.
- Approval/application status alone never activates tenancy.
- Unit occupancy is derived from valid tenancy intervals.
- Rent schedule changes and invoice creation follow effective-date rules.
- Moving out preserves agreement, invoice, payment, deposit, and audit history.

**Decision required:** Which activation prerequisites are mandatory (executed agreement, deposit receipt, tenant verification, owner approval); date interval semantics; notice/cancellation policy; whether suspended tenancy is a supported business concept or merely access restriction.

## 6.3 Agreement aggregate, version and signer lifecycles

Agreement state is not one combined status. The persistence contract has three related dimensions:

- `agreement_status`: aggregate state — `draft`, `active`, `terminated`, `voided`.
- `agreement_version_status`: immutable version state — `draft`, `pending_signature`, `partially_signed`, `executed`, `superseded`, `voided`.
- `signature_status`: per-signer evidence — `pending`, `signed`, `declined`, `expired`, `revoked`.

**Agreement aggregate:**

~~~mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Active: first required version executed
    Draft --> Voided: void before execution
    Active --> Terminated: valid termination process
    Active --> Voided: only approved legal correction path
    Terminated --> [*]
    Voided --> [*]
~~~

**Agreement version:**

~~~mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> PendingSignature: issue immutable version for signing
    Draft --> Voided: void draft version
    PendingSignature --> PartiallySigned: one or more required signers complete
    PendingSignature --> Executed: all required signers complete
    PendingSignature --> Voided: cancel under approved policy
    PartiallySigned --> Executed: remaining required signers complete
    PartiallySigned --> Voided: cancel under approved policy
    Executed --> Superseded: replacement version executed
    Superseded --> [*]
    Voided --> [*]
~~~

**Individual signer evidence:**

~~~mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Signed: verified signature evidence
    Pending --> Declined: signer declines
    Pending --> Expired: signing window expires
    Pending --> Revoked: authorized signing request revoked
    Signed --> [*]
    Declined --> [*]
    Expired --> [*]
    Revoked --> [*]
~~~

Rules:
- Draft version may be edited. Issuing freezes exact document hash and required signer set.
- Signature callback must bind provider, signer identity, version ID and exact document hash; duplicate callback is idempotent.
- Partial signatures update signer/version evidence but do not execute the agreement until every required signer has completed the approved protocol.
- Executed versions are immutable. Amendment/renewal creates a new version; when replacement executes, prior version becomes superseded.
- Termination is distinct from tenancy move-out and references the relevant legal/business event.
- Void after execution is not an ordinary transition; it requires an approved legal correction workflow and new evidence.
- Uploading a PDF, sending for signature, provider acceptance and execution are different facts.
- All downloads require resource-specific authorization.

**Decision required:** E-sign provider/manual evidence, required signers, cancellation after partial signing, amendment semantics and retention duration.

# 7. Rent schedules, invoices, and financial state machines

## 7.1 Rent schedule lifecycle

Suggested states: `draft`, `scheduled`, `active`, `superseded`, `ended`, `cancelled`.

- Draft may be edited before activation.
- Scheduled version has a future effective date.
- Activation requires valid amount/currency/frequency/date and tenancy eligibility.
- A new version supersedes the old version for future billing from its effective boundary.
- Issued invoices retain their snapshots.
- End schedule when tenancy ends or billing is otherwise closed; do not delete historical versions.
- Overlapping effective versions are rejected unless explicit precedence is defined.

**Decision required:** Frequency support in MVP (monthly only vs monthly/weekly/other), mid-period change handling, proration, due date and month-end fallback.

## 7.2 Invoice lifecycle and derived balance

Suggested persisted states:
- `draft`
- `issued`
- `voided`
- `credited` (only if fully credited, or use a separate credit state model)

Do not persist `overdue` as an independently authoritative status if it can be derived.

Derived payment state:
- `unpaid`: valid outstanding balance equals total due.
- `partially_paid`: valid allocations/credits reduce but do not settle balance.
- `paid`: outstanding balance is zero.
- `overdue`: due date has passed and outstanding balance is positive.
- `overdue_partially_paid`: optional display combination, not a separate financial source of truth.

**Persisted invoice document lifecycle (\`invoice_document_status\`):**

~~~mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Issued: issue immutable invoice snapshot
    Draft --> Voided: discard draft with reason/history
    Issued --> Voided: controlled void with reason and accounting policy
    Issued --> Credited: full credit under approved credit-note model
    Voided --> [*]
    Credited --> [*]
~~~

**Settlement state is derived, not part of \`invoice_document_status\`:** unpaid, partially_paid, paid, and overdue are projections from immutable issued totals, valid allocations/credits/adjustments, due date and organization business date. Partial credits do not move the document state backward. A refund does not automatically reopen an invoice.

The diagram illustrates financial outcome changes; implementation should keep invoice document lifecycle separate from settlement calculation where possible. Prefer immutable invoice plus credit/adjustment and allocation records rather than mutating the original invoice total/status backwards.

Rules:
- Draft may be edited until issue.
- Issue freezes invoice lines, totals, currency, billing period, issue/due dates.
- Payment allocation changes the derived balance, not the invoice's original amount.
- Overdue is calculated from due date, organization business date, and positive outstanding balance.
- Full correction after issue uses credit note/adjustment and a new invoice where appropriate.
- Voiding an issued invoice requires a reason and allowed accounting policy; never delete it.
- Payment refund after settlement does not automatically reopen the invoice; follow explicit reallocation/credit policy.

**Decision required:** Whether to use credit notes as separate invoice-like documents, how refunds affect invoice settlement, late fee invoice type, write-off, and partial-credit representation.

## 7.3 Payment attempt lifecycle (online)

Payment attempt is distinct from confirmed collection and from gateway settlement. The persisted `payment_attempt_status` values are owned by [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md) Section 4 and reconciled with Section 16.9 below.

~~~mermaid
stateDiagram-v2
    [*] --> Created
    Created --> OrderRequested: persist intent before provider call
    OrderRequested --> OrderCreated: verified provider order reference
    OrderRequested --> ProviderOrderOutcomeUnknown: timeout or ambiguous response
    OrderRequested --> Failed: definitive no-order rejection
    ProviderOrderOutcomeUnknown --> OrderCreated: lookup verifies matching order
    ProviderOrderOutcomeUnknown --> OrderRequested: authoritative no-order result and safe same-key retry
    ProviderOrderOutcomeUnknown --> ReviewRequired: conflicting/multiple evidence
    OrderCreated --> CheckoutPending: checkout details safely available
    CheckoutPending --> PaymentOutcomeUnknown: customer may have submitted payment
    CheckoutPending --> Cancelled: cancellation confirmed safe by provider
    CheckoutPending --> Expired: expiry and provider status safely checked
    CheckoutPending --> Failed: authoritative no-payment result
    PaymentOutcomeUnknown --> Succeeded: collection verified and local finalization commits
    PaymentOutcomeUnknown --> Failed: authoritative no-collection result
    PaymentOutcomeUnknown --> AwaitingReconciliation: automated lookup window exhausted
    AwaitingReconciliation --> Succeeded: verified evidence and atomic finalization
    AwaitingReconciliation --> Failed: authoritative no-collection result
    AwaitingReconciliation --> ReviewRequired: conflicting or unresolved evidence
    ReviewRequired --> Succeeded: authorized evidence resolution and finalization
    ReviewRequired --> Failed: authorized evidence establishes no collection
    Cancelled --> ReviewRequired: late success/conflicting provider fact
    Expired --> ReviewRequired: late success/conflicting provider fact
    Failed --> ReviewRequired: later contradictory verified capture evidence
    Succeeded --> [*]
    Failed --> [*]
    Cancelled --> [*]
    Expired --> [*]
~~~

Persisted status values (exact):
- `created`
- `order_requested`
- `order_created`
- `provider_order_outcome_unknown`
- `checkout_pending`
- `payment_outcome_unknown`
- `awaiting_reconciliation`
- `review_required`
- `succeeded`
- `failed`
- `cancelled`
- `expired`

Rules:
- Persist the attempt and idempotency identity before provider interaction.
- Never call the provider inside a database transaction.
- A network timeout is not definitive failure.
- Reuse the same provider/account/attempt identity for lookup; no blind second charge.
- `succeeded` means verified collection and successful local financial finalization. It is not synonymous with settlement.
- Provider raw status and verified event references are retained separately from normalized attempt status.
- A verified late capture after cancellation/expiry/failed status moves to `review_required`; preserve evidence and resolve as unapplied funds or eligible allocation only through authorized reconciliation.
- Local failure after provider capture is retried from durable inbox/evidence with the same identity.
- Receipt/notification failure never reverses succeeded collection.
- Duplicate/out-of-order webhooks cannot create a second payment/allocation or downgrade a stronger verified fact.
- `review_required` is the operator exception state. Do not use legacy `manual_review`.

A confirmed `payments` record is separate from the attempt. A payment attempt becomes `succeeded` only when provider collection is verified and local finalization commits. Gateway/bank settlement remains a separate lifecycle in Section 7.4.

## 7.4 Captured payment and settlement lifecycle

Separate payment collection from gateway settlement.

Suggested collection record states:
- `confirmed` for verified online capture or explicitly confirmed offline collection.
- `reversed` only through an explicit reversal/compensation event, never destructive overwrite.
- `disputed` when supported by provider evidence.

Persisted gateway settlement states (exact `settlement_status` enum):
- `pending`
- `partially_settled`
- `settled`
- `settlement_exception`

Direct cash/owner collections have no gateway settlement row. A UI/report may show a derived `not_applicable` label for that absence, but `not_applicable` is not a persisted enum value and must not be written to `settlement_status`.

A captured payment can be valid even while settlement is pending. Gateway fee and net settlement are separately recorded accounting facts.

## 7.5 Offline payment submission lifecycle

ADR-020 selects Option B. A pending owner-direct cash, bank-transfer or UPI claim is an `offline_payment_submissions` aggregate, not a row in `payments`.

```mermaid
stateDiagram-v2
    [*] --> PendingConfirmation
    PendingConfirmation --> Confirmed: authorized verification
    PendingConfirmation --> Rejected: authorized rejection with reason
    PendingConfirmation --> Cancelled: permitted cancellation
    Confirmed --> [*]: linked payment owns financial lifecycle
    Rejected --> [*]
    Cancelled --> [*]
```

Persisted enum: `offline_submission_status = pending_confirmation | confirmed | rejected | cancelled`. Cancellation is available only if its command/policy is implemented. Do not add `reversed` to this enum. A confirmed submission remains historically confirmed even when its linked canonical payment is later reversed.

Rules:
- Pending/rejected/cancelled submission has no canonical payment row, allocation, collection journal, invoice settlement effect or payment receipt.
- Confirmation creates exactly one canonical `payments` row with `status = confirmed`, linked by unique `offline_payment_submission_id`.
- Confirmation, approved allocations, balanced journal, audit and outbox intent commit atomically.
- Rejection preserves actor, reason and evidence; it creates no confirmed financial effect.
- A later reversal uses the canonical payment reversal workflow and never rewrites the submission.
- Submission actor cannot self-confirm by default. Any owner exception requires explicit approved policy and step-up evidence.
- Bank/UPI verification follows recipient-side evidence policy; payer screenshot or typed reference alone is not independent proof.
- Duplicate references trigger review; similarity is not proof of duplicate.
- Exact role grants, monetary thresholds, cash custody, overpayment/unapplied funds and deposit treatment remain Product/Finance decisions.

See `OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md` for API, transaction, evidence, migration, reconciliation and test details.

## 7.6 Refund lifecycle

The persisted `refund_status` values are owned by DATABASE-SCHEMA.md Section 4. An unknown provider result remains reserved and is reconciled against the same provider refund identity.

~~~mermaid
stateDiagram-v2
    [*] --> Requested
    Requested --> PendingApproval: policy requires independent approval
    Requested --> ProviderSubmissionPending: explicitly auto-approved policy
    Requested --> Rejected: request invalid or policy rejects
    PendingApproval --> ProviderSubmissionPending: exact-payload approval valid
    PendingApproval --> Rejected: approver rejects
    ProviderSubmissionPending --> Submitted: provider acceptance verified
    ProviderSubmissionPending --> OutcomeUnknown: provider result ambiguous
    ProviderSubmissionPending --> Failed: definitive provider rejection
    OutcomeUnknown --> Submitted: lookup confirms same refund
    OutcomeUnknown --> Failed: authoritative no-refund result
    OutcomeUnknown --> ReviewRequired: unresolved/conflicting evidence
    Submitted --> Succeeded: verified provider success and local finalization
    Submitted --> Failed: verified provider failure
    ReviewRequired --> Succeeded: authorized resolution/finalization
    ReviewRequired --> Failed: authorized resolution confirms no refund
    Succeeded --> [*]
    Rejected --> [*]
    Failed --> [*]
~~~

Persisted values: `requested`, `pending_approval`, `provider_submission_pending`, `submitted`, `outcome_unknown`, `succeeded`, `failed`, `rejected`, `review_required`.

Rules:
- Request references one confirmed source payment and remaining refundable value.
- Reserve the amount before provider submission, including all in-flight unknown/submitted reservations.
- Approval is separate from permission and bound to exact payment, amount, currency, requester and policy version.
- Each refund has a stable idempotency/provider reference.
- Provider call occurs outside DB transaction.
- Timeout moves to `outcome_unknown`; query the same refund identity, never create a second refund.
- Only verified provider evidence can move refund to `succeeded`; local ledger/allocation correction commits idempotently.
- Definitive failure releases reservation. Unknown/review-required outcome does not.
- Successful refund is not deleted; corrections are compensating entries.

**Decision required:** Approval matrix, automatic refund thresholds, partial refund limits, refund SLA, treatment of platform/provider fees, and refund policy for offline collections.

## 7.7 Security deposit lifecycle

Suggested deposit lifecycle:
- `expected`
- `partially_received`
- `held`
- `settlement_pending`
- `partially_refunded`
- `refunded`
- `partially_deducted`
- `closed`
- `disputed` (if a dispute workflow is approved)

Prefer to calculate deposit position from immutable transactions rather than trusting one mutable status:
- expected amount
- receipts
- approved deductions
- refunds
- remaining held/refundable balance

Transitions:
- Expected → PartiallyReceived/Held when receipt transaction is confirmed.
- Held → SettlementPending on move-out/approved settlement start.
- SettlementPending → PartiallyRefunded/Refunded after verified refund transactions.
- SettlementPending → PartiallyDeducted/Closed after approved deductions and settlement.
- Any settlement may enter Disputed when a formal dispute is opened.
- Dispute resolution creates a new settlement/adjustment event; it does not delete original receipt or deduction.

**Invariant:** receipt total minus valid refunds and approved deductions cannot produce a negative held balance.

**Decision required:** Final names/status model, evidence, dispute handling, settlement deadline, and refund destination.

## 7.8 Ledger transaction lifecycle

Suggested states: `draft`, `posted`, `reversed`.

- Draft may be validated/edited before posting.
- Post only when all accounts/currency/period/reference requirements pass and total debits equal credits for each currency.
- Posted transaction is immutable.
- Reversal creates a new balanced journal linked to the original; the original remains posted and visible.
- Duplicate source event is blocked with a unique idempotency/source key.
- Period close/locked accounting periods require explicit adjustment-period policy.

A database trigger/deferred constraint or controlled posting procedure may be needed to enforce journal balance at commit; an application-only check is insufficient under concurrent/raw SQL paths.

# 8. Operations and platform state machines

## 8.1 Expense lifecycle

Suggested states: `draft`, `submitted`, `approved`, `rejected`, `paid`, `voided`, `reversed`.

- Draft is editable by permitted creator.
- Submitted awaits approval if the policy requires approval.
- Approved may be paid/recorded.
- Rejected requires a reason and can return to draft only through an explicit resubmission action.
- Paid expense is corrected by reversal/adjustment.
- Void is allowed only under defined posting/approval policy.
- Expense incurred date and paid date remain distinct.

**Decision required:** Whether approvals exist in MVP, thresholds by role/amount, reimbursement, vendor records.

## 8.2 Maintenance request lifecycle

```mermaid
stateDiagram-v2
    [*] --> Open

    Open --> Assigned : Assign staff
    Open --> Cancelled : Cancel request

    Assigned --> InProgress : Start work
    Assigned --> Open : Unassign and requeue
    Assigned --> Cancelled : Cancel with reason

    InProgress --> Blocked : Wait for parts, access, or vendor
    InProgress --> Resolved : Complete work
    InProgress --> Cancelled : Cancel with reason

    Blocked --> InProgress : Clear blocker
    Blocked --> Cancelled : Cancel with reason

    Resolved --> Closed : Accept resolution or close by policy
    Resolved --> Reopened : Issue persists
    Closed --> Reopened : Reopen within policy

    Reopened --> Assigned : Reassign work
    Reopened --> InProgress : Resume work

    Cancelled --> [*]
```

- Create requires property scope and request permission.
- Assignment checks active staff membership and property assignment.
- Tenant sees only requests tied to their authorized tenancy/occupant relationship.
- Blocked state records blocker and next action.
- Resolved and closed are distinct; closed means workflow accepted/finished.
- Reopen requires reason and audit.
- Maintenance availability side effect is explicit and separate from request state.

**Decision required:** SLA, priority taxonomy, tenant approval at close, reopen window, vendor workflow.

## 8.3 Notification delivery lifecycle

Persisted states are exactly the `delivery_status` values in `DATABASE-SCHEMA.md`: `queued`, `processing`, `sent`, `delivery_unknown`, `delivered`, `failed_retryable`, `failed_terminal`, and `cancelled`.

- `sent` means provider acceptance; `delivered` requires provider delivery evidence.
- A timeout after request transmission is `delivery_unknown` unless the adapter proves no request was accepted.
- A provider bounce maps to `failed_terminal` with a safe reason code and authenticated callback evidence; there is no separate persisted `bounced` value.
- Preference/consent/policy suppression and expiry before dispatch map to `cancelled` with a safe reason code; they are not provider failures.
- Every provider request has one `notification_delivery_attempts` record. A retry increments `attempt_number`; finalized attempt history is immutable.
- Provider callbacks are deduplicated through the durable inbox and may advance the delivery projection monotonically.
- Business event commits independently from delivery; a notification failure never rolls back the domain fact.
- Duplicate notification jobs use a stable deduplication key.
- Sensitive notifications contain minimum information and link to the authenticated portal.

## 8.4 Background job lifecycle

Suggested states: `queued`, `scheduled`, `running`, `succeeded`, `retry_wait`, `dead_letter`, `cancelled`.

- Job execution claims a lease/lock.
- Duplicate delivery is expected; processor must be idempotent.
- Transient errors move to retry_wait with bounded backoff.
- Permanent/validation errors fail to dead_letter or terminal failure with operator visibility.
- Worker crash releases/expirs lease; another worker can reclaim safely.
- Jobs exceeding max attempts do not retry forever.
- Manual replay preserves original job identity/attempt history or creates an explicitly linked replay record.
- A job failure must not silently roll back already committed business state.

## 8.5 SaaS subscription lifecycle

Suggested subscription states: `trialing`, `active`, `past_due`, `grace_period`, `suspended`, `cancel_at_period_end`, `cancelled`, `expired`.

- Trialing → active on successful paid conversion or plan policy.
- Active → past_due on failed/late renewal charge.
- Past_due → grace_period according to plan policy.
- Grace_period → active after confirmed payment.
- Grace_period → suspended after grace expiry.
- Active → cancel_at_period_end on scheduled cancellation.
- cancel_at_period_end → cancelled when period ends.
- Cancelled/expired may be reactivated only through new subscription/renewal policy.
- Subscription status controls entitlements; it does not mutate rental financial records or delete inventory.

**Decision required:** Trial availability, grace duration, retry schedule, read-only mode, cancellation timing, downgrade effective date, quotas.

Subscription plan, entitlement, billing-period, payment, refund, scheduled plan-change and usage states are independent dimensions. Do not add these as subscription lifecycle states. See `SAAS-SUBSCRIPTIONS.md` for the detailed behavior contract; any new persisted transition must be reconciled here before implementation.

## 8.6 Support ticket lifecycle

Suggested states: `open`, `triaged`, `in_progress`, `waiting_for_user`, `resolved`, `closed`, `reopened`.

- Only assigned support roles access staff ticket contents; requester access is a separate customer self-service projection limited to the authenticated requester and customer-visible messages.
- Customer data access requires purpose and scope.
- Customer creation starts in `open`; customer replies may move `waiting_for_user` to `triaged` or the approved active handling state, but never directly assign, resolve or close a case.
- Support-agent resolution uses a separate command and records outcome; customer reopen is allowed only from `resolved` within the approved reopen policy.
- `closed` is terminal for customer commands. A privileged correction/reopen, if ever allowed, is a separately authorized audited staff command.
- Customer messages and internal notes are distinct visibility classes; the API must not serialize internal notes to requester DTOs.
- Waiting for user may resume when a response arrives.
- Resolved can be reopened within policy.
- Closure does not grant continued access to customer workspace.
- Any support elevation/impersonation is separately audited and expires.

# 9. Cross-domain transition and side-effect matrix

| Transition | Same-DB transaction | Outbox/worker side effects | Must not happen |
|---|---|---|---|
| Registration verified | Mark challenge consumed and identity verified | Send welcome/next-step message | Create workspace twice |
| Workspace provisioning → active | Organization + owner membership/role + audit | Welcome/initial setup jobs | Organization without owner |
| Invitation accepted | Membership + role assignments + invitation accepted | Notify inviter | Membership in wrong organization |
| Listing draft → published | Listing state + audit | Search index, cache invalidation, notification | Change occupancy or create tenancy |
| Application approved | Application state + reviewer audit | Notify applicant | Activate tenancy automatically |
| Tenancy pending → active | State + occupancy invariant + schedule linkage + audit | Welcome, agreement copy, billing schedule registration | Overlapping exclusive tenancy |
| Tenancy → ended | End date/state + audit + final billing/deposit intent | Final invoice/reminders/inspection tasks | Delete historic records |
| Rent version activated | Effective-dated version + audit | Future billing schedule refresh | Rewrite issued invoice |
| Invoice generated | Invoice + lines + period uniqueness + audit/outbox | Email/portal notification | Duplicate period invoice |
| Offline payment confirmed | Payment + allocations + ledger + audit + outbox | Receipt/notification | Allocate unconfirmed money |
| Online event captured | Inbox event + payment + allocations + ledger + outbox atomically/idempotently | Receipt/notification/reconciliation | Trust redirect or duplicate webhook |
| Refund succeeded | Verified refund + allocation/accounting compensation + ledger + audit | Notify tenant/owner | Delete original payment |
| Deposit settled | Deposit transactions + ledger + audit | Settlement statement | Negative held balance |
| Maintenance assigned | Assignment + audit | Notify assignee/tenant | Give unassigned staff access |
| Organization suspended | Status/access policy + audit | Unpublish/restrict/notify as policy dictates | Delete financial or tenancy history |

For external calls, persist an intent/state first, commit, call the provider, then persist the verified result. Use outbox/inbox and reconciliation to close the gap.

# 10. API command and event naming conventions

Use explicit commands rather than generic PATCH requests that accept arbitrary status values.

Examples:
- `verifyPhone`
- `acceptInvitation`
- `transferOrganizationOwnership`
- `publishListing`
- `pauseListing`
- `reviewApplication`
- `confirmViewing`
- `submitTenancyForApproval`
- `activateTenancy`
- `recordMoveOut`
- `activateRentScheduleVersion`
- `issueInvoice`
- `recordOfflinePayment`
- `confirmOfflinePayment`
- `createPaymentAttempt`
- `processVerifiedPaymentWebhook`
- `allocatePayment`
- `requestRefund`
- `approveRefund`
- `postLedgerTransaction`
- `settleSecurityDeposit`
- `assignMaintenanceRequest`
- `resolveMaintenanceRequest`
- `suspendOrganization`
- `reinstateOrganization`

A public API must not accept a generic `status` field that lets a client jump from any state to any other state. Expose named commands with explicit validation and permission checks.

Events should describe facts that have occurred (for example, `InvoiceIssued`, `PaymentCaptured`, `TenancyActivated`) and should be versioned if consumed asynchronously. Commands request a transition; events report a committed fact.

# 11. Persistence guidance

- Use explicit TypeScript string unions/discriminated unions or generated Prisma enums for persisted workflow states.
- Do not store arbitrary user-provided status strings.
- Keep provider raw statuses separate from internal normalized states.
- Keep derived state (overdue, occupancy) calculated from source records or materialized projections with reconciliation.
- Persist transition history for high-value workflows; do not rely only on current status.
- Add optimistic version fields where concurrent edits are expected.
- Add unique constraints and exclusion constraints for critical invariants.
- For important state changes, update primary record, transition/audit event, and outbox record transactionally.
- Use database date types for tenancy calendar boundaries and timestamptz for actual event timestamps.
- Do not overload one enum with record status, approval status, payment status, and delivery status.

Exact Prisma enum names, table names, indexes, transition history model, and SQL constraints are finalized in DATABASE-SCHEMA.md and DATABASE-CONSTRAINTS.md after product decisions are approved.

# 12. Required tests

Every transition needs:
- Allowed transition test.
- Forbidden transition test.
- Missing-guard test.
- Unauthorized actor test.
- Wrong organization/property scope test.
- Duplicate command/idempotency test.
- Concurrent transition test where contention is possible.
- Audit/outbox persistence test.
- Side-effect failure/retry test where asynchronous work occurs.
- Historical-record preservation test.

Critical scenario matrix:
1. Expired/consumed OTP cannot verify.
2. Suspended account cannot create a new session or use an old one.
3. Membership revocation blocks access immediately.
4. Owner transfer leaves exactly one primary owner.
5. Listing cannot publish for an ineligible unit.
6. Application approval does not activate tenancy.
7. Two overlapping exclusive tenancies cannot both activate, including concurrent requests.
8. Move-out preserves all prior agreements/invoices/payments.
9. Rent schedule update does not mutate issued invoice.
10. Duplicate billing job creates one invoice.
11. Invoice overdue is derived only while outstanding balance remains.
12. Duplicate/out-of-order payment webhook does not downgrade or duplicate a captured payment.
13. Provider timeout stays unknown until status is verified.
14. Payment capture plus local DB failure is recoverable by idempotent replay/reconciliation.
15. Receipt delivery failure does not reverse payment.
16. Refund timeout is reconciled before retry.
17. Successful refund is not deleted; ledger compensation is balanced.
18. Concurrent allocations cannot over-settle payment or invoice.
19. Deposit refund/deduction cannot exceed remaining held value.
20. Journal posting cannot commit unbalanced entries.
21. Worker crash/retry does not duplicate business effects.
22. Support access expires and is audited.
23. Subscription suspension does not delete rental inventory or financial history.

# 13. Product decisions needed to finalize transitions

| ID | Decision | Affected state machines |
|---|---|---|
| SM-DEC-001 | Email verification required in addition to phone OTP? | Registration/verification |
| SM-DEC-002 | OTP TTL, attempt cap, resend cooldown, send limits | Verification |
| SM-DEC-003 | Workspace suspended mode: blocked vs read-only | Organization |
| SM-DEC-004 | Owner transfer dual approval/OTP/cooling-off | Ownership transfer |
| SM-DEC-005 | Reservation/hold in MVP and expiry | Unit availability/listing |
| SM-DEC-006 | Listing expiry, moderation, republish/revision | Listing |
| SM-DEC-007 | Guest application and application expiry/resubmission | Application |
| SM-DEC-008 | Viewing confirmation, slot length, cancellation/no-show | Viewing |
| SM-DEC-009 | Half-open or inclusive tenancy date boundaries | Tenancy |
| SM-DEC-010 | Tenancy activation prerequisites | Tenancy |
| SM-DEC-011 | Agreement signature provider/evidence | Agreement |
| SM-DEC-012 | Proration, billing day fallback, late fee/grace policy | Rent schedule/invoice |
| SM-DEC-013 | Invoice credit-note and refund impact on settlement | Invoice/payment |
| SM-DEC-014 | Offline confirmer roles, owner self-confirm exception, evidence and second-approval policy (persistence fixed by ADR-020) | Offline payment |
| SM-DEC-015 | Refund approval and retry policy | Refund |
| SM-DEC-016 | Deposit deduction/dispute/settlement policy | Deposit |
| SM-DEC-017 | Expense approval thresholds | Expense |
| SM-DEC-018 | Maintenance SLA, close/reopen policy | Maintenance |
| SM-DEC-019 | Subscription trial/grace/suspension/quota policy | Subscription |
| SM-DEC-020 | Admin support elevation/break-glass policy | Platform administration |

Do not block unrelated foundation work on every future decision. Do not implement an affected transition until its necessary product guard is decided.

# 14. Document acceptance criteria

This document is implementation-ready when:
- Each domain has explicit persisted, derived, and independent state dimensions.
- Valid transitions are listed; all unlisted transitions are denied.
- Every privileged transition names actor and permission boundary.
- Every transition with side effects identifies transactional versus asynchronous work.
- External outcomes and unknown states are represented without false success/failure.
- Terminal/correction behavior is defined.
- Important transitions have concurrency/idempotency requirements.
- Unresolved product policies remain visible.
- State names align with Business Rules, ERD, and future schema/API documents.
- Tests can be written directly from transition and scenario tables.

# 15. Related documents and next steps

- [Canonical Product Requirements](PRD.md)
- [Documentation Completion Roadmap](DOCUMENTATION-ROADMAP.md)
- [Business Rules](BUSINESS-RULES.md)
- [Architecture Decision Record](ADR.md)
- [Entity Relationship Diagram](ERD.md)
- [Database Schema](DATABASE-SCHEMA.md)
- [Database Constraints](DATABASE-CONSTRAINTS.md)
- [Database Migrations](DATABASE-MIGRATIONS.md)
- [API Contracts](API-CONTRACTS.md)
- [API Route Inventory](API-ROUTES.md)
- [API Business Logic and Application Use Cases](API-BUSINESS-LOGIC.md)
- [Authentication](AUTHENTICATION.md)
- [Verification Flows](VERIFICATION-FLOWS.md)
- [Role and Permissions Matrix](ROLE-PERMISSIONS-MATRIX.md)
- [Authorization](AUTHORIZATION.md)
- [Financial Domain](FINANCIAL-DOMAIN.md)
- [SaaS Subscriptions, Plans and Entitlements](SAAS-SUBSCRIPTIONS.md)
- [Payment Flows](PAYMENT-FLOWS.md)
- [Payment Integration](PAYMENT-INTEGRATION.md)
- [Payment Resilience and Recovery](PAYMENT-RESILIENCE-AND-RECOVERY.md)
- [Webhooks and Idempotency](WEBHOOKS-AND-IDEMPOTENCY.md)
- [Background Jobs](BACKGROUND-JOBS.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)

**Next recommended work:** expand IMPLEMENTATION-ROADMAP.md so milestones map to the now-reconciled use-case families, decision gates, schema/migration dependencies, permission prerequisites and required test evidence. Start implementation with one vertical slice only after its decisions and infrastructure gates are approved.


# 10. Auxiliary persisted enum lifecycles and classifications

These types complete the persisted vocabulary in DATABASE-SCHEMA.md §4. They do not override the primary domain lifecycles above. All state changes are server-side commands, authorized by the owning domain, recorded in audit history, and committed with the corresponding aggregate update where applicable.

## 10.1 Property assignment lifecycle

Persisted type: `assignment_status` — `active`, `revoked`.

- Create a new assignment in `active` only after validating the member, organization, property scope and granting actor.
- Revoke an active assignment to `revoked`; preserve the row and its actor/timestamp evidence.
- Reassignment creates a new assignment record. Do not reactivate an old revoked assignment by overwriting its history.
- Assignment is authorization metadata, not ownership and not a role grant.

## 10.2 Owner transfer lifecycle

Persisted type: `ownership_transfer_status` — `requested`, `awaiting_new_owner_acceptance`, `approved`, `completed`, `rejected`, `cancelled`, `expired`.

The lifecycle and transaction requirements in §4.4 remain canonical. The persisted type must use these exact labels. Dual approval, OTP requirements and cooling-off remain product/security decisions; the enum does not imply that any one mechanism is enabled.

## 10.3 Moderation report and action lifecycles

- `moderation_case_status`: `submitted`, `under_review`, `actioned`, `dismissed`, `appealed`, `resolved`.
- `moderation_action_type`: `warning`, `temporary_hold`, `pause_listing`, `hide_listing`, `remove_listing`.
- `moderation_action_status`: `scheduled`, `active`, `expired`, `revoked`.

A report allegation and a moderation action are separate aggregates. An action may be scheduled, become active at its effective time, then expire or be explicitly revoked. Expiry must not automatically republish a listing: re-run listing eligibility, organization/unit status and publication authorization. An appeal records a new review outcome; it never erases the original action. Account/organization suspension is not represented by `moderation_action_type` and must use its separately governed account/organization lifecycle.

## 10.4 Document verification and media publication

- `document_verification_status`: `pending`, `verified`, `rejected`, `expired`.
- `media_publication_state`: `private`, `pending_review`, `published`, `unpublished`, `rejected`.

Document verification records the review outcome for one uploaded document; it does not itself prove identity or tenancy eligibility. Media publication applies only to a reviewed derivative with a valid listing relationship. Upload completion, malware scan, document verification and public publication are separate facts. Unpublishing revokes public delivery; it does not delete the private original or erase history.

## 10.5 Financial adjustment lifecycle

Persisted type: `adjustment_status` — `requested`, `pending_approval`, `approved`, `rejected`, `posted`, `cancelled`.

- Request records the source, amount, currency, reason and requester.
- Approval is separate from posting; maker/checker policy must be enforced by authorization and transaction logic.
- Rejected/cancelled adjustments cannot post.
- Posting creates or links the immutable ledger journal atomically and moves the adjustment to `posted`.
- A posted adjustment is never edited back to a pending state. Correction requires a new compensating adjustment/journal under accounting policy.

Exact adjustment categories, thresholds and approver matrix remain Finance decisions. The `adjustment_type` field remains a controlled string, not an enum.

## 10.6 Credit-note document lifecycle

Persisted type: `credit_note_status` — `draft`, `issued`, `voided`.

A draft may be edited under restricted permissions. Issuance freezes the document snapshot and records issue actor/time and required ledger posting. A void is a separately authorized correction path with reason and audit; do not delete or rewrite an issued credit note. Partial credit is represented by a credit-note amount/lines, not by a new status. Tax treatment and void authority require Finance/qualified tax approval.

## 10.7 Financial-period lifecycle

Persisted type: `financial_period_status` — `open`, `closed`.

Closing requires the configured reconciliation and close checklist to pass and records the closing actor/time. Reopening is a privileged, reasoned action that returns the period to `open` and records the reopening actor/time/reason in immutable audit history. Do not add `reopened` as a persisted state: it is an audited transition back to `open`. Period-close policy and reopening authority require accounting approval.

## 10.8 SaaS plan catalogue lifecycle

Persisted type: `plan_status` — `draft`, `in_review`, `published`, `retired`, `archived`.

- Draft is editable by an authorized catalogue operator.
- In review awaits required Product/Finance/Legal approval.
- Published is eligible for new subscriptions and explicitly permitted changes.
- Retired is unavailable for new subscriptions; existing subscriptions remain bound to their immutable plan version unless an approved migration/notice policy applies.
- Archived is hidden from normal catalogue views but retained for history.

Published plan versions are immutable. Create a new version for changed terms; do not rewrite the version accepted by an existing subscription.

## 10.9 Chart-of-accounts record lifecycle

The `accounts.status` column uses `record_status` (`active`, `archived`), not a separate `account_status`. Archiving prevents new postings according to Finance policy but does not remove historical journal references or make prior entries invalid. Reactivation, if permitted, is an audited archive restore after Finance validation.

## 10.10 Attribution and classification values

- `actor_type` is the audit attribution class: `user`, `organization_member`, `tenant`, `platform_admin`, `support_operator`, `system`, `provider`, `anonymous`. It never grants permissions. Detailed identity fields remain nullable/conditional by actor class as defined in AUDIT-LOGGING.md §4.3.
- `area_unit` is a measurement classification: `square_feet`, `square_metre`, `square_yard`.
- `furnishing_status` is a listing/inventory classification: `unfurnished`, `semi_furnished`, `fully_furnished`.
- `debit_or_credit` is the ledger-entry side: `debit`, `credit`; balancing is a cross-row invariant, not an enum property.

The following remain controlled string keys rather than PostgreSQL enums until the owning policy catalogue is approved: `signer_type`, `proration_method`, `adjustment_type`, `agreement_type`, `document_type`, invoice `item_type`, `source_type`, `source_reference_type`, `aggregate_type`, `event_type`, `resource_type`, `target_type`, provider keys, MIME types and notification type keys. Do not infer their complete allowed sets from examples.
