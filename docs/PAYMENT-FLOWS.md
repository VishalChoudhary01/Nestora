# Payment Flows

**Financial source of truth:** `FINANCIAL-DOMAIN.md` owns invoice balance, allocation, refund, deposit, expense and ledger rules. This file owns end-to-end payment interaction sequences; provider transport and recovery details remain in `PAYMENT-INTEGRATION.md` and `PAYMENT-RESILIENCE-AND-RECOVERY.md`.

## Offline payment
1. Authorized owner/manager selects tenant, tenancy, invoice(s), amount, method, and received date.
2. Server validates organization/property scope, invoice balance, currency, and actor permission.
3. Create payment and allocations transactionally with idempotency key.
4. Record actor/confirmation metadata and audit event.
5. Post balanced ledger entries.
6. Queue receipt and notification.

Methods may include cash, bank transfer, UPI collected directly, and other configured manual methods. Manual records must identify who entered and confirmed them.

## Online Razorpay payment
1. Tenant requests payment for invoice balance.
2. Server creates provider order with amount/currency and internal reference.
3. Client completes provider checkout.
4. Provider sends webhook.
5. Verify signature against raw request body.
6. Deduplicate provider + event ID; validate order, amount, currency, and payment reference.
7. In a transaction, record confirmed payment, allocate to invoices, and post ledger.
8. Queue receipt/notification and reconciliation.

A browser redirect or client callback is never sufficient proof of payment success.

## Partial and split allocation
Invoice ₹10,000 may receive ₹4,000 + ₹3,000 + ₹3,000. It is paid only when valid allocations/credits settle the amount due. One payment can allocate across multiple invoices. Prevent allocation totals exceeding confirmed payment value.

## Refunds
Refunds reference original payment, validate remaining refundable amount, and retain provider refund ID/state. Record reversal/adjustment journal entries; never delete original payment.

## Idempotency and failures
Require idempotency keys for financial commands. Webhook events are unique by provider/event ID. Handle duplicate and out-of-order events safely. Retry transient failures; use reconciliation for missing/ambiguous provider states. Do not hold DB transactions open while calling gateway APIs.
