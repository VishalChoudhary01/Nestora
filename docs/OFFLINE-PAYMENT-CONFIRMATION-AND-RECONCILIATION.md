# Nestora — Offline Payment Confirmation and Reconciliation

**Decision reference:** ADR-020  
**Status:** Accepted technical persistence baseline; Product/Finance policy ratification remains required before launch  
**Decision date:** 30 November 2026  
**Applies to:** Owner-direct cash, bank transfer and owner-collected UPI records in an organization workspace  
**Canonical dependencies:** BUSINESS-RULES.md, STATE-MACHINES.md, DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, FINANCIAL-DOMAIN.md, PAYMENT-FLOWS.md, PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md, API-ROUTES.md, API-CONTRACTS.md, API-BUSINESS-LOGIC.md, ROLE-PERMISSIONS-MATRIX.md, AUTHORIZATION.md, AUDIT-LOGGING.md

> This is a proposed target architecture and operating control. It does not claim that an offline payment feature, bank integration, cash custody process, receipt service or accounting ledger is implemented. It does not make a customer-supplied screenshot equivalent to verified funds.

---

## 1. Decision summary

**Select Option B: separate offline payment submission, then create the canonical payment only after confirmation.**

- A person with explicit organization/property-scoped permission records an offline receipt submission.
- The submission is stored in \`offline_payment_submissions\` with status \`pending_confirmation\`.
- The submission is not a \`payments\` row.
- It cannot be allocated, settle an invoice, appear as a confirmed collection, generate a payment receipt or post a collection journal while pending.
- An authorized confirmer verifies the evidence and confirms or rejects the submission.
- Confirmation creates exactly one canonical \`payments\` row with \`status = confirmed\`, references the submission, and commits approved allocations, ledger entries, audit and outbox intent in the same database transaction.
- Rejection preserves the submission and reason; it creates no payment, allocation, collection journal or payment receipt.
- Reversal after confirmation acts on the canonical payment and its accounting facts. It does not rewrite the submission to imply that the original confirmation never happened.

**Rejected alternative:** Option A, where a pending \`payments\` row and separate confirmation row both represent the same not-yet-confirmed collection. This creates a second mutable status source on a financial record that is defined as a confirmed receipt.

## 2. Why Option B

The business vocabulary defines a payment as a confirmed record of money received or a verified provider capture. A pending manual assertion does not meet that definition.

Option B preserves the distinction:

| Question | Offline submission | Confirmed payment |
|---|---|---|
| What does it mean? | Someone reports/records a possible owner-direct receipt | The organization accepts the receipt as verified under policy |
| Is money confirmed? | No | Yes |
| Can it allocate to an invoice? | No | Yes, under allocation rules |
| Can it settle an invoice? | No | Only to the extent of valid allocations |
| Can it post a collection journal? | No | Yes, under approved accounting mapping |
| Can it generate a payment receipt? | No | Yes, after confirmation |
| Can it be rejected? | Yes, with reason and history | No; a confirmed payment is corrected by reversal/adjustment |
| Does it count as gateway-verified? | No | No, unless provider evidence independently establishes a gateway capture |

This model removes the conditional \`payment_status.pending_confirmation\` value and the optional \`offline_payment_confirmations\` row. There is one pending state machine and one confirmed financial receipt model.

## 3. Scope and exclusions

### 3.1 Included

- Cash received directly by an owner or authorized organization representative.
- Bank transfer credited directly to an owner-controlled/approved receiving account.
- UPI paid directly to an owner-controlled/approved UPI handle/account.
- Authorized staff entry of an owner-direct receipt.
- Separate confirmation, rejection and audit history.
- Payment creation and downstream financial effects only after confirmation.
- Duplicate reference warnings, method-specific verification and reconciliation exceptions.
- Corrections through confirmed-payment reversal/adjustment.

### 3.2 Excluded or separately gated

- Nestora receiving, pooling, holding, routing, splitting, netting or settling third-party funds.
- A Nestora-controlled escrow or virtual account.
- Automatic bank statement ingestion/open-banking integration.
- Provider-verified UPI or gateway checkout (that remains the online gateway flow).
- Tenant-submitted screenshots being treated as proof of collection.
- Cash custody, cash drawer and physical cash handover policy until Finance approves it.
- Automated allocation of overpayments/unapplied funds until the separate Financial Domain decision is approved.
- Deposit receipt workflows that have not been mapped to the deposit ledger/liability contract.
- Any payment role or self-confirmation threshold not approved in the permission decision register.

This decision describes recordkeeping for owner-direct collection. It does not authorize a regulated funds flow or replace the live-payment legal approval gate.

## 4. Actors and responsibilities

| Actor | May submit? | May confirm? | Restrictions |
|---|---:|---:|---|
| Primary Owner | Yes, with permission | Only if a workspace policy explicitly enables owner self-confirmation | Step-up authentication, evidence/reason and audit when self-confirm is enabled |
| Accountant | If explicitly granted | If explicitly granted as confirmer | No implied refund, reversal or unrestricted ledger-posting power |
| Manager | Only if explicitly granted and scope permits | Only if separately granted | Manager title alone never grants payment confirmation |
| Operations Staff | Only if explicitly granted and property-scoped | No by default | Cannot self-elevate or confirm by possessing a record permission |
| Tenant | No in organization staff route | No | May provide information through an approved channel; that does not create a confirmed payment |
| Platform Finance Operations | No owner workspace authority by default | No owner payment authority by default | Platform SaaS finance access is separate from owner rent records |
| Background worker | No | No human confirmation | May process a committed confirmation outbox event idempotently |

**Permission separation:**
- \`payment.record_offline\` permits submission only.
- \`payment.confirm\` permits confirmation/rejection only under allowed scope and policy.
- \`payment.read\` permits read projections; it does not permit confirmation.
- \`payment.allocate\` permits separate allocation/reallocation commands where policy allows.
- \`payment.reverse\` permits a separate reversal command under approval policy.

A member with \`payment.record_offline\` does not acquire \`payment.confirm\` merely because they created the submission. Role assignments, scope and approver ceilings remain governed by ROLE-PERMISSIONS-MATRIX.md.

## 5. Maker-checker policy baseline

The technical model always records a pending submission first. The confirmation policy is independent from that storage choice.

**Default security posture:**
1. A staff member who submits a record cannot confirm the same submission.
2. A different, currently authorized member with \`payment.confirm\` must verify and decide.
3. A Primary Owner self-confirmation exception may be enabled only by an explicit Product/Finance decision; it is not inferred from the owner role.
4. Where owner self-confirm is approved, require fresh step-up authentication, a method-specific verification attestation, a reason/evidence reference and an explicit \`self_confirmed\` audit fact.
5. Do not invent monetary thresholds. Amount bands, Manager rights, Accountant rights, sole-owner fallback and dual-approval limits remain Product/Finance decisions.
6. A role or permission change after submission is rechecked when confirmation occurs; the permissions held at submission do not reserve future authority.
7. High-risk or unusual duplicate/reference exceptions can be routed for a second approval regardless of any ordinary threshold.

### 5.1 Policy configuration

Store or reference an immutable policy version containing:
- eligible submitting roles and property scope;
- eligible confirming roles and approval ceiling;
- whether Primary Owner self-confirmation is enabled;
- whether second approval is required by amount, method, risk or exception;
- method-specific evidence requirements;
- duplicate-reference exception procedure;
- cash custody/receipt process;
- permitted received-date backdating and approval;
- allocation behavior and unapplied-funds policy;
- step-up authentication requirement; and
- effective-from time, approver and audit reference.

Never store executable role rules in an unvalidated free-form JSON blob. Use a versioned, validated policy contract; exact storage form is selected during implementation.

## 6. Method-specific evidence

Evidence proves a human verification process; evidence metadata does not itself prove funds.

### 6.1 Cash

Required facts:
- amount and currency;
- date/time cash was physically received;
- person who physically received it, if different from submitter;
- person entering the submission;
- receipt/reference number if the approved cash process issues one;
- confirmation method and verifier;
- approved cash handover/deposit/ledger reference where that policy requires it.

A receipt note or signed acknowledgement may support the record. The confirmer must follow the approved cash custody policy. Never treat an unverified note or an invoice printout as proof that cash changed hands.

### 6.2 Bank transfer

Required facts where available:
- transfer/UTR/reference;
- receiving-account alias/key (not credentials);
- transfer date and bank value date, separately where material;
- amount/currency;
- payer/tenant association;
- bank statement/transaction evidence or an authorized receiver's verification reference.

Verification must be against the actual receiving-account transaction/statement or approved bank-source evidence. A tenant screenshot, SMS alert or typed UTR by itself is a claim and may be supporting evidence, but is not independent bank verification.

### 6.3 Owner-collected UPI

Required facts where available:
- UPI transaction reference/RRN;
- approved receiving UPI/account alias;
- amount/currency and transaction time;
- payer/tenant association;
- receiving bank/UPI app transaction evidence checked by the receiver.

Verify the actual credit in the receiving account/merchant app or approved statement evidence. A screenshot alone is not authoritative. Never ask for, store or log a UPI PIN, OTP, card credential or payer login secret.

### 6.4 Evidence security

- Store evidence in approved private finance evidence storage, not a public listing-media namespace.
- Keep object key, checksum, source, uploader, verifier and access metadata.
- Validate file signature, size, malware scan and authorization before preview/download.
- Never accept a client-supplied permanent storage key or public URL.
- If evidence upload is not enabled, store the external bank/receipt reference and a necessary minimal verification note; do not fake an attachment record.
- Signed URLs are short-lived and never copied into audit logs, notification payloads or analytics.
- Retention and legal hold follow FINANCIAL-DOMAIN, FILE-STORAGE and DATA-LIFECYCLE policies.

## 7. Submission data contract

### 7.1 Canonical table

Use \`offline_payment_submissions\` as the only pending record.

Minimum fields:
- \`id UUID PK\`, \`organization_id UUID NOT NULL\`;
- \`payer_tenant_profile_id UUID NULL\`, \`tenancy_id UUID NULL\`;
- \`property_id UUID NULL\` where the collection is property-scoped;
- \`amount NUMERIC(19,4) NOT NULL\`, \`currency CHAR(3) NOT NULL\`;
- \`method payment_method NOT NULL\`, limited to approved offline methods;
- \`source payment_source NOT NULL\`, expected to identify owner-direct collection;
- \`status offline_submission_status NOT NULL\`;
- \`received_at TIMESTAMPTZ(3) NOT NULL\` (asserted receipt time);
- \`recorded_at TIMESTAMPTZ(3) NOT NULL\` (server insertion instant);
- \`submitted_by_member_id UUID NOT NULL\`;
- \`received_by_member_id UUID NULL\`;
- \`confirmed_by_member_id UUID NULL\`, \`confirmed_at TIMESTAMPTZ(3) NULL\`;
- \`rejected_by_member_id UUID NULL\`, \`rejected_at TIMESTAMPTZ(3) NULL\`;
- \`rejection_reason_key VARCHAR(80) NULL\`, \`rejection_note TEXT NULL\`;
- \`external_reference VARCHAR(180) NULL\`, \`normalized_reference VARCHAR(180) NULL\`;
- \`receiving_account_key VARCHAR(100) NULL\` (safe alias/identifier, never account credentials);
- \`evidence_storage_key TEXT NULL\`, \`evidence_checksum_sha256 CHAR(64) NULL\`;
- \`verification_method_key VARCHAR(80) NULL\`, \`verification_reference VARCHAR(180) NULL\`;
- \`self_confirmed BOOLEAN NOT NULL DEFAULT false\`;
- \`policy_version VARCHAR(80) NOT NULL\`;
- \`idempotency_key_hash CHAR(64) NOT NULL\`, \`request_hash CHAR(64) NOT NULL\`;
- \`created_at\`, \`updated_at\`, \`version INTEGER NOT NULL DEFAULT 1\`.

Exact FKs, nullable semantics and indexes are finalized in DATABASE-SCHEMA.md and DATABASE-CONSTRAINTS.md.

### 7.2 Submission lifecycle values

\`offline_submission_status\` contains:
- \`pending_confirmation\`;
- \`confirmed\`;
- \`rejected\`; and
- \`cancelled\` only when an authorized cancellation policy is implemented.

Do not add \`reversed\` to this enum. A confirmed submission remains a true historical submission even if the resulting payment is later reversed. Read the linked payment to determine its current financial state.

### 7.3 Confirmed payment link

The \`payments\` table receives \`offline_payment_submission_id UUID NULL\` for offline-originated confirmed payments. Enforce:
- same organization;
- one payment per submission at most;
- required source/method consistency;
- payment status begins at \`confirmed\`;
- \`recorded_by_member_id\` and \`confirmed_by_member_id\` are copied from the accepted submission for provenance;
- provider identity fields remain null for owner-direct manual collections unless a distinct provider capture is actually proven.

A successful submission has exactly one canonical payment row. A pending/rejected/cancelled submission has none.

## 8. Allocation intent and invoice balance

- A submission may identify the relevant tenancy/invoice context and proposed allocation plan.
- Proposed allocation is not a \`payment_allocations\` row and has no balance effect.
- Recompute invoice balances and currency at confirmation; never trust the client’s earlier balance.
- Confirmed payment creation and actual allocation are separate concepts even when committed in one transaction.
- An allocation must not exceed the confirmed payment amount or the invoice’s current collectible balance.
- If invoice balance changed after submission, do not silently over-allocate or allocate the same receipt twice.
- The approved unapplied-funds/tenant-credit/suspense model must determine the handling of excess or unallocatable value. Until that decision exists, block automatic overpayment/unapplied posting and send the item to Finance review; do not fabricate a ledger account.
- A confirmed receipt that cannot be allocated is still a confirmed receipt if actual funds were verified. It must be represented in the approved unapplied-funds accounting workflow, not relabeled as rejected merely because an invoice is no longer collectible.

## 9. Confirmation transaction

The confirm command must recheck:
- organization membership and active status;
- property/resource scope;
- exact \`payment.confirm\` permission and approval ceiling;
- maker-checker/self-confirm policy version;
- current submission status and version;
- payment method and required verification evidence;
- duplicate references and any open investigation flag;
- payer/tenant/tenancy/invoice relationship;
- amount and currency;
- allocation availability and approved unapplied-funds handling;
- idempotency key and request fingerprint; and
- account/organization/payment hold or suspension restrictions.

In one database transaction:
1. Lock the submission row (\`SELECT … FOR UPDATE\`) or use a compare-and-swap version guard.
2. Require \`status = pending_confirmation\`; repeated identical confirmation returns the original committed outcome.
3. Verify that the confirming actor is authorized under the policy version.
4. Recheck reference duplication and resolve or escalate exceptions.
5. Insert one \`payments\` row with \`status = confirmed\` and unique \`offline_payment_submission_id\`.
6. Create only approved payment allocations after rechecking invoice balance/currency and concurrency.
7. Create balanced ledger journal entries under the approved chart and unapplied-funds policy.
8. Update submission status/confirmation actor/time/self-confirmed marker.
9. Append immutable submission/payment events and audit records.
10. Insert receipt/notification outbox intent only after the confirmed payment and receipt facts exist.
11. Persist the idempotent command result and commit.

If any mandatory database write fails, the transaction rolls back: no payment, no allocation, no journal, no receipt intent and the submission remains pending. Retry with the same idempotency identity. Never call a bank, UPI or external notification provider while holding the database transaction open.

## 10. Rejection transaction

An authorized confirmer rejects only a pending submission:
- require a stable rejection reason;
- add concise internal note/evidence reference where needed;
- set \`status = rejected\`, rejected actor and timestamp;
- append a rejection event and audit record;
- notify the submitting workflow only through the approved outbox; and
- create no \`payments\` row, allocation, collection journal or payment receipt.

A rejection does not assert that the real-world transfer did not occur. It means the submission failed Nestora’s acceptance/verification criteria. If actual funds later become verifiable, create a new linked submission with a reference to the prior rejected submission under the correction procedure; do not mutate the rejected row to rewrite history.

## 11. Reversal after confirmation

A confirmed offline payment uses the same canonical payment reversal/adjustment model as other confirmed receipts:
- original payment and allocation history remain immutable;
- reversal command requires \`payment.reverse\`, reason and approved actor/approver policy;
- reverse or replace allocations through explicit allocation reversal;
- post a balanced compensating journal;
- preserve original submission status as \`confirmed\`;
- payment status becomes \`reversed\` only when the reversal is committed according to the payment state machine;
- no hard delete of payment, submission, receipt, journal or audit evidence.

A correction to a typo in a reference does not automatically mean the receipt should be reversed. Classify the difference and use an audited correction path. Never rewrite the actual amount/date/actor after a receipt has been confirmed without a controlled adjustment/reversal.

## 12. Duplicate and reference controls

- Idempotency protects API retries; it does not prove a real-world payment is unique.
- Compare normalized reference within organization, method and receiving-account scope when available.
- Exact bank/UPI reference collision is a hard review/conflict signal, not an instruction to auto-merge records.
- For cash, use an approved receipt/reference sequence or custody log; amount/date similarity alone is only a warning.
- Store raw reference only where necessary and protect it as financial data.
- Preserve duplicate investigation outcome, reviewer, reason and linked original submission.
- Do not silently suppress a second actual transfer if two genuine transactions share a similar amount/date.
- A duplicate override requires a separate authorized reason and audit evidence.

## 13. Method-specific verification matrix

| Method | Minimum verification before confirmation | What is not sufficient alone |
|---|---|---|
| Cash | Receiver attestation plus approved receipt/cash custody evidence and verifier policy | Free-text note or invoice print |
| Bank transfer | Actual credit/statement row or approved receiving-account verification; amount/currency/reference match | Tenant-entered UTR or screenshot alone |
| Owner-collected UPI | Actual recipient-side UPI/bank transaction evidence and reference match | Payer screenshot or typed reference alone |

Finance must approve the exact accepted evidence, who can attest, and any exception. This matrix is a safety baseline; it does not replace bank/provider/accounting procedures.

## 14. Reconciliation and exception workflow

Daily or policy-scheduled reconciliation must compare:
- pending submissions aging by received date and organization/property;
- confirmed submissions with exactly one linked payment;
- confirmed payments with required allocations/explicit unapplied status and journal;
- rejected/cancelled submissions that have no payment row;
- payments linked to multiple submissions (must be impossible);
- submissions linked to no payment despite confirmed status (exception);
- payment rows with owner-direct source but no submission provenance (exception unless an approved migration/manual adjustment path);
- duplicate external references;
- evidence missing, unreadable or mismatched;
- bank/cash records not matched to invoices or deposits;
- confirmed amounts that differ from evidence;
- receipt outbox failures; and
- reversal/adjustment records with no original source.

Each exception has owner, amount/currency, original source IDs, reason, next action, due review and approval evidence. Never auto-delete, auto-reject, rewrite or fabricate a payment to make a reconciliation report balance.

## 15. Receipt semantics and customer display

- Pending submission display: “Awaiting verification” or an approved equivalent; never “Paid”.
- Rejected submission display: “Not confirmed” with a safe reason/action; do not claim the external funds were never received.
- Confirmed payment receipt is generated only after the canonical payment and required financial transaction commit.
- Receipt identifies the actual receiving entity/owner and describes the payment as owner-direct/manual; it must not imply Nestora gateway capture or Nestora custody.
- A receipt is a record of accepted payment, not an invoice, tax invoice, settlement statement or legal proof beyond its approved meaning.
- If payment allocation is partial, show amount received and amount allocated separately; invoice outstanding balance remains authoritative.
- Receipt failure never changes confirmed payment status. Retry notification independently.

## 16. Audit events and observability

Required events:
- \`offline_submission_created\`;
- \`offline_submission_duplicate_flagged\`;
- \`offline_submission_confirmation_requested\`;
- \`offline_submission_confirmed\`;
- \`offline_submission_self_confirmed\`;
- \`offline_submission_rejected\`;
- \`offline_submission_cancelled\`;
- \`offline_submission_exception_opened\`;
- \`offline_submission_exception_resolved\`;
- \`confirmed_payment_created_from_submission\`;
- \`payment_allocation_created_from_submission\`;
- \`payment_receipt_queued\`;
- \`offline_confirmed_payment_reversed\`.

Audit fields include actor/member, organization, property scope, submission/payment ID, exact permission, policy version, method, amount/currency, reference fingerprint (not unnecessary raw bank details), evidence ID/checksum reference, reason, idempotency identity hash, request/correlation ID and timestamp. Do not log account credentials, UPI PIN, OTP or full bank statements.

Alert on:
- pending submissions beyond Finance-approved aging target;
- self-confirmation exception use;
- duplicate/reference override;
- confirmed submission with missing payment;
- payment with missing expected journal;
- confirmed payment with unresolved allocation/unapplied status;
- confirmation/rejection authorization failures;
- repeated submission/rejection attempts; and
- receipt worker failures.

## 17. API contract

Proposed routes (exact permission registry must match):
- \`POST /api/v1/organizations/{organizationId}/offline-payment-submissions\` — \`payment.record_offline\`;
- \`GET /api/v1/organizations/{organizationId}/offline-payment-submissions\` — \`payment.read\`;
- \`GET /api/v1/organizations/{organizationId}/offline-payment-submissions/{submissionId}\` — \`payment.read\`;
- \`POST /api/v1/organizations/{organizationId}/offline-payment-submissions/{submissionId}/confirm\` — \`payment.confirm\`;
- \`POST /api/v1/organizations/{organizationId}/offline-payment-submissions/{submissionId}/reject\` — \`payment.confirm\`;
- \`GET /api/v1/organizations/{organizationId}/payments/{paymentId}\` — \`payment.read\`;
- \`POST /api/v1/organizations/{organizationId}/payments/{paymentId}/reverse\` — \`payment.reverse\`.

Every mutation requires \`Idempotency-Key\`. Client cannot submit organization/actor/submitter/confirmer/status/verified/receipt/journal fields. Organization and actors are derived from the trusted server context.

## 18. Migration and schema rollout

The target model removes:
- \`offline_payment_confirmations\`;
- \`offline_confirmation_status\`; and
- \`payment_status.pending_confirmation\`.

Add:
- \`offline_payment_submissions\`;
- \`offline_submission_status\`; and
- \`payments.offline_payment_submission_id\` with same-organization FK and unique-per-submission constraint.

Before migration:
1. Inspect actual Prisma schema, migration history and any persisted \`payments.status = pending_confirmation\` rows.
2. Inventory existing \`offline_payment_confirmations\` data and exact state/payment relations.
3. Map each pending old payment to one new submission; preserve original IDs in a migration mapping/audit report.
4. For each confirmed old payment, verify whether an existing canonical payment row can remain and whether the confirmation history can be backfilled without creating a duplicate.
5. Preserve rejected entries and reason/actor/time evidence.
6. Backfill payment provenance only where source IDs and actor evidence are reliable.
7. Reconcile duplicate references and orphan rows before adding constraints.
8. Add new tables/columns and compatibility readers first; deploy controlled dual-read/write only if required.
9. Backfill in bounded batches with counts, checksums and dry-run report.
10. Validate FKs, unique indexes, payment allocations, journals and receipt references.
11. Switch commands to the new submission aggregate.
12. Remove old enum/table/column only after deployed code no longer reads/writes them and rollback compatibility window has passed.

Do not rewrite a real confirmed payment as pending merely to fit the new schema. Do not delete historical records. The schema document is not permission to run destructive SQL.

## 19. Required database and integration tests

- pending submission has no payment row;
- rejected/cancelled submission has no payment row;
- successful confirmation creates exactly one payment;
- duplicate confirm request returns the same committed payment;
- same idempotency key with different payload conflicts;
- two confirmers racing create one payment and one set of allocations/journal;
- a confirmer without permission/scope cannot confirm;
- staff submitter cannot self-confirm under default policy;
- owner self-confirm is denied unless explicit policy enables it and step-up/reason are present;
- expired/revoked membership blocks confirmation;
- duplicate UTR/reference routes to review without auto-merging;
- screenshot-only evidence cannot pass a bank/UPI verification policy requiring recipient-side transaction evidence;
- pending submission never appears in confirmed payment list/receipt;
- allocation race cannot over-allocate payment/invoice;
- if invoice was paid through another path after submission, confirmation uses approved unapplied-funds handling and never over-allocates;
- ledger posting is balanced and exactly once;
- receipt job failure does not revert confirmation;
- database failure leaves submission pending and creates no partial payment effects;
- confirmed payment reversal preserves original submission and payment history;
- method/source/provider identity mismatch is rejected;
- migration backfill produces no duplicate payment or lost history.

Use PostgreSQL with independent connections and synchronization barriers for race tests. SQLite is not a substitute for partial indexes, composite FKs, transaction locks or PostgreSQL constraint behavior.

## 20. Product/Finance decisions still required

| ID | Decision | Owner | Blocks |
|---|---|---|---|
| OFF-DEC-001 | Approved submitter roles and property/amount scope | Product / Finance / Security | Role grants |
| OFF-DEC-002 | Allowed confirmer roles and approval ceilings | Product / Finance | Confirmation grants |
| OFF-DEC-003 | Primary Owner self-confirm enabled? If yes, allowed methods/amount/risk and step-up evidence | Product / Finance / Security | Owner self-confirm |
| OFF-DEC-004 | Maker-checker thresholds and second approval rules | Finance / Product | Higher-risk confirmations |
| OFF-DEC-005 | Cash receipt numbering, cash custody, handover and deposit workflow | Finance / Operations | Cash confirmation |
| OFF-DEC-006 | Bank/UPI evidence acceptance and receiving-account registration | Finance / Security | Bank/UPI confirmation |
| OFF-DEC-007 | Backdated received date limits and approvals | Finance / Product | Date correction |
| OFF-DEC-008 | Duplicate UTR/reference resolution and override policy | Finance | Duplicate overrides |
| OFF-DEC-009 | Unapplied funds/overpayment representation and chart-of-account mapping | Finance / Accounting | Confirmed overpayment posting |
| OFF-DEC-010 | Partial allocation, multi-invoice allocation and unallocated remainder | Product / Finance | Allocation behavior |
| OFF-DEC-011 | Deposit receipt mapping and liability journal | Finance / Product | Offline deposit confirmation |
| OFF-DEC-012 | Evidence retention, private storage and upload enablement | Privacy / Security / Legal | Attachment evidence |
| OFF-DEC-013 | Customer-facing pending/rejected wording and receipt template | Product / Legal / Finance | UI and notifications |

The technical persistence choice is not reopened by these policy decisions. Any decision that changes the storage model requires a superseding ADR.

## 21. Release gates

Do not enable offline collections until:
- ADR-020 is ratified by Product/Finance for launch policy;
- schema and constraints match Option B;
- pending submission cannot create payment side effects;
- role grants and maker-checker policy are approved;
- method-specific evidence is approved and tested;
- reconciliation and exception ownership are staffed;
- unapplied funds, partial allocation and deposit posting are approved;
- migration/backfill is dry-run and reversible;
- PostgreSQL, concurrency, authorization, idempotency and ledger tests pass;
- receipts accurately describe owner-direct collection;
- audit and monitoring are live; and
- applicable legal fund-flow approvals in PAYMENT-INTEGRATION.md and PRODUCTION-READINESS-CHECKLIST.md are satisfied.

## 22. Related source-of-truth documents

- \`ADR.md\` — ADR-020 technical decision.
- \`BUSINESS-RULES.md\` — offline payment business invariants and product decisions.
- \`STATE-MACHINES.md\` — submission and payment lifecycles.
- \`DATABASE-SCHEMA.md\` / \`DATABASE-CONSTRAINTS.md\` — tables, FKs, indexes and concurrency.
- \`FINANCIAL-DOMAIN.md\` — money, allocations, journals, overpayment and receipt treatment.
- \`PAYMENT-FLOWS.md\` — recording, confirmation, rejection and reversal sequences.
- \`PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md\` — verification and daily reconciliation procedure.
- \`API-ROUTES.md\` / \`API-CONTRACTS.md\` / \`API-BUSINESS-LOGIC.md\` — routes, DTOs and transactions.
- \`ROLE-PERMISSIONS-MATRIX.md\` / \`AUTHORIZATION.md\` — role, permission and property scope.
- \`AUDIT-LOGGING.md\` / \`FILE-STORAGE.md\` / \`DATA-LIFECYCLE.md\` — evidence, audit, retention and holds.

## 23. Developer and AI implementation instructions

- Implement Option B only. Do not create a pending row in \`payments\`.
- A pending offline submission is not a payment.
- Do not create allocations, collection journals, invoice settlement or payment receipts before confirmation.
- Create exactly one confirmed payment on a successful confirmation transaction.
- Keep rejection and post-confirmation reversal separate.
- Never trust UPI/bank screenshots as independent proof of credit.
- Never store bank login credentials, card secrets, UPI PINs or OTPs.
- Do not invent role thresholds, cash custody, account mapping or unapplied-funds policy.
- Do not bypass unresolved Finance/Product release gates.
- This specification is not evidence of implemented code, provider verification, legal approval or production operation.
