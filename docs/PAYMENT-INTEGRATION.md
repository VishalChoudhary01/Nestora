# Payment Integration Specification

**Status:** Technical integration baseline; provider-specific credentials, commercial settings, and unresolved product policies require approval before production.
**Initial provider:** Razorpay
**Market/currency baseline:** India / INR
**Architecture:** Provider adapter inside the Nestora modular monolith
**Related documents:** `PRD.md`, `BUSINESS-RULES.md`, `STATE-MACHINES.md`, `DATABASE-SCHEMA.md`, `DATABASE-CONSTRAINTS.md`, `API-ROUTES.md`, `API-BUSINESS-LOGIC.md`, `PAYMENT-FLOWS.md`, `FINANCIAL-DOMAIN.md`, `AUTHENTICATION.md`, `AUTHORIZATION.md`, `LEGAL-AND-COMPLIANCE-CHECKLIST.md`

---

## 1. Purpose and scope

This document defines how Nestora integrates with an external payment provider for rental payments. It is an implementation contract for engineers and AI coding agents. It covers the provider boundary, order creation, checkout hand-off, payment verification, webhook intake, payment finalization, refunds, reconciliation, security, observability, and testing.

This document does **not** claim that a gateway account, credentials, webhook endpoint, or payment integration has already been configured.

**Regulatory and legal activation hard gate:** This document specifies a technical provider integration; it does not determine whether Nestora or a group/contracting entity may lawfully collect, aggregate, hold, route, split or settle funds for property owners or other merchants. Before enabling any live rent, security-deposit, fee, payout or other third-party merchant collection, obtain a dated written classification from qualified Indian counsel for the exact legal entity, product activity, contracts, provider role and end-to-end funds flow. The review must address the current RBI Payment Aggregator Direction, including the PA marketplace-business restriction, and must state the approved merchant-of-record, merchant-onboarding, settlement-beneficiary, custody/control and refund model. A gateway SDK, provider contract, sandbox success or provider onboarding alone is not legal approval.

Live enablement requires one release-specific approval packet with Legal, Finance, Security, Engineering and Product sign-offs and the evidence defined in `PRODUCTION-READINESS-CHECKLIST.md` §12.3. The packet must reference counsel's written opinion and the applicable `LEGAL-AND-COMPLIANCE-CHECKLIST.md` decisions (including LEG-DEC-004 through LEG-DEC-007 and LEG-DEC-017 where applicable). The live feature flag/configuration must remain disabled unless that packet is approved for the exact flow, entity, provider account and environment. If the legal classification, merchant model or marketplace separation is unresolved, the affected live flow is NO-GO.

Offline cash/bank/direct-UPI recording is not automatically equivalent to online payment aggregation: before enabling it, counsel/Finance must confirm that Nestora is only recording an owner-confirmed receipt and does not receive, control, pool, route or settle the funds (or approve the different applicable model). Nestora SaaS subscription receipts for its own supply must remain separately identified from owner rent/deposit funds and receive their own merchant/tax/provider review. See `LEGAL-AND-COMPLIANCE-CHECKLIST.md`.

The integration must support:
- Tenant-initiated online payment of one or more eligible rental invoices.
- Partial payments where product policy permits them.
- Server-created provider orders.
- Provider-confirmed payment outcomes.
- Duplicate and out-of-order webhook delivery.
- Delayed or ambiguous provider responses.
- Refund initiation and asynchronous refund confirmation.
- Reconciliation of Nestora records against provider records and settlements.
- Future replacement/addition of a provider without rewriting the financial domain.

Offline cash, bank transfer, and owner-collected UPI records are covered by the financial domain and payment flows. They must not be represented as gateway transactions.

## 2. Non-negotiable integration principles

1. **The server is authoritative.** Browser callbacks and redirect query parameters never establish payment success.
2. **Verify with the provider.** A payment becomes confirmed only after a cryptographically verified webhook or a server-to-server provider verification/reconciliation path allowed by the provider contract.
3. **Never assume a timeout means failure.** The provider may have accepted an order/payment while the response was lost.
4. **Never charge again merely because the client timed out.** Resolve the existing attempt first.
5. **Idempotency at every boundary.** Client command, provider order creation, webhook event processing, payment finalization, allocation, ledger posting, and refund command each need stable idempotency identities.
6. **No network calls inside database transactions.** Commit local intent, call the provider, then persist the outcome in a separate short transaction.
7. **Financial history is append-only.** Do not delete or overwrite confirmed payments, allocations, refunds, or posted ledger entries.
8. **Use compensating financial actions.** A database rollback cannot reverse an external charge. Refunds and ledger reversals are explicit compensating operations.
9. **Verify amount and currency.** Match the provider order, payment, internal attempt, invoice allocation plan, and currency before finalizing.
10. **Least privilege and tenant isolation.** Every payment and invoice lookup is organization-scoped and additionally checked against the authenticated tenant's tenancy relationship.
11. **Secrets never reach the client.** Provider secret keys, webhook secrets, and API credentials remain server-side.
12. **Reconcile independently of webhooks.** Webhooks are delivery signals, not the only source of truth.

## 3. Provider adapter architecture

The financial domain must depend on a Nestora-owned interface, not Razorpay SDK types.

Suggested module layout:

```text
packages/domain/payments/
  application/
    create-payment-attempt.ts
    request-provider-order.ts
    confirm-provider-payment.ts
    process-provider-webhook.ts
    request-refund.ts
    reconcile-payment.ts
  domain/
    payment.ts
    payment-state.ts
    payment-rules.ts
    payment-errors.ts
    money.ts
  infrastructure/
    payment.repository.ts
    payment-provider.factory.ts
    providers/
      razorpay/
        razorpay.adapter.ts
        razorpay.mapper.ts
        razorpay.webhook-verifier.ts
        razorpay.schemas.ts
  contracts/
    payment-provider.ts
    payment-provider.types.ts
  validation/
    payment.schemas.ts

apps/web/app/api/v1/
  payments/
  webhooks/razorpay/

apps/worker/src/
  jobs/payment-reconciliation/
  jobs/refund-reconciliation/
  processors/
```

The exact monorepo paths must be reconciled with the accepted `FOLDER-STRUCTURE.md` and package boundaries before implementation.

### 3.1 Provider interface

Expose provider-neutral operations such as:
- `createOrder(input)`
- `fetchOrder(providerOrderId)`
- `fetchPayment(providerPaymentId)`
- `verifyCheckoutSignature(input)`
- `verifyWebhookSignature(rawBody, signature, secret)`
- `createRefund(input)`
- `fetchRefund(providerRefundId)`
- `fetchSettlement(settlementReference)` where supported

Return normalized Nestora result types. Do not leak SDK response objects into domain/application layers. Preserve provider identifiers and a minimal, redacted provider metadata record for audit and reconciliation.

### 3.2 Adapter responsibilities

The Razorpay adapter owns:
- SDK/API invocation.
- Provider authentication.
- Request/response mapping.
- Provider-specific signature algorithms and header handling.
- Provider error classification.
- Timeout configuration.
- Provider API version compatibility.
- Sanitized provider diagnostics.

The application use case owns:
- Authentication and authorization.
- Invoice eligibility and amount calculation.
- Idempotency.
- Payment attempt state transitions.
- Database transactions.
- Ledger and allocation coordination.
- Outbox event creation.

## 4. Core payment data model

Use the canonical schema document for exact fields and database mappings. At minimum, keep these concepts separate:

| Record | Purpose |
|---|---|
| Payment attempt | One user-initiated attempt to pay; tracks our intent and provider order association |
| Provider order | External checkout order identifier and provider-side order state |
| Payment | Financial receipt confirmed by authoritative evidence |
| Payment allocation | Amount of a confirmed payment applied to a particular invoice |
| Webhook event | Immutable provider event inbox/deduplication record |
| Refund | Separate compensating request against an original confirmed payment |
| Settlement/reconciliation record | Evidence that provider funds were settled or require investigation |
| Ledger transaction/entries | Accounting representation of the financial event |

Do not use one `payments.status` column as a substitute for the entire attempt, provider, refund, and settlement lifecycles.

### 4.1 Money representation

- Use PostgreSQL `NUMERIC` / Prisma `Decimal` for persisted monetary values, with explicit currency.
- Use a decimal-safe money utility in TypeScript. Never use binary floating-point arithmetic for currency.
- Convert to provider minor units only at the adapter boundary using currency-specific rules.
- Validate that the amount is positive, within provider limits, and representable in the selected currency's minor unit.
- INR normally uses paise as the minor unit; do not generalize INR assumptions to every future currency.
- Define rounding once in the financial domain. Never independently round in UI, API, provider adapter, and ledger code.

## 5. Online payment lifecycle

High-level sequence:

```mermaid
sequenceDiagram
  actor Tenant
  participant Web as Nestora API
  participant DB as PostgreSQL
  participant Gateway as Razorpay
  participant Hook as Webhook endpoint
  participant Worker as Payment worker

  Tenant->>Web: Request invoice payment + idempotency key
  Web->>DB: Validate scope and reserve attempt and amount
  DB-->>Web: Attempt created (PENDING_PROVIDER_ORDER)
  Web->>Gateway: Create order (outside DB transaction)
  Gateway-->>Web: Provider order response
  Web->>DB: Persist provider order reference
  Web-->>Tenant: Checkout configuration (public fields only)
  Tenant->>Gateway: Complete checkout
  Gateway-->>Tenant: Checkout result (not authoritative)
  Gateway->>Hook: Signed webhook event
  Hook->>Hook: Verify signature over raw body
  Hook->>DB: Persist event inbox/deduplication record
  Hook-->>Gateway: Acknowledge accepted event
  Worker->>DB: Claim unprocessed event
  Worker->>Gateway: Fetch/verify payment if required
  Worker->>DB: Finalize payment + allocations + ledger + outbox
```

The webhook endpoint should acknowledge a validly authenticated event after durable inbox persistence, not after completing every downstream business operation. Invalid signatures must be rejected. If durable persistence fails, return a retryable server error so the provider can redeliver according to its documented policy.

## 6. Create payment attempt and provider order

### 6.1 Request contract

The client submits:
- Invoice IDs or a server-defined payment intent reference.
- Requested amount only if partial payment is supported; otherwise the server derives the payable balance.
- A client-generated idempotency key.
- Optional return/navigation context that is treated as untrusted presentation data.

The client must not submit an authoritative organization ID, tenant ID, invoice balance, provider order ID, provider payment ID, currency, or payment status.

### 6.2 Server validation

Within the application use case:
1. Authenticate the session.
2. Resolve the tenant identity and active tenancy server-side.
3. Load invoices by organization scope.
4. Confirm the caller is entitled to pay those invoices.
5. Confirm invoice status allows payment.
6. Recalculate outstanding balance from persisted allocations, credits, and adjustments.
7. Validate requested amount and partial-payment policy.
8. Confirm all invoices use a compatible currency and allocation plan.
9. Apply a concurrency-safe reservation/attempt policy so concurrent attempts cannot oversubscribe an invoice.
10. Persist the payment attempt and idempotency record in a short transaction.

The reservation model must be explicitly defined in the schema/domain design. A pending attempt must not permanently reduce the invoice balance. Expired or abandoned attempts must release any temporary reservation safely. Do not hold a database lock while the user is completing checkout.

### 6.3 Provider order creation

After committing the local attempt:
1. Call Razorpay outside the database transaction.
2. Use a stable provider receipt/reference derived from the Nestora attempt ID, within provider length/format constraints.
3. Pass amount in provider-required minor units and the exact currency.
4. Attach only non-sensitive metadata needed for correlation.
5. Persist the returned provider order ID and sanitized response metadata.
6. Transition the attempt to the appropriate order-created state.
7. Return only public checkout fields required by the client.

If the provider call times out, mark the attempt as `PROVIDER_ORDER_OUTCOME_UNKNOWN` (or the agreed equivalent). Do not blindly create a second provider order. A recovery worker must query the provider using a stable reference where supported, or route the attempt to a safe retry/manual-review path.

### 6.4 Client checkout response

Only return:
- Provider public key ID (never secret).
- Provider order ID.
- Amount and currency.
- Checkout display metadata.
- Nestora attempt ID.
- A safe client correlation value.

Do not return internal payment state mutation authority or any secret credential.

## 7. Checkout callback and signature verification

The checkout callback is useful for UX and correlation only.

If the provider supplies a checkout signature:
- Send the required provider identifiers/signature to the server.
- Verify using the provider's documented algorithm and secret on the server.
- Compare the returned order/payment references to the stored attempt.
- Still rely on webhook and/or server-to-server payment fetch as the authoritative confirmation policy.
- Never trust client-supplied amount, currency, status, email, phone, or invoice balance.
- Do not expose whether another user's payment reference exists.

A successful callback may show “Verifying payment” until authoritative confirmation arrives. A failed or cancelled callback must not automatically mark a payment as failed if the provider outcome is ambiguous.

## 8. Webhook intake and processing

### 8.1 Endpoint requirements

- Dedicated provider webhook route, separate from normal cookie-authenticated application mutations.
- Read the exact raw request body before JSON parsing or transformation.
- Verify signature using the correct active webhook secret and provider algorithm.
- Support secret rotation with a controlled overlap period if provider configuration allows it.
- Enforce body size limits and content-type expectations.
- Never log secrets, signatures, full payment instrument data, or unrestricted raw payloads.
- Persist the event ID, event type, provider reference, received timestamp, payload hash, and protected/minimized payload needed for processing.
- Unique constraint on provider + provider event ID.
- Store processing state and attempt count.

### 8.2 Inbox processing

1. Verify signature.
2. Parse and validate the event against a versioned provider schema.
3. Insert the event into the webhook inbox.
4. If the unique event already exists, acknowledge it without repeating effects.
5. Publish/trigger processing through a durable queue or transactional outbox.
6. Worker claims the event with concurrency-safe locking.
7. Resolve the associated attempt using stored provider references.
8. Fetch authoritative provider state when event semantics or ordering are ambiguous.
9. Validate provider order, payment, amount, currency, and internal attempt association.
10. Apply an allowed state transition and financial effects transactionally.
11. Mark the inbox event processed only when its business effects are durably committed.
12. Retry transient failures; move poison/permanent failures to a reviewable dead-letter state.

### 8.3 Out-of-order events

Never assume event arrival order equals provider state order.

- Use an explicit transition policy and provider event timestamps only as supporting evidence.
- Fetch current provider state when a stale event could regress a terminal or more advanced state.
- A failure event must not overwrite a confirmed successful payment.
- A late success event must not silently over-allocate an invoice.
- A refund event must not be interpreted as a new payment.
- Record ignored/stale events with a reason for audit.

## 9. Payment finalization transaction

Once authoritative provider evidence confirms success, execute one short database transaction:

1. Lock or concurrency-control the payment attempt and relevant invoice balance rows.
2. Verify the attempt is eligible for confirmation.
3. Verify provider payment/order references match the attempt.
4. Verify exact amount and currency.
5. Ensure the provider payment has not already been recorded.
6. Recompute remaining invoice balances and enforce allocation limits.
7. Create or transition the confirmed payment record idempotently.
8. Create payment allocations according to the stored allocation plan.
9. Post balanced ledger entries using a unique source-event/idempotency reference.
10. Update invoice derived status/balance if the chosen model stores it; otherwise calculate from immutable financial records.
11. Create outbox events for receipt, notification, and reconciliation.
12. Mark the webhook inbox event processed.
13. Commit.

If any database operation fails, the transaction must roll back all local financial effects. The provider charge remains real and must be recovered by retrying the same idempotent finalization or reconciliation—not by charging the tenant again.

If the payment succeeds externally but cannot be safely allocated because invoices were concurrently settled, place the confirmed funds into a defined unapplied/suspense state and alert reconciliation. Never discard the successful payment or force an invalid allocation.

## 10. Failure and timeout handling

| Situation | Required behavior |
|---|---|
| Order request times out | Mark outcome unknown; query/reconcile before creating another order |
| Provider returns validation error | Record safe failure; correct input/configuration before retry |
| Provider is unavailable | Preserve attempt; bounded retry with backoff; show pending/try later |
| Checkout window closes | Keep attempt pending/unknown until provider evidence or expiry policy resolves it |
| Browser says success, webhook absent | Show verification pending; server fetch/reconciliation |
| Browser says failure, webhook later succeeds | Confirm from authoritative provider evidence |
| Webhook signature invalid | Reject; security log without secrets |
| Duplicate webhook | Unique inbox key; no duplicate financial effect |
| Webhook database write fails | Return retryable error; provider may redeliver |
| Worker crashes after DB commit | Redelivery sees idempotent completed effect |
| Provider success, DB finalization fails | Retry finalization/reconcile; never charge again automatically |
| Amount/currency mismatch | Quarantine for investigation; do not allocate |
| Invoice already fully paid | Record confirmed funds as unapplied/exception; apply approved refund/credit policy |
| Refund request times out | Mark refund outcome unknown; fetch provider refund state before retry |
| Receipt email fails | Retry notification independently; payment remains confirmed |
| Settlement differs | Create reconciliation exception; do not mutate payment history |

Detailed operational retries, backoff values, attempt limits, alert thresholds, and runbooks belong in `PAYMENT-RESILIENCE-AND-RECOVERY.md` and must be approved before production.

## 11. Partial payments and multi-invoice allocation

The server owns the allocation plan.

- A single confirmed provider payment may be allocated to multiple invoices only when the product policy and currency rules allow it.
- Multiple confirmed payments may settle one invoice.
- Allocation sum must never exceed the confirmed payment's unrefunded/unallocated amount.
- Invoice allocation sum must never exceed the collectible amount after credits and adjustments.
- Allocation changes after posting must be represented by reversal/reallocation entries, not destructive updates.
- If an excess amount is received, record unapplied funds and follow an explicit refund/credit workflow.
- Define allocation order (oldest due first, user-selected, or another approved policy) before implementation. Do not silently invent it.

Example: ₹10,000 invoice with confirmed allocations of ₹4,000 and ₹3,000 remains outstanding by ₹3,000. It becomes paid only when valid allocations/credits settle the full amount.

## 12. Refund integration

Refund is a separate lifecycle, not a reversal of the original payment row.

1. Authorize refund requester and apply any required approval threshold.
2. Lock original payment and calculate refundable balance from confirmed payment less prior successful/pending refunds and any policy-defined exclusions.
3. Create a refund intent with a unique idempotency key.
4. Commit the local intent.
5. Call provider outside the transaction.
6. Persist provider refund reference and state.
7. Verify asynchronous webhook or fetch refund state.
8. On confirmed refund, post the appropriate reversal/adjustment ledger entries.
9. Update invoice/customer balance according to the approved refund allocation policy.
10. Issue refund confirmation and audit record.

Never retry an ambiguous refund by creating another refund blindly. Query provider state first. A refund failure must not erase the original payment.

## 13. Settlement and reconciliation

Payment success and bank settlement are different facts.

Maintain separate states for:
- Provider payment captured/confirmed.
- Refund requested/processed.
- Provider settlement created.
- Settlement paid/received by the expected bank account.
- Reconciliation matched, unmatched, or exception.

Reconciliation must compare:
- Nestora payment reference.
- Provider order/payment IDs.
- Gross amount and currency.
- Provider fee and tax components where supplied.
- Refunds and adjustments.
- Net settlement amount.
- Settlement batch/reference and date.
- Expected destination/owner settlement model.

Do not assume the gateway settles directly to a property owner. The commercial model and merchant-of-record/funds-flow design must be confirmed with the provider and legal/finance advisors before launch. Nestora's ledger must reflect the actual approved funds flow.

## 14. Security and compliance controls

- Keep API key secret and webhook secret in managed server-side secrets.
- Use separate test and live credentials.
- Restrict production secret access to deployment/worker identities that need it.
- Rotate secrets with documented overlap and verification procedures.
- Verify webhook signatures against raw bytes exactly as required by the provider.
- Use HTTPS for all callbacks and provider endpoints.
- Validate amounts, currencies, identifiers, and state transitions server-side.
- Apply rate limits to payment-attempt creation and status polling.
- Avoid leaking payment existence across users or organizations.
- Never store card numbers, CVV, UPI PIN, banking passwords, or other payment credentials.
- Store only provider references and minimum required payment metadata.
- Redact PII and provider payloads in logs.
- Restrict webhook replay tools to authorized operators and audit every replay.
- Review provider contractual, regulatory, KYC, settlement, chargeback, and refund requirements before production.

## 15. API surface

The exact route inventory is maintained in `API-ROUTES.md`. Expected responsibilities include:

| Route responsibility | Caller | Notes |
|---|---|---|
| Create payment attempt/order | Authenticated tenant | Server calculates payable amount and scope |
| Get payment attempt status | Owning tenant / authorized staff | Scoped response; no provider secrets |
| Cancel/expire attempt | Authorized application workflow | Cancellation does not prove provider payment failed |
| Razorpay webhook | Provider | Raw-body signature verification; no user session |
| Request refund | Authorized owner/finance role | Approval policy and idempotency |
| Get refund status | Authorized tenant/staff | Scoped response |
| Internal reconciliation | Worker/service identity | Never public |
| Admin replay/review | Privileged finance operations | Step-up, reason, audit, dual approval where required |

Use consistent API envelopes and error codes from `API-CONTRACTS.md`. Financial mutation endpoints require idempotency keys and request IDs.

## 16. Observability and operations

Emit structured events with correlation IDs:
- payment_attempt.created
- provider_order.requested
- provider_order.created
- provider_order.outcome_unknown
- checkout.callback.received
- webhook.received
- webhook.signature_rejected
- webhook.duplicate
- webhook.processing_failed
- payment.confirmed
- payment.unapplied
- payment.allocation.created
- refund.requested
- refund.outcome_unknown
- refund.confirmed
- reconciliation.mismatch
- settlement.matched

Monitor:
- Pending attempts older than expected.
- Provider order outcome-unknown count.
- Webhook signature failures and processing lag.
- Webhook dead-letter count.
- Confirmed payments without allocations.
- Duplicate provider references.
- Allocation/ledger invariant failures.
- Refunds stuck in unknown/pending states.
- Settlement mismatches.
- Provider API latency and error rate.

Alert thresholds and escalation windows must be configured from observed provider SLAs and business risk; do not hardcode arbitrary production thresholds in this specification.

## 17. Testing requirements

### Unit tests
- Amount conversion and currency minor units.
- Provider error classification.
- Signature verification success/failure.
- State transition guards.
- Allocation calculations.
- Refundable amount calculations.
- Idempotency key behavior.

### Integration tests against PostgreSQL
- Concurrent attempts for one invoice.
- Duplicate provider payment reference.
- Duplicate webhook event.
- Out-of-order success/failure events.
- Payment finalization rollback.
- Successful provider payment with failed local transaction, then retry.
- Allocation cap and invoice balance constraints.
- Refund cap under concurrent requests.
- Ledger balance and unique source-event posting.
- Organization and tenant isolation.

### Provider contract tests
- Order creation request mapping.
- Timeout and ambiguous response behavior.
- Payment fetch and verification.
- Webhook raw-body signature verification.
- Refund request and fetch.
- Provider error mapping.
- Test-mode credential isolation.

### End-to-end scenarios
1. Tenant pays full invoice.
2. Tenant pays invoice in partial installments.
3. One payment settles multiple invoices, if approved.
4. Browser closes during checkout.
5. Browser reports success but webhook is delayed.
6. Duplicate webhook delivery.
7. Provider confirms success while Nestora DB is temporarily unavailable.
8. Refund request times out but provider later confirms it.
9. Receipt delivery fails while payment remains confirmed.
10. Settlement report does not match Nestora records.

Use provider sandbox/test mode and deterministic fixtures. Never use production payment credentials in automated tests.

## 18. Implementation sequence

1. Confirm provider account, merchant/funds-flow model, supported methods, webhook events, refund capabilities, settlement reports, and commercial requirements.
2. Finalize payment attempt, payment, webhook inbox, refund, settlement, and idempotency schema.
3. Implement money utilities and provider-neutral contracts.
4. Implement Razorpay adapter in test mode.
5. Implement payment-attempt and order-creation use cases.
6. Implement webhook raw-body verification and durable inbox.
7. Implement idempotent payment finalization and ledger posting.
8. Implement status fetch and reconciliation worker.
9. Implement refunds and refund reconciliation.
10. Implement settlement matching and operational review tools.
11. Run failure-injection, concurrency, security, and end-to-end tests.
12. Complete the dated Legal classification and written fund-flow approval, Finance reconciliation/accounting approval, Security review, Engineering verification and Product scope approval before enabling any live flow. Record approvals in the release packet; unresolved or expired review is NO-GO.

Do not enable live payments until all launch gates below pass.

## 19. Production launch gates

- [ ] Dated written Legal classification is approved for the exact legal entity, product activity, merchant-of-record, provider and funds flow; the opinion explicitly assesses the current RBI PA Direction and PA marketplace-business restriction.
- [ ] LEG-DEC-004 through LEG-DEC-007 and LEG-DEC-017 (where applicable) have recorded outcomes, owners, source/version, rationale and evidence; unresolved applicability is not treated as N/A without counsel's reason.
- [ ] Merchant account, provider contract, merchant onboarding and actual funds-flow model approved by Legal and Finance; provider onboarding alone is not sufficient.
- [ ] Settlement beneficiary, account owner, custody/control, split/netting/fee deduction, refund authority and dispute responsibilities match the approved legal model.
- [ ] Release-specific Legal, Finance, Security, Engineering and Product sign-offs are recorded against the exact commit, provider account, environment and enabled capability.
- [ ] Server-side live-payment feature gate is blocked unless the approved release evidence exists; no client-controlled flag may bypass it.
- [ ] Test/live credentials isolated and managed securely.
- [ ] Webhook endpoint registered and signature tests pass.
- [ ] Raw-body verification verified in deployed runtime.
- [ ] Idempotency and duplicate-event constraints tested against PostgreSQL.
- [ ] Concurrent payment attempts cannot over-allocate invoices.
- [ ] Unknown provider outcomes are reconciled without duplicate charges.
- [ ] Payment success and settlement are modelled separately.
- [ ] Refund timeout and duplicate-refund scenarios are tested.
- [ ] Ledger entries balance and are immutable after posting.
- [ ] Reconciliation worker, alerts, and manual exception queue are operational.
- [ ] Support/finance runbooks and privileged replay audit are ready.
- [ ] Privacy, security, provider, legal, and finance reviews are complete.

## 20. Decisions requiring explicit approval

Do not silently invent these policies during implementation:

1. Obtain counsel's dated classification of each relevant Nestora legal entity and whether the exact activity is PA business, marketplace/e-commerce activity, agent/technology activity or another role; do not infer from product labels.
2. Confirm Razorpay account/product and whether Nestora is merchant for its own supply or facilitating/collecting for owner merchants.
3. Confirm the legal and contractual funds-flow model, settlement destination, who receives/controls funds, and whether each owner needs a separate merchant account/sub-account arrangement.
4. Record how the RBI PA marketplace-business restriction is satisfied in the actual entity and activity structure, or keep the conflicting capability disabled until counsel approves a compliant alternative.
3. Confirm whether partial online payments are enabled.
4. Confirm whether one payment can settle multiple invoices.
5. Confirm invoice allocation order when the tenant has multiple outstanding invoices.
6. Confirm whether overpayments become tenant credit, unapplied funds, or refund liability.
7. Confirm cancellation/expiry policy for pending payment attempts.
8. Confirm whether offline UPI is recorded as a manual payment or integrated with a provider flow.
9. Confirm refund approval thresholds and maker-checker requirements.
10. Confirm chargeback/dispute handling and evidence retention.
11. Confirm provider-supported webhook events and retry schedule against current Razorpay documentation.
12. Confirm payment fee, GST, and accounting treatment with finance/tax advisors.

These decisions affect schema, ledger postings, customer experience, provider configuration, and compliance. Track them in the product decision log before production.

---

## AI and developer implementation instructions

When implementing this specification:

- Inspect the current repository and accepted ADRs before changing code.
- Use TypeScript strict mode; do not introduce JavaScript implementation files.
- Follow Nestora's existing module and package boundaries.
- Do not call Razorpay directly from React components or generic route handlers.
- Keep provider SDK types inside the Razorpay adapter.
- Do not mark payments successful from client callbacks.
- Do not retry an unknown payment/refund by creating a new provider operation until the original outcome is resolved.
- Do not perform gateway network calls inside Prisma transactions.
- Use database uniqueness, transaction isolation/locking, and idempotency—not only application checks—to prevent duplicate financial effects.
- Do not delete confirmed financial records or mutate posted ledger history.
- Add unit, PostgreSQL integration, provider contract, and end-to-end tests for every failure path.
- Update schema, migration, API contract, state machine, financial domain, and runbook documents together when behavior changes.
- If this document conflicts with an accepted ADR, stop and propose an ADR amendment rather than silently choosing one.
