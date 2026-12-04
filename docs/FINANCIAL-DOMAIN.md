# Nestora — Financial Domain and Accounting Specification

**Status:** Expanded target domain contract; accounting policy and statutory treatment require qualified Finance/Accounting approval  
**Product:** Multi-tenant rental property management SaaS with integrated marketplace  
**Initial market:** India · Default currency INR · Default organization timezone Asia/Kolkata  
**Display localization:** See `LOCALIZATION-AND-I18N.md`; user locale never determines source currency, money precision, rounding, tax or due-date semantics.
**Persistence target:** PostgreSQL NUMERIC and Prisma Decimal; immutable source records and double-entry journals  
**Financial domains:** Rental receivables/collections · Security deposits · Property expenses · Nestora SaaS billing (separate)  
**Related specifications:** PRD.md, BUSINESS-RULES.md, STATE-MACHINES.md, DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, DATABASE-MIGRATIONS.md, PAYMENT-FLOWS.md, PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, WEBHOOKS-AND-IDEMPOTENCY.md, API-CONTRACTS.md, AUTHORIZATION.md, AUDIT-LOGGING.md and TESTING.md

> This document defines the financial domain contract and candidate accounting patterns. It does not provide tax, legal, or accounting advice and does not replace review by a qualified Indian accountant/finance owner. Chart of accounts, revenue recognition, GST treatment, invoice/legal numbering, refund treatment, write-offs, period closing and owner reporting basis remain explicit decision gates. The specification is not evidence that a ledger, payment adapter, financial migration or accounting control is implemented.

---

## 1. Purpose and financial scope

Nestora connects rental operations to financial records. The platform must preserve the relationships among tenancy, rent schedules, issued invoices, collections, allocations, refunds, security deposits, property expenses and accounting journals.

The financial domain must answer independently:

1. **What is owed?** Issued invoices, credits, adjustments and outstanding balances.
2. **What money was received?** Confirmed online or authorized offline payment records.
3. **Where was the money applied?** Payment allocations to one or more invoices.
4. **What money was returned or corrected?** Refunds, reversals, credit notes and adjustments.
5. **What money is held for another purpose?** Security-deposit liability and its movements.
6. **What did the property cost?** Expenses, vendor liabilities and payment facts.
7. **Where did money move in the books?** Balanced, immutable journal entries.
8. **What has the payment provider actually settled?** Provider settlement and bank reconciliation, separate from capture.
9. **What does the organization owe Nestora?** Subscription billing, separate from rental money owed by tenants.

A payment is not an invoice. An invoice is not a journal. A gateway capture is not a bank settlement. A security deposit is not rent revenue. A Nestora subscription invoice is not a tenant rent invoice.

### 1.1 In-scope financial capabilities

- Versioned rent schedules and recurring invoice generation.
- Immutable invoice snapshots and credit/adjustment documents.
- Online payment attempts and provider-confirmed collections.
- Offline cash, bank-transfer and owner-collected UPI recording.
- Partial payments and multi-invoice allocations.
- Refund requests and provider refund outcomes.
- Security-deposit receipts, deductions and refunds.
- Property expenses and expense approvals where policy permits.
- Double-entry accounting journals and a chart-of-accounts model.
- Payment-provider settlement and bank reconciliation.
- Financial exception queues and operator workflows.
- Financial reports derived from traceable source facts.
- A future, separately governed Nestora subscription-billing domain.

### 1.2 Out of scope for this document

- Provider-specific SDK calls and webhook signature algorithms; see PAYMENT-INTEGRATION.md.
- Exact gateway retry/backoff values; see PAYMENT-RESILIENCE-AND-RECOVERY.md.
- Final tax/GST rates, statutory invoice format, legal retention periods or accounting advice.
- Final plan names, subscription prices, commissions or SaaS quotas.
- A claim that Nestora holds, pools, escrows or safeguards customer funds in a particular regulated capacity. Product/legal/finance must approve the actual fund-flow and contractual model.

---

## 2. Financial invariants

The following invariants are non-negotiable engineering rules.

### 2.1 Separation of records

- **BR-PAY-001:** Invoice and payment are different financial objects.
- One invoice may receive multiple partial payments.
- One confirmed payment may be allocated across multiple invoices when policy permits.
- A payment attempt records an attempt to collect; it is not proof money was received.
- Refunds are their own lifecycle and retain a reference to the original payment.
- Security deposits are separate liabilities and transactions, not rent revenue.
- Expenses, payment facts and ledger postings remain distinct.
- Gateway capture, provider settlement and bank credit are separate events.
- Rental billing and Nestora subscription billing remain separate domains.

### 2.2 Balance and posting invariants

- Only eligible confirmed payment value can be allocated.
- Active allocations cannot exceed a payment's eligible amount.
- Valid allocations/credits/adjustments cannot exceed an invoice's collectible amount.
- All aggregate limits must be safe under concurrent requests.
- Posted journals contain at least two lines and balance per currency.
- Posted journals and issued invoice snapshots are immutable.
- Corrections use credit notes, allocation reversals, refund records, reversing journals or explicit adjustments.
- Every financial command and journal posting has a stable idempotency identity.
- A successful external capture is never discarded because a local request timed out.
- Unknown outcomes remain visible and are reconciled; they are not silently labeled failed.
- Reconciliation differences become explicit exceptions; they are not overwritten to make reports balance.

### 2.3 Precision and time invariants

- Monetary arithmetic is decimal-safe.
- Every financial amount has an explicit currency.
- Currency scale and rounding are centralized and deterministic.
- Billing calendar dates use the organization timezone/business date policy.
- Persist instants as UTC; do not convert a calendar due date into a different day through UTC timezone conversion.
- Every report states its basis and as-of/cut-off time.

---

## 3. Financial domain boundaries and ownership

| Domain | Owns | Does not own |
|---|---|---|
| Tenancy | Tenancy and occupant lifecycle, tenancy dates, linked unit and tenant | Invoice totals or payment confirmation |
| Billing | Rent schedules, schedule versions, invoices, invoice lines, credit notes and invoice collectible balance | Provider capture or bank settlement |
| Payments | Payment attempts, confirmed payment receipts, allocations, refunds, offline confirmation metadata | Ledger account definitions or tax policy |
| Accounting | Accounts, journals, ledger entries, financial adjustments, posting mappings and period controls | UI payment checkout or provider transport |
| Reconciliation | Provider settlement imports, bank matches, exception records and resolution evidence | Rewriting original payment facts |
| Deposits | Deposit expectation and append-oriented receipt/deduction/refund history | Treating deposits as rental income |
| Expenses | Expense records, categories, attachments and approval workflow | Assuming every expense is paid when recorded |
| SaaS billing | Nestora subscription plans, entitlements, subscription invoices/payments | Tenant rent invoices/payments |

### 3.1 Module authority

A domain may read another domain through a supported query contract but must not directly mutate another module's owned tables. The coordinating application use case owns cross-domain orchestration.

Examples:
- Billing issues an invoice from an active rent schedule and tenancy state.
- Payments records verified collection and coordinates permitted invoice allocation.
- Accounting posts journals from committed financial source events.
- Reconciliation identifies missing/mismatched facts and invokes approved correction use cases.
- Notifications consume committed outbox events; they never change financial truth.

---

## 4. Money representation and calculation contract

### 4.1 Storage

The proposed PostgreSQL representation is \`NUMERIC(19,4)\` for monetary amounts, with \`CHAR(3)\` currency. The schema is a proposed baseline; confirm actual precision and supported currency scale with Finance before migration.

Rules:
- Do not use \`REAL\`, \`DOUBLE PRECISION\` or JavaScript \`number\` as the authoritative persisted/calculation type for money.
- Use Prisma \`Decimal\` or a decimal library in application code.
- Parse API money from a decimal string or integer minor-unit representation according to API-CONTRACTS.md.
- Never convert an untrusted decimal string to JavaScript floating point before validating and calculating.
- Reject NaN, Infinity, exponent formats not supported by the contract, negative values where prohibited, and excessive precision.
- Normalize and validate the ISO currency code against the supported-currency policy.
- Never infer currency from the user's locale or browser.
- A property, organization, invoice, payment and ledger entry must agree on currency unless a documented currency-conversion workflow exists.

### 4.2 Currency scale and provider units

INR is the initial default; it must not be hardcoded throughout business logic.

A currency metadata rule must define:
- ISO currency code;
- supported decimal/minor-unit scale;
- provider-specific amount unit;
- rounding mode and rounding boundary;
- whether fractional values are permitted for a given domain operation.

Razorpay amount conversion belongs inside its adapter. For INR, provider amount is represented in paise; conversion must use integer/decimal-safe operations and must reject an amount that cannot be represented exactly under the approved rule.

Do not assume every future currency uses two decimal places.

### 4.3 Rounding

Centralize functions for:
- line amount calculation;
- subtotal/tax/discount calculation;
- invoice total;
- allocation and remaining balance;
- refund remaining balance;
- settlement fees;
- deposit deduction and refund;
- report aggregation.

The implementation must specify:
- intermediate precision;
- final rounding precision;
- rounding mode (for example half-up, half-even, or another accountant-approved convention);
- whether rounding occurs per line, tax component, invoice or settlement batch;
- treatment of negative credit/reversal values;
- behavior for currency conversion, if ever introduced.

No screen, API route, provider adapter, worker or spreadsheet export may independently implement a different rounding convention.

### 4.4 TypeScript boundary example

~~~ts
import { z } from "zod";

export const CurrencyCodeSchema = z.string().regex(/^[A-Z]{3}$/);

export const MoneyInputSchema = z.object({
  amount: z.string().regex(/^(0|[1-9]\\d*)(\\.\\d+)?$/),
  currency: CurrencyCodeSchema,
});

export type MoneyInput = z.infer<typeof MoneyInputSchema>;

// The parsed string must be converted with the selected decimal library.
// Do not call Number(input.amount) for authoritative arithmetic.
~~~

This example validates syntax only. Runtime currency support, scale, positive/zero rules and decimal precision must be applied by the domain money factory.

---

## 5. Calendar dates, billing periods and time

- Persist instants (provider event time, received_at, posted_at) as UTC timestamps.
- Persist rental/billing calendar dates (period start/end, issue date, due date, incurred date, transaction date) as PostgreSQL DATE.
- Use the organization's validated IANA timezone for billing schedules and business-day calculations.
- Do not shift an invoice due date because a DATE was converted through UTC midnight.
- Define billing period boundaries consistently, preferably inclusive start and exclusive end for interval calculations.
- Define the organization business date calculation in one shared domain service.
- Late worker execution must still generate the intended period once, not a period based on the server's current date.
- A change to timezone must not silently rewrite already-issued invoice dates or historical transaction dates.

**Decision required:** billing day 29/30/31 fallback, month-end policy, billing run local time, due-date offset, weekends/holidays, proration, first/last month and missed-period recovery. The default proposal of last calendar day when a billing day does not exist requires product approval.

---

## 6. Rent schedules and billing source

A rent schedule is the source for future invoice generation, not a mutable template for rewriting issued invoices.

### 6.1 Schedule and version rules

- Schedule belongs to a tenancy and organization.
- Every schedule version has effective dates and amount/currency.
- Only one version may govern a billing date under the approved effective-date policy.
- A newly approved version affects future periods from its effective boundary.
- Prior versions remain available for audit and invoice explanation.
- Issued invoices retain the exact schedule version and line calculation snapshot used.
- Worker retry or duplicate scheduler execution cannot create a second invoice for the same billing identity.

### 6.2 Invoice generation identity

The idempotency key must represent the domain identity, not the worker execution ID.

Candidate identity:
\`organization + tenancy + invoice type + billing period + schedule/version policy\`

The database schema proposes a unique billing identity using an explicit billing key/constraint strategy. Final uniqueness must handle nullable periods and special one-off invoices without relying on SQL NULL behavior accidentally.

### 6.3 Billing edge cases

Before implementation, decide:
- month-end billing day;
- first/last partial month;
- mid-period rent revision;
- rent-free periods and advance rent;
- additional recurring charges;
- invoice generation time and due-date rule;
- late fee and grace period;
- tenancy notice/termination during a billing period;
- future schedule cancellation;
- payment received before invoice issue;
- duplicate or delayed billing jobs.

Do not issue a rent invoice for a tenancy that has not reached the required active state unless an approved advance/deposit/booking model explicitly allows it.

---

## 7. Invoice lifecycle and immutable document contract

### 7.1 Invoice is a document, not a balance counter

An invoice records the claim issued to a tenant for a defined billable period or charge. Its persisted document lifecycle is distinct from its derived settlement state.

Proposed document states:
- \`draft\`
- \`issued\`
- \`voided\`
- \`credited\` only under the selected full-credit representation; partial credits remain represented by credit notes/credit amounts.

Do not persist \`paid\`, \`partially_paid\` or \`overdue\` as competing invoice document states when those can be derived from the financial source records.

### 7.2 Invoice snapshot

An issued invoice preserves:
- organization and tenancy identity;
- tenant/billing-party snapshot needed for the document;
- invoice number and approved numbering series;
- invoice type;
- billing period;
- issue date and due date;
- currency;
- line number, description and source reference;
- quantity, unit amount, subtotal, tax, discount and line total;
- aggregate subtotal, tax, discount and total;
- applicable tax/legal fields only after accountant approval;
- creator, issued timestamp and supporting audit evidence.

After issue:
- Do not edit line descriptions/amounts to match a later schedule.
- Do not change currency or due date silently.
- Do not delete/recreate the invoice to hide a correction.
- Use a credit note, adjustment or void process allowed by the approved accounting policy.
- A correction must preserve reference to the original invoice.

### 7.3 Invoice number allocation

Invoice numbering must be:
- unique within the approved organization/series/fiscal period scope;
- allocated transactionally under a database lock/sequence mechanism;
- resilient to concurrent issue requests;
- traceable to the creator and issue timestamp;
- non-reused after an issued/voided number according to the approved legal policy.

**Decision required:** numbering series, fiscal-year boundaries, prefix, cancellation/void number treatment and statutory invoice requirements.

### 7.4 Credit notes and adjustments

A credit note is a separate immutable correction document referencing an issued invoice. It must include reason, currency, amount, lines, issue date, actor and linked ledger posting.

A financial adjustment is a controlled non-invoice correction record where the approved domain model requires one. Avoid an unrestricted polymorphic \`source_type/source_id\` design where strong referential integrity is required; use typed relations or dedicated records for critical sources.

**Decision required:** whether full/partial credits use a dedicated credit-note document, how tax is reversed, whether write-offs are modeled as credit notes or a separate receivable adjustment, and who can approve.

---

## 8. Invoice balance and settlement projection

### 8.1 Conceptual balance formula

For an issued invoice at an as-of point:

\`collectible = issued_total - valid_credit_notes - approved_receivable_adjustments\`

\`outstanding = collectible - active_valid_allocations\`

The exact treatment of write-offs, tenant credit balances, unapplied collections, disputed amounts and refunds must be separately approved. The formula must not double-count a refund that has already caused an allocation reversal or credit document.

### 8.2 Derived states

- **unpaid:** outstanding equals collectible amount and is greater than zero;
- **partially paid:** valid allocations reduce but do not settle outstanding amount;
- **paid:** outstanding equals zero under the defined precision;
- **overdue:** due date has passed under organization business-date rules and outstanding is positive;
- **credited/voided:** determined by invoice document/credit lifecycle, not by the settlement projection alone.

A fully allocated invoice can become financially unsettled again only through an approved correction such as allocation reversal, credit/refund policy or chargeback handling. Do not let a payment refund automatically mutate invoice state without a domain decision.

### 8.3 Projection safety

An optional \`invoice_balance_projection\` is a cache/read model only:
- rebuild from invoice totals, credit notes, valid allocations, reversals and approved adjustments;
- include an as-of/version marker;
- update atomically with source events or asynchronously with explicit freshness;
- reconcile against source records;
- never be the only source for financial decisions.

Before allocation/refund, recompute the authoritative balance inside the transaction.

---

## 9. Payment domain: attempt versus receipt

### 9.1 Payment attempt

A payment attempt records the payer's intent to pay an invoice or amount through a payment channel/provider. It includes the stable idempotency key, request fingerprint, amount/currency, actor/payer context, invoice intent, provider account, provider order/payment references and normalized attempt state.

A payment attempt:
- is persisted before an external provider call;
- is not a confirmed payment;
- must use one stable attempt identity through timeout/retry/reconciliation;
- cannot be created with client-authoritative amount/currency;
- cannot settle an invoice until successful finalization creates/links a confirmed payment and valid allocation.

### 9.2 Confirmed payment

A payment is the canonical financial receipt record. It is created/confirmed only by:
- verified gateway evidence and a successful local finalization transaction; or
- an authorized manual/offline confirmation workflow under the selected offline policy.

It records amount, currency, method/source, received time, payer/tenant relationship, provider/account/payment reference where applicable, recorded-by and confirmed-by identities, and correction/reversal relationship.

### 9.3 Provider and settlement facts are separate

- Provider order: checkout/order entity at the gateway.
- Provider payment/capture: external money-collection fact.
- Nestora payment: internal canonical record after verification.
- Payment allocation: application of received money to invoice(s).
- Gateway settlement: provider's transfer/settlement statement.
- Bank credit: actual bank statement evidence.
- Refund: external/internal return-of-funds lifecycle.

No single \`status\` column should attempt to model all these dimensions.

---

## 10. Online collection lifecycle

Online collection is defined in detail in PAYMENT-INTEGRATION.md and PAYMENT-RESILIENCE-AND-RECOVERY.md. Financial-domain rules:

1. Validate tenant identity and authorized tenancy/invoice relationship.
2. Calculate eligible outstanding amount on the server.
3. Persist payment attempt, request hash and idempotency identity.
4. Call provider outside the database transaction.
5. Store provider order reference or explicit unknown outcome.
6. Expose only safe checkout configuration to the browser.
7. Accept provider events only after raw-body signature verification.
8. Deduplicate by provider account and provider event ID.
9. Validate merchant account, provider order/payment reference, amount and currency.
10. Reconcile ambiguous or out-of-order events with authoritative provider lookup.
11. Finalize payment and allocation transactionally.
12. Post required journal(s) idempotently.
13. Commit audit/outbox events with the financial state.
14. Queue receipt/notification independently.
15. Reconcile captured payments to provider settlement and bank evidence.

A browser redirect, frontend SDK callback or client-submitted success flag is never proof of collection.

### 10.1 Attempt status vocabulary

Use exact canonical persisted values from DATABASE-SCHEMA.md:
- \`created\`
- \`order_requested\`
- \`order_created\`
- \`provider_order_outcome_unknown\`
- \`checkout_pending\`
- \`payment_outcome_unknown\`
- \`awaiting_reconciliation\`
- \`review_required\`
- \`succeeded\`
- \`failed\`
- \`cancelled\`
- \`expired\`

The value \`succeeded\` means provider collection is verified and local financial finalization committed. Settlement may still be pending.

### 10.2 Ambiguous outcomes

- A timeout is unknown, not failure.
- Do not create a second charge because a browser tab closed.
- Keep the same attempt/provider identity for status lookup and safe retry.
- A late success after a local failure/cancellation/expiry must be recorded and routed to recovery.
- If invoice balance was consumed concurrently, preserve funds as unapplied/review-required under an approved model; never over-allocate.
- A receipt failure must not undo payment success.

---

## 11. Offline collections

Offline payment is an owner/staff-entered record of money received outside the Nestora gateway flow. Examples may include cash, bank transfer or owner-collected UPI. It must not be described as gateway-verified.

Required attributes:
- organization/property/tenancy/invoice scope;
- payment amount and currency;
- method and source;
- received date/time;
- recording actor;
- confirming actor where confirmation is separate;
- external reference where available;
- evidence attachment only where policy requires it;
- reason/notes with sensitive data minimized;
- idempotency/duplicate-reference protection;
- allocation, audit and ledger effects.

### 11.1 Confirmation policy

ADR-020 fixes the persistence model: every manual collection first creates a separate `offline_payment_submissions` record; it never creates a pending `payments` row. An authorized confirmer creates the canonical `payments` row only after verification. The default maker-checker policy denies submitter self-confirmation. Primary Owner exception, confirmer roles, amount thresholds, second approval, evidence standards, cash custody and correction rules remain Product/Finance/Security decisions. No pending submission has payment, allocation, receipt or journal effect. See `OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md`.

### 11.2 Duplicate and correction behavior

- Same idempotency key/payload returns original record.
- Same external reference with a materially different amount/tenant/date must produce a conflict/review warning.
- Similar amount/date alone is not proof of duplicate.
- A mistaken entry must be reversed/corrected with actor, reason, reference and journal treatment.
- Do not delete a confirmed offline payment to repair an invoice balance.
- Cash handling, receipt numbering and cash-account custody policy require Finance approval.

---

## 12. Payment allocation

### 12.1 Relationship

- One invoice can receive multiple active allocations from different payments.
- One payment can fund multiple invoices if approved.
- An allocation links one confirmed payment to one invoice for a positive amount and currency.
- Payment and invoice must belong to the same organization unless a future, explicitly approved cross-entity model exists.
- Payment and invoice currency must match. No implicit FX conversion.

### 12.2 Allocation eligibility

Only confirmed, eligible, not-fully-refunded payment value can be allocated. Pending, unknown, failed or unverified amounts cannot settle an invoice.

The application must calculate within one transaction:
- payment's remaining eligible amount;
- invoice's current collectible/outstanding amount;
- in-flight/unknown refund or reversal effects under approved policy;
- existing allocations and reversals;
- concurrency/version state.

### 12.3 Concurrency

A prior SELECT is not protection against two allocations racing.

Use a defined strategy such as:
- lock payment and invoice aggregate rows in stable order;
- recompute sums under transaction isolation;
- enforce database uniqueness/check constraints for row-local identities;
- commit allocation, projection/audit/outbox/journal effects atomically;
- retry only safe deadlock/serialization errors under the same idempotency identity.

### 12.4 Allocation reversal

Posted allocation is immutable. Correction creates:
- a reversal record/reference to the original allocation;
- reason, actor and timestamp;
- a replacement allocation if appropriate;
- corresponding ledger reversal/reallocation journals;
- audit and outbox records.

**Decision required:** default allocation priority, user-selected split, oldest-due-first policy, treatment of advance rent and unapplied credit, and whether payment can be held unallocated.

---

## 13. Refunds and financial compensation

### 13.1 Refund is not delete/rollback

A refund returns funds and has its own request, approval, provider and accounting lifecycle. It does not erase the original payment or silently change an invoice.

Required fields include:
- original confirmed payment;
- organization and payer;
- amount/currency;
- reason and evidence where required;
- requester and approver;
- stable idempotency key/request fingerprint;
- provider refund reference;
- status and timestamps;
- linked allocation reversals/credit decisions;
- posted journal reference and audit event.

### 13.2 Refund cap

Cumulative successful refunds must not exceed refundable captured value after prior successful refunds, chargebacks/reversals and policy-defined exclusions.

Pending/unknown refunds must be accounted for in available-refund calculation according to an approved reservation policy, to prevent concurrent requests from exceeding the cap.

Lock or serialize the original payment aggregate while creating refund intent. Enforce identity/uniqueness in PostgreSQL.

### 13.3 Refund status model

Use the canonical \`refund_status\` values:
- \`requested\`
- \`pending_approval\`
- \`provider_submission_pending\`
- \`submitted\`
- \`outcome_unknown\`
- \`succeeded\`
- \`failed\`
- \`rejected\`
- \`review_required\`

Provider acceptance is not equivalent to refund completion. A timeout remains unknown until the same refund identity is queried/reconciled. Do not create a second provider refund with a new key just because the first response was lost.

### 13.4 Refund vs invoice correction

These questions must remain distinct:
- Was money returned?
- Was the original invoice amount legally/financially reduced?
- Was an allocation reversed?
- Does the tenant still owe an amount?
- Is there a tenant credit/unapplied amount?

A refund does not automatically issue a credit note or reopen an invoice. The policy depends on why funds are returned and the governing accounting treatment.

**Decision required:** full/partial refund, overpayment, duplicate charge, tenancy cancellation, deposit refund, invoice dispute, late refund, refund approval thresholds and chargeback treatment.

---

## 14. Security deposits

A security deposit is money held/owed as a liability under the applicable legal/contractual arrangement. It must not be recognized as rent revenue merely because the owner received the funds.

### 14.1 Deposit records

The proposed model separates:
- \`security_deposits\`: expectation/aggregate linked to tenancy and currency;
- \`deposit_transactions\`: append-oriented receipts, deductions, refunds, adjustments and reversals;
- payment reference where the deposit receipt came through an actual payment;
- approval/evidence/actor metadata.

### 14.2 Deposit amount dimensions

Track separately:
- expected amount;
- received amount;
- held amount;
- approved deductions;
- refunded amount;
- unresolved/disputed amount;
- remaining refundable/settlement balance.

Do not use one mutable amount field to overwrite the transaction history.

### 14.3 Receipt and posting

Candidate liability accounting at receipt:
- Debit the actual receiving asset/clearing account.
- Credit the tenant security-deposit liability account.

If received through a payment gateway, first record the appropriate gateway clearing asset; settlement to bank is separate. The exact chart/account mapping requires Finance approval.

### 14.4 Deductions

A deduction requires:
- tenancy and deposit reference;
- amount/currency;
- reason and category;
- evidence where approved policy requires;
- actor and separate approver if required;
- timestamp;
- tenant notification/dispute reference where applicable;
- journal posting linked to the relevant expense/claim or approved account mapping.

Never silently reduce the original deposit receipt. A deduction is a new movement, subject to held-balance and approval limits.

### 14.5 Refunds and disputes

- A partial/full refund is a separate deposit transaction and payment-outflow/refund record as appropriate.
- Total deductions plus refunds cannot exceed the held balance.
- Concurrent refund/deduction requests must be serialized.
- Move-out does not automatically forfeit or refund the deposit.
- Disputed deductions remain visible and are not finalized by changing the original receipt.

**Decision required:** settlement deadline, inspection process, evidence, dispute window, allowable deductions, interest treatment, refund recipient and legal obligations.

---

## 15. Expenses and vendor liabilities

Expense records describe costs incurred by an organization/property; they do not automatically prove that a vendor was paid.

### 15.1 Expense attributes

- organization and optional property/unit;
- category;
- description;
- vendor/payee name where appropriate;
- amount/currency;
- incurred date;
- due date if payable;
- paid date and payment reference where settled;
- status and approval metadata;
- attachments/evidence in private storage;
- actor, approver and audit history.

The database model should enforce that any linked property, unit and category belong to the same organization. If unit is supplied, it must belong to the supplied property.

### 15.2 Expense lifecycle

The proposed expense status values are:
- \`draft\`
- \`submitted\`
- \`approved\`
- \`rejected\`
- \`paid\`
- \`voided\`
- \`reversed\`

An expense's incurred/approved/paid dimensions must not be inferred from one timestamp. The actual transition rules and maker-checker thresholds require product/finance approval.

### 15.3 Candidate accounting flow

Where an expense is incurred on credit:
- Debit the approved expense or asset account.
- Credit accounts payable/vendor liability.

When payment is made:
- Debit accounts payable/vendor liability.
- Credit bank/cash/payment clearing.

For an immediately paid expense, the posting may debit the expense/asset and credit the asset/payment account in one journal. Capitalization, tax input credit and depreciation treatment require accountant approval; do not classify every purchase as an immediate expense.

### 15.4 Tenant-chargeable expenses

Do not automatically add a property expense to a tenant invoice. Chargeability needs:
- contractual/legal basis;
- approved category and calculation;
- tenancy/occupant attribution;
- evidence and authorization;
- invoice/credit note path;
- dispute and correction policy.

---

## 16. Double-entry ledger architecture

### 16.1 Operational subledger and general ledger

Operational records answer product questions: invoice status, payment attempt state, refund state, deposit balance and expense approval.

The accounting ledger records debits and credits. It is a separate immutable representation generated from approved source events.

Do not:
- derive the entire ledger from mutable invoice/payment status columns;
- allow arbitrary manual journal edits;
- let reports post entries;
- let a payment webhook write directly to ledger without the payment finalization use case;
- treat a dashboard balance as authoritative.

### 16.2 Proposed ledger model

The current schema proposal has:
- \`accounts\`: organization-scoped account code/name/type/currency/system status;
- \`ledger_transactions\`: organization, source type/reference, transaction date, description, status, idempotency key, posted timestamp, reversal reference and actor;
- \`ledger_entries\`: organization, journal, account, debit/credit side, positive amount, currency and optional property/tenancy dimensions.

The source/reference design must provide a unique, documented idempotency identity. Use typed source relations for critical referential integrity where necessary; a polymorphic ID alone cannot prove that the source exists.

### 16.3 Posting invariants

For every posted journal:
- at least two entries;
- each amount strictly greater than zero;
- one currency per balanced grouping unless explicit multi-currency accounting is designed;
- total debits equal total credits exactly at the defined storage precision;
- every account belongs to the same organization;
- journal, account, property and tenancy references are organization-consistent;
- source event and idempotency identity are present;
- posted entries and journal lines are immutable;
- reversal references an original journal and has an explicit reason;
- posting occurs atomically with the source-domain event/outbox where required.

A deferred constraint trigger or controlled posting procedure may be needed for commit-time cross-row balance validation. An ordinary row CHECK cannot guarantee that journal lines balance.

### 16.4 Draft, posted and reversed

Proposed \`ledger_transaction_status\`:
- \`draft\`
- \`posted\`
- \`reversed\`

Draft journals may be edited/deleted only under restricted permissions and before posting. Posted journals cannot be edited/deleted by ordinary application code. A correction creates a new journal linked to the original. A reversal itself is immutable after posting.

### 16.5 Chart of accounts

Accounts should have stable codes and types, be organization-scoped, and support:
- assets;
- liabilities;
- equity;
- income;
- expenses.

Candidate account families (illustrative only):
- bank/cash;
- payment gateway clearing;
- tenant accounts receivable;
- tenant unapplied funds/credit liability, if approved;
- security-deposit liability;
- accounts payable;
- rental income;
- late/other charge income, if approved;
- maintenance/property expense;
- gateway/merchant fees;
- tax receivable/payable accounts only after accountant approval;
- owner capital/draw/distribution only if required by the chosen reporting model.

Do not seed a final chart of accounts or report account names before the accounting owner approves the chart, reporting basis, entity model and account mappings.

---

## 17. Candidate journal examples (illustrative, not final accounting advice)

These examples explain double-entry mechanics. They are not authority for revenue recognition, tax, owner accounting, statutory reporting or the final Nestora chart of accounts. Finance must approve the account mappings and recognition timing before implementation.

### 17.1 Invoice issued under an approved accrual receivable policy

| Account | Debit | Credit |
|---|---:|---:|
| Tenant accounts receivable | Invoice collectible amount | — |
| Rental income / approved revenue account | — | Invoice collectible amount |

Tax components, discounts, advance rent and deferred revenue may require separate accounts. Do not use this template until the recognition basis and tax treatment are approved.

### 17.2 Gateway capture confirmed

| Account | Debit | Credit |
|---|---:|---:|
| Payment gateway clearing | Captured gross amount | — |
| Tenant accounts receivable | — | Allocated/settled receivable amount |

If part of the capture is unapplied, the credit-side account mapping for that amount must follow an approved unapplied-funds/tenant-credit model. Do not force the full amount against receivable when it exceeds the invoice balance.

### 17.3 Gateway settlement received

Assume gross capture \(G\), fee \(F\), fee tax \(T\), and net bank credit \(N\), with \(G = F + T + N\), where each term is validated against the provider settlement evidence.

| Account | Debit | Credit |
|---|---:|---:|
| Bank | N | — |
| Gateway/merchant fee expense | F | — |
| Recoverable tax on fee (only if approved) | T | — |
| Payment gateway clearing | — | G |

If tax is not recoverable or the provider's fee structure differs, use the approved account mapping. Never force the journal to balance by changing the captured payment amount.

### 17.4 Owner-direct offline collection

| Account | Debit | Credit |
|---|---:|---:|
| Actual cash/bank/UPI clearing asset | Confirmed amount | — |
| Tenant accounts receivable | — | Allocated amount |

Cash custody, deposit-to-bank and direct UPI evidence have separate reconciliation requirements.

### 17.5 Security-deposit receipt

| Account | Debit | Credit |
|---|---:|---:|
| Cash/bank/payment clearing asset | Received amount | — |
| Tenant security-deposit liability | — | Received amount |

Deposit receipt is not rental income.

### 17.6 Deposit refund

| Account | Debit | Credit |
|---|---:|---:|
| Tenant security-deposit liability | Approved refund amount | — |
| Bank/payment clearing asset | — | Refunded amount |

Any deduction requires its own approved accounting entry and evidence.

### 17.7 Expense incurred on credit and paid later

At recognition (subject to policy):

| Account | Debit | Credit |
|---|---:|---:|
| Approved expense/asset account | Amount | — |
| Accounts payable/vendor liability | — | Amount |

When paid:

| Account | Debit | Credit |
|---|---:|---:|
| Accounts payable/vendor liability | Amount | — |
| Bank/cash | — | Amount |

### 17.8 Refund of rent collection

There is no universal posting that is correct for every refund reason. The entry depends on whether the refund:
- returns an overpayment/unapplied tenant credit;
- reverses a mistaken allocation;
- follows a credit note that reduces the invoice;
- refunds a valid previously recognized receipt;
- follows a chargeback/dispute;
- is an operational adjustment unrelated to invoice entitlement.

The chosen path must define source records, allocation reversal, invoice/credit-note effect, liability/receivable treatment, provider clearing/bank movement and journal references. Do not copy a generic "debit refund expense, credit bank" entry into all cases.

### 17.9 Journal balance assertion

For each posted journal and currency:

\`sum(debits) = sum(credits)\`

Use decimal values at the canonical scale. Test exact equality after normalization; do not compare floating-point approximations.

---

## 18. Refund, chargeback and reversal accounting

- Original payment record remains present.
- Refund is linked to the original payment and provider refund identity.
- Allocation reversals are explicit and linked to the original allocation.
- The invoice's collectible amount and tenant credit balance follow an approved credit/refund policy.
- Journal correction references the original journal.
- Refund provider status is independent of payment status.
- Chargeback/dispute is not the same as a customer-requested refund; track distinct evidence/status/fees.
- A bank/provider reversal after prior settlement must create explicit reconciliation and accounting treatment.
- A failed refund does not imply that the original payment failed.
- A successful refund does not automatically void an invoice.

**Decision required:** chargeback account mapping, fee responsibility, dispute process, tenant balance behavior, write-off, refund reason taxonomy and whether partial/multiple reversals are permitted.

---

## 19. Gateway settlement and reconciliation

### 19.1 Settlement is distinct from collection

A verified capture proves provider collection according to the provider's evidence. It does not prove funds reached the organization's bank account.

Track:
- provider account/merchant identity;
- provider settlement batch/ID;
- settlement period and currency;
- gross payment amount;
- fees and tax on fees where applicable;
- net settlement;
- actual settlement timestamp;
- bank reference/statement match;
- individual payment/refund references;
- mismatch/exception status.

### 19.2 Reconciliation layers

| Reconciliation | Compare | Expected result |
|---|---|---|
| Attempt/order | Nestora attempt vs provider order | Correct order/amount/currency/reference |
| Order/payment | Provider order vs provider capture | Correct and unique collection |
| Provider/Nestora | Provider capture vs internal payment | One matching canonical payment |
| Payment/allocation | Confirmed payment vs valid allocations | No over-allocation; unapplied amount explicit |
| Payment/ledger | Payment fact vs journal | Exactly one intended posting |
| Refund/provider | Refund request vs provider refund | Correct amount/state/reference |
| Settlement | Provider settlement vs bank credit | Gross/fee/net bridge explained |
| Deposit | Deposit movements vs held liability | Balance matches receipts/deductions/refunds |
| Expense | Expense record vs payable/payment/journal | Incurred vs paid state reconciles |

### 19.3 Exception lifecycle

A reconciliation exception should contain:
- source provider/account/period;
- affected internal record references;
- mismatch category;
- expected and observed amount/currency where safe;
- first/last detected time;
- owner/assignee;
- status and review notes;
- resolution action and approver;
- linked correction/refund/reversal journal;
- audit and evidence references.

Unmatched funds remain visible. They must not be hidden, written off, force-allocated or deleted to clear a report.

### 19.4 Reconciliation automation

Safe automation may:
- deduplicate/reprocess an event;
- attach a verified provider reference to an existing attempt;
- retry an idempotent local finalization;
- create an exception case;
- report a matched settlement.

It must not autonomously:
- delete/rewrite posted financial records;
- invent provider success;
- over-allocate funds;
- issue an unapproved refund;
- silently write off a mismatch;
- alter captured amount to equal settlement net.

---

## 20. Security and authorization for financial actions

Every financial operation requires both an authenticated actor and resource-specific authorization.

Examples (exact permission keys are owned by ROLE-PERMISSIONS-MATRIX.md and API-ROUTES.md):
- view invoice/payment for a specific organization/tenant;
- issue/void invoice;
- record/confirm offline payment;
- create/approve refund;
- post/adjust journal;
- view financial reports;
- reconcile settlement;
- approve expense/deposit deduction;
- perform period close/reopen;
- execute subscription billing.

Rules:
- Tenant can view/pay only invoices associated with their verified tenant/tenancy relationship.
- Organization staff require active membership, permission and property/resource scope.
- Accountant access does not imply property/maintenance permission.
- Manager access does not imply unrestricted finance/refund/journal permission.
- Platform Finance access is a separate platform security plane; it does not create organization membership.
- Support access does not imply finance action rights.
- Worker uses a workload identity and job-specific authority, not a user ID copied from an event.
- Sensitive refunds, journal adjustments and deposit deductions may require step-up and maker-checker approval.
- Approval must bind to amount, currency, original payment/invoice/deposit, reason and operation version. A changed payload requires renewed approval.

All high-risk actions require audit events as specified in AUDIT-LOGGING.md.

---

## 21. Transaction boundaries and concurrency

### 21.1 Transaction patterns

Use short PostgreSQL transactions for local financial consistency:
- issue invoice + invoice lines + number allocation + audit/outbox;
- confirm payment + create payment + allocation(s) + journal(s) + audit/outbox;
- reverse allocation + replacement allocation + journal correction + audit/outbox;
- confirm refund + refund record update + allocation/credit effects + journal + audit/outbox;
- deposit receipt/deduction/refund + balance enforcement + journal + audit/outbox;
- approve/post expense + relevant journal + audit/outbox.

Never hold an open transaction while calling:
- payment provider;
- bank/reporting provider;
- SMS/email provider;
- object storage;
- Redis/network queue;
- external tax/accounting service.

Persist intent, commit, call external service, persist result in a new short transaction, and reconcile ambiguous outcomes.

### 21.2 Locking and isolation

For operations with aggregate limits:
- lock the parent aggregate rows in a stable documented order;
- recompute the source balance inside the transaction;
- include pending/unknown operations where the policy reserves capacity;
- enforce unique/idempotency constraints at the database boundary;
- use optimistic version checks or serializable isolation only where appropriate and tested;
- retry deadlocks/serialization failures only around the database-only idempotent unit;
- bound attempts and emit telemetry.

Do not rely on a SELECT-before-INSERT check for invoice uniqueness, payment deduplication, refund cap or journal idempotency.

### 21.3 Critical concurrency cases

- Two workers generate the same invoice.
- Two payments allocate against the last outstanding invoice balance.
- Two refunds consume the same refundable payment balance.
- Payment and refund finalization race.
- Deposit deduction and refund race.
- Owner/manual confirmation races with online gateway capture.
- Two settlement imports process the same provider batch.
- Webhook and reconciliation worker finalize the same payment simultaneously.
- A journal posting is retried after commit acknowledgement is lost.

Each must have a database-enforced identity/limit strategy and a PostgreSQL two-connection test.

---

## 22. Financial idempotency and event contract

Stable idempotency scopes are required for:
- invoice generation by tenancy/type/period;
- invoice issue and number allocation;
- payment attempt creation;
- provider order creation;
- provider event ingestion;
- payment finalization;
- payment allocation;
- offline collection record/confirmation;
- refund request/provider refund;
- deposit movement;
- expense posting;
- journal posting/reversal;
- settlement import/reconciliation batch;
- notification/receipt event.

Same key plus same semantic payload returns the original result. Same key with materially different payload is a conflict.

Where a business mutation must produce a downstream operation, insert the outbox event in the same transaction. Events should include stable event ID, schema version, aggregate ID/version, minimal payload, occurred-at time and correlation/causation IDs.

Workers assume at-least-once delivery. PostgreSQL uniqueness and idempotent application use cases provide durable duplicate protection.

---

## 23. Reporting and financial read models

Reports must state their meaning, source and cutoff.

Candidate reports:
- issued rent receivables by due date/status;
- collections by received date, method, property and tenancy;
- allocation and unapplied funds report;
- online gateway capture vs settlement reconciliation;
- refund and chargeback report;
- security deposit liability and movement report;
- property expense by incurred/paid date and category;
- tenant statement of account;
- organization cash/bank/gateway clearing balances;
- aging receivables;
- accounting journal/trial balance where approved;
- Nestora subscription billing report, separate from rental reporting.

Rules:
- A dashboard projection is not a ledger.
- Distinguish invoice issue date, billing period, due date, payment received date, settlement date and expense incurred/paid date.
- Define whether reports use accrual/cash basis and whether values are gross/net/tax-inclusive.
- Reconciliation and source exports must be reproducible for a defined as-of date.
- Do not mix subscription revenue with landlord rental collections.
- Protect every report with tenant/organization/platform access rules.
- Exported data must be audited and must not contain unrelated tenant information.

**Decision required:** cash/accrual basis, owner-level reporting, fiscal year, aging buckets, tax-inclusive presentation and financial close policy.

Detailed operational and accounting report definitions, date-basis metadata, as-of snapshots, export controls and metric test oracles are in [REPORTING-AND-ANALYTICS.md](REPORTING-AND-ANALYTICS.md). This document remains authoritative for the financial calculation and journal rules used by those reports. A report must call the canonical finance calculation rather than reimplement invoice balance, allocation, refund or deposit formulas.

---

## 24. Data retention, correction and audit

- Preserve issued invoices, payment receipts, allocations, refund requests, provider events, settlement records, posted journals and deposit movements according to approved legal/accounting retention.
- Do not hard-delete posted financial facts through application cascades.
- Account closure may revoke login access or anonymize selected personal fields, but legally/financially required records may need minimized identity references.
- Retain the source/correlation reference needed to trace external provider activity.
- Redact credentials and unnecessary personal information from logs and provider payload storage.
- Every sensitive financial read/action is permission-controlled and audited where specified.
- Every manual correction records actor, reason, before/after references and approval.
- Legal holds suspend conflicting deletion until released by an authorized process.
- Backup restore must replay required deletion/hold tombstones and reconcile external financial events before reopening service.

Exact retention periods are not invented here; legal, privacy and accounting owners must approve them in DATA-LIFECYCLE.md and related policies.

---

## 25. SaaS subscription billing boundary

Nestora subscription revenue is a distinct financial domain.

Separate:
- subscription plan and version;
- entitlement and usage period;
- subscription lifecycle;
- subscription invoice/credit note;
- subscription payment/refund;
- subscription ledger/account mapping;
- platform finance permissions and reporting.

Do not reuse tenant rent invoice/payment records without a separately approved model. Do not let an owner plan downgrade delete rental properties, tenants, historical invoices or financial records. Enforce entitlement changes server-side and use approved grace/read-only policy.

The PRD leaves final plan names, prices, quotas, commission and monetization undecided. No plan/pricing seed or payment logic may invent those values.

**Decision required:** plan catalog, prices/currency, billing cadence, trials, quotas, proration, usage measurement, grace, cancellation, suspension, refund and tax treatment.

The detailed subscription product, entitlement, checkout, renewal, refund, platform accounting and release contract is maintained in [SAAS-SUBSCRIPTIONS.md](SAAS-SUBSCRIPTIONS.md). This document remains authoritative for the overall financial domain, monetary invariants, journal policy and accounting decision gates.

---

## 26. Product, finance and accounting decision register

The following are implementation blockers for the affected financial behavior. A technical example is not approval.

| Decision | Affected capability | Required owner |
|---|---|---|
| Chart of accounts and account codes | All journal posting | Finance/accountant |
| Cash vs accrual reporting and revenue recognition | Invoice issue and income reports | Accountant |
| Fiscal-year and invoice numbering policy | Invoice issue and statutory documents | Finance/legal |
| GST/tax applicability, classification and invoice display | Invoice/expense/fee posting | Qualified accountant/tax advisor |
| Tax rounding and recoverable gateway-fee tax | Gateway settlement | Accountant |
| Proration and month-end billing day | Rent schedule/invoice generation | Product/Finance |
| Due-date, grace and late fee policy | Receivables | Product/Finance/legal |
| Allocation priority and split-payment behavior | Payment allocation | Product/Finance |
| Unapplied funds/tenant credit model | Overpayment and duplicate capture | Product/Finance |
| Offline confirmation and maker-checker thresholds | Manual collections | Product/Finance/security |
| Refund eligibility/approval thresholds | Refund and chargeback | Finance/product |
| Refund effects on allocation/invoice balance | Refund accounting | Finance/accountant |
| Deposit deductions/dispute/deadline | Deposit settlement | Product/legal/finance |
| Expense approval/capitalization/reimbursement | Expense module | Finance/product |
| Bank/cash custody and reconciliation | Offline collections | Finance/operations |
| Period close, reopen and write-off | Ledger/reporting | Accountant |
| Owner statements and payout/fund-flow model | Reporting/settlement | Legal/Finance |
| SaaS plan/pricing/entitlement | Subscription billing | Product/Finance |
| Retention and legal holds | Financial record lifecycle | Legal/privacy/accounting |

Each decision record should include selected policy, alternatives, examples, user impact, accounting/tax implications, data/API changes, migration consequence, effective date and affected documents.

---

## 27. Financial test contract

Tests must use decimal-safe values, isolated PostgreSQL and deterministic fake/sandbox provider adapters.

### 27.1 Money and invoice tests

- Decimal parsing rejects unsupported precision and malformed input.
- Line/subtotal/tax/discount/total calculations use the approved rounding convention.
- Currency mismatch is rejected.
- Issued invoice and line snapshots cannot be edited.
- Concurrent invoice generation creates one invoice for the same billing identity.
- Concurrent numbering produces unique numbers.
- Credit note/adjustment changes collectible balance without mutating the original invoice.
- Due/overdue calculation uses organization business date.

### 27.2 Payment and allocation tests

- Unknown/pending payment cannot settle an invoice.
- Confirmed payment can be allocated only within eligible amount.
- Multiple partial payments settle invoice correctly.
- One payment can be split only under approved policy.
- Concurrent allocation cannot over-allocate payment or invoice.
- Duplicate idempotency request returns original operation.
- Same key/different payload returns conflict.
- Provider capture and settlement remain separately represented.
- Late success after expiry/cancellation enters recovery rather than being dropped.
- Receipt failure does not change collection status.

### 27.3 Refund tests

- Refund references an original payment.
- Cumulative refund cap is concurrency-safe.
- Pending/unknown refunds reserve capacity according to policy.
- Duplicate refund command does not create a second provider refund.
- Provider timeout is outcome-unknown.
- Provider success/local commit failure is recoverable from durable evidence.
- Refund completion does not automatically void invoice.
- Reversal/credit-note paths preserve original payment and journal history.

### 27.4 Deposit and expense tests

- Deposit receipt posts to liability, not rent revenue.
- Deductions/refunds cannot exceed held amount under concurrency.
- Deposit dispute/rejection does not delete prior movements.
- Expense incurred date is distinct from paid date.
- Unauthorized user cannot approve/post expense.
- Tenant-chargeable expense cannot be invoiced without approved basis.

### 27.5 Ledger and reconciliation tests

- Posted journal has at least two positive lines.
- Debits equal credits per currency exactly.
- Cross-organization account/journal/property/tenancy references fail.
- Posted journal and entries cannot be edited/deleted through ordinary paths.
- Reversal references original journal and is idempotent.
- Duplicate posting creates one journal.
- Settlement gross/fee/tax/net equations reconcile to provider evidence.
- Unmatched provider/bank row creates visible exception.
- Reconciliation never rewrites capture amount or silently deletes records.

### 27.6 Security and tenant-isolation tests

- Tenant cannot read another tenant's invoice/payment/deposit statement.
- Organization A cannot access Organization B financial records by ID substitution.
- Manager cannot invoke finance-only operations without permission/scope.
- Platform finance grant does not imply arbitrary tenant PII access or organization membership.
- Support access cannot issue refund or journal adjustment by default.
- Exports are scoped and audited.
- Worker workload identity cannot accept a forged user/organization identifier from an untrusted payload.

See TESTING.md for fixture factories, parallel test isolation and CI tiers.

---

## 28. Implementation acceptance and release gates

Do not activate live financial write paths until the applicable gates pass.

### Domain readiness
- [ ] Product/Finance approves blocking policies in Section 26.
- [ ] Invoice, payment, allocation, refund, deposit and expense records are separate.
- [ ] Money/currency/rounding implementation is centralized.
- [ ] State transitions match STATE-MACHINES.md.
- [ ] Business rules and permissions are mapped to use cases.

### Data integrity
- [ ] Final Prisma models align with DATABASE-SCHEMA.md.
- [ ] Composite foreign keys and unique/idempotency constraints are migrated and tested.
- [ ] Allocation/refund/deposit concurrency tests pass on PostgreSQL.
- [ ] Ledger posting validates balance per currency at commit.
- [ ] Posted financial records and issued invoice snapshots are immutable.

### Payment safety
- [ ] Provider adapter is verified with sandbox evidence.
- [ ] Raw-body signature verification and webhook inbox work.
- [ ] Duplicate/out-of-order/late events are safe.
- [ ] Unknown outcomes reconcile using the same attempt/refund identity.
- [ ] No duplicate charge/refund can be created by retry.
- [ ] Captured but unapplied funds have an approved representation and operator process.
- [ ] Settlement reconciliation is independent of webhook processing.

### Accounting and operations
- [ ] Chart of accounts and candidate journal mappings are approved by Finance.
- [ ] Test journals balance and source events are idempotent.
- [ ] Gateway fees/tax, bank settlement and offline cash evidence reconcile.
- [ ] Deposit liability is tracked independently.
- [ ] Refund, chargeback, credit-note and reversal runbooks exist.
- [ ] Logs/audit records are attributable and redacted.
- [ ] Backup/restore and post-restore financial reconciliation are rehearsed.
- [ ] Financial exception queues have owner, age, alert and resolution path.

### Live release
- [ ] Production provider credentials/account and webhook endpoint are verified.
- [ ] Test/live keys and merchant accounts are isolated.
- [ ] Finance/security/engineering approvals are recorded.
- [ ] Monitoring and incident runbooks are ready.
- [ ] Production-readiness checklist is signed off.
- [ ] Exact commit, migration version, provider mode and test evidence are recorded.

---

## 29. Change control and related documents

Any change to money representation, invoice snapshot, payment identity, allocation order, refund policy, deposit movement, chart of accounts, journal mapping, reconciliation, subscription billing or retention requires review by the owning product/finance/security roles.

Update together:
- BUSINESS-RULES.md for invariants and policy;
- STATE-MACHINES.md for allowed transitions;
- DATABASE-SCHEMA.md and DATABASE-CONSTRAINTS.md for persistence;
- DATABASE-MIGRATIONS.md for rollout/recovery;
- API-ROUTES.md and API-CONTRACTS.md for external behavior;
- PAYMENT-FLOWS.md and PAYMENT-INTEGRATION.md for provider sequences;
- PAYMENT-RESILIENCE-AND-RECOVERY.md and WEBHOOKS-AND-IDEMPOTENCY.md for failure handling;
- AUDIT-LOGGING.md and DATA-LIFECYCLE.md for evidence/retention;
- TESTING.md for correctness and concurrency proof;
- IMPLEMENTATION-ROADMAP.md for milestone evidence.

This document owns financial domain concepts, invariants, accounting boundaries and open finance decisions. Provider-specific transport belongs in the payment integration specification; database field definitions belong in the schema; product policies belong in the PRD/business rules. Resolve conflicts at the owning source rather than inventing a second interpretation.
