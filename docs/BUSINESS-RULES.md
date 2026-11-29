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
- **BR-ID-005 — Normalize email safely.** Trim and apply documented normalization. Do not globally remove plus-tags or dots based on one email provider's behavior.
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

**Decision required:** Is email verification mandatory in addition to phone OTP? Must both be verified before workspace creation?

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

**Decision required:** Immediate owner confirmation vs second confirmer above a threshold vs pending verification by default.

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
| DEC-013 | Offline payment confirmation/approval threshold? | Offline collection |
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
