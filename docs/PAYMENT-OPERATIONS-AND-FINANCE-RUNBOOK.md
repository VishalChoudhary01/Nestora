# Nestora — Payment Operations and Finance Runbook

**Status:** Target operating procedure; production staffing, response targets, materiality limits, approval thresholds and accounting policies require explicit approval  
**Scope:** Organization rental collections and finance operations; platform finance only for explicitly identified Nestora SaaS billing  
**Market baseline:** India · INR default · Organization business timezone for operational cut-offs  
**Initial online provider:** Razorpay behind the provider adapter

**Authority and ownership**
- FINANCIAL-DOMAIN.md owns money, invoice balance, allocations, refunds, deposits, expenses and ledger invariants.
- STATE-MACHINES.md owns persisted statuses and permitted transitions.
- PAYMENT-INTEGRATION.md owns provider API and technical verification.
- PAYMENT-RESILIENCE-AND-RECOVERY.md owns technical retries, distributed failure recovery and engineering runbooks.
- PAYMENT-FLOWS.md owns end-to-end system and actor sequences.
- ROLE-PERMISSIONS-MATRIX.md and AUTHORIZATION.md own access decisions and resource scope.
- AUDIT-LOGGING.md owns audit-event requirements and evidence controls.
- This document owns the human finance-operations procedure: what an operator checks, records, escalates, approves and signs off.

> This is an operating specification, not evidence that a finance team, reconciliation dashboard, provider account, bank feed, ledger, approval engine, accounting system or production control is deployed. Do not use this document to invent financial policy. Where a threshold, accounting treatment, role grant, retention period or statutory deadline is unresolved, stop and obtain an approved decision.

---

## 1. Purpose and operating outcomes

Finance operations must be able to establish, with evidence:

1. What customers were invoiced and what amount remains collectible.
2. Which online provider captures and offline receipts actually occurred.
3. Which confirmed receipts were allocated to which invoices.
4. Which confirmed funds remain unapplied or under investigation.
5. Which refunds were requested, approved, submitted, completed or left ambiguous.
6. Which provider fees, refunds, adjustments and settlement batches explain the net payout.
7. Which bank credits arrived and which remain unmatched.
8. Whether every posted journal is balanced and traceable to source facts.
9. Which exceptions remain open, who owns them and when they must next be reviewed.
10. Whether a period can be closed without hiding unresolved differences.

The objective is not to make every dashboard total agree by changing source data. The objective is to explain every difference, preserve original evidence and post only authorized, traceable corrections.

## 2. Non-negotiable finance controls

1. **Source facts are immutable.** Do not edit or delete a confirmed payment, provider capture, settlement row, issued invoice, posted journal or original bank statement fact to force a match.
2. **Capture is not settlement.** A provider-confirmed capture records collection; a settlement report and bank credit record later payout facts.
3. **A callback is not proof.** A screenshot, browser redirect, UI status or support message cannot independently establish an online capture.
4. **Unknown is not failed.** Do not request a second payment or submit a second refund while the original provider outcome remains unknown.
5. **No unauthorized allocation.** Do not allocate more than the eligible payment amount or invoice balance, and do not choose an allocation priority that Product/Finance has not approved.
6. **Unapplied money remains visible.** Confirmed receipts that cannot safely be allocated must use the approved unapplied-funds/suspense/credit workflow and have an owner.
7. **No destructive repair.** Corrections use approved reversal, replacement, credit or adjustment transactions that retain the original record and reference.
8. **Approval is action-specific.** Approval applies only to the exact resource, amount, currency, reason, destination and payload reviewed. A changed payload requires new approval.
9. **Maker-checker is independent.** Where dual control is required, the initiator cannot approve their own action.
10. **Scope is enforced on every action.** Organization membership, property assignment, tenant relationship and platform grants must be checked by the server.
11. **Audit evidence is part of the operation.** Record actor, approver, reason, case, references, evidence and outcome before closing a material exception.
12. **Reconciliation is independent.** A successful webhook or green UI badge does not replace provider and bank reconciliation.
13. **Minimize personal/payment data.** Never request card data, UPI PIN, OTP, login credentials or provider secrets as investigation evidence.
14. **Do not backdate to make a period balance.** Late facts and corrections retain their source timestamps and follow approved accounting-period policy.
15. **Stop when evidence conflicts.** Quarantine the case and escalate rather than guessing which record is correct.

## 3. Actors, security planes and authority

Nestora has separate organization and platform security planes. A platform role is not an organization membership, and an organization role is not a platform grant.

| Actor | Operating responsibility | Important boundary |
|---|---|---|
| Organization Primary Owner | Financial oversight and owner-authorized decisions | Still subject to permissions, resource scope, step-up and dual approval where configured |
| Organization Accountant | Reconciliation, reports and specifically granted finance operations | Role title alone does not grant refund approval, payment reversal, ledger posting or unrestricted tenant-data access |
| Organization Manager | Property operations and finance actions explicitly delegated | Finance grant is optional and limited to assigned property/resource scope |
| Organization Operations Staff | Submit receipt/evidence or context where permitted | No implied finance approval or journal authority |
| Tenant | View own eligible invoices, attempts, confirmed receipts and refund status | Cannot reconcile provider/bank records or mutate organization accounting |
| Platform Finance Operations | Nestora subscription billing, platform collections and platform settlement | Must not treat landlord rent/deposit/expense money as platform funds |
| Platform Support Agent | Case-scoped investigation and communication | No default financial mutation authority |
| Payment/Finance Worker | Automated import, matching and processing | Uses workload identity and narrow job scope; job payload user IDs are not human authority |
| Independent Approver | Approve a high-risk operation under configured policy | Separate from the initiator wherever maker-checker applies |

### 3.1 Permission families are examples, not grants

The canonical permission matrix includes families such as:

- Read: 'payment.read', 'refund.read', 'reconciliation.read'.
- Offline collection: 'payment.record_offline', 'payment.confirm'.
- Allocation/correction: 'payment.allocate', 'payment.allocate.reverse', 'payment.reverse'.
- Refund: 'refund.request', 'refund.approve', 'refund.cancel'.
- Reconciliation: 'reconciliation.create', 'reconciliation.resolve', 'reconciliation.close'.

Operators must confirm the exact permission, security plane and resource scope at action time. A platform Finance permission is not interchangeable with an organization finance permission.

### 3.2 Platform finance boundary

Platform Finance may operate Nestora subscription billing and platform-owned merchant/accounting records under its platform grant. It does not automatically receive access to an organization's rent receipts, tenants, deposits, property expenses or bank evidence. Exceptional case access must follow the approved support/administration grant, be narrowly scoped, time-limited where required and audited.

## 4. Finance operations workspace and work queues

The future finance workspace should make these queues independently visible. Do not collapse them into one generic payment status.

| Queue | What appears | Minimum operator outcome |
|---|---|---|
| Unknown online attempts | Provider order/payment outcome is ambiguous | Verified result, continued wait with next review, or assigned case |
| Provider captures not finalized | Provider shows capture but Nestora payment/finalization is missing | Idempotent finalization or unmatched-payment case |
| Unapplied funds | Confirmed money is not allocated | Approved allocation, credit/suspense outcome or refund path |
| Offline receipts awaiting confirmation | Human-entered receipt not yet confirmed | Confirm, reject or request evidence under policy |
| Refunds awaiting approval | Refund intent needs independent review | Approve exact request, reject with reason or request clarification |
| Refunds with unknown outcome | Provider submission may have succeeded but response is ambiguous | Verify provider state; no blind resubmission |
| Settlement exceptions | Provider batch/row does not match internal records | Match, explain with approved adjustment or keep assigned |
| Bank exceptions | Expected payout is missing or bank credit is unmatched | Trace account/date/reference and resolve with evidence |
| Journal exceptions | Missing, duplicate, unbalanced or misclassified posting | Stop affected close/posting and escalate |
| Disputes and chargebacks | Provider dispute, response request or debit/fee | Assigned owner, deadline, evidence pack and approved response |
| Period-close exceptions | Late, missing or unexplained financial facts | Named owner and documented close disposition |

Each queue item needs a stable case/record identity, scope, amount/currency where relevant, age, source references, owner, next action, review time, evidence links and audit history. Queue labels are operational classifications; do not create persisted enum values without aligning schema and state-machine owners.

## 5. Daily operating cycle

### 5.1 Start-of-day review

1. Confirm environment and organization/platform security plane before opening financial records.
2. Check provider account health and latest available provider report/batch.
3. Confirm expected bank statements or payout evidence have arrived.
4. Review payment attempts in unknown, awaiting-reconciliation or review-required states.
5. Review verified provider captures not yet finalized locally.
6. Review offline receipts awaiting confirmation and evidence requests.
7. Review pending, submitted and outcome-unknown refunds.
8. Review unapplied funds and aging exceptions.
9. Review settlement, bank and fee/tax mismatches.
10. Review chargeback/dispute deadlines and evidence owners.
11. Review journal errors, failed posting jobs, inbox/outbox backlog and reconciliation worker health with Engineering.
12. Assign each actionable exception to a named owner and next review point under the approved SLA.

An empty queue is not evidence of completeness unless the source import and processing watermark is current. A failed importer can make an empty queue misleading.

### 5.2 During-day controls

- Record finance actions through authorized commands, not direct database edits or ad hoc spreadsheets used as a second ledger.
- Re-check resource scope immediately before sensitive actions and approvals.
- Preserve original amount/currency and source identity when retrying.
- Keep customer communications consistent with verified internal state.
- Escalate unexpected duplicate charges, wrong-tenant exposure, unbalanced journals or suspicious privileged actions immediately.

### 5.3 End-of-day handoff

- Confirm every active exception has an owner and next action.
- Record evidence reviewed and provider/bank data still missing.
- List unknown payment/refund outcomes explicitly; do not relabel them failed.
- Record imported batch names, dates, account aliases, row counts and validation totals.
- Identify manual actions awaiting approval.
- Hand over dispute deadlines and material settlement exceptions.
- Reconcile cash/evidence custody where the approved offline procedure requires it.
- Preserve handoff in the approved case/audit system, not only in chat.

## 6. Daily reconciliation model

Reconciliation compares distinct source facts, not one dashboard total.

| Layer | Compare | What it proves |
|---|---|---|
| A. Provider event to internal attempt | Provider order/payment/event identities, amount, currency and merchant account | Whether an event belongs to a known attempt |
| B. Provider capture to internal payment | Unique provider payment identity and verified capture facts | Whether one internal payment represents the collection |
| C. Payment to allocation | Confirmed payment versus valid allocations and unapplied balance | Where the receipt was applied |
| D. Payment/refund to ledger | Source identity and posting purpose | Whether accounting entries represent the fact exactly once |
| E. Provider settlement to clearing | Gross captures, refunds, fees, fee taxes and adjustments | Why the provider owes a net settlement |
| F. Settlement to bank statement | Batch/reference, destination account, net amount and credit date | Whether payout reached the bank |
| G. Offline receipt to bank/cash evidence | UTR/reference, statement line, receipt and confirmation | Whether owner/staff-entered funds were received |

A match in one layer does not prove a match in another. A valid capture can exist while settlement is pending; a settlement record can exist while bank credit is absent.

## 7. Source evidence and import control

### 7.1 Provider reports

For each provider import, retain:

- Provider and merchant/account alias.
- Report type and provider-generated batch/report identity.
- Provider business date/period and timezone semantics.
- Retrieval/import timestamp.
- Original file/object reference and integrity hash where supported.
- File size, row count, accepted/rejected count.
- Currency and amount totals by row category.
- Importer/version and execution/correlation identity.
- Validation result, duplicate-detection result and exception references.

Keep the original report immutable. Corrections are new import versions or explicit adjustment records, not edits to original rows. Use documented provider report semantics; do not infer column meaning from a spreadsheet header alone.

### 7.2 Bank statements and payout evidence

For each bank import, retain organization/platform scope, destination account alias, masked account reference, statement period, source-file reference/hash, import identity, opening/closing balances where supplied, row count, credit/debit totals, transaction date, value date, bank reference, importer, timestamp and validation outcome.

Never store banking credentials in a reconciliation note. Restrict raw statements to authorized finance personnel and the approved retention policy.

### 7.3 Import validation and duplicate protection

1. Verify source, merchant/bank account and report type.
2. Verify period and timezone.
3. Validate file format, encoding, column mapping and required fields.
4. Check file-level and row-level duplicate identities.
5. Validate amount sign, currency and decimal precision using canonical money rules.
6. Compare row counts and control totals with source report.
7. Preserve invalid rows and rejection reasons; do not silently drop them.
8. Record batch-level result and follow-up exceptions.
9. Ensure re-import cannot create duplicate financial effects.

An identical file hash is a duplicate signal, not a substitute for provider row identity. A corrected report must be retained as a distinct source version with supersession/correction linkage where supported.

## 8. Matching rules and safe match order

Use exact identities before heuristic comparisons:

1. Provider merchant/account identity.
2. Provider payment, refund, settlement or transaction ID.
3. Provider order ID and Nestora payment-attempt reference.
4. Internal payment/refund ID and stable posting source identity.
5. Settlement batch and settlement-row identity.
6. Bank reference/UTR and destination account alias.
7. Amount, currency, transaction/value date and counterparty as supporting evidence.

Amount/date similarity alone is insufficient to auto-match when multiple candidates exist. A human may investigate candidates, but the selected association must record exact evidence and required approval.

### 8.1 Match outcomes

- **Matched:** unique source identities and required amount/currency/account checks agree.
- **Candidate:** likely association but identity checks are incomplete.
- **Unmatched:** no safe counterpart found.
- **Mismatch:** references exist but amount, currency, account, date semantics or state conflict.
- **Duplicate candidate:** repeated event/row or multiple real captures may exist.
- **Pending external evidence:** source report, bank credit or provider state is not yet available.
- **Review required:** evidence conflicts or correction requires an independent decision.

These descriptions do not redefine persisted payment, refund, settlement or reconciliation states. Follow the state-machine and schema contracts.

## 9. Offline cash, bank transfer and owner-collected UPI

Offline collection is a human-entered receipt. It is not a Razorpay capture.

### 9.1 Evidence checklist

| Method | Evidence to inspect | Never request/store |
|---|---|---|
| Cash | Dated receipt, receipt number, payer/tenancy reference, amount/currency, receiver, cash count/deposit evidence where required | Unnecessary identity documents or unprotected cash-log exports |
| Bank transfer | Bank statement line, transaction/reference number, payer/payee account context, amount, currency, transaction/value date | Net-banking password, PIN, OTP or credentials |
| UPI paid directly to owner | UTR/reference, verified beneficiary account, amount, currency, date/time and bank/merchant evidence where available | UPI PIN, OTP, device unlock code or screenshots containing secrets |

A tenant screenshot can be supporting evidence but is not always proof that a transfer settled. Follow the approved confirmation evidence standard.

### 9.2 Submit and confirm

1. Verify organization membership, 'payment.record_offline' permission and property/resource scope.
2. Verify tenant, tenancy, invoice and currency relationship.
3. Recompute invoice balance and validate proposed allocation; never trust a client-supplied balance.
4. Capture method, received date/time, reference and evidence pointer; never collect secrets.
5. Check duplicate idempotency identity and warn on duplicate external references.
6. Persist pending intent/confirmation using the selected schema model.
7. Route to an authorized confirmer when policy requires a second person.
8. Re-check confirmer authority and maker-checker separation at decision time.
9. Confirm or reject with reason and evidence reference.
10. Only confirmed money may create allocations and collection journals.
11. Provide a receipt only after the confirmed financial result commits.

The schema/state-machine design still has an explicit decision between a pending payment row with a confirmation record and a separate pending intent that creates a canonical payment after approval. Do not implement two independently mutable state machines. Finance/Product must approve roles, thresholds, evidence rules and immediate-versus-second-person confirmation before launch.

### 9.3 Rejected or corrected offline entry

A rejected pending intent must not create a confirmed payment, allocation or collection journal. If a previously confirmed receipt was entered incorrectly, preserve the original and use the approved reversal/correction workflow. Never delete the row or change its amount in place.

## 10. Provider capture and payment-finalization exceptions

### 10.1 Provider shows capture; Nestora has no confirmed payment

1. Open a case and record provider account, payment ID, order ID, amount, currency and capture time.
2. Verify source report/API response and event provenance under PAYMENT-INTEGRATION.md.
3. Locate the unique Nestora attempt and verify account, order, amount, currency and tenant/invoice scope.
4. Check durable webhook inbox, worker state, idempotency identity and journal source reference.
5. If the attempt is unique and all invariants pass, request approved idempotent finalization/recovery.
6. If no attempt exists, multiple attempts match, amount differs or merchant identity is uncertain, quarantine as unmatched.
7. Do not invent an invoice allocation or mark payment successful manually.
8. Verify payment, allocations, unapplied balance and journal after finalization.
9. Communicate only the confirmed state to the tenant.

### 10.2 Payment is confirmed but not fully allocated

- Verify confirmed collection amount and already posted allocations.
- Recompute affected invoice balances and check for concurrent online/offline receipts.
- Apply only the approved allocation selection/priority.
- Place remainder in the approved unapplied-funds/credit/suspense representation.
- Assign an owner and next review date.
- Never allocate beyond payment or invoice limits.
- Do not treat unapplied money as revenue merely because it reached the bank/provider account.

### 10.3 Invoice paid while checkout was open

If an offline receipt or another payment settles the invoice while checkout remains pending, do not discard a later valid capture. Verify and preserve the external capture; route excess to the approved unapplied-funds/credit/refund decision. Payment and invoice allocation remain separate facts.

## 11. Unapplied funds and unmatched receipts

Unapplied funds are confirmed money without a currently safe invoice allocation. They are not missing money and must not be hidden in an arbitrary invoice.

For each item, record internal receipt identity, original provider/offline evidence, scope, original and unapplied amount/currency, received/identified dates, reason, accounting treatment/journal reference, assigned owner, evidence reviewed, proposed disposition, approval, aging and closure rationale.

Permitted dispositions must come from approved policy: allocate to an eligible invoice, retain as approved tenant credit/liability, hold in suspense pending investigation, or refund through the approved refund process. Do not assume the legally/accountingly correct treatment. Do not recognize the amount as rent income merely to eliminate the queue.

## 12. Duplicate-charge investigation

First distinguish duplicate delivery from duplicate money movement.

1. Compare provider event IDs. Two events with the same provider payment ID may represent one capture delivered more than once.
2. Compare provider payment IDs and capture records. Distinct successful capture IDs may indicate two real charges.
3. Verify merchant account, order, amount, currency and timestamps for each capture.
4. Check whether both map to one Nestora attempt or separate attempts.
5. Preserve both provider receipts and source report rows.
6. Check allocations and unapplied funds without changing either original capture.
7. Open a finance/incident case when two real captures are established or evidence remains ambiguous.
8. Determine customer impact and approved refund/credit treatment.
9. Obtain independent approval where policy requires it.
10. Verify refund completion and separate ledger effect before communicating resolution.

Do not refund merely because two webhook deliveries exist. Do not overwrite one payment ID with another. A confirmed duplicate charge remains a real financial fact until a separate refund/credit/reversal is completed.

## 13. Refund request, approval and completion

### 13.1 Request validation

Before submission:

- Identify the original confirmed payment and provider account.
- Confirm 'refund.request' permission and resource scope.
- Confirm reason, amount, currency and destination under approved policy.
- Compute cumulative completed and in-flight refund exposure.
- Account for pending/outcome-unknown refunds under the approved cap-reservation rule.
- Verify the request does not exceed the permitted refundable amount.
- Check concurrent requests and stable idempotency identity.
- Record the case/customer request and supporting evidence.
- Keep the original payment unchanged.

The refund model must clarify whether refund reverses allocation, creates tenant credit, changes future receivables or requires a credit note. A provider refund is not an invoice void or ledger correction by itself.

### 13.2 Independent approval

1. Present original payment, proposed refund amount/currency, reason, destination, evidence, cumulative prior/pending refunds and customer impact.
2. Re-check 'refund.approve' permission and scope at decision time.
3. Require step-up and a separate approver where configured.
4. Bind approval to the exact request payload.
5. Reject/restart approval if amount, currency, destination, reason or original payment changes.
6. Record decision, approver, timestamp, reason and audit identity.

Do not infer universal approval thresholds from the role table. The maker-checker matrix and amount thresholds require approved Finance/Product decisions.

### 13.3 Provider submission and outcome

- Submit through the provider adapter outside the database transaction.
- Persist provider refund reference and current internal state.
- If response is ambiguous, retain the canonical outcome-unknown state and query the same logical refund.
- Do not submit another refund because UI/API timed out.
- Finalize local refund and approved accounting effects idempotently from verified provider evidence.
- Verify journal and refund cap after commit.
- Deliver customer notification independently; notification failure does not reverse the refund.

### 13.4 Refund rejection or failure

Preserve request, approval decision, provider response and reason. A failed/rejected request does not erase the original payment. A new request is allowed only under the defined policy and idempotency contract.

## 14. Settlement reconciliation

Provider settlement is the provider payout process; it is not a second tenant payment.

### 14.1 Batch intake

1. Verify provider account, settlement/batch reference and reporting period.
2. Import immutable settlement rows and preserve the original report.
3. Validate gross, refund/debit rows, fees, applicable tax on fees, adjustments, net amount and currency as defined by the provider report.
4. Match rows to provider captures/refunds using exact identities.
5. Match batch to bank credit using settlement reference, destination account, net amount and relevant dates.
6. Create exceptions for missing, duplicate, partial or mismatched rows.
7. Post approved settlement/fee journals idempotently only after source facts and accounting mappings are validated.
8. Keep gross capture, fee, fee tax, refund, settlement and bank-credit facts separate.

### 14.2 Gross-to-net explanation

Use actual provider report semantics. A conceptual bridge is:

**Gross captured amount − refunds/chargebacks − provider fees − applicable taxes on fees ± provider adjustments = expected net settlement.**

This is explanatory, not a universal provider formula. Verify signs, tax columns, fee timing, reserves, reversals and adjustments from provider evidence and approved accounting mapping.

Never reduce original gross payment to equal net bank credit. Provider fees and taxes require separate approved accounting treatment.

### 14.3 Common settlement exceptions

| Exception | Investigation | Safe outcome |
|---|---|---|
| Settlement not received | Provider payout status, destination account and bank statement date/value date | Keep pending/escalate; do not fabricate bank credit |
| Short settlement | Captures, refunds, fees, taxes, reserves and adjustment rows | Explain with verified rows or create assigned exception |
| Duplicate settlement row | Provider batch and row identity | Prevent duplicate processing; preserve evidence |
| Unknown provider capture | Merchant account and internal attempt/payment | Unmatched provider case; no invented allocation |
| Internal payment absent | Inbox, attempt, idempotency and finalization jobs | Idempotent recovery or unmatched case |
| Refund absent from batch | Refund completion time and provider reporting period | Carry timing exception until source evidence appears |
| Bank credit mismatch | Bank reference, destination, value date and net amount | Keep open and escalate |
| Fee/tax mismatch | Report definitions and approved chart mapping | Finance-approved adjustment/reclassification only |

## 15. Bank reconciliation

Bank reconciliation establishes whether the expected cash movement reached the correct account. It must not recreate an already recorded payment.

For each bank credit/debit:

1. Confirm bank account alias and organization/platform scope.
2. Verify bank row identity, reference, transaction date and value date.
3. Match exact settlement/transaction references before amount/date candidates.
4. Confirm currency and amount.
5. Identify whether it relates to provider settlement, direct owner payment, refund, chargeback, fee, transfer between owned accounts or unrelated movement.
6. Link bank evidence to source record and accounting treatment.
7. Record unmatched or partially matched lines as exceptions.
8. Obtain approval for adjustment/reclassification.
9. Preserve the statement row and original source reference.

Do not treat a bank credit as a tenant payment without identifying payer/source and invoice relationship. An internal bank transfer is not new rental revenue.

## 15.1 Offline payment submission verification — ADR-020

A pending offline submission is a claim awaiting verification, not a confirmed collection. Only confirmation creates a canonical `payments` row.

### Daily verification
1. Review pending submissions by age, amount, method, property, submitter and confirmer.
2. Verify organization/property and tenant/tenancy/invoice association.
3. **Cash:** check receiver attestation and approved receipt/cash custody or handover evidence.
4. **Bank transfer:** check actual receiving-account credit/statement row, amount/currency and UTR/reference.
5. **Owner-collected UPI:** check recipient-side bank/UPI transaction evidence and matching reference.
6. Do not accept payer screenshots, typed references, SMS text or invoice printouts as independent proof by themselves.
7. Check exact duplicate references and open investigations; similar amount/date alone is only a warning.
8. Recheck current confirmer permission, amount/property scope and maker-checker separation.
9. Confirm or reject with reason/evidence; confirmation creates payment and approved financial effects atomically; rejection creates no payment.
10. Verify payment, allocation, journal, receipt outbox and audit evidence after commit.

### Reconciliation controls
- Pending submission must have no payment row.
- Confirmed submission must have exactly one linked payment.
- Rejected/cancelled submission must have no payment.
- Every confirmed payment must have expected journal or an explicit exception.
- Every allocation must remain within confirmed payment and invoice balance.
- Duplicate references require investigation and disposition.
- Receipt failure does not undo a confirmed payment.
- Corrections use reversal/adjustment; never delete or rewrite submission history.
- Do not post unapplied-funds journals until Finance approves account mapping and process.

### Stop and escalate

Stop confirmation for screenshot-only bank/UPI proof, amount/currency/reference/receiving-account mismatch, duplicate UTR, unknown payer, altered evidence, missing authority, maker-checker conflict or suspected compromise. Preserve evidence and open a Finance exception.

## 16. Ledger and accounting exceptions

The ledger is a controlled accounting record, not a spreadsheet balance that operators may overwrite.

### 16.1 Stop conditions

Stop the affected posting/close workflow and escalate when:

- A journal is unbalanced for its currency.
- A source event has multiple posted journals for the same posting purpose.
- A confirmed payment/refund lacks its expected journal beyond the approved processing window.
- A journal references another organization or incompatible currency.
- A posted journal or issued invoice appears edited/deleted.
- A reversal does not reference its original posting.
- A settlement fee/bank movement uses an unapproved account mapping.
- Financial state and journal disagree.

### 16.2 Correction workflow

1. Open a correction case and identify original source record/journal.
2. Capture original debit/credit lines, source identity, period and evidence.
3. Classify error: missing posting, duplicate posting, wrong account/amount/period, wrong allocation or source association.
4. Obtain accounting treatment from responsible accountant/qualified reviewer.
5. Prepare reversal and/or replacement adjustment referencing the original.
6. Obtain independent approval where required.
7. Post through authorized application workflow with stable idempotency identity.
8. Verify debit/credit equality per currency and source references after commit.
9. Record before/after ledger view and close only with evidence.

Do not update posted journal lines, delete the original or run unreviewed production SQL. A storage repair is a separate audited Engineering recovery, not an accounting reversal.

## 17. Chargeback and dispute operations

Disputes are separate from refunds. A chargeback event must not be relabeled as a customer refund.

1. Verify provider account, dispute identity, linked payment and event authenticity.
2. Record provider-supplied response deadline and timezone exactly; do not infer a deadline.
3. Assign a named Finance owner and escalation backup.
4. Preserve provider notice, transaction, checkout/payment evidence, receipt, customer communications and relevant agreement/invoice records.
5. Collect only evidence permitted by provider and privacy policy.
6. Obtain authorized reviewer approval for the response package.
7. Submit through approved provider channel and record submission reference/time.
8. Process later provider outcome as a separate event/accounting fact.
9. Reconcile chargeback debit, fee, reversal or recovery with ledger and settlement report.
10. Retain case history and customer communication.

Do not invent dispute status enums, evidence retention periods, statutory deadlines or win/loss accounting policy. These need provider, Finance, Legal and Product approval.

## 18. Month-end and accounting-period close

Close calendar, accounting basis, statutory period, materiality, approval hierarchy and lock date require qualified Finance/Accounting approval. This is a control sequence, not a statutory calendar.

### 18.1 Pre-close preparation

- Confirm provider and bank reports are imported through approved cut-off.
- Confirm all expected merchant and bank accounts are included.
- Review online attempts still unknown and captures not finalized.
- Review refunds pending, submitted or outcome unknown.
- Review unapplied funds and unmatched offline receipts.
- Reconcile settlement batches and bank credits available for the period.
- Reconcile provider fees, applicable fee taxes, chargebacks and adjustments.
- Review deposit receipts/deductions/refunds separately from rent revenue.
- Review property expenses, vendor liabilities and approvals.
- Review invoice, credit-note and allocation cut-off.
- Confirm ledger debits equal credits per currency and posting batch.
- Review duplicate/missing journals and reversals.
- Review opening/closing balances and control-account roll-forwards under approved chart.
- Review access/audit exceptions and manual correction approvals.

### 18.2 Exception disposition

Every unresolved item needs case ID/source identities, amount/currency and period impact, reason unresolved, owner and next review, accounting treatment, close-blocking status under approved policy, approver and evidence.

Do not remove an exception because it is inconvenient. If policy permits close with an open item, carry it forward with an owner and auditable opening-balance/roll-forward treatment.

### 18.3 Close approval and lock

1. Prepare reconciliation summaries and exception schedules.
2. Have a reviewer independent of preparation verify control totals and supporting samples.
3. Obtain Finance sign-off and any required owner/platform sign-off.
4. Record closed period, scope, source-report versions, journal batches, reconciliation status and approvers.
5. Apply approved period lock.
6. Prevent routine backdated postings to the closed period.
7. Route later discoveries through approved open-period correction/adjustment, retaining true event date and accounting date.

A period lock is not permission to suppress late provider/bank facts. Continue intake and reconciliation after close; classify late facts under approved policy.

## 19. Emergency suspension of payment operations

### 19.1 Trigger examples

- Provider credentials or merchant account are suspected compromised.
- A duplicate-charge pattern is confirmed or credibly suspected.
- Amount/currency/order validation is failing.
- Provider returns inconsistent state for the same payment.
- Webhook signature verification or event persistence is unsafe.
- Payment finalization or ledger invariants are failing.
- Reconciliation shows a broad unexplained mismatch.
- An authorization flaw permits cross-organization financial access.

### 19.2 Containment sequence

1. Declare/associate an incident using INCIDENT-RUNBOOKS.md and assign an incident commander.
2. Identify affected merchant account, environment, organization scope, time window and operation types.
3. Preserve provider references, logs, audit history, inbox/outbox rows and source reports.
4. Obtain required emergency approval and record the reason.
5. Disable/throttle new checkout/refund submissions only to the extent needed to stop harm.
6. Preserve existing attempts and unknown outcomes; do not mass-mark them failed/cancelled.
7. Continue authenticated webhook intake when safe. Do not disable verification or durable intake merely because new checkout is paused.
8. Keep safe provider lookup and reconciliation available where possible.
9. Pause unsafe financial mutation workers if local integrity is in doubt; preserve durable evidence.
10. Communicate verified service interruption and tell users not to retry while existing outcomes are checked.
11. Reconcile provider activity over the affected interval before resuming.

### 19.3 Controlled recovery

Resume only after incident commander and Engineering, Finance and Security owners confirm:

- Root cause is contained and corrective change is reviewed.
- Provider account/credentials and webhook secret are verified.
- Existing attempts, captures, refunds and settlements are reconciled.
- No duplicate or missing journal/allocation remains unexplained outside approved exceptions.
- Worker backlog/replay is safe and idempotent.
- Monitoring and alert ownership are active.
- A suitable sandbox/canary or controlled verification has passed.
- Approval to restore new financial mutations is recorded.

Do not promise external provider actions can be rolled back. Use approved refund/reversal for actual money movement.

## 20. Access review and finance data handling

- Grant access through canonical permission registry and role/scope workflows only.
- Review organization and platform access separately.
- Restrict raw statements, provider exports, tenant payment evidence and dispute packs to need-to-know personnel.
- Use approved private storage and access-controlled links; a storage key is not authorization.
- Re-check scope when opening a case, exporting, downloading evidence or approving.
- Do not paste raw statements, personal identifiers, secrets, signatures or full provider payloads into public issues/chat.
- Redact identifiers in operational summaries unless the recipient needs full values.
- Revoke temporary case/support access when its purpose ends.
- Audit sensitive reads, exports, role grants, approvals, reversals, manual associations and period close.
- Apply approved retention/deletion schedule; this runbook does not override legal holds.

## 21. Customer and internal communications

### 21.1 Safe customer language

| Verified condition | Safe message concept |
|---|---|
| Attempt/order setup in progress | Payment setup is in progress |
| Checkout may have completed; provider result unresolved | We are verifying the payment; please do not pay again until status is resolved |
| Provider capture verified and local finalization committed | Payment received |
| Refund requested/awaiting approval | Refund request received; completion is not yet confirmed |
| Refund submitted/outcome unknown | Refund processing is being verified |
| Refund verified complete | Refund completed, with approved reference/details |
| Definitive failure verified | Payment was not completed; retry only after existing attempt is safe to close |

Never say payment/refund succeeded based only on screenshot, callback, notification, bank SMS or staff recollection. Never expose another tenant's details or internal fraud/security signals.

### 21.2 Internal update format

Include case/incident ID, organization/platform scope, affected workflow, amount/currency where needed, masked references, verified facts versus unknown facts, actions and approvals, owner/next review, customer impact, approved message and access-controlled evidence links.

## 22. Service levels, aging and escalation

Do not invent numeric SLAs in code or customer promises. Product, Finance, Engineering and Support must approve targets based on provider terms, capacity, financial risk and customer commitments.

Define approved targets for:

- Unknown payment investigation and escalation.
- Provider-capture-to-local-finalization delay.
- Webhook/inbox processing lag.
- Refund approval and outcome resolution.
- Unapplied-funds aging.
- Settlement and bank reconciliation completion.
- Dispute acknowledgement and evidence submission.
- Journal exception acknowledgement and correction.
- Month-end review and sign-off.

Escalate immediately for suspected duplicate money movement, unauthorized financial access, cross-organization exposure, ledger corruption, missing audit evidence or broad provider/bank mismatch. Use INCIDENT-RUNBOOKS.md for incident coordination and PAYMENT-RESILIENCE-AND-RECOVERY.md for technical diagnosis/recovery.

## 23. Required records and audit evidence

| Evidence | Required information |
|---|---|
| Actor | Human/service identity, security plane, organization/platform scope |
| Authority | Permission, resource scope, step-up/approval result where relevant |
| Action | Command, affected record, before/after state or posting reference |
| Reason | Standard reason plus concise human explanation |
| Source | Provider/bank/receipt/report reference and integrity metadata |
| Amount | Exact amount and currency; no floating-point approximation |
| Timing | Source event, observed, processing and accounting timestamps where distinct |
| Approval | Independent approver, exact approved payload, timestamp and decision |
| Result | Canonical success/rejection/pending/unknown/review outcome |
| Correlation | Request, case, attempt, payment, refund, batch, event and journal references |
| Communication | Approved customer/internal message reference |
| Follow-up | Owner, next review and closure rationale |

Avoid duplicating sensitive documents into audit rows. Store controlled evidence references and hash/metadata where supported.

## 24. Operational reports and key control totals

The finance workspace should offer scoped reports for:

- Issued invoices and derived outstanding balances.
- Confirmed online/offline collections by method and date.
- Payment allocations and unapplied funds.
- Pending/unknown payment attempts.
- Refund requests, approvals, submissions and completions.
- Provider gross captures, refunds, fees, fee taxes and adjustments.
- Settlement batches and bank credits.
- Offline receipt confirmation and evidence gaps.
- Chargeback/dispute amounts and deadlines.
- Ledger journals, reversals and control-account balances.
- Open reconciliation/journal exceptions with aging.
- Security deposits as separate liability movements.
- Property expenses and vendor liabilities.
- Nestora SaaS subscription collections in a separate platform-finance report.

Reports identify source, as-of timestamp, timezone, currency and scope. Never mix organization rent/deposit money with platform subscription revenue. Do not label a derived dashboard balance as a posted ledger balance.

## 25. Operational checklists

### Daily checklist

- [ ] Provider/account and import freshness checked.
- [ ] Bank statement/payout evidence availability checked.
- [ ] Unknown attempts and unfinalized captures reviewed.
- [ ] Pending offline confirmations reviewed.
- [ ] Unapplied funds and unmatched receipts assigned.
- [ ] Refund approval and unknown-outcome queues reviewed.
- [ ] Settlement, bank and fee/tax exceptions assigned.
- [ ] Dispute deadlines reviewed.
- [ ] Journal and worker exceptions checked with Engineering.
- [ ] Customer communications match verified state.
- [ ] End-of-day handoff records owners and next actions.

### Weekly control review

- [ ] Aging trends for unknown payments, unapplied funds and refunds reviewed.
- [ ] Duplicate-capture and duplicate-event patterns reviewed separately.
- [ ] Provider-to-ledger and settlement-to-bank exception trends reviewed.
- [ ] Access grants, temporary support access and sensitive exports reviewed.
- [ ] Repeated manual adjustments and root causes reviewed.
- [ ] Failed imports, worker retries, dead-letter and reconciliation lag reviewed.
- [ ] Corrective actions have owners and target dates.

### Period-close checklist

- [ ] All expected provider/bank sources imported through cut-off.
- [ ] Capture, allocation, refund and settlement reconciliations completed or exceptions approved.
- [ ] Unapplied funds and offline receipts reconciled or carried under approved treatment.
- [ ] Fee, tax, chargeback and adjustment mappings reviewed.
- [ ] Ledger balances and control-account roll-forwards verified per currency.
- [ ] Deposit and SaaS subscription activity kept separate.
- [ ] Journal corrections and approvals independently reviewed.
- [ ] Open exceptions have owner, age, treatment and sign-off.
- [ ] Close evidence, source versions and approvers retained.
- [ ] Period lock and late-fact procedure confirmed.

## 26. Case templates

### 26.1 Unmatched payment / unapplied-funds case

| Field | Value to capture |
|---|---|
| Case ID | Stable case identity |
| Scope | Organization, property and tenancy only where verified |
| Receipt | Internal payment ID or controlled unmatched source ID |
| Provider/bank | Account alias and source reference |
| Amount | Exact amount and currency |
| Dates | Provider/receipt time, observed time, business date |
| Candidate invoice | Candidate until relationship and balance are verified |
| Reason | No reference, settled invoice, amount mismatch, duplicate suspicion or approved reason |
| Evidence | Access-controlled source file/event/statement references |
| Proposed treatment | Allocate, credit, suspense, refund or investigate, policy permitting |
| Owner/approver | Assigned operator and independent approver where required |
| Outcome | Action, journal/reference and next review or closure rationale |

### 26.2 Refund approval case

| Field | Value to capture |
|---|---|
| Original payment | Internal ID, provider payment ID and merchant account |
| Request | Exact amount, currency, reason and destination |
| Refund cap | Completed plus pending/unknown exposure under approved rule |
| Customer context | Invoice/allocation and request evidence |
| Initiator | Actor, permission and scope |
| Approver | Independent actor where policy requires |
| Payload binding | Exact request version/hash or immutable approval reference |
| Provider result | Refund ID, state, source event and verification |
| Accounting | Approved refund journal/allocation/credit treatment |
| Communication | Customer notice after verified outcome |

### 26.3 Settlement exception case

| Field | Value to capture |
|---|---|
| Batch | Provider, merchant account, batch ID and period |
| Row | Provider settlement row identity |
| Expected | Gross/refund/fee/tax/adjustment/net components |
| Observed | Internal capture/refund/journal and bank credit facts |
| Difference | Exact amount and currency |
| Evidence | Original provider report and bank statement references |
| Classification | Missing, partial, duplicate, fee/tax, bank mismatch or unknown |
| Resolution | Verified match, approved adjustment or carried exception |
| Sign-off | Preparer, reviewer, approver and close impact |

## 27. Decisions requiring approval before production finance operations

Record each decision in the canonical PRD/ADR/Finance decision log and reconcile affected docs/tests.

1. Organization/platform finance role assignments and case-access boundaries.
2. Which organization roles may record, confirm, allocate, reverse or reconcile offline receipts.
3. Which offline methods require independent confirmation and what evidence is sufficient.
4. Offline confirmation thresholds and maker-checker separation, including owner actions.
5. Partial payment, multi-invoice allocation and allocation ordering.
6. Overpayment/unapplied-funds accounting treatment and disposition options.
7. Pending checkout reservation behavior when invoice is paid through another channel.
8. Refund-cap reservation for pending and outcome-unknown refunds.
9. Refund reasons, thresholds, approval levels, destinations and credit-note/allocation treatment.
10. Chargeback ownership, response deadlines, evidence and accounting treatment.
11. Provider settlement report frequency, lookback, fee/tax/adjustment mapping and payout expectations.
12. Bank statement import method, account ownership, cut-off and reconciliation policy.
13. Chart of accounts, journal mappings, period-close calendar, accounting basis and lock/reopen authority.
14. Materiality policy and which exceptions block period close.
15. Reconciliation/exception-response SLAs, aging bands and escalation contacts.
16. Evidence access, export and retention schedule, including legal holds.
17. Customer-facing payment/refund language and escalation commitments.
18. Emergency suspension authority and independent recovery approval.

Do not turn pending decisions into numeric constants, default permissions, silent auto-matches or hidden accounting assumptions.

## 28. Implementation and rehearsal acceptance gates

Before live finance operations are enabled, demonstrate:

- [ ] Every action uses server-side authorization and organization/property/platform scope.
- [ ] Permission registry includes finance actions and high-risk approval metadata.
- [ ] Maker-checker cannot be bypassed by self-approval where required.
- [ ] Approval binds to exact amount, currency, reason, target and operation.
- [ ] Provider/bank imports are immutable, validated and safe to re-import.
- [ ] Exact-source matching and duplicate protections use database-enforced identities.
- [ ] Unknown payment/refund queues cannot trigger blind resubmission.
- [ ] Unapplied funds have persisted representation, accounting treatment and owner workflow.
- [ ] Offline pending confirmation cannot create allocation/journal before confirmation.
- [ ] Payment, allocation, refund, settlement and journal are separately represented.
- [ ] Corrections use approved reversal/adjustment flows and preserve original facts.
- [ ] Period close includes independent review, exception carry-forward and approved lock.
- [ ] Sensitive evidence is access-controlled, redacted in logs and covered by retention policy.
- [ ] Daily, weekly and period-close procedures are rehearsed with synthetic/sandbox data.
- [ ] Incident suspension and controlled financial recovery are rehearsed.
- [ ] Finance, Product, Security and Engineering sign-offs are recorded.

Accounting examples and production thresholds require qualified Finance/Accounting approval. This document is not proof that the described controls are implemented.

## 29. Related documents and ownership

- PRD.md and BUSINESS-RULES.md — product authority and financial invariants.
- FINANCIAL-DOMAIN.md — money, invoice balance, allocation, refunds, deposits, expenses and ledger.
- STATE-MACHINES.md — canonical payment, offline confirmation, refund and settlement states.
- PAYMENT-FLOWS.md — end-to-end payment interaction sequences.
- PAYMENT-INTEGRATION.md — provider adapter, checkout, signature, webhook and provider API behavior.
- PAYMENT-RESILIENCE-AND-RECOVERY.md — unknown outcomes, retries, worker recovery, reconciliation and technical incidents.
- WEBHOOKS-AND-IDEMPOTENCY.md — durable inbox/outbox, event deduplication, command idempotency and replay.
- ROLE-PERMISSIONS-MATRIX.md and AUTHORIZATION.md — organization/platform roles, scope and approval enforcement.
- AUDIT-LOGGING.md — action attribution, sensitive reads, immutable audit and evidence.
- INCIDENT-RUNBOOKS.md — incident declaration, coordination, containment and technical recovery.
- OBSERVABILITY.md and MONITORING-AND-ALERTING.md — operational signals, dashboards and alerting.
- DATA-LIFECYCLE.md — approved evidence retention, deletion and legal-hold policy.
- TESTING.md — PostgreSQL, concurrency, payment, reconciliation and fault-injection tests.
- PRODUCTION-READINESS-CHECKLIST.md — evidence-based release decision.

This document owns the human finance-operations procedure. It does not redefine provider API behavior, persisted state names, money rules, accounting policy, permission grants, retention periods or statutory requirements.
