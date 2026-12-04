# Nestora — Canonical Business Rules

**Status:** Proposed domain rulebook for product-owner review  
**Product:** Nestora  
**Market:** India first  
**Language:** TypeScript strict · **Database:** PostgreSQL · **ORM:** Prisma  
**Architecture:** Modular monolith

> This document defines how Nestora's business domains must behave. It guides domain services, API behavior, database constraints, state machines, and tests. It does not claim these rules are implemented. Items marked **Decision required** must not be silently guessed by an implementation agent.

## 1. Purpose and rule classification

Nestora is the connected system of record for rental inventory and the rental lifecycle, with an integrated public marketplace. The platform must preserve accurate relationships between organizations, properties, units, listings, applicants, tenants, tenancies, agreements, rent schedules, invoices, payments, deposits, expenses, and maintenance.

| Label | Meaning |
|---|---|
| **Invariant** | Must always hold. Enforce in domain logic and, where possible, PostgreSQL constraints. |
| **Default policy** | Recommended initial behavior; change only through an explicit product decision. |
| **Decision required** | Product owner must decide before the affected workflow launches. |
| **Implementation safeguard** | Technical control needed to make the business rule reliable. |

Source-of-truth hierarchy:
- PRD defines product intent and scope.
- ADR defines accepted technical decisions.
- This document defines business behavior and invariants.
- STATE-MACHINES defines allowed transitions and guards.
- ERD and DATABASE-SCHEMA define persistence relationships.
- API documents define request/response contracts.
- IMPLEMENTATION-ROADMAP defines sequencing and release gates.
- Code and tests show what is actually implemented.

When a discrepancy is found, report it and resolve the governing document. Do not silently invent a rule or make undocumented code behavior authoritative.

## 2. Shared domain vocabulary

| Term | Meaning |
|---|---|
| User | A person with a Nestora login identity. |
| Organization / workspace | One owner's independent business and data boundary. |
| Primary owner | The one current owner with ultimate workspace authority. |
| Staff member | A user with active organization membership and granted staff permissions. |
| Property | A physical location, estate, building, or property grouping. |
| Rental unit | An independently rentable house, flat, room, shop, or other unit. |
| Listing | A public advertisement representing a rental unit. |
| Applicant | A person seeking a listed rental unit. |
| Tenant profile | A renter identity/record; may exist without a login account. |
| Tenancy | A time-bounded occupancy relationship between a unit and tenant(s). |
| Agreement | A document/contract version associated with a tenancy. |
| Rent schedule | Versioned rules that determine recurring rent charges. |
| Invoice | A financial request/snapshot of amounts due. |
| Payment attempt | A requested attempt to collect money through a payment channel/provider. |
| Payment | A confirmed record of money received or a verified provider capture. |
| Payment allocation | Amount of one payment applied to an invoice. |
| Refund | Money returned against a previously collected payment. |
| Security deposit | Money held under tenancy deposit terms, tracked separately from rent income. |
| Ledger transaction | A posted accounting event represented by balanced journal entries. |
| Platform role | Privilege to operate Nestora itself. |
| Organization role | Privilege to operate one owner's workspace. |

A listing is not a property. A rental unit is not a tenant. An application is not a tenancy. An invoice is not a payment. A payment is not a deposit. A user account is not a tenant profile.

## 3. Identity, registration, and account rules

- **BR-ID-001 — Mobile is required.** Registration without a mobile number is rejected.
- **BR-ID-002 — Normalize first.** Store canonical phone identity in E.164. The UI may default to India (+91), but valid international numbers must be supported unless the product explicitly restricts countries.
- **BR-ID-003 — Verify phone ownership.** Supplying a number or requesting an SMS does not verify it. Verification requires a valid, unexpired, single-use challenge.
- **BR-ID-004 — Verified phone is unique.** Two active user identities cannot claim the same verified canonical phone. Account merge requires a separate verified, audited workflow.
- **BR-ID-005 — Email is required and normalized.** Registration requires an email address as specified by PRD.md and AUTHENTICATION.md. Trim and normalize it using one documented comparison policy. Do not globally remove plus-tags or dots based on one email provider's behavior.
- **BR-ID-006 — OTP is single-use and expires.** Store challenge purpose, destination, hash/provider reference, expiry, attempts, send count/cooldown, and consumed state.
- **BR-ID-007 — Resend invalidates or rotates prior challenge.** Apply one documented policy; old codes cannot remain valid accidentally.
- **BR-ID-008 — Rate-limit by multiple dimensions.** Consider user, phone, IP/device risk, and provider capacity. IP-only throttling is insufficient.
- **BR-ID-009 — Unverified signup cannot create an active owner workspace.** Pending identity may exist with restricted privileges.
- **BR-ID-010 — User and tenant profile are separate.** Tenant profiles may exist before an account is created.
- **BR-ID-011 — Passwords are never plaintext.** Use approved Argon2id settings; hash opaque session and reset tokens at rest.
- **BR-ID-012 — Sessions are server-controlled.** A session must be unexpired, unrevoked, and associated with an active account. Logout and security-sensitive actions may revoke sessions according to policy.
- **BR-ID-013 — Rotate sessions at security boundaries.** Rotate after login, privilege elevation, password reset, and defined security changes.
- **BR-ID-014 — Contact change requires proof.** Verify the new destination and apply account confirmation policy before replacing the current verified contact.
- **BR-ID-015 — Public auth responses avoid enumeration.** Do not reveal whether a phone/email belongs to an account.
- **BR-ID-016 — Suspended/deactivated account loses access.** Check status server-side and revoke or deny its sessions.
- **BR-ID-017 — No automatic identity merge.** Name similarity or unverified contact text is not proof that two profiles are the same person.
- **BR-ID-018 — Normalized email identity is unique.** Enforce uniqueness for non-null normalized email values. Email verification is a separate trust state; an unverified email must not be used as proof of control or as the sole recovery factor.

**Decision required:** Email is required at registration, but is email verification mandatory in addition to phone OTP before workspace creation or other privileged actions?

## 4. Organization and workspace rules

- **BR-ORG-001:** Every owner-managed business operates inside an organization. Properties, units, staff, tenants, tenancies, invoices, payments, expenses, and organization reports belong to one organization.
- **BR-ORG-002:** A user may own multiple organizations.
- **BR-ORG-003:** Exactly one primary owner exists per organization at a time.
- **BR-ORG-004:** The primary owner must also be an active member with the required owner authority. Owner reference and membership must remain consistent.
- **BR-ORG-005:** Organization context is resolved from authenticated membership. Never trust an organization ID merely because it appears in a URL, body, query, header, or client state.
- **BR-ORG-006:** Cross-organization relationships are rejected. A unit, tenant, staff assignment, tenancy, invoice, or payment cannot be linked to another organization's resource.
- **BR-ORG-007:** Membership does not automatically grant access to every property. Property assignment must be checked where the role is scoped.
- **BR-ORG-008:** Switching workspace changes the authorization context. The server re-resolves membership for every protected request.
- **BR-ORG-009:** Ownership transfer is explicit and verified. The incoming owner must be eligible and accept/confirm under the transfer policy.
- **BR-ORG-010:** Ownership transfer is atomic: organization owner, member roles, old owner access, and audit event commit together or not at all.
- **BR-ORG-011:** Ownership transfer preserves historical attribution. It must not rewrite old audit records, invoices, payments, or agreements.
- **BR-ORG-012:** A sole owner cannot be removed without transfer or controlled organization closure.
- **BR-ORG-013:** Suspension is not deletion. Restrict permitted operations while preserving financial and tenancy history.
- **BR-ORG-014:** Workspace closure must consider active tenancies, unpaid invoices, unrefunded deposits, pending payments/refunds, legal holds, and retention duties.
- **BR-ORG-015:** Changing currency or timezone must not reinterpret historic amounts, UTC timestamps, issued invoices, or prior billing periods.

**Decision required:** Owner-transfer verification/cooling-off policy; workspace currency/timezone change policy; closure behavior and data retention.

## 5. Platform governance and security planes

Nestora has two separate security planes:
1. **Platform control plane:** Super Admin, Platform Admin, Support, Finance Operations, Trust & Safety.
2. **Organization control plane:** Primary Owner, Manager, Accountant, Operations Staff, Custom Role.

Platform privilege does not create organization membership. Organization privilege does not create platform privilege.

- **BR-PLAT-001:** Super Admin is the highest platform role, rare, MFA-protected, and audited.
- **BR-PLAT-002:** Platform Admin cannot promote themselves to Super Admin.
- **BR-PLAT-003:** Support access is purpose-limited, case-linked, time-limited, and preferably read-only. Impersonation is disabled by default.
- **BR-PLAT-004:** Finance Operations access to Nestora subscription/payout accounting does not automatically grant access to owner rent books.
- **BR-PLAT-005:** Trust & Safety moderation does not grant unrestricted organization administration.
- **BR-PLAT-006:** Suspending an organization/user/listing cannot delete or rewrite invoices, payments, agreements, or ledgers.
- **BR-PLAT-007:** Sensitive actions require step-up authentication and, where appropriate, a second approver.
- **BR-PLAT-008:** Break-glass access requires a reason, scope, expiry, alert, immutable audit event, and post-incident review.

Role names alone are not authorization. Permission keys plus organization/resource scope decide access. Full mapping belongs in ROLE-PERMISSIONS-MATRIX.md and ADMIN-GOVERNANCE.md.

## 6. Property and rental inventory rules

- **BR-INV-001:** Property is a physical grouping; rental unit is the independently rentable asset.
- **BR-INV-002:** Each independently rentable flat, room, house, or shop must have its own rental unit.
- **BR-INV-003:** Building and floor hierarchy is optional.
- **BR-INV-004:** Unit number/code is unique within the relevant property scope after normalization.
- **BR-INV-005:** All property/building/floor/unit/amenity/media relationships are organization-scoped.
- **BR-INV-006:** Occupancy is derived from tenancy facts, not a free-standing UI toggle.
- **BR-INV-007:** A unit with an active exclusive tenancy cannot be newly advertised as immediately vacant.
- **BR-INV-008:** Maintenance does not erase occupancy. A unit can be occupied and under maintenance at the same time.
- **BR-INV-009:** Archiving preserves records referenced by a tenancy, invoice, payment, expense, or agreement.
- **BR-INV-010:** Restoring archived inventory re-checks active tenancy, maintenance, uniqueness, and listing eligibility.

Keep these dimensions separate:
1. **Record lifecycle:** active / archived.
2. **Occupancy:** vacant / occupied / future-occupied, derived from tenancy.
3. **Operational availability:** available / reserved or held / under maintenance / unavailable.
4. **Marketplace state:** no listing / draft / published / paused / expired / archived.

A unit can be vacant but under maintenance. A unit can be occupied while its old listing is unpublished. A draft listing is not public availability.

Media and document rules:
- Store server-owned object keys, not arbitrary client URLs.
- Validate file size, allowed type, and file signature where practical; do not trust extension alone.
- Private agreement and identity documents never become public because they are attached to a property.
- Signed URLs are short-lived and generated only after authorization.

## 7. Marketplace and listing rules

- **BR-MKT-001:** Every listing references an existing rental unit.
- **BR-MKT-002:** A unit can be managed without ever being listed; direct tenant onboarding is supported.
- **BR-MKT-003:** Publishing revalidates organization, property/unit status, rent/currency, availability, public content, media, and occupancy/hold conflicts.
- **BR-MKT-004:** Publication is explicit and permission-controlled. Draft creation does not make content public.
- **BR-MKT-005:** Unpublishing stops public discovery but preserves inventory, applications, viewings, and tenancies.
- **BR-MKT-006:** Public APIs return an explicit allow-list, never a complete ORM record.
- **BR-MKT-007:** Owner/staff contact details are not exposed by default; use approved contact workflows.
- **BR-MKT-008:** Listing rent is an advertised quote. Final tenancy rent is confirmed in the tenancy/rent schedule.
- **BR-MKT-009:** Listing and unit statuses are distinct but must remain consistent. Automatic pause/unpublish actions are auditable.
- **BR-MKT-010:** Search index results may be stale; detail and application commands re-check current eligibility.
- **BR-MKT-011:** Saved listing is a user preference, not a reservation or hold.
- **BR-MKT-012:** A report enters moderation; it does not automatically prove misconduct.
- **BR-MKT-013:** If availability changes between search and application, the server re-checks and returns a clear conflict instead of accepting an invalid application.

**Decision required:** Guest vs account-required applications; contact disclosure; listing expiry; whether multiple active marketplace ads can represent one unit.

## 8. Applicant and viewing rules

- **BR-APP-001:** Application is separate from tenant profile and tenancy.
- **BR-APP-002:** Application must reference a listing and the same organization as the listing's unit.
- **BR-APP-003:** Applicant can access only their own applications; staff access requires membership, permission, and property scope.
- **BR-APP-004:** Submission, review, status changes, reviewer, timestamps, and reasons are auditable. Internal notes remain staff-only.
- **BR-APP-005:** Duplicate submissions are detected using authenticated identity and verified contacts; uncertain matches are not silently merged.
- **BR-APP-006:** Approval is not a tenancy or indefinite reservation; it does not generate rent or occupy the unit by itself.
- **BR-APP-007:** Viewing request is separate from application approval.
- **BR-APP-008:** Confirmed viewings check staff/unit/time conflicts.
- **BR-APP-009:** Rejected/withdrawn/expired applications retain history subject to retention policy.
- **BR-APP-010:** Conversion verifies identity and explicitly creates or links a tenant profile.

**Decision required:** Required application fields/documents, duplicate window, viewing slot duration/cancellation/no-show policy, application fees (do not invent fees).

## 9. Tenant profile and occupant rules

- **BR-TEN-001:** Tenant profile may exist without a login account.
- **BR-TEN-002:** Link profile to user only after proof of identity/control of relevant contact.
- **BR-TEN-003:** Detect possible duplicates within organization but do not auto-merge uncertain identities.
- **BR-TEN-004:** A tenant may have multiple tenancy relationships over time.
- **BR-TEN-005:** A tenancy may contain multiple occupants. Primary tenant, co-tenant, and occupant are distinct concepts.
- **BR-TEN-006:** Occupant changes retain effective dates and actor/audit metadata.
- **BR-TEN-007:** Tenant sees only resources authorized for their own verified identity and tenancy. Sharing a unit does not expose every occupant's private data.
- **BR-TEN-008:** Tenant contact changes follow verification policy.
- **BR-TEN-009:** Identity documents are private, purpose-limited, access-audited, and retention-controlled.

**Decision required:** Required tenant identity fields, permitted document types, verification depth, occupant/guardian policy, duplicate profile resolution.

## 10. Tenancy and occupancy rules

- **BR-LEASE-001:** Tenancy creation requires organization, rental unit, primary tenant, agreed terms, dates, and required approvals/verification.
- **BR-LEASE-002:** Direct tenancy onboarding without marketplace application is supported.
- **BR-LEASE-003:** Activation prerequisites must be explicit. Do not assume uploaded agreement equals signed agreement or that deposit receipt is legally mandatory.
- **BR-LEASE-004:** Tenancy references a rental unit in the same organization.
- **BR-LEASE-005:** Calendar tenancy dates use date semantics, not UTC timestamp conversion.
- **BR-LEASE-006:** Exclusive units cannot have overlapping active tenancy intervals. Enforce concurrency-safely in PostgreSQL.
- **BR-LEASE-007:** **Recommended date model:** half-open intervals [start_date, end_date), where end date is first non-occupied date. Same-day handover can then be represented without overlap. Product owner must approve before the exclusion constraint is finalized.
- **BR-LEASE-008:** Null end date means no planned end.
- **BR-LEASE-009:** Draft/cancelled tenancies do not block occupancy unless an explicit reservation/hold policy says otherwise.
- **BR-LEASE-010:** Concurrent activation attempts for the same exclusive unit allow at most one success.
- **BR-LEASE-011:** Renewal preserves the previous term; signed history is not silently rewritten.
- **BR-LEASE-012:** Move-out records actual date, actor, and relevant condition/settlement facts.
- **BR-LEASE-013:** Early termination is an explicit workflow with notice, effective date, reason, and financial adjustment policy—not an ordinary date edit.
- **BR-LEASE-014:** Availability is recalculated after tenancy transitions and also considers maintenance, holds, and owner unavailability.
- **BR-LEASE-015:** Historical tenant access is governed by retention and privacy policy.

**Decision required:** Approve date boundary semantics, tenancy states that block a unit, activation prerequisites, renewal representation, notice/termination policy, historical tenant access duration.

## 11. Agreement and document rules

- **BR-AGR-001:** Executed agreement versions are immutable. Amendments/renewals create new versions.
- **BR-AGR-002:** Store document metadata, version, effective dates, status, storage key, signer/approval evidence, and audit history.
- **BR-AGR-003:** Agreement access is limited to authorized owner/staff, tenant/occupants where entitled, and explicitly approved support access.
- **BR-AGR-004:** Upload is not signing. A file upload cannot automatically mark an agreement executed.
- **BR-AGR-005:** Signed/executed state requires provider reference or approved manual evidence, actor, and timestamp.
- **BR-AGR-006:** Agreement rent changes create a new effective-dated rent schedule; old issued invoices remain unchanged.

**Decision required:** Manual signed-document upload vs e-sign provider, acceptable signing evidence, retention period.

## 12. Rent schedule and recurring billing rules

- **BR-BILL-001:** An active tenancy has a defined rent arrangement: amount, currency, frequency, effective date, billing-day rule, due-date rule, and applicable recurring charges.
- **BR-BILL-002:** Rent schedule versions are effective-dated and unambiguous; old versions are retained.
- **BR-BILL-003:** Rent change affects only future eligible billing periods; issued invoices are immutable snapshots.
- **BR-BILL-004:** At most one canonical invoice of each applicable type exists for a tenancy and billing period.
- **BR-BILL-005:** Billing generation is idempotent across duplicate scheduler delivery, worker restart, and retry.
- **BR-BILL-006:** Worker checks tenancy state/date, schedule version, pause policy, and period uniqueness before issuing.
- **BR-BILL-007:** Billing uses organization timezone and explicit calendar rules, not server timezone.

The billing specification must define:
- Billing day 29/30/31 in shorter months.
- Mid-month start/end and proration.
- Mid-period rent changes.
- Late worker execution and missed periods.
- Due dates on weekends/holidays if relevant.
- Rent-free periods, advance rent, and additional charges.
- Tenant payment before invoice issue.
- Tenancy ending before the next invoice run.

**Default proposal:** if a billing day does not exist in a month, use that month's last calendar day. Product-owner approval is required.

- **BR-BILL-008:** Invoice lines preserve description, quantity, unit amount, line amount, currency, tax/discount treatment, and source references.
- **BR-BILL-009:** Never use JavaScript floating-point arithmetic for money. Use integer minor units or a decimal-safe library and PostgreSQL NUMERIC/Prisma Decimal.
- **BR-BILL-010:** Centralize precision and rounding mode so the same input always produces the same result.
- **BR-BILL-011:** Correct an issued invoice using credit/adjustment records, not silent edits/deletion.
- **BR-BILL-012:** Invoice numbering is concurrency-safe and unique within its documented scope.

**Decision required:** Proration, first/last month policy, late fees, grace period, due-day fallback, issue schedule, rent-free periods, tax treatment, utility/other recurring charges. Tax treatment requires qualified review; do not invent tax rates.

## 13. Invoice balance and payment allocation rules

- **BR-PAY-001:** Invoice and payment are different financial objects.
- **BR-PAY-002:** One invoice can receive multiple partial payments.
- **BR-PAY-003:** One payment can allocate to multiple invoices.
- **BR-PAY-004:** Only eligible confirmed payment value can be allocated; pending/unknown outcomes cannot settle an invoice.
- **BR-PAY-005:** Allocation total cannot exceed available payment value.
- **BR-PAY-006:** Concurrent allocation cannot over-settle an invoice; lock/recompute balance or use a suitable isolation strategy.
- **BR-PAY-007:** Balance is derived from issued total less valid allocations, credits, and adjustments. Cached balance is a projection that must reconcile to source facts.
- **BR-PAY-008:** Gateway capture and gateway settlement are separate states.
- **BR-PAY-009:** Overpayment follows an explicit policy; never silently discard or over-allocate.

**Decision required:** Allocation priority, unallocated credit handling, overpayment, advance rent, refund of unapplied amounts.

## 14. Online payment rules

- **BR-ONPAY-001:** Persist durable internal payment intent/attempt, amount, currency, invoice intent, actor, and idempotency identity before calling gateway.
- **BR-ONPAY-002:** Browser redirect/callback never proves payment success.
- **BR-ONPAY-003:** Verify signature against provider-prescribed raw request body, event identity, merchant account, order/payment references, amount, currency, and valid state.
- **BR-ONPAY-004:** Deduplicate provider events by provider plus event ID. Business-level deduplication may also be required because multiple events can refer to one payment.
- **BR-ONPAY-005:** Handle out-of-order events. A stale pending/failed event cannot downgrade a verified captured payment.
- **BR-ONPAY-006:** Timeout is an unknown outcome, not proof of failure. Query the same attempt/order and reconcile before starting another charge.
- **BR-ONPAY-007:** Provider success with local transaction failure is recoverable through durable event evidence and idempotent retry; do not ask the tenant to pay again while unresolved.
- **BR-ONPAY-008:** Receipt/email failure never reverses successful collection; retry it independently.
- **BR-ONPAY-009:** Test/live credentials, webhook secrets, merchant identifiers, and callback configuration are separated by environment.
- **BR-ONPAY-010:** Razorpay-specific fields/status mapping stay inside a provider adapter.
- **BR-ONPAY-011:** Amount and currency are derived/validated by server; client cannot lower amount or redirect payment to another invoice.
- **BR-ONPAY-012:** Expired checkout is not assumed unpaid until provider outcome is verified. Late success requires controlled processing.

## 15. Offline payment rules

- **BR-OFFPAY-001:** Offline payment entry requires explicit permission and organization/property scope.
- **BR-OFFPAY-002:** Record who entered and who confirmed the payment, plus method, amount, currency, received date, and external reference when available.
- **BR-OFFPAY-003:** Manual UPI/bank transfer is not labelled gateway-verified.
- **BR-OFFPAY-004:** Capture transfer reference/evidence where available; cash follows a defined receipt/notes policy.
- **BR-OFFPAY-005:** Idempotency and duplicate-reference warnings protect against duplicate recording; similarity alone is not proof.
- **BR-OFFPAY-006:** Corrections preserve actor and audit history; use reversal/adjustment when posted.

**Decision required:** Submitter roles, confirmer roles, Primary Owner self-confirm exception, second-approval thresholds, method evidence, cash custody and correction rules. Option B persistence is fixed by ADR-020.

## 16. Refund, reversal, and rollback rules

- **BR-REF-001:** A database rollback cannot reverse an external charge. Captured funds require provider refund/void/compensation and accounting reversal, not deletion.
- **BR-REF-002:** Refund references original payment and stores amount, currency, reason, requester, approver, provider reference, status, and timestamps.
- **BR-REF-003:** Successful cumulative refunds cannot exceed refundable captured value after prior refunds, reversals, and chargebacks.
- **BR-REF-004:** Refund command and provider request are idempotent.
- **BR-REF-005:** Refund success requires verified provider evidence/status; a timeout is ambiguous.
- **BR-REF-006:** Refund and invoice cancellation are distinct events.
- **BR-REF-007:** Original payment, allocations, provider events, and receipts remain traceable.
- **BR-REF-008:** Incorrect allocations are corrected with audited reversal/reallocation events.
- **BR-REF-009:** Unknown refund outcome is reconciled using the same refund identity before retry.

Compensation patterns:
- Before capture: cancel/fail attempt and release internal hold.
- Unknown outcome: query provider and await webhook/reconciliation; do not charge again blindly.
- Provider success plus local DB failure: retry idempotent local processing from durable evidence.
- Payment committed but receipt failed: retry receipt job only.
- Wrong allocation: reverse/correct allocation and post balancing accounting entries.
- Refund needed: provider refund state machine plus compensating journal entries.
- Settlement mismatch: exception queue; never rewrite captured amount to force a match.

## 17. Security deposit rules

- **BR-DEP-001:** Deposit is separate from rent income.
- **BR-DEP-002:** Distinguish expected, received, held, deducted, and refunded amounts.
- **BR-DEP-003:** Every deposit is traceable to a tenancy.
- **BR-DEP-004:** Deductions require reason, actor, and evidence where policy requires it; never reduce original receipt silently.
- **BR-DEP-005:** Partial/full refunds are tracked as transactions; enforce concurrency-safe refundable limits.
- **BR-DEP-006:** Move-out does not automatically mean full refund or forfeiture. Apply the approved inspection/settlement policy.

**Decision required:** Deduction evidence, dispute window, settlement deadline, refund recipient, separate bank/accounting treatment.

## 18. Accounting and ledger rules

- **BR-ACC-001:** Operational financial records and accounting journals are related but separate.
- **BR-ACC-002:** Every posted journal balances: total debits equal total credits per currency.
- **BR-ACC-003:** Posted journals are immutable; corrections create referencing reversals/adjustments.
- **BR-ACC-004:** Gateway clearing differs from owner-direct collection. Capture, fee, net settlement, and bank settlement are separate facts.
- **BR-ACC-005:** Deposit receipt is not rental revenue.
- **BR-ACC-006:** Every journal has source reference and idempotency identity.
- **BR-ACC-007:** Precision and rounding are centralized and deterministic.
- **BR-ACC-008:** Reconciliation differences enter an exception queue; they are not silently adjusted away.

**Decision required:** Initial chart of accounts, cash/accrual reporting basis, gateway fee treatment, tax posting, write-off policy, and period close with accounting review.

## 19. Expenses and maintenance rules

### Expenses
- **BR-EXP-001:** Expense belongs to one organization and may link to property/unit.
- **BR-EXP-002:** Record actor, amount, currency, date, category, and description.
- **BR-EXP-003:** Attachments are private by default.
- **BR-EXP-004:** Corrections preserve audit history; posted/paid expenses use adjustment/reversal.
- **BR-EXP-005:** Reports distinguish incurred date from payment date.

**Decision required:** Approval thresholds, reimbursement, vendors, tax fields, and tenant-chargeable expenses.

### Maintenance
- **BR-MNT-001:** Request is organization/property-scoped, with optional unit and tenancy.
- **BR-MNT-002:** Tenant creates requests only within their authorized tenancy scope.
- **BR-MNT-003:** Assignment respects staff property scope and permissions.
- **BR-MNT-004:** Status changes record actor, timestamp, and reason/comment where appropriate.
- **BR-MNT-005:** Reopening is explicit and audited.
- **BR-MNT-006:** Maintenance does not silently alter tenancy or listing state. Operational availability is changed explicitly and listing eligibility rechecked.
- **BR-MNT-007:** Tenant-submitted attachments are private by default.

**Decision required:** Priority definitions, SLA, tenant access scheduling, vendor access, reopening window, and work-order scope.

## 20. Notifications and asynchronous work

- **BR-NOT-001:** Notification failure never undoes the committed business transaction.
- **BR-NOT-002:** Publish side effects through a durable outbox/queue, not an in-memory promise.
- **BR-NOT-003:** Jobs are idempotent; duplicate delivery cannot duplicate invoices, payments, receipts, or notifications.
- **BR-NOT-004:** Jobs have bounded retries, dead-letter handling, and operator visibility.
- **BR-NOT-005:** Notifications are audience-scoped and cannot reveal another tenant's information.
- **BR-NOT-006:** Minimize sensitive content in SMS/email; link to authenticated portal for private information.
- **BR-NOT-007:** Delivery state is separate from business state.
- **BR-NOT-008:** Scheduled tasks use organization timezone and explicit calendar policy.

## 21. SaaS subscription and entitlement rules

- **BR-SUB-001:** Nestora subscription billing is separate from rental billing.
- **BR-SUB-002:** Entitlements are enforced server-side.
- **BR-SUB-003:** Subscription state and payment state are distinct.
- **BR-SUB-004:** Downgrade does not delete excess properties, tenants, invoices, or historical data. Block new over-limit actions or apply an approved grace/read-only policy.
- **BR-SUB-005:** Plan changes have effective dates and audit events.

**Decision required:** Plans, quotas, grace period, usage counting, proration, cancellation, export, and read-only behavior.

## 22. Audit, privacy, and retention

- **BR-AUD-001:** Audit sensitive actions: owner transfer, role changes, property assignment, listing publication/moderation, tenant linking, tenancy activation/termination, invoice issue/adjustment, payment recording/confirmation/refund, deposit deduction/refund, and platform access.
- **BR-AUD-002:** Audit event includes actor, action, resource, organization, time, and request/correlation ID.
- **BR-AUD-003:** Audit records are append-only for ordinary application roles.
- **BR-AUD-004:** Never log passwords, OTPs, raw session tokens, payment secrets, or full sensitive payloads.
- **BR-AUD-005:** Collect only necessary personal data and define retention purpose.
- **BR-AUD-006:** Account deletion may require anonymization/access revocation while retaining legally required financial/audit facts.
- **BR-AUD-007:** Data export is permission-checked and audited.
- **BR-AUD-008:** Support access is scoped, time-limited, and logged.

**Decision required:** Exact retention periods, export format, deletion/anonymization, legal hold, audit retention, and backup expiry.

## 23. Cross-domain transaction boundaries

| Operation | Consistent records/side effects |
|---|---|
| Create workspace | Organization, primary owner membership/role, audit |
| Transfer owner | Owner field, memberships/roles, audit |
| Publish listing | Eligibility check, listing state, audit, search/outbox event |
| Convert applicant | Review state, tenant profile/link, tenancy draft, audit |
| Activate tenancy | Tenancy, occupancy consistency, agreement prerequisites, rent schedule, audit |
| Move out | Tenancy end, availability, final billing policy, deposit workflow, audit |
| Change rent | New schedule version, effective-date validation, audit; prior invoices unchanged |
| Generate invoice | Unique billing period, invoice/items, accounting/outbox as applicable |
| Record offline payment | Payment, allocations, invoice projection, ledger, audit, receipt job |
| Confirm online payment | Verified event, payment, allocations, ledger, outbox, audit |
| Refund | Refund attempt/status, provider reference, accounting correction, ledger, audit |
| Settle deposit | Deposit transactions, deductions, refund, ledger, audit |
| Suspend organization | Access/status, listing policy, audit; financial history preserved |

Never hold a database transaction open across an external network request. Use durable intent, state transitions, provider calls, inbox/outbox, and reconciliation.

## 24. Concurrency and idempotency

- **BR-CON-001:** Revalidate mutable facts inside the transaction; pre-transaction checks may be stale.
- **BR-CON-002:** Use database constraints for uniqueness and critical relationships.
- **BR-CON-003:** Lock or isolate contested rows: tenancy activation, invoice allocation, refund cap, deposit settlement, invoice numbering.
- **BR-CON-004:** Retryable commands use stable idempotency identity, actor/client scope, request hash, result reference, and retention policy.
- **BR-CON-005:** Same idempotency key with different semantic payload is a conflict.
- **BR-CON-006:** Deduplicate provider events by provider plus event identity.
- **BR-CON-007:** Client-side button disabling is not a reliability control.
- **BR-CON-008:** Persist outbox event with the business transaction.

## 25. Edge-case behavior matrix

| Scenario | Expected behavior |
|---|---|
| Registration lacks mobile | Reject |
| OTP replay/expiry | Reject; consumed code never works again |
| OTP provider timeout | Mark delivery uncertain; controlled status/resend flow |
| Owner removes sole owner | Reject until transfer/closure |
| Client changes organization ID | Deny unless server-resolved membership permits |
| Manager guesses unassigned unit | Deny without leaking protected details |
| Occupied unit remains published | Pause/unpublish according to policy; reject incompatible new application |
| Two applications arrive together | Apply application policy; never create two tenancies from approval alone |
| Approved applicant never signs | Keep application/tenancy pending; no rent invoice |
| Two tenancies activate for same unit | DB exclusion/transaction allows at most one |
| Tenancy ends mid-month | Apply approved proration/final bill policy |
| Rent changes after invoice issue | Preserve invoice; apply new schedule only to future periods |
| Worker runs twice | Unique billing identity produces one invoice |
| Worker missed billing day | Recover missed periods idempotently |
| Billing day 31 in February | Apply approved month-end policy |
| Tenant pays partially | Partially paid with correct outstanding balance |
| Two payments race for remaining balance | Lock/recompute; prevent over-allocation |
| Gateway request times out | Outcome unknown; query/reconcile before new attempt |
| Webhook repeats | Acknowledge safely; no duplicate effect |
| Webhook arrives out of order | Validate canonical provider state; never downgrade captured payment |
| Invalid webhook signature | Reject; no financial mutation |
| Provider success/local DB failure | Retry from durable evidence; do not ask tenant to pay again |
| Receipt email fails | Keep payment successful; retry notification |
| Refund call times out | Query same refund identity before retry |
| Refund succeeds/local handler fails | Reconcile and post refund once |
| Deposit deduction exceeds held balance | Reject |
| Occupied property is archived | Preserve tenancy and financial history |
| Tenant account is deleted | Revoke access and apply retention/anonymization; preserve required facts |
| Notification provider is down | Queue/retry; primary transaction remains committed |
| Organization suspended | Restrict access/listings by policy; preserve records |
| Support accesses customer data | Require case, scope, expiry, audit |
| Subscription downgraded with excess inventory | Block new over-limit operations or apply grace policy; never delete inventory |

## 26. Required domain test suites

1. Phone requiredness, normalization, uniqueness, OTP expiry/replay/resend.
2. Workspace isolation and owner membership consistency.
3. Platform-role isolation from organization membership.
4. Manager property assignment and revocation.
5. Listing allow-list and publication eligibility.
6. Applicant-to-tenant conversion and duplicate identity handling.
7. Tenancy boundary semantics, overlap, open-ended dates, concurrent activation.
8. Agreement immutability/versioning.
9. Rent effective dates and invoice snapshot immutability.
10. Month-end billing, proration policy, scheduler retry, missed-run recovery.
11. Partial/multi-invoice allocation, overpayment policy, concurrent allocation.
12. Payment duplicate request, timeout, unknown outcome, duplicate/out-of-order webhook, invalid signature, provider mismatch.
13. Refund idempotency, partial refund caps, unknown status, ledger reversal.
14. Offline payment actor confirmation and correction audit.
15. Deposit receipt/deduction/refund constraints.
16. Journal balancing and duplicate posting.
17. Notification retry without transaction rollback.
18. Export, deletion/anonymization, audit access, support scope.
19. Server-side subscription entitlement enforcement.
20. Organization suspension preserving financial and tenancy history.

## 27. Decisions required before affected implementation

| ID | Decision | Blocks |
|---|---|---|
| DEC-001 | Is email verification mandatory in addition to phone OTP? | Auth/workspace |
| DEC-002 | Guest applications or account required? | Marketplace |
| DEC-003 | Required application fields/documents? | Applications |
| DEC-004 | Viewing slot, cancellation, no-show, reminders? | Viewing |
| DEC-005 | Tenancy date end semantics: half-open vs inclusive? | Tenancy constraint |
| DEC-006 | Agreement signature provider/evidence? | Tenancy activation |
| DEC-007 | Tenancy activation prerequisites? | Tenancy lifecycle |
| DEC-008 | Rent proration and first/last month policy? | Billing |
| DEC-009 | Billing day fallback and due/grace policy? | Billing |
| DEC-010 | Late fees, deposits, advance rent, extra charges? | Billing |
| DEC-011 | Invoice tax treatment and legal fields? | Production billing |
| DEC-012 | Allocation priority and overpayment treatment? | Payments |
| DEC-013 | Offline submitter/confirmer roles, self-confirm exception, second-approval thresholds and evidence policy? | Offline collection; persistence fixed by ADR-020 Option B |
| DEC-014 | Refund approval matrix and SLA? | Refunds |
| DEC-015 | Deposit evidence/dispute/settlement policy? | Deposit settlement |
| DEC-016 | Initial chart of accounts and accounting basis? | Ledger |
| DEC-017 | Will online payments be enabled at first launch? | Launch |
| DEC-018 | Staff role templates and custom role limits? | Authorization |
| DEC-019 | Admin break-glass and support-access policy? | Platform admin |
| DEC-020 | Data/document/audit retention periods? | Data lifecycle |
| DEC-021 | Subscription plan/quotas/grace semantics? | SaaS billing |
| DEC-022 | Expense approvals and tenant-chargeable expenses? | Expenses |

Do not block unrelated M0 foundation work on all future decisions. Do block the affected domain before creating irreversible schema or behavior based on an undecided rule.

## 28. Implementation acceptance standard

A rule is ready when it has:
- A stable rule ID and known owner/scope.
- Happy-path and failure/concurrency behavior.
- Explicit authorization.
- Identified persistence invariant.
- Known API/UI/worker consequences.
- Testable acceptance criteria.
- Visible unresolved policy labels where needed.

Implementation tasks should reference rule IDs. A PR that changes a rule must update this document, affected state machine/schema/API specification, and tests.

## 29. Related documents

- [Canonical Product Requirements](PRD.md)
- [Documentation Completion Roadmap](DOCUMENTATION-ROADMAP.md)
- [Architecture Decision Record](ADR.md)
- [System Architecture](ARCHITECTURE.md)
- [Entity Relationship Diagram](ERD.md)
- [Database Schema](DATABASE-SCHEMA.md)
- [Database Migrations](DATABASE-MIGRATIONS.md)
- [Authentication](AUTHENTICATION.md)
- [Authorization](AUTHORIZATION.md)
- [Financial Domain](FINANCIAL-DOMAIN.md)
- [Payment Flows](PAYMENT-FLOWS.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)
- [Engineering Standards](ENGINEERING-STANDARDS.md)

**Next document:** STATE-MACHINES.md. It must derive allowed transitions, guards, actors, side effects, retries, failure states, and terminal states from these rules and decision register.


---

## 30. Rule ownership and source-of-truth contract

This section makes the rulebook executable as an engineering contract. A rule may be enforced in more than one layer, but its meaning must have one canonical definition.

### 30.1 Which document owns which question?

| Question | Canonical owner | Supporting documents |
|---|---|---|
| Why the capability exists, who uses it, and what is in product scope? | `PRD.md` | Product decisions / roadmap |
| What must always be true in the business? | `BUSINESS-RULES.md` | PRD, financial domain |
| Which state transition is legal, who may perform it, and what guard is required? | `STATE-MACHINES.md` | Authorization, API business logic |
| Which application use case performs the operation and owns the transaction? | `API-BUSINESS-LOGIC.md` | Backend architecture, route inventory |
| Which HTTP method/path/permission/DTO exposes the action? | `API-ROUTES.md` and `API-CONTRACTS.md` | Authentication, authorization |
| Which entities, columns, relationships and indexes represent it? | `DATABASE-SCHEMA.md` and `ERD.md` | Database constraints |
| Which database invariants protect the stored facts under races? | `DATABASE-CONSTRAINTS.md` | Schema, business rules |
| How are external events and failed workflows recovered? | Domain integration specification and operational runbooks | Webhooks, background jobs, payment resilience |
| What is actually implemented and verified? | Source code, migrations, tests and deployment evidence | All documentation |

A proposed rule is not an accepted technical decision simply because it appears in this document. A technical choice that changes business meaning must be recorded in an ADR and reflected in this rulebook.

### 30.2 Rule classification is mandatory

Every new or materially changed rule must be classified:

- **Invariant:** invalid states must never commit, including during concurrent requests.
- **Default policy:** a recommended behavior that remains changeable only through an explicit decision.
- **Decision required:** behavior is not authorized for implementation until the owner decides.
- **Implementation safeguard:** technical mechanism required to make an invariant reliable.
- **Derived behavior:** calculated from authoritative records and not independently editable.
- **Historical fact:** immutable evidence of something that happened; corrections are new events.

Do not turn a **Decision required** item into an implementation default merely because a UI needs a value or a schema needs an enum.

### 30.3 Required traceability fields

Each rule must be traceable to:
1. Stable rule ID.
2. Owning business module.
3. Application use case and command.
4. Authorization/actor requirement.
5. State machine and transition, where applicable.
6. Canonical persisted records.
7. Database constraint or transaction strategy.
8. Audit/outbox event, where applicable.
9. Positive, negative, and concurrency test cases.
10. Decision/ADR reference if the behavior depends on an unresolved or approved policy.

The matrix in Sections 32–34 provides the initial mapping. It must be extended as new capabilities are added.

---

## 31. Cross-document reconciliation and canonical clarifications

The following clarifications resolve ambiguity between the current PRD, authentication, business rules, state machines, API use cases, schema and constraints.

### 31.1 Registration and contact identity

- Registration requires name, email, mobile number, and password. Mobile is E.164-normalized and phone verification is mandatory.
- Email is also required and normalized. It must be unique under the chosen normalized comparison policy.
- Email verification is a separate trust state. Whether it must be completed before workspace creation remains an explicit product decision.
- An unverified email must not be treated as proof of account control or used as the sole recovery factor.
- Pending registration must reserve identity safely without allowing a second active verified identity. The exact pending-registration storage strategy remains a schema decision.
- Blank email is invalid at registration; database nullability must not contradict that product contract.

### 31.2 Challenge state and message delivery

Verification is a domain fact; provider delivery is a separate operational fact.

- A phone/email challenge has purpose, destination, expiry, attempts, consumption/supersession and verification state.
- A message delivery has its own queued/sent/unknown/failed/delivered state.
- Provider timeout does not prove that the user did not receive the code.
- A valid unexpired code may still be verified when delivery outcome is unknown.
- A late delivery failure callback must never unverify a successfully consumed challenge.
- Challenge purpose and destination are bound; a code for registration cannot satisfy phone change, account recovery, invitation acceptance or tenant linking.
- The database must not combine challenge verification and message delivery into one overloaded enum.

### 31.3 Identity, tenant profiles and organization membership

- `users` represents a global login identity.
- `tenant_profiles` represents an organization-owned renter record and may exist before an account.
- `organization_members` represents staff/workspace membership, not tenant status.
- A person may be a tenant in one workspace, an employee in another, and a platform administrator only through a separate explicit platform grant.
- Matching name/email/phone text does not authorize an identity merge or profile link.
- A tenant account link requires proof of control plus organization-scoped authorization and audit evidence.

### 31.4 Platform and organization authorization

- Platform roles and organization roles are separate security planes.
- A platform grant never creates organization membership.
- An organization role never grants platform administration.
- Role names are descriptive; permission keys plus resource and tenant scope are the authority.
- Property assignment is an additional scope restriction for staff roles that require it.
- Support access is case-specific, purpose-bound, short-lived, explicitly scoped and audited; broad support impersonation is not implied.
- Every protected request resolves the session, account status, membership, organization and resource scope on the server. Browser-supplied IDs select a resource but do not establish permission.

### 31.5 Inventory, availability and marketplace

- Property is a grouping; rental unit is the independently rentable inventory item.
- Occupancy is derived from tenancy date facts. Do not manually set an authoritative occupancy boolean or enum.
- Operational availability, occupancy, record lifecycle and marketplace publication are independent dimensions.
- A listing is an advertisement, not a unit, tenancy, reservation or rent obligation.
- Publishing revalidates source inventory, organization status, availability, permitted media and public fields.
- Search indexes are projections; detail, application and publication commands re-check canonical database state.
- Application approval does not reserve a unit unless a separate approved hold model exists.
- One active listing per unit remains a product decision; do not create a partial unique index until policy is approved.

### 31.6 Applicant conversion and tenancy

- Application, tenant profile, tenancy draft and active tenancy are distinct records and commands.
- Application approval does not itself create occupancy, recurring billing or an invoice.
- Explicit conversion may create or link a tenant profile and begin a tenancy draft.
- Tenancy activation is a separate authorized command with date, organization, tenant, agreement, rent schedule and occupancy guards.
- A tenancy draft or pending approval does not occupy a unit unless a separately approved reservation state is introduced.
- Occupant changes retain effective dates and actor history.
- Historical tenancy and agreement records are preserved after move-out.

### 31.7 Tenancy date and occupancy semantics

- Tenancy start/end are calendar dates (`DATE`), not UTC timestamps.
- The recommended date model is half-open `[start_date, end_date)`; it is not approved until the product owner decides.
- A null end date represents an open-ended interval.
- The set of statuses that block inventory must exactly match the approved occupancy policy and the PostgreSQL exclusion predicate.
- The current proposed examples mention active, notice-period and suspended states, but whether future-confirmed, reservation, notice-period or suspended states block a unit is not settled.
- The same rule must be applied in availability read models, tenancy activation, listing publication and database exclusion constraints.

### 31.8 Agreement and document evidence

- Upload, issue-for-signature, partial signature and execution are different facts.
- Only a verified provider result or approved manual evidence can mark a version executed.
- Executed versions are immutable. Amendment/renewal creates a new version.
- Private identity/agreement documents remain private, use authorized short-lived access and follow DATA-LIFECYCLE.md.
- A property/listing media publication action does not change the visibility of tenant or agreement documents.

### 31.9 Rent schedule, invoice and balance

- Rent schedule versions are effective-dated. A schedule update cannot rewrite an issued invoice.
- Invoice issue freezes the itemized calculation snapshot, currency, billing period, issue date and due date.
- Invoice document lifecycle (`draft`, `issued`, `voided`, fully `credited` where that model is chosen) is separate from derived settlement states.
- Unpaid/partially-paid/paid/overdue are derived from invoice amounts, valid allocations/credits/adjustments, due date and organization business date.
- Overdue is not an independent client-editable status.
- A cached balance is a rebuildable projection; issued invoice and financial movement facts remain authoritative.
- Tax, GST, proration, late fees, due-day fallback and month-end handling are decisions; do not invent rates or legal invoice fields.

### 31.10 Payments, checkout, allocations and settlement

- A payment attempt is an intention/progress record; a confirmed payment is evidence that funds were collected.
- Browser redirects and client callbacks are not payment proof.
- A payment is confirmed only through verified provider evidence/trusted provider lookup, or an authorized offline confirmation path.
- A provider capture and the provider's later bank settlement are separate events.
- A confirmed payment may be allocated to multiple invoices under BR-PAY-003. This domain rule does not automatically mean one checkout attempt can target multiple invoices; that checkout-intent design remains a separate decision.
- An allocation must match organization and currency, cannot exceed available confirmed payment value, and cannot exceed invoice collectible balance.
- Overpayment/unapplied funds must remain visible. Whether it becomes tenant credit, suspense/unapplied funds or refund liability is unresolved.
- Partial payment is supported; an invoice becomes settled only when authoritative outstanding balance reaches zero.

### 31.11 Offline payment persistence decision

The business behavior is fixed even while the physical representation is being finalized:

- Pending/unverified offline collection is not a confirmed payment.
- It cannot settle an invoice, create a confirmed collection ledger posting, or trigger a payment receipt that states money is confirmed.
- Confirmation requires the authorized actor and any maker-checker policy that the product owner approves.
- A rejected pending entry remains auditable; it does not become a confirmed receipt.
- A confirmed offline payment corrected later requires an explicit reversal/adjustment.

**Canonical persistence decision (ADR-020): Option B.** Pending owner-direct cash/bank/UPI claims are stored in `offline_payment_submissions` with `offline_submission_status`. They are not rows in `payments`. A successful authorized confirmation creates exactly one canonical `payments` row linked by unique `offline_payment_submission_id`. Remove `payment_status.pending_confirmation`, `offline_payment_confirmations` and `offline_confirmation_status` from the target schema. This avoids two independently mutable states and preserves the definition of payment as confirmed money received. See `OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md`.

The storage decision does not approve role grants, self-confirmation, monetary thresholds, evidence exceptions, cash custody, allocation of overpayments or accounting mappings. Those remain explicit Product/Finance/Security release decisions.

### 31.12 Refunds, deposits and accounting

- Refund is a separate lifecycle referencing a confirmed original payment; it does not erase the payment.
- In-flight refund value must be reserved under concurrency so two requests cannot over-refund.
- Unknown refund outcome remains reserved until provider lookup/reconciliation resolves it.
- Deposit is a liability/held-funds concept, not rental income.
- Deposit position derives from confirmed receipts, approved deductions, refunds and reversals; a mutable status is only a projection.
- Posted journals balance debit and credit per currency and are immutable.
- A correction is a reversing/adjusting journal, not an update/delete of a posted journal.
- Gateway gross, fees, tax-on-fees, net settlement and bank receipt are distinct accounting facts.
- Chart of accounts, cash/accrual basis, fee/tax posting, period close and write-off policy require accounting approval.

### 31.13 Notifications, jobs and retention

- A committed business mutation is not undone by email/SMS/search/receipt failure.
- Required side effects are persisted in the same transaction through outbox records, then delivered asynchronously.
- Job delivery is at-least-once in practical terms; handlers must be idempotent and tolerate duplicates/reordering.
- Notification delivery state is not business state; provider acceptance is not necessarily handset delivery.
- Sensitive notification content is minimized; private resource access requires authentication and authorization.
- Financial, tenancy, agreement, audit and personal data retention is governed by DATA-LIFECYCLE.md and legal holds. Do not invent statutory durations.
- Account/organization closure must account for active relationships, unsettled money, provider outcomes, exports, processors, backups and deletion tombstones.

---

## 32. Business rule ownership and application use-case map

Application use-case names below align with `API-BUSINESS-LOGIC.md`. HTTP routes are transport entry points; workers and internal commands may invoke the same use cases without an HTTP request.

| Rule family | Owning module | Representative application use cases | Related state/persistence |
|---|---|---|---|
| `BR-ID-*` | Identity | `registerAccount`, `verifyPhone`, `resendOTP`, `authenticateUser`, `revokeSession`, `changeContact`, `recoverAccount` | Account/challenge/session states; users, credentials, sessions, challenge and reset records |
| `BR-ORG-*` | Organizations | `createWorkspace`, `inviteMember`, `acceptInvitation`, `changeMemberRole`, `assignProperty`, `transferOwnership`, `suspendOrganization`, `closeOrganization` | Organization, membership, invitation and transfer states; organizations, memberships, role grants, audit |
| `BR-PLAT-*` | Platform Administration | `grantPlatformRole`, `revokePlatformGrant`, `grantSupportAccess`, `revokeSupportAccess`, `moderateListing`, `suspendAccountOrOrganization` | Platform grant/support/moderation states; platform grants, support grants, audit |
| `BR-INV-*` | Properties / Inventory | `createProperty`, `updateProperty`, `archiveProperty`, `restoreProperty`, `createRentalUnit`, `updateRentalUnit`, `setOperationalAvailability` | Property/unit lifecycle and availability; properties, buildings, floors, units, amenities, media |
| `BR-MKT-*` | Marketplace | `createListingDraft`, `publishListing`, `pauseListing`, `unpublishListing`, `archiveListing`, `searchListings`, `getListingDetail`, `saveListing` | Listing lifecycle; listings, listing media/revisions, saved listings, search projection |
| `BR-APP-*` | Marketplace / Applications | `submitApplication`, `reviewApplication`, `requestApplicationInformation`, `withdrawApplication`, `convertApplication`, `requestViewing`, `confirmViewing`, `completeViewing` | Application/viewing state machines; applications, status history, internal notes, viewings |
| `BR-TEN-*` | Tenants | `createTenantProfile`, `linkTenantProfile`, `inviteTenant`, `updateTenantContact`, `updateOccupants`, `verifyTenantDocument` | Tenant/link/document states; tenant profiles, invitations, occupants, documents |
| `BR-LEASE-*` | Tenancy | `createTenancyDraft`, `submitTenancy`, `activateTenancy`, `recordMoveIn`, `renewTenancy`, `recordNotice`, `recordMoveOut`, `endTenancy` | Tenancy lifecycle and occupancy; tenancies, occupants, status history |
| `BR-AGR-*` | Agreements | `createAgreementDraft`, `issueAgreement`, `recordSignature`, `executeAgreement`, `supersedeAgreement`, `terminateAgreement` | Agreement/version/signature states; agreements, versions, signatures, private file metadata |
| `BR-BILL-*` | Billing | `createRentSchedule`, `createScheduleVersion`, `activateScheduleVersion`, `generateRecurringInvoice`, `issueInvoice`, `voidInvoice`, `createCreditNote`, `calculateInvoiceBalance` | Schedule/invoice states and derived balance; schedules, versions, invoices, lines, credits, number sequences |
| `BR-PAY-*` | Payments + Billing | `allocatePayment`, `reverseAllocation`, `getInvoiceBalance`, `recordUnappliedFunds` | Allocation and invoice settlement projection; payments, allocations, invoices, credits |
| `BR-ONPAY-*` | Payments | `createPaymentAttempt`, `createProviderOrder`, `processVerifiedWebhook`, `reconcilePaymentAttempt`, `finalizeCapturedPayment` | Attempt, capture, inbox and settlement states; attempts, payments, webhook events, settlements |
| `BR-OFFPAY-*` | Payments | `recordOfflinePayment`, `confirmOfflinePayment`, `rejectOfflinePayment`, `reverseOfflinePayment` | `offline_payment_submissions` is the pending claim aggregate; `payments` is created once only after authorized confirmation; later correction uses canonical payment reversal |
| `BR-REF-*` | Payments + Accounting | `requestRefund`, `approveRefund`, `submitRefund`, `processRefundResult`, `reconcileRefund` | Refund state machine; refunds, provider evidence, ledger reversal/adjustment |
| `BR-DEP-*` | Deposits + Accounting | `createDepositObligation`, `recordDepositReceipt`, `proposeDepositDeduction`, `approveDepositSettlement`, `refundDeposit`, `closeDeposit` | Deposit position and movement; security deposits, deposit transactions, ledger |
| `BR-ACC-*` | Accounting | `postJournal`, `reverseJournal`, `reconcileGatewaySettlement`, `closeFinancialPeriod` | Journal/period states; accounts, ledger transactions/entries, reconciliation |
| `BR-EXP-*` | Expenses | `createExpense`, `submitExpense`, `approveExpense`, `markExpensePaid`, `reverseExpense` | Expense lifecycle; expense/category/attachment records and ledger when approved |
| `BR-MNT-*` | Operations / Maintenance | `createMaintenanceRequest`, `assignMaintenanceRequest`, `updateMaintenanceStatus`, `addMaintenanceComment`, `reopenMaintenanceRequest` | Maintenance lifecycle; requests, comments, attachments, status history |
| `BR-NOT-*` | Notifications / Worker | `writeOutboxEvent`, `dispatchOutbox`, `deliverNotification`, `retryNotification`, `scheduleReminder` | Job/delivery states; outbox, inbox, notifications, deliveries, preferences |
| `BR-SUB-*` | SaaS Billing / Entitlements | `changeSubscriptionPlan`, `renewSubscription`, `evaluateEntitlement`, `applyGracePeriod`, `suspendSubscription` | Subscription/entitlement states; plans, entitlements, subscriptions and platform billing |
| `BR-AUD-*` | Audit / Data Lifecycle | `writeAuditEvent`, `requestExport`, `closeAccount`, `closeOrganization`, `applyRetentionPolicy`, `processErasureRequest`, `applyLegalHold` | Retention/closure workflows; audit, exports, deletion manifests and tombstones |
| `BR-CON-*` | Platform Engineering | `claimIdempotencyKey`, `runTransaction`, `claimInboxEvent`, `publishOutboxEvent`, `reconcileProjection` | Cross-domain safeguards; idempotency, inbox/outbox, unique/composite/exclusion constraints |

A use case may orchestrate multiple modules, but it must call the owning module's public application interface. The route handler must not bypass module ownership by issuing ad hoc Prisma writes.

---

## 33. Enforcement and traceability matrix

| Critical rule | Application authority | Database/consistency mechanism | Side effects/evidence | Minimum tests |
|---|---|---|---|---|
| Phone and email identity uniqueness (`BR-ID-004/018`) | Register/verify use cases normalize, check policy and handle conflict safely | Unique canonical phone and normalized email; pending reservation strategy is explicit | Challenge delivery outbox; security audit for account/security events | Two concurrent registrations with same phone/email; no account enumeration |
| Purpose-bound one-time OTP (`BR-ID-003/006/007`) | Verify challenge locks/conditionally consumes the challenge | Unique challenge identity; consumed/expiry fields and safe attempt counters | UserPhoneVerified event; no OTP in audit/log | Replay, expired, wrong-purpose, wrong-destination and provider-timeout cases |
| Owner/membership consistency (`BR-ORG-003/004/010/012`) | Create workspace/transfer owner command owns transaction and approvals | One canonical owner relation/marker; unique membership; deferred check/trigger if needed | Ownership audit and outbox notification | Create workspace rollback; concurrent owner transfer/revocation; exactly one owner |
| Tenant isolation (`BR-ORG-005/006/007/008`) | Every use case resolves actor, membership and resource scope server-side | Same-organization composite FKs; scoped indexes; RLS only if approved | Denial audit/metrics without leaking resource existence | Cross-org ID substitution on every resource family |
| Platform/organization plane separation (`BR-PLAT-001..008`) | Separate policy resolver and platform grant context | Separate platform grant and organization role relations | Privileged action, support grant and moderation audit | Org role cannot access platform routes; platform role cannot access owner rent data by default |
| Inventory hierarchy/identifier (`BR-INV-001..010`) | Property/unit use cases validate hierarchy and permitted edit/archive | Unique normalized unit number per organization/property; composite FKs; row-local checks | Inventory audit; listing-index event when public fields change | Duplicate unit numbers; cross-org building/floor/unit links; archive referenced history |
| Listing publication (`BR-MKT-001..013`) | Publish command re-checks source unit, organization, availability, media and public projection | Listing FK to unit; optional partial unique index only after decision | ListingPublished/Unpublished event; search projection via outbox | Publish occupied/unavailable unit; stale index; private-field allow-list |
| Applicant and viewing (`BR-APP-001..010`) | Submit/review/confirm commands enforce identity, scope, transitions and slot conflicts | Same-org FKs, idempotency, optional scheduling exclusion/lock | Status history, reviewer reason, staff-only notes, notification outbox | Duplicate submit; unauthorized review; viewing conflict; approval without tenancy |
| Tenant identity/link (`BR-TEN-001..009`) | Link use case verifies contact control and organization context | Optional unique (organization_id,user_id) if approved; same-org FKs | Link audit and tenant invitation event | Link by name rejected; duplicate candidate; cross-org tenant profile denied |
| Tenancy and occupancy (`BR-LEASE-001..015`) | Activate/move-out commands re-read guards and own transaction | Valid date check; daterange exclusion only after policy approval; organization FKs | TenancyActivated/Ended; availability/listing/billing outbox | Concurrent overlap; open-ended date; same-day handover per approved convention |
| Agreement evidence (`BR-AGR-001..006`) | Execution command verifies all required signatures/evidence | Unique agreement version; restrictive FK; immutability for executed version | AgreementExecuted audit/event; private document access audit | Upload != execute; executed edit/delete rejected; new version preserves old |
| Rent version and invoice snapshot (`BR-BILL-001..012`) | Schedule/invoice use cases calculate with decimal-safe domain policy | Non-overlap exclusion for schedule versions; unique invoice billing key and numbering | RentScheduleVersionActivated, InvoiceIssued, outbox delivery | Concurrent schedule overlap; duplicate billing worker; issued invoice mutation denied |
| Payment allocation (`BR-PAY-001..009`) | Allocation command calculates available and collectible balances | Parent-row locks/conditional update; payment/invoice same-org and currency integrity | PaymentAllocated and balanced journal event | Partial, split, overpayment, two allocations race |
| Online provider capture (`BR-ONPAY-001..012`) | Provider adapter + verified webhook/status use case; no browser authority | Unique provider/account/event and provider/account/payment identity; idempotency | PaymentCaptured audit/event; durable inbox/outbox | Invalid signature; duplicate/out-of-order webhook; unknown result; DB failure after capture |
| Offline collection (`BR-OFFPAY-001..006`) | Permissioned record and confirmation use cases | One canonical pending/confirmed mapping; no allocation unless confirmed | Actor/approver audit; receipt only after confirmation | Unconfirmed payment allocation denied; duplicate reference; maker-checker policy |
| Refund (`BR-REF-001..009`) | Refund use case reserves amount, provider call outside transaction and reconciles unknown | Unique scoped key; lock payment and reserve in-flight amount; provider ID uniqueness | RefundSucceeded and compensating journal; immutable original payment | Two simultaneous refunds; timeout; success+local failure; duplicate command |
| Deposit (`BR-DEP-001..006`) | Deposit settlement calculates from movement facts and approval policy | Lock deposit parent; movement/reversal same deposit/org; positive amounts | Deposit settlement audit/event and liability journal | Deduction/refund > held balance; double reversal; partial settlement |
| Ledger (`BR-ACC-001..008`) | Accounting posting command validates accounts and dimensions | Deferred balance check/controlled posting procedure; immutable posted entries; unique source identity | JournalPosted/Reversed plus reconciliation evidence | Unbalanced per currency; duplicate posting; edit/delete after post |
| Expenses/maintenance (`BR-EXP-001..005`, `BR-MNT-001..007`) | Module use cases validate property and actor scope; maintenance status command controls transitions | Same-org property/unit/category/member FKs; bounded values | Expense audit; MaintenanceAssigned/Resolved events | Cross-org attachment; unit/property mismatch; tenant sees staff-only notes |
| Notifications/jobs (`BR-NOT-001..008`) | Outbox dispatcher/worker owns delivery; delivery never owns business success | Unique outbox/inbox/dedup key; bounded attempts and lease/retry model | Delivery state and operational metrics | Duplicate delivery; provider failure; crash before/after ack |
| SaaS entitlements (`BR-SUB-001..005`) | Server-side entitlement guard before every metered/protected action | Unique active subscription/entitlement scope according to approved plan policy | Plan change audit and subscription events | Client bypass; downgrade with excess inventory; grace expiry |
| Audit/retention (`BR-AUD-001..008`) | Sensitive use cases emit audit; data lifecycle orchestrates exports/erasure/holds | Append-only permissions; retention manifests/tombstones; restrictive FKs | Immutable evidence, export/download audit, processor deletion evidence | Audit tamper; unauthorized export; held record deletion denied |
| Idempotency/concurrency (`BR-CON-001..008`) | Shared command middleware plus domain use-case policies | Unique keys, locks, serializable/retry strategy where justified | Stable request/correlation/causation IDs | Same key same payload; different payload conflict; race tests |

Database constraints cannot express every business policy. Cross-row balances, actor permissions, external provider facts and multi-module workflows still require application transactions and reconciliation. Conversely, application validation cannot replace unique/composite/exclusion constraints where simultaneous requests may race.

---

## 34. Canonical end-to-end business workflows

These workflows define business ordering. The detailed line-by-line algorithms live in API-BUSINESS-LOGIC.md; exact routes live in API-ROUTES.md.

### 34.1 Registration to workspace

1. Validate required name, email, mobile and password.
2. Normalize email and phone before uniqueness checks.
3. Apply abuse/rate limits without revealing account existence.
4. Create pending account/registration and purpose-bound phone challenge atomically.
5. Persist the OTP delivery job/outbox before commit.
6. Deliver SMS asynchronously; retain delivery-unknown when provider outcome is ambiguous.
7. Verify phone challenge once, then activate account under the approved email-verification policy.
8. Create workspace only for an eligible active user.
9. Create organization, owner membership, owner designation, audit and outbox in one transaction.
10. Return server-issued workspace context; the browser cannot manufacture membership.

### 34.2 Property and listing publication

1. Create property and independently rentable units under one organization.
2. Normalize unit numbers and validate building/floor relationship.
3. Upload media through authorized upload intent and verification.
4. Create listing draft from approved unit facts; do not copy private contact/document fields.
5. Revalidate organization/unit/availability/media on publish command.
6. Change listing state and write audit/outbox atomically.
7. Index asynchronously; search failure does not unpublish a committed listing.
8. Detail and application commands recheck canonical source facts.

### 34.3 Applicant conversion and tenancy activation

1. Submit application under approved guest/account and identity policy.
2. Record contact/consent snapshot, state history and idempotency identity.
3. Review with permission and property scope; internal notes stay private.
4. Approve application without reserving or occupying the unit unless a formal hold policy is approved.
5. Explicit conversion creates/links tenant profile and creates tenancy draft.
6. Collect tenancy terms, occupants, agreement evidence and rent schedule.
7. Submit for activation review.
8. Activation rechecks organization, tenant, unit, date interval, agreement and schedule guards.
9. Commit tenancy transition, occupancy fact, history, audit and outbox atomically.
10. Trigger listing and billing updates asynchronously or through an approved same-database orchestrator; never infer activation from application approval.

### 34.4 Billing and invoice

1. Select the rent schedule version effective for the billing period.
2. Calculate in organization timezone and approved calendar policy.
3. Use decimal-safe deterministic rounding.
4. Build immutable invoice item snapshots and a server-generated billing key.
5. Allocate invoice number transactionally.
6. Insert invoice and items exactly once.
7. Commit audit/outbox; delivery is asynchronous.
8. Derive settlement and overdue state from invoice/credit/allocation facts and business date.
9. Apply schedule revisions only to future eligible billing periods.

### 34.5 Online payment

1. Authorize tenant and resolve exact invoice scope.
2. Calculate amount and currency from server-side invoice balance.
3. Persist payment attempt, request hash and idempotency identity.
4. Commit before provider order creation.
5. Call provider outside DB transaction.
6. Treat timeout as unknown; query the same attempt/order before retry.
7. Verify webhook raw body/signature, provider account, event identity, order/payment reference, amount, currency and transition.
8. Finalize payment, allocation, ledger, audit, inbox completion and outbox atomically.
9. Reconcile confirmed funds that cannot be allocated; never discard or force them into a paid invoice.
10. Deliver receipt after commit; notification failure does not reverse capture.

### 34.6 Offline payment

1. Require offline collection permission and organization/property scope.
2. Record method, amount, currency, date, external reference/evidence and submitting actor.
3. Apply the selected maker-checker/immediate-confirmation policy.
4. Do not allocate or recognize as a confirmed collection before confirmation.
5. On confirmation, commit payment confirmation, allocations, ledger, audit and receipt intent atomically.
6. On rejection, retain the pending record and reason without creating confirmed financial effects.
7. Correct confirmed facts through reversal/adjustment, not deletion.

### 34.7 Refund

1. Verify requester permission and approval policy.
2. Lock source payment and calculate refundable amount.
3. Reserve requested/in-flight amount with a stable idempotency key.
4. Commit refund intent before provider request.
5. Submit/fetch provider state outside the transaction.
6. Keep unknown outcome reserved until reconciled.
7. Verify success and post compensation/reversal journal once.
8. Notify and audit after commit.
9. Preserve original payment and all provider evidence.

### 34.8 Deposit settlement

1. Start only through authorized tenancy move-out/settlement workflow.
2. Calculate held value from confirmed deposit movements.
3. Record proposed deductions with reason/evidence and approval when required.
4. Lock deposit aggregate and prevent negative held balance.
5. Record refund/adjustment as a new transaction.
6. Post liability movements to ledger.
7. Preserve dispute and reconciliation exceptions.
8. Close only when all expected deposit obligations are resolved under approved policy.

### 34.9 Maintenance

1. Verify requester is an authorized tenant or workspace actor.
2. Validate property/unit/tenancy coherence and organization scope.
3. Create request and audit/history.
4. Assign only eligible staff with property scope.
5. Use explicit status transitions; internal notes remain staff-only.
6. Change unit operational availability only through a separate authorized command.
7. Deliver notifications asynchronously.

### 34.10 Account and organization closure

1. Authenticate and verify authority for the closure request.
2. Resolve active sessions, memberships, tenancies, unpaid invoices, payment/refund unknown outcomes, held deposits, exports, legal holds and processor copies.
3. Block closure or place it in a review state while mandatory dependencies remain unresolved.
4. Revoke access promptly where policy requires, independent of final data purge.
5. Apply approved retention, deletion or anonymization policy; preserve legally required financial/audit facts.
6. Record tombstones so restore/replication cannot silently resurrect erased data.
7. Notify requester and retain a minimal closure evidence record.

Exact retention periods and legal obligations remain governed by DATA-LIFECYCLE.md and qualified legal review.

---

## 35. API and command invariants

- Every state-changing operation is an explicit command: `publishListing`, `activateTenancy`, `issueInvoice`, `confirmOfflinePayment`, `requestRefund`, `settleDeposit`, and so on.
- Do not accept generic client PATCH payloads that directly set lifecycle status, owner ID, payment confirmation, balance, role grants, organization scope or audit fields.
- Route parameters identify a requested resource; server context and policy determine authority.
- Validate route params, query and body at runtime. Reject unknown/forbidden writable fields instead of silently trusting them.
- The server derives prices, totals, currency, invoice balance, allocations, user/tenant/organization relationships and financial state.
- Use stable API error codes for missing permission, wrong scope, invalid transition, conflict, rate limit, precondition failure and provider outcome unknown.
- Return non-disclosing not-found/forbidden behavior when revealing resource existence would expose another tenant's data.
- Idempotency is required for retried creates and financial/state-changing commands where duplicate execution could create a second business effect.
- A successful HTTP response means the command committed its documented local state. It does not necessarily mean an asynchronous email, search index, provider settlement or bank transfer is complete.

---

## 36. Domain events, audit and side-effect contract

Events are emitted only for committed facts. Commands are requests to perform work; events state that a fact has happened.

| Business fact | Suggested event | Required durable evidence |
|---|---|---|
| Phone verified | `UserPhoneVerified` | Consumed challenge and account verification timestamp |
| Workspace created | `OrganizationCreated` | Organization, owner membership, owner invariant, audit |
| Ownership transferred | `OrganizationOwnershipTransferred` | Transfer record, owner/membership updates, approvals |
| Listing published | `ListingPublished` | Listing state, publication time, audit |
| Application approved | `ApplicationApproved` | Application transition, reviewer and reason |
| Applicant converted | `ApplicationConverted` | Tenant link/profile and conversion result |
| Tenancy activated/ended | `TenancyActivated` / `TenancyEnded` | Tenancy transition, actor, date, history |
| Rent schedule version activated | `RentScheduleVersionActivated` | Version/effective date |
| Invoice issued | `InvoiceIssued` | Immutable invoice/items, billing key, sequence |
| Online payment captured | `PaymentCaptured` | Verified provider evidence and confirmed payment |
| Offline payment confirmed | `OfflinePaymentConfirmed` | Confirmation actor and confirmed payment |
| Payment allocated | `PaymentAllocated` | Allocation and balanced accounting effect |
| Refund succeeded | `RefundSucceeded` | Provider evidence and compensating journal |
| Deposit settled | `SecurityDepositSettled` | Deposit movement history and ledger posting |
| Maintenance assigned/resolved | `MaintenanceAssigned` / `MaintenanceResolved` | Transition history and actor |
| Organization suspended | `OrganizationSuspended` | Status, reason, actor and policy effect |

Event payloads carry stable IDs, version, organization scope where applicable, occurred-at time, correlation/causation IDs and minimum required data. They must not contain OTPs, raw session tokens, credentials, payment instrument data or full identity documents.

For a mutation with durable side effects:
- write the business fact, audit record and outbox event in the same transaction where required;
- publish after commit;
- allow duplicate delivery;
- make consumers idempotent;
- retain retry/dead-letter/replay evidence;
- never roll back the original business fact merely because downstream notification or indexing failed.

---

## 37. Cross-document decision register

Business-rule DEC IDs remain the local product decision register. State-machine SM-DEC IDs identify transition-specific questions; they are not interchangeable identifiers. Resolve the same underlying question once, then update all affected documents.

| Business-rule decision | Related state-machine decision | Primary governing document | Affected domains |
|---|---|---|---|
| DEC-001 email verification | SM-DEC-001 | AUTHENTICATION.md / PRD.md | Registration/workspace |
| DEC-002 guest vs account application | SM-DEC-007 | PRD.md / API-ROUTES.md | Marketplace |
| DEC-003 application fields/documents | SM-DEC-007 | PRD.md / marketplace policy | Applications |
| DEC-004 viewing rules | SM-DEC-008 | STATE-MACHINES.md | Viewing |
| DEC-005 tenancy date boundaries | SM-DEC-009 | BUSINESS-RULES.md / ADR.md | Tenancy/occupancy/database exclusion |
| DEC-006 signing evidence | SM-DEC-011 | AGREEMENT / AUTHENTICATION policy as applicable | Agreements |
| DEC-007 activation prerequisites | SM-DEC-010 | PRD.md / STATE-MACHINES.md | Tenancy |
| DEC-008/009/010 billing calendar and charges | SM-DEC-012 | Billing policy / FINANCIAL-DOMAIN.md | Rent/invoices |
| DEC-011 tax/legal invoice treatment | No direct state-machine ID | Qualified tax/legal review / PRD | Invoices/credit notes |
| DEC-012 allocation/overpayment | SM-DEC-013 | FINANCIAL-DOMAIN.md / PAYMENT-FLOWS.md | Payment allocation |
| DEC-013 offline confirmation | SM-DEC-014 | STATE-MACHINES.md / PAYMENT-FLOWS.md | Offline collection |
| DEC-014 refunds | SM-DEC-015 | PAYMENT-INTEGRATION.md / PAYMENT-RESILIENCE-AND-RECOVERY.md | Refunds |
| DEC-015 deposits | SM-DEC-016 | FINANCIAL-DOMAIN.md | Deposit settlement |
| DEC-016 accounting policy | SM-DEC-018 where period/ledger decisions are covered | Finance/accounting ADR | Ledger |
| DEC-017 online payment launch | Payment production launch gate | PAYMENT-INTEGRATION.md | Production enablement |
| DEC-018 staff roles/custom roles | Role/permission decision log | ROLE-PERMISSIONS-MATRIX.md | Authorization |
| DEC-019 support/break-glass | SM-DEC-020 | ADMIN-GOVERNANCE.md | Platform support |
| DEC-020 retention periods | Data lifecycle decision register | DATA-LIFECYCLE.md | Privacy/closure |
| DEC-021 subscription policy | SM-DEC-019 | SaaS subscription decision log | SaaS billing |
| DEC-022 expense approval/taxability | Expense policy decision log | PRD.md / finance review | Expenses |

A cross-reference does not close a decision. Mark a decision approved only when the product owner/authorized approver has recorded the exact chosen behavior and the affected specifications are updated.

---

## 38. Required test contract by rule family

At minimum, every implementation PR must include relevant tests from this matrix. Tests must use real PostgreSQL for constraints, locking, uniqueness, exclusion, transaction and concurrency behavior.

| Rule family | Positive test | Negative test | Concurrency/failure test |
|---|---|---|---|
| Identity | Required email/mobile registration and valid OTP | Missing contact, invalid OTP, wrong purpose, replay | Two registrations race for same email/phone; delivery timeout |
| Organization | Workspace creates owner membership | Unverified creator or wrong owner context | Concurrent ownership transfer and revocation |
| Platform roles | Explicit platform grant permits intended route | Organization role attempts platform action | Grant revocation races with protected request |
| Inventory | Unit created under valid property | Cross-org building/floor or duplicate normalized number | Two same-property unit creates race |
| Listing | Eligible unit publishes and indexes | Occupied/ineligible unit or private media | Two publish commands for one unit under selected policy |
| Application | Valid application submitted and reviewed | Hidden listing, wrong applicant scope, approval treated as tenancy | Duplicate request and listing becoming unavailable mid-submit |
| Tenant | Verified account links to correct tenant profile | Name-only or wrong-org linking | Two link claims against same profile |
| Tenancy | Valid pending tenancy activates | Missing prerequisite or overlapping date | Two overlapping activations on separate DB sessions |
| Agreement | Required signature evidence executes version | Upload alone sets executed; executed version update | Duplicate signing callback |
| Billing | Effective schedule issues one correct invoice | Invalid period or unsupported tax assumption | Duplicate worker execution/invoice number allocation |
| Payment allocation | Partial then final payment settles correctly | Pending payment allocated or over-allocation | Two allocations race on remaining payment/invoice balance |
| Online payment | Verified capture finalizes once | Invalid signature/amount/currency/account reference | Duplicate/out-of-order webhook; capture followed by DB failure |
| Offline payment | Authorized confirmation allocates once | Unconfirmed payment allocated | Two confirmations or duplicate manual reference |
| Refund | Approved partial refund succeeds | Refund exceeds refundable amount | Concurrent refund reservations and unknown provider outcome |
| Deposit | Valid receipt/deduction/refund sequence | Deduction/refund exceeds held amount | Concurrent settlement movements and duplicate reversal |
| Ledger | Balanced per-currency journal posts | Unbalanced or cross-org entry | Duplicate source posting; attempted edit after posting |
| Expense | Expense recorded with valid scope | Wrong property/category/actor | Competing approval/paid transition |
| Maintenance | Tenant request and staff assignment succeed | Cross-tenant read or staff-only note exposure | Duplicate status command or assignment revoked during action |
| Notifications | Outbox job produces delivery | Private data included in public channel | Worker crash/duplicate delivery/provider outage |
| SaaS entitlements | Within-plan operation succeeds | Client bypasses server quota | Plan downgrade races with new resource creation |
| Audit/privacy | Sensitive action is attributable | Secret or excessive PII logged | Audit write failure and deletion legal hold |
| Idempotency | Same key/payload returns stable result | Same key with different payload conflicts | Simultaneous duplicate command claims |

A passing mock-only unit test does not prove a database invariant. Use separate connections and synchronization barriers for race tests, and inject failure between the external provider action and local finalization.

---

## 39. Business rule change and implementation pull-request checklist

Any PR that changes domain behavior must answer:

- [ ] Which BR IDs are affected?
- [ ] Is the change an invariant, policy default, derived behavior or decision?
- [ ] Is the required product decision approved and recorded?
- [ ] Which state-machine transitions/guards change?
- [ ] Which application use cases own the change?
- [ ] Which routes/DTOs/error codes are affected?
- [ ] Which schema fields, indexes, foreign keys or constraints change?
- [ ] Is a migration/backfill/recovery plan required?
- [ ] Are authorization and organization/property/tenant scopes preserved?
- [ ] Are audit and outbox events updated?
- [ ] Are positive, negative, concurrency and failure tests added?
- [ ] Are payment/ledger and privacy implications reviewed?
- [ ] Are README, roadmap and related source-of-truth links accurate?
- [ ] Does implementation status distinguish planned from tested/deployed?

If two documents conflict, stop the affected implementation, identify the document that owns the decision, propose a consistent resolution, and update every impacted reference in one reviewed change. Never silently choose whichever example is easiest to code.

---

## 40. Business-rule acceptance and implementation readiness

The rulebook is ready for a domain to enter implementation when:
- Every rule in the domain has a stable ID and owner.
- All related product decisions are approved or the affected capability is explicitly deferred.
- Each lifecycle transition has actor, guard, side effect, retry and terminal/correction behavior.
- Each tenant-owned relationship has a same-organization authorization and persistence strategy.
- Financial rules have decimal, currency, idempotency, concurrency, ledger and reconciliation coverage.
- Each external side effect has durable intent and unknown-outcome recovery.
- Each important rule has positive, negative, security and concurrency tests.
- API commands expose the approved business actions without accepting arbitrary state mutation.
- The schema and constraints use the same names and semantics.
- Implementation status is verified from code, migrations and tests—not inferred from documentation.

The document is still a proposed rulebook until the open product decisions are accepted and the corresponding code, migrations and tests are delivered.

