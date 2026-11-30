# Nestora — End-to-End Payment Flows

**Status:** Expanded interaction-flow specification aligned with the canonical financial domain and payment state machines  
**Product:** India-first rental property management SaaS  
**Initial online provider:** Razorpay behind a provider adapter  
**Payment channels:** Online gateway and authorized offline collection (cash, bank transfer, owner-collected UPI where enabled)  
**Currency baseline:** INR; every persisted/requested amount still carries an explicit currency  
**Architecture:** Next.js API/application use cases · PostgreSQL source of truth · durable webhook inbox/outbox · separate worker

**Authority boundaries**
- `FINANCIAL-DOMAIN.md` owns money, invoice balance, allocation, refund, deposit, expense and ledger rules.
- `STATE-MACHINES.md` owns canonical persisted state names and permitted transitions.
- `PAYMENT-INTEGRATION.md` owns provider adapter, API calls, checkout fields, signature verification and provider mapping.
- `PAYMENT-RESILIENCE-AND-RECOVERY.md` owns failure windows, reconciliation, retry and incident recovery.
- `WEBHOOKS-AND-IDEMPOTENCY.md` owns inbox/outbox, deduplication, event processing and replay.
- `LEGAL-AND-COMPLIANCE-CHECKLIST.md` owns legal classification of marketplace/payment roles, PA boundary, merchant/fund-flow approval and statutory applicability; technical payment correctness does not establish regulatory permission.

> This document connects user, API, provider, database and worker interactions. It is a target behavior specification, not evidence that the payment gateway, routes, ledger, webhook endpoint or worker has been implemented. Do not invent final refund/allocation/settlement policy where a decision is marked pending.

---

## 1. Purpose and shared vocabulary

Nestora supports tenant rent payment and authorized owner/staff recording of money received outside the gateway. One payment can fund one or more invoices only where product policy permits. An invoice can receive multiple payments over time.

These records must remain separate:

| Record/fact | Meaning | Does not mean |
|---|---|---|
| Invoice | Amount claimed for a billing period/charge | Money received |
| Payment attempt | One logical attempt to collect money | Confirmed collection |
| Provider order | Checkout order created at a payment provider | Captured payment |
| Provider capture/payment | Provider-authoritative collection fact | Bank settlement |
| Nestora payment | Internal confirmed receipt after verification/manual confirmation | Invoice is necessarily fully paid |
| Payment allocation | Amount of a confirmed payment applied to an invoice | Provider settlement |
| Unapplied funds | Confirmed funds not safely allocated yet | Missing/lost money |
| Refund | Separate return-of-funds operation | Deletion of original payment |
| Settlement | Provider/bank transfer evidence | New payment by tenant |
| Journal | Immutable accounting posting | Editable invoice/payment status |

### 1.1 Canonical source-of-truth rules

- PostgreSQL financial records are authoritative for Nestora's local business state.
- A browser callback/redirect never proves provider success.
- A signed webhook is authenticated provider evidence, but its event may still require validation and provider-state lookup.
- A successful provider capture is not discarded if local finalization fails.
- An ambiguous provider result remains unknown and is reconciled using the same attempt/refund identity.
- Payment, allocation, refund, settlement and journal status are independent dimensions.
- Notification/receipt delivery does not determine payment success.
- No external network call occurs inside an open database transaction.

---

## 2. Actors, permissions and security boundaries

| Actor | Allowed interaction | Authority check |
|---|---|---|
| Tenant | View own eligible invoices, initiate permitted payment, view own attempt/payment/refund status | Verified tenant profile and authorized tenancy/invoice relationship |
| Applicant | No rent-payment authority merely because an application exists | A tenancy/billing relationship must exist or a separately approved booking/deposit flow |
| Primary Owner | View organization finances and perform owner-authorized offline/payment actions | Active primary-owner membership and action-specific permission |
| Manager | Only finance actions explicitly granted and within property/resource assignment | Organization permission plus property scope |
| Accountant/Finance Staff | View/report and perform specifically granted financial operations | Permission matrix; role title alone is insufficient |
| Support Agent | Case-scoped investigation where approved | Explicit time-limited support grant; no default financial mutation right |
| Platform Finance | Platform subscription/settlement operations within platform scope | Separate platform grant; not organization membership |
| Payment webhook | Deliver provider event | Provider signature and provider-account mapping |
| Worker | Process durable payment/refund/reconciliation jobs | Workload identity and job-specific authority |

Rules:
- Tenant access must not be inferred from a supplied tenant ID.
- Organization IDs and invoice IDs from a client are selectors only; server queries must enforce relationship and scope.
- Platform Finance access does not imply arbitrary tenant PII access or organization membership.
- Manager access does not imply refund, ledger adjustment or offline confirmation permission.
- Worker payload user/organization IDs are not authorization proof.
- Every sensitive financial read/write is scoped and audited as defined in the authorization and audit specifications.

---

## 3. Canonical state references

### 3.1 Online payment attempt

Use the exact persisted `payment_attempt_status` values from `STATE-MACHINES.md` Section 7.3 and `DATABASE-SCHEMA.md`:

| State | Meaning in the user/system flow |
|---|---|
| `created` | Nestora has persisted the logical attempt |
| `order_requested` | Provider order creation was requested |
| `order_created` | Matching provider order reference is persisted |
| `provider_order_outcome_unknown` | Provider may have created an order but response is ambiguous |
| `checkout_pending` | Checkout details are safely available to the tenant |
| `payment_outcome_unknown` | Tenant may have completed checkout; collection is not yet authoritative locally |
| `awaiting_reconciliation` | Automatic event/lookup window has not resolved the outcome |
| `review_required` | Evidence conflicts or needs authorized operator review |
| `succeeded` | Collection verified and local financial finalization committed |
| `failed` | Authoritative evidence proves no collection |
| `cancelled` | Cancellation is accepted under provider/policy evidence |
| `expired` | Expiry is safe after provider outcome checks |

The value `succeeded` means verified collection and committed local finalization. It does not mean the gateway has settled funds to a bank account.

### 3.2 Offline collection

**Canonical persistence decision — ADR-020 Option B:** an owner-direct cash, bank-transfer or UPI assertion is first stored as an `offline_payment_submissions` record. It is not a row in `payments`. Do not implement the rejected Option A design, where an unverified claim is stored as a pending payment plus a separate confirmation record.

The submission lifecycle uses the exact persisted `offline_submission_status` values:

- `pending_confirmation` — submitted and awaiting an authorized decision;
- `confirmed` — the submission was verified and exactly one canonical confirmed payment was created;
- `rejected` — an authorized confirmer rejected the claim with a recorded reason;
- `cancelled` — only when the cancellation command and policy have been explicitly enabled.

Required persistence and financial effects:

1. Initial submission creates only `offline_payment_submissions` with `status = pending_confirmation`. It creates no `payments` row, allocation, collection journal, invoice-settlement effect or receipt claiming payment.
2. An authorized confirmation creates exactly one `payments` row with `status = confirmed`, linked through the unique `payments.offline_payment_submission_id`.
3. Confirmation, approved allocations, balanced journal, audit record, outbox intent and the submission's transition to `confirmed` commit atomically and idempotently.
4. Rejection preserves the submission, confirmer, reason and required evidence. It creates no confirmed financial effect.
5. A pending submission may be cancelled only through an enabled, authorized command. Cancellation creates no confirmed payment or accounting effect.
6. After confirmation, a correction or reversal acts on the canonical payment and its accounting facts. The submission remains historically `confirmed`; do not add `reversed` to `offline_submission_status` or rewrite the submission to erase the original confirmation.

The submitter must not self-confirm by default. Any Primary Owner exception, role grants, second-approval thresholds, receiving-account controls, bank/UPI evidence rules, cash custody, duplicate-reference handling and unapplied-funds policy remain explicit Product/Finance/Security decisions. See `ADR.md` §ADR-020, `STATE-MACHINES.md` §7.5, `DATABASE-SCHEMA.md` and `OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md`.


### 3.3 Refund

Use exact persisted `refund_status` values:

- `requested`
- `pending_approval`
- `provider_submission_pending`
- `submitted`
- `outcome_unknown`
- `succeeded`
- `failed`
- `rejected`
- `review_required`

Provider order, payment, settlement and webhook inbox statuses are separate dimensions.

---

## 4. Flow A — Tenant views an invoice and initiates online payment

### 4.1 Preconditions

- Tenant is authenticated.
- Tenant profile is verified and linked to the relevant active/authorized tenancy.
- Invoice belongs to the same organization and tenancy relationship.
- Invoice is issued and payment is allowed under its document state/policy.
- Current collectible/outstanding balance is calculated from immutable invoice total, credit/adjustment records and valid allocations.
- Requested amount/currency is validated on the server.
- Any partial-payment or allocation policy has been approved.

The tenant does not submit authoritative balance, currency, organization ownership, payment status or provider reference.

### 4.2 Sequence

~~~mermaid
sequenceDiagram
  autonumber
  actor Tenant
  participant UI as Tenant Portal
  participant API as Nestora API
  participant Auth as Session and Scope
  participant Pay as Payment Use Case
  participant DB as PostgreSQL

  Tenant->>UI: Open invoice
  UI->>API: Request invoice details
  API->>Auth: Resolve user and tenancy relationship
  Auth-->>API: Authorized tenant context
  API->>DB: Load invoice with tenant/org scope
  DB-->>API: Issued invoice and source facts
  API-->>UI: Safe invoice DTO and current balance
  Tenant->>UI: Choose Pay
  UI->>API: Create attempt + Idempotency-Key
  API->>Auth: Re-check access to invoice
  API->>Pay: Create payment intent
  Pay->>DB: Recompute eligible balance and persist attempt
  DB-->>Pay: Attempt ID and stable request identity
  Pay-->>API: Attempt result
  API-->>UI: Attempt/checkout-pending response
~~~

### 4.3 Server processing

1. Resolve the session and tenant principal.
2. Load the invoice through a tenant-scoped query; do not load an arbitrary invoice and rely only on UI hiding.
3. Verify tenancy status, tenant link and invoice relationship.
4. Recalculate collectible balance and amount permitted by the approved partial-payment rule.
5. Verify currency and any multi-invoice compatibility.
6. Require an idempotency key and bind it to the semantic request fingerprint.
7. Persist the payment attempt in a short transaction before any provider call.
8. Return a stable operation/attempt reference.
9. Continue into provider order creation outside the database transaction.

Repeated request with the same key and same semantic payload returns the existing attempt/result. Reuse with a different payload returns a conflict.

### 4.4 UI behavior

Display:
- invoice number, billing period, due date and server-calculated outstanding amount;
- selected payment amount/currency only when partial payment is approved;
- a pending state after the attempt is accepted;
- a stable attempt reference for support and status refresh.

Do not display "Paid" because the user clicked Pay or because a browser SDK callback returned success.

---

## 5. Flow B — Provider order creation and checkout

### 5.1 Order creation sequence

~~~mermaid
sequenceDiagram
  autonumber
  participant App as Payment Application
  participant DB as PostgreSQL
  participant Adapter as Razorpay Adapter
  participant Gateway as Razorpay
  actor Tenant

  App->>DB: Save attempt and idempotency key
  DB-->>App: Return payment attempt ID
  App->>DB: Mark attempt order requested
  App->>Adapter: Request order creation
  Adapter->>Gateway: Create provider order
  alt Order created
    Gateway-->>Adapter: Return order ID amount and currency
    Adapter-->>App: Return normalized order
    App->>DB: Save provider order reference
    App->>DB: Mark attempt checkout pending
    App-->>Tenant: Return public checkout details
  else Provider rejects request
    Gateway-->>Adapter: Return definitive rejection
    Adapter-->>App: Return normalized failure
    App->>DB: Save failure and mark attempt failed
    App-->>Tenant: Return safe retry guidance
  else Provider response is lost
    Gateway--xAdapter: No response received
    Adapter-->>App: Report ambiguous result
    App->>DB: Mark provider order outcome unknown
    App-->>Tenant: Show verification pending
  end
~~~

### 5.2 Provider request boundary

- Provider call happens outside any database transaction.
- Stable provider receipt/reference is derived from the internal attempt, subject to provider constraints.
- Amount and currency come from the server-calculated attempt.
- Provider credentials are held in the server-side adapter only.
- Provider order ID, account identity and safe correlation metadata are persisted after verification.
- The checkout response contains only public key ID, provider order ID, amount, currency and approved display fields.
- Never expose secret key, webhook secret, raw SDK response or internal authorization context.

Exact provider API body, signature fields, timeout mapping and current Razorpay behavior belong to `PAYMENT-INTEGRATION.md`; do not duplicate provider implementation details here.

### 5.3 Ambiguous order creation

A timeout does not prove that the provider failed to create an order.

1. Keep the same Nestora attempt.
2. Mark `provider_order_outcome_unknown`.
3. Query provider using a documented stable reference where supported.
4. Attach a unique matching order only after amount, currency and account checks.
5. If evidence is conflicting/multiple, move to `review_required`.
6. Retry only under a documented safe strategy using the same logical attempt.
7. Never create a second independent attempt/order because the UI timed out.

### 5.4 Checkout completion

The browser checkout result is a UX signal and may include provider identifiers/signature data for server verification. It is not the final source of payment success.

After possible checkout completion:
- show `Payment verification pending`;
- fetch Nestora's scoped attempt status;
- accept server-side status only;
- do not create a fresh attempt while the existing attempt remains unknown;
- let the signed webhook and/or provider server-to-server lookup drive authoritative resolution.

---

## 6. Flow C — Webhook intake and payment finalization

### 6.1 Intake and processing sequence

~~~mermaid
sequenceDiagram
  autonumber
  participant Gateway as Payment Provider
  participant Hook as Webhook Route
  participant DB as PostgreSQL Inbox
  participant Queue as Redis Queue
  participant Worker as Payment Worker
  participant Provider as Provider API
  participant App as Payment Use Case

  Gateway->>Hook: Signed event (raw bytes)
  Hook->>Hook: Verify raw-body signature and parse envelope
  Hook->>DB: Insert inbox event with unique provider/account/event ID
  alt New valid event stored
    DB-->>Hook: Stored
    Hook-->>Gateway: Acknowledge durable receipt
    Hook->>Queue: Notify processor / publish durable trigger
    Queue->>Worker: Deliver event
    Worker->>DB: Claim event with lease
    Worker->>Provider: Fetch current payment if needed
    Provider-->>Worker: Authoritative state
    Worker->>App: Process verified payment evidence
    App->>DB: Atomic payment + allocation + journal + outbox + inbox completion
    DB-->>App: Commit
    App-->>Worker: Finalized
  else Duplicate event
    DB-->>Hook: Unique event already exists
    Hook-->>Gateway: Acknowledge duplicate safely
  else Durable insert fails
    DB-->>Hook: Persistence error
    Hook-->>Gateway: Retryable server response
  end
~~~

### 6.2 Webhook intake requirements

1. Enforce HTTPS and request-size/content-type limits.
2. Read exact raw request bytes as required by provider.
3. Verify signature using the provider adapter and correct secret version.
4. Reject invalid signature before any financial mutation or queue processing.
5. Validate required event envelope and provider-account scope.
6. Insert a durable inbox record with unique provider/account/event identity.
7. Acknowledge only after persistence or duplicate recognition.
8. If PostgreSQL cannot durably store the event, return a retryable response according to provider requirements.
9. Ensure a durable scanner/outbox can discover the event if Redis publication fails after inbox commit.
10. Process business effects asynchronously and idempotently.

Provider-specific response codes, raw-body details and current delivery retry expectations are owned by `PAYMENT-INTEGRATION.md` and `WEBHOOKS-AND-IDEMPOTENCY.md`.

### 6.3 Finalization transaction

After authoritative evidence verifies a capture, one short PostgreSQL transaction must:

1. Lock/revalidate the attempt and relevant invoice/payment aggregates using the documented lock order.
2. Verify provider account, order ID, payment ID, amount and currency.
3. Check the provider payment has not already been mapped to a canonical Nestora payment.
4. Check the attempt is eligible; late/contradictory events enter the review path.
5. Create/confirm exactly one `payments` record.
6. Create only valid allocations; do not exceed payment or invoice eligible balance.
7. Record unapplied funds/review exception when confirmed funds cannot be allocated safely.
8. Post the approved balanced ledger transaction with a unique source/idempotency reference.
9. Write required audit and outbox events.
10. Mark the inbox event processed in the same atomic boundary where possible.
11. Transition the attempt to `succeeded` only when provider collection is verified and local finalization has committed.
12. Commit.

If any local financial write fails, all local effects in the transaction roll back. The external capture remains real; retry the same finalization from durable inbox/provider evidence. Never charge again.

---

## 7. Flow D — Offline cash, bank transfer or owner-collected UPI

Offline recording is a human-entered financial event. It is not a provider-verified gateway capture.

### 7.1 Sequence

~~~mermaid
sequenceDiagram
  autonumber
  actor Staff as Owner / Authorized Staff
  participant UI as Workspace
  participant API as Nestora API
  participant Auth as Permission and Scope
  participant DB as PostgreSQL
  participant Finance as Confirmation Workflow

  Staff->>UI: Record offline collection
  UI->>API: Tenant/invoice, amount, method, date, reference
  API->>Auth: Check finance permission and property scope
  Auth-->>API: Authorized
  API->>DB: Validate scope and persist offline_payment_submission
  DB-->>API: Pending submission (no payment row)
  API-->>UI: Awaiting confirmation
  Finance->>API: Confirm or reject
  API->>Auth: Verify confirmer and maker-checker policy
  Auth-->>API: Authorized decision
  API->>DB: Create confirmed payment + approved allocations + journal + audit/outbox and mark submission confirmed
  DB-->>API: Committed result
  API-->>UI: Confirmed or rejected
~~~

### 7.2 Record and validate

Required fields:
- organization, property and tenancy scope;
- tenant and invoice reference(s);
- amount and currency;
- payment method/source;
- received date/time and organization timezone semantics;
- actor who entered the record;
- external bank/UPI/cash reference where available;
- evidence reference only when policy requires it;
- idempotency key and request fingerprint;
- notes/reason limited to necessary information.

Server must:
- derive current organization context from membership;
- enforce action permission and property scope;
- verify tenant/invoice relationship;
- recompute invoice balance and currency;
- validate amount and approved allocation plan;
- detect same idempotency identity and duplicate external-reference warning;
- record the submitter and intended confirmer.

### 7.3 Canonical persistence and confirmation policy

ADR-020 selects **Option B**: the initial write creates an `offline_payment_submissions` row in `pending_confirmation`; it does not create a `payments` row. The confirm command creates exactly one canonical confirmed payment and approved financial effects. Do not use `payment_status.pending_confirmation` or `offline_payment_confirmations`.

Default maker-checker denies submitter self-confirmation. Primary Owner self-confirm is disabled unless explicitly approved with step-up verification and audit. Exact roles, amount thresholds, second approval, evidence rules, cash custody and unapplied-funds treatment remain Product/Finance decisions. See `OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md`.

Until confirmed:
- no canonical confirmed payment effect;
- no invoice allocation;
- no collection journal;
- no receipt claiming payment received.

After confirmation, create the canonical payment, approved allocations, ledger, audit/outbox records and submission transition in one transaction. A rejection remains auditable and has no confirmed collection effect.

### 7.4 Corrections

A confirmed offline payment is not deleted. A correction uses a reasoned reversal/adjustment with actor, approver where required, audit record and balanced journal. Similar amount/date is only a duplicate warning; it is not proof that two entries are the same real-world collection.

---

## 8. Flow E — Partial payments and multi-invoice allocation

### 8.1 Partial payment to one invoice

Example: invoice amount ₹10,000.

| Collection | Valid allocation | Remaining outstanding |
|---|---:|---:|
| Invoice issued | ₹0 | ₹10,000 |
| Confirmed payment A | ₹4,000 | ₹6,000 |
| Confirmed payment B | ₹3,000 | ₹3,000 |
| Confirmed payment C | ₹3,000 | ₹0 |

The invoice settlement state is derived from the issued total, valid credits/adjustments and active allocations. Do not mutate the immutable issued amount after each receipt.

### 8.2 One payment split across invoices

Example: one confirmed payment of ₹9,000 is applied as ₹6,000 to Invoice A and ₹3,000 to Invoice B.

~~~mermaid
flowchart TD
  P["Confirmed payment ₹9,000"]
  P --> A["Allocation A: ₹6,000"]
  P --> B["Allocation B: ₹3,000"]
  A --> IA["Invoice A"]
  B --> IB["Invoice B"]
  IA --> BA["Recompute Invoice A outstanding"]
  IB --> BB["Recompute Invoice B outstanding"]
~~~

Rules:
- All invoices must be eligible for the same payer/organization/security context.
- Currency must match; no implicit foreign-exchange conversion.
- Server calculates/validates the allocation plan.
- Allocation order (oldest-due-first, tenant-selected, owner-selected or other policy) must be approved.
- Active allocations cannot exceed payment eligible amount or invoice collectible amount.
- Each allocation has a stable identity and source reference.
- Multi-row checks are transaction/concurrency concerns; row-level CHECK alone cannot enforce aggregate sums.

### 8.3 Transaction sequence

1. Start transaction.
2. Lock payment and invoice aggregate rows in a stable documented order.
3. Recompute payment's available amount after active allocations/refunds/reversals.
4. Recompute each invoice's collectible/outstanding amount.
5. Validate all allocation currency, organization and payer/tenancy scope.
6. Validate the entire plan; do not partially commit an invalid plan unless a separately approved partial-acceptance contract exists.
7. Insert allocation rows with unique idempotency/source identity.
8. Post the appropriate balanced journal effects.
9. Update any derived balance projection.
10. Write audit/outbox records.
11. Commit.

A retry with the same key returns the original operation. A different allocation plan with the same key is a conflict.

### 8.4 Overpayment and unapplied funds

When confirmed payment exceeds eligible invoice balance:
- preserve the full confirmed payment;
- allocate only the permitted amount;
- represent the remainder as unapplied funds/tenant credit/suspense according to an approved model;
- create an exception or pending allocation workflow where required;
- refund/credit only under an approved policy and permission;
- never force allocation above the invoice balance or discard the excess.

**Decision required:** whether overpayment is rejected before checkout, held as tenant credit, represented as unapplied funds, or automatically refunded after review. The accounting liability and ledger mapping must be approved.

---

## 9. Flow F — Duplicate payment and concurrent checkout

Potential causes:
- repeated click or browser retry;
- same tenant opens multiple tabs;
- two API requests arrive concurrently;
- old checkout remains active after a new attempt;
- provider captures more than one payment reference;
- webhook duplicates are mistaken for duplicate captures.

### 9.1 Prevention

- One logical attempt per idempotency command.
- Same key/same payload returns the existing attempt.
- Same key/different payload conflicts.
- Provider order/payment references are unique in provider-account scope.
- Invoice payment eligibility/reservation policy is concurrency-safe.
- Status reads never create a new attempt.
- UI disables repeated submission for usability but server idempotency remains authoritative.

### 9.2 Distinguish duplicate events from duplicate money movement

| Evidence | Interpretation | Action |
|---|---|---|
| Same provider event ID delivered twice | Duplicate webhook delivery | One inbox event and one business effect |
| Different event IDs for same provider payment ID | Multiple event notifications about one payment | Deduplicate payment-level effect; preserve event evidence |
| Two distinct provider payment IDs with two captures | Possible real duplicate charge | Preserve both receipts; route extra amount to exception/unapplied handling |
| Two Nestora attempts, one provider capture | Same external collection may map to one internal payment | Reconcile against stable provider references |
| Same amount/date but different references | Similarity only | Warn/investigate; do not auto-delete |

### 9.3 Duplicate-charge resolution

1. Confirm that two distinct provider captures actually exist.
2. Verify merchant/provider account, order, payment IDs, amount and timestamps.
3. Preserve both provider receipts and webhook evidence.
4. Ensure only eligible funds are allocated.
5. Record extra collection as unapplied/exception under approved accounting model.
6. Obtain required finance approval for refund/credit.
7. Initiate refund using its own idempotency identity.
8. Reconcile refund provider result and ledger correction.
9. Notify the tenant only with verified status and safe references.

Never hide a second charge by overwriting the first payment.

---

## 10. Flow G — Payment timeout and outcome unknown

### 10.1 Key scenario

The provider may have captured money, but the browser, API response or webhook path is interrupted. The attempt remains associated with the original provider order and payment identity.

~~~mermaid
flowchart TD
  A["Customer may have completed checkout"] --> B["payment_outcome_unknown"]
  B --> C["Keep same attempt and provider references"]
  C --> D["Wait for verified webhook"]
  D -->|Event arrives| E["Verify, persist inbox, process idempotently"]
  D -->|No event in window| F["Server-side provider status lookup"]
  F --> G{Authoritative result?}
  G -->|Capture verified| H["Finalize payment and ledger once"]
  G -->|Definitive no capture| I["Transition to failed where allowed"]
  G -->|Still pending/ambiguous| J["awaiting_reconciliation"]
  J --> K{Recovery deadline reached?}
  K -->|No| F
  K -->|Yes| L["review_required and operator case"]
~~~

### 10.2 Required behavior

- Client sees `Payment verification pending`.
- Client status refresh is read-only and rate-limited.
- Server queries provider using stored attempt/order references.
- Do not create a second attempt/charge because the client timed out.
- Missing webhook is not proof of failure.
- Unknown remains unknown until authoritative evidence or controlled review.
- If provider confirms success, use the same idempotent finalization.
- If provider definitively confirms no capture, apply the allowed failure transition.
- If provider lookup is still ambiguous, retain `awaiting_reconciliation` or `review_required`.
- Escalation deadlines and polling schedule are owned by the resilience/operations documents.

### 10.3 Late success after expiry/cancellation/failure

A locally expired/cancelled/failed attempt may later receive contradictory provider success evidence.

- Never discard the event.
- Preserve the provider evidence and map it to the existing attempt where safe.
- Move to `review_required` under the canonical state machine.
- Do not automatically over-allocate a previously settled invoice.
- Record confirmed funds as unapplied/review-required where approved.
- Resolve through authorized reconciliation, allocation, credit or refund policy.

---

## 11. Flow H — Refund and partial refund

### 11.1 Preconditions

- Original payment exists and is confirmed.
- Requester is authorized for the organization/payment/resource.
- Requested amount and currency match the original payment.
- Refundable amount is calculated after previous successful and in-flight/unknown refunds under the approved reservation policy.
- Required reason, evidence and approval metadata are present.
- Maker-checker requirements are applied; requester cannot approve own request where dual control is required.

### 11.2 Refund sequence

~~~mermaid
sequenceDiagram
  autonumber
  actor Requester as Owner or Finance Staff
  participant API as Nestora API
  participant Auth as Authorization
  participant DB as PostgreSQL
  participant Gateway as Payment Provider
  participant Hook as Refund Webhook
  participant Worker as Refund Worker

  Requester->>API: Request refund with idempotency key
  API->>Auth: Check refund permission and payment scope
  Auth-->>API: Confirm authorized
  API->>DB: Lock payment and calculate refundable amount
  API->>DB: Create refund intent
  DB-->>API: Return refund operation reference
  API-->>Requester: Return refund status
  Note over API,DB: Approval is bound to payment amount currency and reason
  API->>DB: Approve refund and mark submission pending
  API->>Gateway: Submit refund outside transaction
  alt Provider accepts refund
    Gateway-->>API: Return provider refund reference
    API->>DB: Save provider reference and submitted status
  else Provider response is lost
    Gateway--xAPI: No response received
    API->>DB: Mark refund outcome unknown
  end
  Gateway->>Hook: Send signed refund event
  Hook->>DB: Verify and persist inbox event
  Hook-->>Gateway: Acknowledge durable receipt
  Worker->>Gateway: Fetch refund status when needed
  Gateway-->>Worker: Return authoritative refund state
  Worker->>DB: Finalize refund and related financial records
  DB-->>Worker: Confirm transaction committed
~~~

### 11.3 Refund processing rules

1. Create local refund intent with stable idempotency key and request fingerprint.
2. Lock/recompute original payment's refundable balance.
3. Reserve in-flight/unknown amount according to approved policy.
4. Persist requester, approver and reason.
5. Call provider outside transaction only after approval.
6. Store provider refund ID and normalized state.
7. Timeout becomes `outcome_unknown`; query the same refund identity.
8. Only authoritative provider evidence moves to `succeeded` or `failed`.
9. On success, commit the approved allocation/credit treatment and balanced journal exactly once.
10. Queue customer notification after financial commit.
11. Preserve original payment and journal history.

### 11.4 Partial and repeated refunds

Example: confirmed payment ₹10,000; first successful refund ₹2,000; maximum remaining refundable amount is ₹8,000 before considering other policy/chargeback adjustments.

| Event | Cumulative successful refund | Remaining before other holds |
|---|---:|---:|
| Initial capture | ₹0 | ₹10,000 |
| Partial refund A | ₹2,000 | ₹8,000 |
| Partial refund B | ₹3,500 | ₹6,500 |
| Final allowed refund | ₹10,000 | ₹0 |

Concurrency control must prevent two refund requests from each consuming the same remaining ₹8,000. Unknown/submitted refunds must reserve capacity according to the approved rule.

### 11.5 Refund is not invoice cancellation

A refund, allocation reversal, credit note and invoice void are separate actions. The reason determines which combination applies. Refund success must not automatically:
- delete the payment;
- erase the original allocation;
- mutate an issued invoice total;
- issue a credit note without policy;
- mark the tenancy cancelled;
- treat the original provider capture as if it never happened.

---

## 12. Flow I — Dispute and chargeback

A provider dispute/chargeback is not the same as a customer-requested refund and must have a separate evidence and resolution path.

~~~mermaid
sequenceDiagram
  autonumber
  participant Provider as Payment Provider
  participant Hook as Webhook Inbox
  participant Worker as Dispute Processor
  participant DB as PostgreSQL
  actor Finance as Finance Operations

  Provider->>Hook: Dispute/chargeback event
  Hook->>Hook: Verify signature and provider account
  Hook->>DB: Persist event and evidence reference
  Hook-->>Provider: Acknowledge durable receipt
  Worker->>DB: Create/update dispute case linked to payment
  Worker->>DB: Record amount, deadline, reason and provider evidence
  Worker-->>Finance: Alert assigned finance operator
  Finance->>DB: Review evidence and authorize response
  Finance->>Provider: Submit response through approved provider workflow
  Provider-->>Hook: Dispute outcome event
  Hook->>DB: Persist outcome event
  Worker->>DB: Post approved chargeback/reversal/fee entries
  Worker->>DB: Close or retain case with audit evidence
~~~

Rules:
- Preserve the original payment and all provider event evidence.
- Track disputed amount, currency, provider case ID, reason, evidence deadline and status in a dispute-specific model.
- Do not equate dispute opened with refund succeeded.
- Do not automatically delete allocations or reverse revenue merely because a dispute notification arrived.
- When provider funds are actually debited/withheld, record the corresponding financial event and journal according to approved accounting policy.
- Require authorized Finance review for evidence submission, acceptance, write-off or appeal.
- Bind uploaded evidence to the correct organization/payment and keep it private.
- Audit decisions, evidence access, provider responses and deadlines.

**Decision required:** chargeback model/table and statuses, evidence templates/retention, response owner, accounting treatment, fee responsibility and customer communication policy. Do not invent a persisted dispute enum before this decision.

---

## 13. Flow J — Provider success but local database failure

### 13.1 Failure windows

| Failure point | Durable state | Recovery |
|---|---|---|
| Provider capture succeeded; webhook has not arrived | Existing attempt and provider references | Poll/reconcile same attempt; no new charge |
| Webhook valid; inbox insert fails | No durable event receipt | Return retryable HTTP response so provider can redeliver; independent provider reconciliation later |
| Inbox committed; Redis enqueue fails | Durable pending inbox row | Scanner/outbox rediscovers and enqueues |
| Worker crashes before finalization transaction | Inbox remains unprocessed/lease expires | Retry same event |
| Finalization transaction fails before commit | No partial local payment/allocation/journal effects | Retry same idempotent use case |
| DB commit acknowledgement is lost | Commit outcome is unknown to caller | Re-read by attempt/provider/payment/journal idempotency identity before retry |
| Finalization commits; worker crashes before queue ack | Complete local financial state and processed inbox | Redelivery sees committed identity; no duplicate effect |
| Notification provider fails after payment commit | Payment and ledger remain committed | Retry notification independently |

### 13.2 Required recovery invariant

A provider-confirmed capture must be traceable even when Nestora's first persistence attempt fails. The system must:
- keep stable attempt/order/payment references;
- store verified event durably as soon as possible;
- use unique provider/payment and journal source identities;
- write payment, allocation, journal and outbox in one transaction;
- use reconciliation if webhook delivery is missing;
- never ask the tenant to pay again while the original result is unknown.

---

## 14. Flow K — Settlement and bank reconciliation

Capture, provider settlement and bank credit are separate financial facts.

~~~mermaid
sequenceDiagram
  autonumber
  participant Gateway as Payment Provider
  participant Import as Settlement Import
  participant DB as PostgreSQL
  participant Recon as Reconciliation Worker
  actor Finance as Finance Operations
  participant Bank as Bank Statement Source

  Gateway-->>Import: Send settlement report
  Import->>DB: Save settlement batch and immutable rows
  Bank-->>Import: Send bank statement evidence
  Import->>DB: Save bank evidence and reference
  Recon->>DB: Match captures refunds fees and settlement rows
  Recon->>DB: Save match results or exceptions
  alt Exact approved match
    Recon->>DB: Post settlement journal once
  else Mismatch or missing reference
    Recon->>DB: Create exception and preserve source facts
    Recon-->>Finance: Assign mismatch case
    Finance->>DB: Resolve case with evidence and approval
    Finance->>DB: Post approved adjustment
  end
~~~

### 14.1 Reconciliation dimensions

Match:
- provider account/merchant identity;
- provider order and payment references;
- payment capture amount and currency;
- provider settlement batch/reference;
- gross, fees, taxes-on-fee where applicable and net amount;
- refund/chargeback entries;
- destination bank account/reference and bank credit date;
- internal payment, refund and journal references.

### 14.2 Gross-to-net bridge

Illustrative relationship only:

`gross capture = provider fees + applicable fee taxes + net settlement`

The exact fee/tax treatment must come from provider evidence and approved accountant mapping. Do not alter gross captured payment to force it to equal net bank settlement.

### 14.3 Exception handling

Create a reconciliation case for:
- missing settlement;
- partial/short settlement;
- amount/currency mismatch;
- duplicate settlement row;
- unknown provider payment;
- missing internal payment;
- missing/duplicate journal;
- refund not reflected;
- bank credit mismatch.

Unmatched funds remain visible with an owner, age, evidence, status and resolution history. No automatic destructive repair.

---

## 15. Flow L — Customer status, receipts and notifications

The tenant-facing status is derived from authorized internal records, not provider raw status.

| Internal condition | Safe user-facing status |
|---|---|
| Attempt created/order requested | Payment setup in progress |
| Checkout pending | Continue checkout |
| Payment outcome unknown | Payment verification pending |
| Awaiting reconciliation | Still verifying payment |
| Review required | Payment needs review; contact/support path as approved |
| Succeeded | Payment received (subject to the committed internal result) |
| Definitive failed | Payment was not completed; retry may be offered only when safe |
| Cancelled/expired | Attempt closed; create another attempt only after the prior outcome is resolved |

Receipts:
- Issue receipt only after confirmed payment finalization.
- Receipt number/document policy requires Finance approval.
- Receipt content references original payment and allocations.
- A receipt is not a tax invoice unless the legal/accounting policy explicitly defines it as such.
- Receipt delivery is an asynchronous notification side effect.
- Email/SMS failure cannot reverse collection.
- Never include private financial details in a notification to an unverified destination.

The tenant must be able to retrieve payment status and receipt from an authorized portal even if email/SMS delivery fails.

---

## 16. Nestora SaaS subscription billing boundary

Nestora subscription charges are not tenant rent payments.

Separate:
- subscription plan/entitlement;
- organization subscription;
- subscription invoice;
- subscription payment attempt/collection;
- refund/credit;
- platform financial journal and reconciliation.

Do not allocate a landlord rent payment to a Nestora subscription invoice or use a rental payment as a subscription payment. Subscription plans/prices/commissions remain product/finance decisions; no commercial catalog is invented by these flow diagrams.

Platform Finance permissions and merchant/account configuration must remain distinct from organization finance roles.

---

## 17. Failure and edge-case matrix

| Scenario | Required behavior | Unsafe behavior to prohibit |
|---|---|---|
| Same create-attempt request retried | Return same attempt for same key/payload | Create a second charge intent |
| Same key reused with different amount | Conflict | Mutate existing attempt |
| Provider order creation times out | Unknown order outcome; query same reference | Create another unrelated order immediately |
| Browser reports success but webhook absent | Verification pending; server lookup/reconciliation | Mark succeeded from browser |
| Browser reports failure but provider capture later verifies | Process verified capture/review path | Ignore late success |
| Invalid webhook signature | Reject, no processable financial event | Queue/accept unverified event |
| Webhook ID duplicated | Acknowledge duplicate after durable receipt | Create second payment |
| Two event IDs refer to same payment | Payment-level uniqueness prevents duplicate capture record | Assume different event means different money |
| Older failure event follows verified capture | Preserve stronger verified state | Regress succeeded to failed |
| Provider captures two distinct payment IDs | Record both; investigate extra collection | Overwrite one provider reference |
| Offline payment is pending confirmation | No allocation/collection journal | Show paid before confirmation |
| Offline payment is rejected | Preserve rejection audit; no confirmed receipt | Create invoice settlement |
| Online payment and offline confirmation race | Lock/recompute and preserve both real facts; allocate within limits | Double-allocate invoice |
| Invoice settled while checkout open | Confirm capture but keep excess unapplied/review | Force allocation beyond balance |
| Partial payment | Derived outstanding decreases | Rewrite issued invoice total |
| One payment split across invoices | Validate all scopes/currency/limits in one transaction | Partial invalid plan commit |
| Refund request repeated | Return existing refund | Create second refund |
| Refund provider times out | outcome unknown; query same refund ID | Submit another refund blindly |
| Refund succeeds, ledger transaction fails | Retry same local posting idempotently | Delete original payment |
| Dispute opened | Create dispute case/evidence | Mark payment refunded |
| Settlement fee differs | Reconcile separate fee/adjustment | Change captured gross amount |
| Notification fails | Retry delivery independently | Reverse payment |
| Database commit result unknown | Re-read using stable identities | Blindly repeat with a new key |
| Redis unavailable after DB commit | Durable outbox/inbox remains discoverable | Lose committed event |
| Worker crashes after commit | Duplicate delivery no-ops | Post a second journal |

---

## 18. Transaction and idempotency checklist per flow

| Operation | Idempotency identity | Atomic local records |
|---|---|---|
| Create online attempt | Organization/payer scope + client key + request hash | Attempt + idempotency record |
| Provider order association | Attempt ID + provider account + operation version | Provider reference + attempt transition |
| Webhook intake | Provider + provider account + provider event ID | Inbox row |
| Payment finalization | Provider account/payment ID + internal attempt + posting purpose | Payment + allocations + journal + audit + outbox + inbox processed |
| Offline payment confirm | Payment/confirmation command key + payload hash | Confirmation + payment + allocations + journal + audit + outbox |
| Allocation | Payment ID + invoice ID + stable allocation command ID | Allocation/reversal + financial posting + audit/outbox |
| Refund request | Original payment + refund command key + request hash | Refund intent + reservation/approval record |
| Refund finalization | Provider account/refund ID + refund ID + posting purpose | Refund state + allocation/credit effects + journal + audit/outbox |
| Settlement import | Provider account + settlement/batch + row identity | Batch/item import record |
| Settlement posting | Settlement row/source identity + posting purpose | Journal + reconciliation status + audit/outbox |

All multi-row balance limits require concurrency control and PostgreSQL integration tests. Client-side disabled buttons and Redis locks are not the authoritative idempotency boundary.

---

## 19. Required API and operation responsibilities

Exact paths and permission keys remain in `API-ROUTES.md`. The flow-level responsibilities are:

| Operation | Principal | Core requirement |
|---|---|---|
| List own payable invoices | Tenant | Tenant/tenancy scoped query |
| Create payment attempt | Tenant | Server-calculated amount, idempotency and scope |
| Get payment attempt | Owning tenant / authorized staff | Reauthorize every status read |
| Cancel/expire attempt | Application workflow/authorized actor | Provider outcome must be checked |
| Receive provider webhook | Provider | Raw-body signature and durable inbox |
| Process payment inbox | Worker | Workload identity, idempotent finalization |
| Record offline collection | Authorized owner/staff | Property scope, actor and evidence |
| Confirm/reject offline collection | Authorized confirmer | Maker-checker/threshold policy |
| Request refund | Authorized owner/finance | Original payment, cap and idempotency |
| Approve refund | Independent authorized approver where required | Exact-payload approval |
| View refund | Owning tenant/authorized staff | Scoped status, no provider secrets |
| Import/reconcile settlement | Finance workload/operator | Durable evidence and audit |
| Replay/review financial event | Restricted Finance/Admin | Step-up, reason, approval and audit |

Status endpoints are read-only. They never create an order, capture, refund, allocation or journal.

---

## 20. Observability and operator handoff

Every critical operation should correlate:
- request/correlation ID;
- payment attempt ID;
- Nestora payment/refund ID;
- provider account alias and provider order/payment/refund/event reference;
- inbox/outbox event ID;
- worker job ID and attempt number;
- organization/tenancy/invoice identifiers under privacy controls;
- state before/after and sanitized failure classification.

Metrics and alerts should cover:
- payment attempts in unknown/awaiting/review states and their age;
- provider order-creation timeout rate;
- webhook signature rejects and inbox lag;
- duplicate provider event and payment identifiers;
- worker retry/dead-letter/backlog;
- successful capture missing local payment/allocation/journal;
- unapplied funds amount/age;
- refunds pending/unknown and aging;
- chargeback/dispute deadlines;
- settlement mismatch and reconciliation lag.

Do not log raw secrets, signatures, OTPs, card data, UPI PINs, full unredacted webhook payloads or unnecessary personal data.

Manual resolution must include assigned owner, reason, evidence references, before/after state, approver where required and immutable audit history.

---

## 21. Product and Finance decisions required before launch

The flow must not silently choose these policies:

1. Partial payment allowed at all? Which invoice types/tenancy conditions?
2. Can one online payment settle multiple invoices? Who selects allocation order?
3. How are multiple invoices ordered: oldest due, tenant-selected, staff-selected or other?
4. What happens to overpayment: reject, hold as tenant credit/unapplied funds, or refund after review?
5. Is any pending checkout amount reserved against concurrent online/offline collection? If so, when and how is it released safely?
6. Which actors can record and immediately confirm offline cash/bank/UPI?
7. When is second-person offline confirmation required?
8. What evidence is required by offline method and amount?
9. Which refund reasons and thresholds require dual approval?
10. Does a refund reverse allocation, create a credit note, create tenant credit or leave invoice collectible?
11. What is the chargeback/dispute case model, deadline owner and accounting treatment?
12. What merchant-of-record/fund-flow/settlement model has been contractually approved?
13. What receipt numbering and content are legally/operationally required?
14. What retry/reconciliation deadlines and operator SLAs are supported?
15. Which subscription billing flows exist, and what approved plan/pricing model applies?

Each decision must be recorded in the PRD/decision log or appropriate ADR and reflected in the financial domain, schema, state machine, API contract and tests.

---

## 22. Test and release acceptance matrix

| Flow | Required tests |
|---|---|
| Tenant initiates payment | Valid tenant, wrong tenant, wrong organization, issued/voided invoice, full/partial amount, currency mismatch, repeated idempotency |
| Provider order | Success, definitive rejection, timeout after provider acceptance, duplicate order lookup, mismatched amount/currency |
| Checkout callback | Forged success, wrong order, replayed callback, missing webhook |
| Webhook | Raw-body signature, invalid signature, duplicate event, two events same payment, out-of-order event, DB insert failure |
| Finalization | Exactly one payment/allocation/journal, provider capture plus DB rollback, unknown commit acknowledgement, worker crash before/after commit |
| Offline collection | Unauthorized staff, wrong property, pending confirmation, rejected, maker-checker, duplicate reference, reversal |
| Partial/split allocation | Multiple partial collections, one payment to many invoices, race for remaining balance, overpayment |
| Refund | Full/partial, concurrent refund cap, duplicate command, timeout, late success, refund success/local failure, failed provider refund |
| Dispute/chargeback | Duplicate dispute event, late event, evidence access, deadline and approval, provider debit mapping |
| Settlement | Gross/fee/net reconciliation, missing bank credit, duplicate batch, mismatch exception, adjustment approval |
| UI | Pending/unknown/success/failure/review status, no duplicate checkout, accessible errors and safe retry messaging |
| Security | Tenant isolation, organization scope, manager vs finance permission, platform vs organization boundary, worker identity |

Critical database/concurrency tests must run against PostgreSQL. Provider behavior uses deterministic fake adapters for most tests and approved sandbox environments for provider integration. No live payment credentials in CI.

### 22.1 Release gate

Do not enable live collections until the capability-specific legal and operational release packet is complete. Sandbox certification or a successful provider test does not authorize live collection.

- a dated written Indian counsel classification approves the exact legal entity, activity, merchant-of-record, provider and funds-flow arrangement, including the current RBI PA Direction and PA marketplace-business restriction;
- the applicable LEG-DEC-004 through LEG-DEC-007 and LEG-DEC-017 decisions have documented outcomes and evidence;
- raw-body webhook verification and durable inbox are proven;
- unknown outcome recovery is tested end-to-end;
- payment/allocation/journal finalization is idempotent under duplicate delivery;
- offline confirmation policy is approved;
- overpayment/unapplied funds behavior is implemented;
- refund and dispute procedures are approved and tested;
- settlement reconciliation and financial exception ownership exist;
- finance/accounting approves chart and posting mappings;
- Finance/CA approves the merchant, settlement, refund, tax and reconciliation treatment;
- Security, Engineering and Product approve the exact capability, server-side live gate, provider account and customer disclosures;
- the approval packet is linked to the exact release SHA, legal entity, provider account, environment and capability flags; an unresolved or materially changed classification keeps that flow disabled;
- monitoring, runbooks, backups and restore-gap reconciliation are ready;
- security and production readiness gates pass.

---

## 23. Related documents and ownership

- `FINANCIAL-DOMAIN.md` — source facts, balance formulas, money, allocation, refunds, deposits, ledger and finance decisions.
- `STATE-MACHINES.md` — persisted payment-attempt, offline confirmation, refund and settlement lifecycle states.
- `PAYMENT-INTEGRATION.md` — Razorpay adapter, order creation, checkout callback, raw-body signature, webhook intake, provider API and settlement integration.
- `PAYMENT-RESILIENCE-AND-RECOVERY.md` — unknown outcomes, provider recovery, crash windows, duplicate charge/refund, reconciliation, runbooks and disaster recovery.
- `WEBHOOKS-AND-IDEMPOTENCY.md` — durable inbox/outbox, unique identities, replay, event versioning and worker consumer semantics.
- `DATABASE-SCHEMA.md` and `DATABASE-CONSTRAINTS.md` — persisted entities, keys, constraints, allocation/refund caps and ledger integrity.
- `API-ROUTES.md`, `API-CONTRACTS.md`, `API-BUSINESS-LOGIC.md` — exact routes, DTOs, errors, permissions and use-case transaction boundaries.
- `AUTHORIZATION.md` and `ROLE-PERMISSIONS-MATRIX.md` — tenant, organization, platform and workload permissions.
- `AUDIT-LOGGING.md` — actor-attributed financial actions and evidence.
- `TESTING.md` — factories, database concurrency, failure injection and E2E strategy.
- `PRODUCTION-READINESS-CHECKLIST.md` and `INCIDENT-RUNBOOKS.md` — launch approval and operator recovery.

This document owns the interaction sequence and actor handoffs. It must not redefine canonical states, money rules, provider algorithms or accounting decisions already owned by the linked documents.
