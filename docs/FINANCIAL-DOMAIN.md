# Financial Domain

## Core model
Invoice, payment, payment allocation, refund, security deposit, expense, and ledger journal are separate records. Do not treat a payment as an invoice or assume one payment settles exactly one invoice.

## Invoices
Generated from versioned rent schedules. Store billing period, issue/due dates, itemized lines, currency, totals, and immutable issued snapshot. Rent changes affect future invoices only. Use unique tenancy + invoice type + billing-period identity for idempotent generation.

## Payments and allocation
One invoice may receive multiple partial payments; one payment may be allocated to multiple invoices. Allocation sum cannot exceed confirmed/captured payment amount. Invoice balance is derived from issued total less valid allocations/credits/adjustments. Payment status comes from verified provider event or authorized manual confirmation.

## Offline collection
Record method, amount, currency, received date, actor, confirmer, notes/reference, and allocation. Define whether entry requires a second confirmation based on role/risk policy. Preserve audit trail.

## Refunds
Refund references original payment, amount, reason, provider state, actor, and timestamps. Cumulative refunds cannot exceed refundable captured amount net of prior refunds. Refunds reverse appropriate ledger effects; never delete original payment.

## Security deposits
Separate liability/held-funds accounting from rent revenue. Record expected, received, deductions, partial/full refunds, and transaction history. Deposit disposition is tied to tenancy move-out workflow.

## Double-entry ledger
Each posted journal has at least two entries and balances debits to credits per currency. Example gateway collection: debit gateway clearing, credit tenant receivable; settlement: debit bank, debit fees expense, credit gateway clearing. Direct owner cash/bank collections use the appropriate asset account. Corrections use reversing/adjusting journals.

## Reliability
Financial writes use transactions, idempotency keys, unique provider event IDs, row locking/conditional updates where needed, and reconciliation. Decimal values must be handled with Prisma Decimal or a decimal library; never JS floating-point.
