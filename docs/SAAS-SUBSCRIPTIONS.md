# Nestora — SaaS Subscriptions, Plans and Entitlements Specification

**Status:** Proposed product, domain and implementation contract; commercial, tax, billing and access policies require approval  
**Milestone:** M9 — SaaS subscriptions and platform administration  
**Market baseline:** India first · INR default · Organization timezone for customer-facing billing dates  
**Architecture:** TypeScript strict · modular monolith · PostgreSQL/Prisma · provider adapter · durable workers  
**Billing boundary:** Nestora subscription receivables are separate from organization rental receivables and tenant collections.

**Related source-of-truth documents**
- PRD.md owns product intent, commercial scope and the decision not to preselect plan names/prices/quotas.
- BUSINESS-RULES.md owns BR-SUB-001..005 and cross-domain invariants.
- STATE-MACHINES.md owns subscription lifecycle states and valid transitions.
- DATABASE-SCHEMA.md and DATABASE-CONSTRAINTS.md own persisted fields, relationships, uniqueness and database integrity.
- API-ROUTES.md owns the canonical organization and platform subscription route inventory.
- API-BUSINESS-LOGIC.md owns application use cases and transaction orchestration.
- ROLE-PERMISSIONS-MATRIX.md and AUTHORIZATION.md own security planes, permissions and scope.
- ADMIN-GOVERNANCE.md owns privileged platform finance, approval and adjustment controls.
- FINANCIAL-DOMAIN.md owns money, invoice/payment separation, accounting and journal invariants.
- PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md and WEBHOOKS-AND-IDEMPOTENCY.md own provider transport and distributed recovery.
- PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md owns human finance procedures.
- IMPLEMENTATION-ROADMAP.md owns delivery sequencing and acceptance gates.

> This document defines a target design. It does not claim that subscription plans, billing, entitlements, payment processing, platform finance controls or a subscription ledger are implemented. It does not set final plan names, prices, quotas, trial lengths, tax rates, grace periods or commercial promises. Those require explicit product and qualified finance/legal approval.

---

## 1. Purpose

Nestora may charge owner organizations for access to SaaS capabilities. This document defines how plan catalogues, published plan terms, subscriptions, entitlements, usage, recurring invoices, subscription payments, refunds, credits, platform finance operations and entitlement enforcement work together.

The domain must answer:

1. Which plan version did an organization accept?
2. What features and limits were included in those accepted terms?
3. Which capabilities may the organization use now?
4. How is usage measured, deduplicated and compared with limits?
5. When does a subscription period start and end?
6. Which invoice represents the subscription charge for that period?
7. Has that invoice been paid, partially paid, credited, refunded or left unresolved?
8. What happens after a renewal payment fails or its provider outcome is unknown?
9. What happens when an organization upgrades, downgrades, cancels or reaches a quota?
10. Who may manage plans, adjust a subscription, approve a credit/refund or inspect billing evidence?
11. How does Nestora prove that subscription activity never mutates tenant rent, deposit or property-owner accounting records?

The domain must be auditable and safe under retries, concurrent usage, payment-provider failures, delayed webhooks and plan changes.

## 2. Non-negotiable invariants

1. **BR-SUB-001 — Billing separation:** Nestora SaaS subscription billing is not tenant rent billing. Their invoices, payment intents/receipts, permissions, ledgers, reports and customer communications remain distinct.
2. **BR-SUB-002 — Server-side entitlements:** A feature is permitted only after server-side entitlement evaluation. UI hiding or client-side plan state is never enforcement.
3. **BR-SUB-003 — Independent states:** Subscription lifecycle, subscription invoice state, subscription payment state, provider state and entitlement evaluation are separate dimensions.
4. **BR-SUB-004 — No destructive downgrade:** Downgrading or suspending a plan does not delete excess properties, units, tenants, invoices, agreements, payments, deposits or historical data. New actions are limited by the approved policy.
5. **BR-SUB-005 — Effective-dated and audited changes:** Plan changes and subscription changes have explicit effective dates, actor attribution and audit events.
6. Published plan terms are versioned and immutable once offered/accepted. A new price or entitlement definition creates a new version.
7. An existing subscription remains bound to the plan version and commercial terms it accepted until an explicit change becomes effective.
8. Every quota has a documented unit, scope, counting rule, effective window and concurrency strategy.
9. Usage is derived from authoritative records or idempotent usage events; frontend counters are not authoritative.
10. A renewal invoice is generated at most once for its subscription and billing period.
11. A payment attempt is not proof of collection. Only verified provider evidence or an approved offline/platform finance path can confirm receipt.
12. A provider timeout is an unknown outcome, not failure. Never submit a second charge merely because the first request timed out.
13. Subscription payment confirmation cannot allocate to a rental invoice.
14. Subscription refunds, credits and adjustments preserve their source invoice/payment and audit trail.
15. Subscription suspension changes entitlement policy only. It does not modify tenant access to already-issued rent invoices, receipts, agreements or tenancy history unless a separate security/legal rule requires it.
16. Platform Finance is not an organization Accountant. Platform permissions do not grant access to the organization's rent records.
17. Do not invent pricing, GST/tax treatment, auto-renewal consent, trial policy, cancellation rights or statutory disclosures.
18. The provider adapter may share transport/infrastructure code, but subscription and rental financial aggregates remain separate.

## 3. Scope and non-goals

### In scope

- Plan catalogue and immutable published versions.
- Feature entitlements, quotas and metered usage definitions.
- Organization subscription lifecycle and scheduled plan changes.
- Trial, renewal, grace, payment failure, suspension and cancellation behavior.
- Subscription invoices, items, credits and adjustments.
- Subscription checkout, provider payment attempts, verified payments and refunds.
- Usage event capture, counters, reconciliation and quota enforcement.
- Platform plan management and finance operations.
- Customer billing portal routes and subscription statements.
- Audit, privacy, reporting, tests, migration and release gates.

### Explicitly out of scope until separately approved

- Final plan names, marketing copy, price points, currency list, billing frequency or free-tier offer.
- Marketplace commission or transaction-based monetization.
- Revenue share or collection of rent on behalf of owners.
- Wallets, stored value, escrow, pooled funds or regulated fund custody.
- Exact GST/tax rates, tax classification, statutory invoice language, withholding or legal accounting advice.
- Automated collections through a payment method without reviewed customer authorization and provider capability.
- Arbitrary discounts, coupons, partner pricing or negotiated contracts without a defined approval/audit model.
- AI-based plan recommendations or usage-based price optimization.
- Deleting customer data or preventing essential access solely because a plan limit was exceeded.

## 4. Domain boundaries and trust planes

### 4.1 Organization control plane

The owner organization is the customer of Nestora. The organization owner or an explicitly delegated user may:

- Read the organization's current subscription, plan, renewal date and entitlement summary.
- Review available published plans and eligible upgrades/downgrades.
- Start checkout, request a plan change, cancel or reactivate under approved policy.
- Read subscription invoices, credit notes, payment history and receipts.
- Manage the billing contact or authorized payer only through a verified and audited workflow.

An organization ID in a URL is a selector, not proof of authority. Every read/mutation must resolve an active organization membership, exact permission and current organization state on the server.

### 4.2 Platform control plane

Platform product/billing administrators own catalogue and policy operations. Platform Finance Operations owns subscription receivables, provider reconciliation, refunds/credits and finance reports within its platform grant.

- Platform Super Admin is not the routine plan editor or finance operator.
- Platform Admin does not automatically receive unrestricted financial adjustment authority.
- Support Agent access is case-scoped and does not imply plan/ledger mutation.
- Platform Finance does not automatically become an organization member or gain access to tenant rent ledgers.
- Plan publication, price changes, backdated changes, manual subscription adjustments and financial credits require explicit permissions, reason and approval policy.

### 4.3 Separate organization subscription identity from rental identity

An organization can be a Nestora subscriber while also collecting rent from tenants. These are independent relationships:

- Organization → Nestora subscription → subscription invoice → subscription payment.
- Organization → property/tenancy → rent invoice → tenant payment → allocation.

Do not reuse rent invoice IDs, payment allocation IDs, tenant identifiers or owner rent-account balances as subscription billing references. Provider references must be scoped by merchant account and financial product/domain.

## 5. Actors and permission boundaries

| Actor | Allowed responsibilities | Default restrictions |
|---|---|---|
| Organization Primary Owner | View billing, choose eligible plan, manage subscription and authorized payment method | Cannot edit global plan catalogue or another organization's subscription |
| Delegated billing manager | Only subscription capabilities explicitly granted | No inherited authority from general property Manager role |
| Organization Accountant | Read billing documents only when separately granted | No automatic subscription checkout, cancellation, plan change or platform finance access |
| Platform Product/Billing Admin | Create plan drafts, review/publish versions and configure entitlements within approved authority | Cannot silently alter already accepted subscription terms or approve own protected change |
| Platform Finance Operations | Reconcile subscription invoices/payments/refunds, prepare approved adjustments and finance reports | Cannot access organization rent books or promote own privilege |
| Platform Super Admin | Emergency governance and protected global operations | No routine bypass of financial evidence, approval, audit or immutable records |
| Platform Support Agent | Case-scoped read-only billing investigation when approved | No payment, refund, credit or plan mutation by default |
| Provider webhook/worker | Verify provider events and process durable billing commands | Workload identity only; no trust in user IDs supplied in event payload |

Canonical permission families already present in ROLE-PERMISSIONS-MATRIX.md and API-ROUTES.md include:

- Organization: subscription.read, subscription.manage, subscription.invoice.read, subscription.payment.read.
- Platform: platform.subscription.read, platform.subscription.manage, platform.subscription.adjust.

The permission registry and governance policy remain authoritative. The keys above are not a grant to every user with a similar role title.

## 6. Product catalogue and plan versioning

### 6.1 Stable plan identity

A plan is a stable product identifier, not a mutable collection of terms. A plan may have multiple versions over time.

Recommended conceptual fields:

| Field | Purpose |
|---|---|
| planId | Stable internal plan identity |
| planKey | Immutable machine identifier, unique across catalogue |
| displayName | Customer-facing name; versioned/published copy if displayed contractually |
| status | Draft, published, retired or archived according to catalogue policy |
| version | Monotonic version identifier |
| effectiveFrom/effectiveUntil | Date/time window in which a version may be offered |
| billingCadence | Approved interval and anchor rule |
| price | Exact decimal amount and currency |
| taxTreatmentKey | Reference to approved tax policy/mapping, not a hard-coded tax guess |
| entitlementSet | Immutable collection of features, limits and configuration |
| termsVersion | Versioned customer-facing terms/summary |
| publishedAt/publishedBy | Publication evidence |
| createdAt/updatedAt | Audit timestamps |

Do not overwrite a published version. Create a new version for changed price, cadence, included features, usage limits, trial terms or customer-facing contractual details.

### 6.2 Plan publication workflow

Suggested catalogue lifecycle:

- Draft: editable by authorized catalogue operator.
- In review: awaiting required product/finance/legal approval.
- Published: available for new eligible subscriptions and permitted changes.
- Retired: unavailable for new subscriptions; existing subscriptions continue under their bound version unless a reviewed migration/notice policy applies.
- Archived: hidden from normal catalogue views but retained for history and audit.

Publishing must capture approver(s), effective date, terms, price/currency, tax policy reference, entitlement snapshot and an immutable version identity. A plan cannot be made available until required review gates pass.

### 6.3 Price and contract change policy

Never assume a new catalogue price applies to existing subscribers.

The product owner must choose and document:
- Whether existing subscriptions are grandfathered.
- Whether a price increase requires explicit re-consent or notice.
- Notice period and effective date.
- Whether price decreases apply automatically or only at renewal.
- How a retired plan maps to an available replacement.
- Whether an organization may remain on a retired version indefinitely.
- What happens when a plan's feature is removed for legal/security reasons.

A background job must not silently rebind subscriptions to the newest plan version.

## 7. Entitlement model

### 7.1 Entitlement types

Every entitlement definition must declare a stable key, type, unit, scope, evaluation rule and failure policy.

| Type | Example shape | Evaluation |
|---|---|---|
| Boolean capability | Feature enabled/disabled | Allow only when enabled in effective subscription snapshot |
| Quantity limit | Maximum active properties | Compare authoritative current count to configured limit |
| Metered quantity | Events or processed units in a period | Compare deduplicated usage in the configured window |
| Configuration | Allowed options or capability parameters | Validate requested value against immutable entitlement configuration |

Examples are illustrative feature families only. They do not imply the initial plan catalogue or numerical limits.

### 7.2 Entitlement definition contract

Each entitlement key must define:

- Stable key and human-readable explanation.
- Data type and unit of measure.
- Scope: organization, property, user, seat, action, or billing period.
- Counting source and whether archived/soft-deleted resources count.
- Window: current period, rolling interval, lifetime, instantaneous active count or another explicitly named window.
- Enforcement point and command/query behavior.
- Limit-exceeded response and customer-visible explanation.
- Whether usage can be reserved before asynchronous work.
- Whether a grace/overage exception is supported.
- Metering event identity and deduplication rule.
- Whether a change takes effect immediately or at the next subscription boundary.

An entitlement with no clear counting definition cannot be shipped. Do not count UI rows or cached dashboard values as the source of truth.

### 7.3 Entitlement evaluation

The server resolves effective entitlement from:

1. Active organization identity and subscription.
2. Current subscription state and effective period.
3. Bound immutable plan version.
4. Approved trial/grace/override terms, if any.
5. Entitlement key and configured limit.
6. Authoritative usage/counter state.
7. Any explicit suspension/legal/security restriction.

The result should be a typed decision such as:

~~~ts
type EntitlementDecision =
  | {
      allowed: true;
      entitlementKey: string;
      limit: number | null;
      used: number | null;
      remaining: number | null;
      effectiveAt: string;
      source: "plan" | "trial" | "approved_override";
    }
  | {
      allowed: false;
      entitlementKey: string;
      reason:
        | "SUBSCRIPTION_INACTIVE"
        | "FEATURE_NOT_INCLUDED"
        | "LIMIT_REACHED"
        | "USAGE_UNAVAILABLE"
        | "ORGANIZATION_RESTRICTED";
      effectiveAt: string;
    };
~~~

This is an illustrative contract. The implementation must use canonical API error/result types from API-CONTRACTS.md and ERROR-HANDLING.md.

### 7.4 Enforcement points

Evaluate entitlement in the server-side application use case immediately before the protected operation. Re-check at commit/reservation time for mutable quota constraints.

Examples:
- Creating an additional property is a write and must evaluate the property limit transactionally.
- Viewing an existing property should not fail merely because the organization is over its current creation limit.
- Creating a staff member/seat must use the same authoritative quota unit and reservation method.
- Reading an invoice or exporting a required financial record must not be blocked by an unrelated feature quota.
- A worker that creates records must evaluate the same entitlement as an HTTP request.
- Client-side cached entitlement state is presentation only; it never authorizes a command.

### 7.5 Limit exceeded behavior

The platform must decide per entitlement whether over-limit behavior means hard block, warning, grace, paid overage or a scheduled downgrade. Do not invent universal behavior.

Safe baseline until a decision is approved:
- Block new actions that would exceed a hard limit.
- Do not delete or invalidate existing resources.
- Preserve reads and exports necessary to understand the current account and its financial/legal records.
- Return a stable error with the entitlement key and safe upgrade/support guidance.
- Record a privacy-safe usage/limit decision for operational diagnostics.
- Do not silently bill for overages.

## 8. Usage metering and quota integrity

### 8.1 Source-of-truth counting

For each metered entitlement, choose one authoritative source:
- A live query against active source records.
- A transactionally maintained aggregate counter.
- A durable usage-event stream with a rebuildable projection.
- A period snapshot generated from authoritative source records.

Do not maintain a manually editable count separate from the source resources.

### 8.2 Idempotent usage events

If usage is event-based, each event needs:
- Stable event ID and schema version.
- Organization and entitlement key.
- Source aggregate/type and source ID.
- Quantity and unit.
- Occurred-at and accepted-at timestamps.
- Period/window identity.
- Idempotency/deduplication identity.
- Correlation/causation reference.
- Actor or workload identity where relevant.

A repeated event must not increase usage twice. A correction is a compensating usage event or rebuilt projection, never mutation of an accepted source event without history.

### 8.3 Concurrent quota reservation

For quotas enforced during create/update:
1. Resolve the organization's current effective entitlement.
2. Lock or atomically reserve the relevant quota bucket/counter.
3. Recompute current usage and pending reservations.
4. Check whether requested quantity would exceed limit.
5. Create resource and commit reservation/usage in one transaction where possible.
6. Release reservation if the operation fails before commit.
7. Make retry with the same idempotency identity return the original result.
8. Test competing requests with separate PostgreSQL connections.

A SELECT COUNT(*) followed by an unrelated INSERT is not a concurrency-safe limit check.

### 8.4 Usage correction and period rollover

Usage periods use the billing period boundaries defined by the subscription, not server-local wall-clock assumptions. Rollover must be idempotent, preserve historical usage, and make the prior period reproducible. Corrections after period close require a new adjustment/correction record and must not rewrite an issued subscription invoice.

## 9. Organization subscription aggregate

A subscription binds an organization to a plan version and commercial period.

Recommended logical fields include:
- subscription ID and organization ID;
- stable plan ID and immutable plan-version ID;
- canonical lifecycle status;
- current period start/end dates;
- trial start/end where applicable;
- current billing anchor and renewal policy reference;
- cancel-at-period-end flag and cancellation timestamp/reason;
- effective scheduled plan change, if one exists;
- billing contact/reference under privacy policy;
- current entitlement snapshot/version or reproducible link to plan version;
- concurrency version;
- created/updated timestamps and actor attribution.

The current schema suggests one-current-subscription policy. Product must define whether a historical subscription may be replaced, whether plan switches create a new aggregate or append a term to the same aggregate, and what qualifies as current. Enforce the selected policy with a database uniqueness/transaction strategy.

## 10. Subscription lifecycle and transition rules

STATE-MACHINES.md §8.5 currently proposes:

- trialing
- active
- past_due
- grace_period
- suspended
- cancel_at_period_end
- cancelled
- expired

Treat these exact values as the canonical current proposal until the state-machine owner approves a change.

### 10.1 Transition semantics

| Current state | Trigger | Candidate next state | Guard/side effect |
|---|---|---|---|
| trialing | Eligible paid conversion | active | Payment/terms verified, period started |
| trialing | Trial ends without conversion | expired or approved grace path | Trial policy and notice rules |
| active | Renewal payment definitively fails | past_due | Create/retain renewal attempt and invoice; do not mark paid |
| past_due | Approved retry/grace policy begins | grace_period | Notice and next retry schedule |
| grace_period | Renewal payment confirmed | active | Finalize invoice/payment; restore entitlements under approved effective time |
| grace_period | Grace policy expires | suspended | Apply published suspension policy; preserve data/history |
| active | Customer requests period-end cancel | cancel_at_period_end | Record requested/effective dates and confirmation |
| cancel_at_period_end | Current paid/trial term ends | cancelled | Close entitlement period and preserve history |
| cancelled/expired | New paid term or approved reactivation | active/trialing | New authorized command and invoice/payment policy |

Do not mark an unknown provider outcome as past_due, failed or suspended until authoritative evidence and the configured retry/grace policy permit that transition.

### 10.2 Independent status dimensions

Do not overload subscription status with:
- payment attempt/provider order status;
- subscription invoice document status;
- payment/receipt status;
- refund state;
- entitlement evaluation result;
- plan catalogue availability;
- scheduled future plan change;
- usage/quota status.

A subscription can be active while a future cancellation is scheduled. A payment attempt can be unknown while a subscription remains in a temporary grace state. The canonical representation must keep these facts independently queryable.

## 11. Trial policy

Trial availability, length, eligibility, feature access, payment method requirements, extension and conversion rules are unresolved.

Before enabling trial:
- Define eligibility and duplicate-trial prevention (per organization, legal entity, user or other approved identity).
- Define trial start/end timezone semantics and whether the start is immediate or activation-based.
- Decide which plan version and entitlements are effective during trial.
- Define whether billing contact/payment method is collected.
- Define what happens at trial end with no conversion.
- Define notices and reminder schedule.
- Define extension authority and audit.
- Define whether trial can be restarted after cancellation/closure.
- Ensure plan changes during trial are versioned and do not silently extend trial.

No default trial duration or free-forever entitlement may be inserted in seed data without a product decision.

## 12. Billing cadence, invoices and immutable commercial snapshots

### 12.1 Billing period

The billing policy must define cadence, period anchor, timezone/calendar-date behavior, renewal cut-off, holiday/weekend handling if relevant, and proration/rounding. Examples do not establish the actual policy.

Avoid UTC drift for customer-facing period dates. Persist date boundaries and actual provider event instants separately.

### 12.2 Invoice generation

A subscription invoice must snapshot:
- organization billing identity and approved billing address/identifier fields;
- subscription ID and exact plan version;
- period start/end;
- invoice number and currency;
- line item description, quantity, unit price and exact decimal amount;
- discounts/credits if approved;
- tax fields and policy reference after qualified review;
- subtotal, tax total and total;
- issue/due dates and document terms;
- source period and idempotency identity.

An issued invoice is immutable. Corrections use credit notes, adjustment documents or replacement invoices under approved accounting/legal policy.

### 12.3 Idempotency and numbering

- One logical invoice per subscription and approved billing period/charge identity.
- Unique invoice numbering under concurrency and accepted legal numbering policy.
- Renewal worker retries cannot create duplicates.
- Plan changes with proration must create explicit line items/adjustments, not silently edit a previously issued invoice.
- The same idempotency key and semantic payload returns the existing operation; reuse with a different payload conflicts.

### 12.4 Separate document and settlement state

An issued subscription invoice remains an issued document even when unpaid, paid, partially credited, overdue or refunded. Settlement is derived from its own confirmed subscription payments, credits and adjustments. Never make an issued invoice mutable to update its paid status.

## 13. Subscription checkout and payment processing

### 13.1 Financial identity separation

Use a dedicated subscription checkout and payment intent. The owner is paying Nestora, not paying a rent invoice on behalf of a tenant.

Provider adapter code, signature verification primitives, durable webhook inbox/outbox and retry infrastructure may be shared. However:
- Internal subscription payment identity must reference a subscription invoice/attempt, never a rent invoice.
- Subscription payments cannot be allocated through payment_allocations to tenant rent invoices.
- Rental payment permission keys do not authorize platform subscription mutations.
- Provider account/merchant mapping and uniqueness must include the financial product/domain where a merchant account supports multiple flows.
- Subscription payment reports and journals must be scoped to platform subscription revenue/accounting.

The physical implementation may use a dedicated subscription_payment_attempts table or a generalized provider-attempt abstraction with a mandatory, strongly validated payable-domain reference. Do not use an untyped polymorphic ID that can accidentally bind a subscription receipt to a rental invoice. Resolve this schema decision before migration.

### 13.2 Server-side checkout

1. Authenticate the current user and resolve active organization membership.
2. Require subscription.manage and allowed organization state.
3. Load the eligible published plan version or scheduled change.
4. Recompute price, currency, applicable taxes/credits and payable amount on the server.
5. Create an idempotent subscription checkout/attempt intent.
6. Commit local intent before calling the provider.
7. Call the provider adapter outside the database transaction.
8. Persist provider order/reference and checkout state.
9. Return safe checkout configuration only; never expose secret credentials.
10. Confirm collection only from verified webhook or trusted server-to-server provider lookup.
11. Create subscription payment, apply to the subscription invoice, update subscription period/status and post approved accounting effects in a transaction.
12. Notify the organization after commit.

The browser callback is only a signal to refresh status. It cannot activate a paid plan.

### 13.3 Provider ambiguity and retry

- Provider order/payment creation timeout is unknown until same intent/provider identity is reconciled.
- Do not create a second charge when the first outcome is unknown.
- Duplicate/out-of-order webhooks must produce at most one payment/ledger effect.
- Provider success plus local DB failure must be recoverable from durable inbox/evidence and idempotent finalization.
- Receipt/email failure cannot reverse confirmed subscription payment.
- Provider settlement and bank credit remain distinct from subscription capture.
- Manual platform adjustment is not a substitute for verifying a provider capture.

See PAYMENT-INTEGRATION.md and PAYMENT-RESILIENCE-AND-RECOVERY.md for exact provider transport and recovery rules.

## 14. Renewal, failed payment and dunning

The renewal workflow must be deterministic, idempotent and policy-driven.

Candidate workflow:
1. Determine subscriptions due for renewal using subscription billing period and configured billing anchor.
2. Check cancellation, suspension, plan version, legal hold and billing eligibility.
3. Generate/retrieve the unique subscription invoice for the period.
4. Create/retrieve the stable renewal payment attempt.
5. Submit provider payment request using the approved payment authorization model.
6. Process provider result asynchronously and verify amount/currency/account/reference.
7. If confirmed, finalize payment and extend/activate the period according to policy.
8. If definitive failure, keep invoice outstanding and enter the configured past-due/grace path.
9. If provider outcome is unknown, retain unknown state and reconcile the same attempt.
10. Send customer notices through the notification system and record delivery independently.
11. Escalate unresolved failures to platform finance with aging and owner.

### 14.1 Retry policy

Provider retry count, intervals, smart retries, payment method rules, retry windows and customer notice schedule are not defined here. They require provider capability review and a Product/Finance decision. A retry must respect provider idempotency semantics and never issue a new charge while an earlier attempt remains ambiguous.

### 14.2 Dunning and customer communication

Messages should explain which subscription invoice is unpaid, the exact amount/currency and due date, how to update payment details or retry safely, the current subscription access state, the next review/action date and the support route.

Do not say payment failed when it is still unknown. Do not expose provider secrets, raw webhook payloads or another organization's data.

## 15. Upgrade, downgrade and scheduled plan changes

A plan change is an explicit command with current plan/version, requested target plan/version, initiator and permission, request timestamp, requested/effective date, current period and renewal anchor, price/entitlement comparison, proration/credit impact if applicable, confirmation/approval evidence and immutable change history.

### 15.1 Upgrade

An upgrade may be immediate or effective next renewal. The product decision must state:
- when new entitlements become usable;
- whether a payment is required first;
- whether proration applies and how it is calculated;
- how failed/unknown upgrade payment is handled;
- whether a pending upgrade can be cancelled;
- what happens if provider succeeds but local finalization fails.

Do not grant paid-only features solely because checkout was opened or a browser returned successfully.

### 15.2 Downgrade

A downgrade may be immediate or at the period boundary. Before accepting it:
- compute current usage versus target plan limits;
- identify resources/features that would exceed the new plan;
- explain restrictions to the owner;
- define whether existing excess resources remain readable, editable or frozen;
- define how new over-limit actions are blocked;
- define any grace period or paid overage only if explicitly approved.

Do not delete properties, tenants, invoices, agreements, maintenance history or payment records. Do not make old issued invoices use the new plan price.

### 15.3 Scheduled changes

Store a scheduled change as a separate immutable/append-oriented record with target plan version, requested/effective timestamp, source subscription version, initiator, confirmation, cancellation/replacement and final application result. At effective time, re-check subscription state and policy before applying. Retries must not apply the change twice.

## 16. Cancellation, expiry and reactivation

Cancellation behavior must distinguish customer request received, cancellation accepted, effective date, cancel-at-period-end vs immediate termination, any statutory/contractual cooling-off or notice rules after legal review, outstanding invoice/payment/refund consequences, and data retention/export and access consequences.

Default safe engineering behavior:
- Preserve historical invoices, payments, refunds, credits, usage, audit and subscription terms.
- Do not delete organization records.
- Keep customer read/export of billing history available according to policy.
- Do not cancel a provider mandate/payment authorization without the approved provider and customer workflow.
- Record actor, reason, request/effective dates and resulting state.
- Reactivation must use an explicit authorized operation, current published plan version and new/continued billing policy; do not revive expired credentials or old checkout state.

Cancellation is not the same as organization closure. Organization closure is a separate lifecycle with tenancy, data retention and outstanding financial blockers.

## 17. Suspension and entitlement fallback

Subscription suspension is a plan-access control, not deletion or mutation of rental financial records.

Product must approve a capability-by-capability suspension matrix. At minimum, decide treatment for property/unit reads and updates, new inventory creation, listings and marketplace publication, tenant/tenancy reads and operational actions, agreements and private document downloads, issuing new invoices or editing rent schedules, viewing rent payment history and issuing receipts, new tenant rent payment initiation, maintenance requests and urgent safety operations, organization exports and account closure, subscription invoices/payments and support access.

Do not infer a blanket lockout. Security/legal obligations, tenant access to existing agreements/invoices and an owner's ability to understand/export historical data may require continued access even while selected write capabilities are restricted.

Any read-only or restricted mode must be enforced server-side across APIs, workers and scheduled jobs. Cached frontend permissions are not sufficient. Restore/unsuspend access only after confirmed subscription payment or approved platform decision and an audited transition.

## 18. Credits, refunds, discounts and adjustments

Distinguish:
- catalogue discount/offer applied before invoice issuance;
- subscription invoice credit note or correction;
- credit balance, if explicitly supported;
- provider refund to original payment method;
- goodwill/manual adjustment;
- tax correction or legal credit note.

Every adjustment requires source invoice/subscription, exact amount/currency, reason, effective/accounting period, actor, approval, audit and accounting mapping.

A subscription refund:
- references a confirmed subscription payment;
- uses its own idempotency identity and refund state;
- reserves refundable value under concurrency;
- remains unknown until provider resolution if the response is ambiguous;
- never changes a tenant rent invoice or owner rental ledger;
- preserves the original payment and invoice;
- posts only an approved compensating accounting effect.

Discounts, promo codes, credits, refund thresholds, non-refundable fees and tax behavior are unresolved commercial/accounting decisions.

## 19. Accounting and platform finance

### 19.1 Separate accounting dimension

Subscription financial records belong to Nestora's platform accounting boundary, not the owner organization's rent ledger. The final chart of accounts must identify subscription receivable/revenue accounts, deferred/unearned revenue treatment where applicable, provider clearing/receivable account, bank/cash settlement account, provider fees and relevant taxes, credit notes/refunds/chargebacks/write-offs, and applicable tax payable/receivable accounts after professional review.

These are accounting categories to assess, not a finalized chart of accounts or recognition policy.

### 19.2 Posting integrity

- Every posted journal balances per currency.
- Each posting has unique source identity and idempotency.
- Invoice issuance, payment capture, provider settlement, refund and credit note are distinct source events.
- Posted journals are immutable; correction is a reversing/adjusting journal.
- Subscription reports must reconcile to subscription invoices/payments and provider/bank evidence.
- No organization user may write platform journals through organization permissions.
- Platform Finance changes require permission, reason and audit; high-risk changes require independent approval.
- Avoid direct production SQL and destructive edits.

### 19.3 Professional review

Pricing tax classification, GST registration/collection, place-of-supply, invoice fields, accounting period, revenue recognition, refunds, write-offs, withholding and consumer cancellation rules require qualified Indian tax/accounting/legal review before production. This document is not legal or tax advice and intentionally supplies no rates or statutory conclusions.

## 20. Platform governance, approvals and audit

Catalogue and finance operations must follow ADMIN-GOVERNANCE.md and AUDIT-LOGGING.md.

| Action | Minimum control |
|---|---|
| Create plan draft | platform.subscription.manage, actor and audit |
| Publish plan version | Required Product/Finance/Legal approval, effective date, immutable terms and audit |
| Change price/entitlements | New version; impact analysis and subscriber notice/re-consent policy |
| Grant trial/extension | Explicit permission, reason, target organization and expiry |
| Manual plan/subscription adjustment | platform.subscription.adjust, step-up/approval, reason, payload binding and audit |
| Issue refund/credit | Financial permission, source verification, amount ceiling and maker-checker where required |
| Suspend/reinstate subscription | Authorized command, reason, customer notice policy and audit |
| Export subscription/finance records | Narrow scope, purpose, redaction, short-lived link and access audit |
| Support view | Approved case-scoped read-only grant; no generic impersonation |

Record before/after plan version, entitlement snapshot, price, period, status, actor, approver, reason, approval payload/reference, provider evidence, request/correlation ID and effective time. Audit failure on critical privileged actions must fail closed under AUDIT-LOGGING.md.

## 21. API contracts and application use cases

API-ROUTES.md is canonical. Current route inventory includes:

### Organization-facing routes

- GET /organizations/{organizationId}/subscription
- GET /organizations/{organizationId}/subscription/plans
- POST /organizations/{organizationId}/subscription/checkout
- POST /organizations/{organizationId}/subscription/change-plan
- POST /organizations/{organizationId}/subscription/cancel
- POST /organizations/{organizationId}/subscription/reactivate
- GET /organizations/{organizationId}/subscription/invoices
- GET /organizations/{organizationId}/subscription/invoices/{invoiceId}
- GET /organizations/{organizationId}/subscription/payments

### Platform-facing routes

- GET /platform/subscription-plans
- POST /platform/subscription-plans
- PATCH /platform/subscription-plans/{planId}
- GET /platform/subscriptions
- POST /platform/subscriptions/{subscriptionId}/adjust

Do not add an undocumented route or broad generic PATCH for lifecycle status. Plan-version publication, scheduled changes, usage drill-down, payment refresh and refunds may need additional routes; add them to API-ROUTES.md only after DTO, permission, idempotency, error and approval contracts are reviewed.

### 21.1 Application use cases

At minimum, define separate application commands/queries for:
- listPublishedPlans;
- createPlanDraft;
- createPlanVersion;
- reviewPlanVersion;
- publishPlanVersion;
- retirePlanVersion;
- startOrganizationSubscription;
- startSubscriptionCheckout;
- finalizeSubscriptionPayment;
- reconcileSubscriptionPayment;
- changeSubscriptionPlan;
- schedulePlanChange;
- applyScheduledPlanChange;
- cancelSubscription;
- reactivateSubscription;
- generateSubscriptionInvoice;
- renewSubscription;
- recordUsageEvent;
- evaluateEntitlement;
- reserveQuota;
- releaseQuotaReservation;
- reconcileUsageProjection;
- requestSubscriptionRefund;
- approveSubscriptionAdjustment;
- postSubscriptionJournal;
- reconcileSubscriptionSettlement;
- suspendSubscription;
- restoreSubscriptionEntitlements.

Each command must define actor/security plane, exact permission, resource scope, input DTO/Zod validation, state guards, transaction/lock ownership, idempotency, audit/outbox, external calls, unknown-outcome handling, error codes and tests. HTTP handlers are transport adapters; workers invoke the same application use cases with workload identity.

## 22. Data model and schema reconciliation

DATABASE-SCHEMA.md currently contains a first-pass subscription table proposal. Before migration generation, refine it into versioned commercial terms and explicit billing/usage identities.

### 22.1 Recommended logical entities

| Logical entity | Responsibility |
|---|---|
| subscription_plans | Stable catalogue identity and plan key |
| subscription_plan_versions | Immutable price, cadence, terms and effective dates |
| plan_entitlements | Version-bound feature/limit definitions |
| subscriptions | Organization's current/historical contractual subscription |
| subscription_change_requests | Requested/scheduled plan changes with effective dates and approval |
| subscription_entitlement_snapshots | Reproducible effective entitlement set when needed |
| subscription_usage_events | Immutable deduplicated metering source events |
| subscription_usage_counters | Rebuildable or transactionally maintained period counters |
| subscription_quota_reservations | Concurrency-safe reservation for limited create operations |
| subscription_invoices | Immutable subscription invoice document |
| subscription_invoice_items | Immutable price/quantity/period line snapshots |
| subscription_credit_notes | Separate credit/correction document |
| subscription_payment_attempts | Subscription-scoped provider checkout/renewal intent |
| subscription_payments | Confirmed subscription collection facts |
| subscription_refunds | Separate subscription refund lifecycle |
| subscription_reconciliation_items | Provider/settlement/bank exceptions under platform scope |
| platform_ledger_transactions/entries | Platform accounting postings, or explicitly scoped shared ledger under strict constraints |
| subscription_audit references | Link to canonical audit event IDs; do not duplicate audit authority |

The final implementation may combine selected physical tables only when it preserves explicit domain identity, foreign-key integrity, unique source references and security boundaries. Avoid polymorphic untyped foreign keys for payable documents.

### 22.2 Important schema refinements

- Published plan version must be immutable and subscriptions must reference the exact version accepted.
- Current schema's plan_entitlements relation to subscription_plan_id is insufficient if plan terms change while existing customers are grandfathered. Prefer a plan-version reference or immutable entitlement snapshot.
- Subscription invoice items need explicit snapshot fields and a unique billing identity.
- Subscription payment attempt must be linked to subscription invoice and subscription domain. Do not let one provider payment map to both rent and subscription payable objects.
- Subscription provider payment/refund identity must be unique within the actual merchant-account and product-domain scope.
- Usage events need unique idempotency/source identity and period identity.
- Quota counters/reservations must support atomic conditional updates and safe release.
- A subscription's one-current-record policy, historical periods and scheduled changes need database-enforced constraints after product decisions.
- Platform ledger ownership must be explicit; organization_id cannot be used to make platform finance appear as a customer's rental ledger.
- All monetary values use approved exact decimal and currency rules from FINANCIAL-DOMAIN.md.
- All IDs, timestamps, versions, audit fields and soft-delete/retention semantics follow DATABASE-SCHEMA.md and DATA-LIFECYCLE.md.

### 22.3 Migration order

1. Approve plan/price/cadence and entitlement catalog model.
2. Add stable plan catalogue and immutable plan-version tables.
3. Add subscription aggregate and one-current-subscription constraints.
4. Add version-bound entitlement and usage event/counter/reservation structures.
5. Add subscription invoices and immutable invoice items.
6. Add subscription payment attempt/payment/refund and provider identity constraints.
7. Add platform accounting/reconciliation support only after accounting mapping is approved.
8. Add backfills only if real subscription records already exist; make them bounded and resumable.
9. Test empty DB, supported upgrade, concurrent quota/renewal/checkout and rollback/forward-fix.
10. Enable billing only after end-to-end sandbox and finance acceptance.

Never add plan seed records with guessed price/quotas simply to make the application boot. Reference schema can be seeded only with explicitly approved catalogue versions.

## 23. Background jobs, events and observability

Candidate durable jobs/events:
- subscription.renewal_due;
- subscription.invoice.generate;
- subscription.payment.create;
- subscription.payment.reconcile;
- subscription.grace.start;
- subscription.grace.expire;
- subscription.plan_change.apply;
- subscription.entitlement.snapshot;
- subscription.usage.aggregate;
- subscription.usage.reconcile;
- subscription.notification.dispatch;
- subscription.refund.reconcile;
- subscription.settlement.import;
- subscription.entitlement.cache.invalidate.

Each job needs versioned payload, stable identity, attempt count, bounded retry/backoff, lease/concurrency rule, dead-letter/review path, actor/cause context, audit or source reference and idempotent handler. Do not use an in-memory/serverless timer as the renewal scheduler.

Candidate metrics:
- renewal invoices due/generated/duplicated;
- renewal payment success/definitive failure/unknown;
- subscriptions in past_due/grace/suspended by age;
- plan-change requests scheduled/applied/failed;
- entitlement denials by safe reason and key;
- quota reservations acquired/released/expired;
- usage event lag, duplicate rate and counter drift;
- subscription refunds pending/unknown;
- provider settlement mismatch and unapplied platform receipts;
- entitlement cache freshness and invalidation lag.

Never put customer email/phone, raw provider payloads, secrets or full billing documents in metric labels.

## 24. Reporting and customer-facing billing history

Organization subscription pages may show current plan and published terms relevant to that subscription, current status/renewal date/scheduled changes, included feature summary and usage against documented limits, current invoice/outstanding balance, subscription payment/refund history/receipts, cancellation/reactivation request state and safe billing contact/payment-method status.

Platform Finance reports may show subscription receivables by invoice period and plan version, confirmed payments/refunds/credits, renewal success/failure/unknown outcomes, grace/suspension cohorts, plan-version adoption and grandfathered subscriptions, usage/quota exceptions, provider clearing/fees/settlement/bank match, and open reconciliation cases with aging.

Each report declares source, scope, currency, timezone, as-of time, invoice vs cash basis, and whether values are derived or posted ledger values. Subscription revenue reporting must not be merged into organization rent collection or deposit reporting.

## 25. Failure and edge-case matrix

| Scenario | Required behavior |
|---|---|
| Owner double-clicks checkout | Same idempotent subscription intent; no duplicate charge |
| Provider order request times out | Retain unknown intent; query same provider identity before retry |
| Checkout callback claims success | Show verification pending; server verifies provider |
| Provider capture succeeds, local DB fails | Durable evidence and idempotent finalization; do not ask owner to pay again |
| Duplicate/out-of-order webhook | One payment/ledger effect; no state regression |
| Renewal invoice worker runs twice | Unique subscription/period identity creates one invoice |
| Renewal payment fails | Preserve invoice; enter approved past_due/grace policy |
| Renewal provider outcome unknown | Keep attempt unknown; no second charge; reconcile same identity |
| Plan changes while checkout is open | Checkout remains bound to original plan version/price; reject or explicitly supersede under policy |
| Plan version is retired | Existing subscription keeps accepted terms until approved migration/change |
| Quota hit by two concurrent requests | Atomic reservation; no overshoot beyond approved policy |
| Usage event delivered twice | Deduplicated event/counter |
| Usage counter drifts | Rebuild from authoritative sources and record reconciliation |
| Downgrade with excess resources | Preserve resources; apply approved restrictions to future actions |
| Cancel requested during renewal | Serialize/cross-check cancellation and billing intent; apply effective-date policy |
| Refund provider times out | Keep refund unknown; do not create second refund |
| Subscription refund succeeds but local post fails | Reconcile provider evidence and post idempotently |
| Organization suspended for security/legal reason | Separate restriction reason from subscription status; do not auto-reactivate on payment |
| Platform plan operator changes price | New version; do not change existing subscription snapshot |
| Platform adjustment payload changes after approval | Invalidate approval; require new approval |
| Owner billing contact changes | Verify contact; preserve historical invoice snapshots |
| Organization closes with balance outstanding | Follow closure/retention and finance decision; do not delete invoices/payment evidence |
| Platform Finance user tries to read rent ledger | Deny unless separate explicit approved case grant exists |

## 26. Test contract

Tests must run at domain, application, PostgreSQL, API, worker/provider and E2E layers.

### 26.1 Plan catalogue and versioning

- Draft plan cannot be purchased.
- Only an approved published version is customer-selectable.
- Editing draft does not mutate existing published version.
- Publishing a new price does not reprice an existing subscription.
- Retiring a plan preserves historical subscription term.
- Unauthorized platform role cannot publish/adjust plan.

### 26.2 Entitlements and usage

- Missing entitlement denies feature by default.
- Boolean feature disabled cannot be bypassed through direct API/worker.
- Quota limit is enforced server-side with correct scope/unit/window.
- Two PostgreSQL connections racing for the last unit cannot both exceed hard limit.
- Duplicate usage event is counted once.
- Rebuild from source produces the same counter.
- Downgrade does not delete data; reads/history remain available under the approved matrix.
- Entitlement cache invalidates on plan change/suspension/revocation and never becomes the source of authority.

### 26.3 Subscription lifecycle and billing

- Every allowed transition succeeds and every unlisted transition fails.
- Trial end, renewal cut-off and cancellation boundary use approved date semantics.
- One invoice per subscription period under concurrent worker retry.
- Issued subscription invoice snapshot is immutable.
- Scheduled plan change is applied once at effective time and re-checks state.
- Past-due/grace/suspension is consistent with approved policy.
- Organization suspension and subscription suspension remain distinct causes/states.

### 26.4 Payments and accounting

- Browser callback cannot activate paid entitlement.
- Provider amount/currency/merchant/order mismatch is rejected/quarantined.
- Duplicate/out-of-order webhook produces one confirmed subscription payment.
- Provider timeout remains unknown; no duplicate charge.
- Successful capture plus DB failure can be safely finalized once.
- Subscription payment cannot allocate to a rent invoice.
- Refund cap is concurrency-safe.
- Refund success/local failure is recoverable.
- Platform subscription journal balances per currency and is independent of organization rent ledger.
- Fees, taxes, settlement and bank credits reconcile to provider evidence after approved mapping.

### 26.5 Authorization and privacy

- Organization A cannot read Organization B subscription, invoice or payment by ID substitution.
- A tenant cannot read organization SaaS billing.
- Manager/Accountant cannot manage subscription unless exact permission is granted.
- Organization billing manager cannot edit global plan catalogue.
- Platform Finance can read platform subscription data but not customer rent records by default.
- Support access requires case, approval, scope, expiry and audit.
- Billing export and receipt downloads re-check authorization.
- Logs/metrics redact customer and provider-sensitive values.

### 26.6 E2E journeys

- Owner views available plan → starts checkout → provider verifies collection → subscription active → entitlement available.
- Owner renewal invoice → provider definitive failure → past_due/grace notices → confirmed payment → active.
- Provider timeout → unknown state → reconciliation → no second charge.
- Owner schedules downgrade → period boundary → new entitlement set → existing data preserved.
- Owner cancels at period end → retains entitled access until effective date → history remains.
- Platform Finance reconciles provider settlement and approved credit/refund without access to rent books.

## 27. Security, privacy and data lifecycle

- Treat billing contact, transaction references, tax identifiers and invoices as private financial data.
- Minimize customer data sent to the payment provider; use provider tokens/references rather than raw payment credentials.
- Store provider secrets only in approved server-side secret storage.
- Verify webhook raw-body signatures and provider-account mapping before processing.
- Keep organization subscription endpoints scoped; platform endpoints use a separate platform actor context.
- Use step-up and maker-checker for protected plan and finance adjustments.
- Audit plan publication, price/entitlement changes, checkout, cancellation, support access, refunds, credits, suspension and manual adjustments.
- Apply DATA-LIFECYCLE.md retention, export, legal-hold and deletion policy. Financial record retention must be approved by qualified legal/accounting reviewers.
- A customer account closure must not erase legally required billing history or break provider reconciliation.
- Do not include full payment instrument details or secrets in logs, emails, URLs or analytics.

## 28. Decisions required before implementation

Record decisions in the canonical PRD/ADR/finance decision log and reconcile affected documents.

| ID | Decision | Owner(s) | Blocks |
|---|---|---|---|
| SUB-DEC-001 | Plan catalogue: names, positioning, target customer segments | Product | Plan publication |
| SUB-DEC-002 | Price, currency, billing cadence and billing anchor | Product/Finance | Subscription invoice and checkout |
| SUB-DEC-003 | Trial availability, eligibility, length, payment method and extension | Product/Finance | Trial activation |
| SUB-DEC-004 | Included feature/entitlement keys and quota units | Product/Engineering | Entitlement enforcement |
| SUB-DEC-005 | Usage counting, window, archived-resource and reservation semantics | Product/Engineering | Metered/quota feature |
| SUB-DEC-006 | Hard block, soft warning, overage or grace for each limit | Product | Limit-exceeded behavior |
| SUB-DEC-007 | Upgrade/downgrade effective date and proration/credit formula | Product/Finance | Plan change |
| SUB-DEC-008 | Existing-customer grandfathering and price-change notice/re-consent | Product/Legal | Published price change |
| SUB-DEC-009 | Renewal retries, customer consent/mandate and dunning schedule | Product/Finance/Provider | Automatic renewal |
| SUB-DEC-010 | Past-due/grace duration and customer notices | Product/Finance | Grace and suspension |
| SUB-DEC-011 | Suspension capability matrix and read-only/export access | Product/Security/Legal | Enforcement after grace |
| SUB-DEC-012 | Cancellation timing, customer rights and reactivation rules | Product/Legal | Cancellation |
| SUB-DEC-013 | Credit, refund, discount, cancellation fee and chargeback policies | Finance/Legal | Refund/credit paths |
| SUB-DEC-014 | GST/tax treatment, invoice legal fields and accounting recognition | Qualified Finance/Tax/Legal | Production billing documents |
| SUB-DEC-015 | One-current-subscription and historical subscription model | Product/Engineering | Database uniqueness |
| SUB-DEC-016 | Platform merchant account/provider and payment attempt identity model | Finance/Security/Engineering | Checkout integration |
| SUB-DEC-017 | Platform chart of accounts, settlement/fee mapping and close controls | Finance/Accounting | Journal/settlement posting |
| SUB-DEC-018 | Manual plan/trial/credit/finance adjustment approval levels | Product/Finance/Security | Platform operations |
| SUB-DEC-019 | Billing contact and tax-identity verification/update policy | Product/Legal/Security | Customer billing profile |
| SUB-DEC-020 | Subscription data retention, export, legal hold and closure policy | Legal/Privacy/Finance | Production data lifecycle |

Do not invent price points, plan names, trial days, quota quantities, GST rates, retry schedules, grace days or cancellation rights. Unresolved decisions block only the affected feature; they do not block unrelated platform foundation work.

## 29. Implementation sequence and Definition of Done

### 29.1 Recommended sequence

1. Resolve SUB-DEC-001..006 enough to create a non-live plan/entitlement catalogue.
2. Finalize plan/version, subscription and entitlement schema/constraints.
3. Implement platform catalogue management with draft/review/publish and audit.
4. Implement entitlement evaluation for one approved capability and a reusable server-side policy boundary.
5. Implement authoritative usage metering/reservations for the first approved quota.
6. Implement organization subscription read view and plan discovery.
7. Implement checkout and one-time subscription payment before enabling recurring renewal.
8. Implement subscription invoice and payment reconciliation, then refunds/credits under finance approval.
9. Implement renewal scheduler, dunning, grace and suspension only after payment authorization and policy decisions.
10. Implement scheduled upgrades/downgrades, cancellation and reactivation.
11. Add platform finance reports, audit, operations and incident runbooks.
12. Complete PostgreSQL concurrency, provider fault-injection, security and staging E2E tests.
13. Enable live billing only after platform Finance, Product, Security and qualified Legal/Tax/Accounting sign-off.

### 29.2 Definition of Ready

- Commercial plan/price/entitlement decision is recorded for the affected feature.
- Plan version and effective-date model are settled.
- Subscription security plane, permission and scope are explicit.
- Invoice/payment/ledger identity is separate from rental billing.
- Tax/legal/accounting blockers are identified and approved where needed.
- Quota source, counting unit, concurrency and over-limit behavior are testable.
- Provider/renewal behavior and unknown-outcome handling are documented.
- Data migration and recovery strategy is reviewed.

### 29.3 Definition of Done

- Plan terms are immutable and versioned.
- Entitlement and usage policies are enforced server-side across routes and workers.
- Quota operations are race-safe and idempotent.
- Subscription lifecycle transitions match STATE-MACHINES.md.
- Invoice/payment/refund/ledger data is distinct from rent records.
- Payment provider verification and recovery tests pass.
- Plan changes and manual adjustments are auditable and approval-safe.
- Existing customer data and historical invoices survive downgrade/cancel/suspension.
- Organization/platform authorization tests pass.
- Financial reports reconcile against source records and provider/bank evidence.
- Migration, monitoring, support runbooks and incident exercises are complete.
- The exact production release has a signed evidence-based GO decision.

### 29.4 Release prohibition

Do not enable live subscription billing while any of the following remain unproven:
- plan price/version binding and invoice idempotency;
- server-side entitlement enforcement;
- provider signature/account/amount verification;
- unknown payment outcome recovery;
- subscription-vs-rent financial separation;
- balanced platform accounting and refund/credit handling;
- organization/platform access isolation;
- approved tax/legal invoice treatment;
- customer cancellation, retry and suspension policy;
- provider/bank reconciliation and operational owner.

## 30. Related documents and change control

- PRD.md — product and business model boundaries.
- BUSINESS-RULES.md — BR-SUB-001..005.
- STATE-MACHINES.md — §8.5 subscription lifecycle.
- DATABASE-SCHEMA.md and DATABASE-CONSTRAINTS.md — plan, subscription, entitlement, invoice and payment persistence.
- API-ROUTES.md and API-CONTRACTS.md — organization and platform billing endpoints.
- API-BUSINESS-LOGIC.md — application use cases and transaction boundaries.
- ROLE-PERMISSIONS-MATRIX.md, AUTHORIZATION.md and ADMIN-GOVERNANCE.md — access and approval.
- FINANCIAL-DOMAIN.md — accounting boundaries and monetary invariants.
- PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md and WEBHOOKS-AND-IDEMPOTENCY.md — provider and asynchronous recovery.
- PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md — human reconciliation and finance procedure.
- NOTIFICATIONS.md and BACKGROUND-JOBS.md — billing notices and workers.
- AUDIT-LOGGING.md, SECURITY.md and DATA-LIFECYCLE.md — evidence, privacy and retention.
- TESTING.md, DEPLOYMENT.md and PRODUCTION-READINESS-CHECKLIST.md — release evidence.

Any new plan, entitlement, usage meter, invoice/payment state, platform permission, provider identity or suspension rule must be reflected in its owning source document, schema/constraints/migrations, API/use-case contract and tests. Do not create an independent subscription status, permission list or invoice calculation that conflicts with canonical sources.
