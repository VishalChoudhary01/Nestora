# Nestora — Reporting and Analytics Specification

**Status:** Target reporting, read-model and export contract; financial presentation policies and privacy decisions require approval  
**Product:** Nestora — India-first rental property management SaaS with an integrated marketplace  
**Initial market defaults:** INR · Asia/Kolkata · organization-local reporting dates  
**Architecture:** Modular monolith · PostgreSQL source of truth · derived read models · asynchronous exports

**Source-of-truth ownership**
- PRD.md owns product intent and initial reporting scope.
- BUSINESS-RULES.md owns occupancy, billing, expense, deposit and payment invariants.
- STATE-MACHINES.md owns canonical lifecycle states and transitions.
- FINANCIAL-DOMAIN.md owns financial facts, money arithmetic, invoice balance, ledger, refund, settlement and accounting decisions.
- SAAS-SUBSCRIPTIONS.md owns platform subscription reporting and separation from rent.
- SEARCH-AND-MARKETPLACE.md owns marketplace analytics and privacy.
- API-ROUTES.md owns HTTP routes and permission keys.
- DATABASE-SCHEMA.md and DATABASE-CONSTRAINTS.md own persistence and integrity.
- AUTHORIZATION.md and ROLE-PERMISSIONS-MATRIX.md own actors, scope and permissions.
- DATA-LIFECYCLE.md owns retention, export, legal holds and deletion.
- PERFORMANCE-AND-SCALING.md and OBSERVABILITY.md own performance and telemetry.
- This document owns report definitions, metric semantics, aggregation, read models, as-of consistency, dashboards and export behavior.
- LOCALIZATION-AND-I18N.md owns display locale, translation and locale-aware formatting; this document owns report formula, source currency, date basis and as-of meaning.

> This is a target specification, not evidence that dashboards, analytics pipelines, materialized views, report routes, export workers or PDF generation have been implemented. Formulas below are candidate calculations from authoritative records. Where accounting policy, occupancy eligibility, retention, privacy or product choices are unresolved, expose the basis or keep the report provisional/disabled rather than inventing a value.

---

## 1. Purpose and principles

Reporting turns operational facts into role-appropriate answers. It must not create a competing source of truth or obscure the distinction between a business event and a later cash movement.

Nestora reporting must answer:
1. What inventory exists and what is occupied, available, archived or operationally unavailable?
2. Which tenancies, agreements, invoices, payments, deposits, expenses and maintenance items need attention?
3. What has been invoiced, collected, allocated, refunded, settled or left unresolved?
4. What amount remains outstanding as of a defined business date?
5. What changed during a selected period, and which source records explain it?
6. What can this actor see within the current organization, property, tenant relationship or platform scope?
7. How fresh and complete is the information?
8. Can the result be reproduced for review, finance close, audit or support?

Non-negotiable principles:

1. **Source facts first.** Reports read invoices, payment facts, allocations, refunds, deposit movements, expenses, tenancies, properties, units and approved lifecycle records. A dashboard number is never independently editable.
2. **Show the metric meaning.** Every value has a definition, scope, period, as-of timestamp, timezone and source.
3. **Separate date dimensions.** Invoice issue, due, payment received, provider settlement, bank credit, expense incurred and expense paid dates are different.
4. **Separate business domains.** Tenant rent, security deposits, owner expenses and Nestora subscription billing are never silently combined.
5. **Separate cash and accounting views.** Cash collection, invoice receivables, journal balances and provider settlement are not interchangeable.
6. **Derived does not mean authoritative.** Aggregates and caches can be rebuilt from source records.
7. **Authorization precedes aggregation.** Apply organization/property/tenant/platform scope before reading or aggregating rows.
8. **No inference from absence.** Missing rows can mean zero, no records, delayed import, stale projection, inaccessible data or incomplete source. Expose the applicable state.
9. **Exports are sensitive actions.** They need scoped permissions, purpose, audit, expiry and download authorization.
10. **No false precision.** A report must not imply accounting, tax or statutory meaning that Finance/Legal has not approved.
11. **Privacy by aggregation.** Do not expose applicant/tenant identities or tiny cohorts without a legitimate, authorized purpose.
12. **Graceful degradation.** A dashboard may show a delayed or partial analytics panel, but must not invent an amount or represent a failed source as zero.

## 2. Report taxonomy

| Family | Main question | Examples | Authority |
|---|---|---|---|
| Operational | What needs action now? | Occupancy, availability, maintenance aging, agreement expiry | Inventory, tenancy, maintenance and agreement records |
| Financial operations | What is owed, received, allocated or refunded? | Outstanding invoices, collections, unapplied receipts, refunds, deposits, expenses | Financial source records and reconciliation |
| Accounting | What do approved books report for a period? | Trial balance, general ledger, income/expense and balance reports | Posted ledger and approved accounting policy |
| Product/platform | How is SaaS and marketplace being used? | Subscription billing, entitlement use, listing funnel, moderation | Subscription and privacy-reviewed aggregate events |
| Audit/compliance | Who did what and which evidence supports it? | Export history, sensitive-read audit, report run and reconciliation evidence | Audit records and controlled evidence references |

A dashboard may combine cards from multiple families only when each card retains its own meaning, date basis, scope and freshness. Do not present one combined business-health total when its components use incompatible bases.

## 3. Actors, dashboards and visibility

### 3.1 Organization Primary Owner

May receive the organization dashboard and reports allowed by owner permissions. Candidate cards include inventory, occupancy, availability, agreement expiry, outstanding invoices, collections, unapplied receipts, refunds pending/unknown, expenses, deposit position and maintenance status.

### 3.2 Manager

Sees delegated operational reports only within assigned property scope. Financial reports require explicit permissions; Manager title alone does not grant access to all financial records. A Manager may see property-level operational performance without tenant financial detail when the granted report does not require it.

### 3.3 Accountant

Sees assigned organization/property financial reports, invoice/collection/expense/reconciliation schedules and exports when explicitly granted. Accountant does not automatically receive tenant document access, staff administration or platform subscription access.

### 3.4 Operations Staff

Sees assigned property maintenance, inspection and operational queues. Must not see organization-wide financial reports or detailed tenant payment records by default.

### 3.5 Tenant

Sees only their own linked tenancy and permitted statement data: own invoices, confirmed receipts, payment/refund statuses, deposit entries if disclosure is approved, agreement documents and maintenance requests. A tenant does not receive workspace-wide reports or other occupant private details.

### 3.6 Platform Finance Operations

Sees Nestora subscription invoices, subscription payments/refunds, plan revenue, provider settlement and platform finance exceptions within platform permissions. Must not receive owner rent books, property expenses, tenant statements or deposits merely because Platform Finance has financial permissions.

### 3.7 Platform Admin, Support and Trust & Safety

May view only the minimal operational or case-scoped report data required by an explicit platform permission or approved support grant. No general view-all-customer-reports permission is implied. Moderation metrics must not expose applicant identities unless an approved investigation requires scoped access.

## 4. Authorization and scope model

Report authorization is a server-side query constraint, not a frontend filter.

For every report request:
1. Authenticate the actor or approved workload identity.
2. Resolve the correct security plane: organization, tenant, platform or public analytics.
3. Resolve active organization membership, platform grant or tenant relationship.
4. Check the exact report permission and export permission if applicable.
5. Resolve allowed property IDs and tenant/resource relationship from authoritative server-side grants.
6. Validate requested property, unit, tenancy, date and status filters against permitted scope.
7. Apply scope to the database query before grouping, summing, counting or ranking.
8. Serialize only fields required by the report DTO.
9. Audit sensitive reads or exports under AUDIT-LOGGING.md policy.

Existing organization permission families include report.read, report.occupancy.read, report.financial.read, report.expense.read, report.operations.read, export.create, export.read and export.download. Use exact registry values from ROLE-PERMISSIONS-MATRIX.md. A narrower permission does not imply a broader report permission. For example, maintenance.read does not automatically grant report.financial.read.

### 4.1 Property scope

If an actor is assigned to properties A and B, every row, aggregate, count, average, trend and export must be restricted to A and B. A report must not leak the total count of inaccessible properties through a summary card.

If the actor requests a property outside scope, follow the API non-disclosure policy (typically a stable 404 or forbidden result); do not silently expand scope.

### 4.2 Tenant scope

Tenant reports use linked tenant profile, active/authorized tenancy relationships and disclosure policy. Co-occupancy does not automatically disclose another occupant's personal documents, payments or account data.

### 4.3 Platform scope

Platform subscription reporting uses platform identity and platform subscription tables. It must not query owner rent tables through an unscoped all-organizations helper. Exceptional support case views must check a separate current case grant and audit context.

## 5. Shared report definition contract

Every report is specified before implementation with:

| Attribute | Required definition |
|---|---|
| reportKey | Stable identifier used by API, UI, tests and audit |
| title/description | User-facing purpose; not an ambiguous financial label |
| owner | Domain module responsible for source facts |
| audience | Allowed actor/security plane |
| permission | Exact required permission and resource scope |
| source records | Authoritative table/domain facts |
| grain | One row per invoice, payment, unit, tenancy, property, period, etc. |
| dimensions | Property, unit, tenancy, method, status, category, date or plan version |
| measures | Explicit formulas and units |
| date basis | Source date/timestamp determining inclusion |
| timezone | Organization, platform or explicit display timezone |
| currency | Single currency, grouped currencies or clearly labeled conversion |
| asOf | Snapshot/cutoff timestamp and business date |
| filters | Allowed bounded filters and semantics |
| exclusions | Voids, test records, reversed movements, duplicates and omitted categories |
| freshness | Source watermark or projection freshness |
| consistency | Snapshot, transaction isolation or best-effort projection behavior |
| export | Allowed fields, formats, size limits and purpose |
| retention | Artifact lifetime under DATA-LIFECYCLE.md |
| tests | Positive/negative scope tests and formula oracle |

A report is not ready when the UI has a chart but its date basis, grain, currency, inclusion/exclusion or authorization semantics are unknown.

## 6. Time, date range and as-of semantics

### 6.1 Organization timezone

Use the organization's configured timezone for report calendar dates and period boundaries. Asia/Kolkata is the initial default, not a hard-coded global assumption.

Store instants in UTC. Keep business dates such as invoice due date, billing period and tenancy interval as DATE where the schema defines them as calendar facts. Display conversion must not move a due date to another day.

### 6.2 Distinct date filters

The API/UI must name the date field being filtered. Do not expose a generic date filter for financial reports when it is unclear whether it means invoice issue date, invoice due date, payment received/captured date, payment allocated date, provider settlement date, bank value/credit date, refund completion date, expense incurred date, expense paid date, deposit movement date or tenancy start/end date.

### 6.3 Date range conventions

- Use inclusive start date and exclusive end date ([from, to)) for timestamp query windows after normalizing organization calendar dates to instants. This avoids overlap between adjacent periods.
- For date-only dimensions, use documented calendar-date comparison with an exclusive upper bound.
- Require from < to.
- Apply maximum range and pagination/export limits appropriate to report risk and size.
- For a single day, represent the next local calendar day as the exclusive boundary.
- Reject impossible dates and unsupported future/old ranges where policy requires.

### 6.4 As-of time

A report distinguishes:
- **Period:** activity included between from/to.
- **As-of:** latest source facts visible when the report snapshot was built.
- **Generated at:** when the response/export was produced.
- **Source watermark:** latest fully imported/processed event or period, where available.

An as-of 31 March balance must not include a later payment unless the report explicitly presents a restated/current balance. A late-arriving event must be visible as a post-cutoff fact and handled under approved accounting policy.

### 6.5 Snapshot consistency

For financial close/export, use a consistent database snapshot or reproducible source cutoff. For lightweight dashboards, a bounded-staleness projection may be acceptable if asOf and freshness are visible. Do not combine source tables captured at incompatible times without documenting the result as a best-effort operational view.

## 7. Currency and numerical display

Display locale may control separators and symbol placement only. It does not select the report currency or timezone; use the source record and the report's approved date basis.
1. Never sum different currencies into one unlabeled total.
2. Preserve exact decimal values in the backend; do not use binary floating-point for authoritative financial math.
3. Store values using the currency and precision policy in FINANCIAL-DOMAIN.md.
4. Display currency symbol/code and appropriate precision per currency.
5. Do not round line items independently if source policy requires aggregation-before-rounding; use the canonical domain calculator.
6. Do not convert historical values with today's FX rate.
7. Currency conversion requires an approved source, rate timestamp, rate type, rounding rule and original/converted columns. Until approved, group by currency.
8. Percentages display numerator, denominator and sample/coverage context where meaningful.
9. Missing value, zero value, unavailable data and not-applicable are distinct.
10. Do not display estimates as posted or confirmed financial amounts.

## 8. Financial source facts and calculation hierarchy

The reporting layer consumes independent facts:
- Invoice document and immutable line snapshots.
- Credits/adjustments affecting collectible balance.
- Confirmed payment facts.
- Valid payment allocations and allocation reversals.
- Refund requests and provider-confirmed refund results.
- Unapplied/unmatched receipts.
- Provider settlement rows and bank statement credits/debits.
- Posted ledger journals and reversals.
- Deposit movement facts.
- Expense incurred/approved/paid facts.

The report must not derive collected from a payment attempt, checkout redirect, unfinalized webhook receipt, notification, bank SMS or UI state.

The report must not derive revenue from invoice total unless selected accounting basis and approved chart/account mapping define it.

### 8.1 Conceptual invoice outstanding

For a defined as-of cutoff, the candidate operational collectible amount is:

**Issued invoice amount − valid credit/adjustment amounts − valid payment allocations + allocation reversals**, bounded by approved invoice collectible rules.

Use FINANCIAL-DOMAIN.md as the calculation authority. Exclude draft/voided documents. Refund handling follows approved allocation/refund policy; do not automatically add a refunded amount back to invoice balance without an explicit allocation reversal or credit/debit correction.

### 8.2 Conceptual net collections

Display at least two different measures where useful:
- Gross confirmed receipts: confirmed payment facts in the selected received-date window.
- Net refunds-adjusted receipts: confirmed receipts less provider-confirmed refunds in the explicitly selected date basis.

Allocated-to-invoice is a separate measure. A confirmed payment may remain unapplied; therefore collections must not be inferred from allocation totals alone. Provider fee deduction and bank settlement are also separate facts.

### 8.3 Accounting values

Accounting reports read posted journals and approved account mappings. They must not reconstruct trial balance or revenue by adding invoices and subtracting bank credits. Draft journals, unposted adjustments and operational projections must be separately labeled.

## 9. Owner overview dashboard

The owner overview is a navigation and monitoring surface, not a ledger.

Candidate cards:
- properties and units by lifecycle;
- occupied/vacant/future-occupied inventory;
- units operationally unavailable or under maintenance;
- agreements expiring within an approved window;
- invoices outstanding/overdue as of business date;
- confirmed collections received during selected period;
- unapplied/unmatched receipts requiring action;
- refunds pending/unknown;
- expense totals by incurred/paid date, clearly labeled;
- deposit position;
- maintenance requests by state/age;
- upcoming billing/renewal events.

Every card opens a scoped detail report whose rows reproduce the card total. The card identifies period and as-of behavior. The owner may not interpret collections this month as rent earned this month unless label and accounting policy say so.

### 9.1 Dashboard card rules

- Display metric label, value, currency/unit, date basis, freshness and optional comparison period.
- A card filter carries into the detail route.
- Use the same calculation service/read model as the detailed report.
- Do not compute a separate simplified browser total.
- An empty dataset shows a useful no-data state, not a fake zero when source import failed.
- An unavailable/stale card says source is delayed or unavailable.
- Do not compare periods with different day counts without stating comparison basis.

## 10. Inventory, occupancy and availability reports

### 10.1 Inventory report

Grain: one row per property/unit or selected grouping. Useful fields include property/unit reference, unit type, record status, operational availability, listing state, rent/currency where authorized and tenancy link/status where authorized.

Do not expose tenant name/contact to a report permission that only allows occupancy counts.

### 10.2 Occupancy report

Occupancy is derived from tenancy date/status facts and approved reserving-state rules. It is not an editable property/unit boolean.

Candidate measures:
- rentable inventory count;
- occupied count on an as-of date;
- vacant count on an as-of date;
- future-occupied count for a future interval;
- operationally unavailable count;
- occupancy rate = occupied eligible units / eligible rentable units × 100.

The denominator must explicitly define whether archived, under-construction, non-rentable, owner-use, blocked, maintenance and future-reserved units are included. The exact tenancy states that occupy inventory and date interval convention remain governed by BUSINESS-RULES.md and STATE-MACHINES.md. Until those policies are approved, report raw state counts or mark the rate provisional; do not invent a denominator.

### 10.3 Availability report

Availability is a separate operational dimension. A unit may be vacant but unavailable due to maintenance or owner hold; a unit may be occupied but still have a published stale listing needing pause. Show occupancy, operational availability and listing publication independently.

### 10.4 Occupancy trend

For trend charts, define snapshot frequency and source cutoff (daily/weekly/monthly). Do not count each tenancy row as one occupied unit when one unit has multiple occupant records. Count the inventory grain exactly once.

## 11. Agreement and tenancy reports

Candidate reports:
- active/upcoming/ending/ended tenancies;
- agreement status and expiry;
- move-in/move-out schedule;
- tenancy occupancy history;
- expiring agreement follow-up;
- pending activation or missing prerequisite queue.

Do not treat application approval as tenancy activation. Do not infer executed agreements from uploaded files or signature invitations. Use verified agreement aggregate/version/signer states from STATE-MACHINES.md.

Tenant-facing reports include only the current authenticated tenant's permitted tenancy and agreement records. Co-occupant personal information is excluded unless an explicit approved disclosure rule applies.

## 12. Invoice, receivable and aging reports

### 12.1 Outstanding invoice report

Grain: one row per issued invoice (with line detail only when permission and report purpose require it).

Candidate fields:
- invoice number, issue date, billing period, due date;
- property/unit and tenancy reference within scope;
- invoice total/currency;
- valid credits/adjustments;
- applied payment amount;
- outstanding collectible amount as of cutoff;
- derived aging bucket;
- settlement projection and source freshness.

Do not include voided/draft invoices in collectible balances. Distinguish partly settled, settled and overdue as derived report states; do not persist or accept a client filter for a made-up invoice enum.

### 12.2 Aging buckets

Aging is calculated from due date and chosen as-of business date. Candidate bands may include current/not due, 1–30, 31–60, 61–90 and over 90 days, but these bands are a presentation policy requiring approval. Store bucket policy version used for historical exports. Do not silently change historical close reports when bucket bands are updated.

### 12.3 Receivable reconciliation

Invoice outstanding totals must reconcile to invoice-level details and selected operational/ledger source. Explain differences between subledger balance and posted accounting control account; do not force them to agree by editing a projection.

## 13. Collections and payment reports

### 13.1 Collections by received date

Grain may be one confirmed payment or a grouped summary. Include received/captured timestamp, method/source, internal payment ID, masked provider/offline reference, amount/currency, property/tenancy context under scope, allocated amount and unapplied amount.

Include only confirmed receipt facts for confirmed-collection measures. Keep online provider capture and authorized offline confirmation visibly distinct.

### 13.2 Payment method report

Group by approved method categories, not arbitrary client-supplied text. Do not expose full UPI IDs, bank account numbers, card data or provider payloads.

### 13.3 Allocations report

Show allocations and reversals as distinct movements, with source payment and invoice references. A payment may be partially allocated or unapplied. Do not count one payment as collected again for every invoice it is split across.

### 13.4 Unknown and pending attempts

Unknown payment attempts are operational exceptions, not collections. Provide a separate attempt/reconciliation report with age, provider reference, current internal attempt state and next action. Do not count an unknown amount in gross confirmed receipts.

### 13.5 Provider settlement and bank report

Show capture date, settlement batch/row, gross, refunds, fees, fee tax/adjustments, expected net, bank credit date/value date and matching outcome separately. Provider settlement is not the same as a bank credit. Follow PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md for exceptions.

## 14. Refund, chargeback and unapplied-funds reports

Refund report distinguishes requested, awaiting approval, submitted, outcome unknown, confirmed completed, rejected/failed and cancelled according to canonical refund states. Only verified provider completion is a completed provider refund. Report reserved/in-flight value separately from completed refunds.

Chargebacks/disputes are distinct from refunds; include provider deadline, response owner and evidence status only for authorized finance personnel.

Unapplied-funds report includes confirmed money not currently allocated to an invoice, amount/currency, source, age, reason, owner and proposed next action. It must not silently label unapplied amounts as rent revenue or tenant credit without approved accounting treatment.

## 15. Deposit reports

Deposit reporting is separate from rent receivable, rent collection and subscription billing.

Candidate measures:
- confirmed deposits received;
- approved deductions;
- confirmed refunds;
- reversal/adjustment movements;
- held/current deposit liability as of date;
- unresolved deductions/disputes;
- deposits awaiting move-out settlement.

Calculate from immutable deposit movements under FINANCIAL-DOMAIN.md, not a mutable status or manual dashboard balance. Tenant view may show only their own disclosed deposit position and movement history.

## 16. Expense and vendor reports

### 16.1 Expense register

Grain: one expense record. Include property/unit, category, vendor label/reference as authorized, incurred date, submitted/approved/paid state, exact amount/currency, attachment reference, payment date, approval actor and source journal link as allowed.

### 16.2 Separate incurred and paid views

BR-EXP-005 requires reports to distinguish incurred date from payment date.

- Incurred report: expenses included by incurred-date policy.
- Paid report: actual payment movements by paid date.
- Approved-but-unpaid and submitted/unapproved expenses must not be shown as paid.
- Journal expense recognition follows approved accounting policy.

### 16.3 Expense analytics

Category/property comparisons show period, currency and included statuses. Do not rank staff or vendors with tiny sample sizes or expose private vendor/bank details beyond report permission.

## 17. Maintenance and operations reports

Candidate dimensions:
- request status;
- age since creation;
- current assignee and assignment age;
- property/unit;
- priority/severity where approved;
- overdue/SLA band where SLA policy exists;
- reopened count;
- resolution time;
- open/blocked request backlog.

Do not create an SLA breach metric until policy defines start/pause/stop clocks, business hours, holidays, severity and ownership. Report elapsed age separately from an unapproved target. Tenant self-service report contains only own tenancy requests.

## 18. Marketplace reports and analytics

Search-and-marketplace analytics are owned by SEARCH-AND-MARKETPLACE.md and PRODUCT-ANALYTICS-EVENTS.md when authored. Shared report rules:
- Aggregate listing impressions, detail views, saves, application starts/submissions, viewing requests and conversion only from approved event definitions.
- Distinguish event occurrences from unique people, sessions and devices.
- Deduplicate retries and repeated client events under a documented event identity/window.
- Filter bots, internal test traffic and employee activity only under documented rules.
- Do not expose applicant identities in owner dashboards.
- Apply small-cohort suppression where counts could identify an applicant/tenant.
- An application count is not a tenancy count; approval is not activation.
- Listing views are analytics events, not inventory or payment facts.
- Do not use analytics events to decide invoice balance, occupancy or tenant eligibility.

## 19. SaaS subscription and platform reports

SaaS subscription reporting is owned by SAAS-SUBSCRIPTIONS.md and remains outside rental reporting.

Candidate platform reports:
- subscription receivables by plan version and billing period;
- issued subscription invoices and credits;
- confirmed subscription payments/refunds;
- renewal definitive failures and unknown outcomes;
- trial/past-due/grace/suspended/cancelled cohorts;
- entitlement usage, quota reservations and limit denials;
- plan-version grandfathering;
- provider clearing, fees, settlement and bank reconciliation;
- subscription adjustment and approval audit.

Platform Finance access is controlled by platform permissions. Organization owners may see their own subscription history, usage and invoices; they do not see other organizations' platform billing.

## 20. Tenant statement and personal financial view

A tenant statement is a scoped chronological view, not a new accounting source.

Candidate rows:
- issued rent invoice;
- credit note/adjustment;
- payment received;
- payment allocation;
- allocation reversal;
- refund request/completion;
- deposit movement only when disclosure is approved;
- other approved tenancy charges.

Each row has source identity, effective/display date, description, debit/credit presentation, amount/currency, running-balance policy and reference to original source. Separate invoice obligation from receipt movement; avoid double-counting a payment and its allocation as two receipts.

A tenant must not see internal notes, other tenants' balances, owner expenses, provider settlement reports or staff-only reconciliation evidence.

## 21. Accounting reports and period close

Accounting reports are enabled only after chart of accounts, accounting basis, financial period, revenue recognition, tax treatment, close/lock and report definitions are approved by qualified Finance/Accounting.

Potential reports:
- trial balance;
- general ledger detail;
- account activity;
- income/expense statement;
- balance sheet;
- receivable/payable control accounts;
- cash/bank/gateway clearing reconciliation;
- deposit liability schedule;
- subscription revenue schedule as separate platform accounting.

Rules:
- Read posted journals only unless report explicitly labels draft/unposted data.
- Every journal report includes journal ID, posting date/accounting period, source type/ID, currency, debit, credit, reversal reference and status.
- Trial balance sums debits/credits by account and currency under approved account mapping.
- Financial statements identify cash/accrual basis, recognition policy, fiscal period and accounting currency.
- Do not infer statutory statements or tax reports from an operational dashboard.
- Closed periods retain original report evidence; later correction follows approved adjustment policy.
- A reconciliation difference appears as an exception and explanatory schedule, not a suppressed variance.

## 22. Metric definition catalogue

The following is a minimum report vocabulary. Exact inclusion rules that depend on unresolved product policy must be documented before a metric is exposed as authoritative.

| Metric key | Definition / candidate calculation | Primary basis | Guard |
|---|---|---|---|
| inventory.rentable_units | Count eligible rentable units in scope | Inventory as-of | Eligibility policy required |
| occupancy.rate | Occupied eligible units / eligible rentable units × 100 | Tenancy date/status snapshot | Denominator/reserving states approved |
| occupancy.vacant_units | Eligible rentable units minus occupied units under approved occupancy rule | Inventory as-of | Vacant does not mean available |
| availability.available_units | Units operationally available and not occupied/held under approved rules | Availability as-of | Separate from listing state |
| tenancy.active_count | Count tenancy aggregates in canonical active states | Tenancy state as-of | Do not count occupant rows |
| agreement.expiring_count | Executed agreements expiring in selected date range | Contract end date | Only executed versions |
| invoice.issued_total | Sum issued invoice totals | Invoice issue date | Group by currency |
| invoice.outstanding | Sum valid collectible balances as of cutoff | As-of business date | Canonical finance calculation |
| invoice.overdue | Outstanding balances whose due date is before as-of date | Due date + as-of | Derived, not editable status |
| collection.gross_confirmed | Sum confirmed payment receipts in window | Payment received date | Excludes attempts; group by currency |
| collection.net_of_refunds | Confirmed receipts less verified refunds under selected refund date basis | Received/completion dates | Label exact date basis |
| payment.allocated | Sum valid allocations in window/as-of | Allocation date | Distinct from receipts |
| payment.unapplied | Confirmed receipt less valid allocations as-of | As-of | Treatment not inferred |
| refund.completed | Sum provider-verified completed refunds | Refund completion date | Unknown/submitted excluded |
| settlement.expected_net | Provider gross less provider refund/fee/tax/adjustments per report semantics | Settlement batch date | Provider-specific signs/columns |
| bank.payout_received | Matched bank credit amount | Bank value/credit date | Not automatically tenant collection |
| deposit.held | Confirmed deposit receipts less approved deductions/refunds and valid reversals | As-of movement balance | Separate liability |
| expense.incurred | Sum expenses included by incurred-date policy | Expense incurred date | Status policy explicit |
| expense.paid | Sum verified paid movements | Payment date | Not same as incurred |
| maintenance.open | Count requests in nonterminal states | State as-of | Canonical maintenance states |
| maintenance.age | As-of time minus created time | Elapsed time | SLA needs approval |
| marketplace.conversion | Defined downstream outcome / eligible upstream event cohort | Event/cohort window | Event definitions and denominator fixed |
| subscription.receivable | Subscription invoice balance under platform finance rules | As-of period | Separate from rent |
| subscription.active | Count subscriptions in approved current states | Platform as-of | State set/trial treatment approved |

Metric owners publish a glossary entry if a metric differs from this candidate definition. Never reuse one key with a different formula across dashboard and export.

## 23. Report API and query contract

Existing report routes in API-ROUTES.md include:

| Method | Route | Permission | Purpose |
|---|---|---|---|
| GET | /organizations/{organizationId}/reports/overview | report.read | Dashboard aggregates |
| GET | /organizations/{organizationId}/reports/occupancy | report.occupancy.read | Occupancy by property/unit/date |
| GET | /organizations/{organizationId}/reports/collections | report.financial.read | Collections by received date/source/status |
| GET | /organizations/{organizationId}/reports/outstanding-invoices | report.financial.read | Outstanding/overdue by due date and balance |
| GET | /organizations/{organizationId}/reports/expenses | report.expense.read | Expenses by incurred/paid date and category |
| GET | /organizations/{organizationId}/reports/maintenance | report.operations.read | Maintenance status/age/SLA |
| GET | /organizations/{organizationId}/reports/deposits | report.financial.read | Held, deducted and refunded deposits |
| POST | /organizations/{organizationId}/exports | export.create | Start async export |
| GET | /organizations/{organizationId}/exports/{exportId} | export.read | Read export status |
| GET | /organizations/{organizationId}/exports/{exportId}/download | export.download | Authorized short-lived download |

These routes are canonical as listed. Add a new report route only after its permission, DTO, query semantics, pagination, date basis, export behavior and tests are specified.

### 23.1 Query parameters

A report request may support from/to with explicit field basis, propertyId/unitId/tenancyId subject to scope checks, category/method/status filters from approved enums, currency, grouping interval and group-by fields from an allow-list, cursor/page size with server maximum, and asOf cutoff where supported.

Reject unknown sort/group fields, unbounded filters and arbitrary SQL-like expressions. Filter values must not be used as permission scope.

### 23.2 Response envelope

Use canonical API response/error contract. The data portion should provide reportKey and metric-definition version, normalized filters/boundaries, organization timezone, currency or currency-grouped values, asOf and generatedAt, source freshness/watermark, completeness/partial/stale indicator, summary measures, rows/series with stable IDs and pagination, and safe explanation when result is unavailable or partial.

Do not invent a second generic response envelope if API-CONTRACTS.md already defines one; extend the canonical DTO.

## 24. Export jobs: CSV, spreadsheet and PDF

Exports are asynchronous for potentially large/expensive datasets. Do not generate large PDFs or query thousands of rows inside the interactive HTTP request.

### 24.1 Create and execute

1. Authenticate and authorize export.create.
2. Validate report key, scope, date basis, filters, output format and purpose.
3. Estimate cost/row count within bounded limits.
4. Create export job with requester, organization/security plane, report key, normalized filters, authorization policy version, requested format and expiry policy.
5. Queue durable work through outbox/worker; return export ID.
6. At execution, re-check requester's current access or use a reviewed minimal authorization snapshot under the export policy. Do not retain broader access after role revocation.
7. Query using same metric definitions and scope as interactive report.
8. Record source as-of/watermarks, generated time, row count, file hash/size and result.
9. Store output in private object storage with short-lived download grant.
10. On download, re-check current authorization, export ownership/scope, expiry and legal hold.
11. Audit creation, generation, download, failure, expiry and deletion.

A job must not become a hidden way to retain access after actor permissions are revoked.

### 24.2 CSV and spreadsheet safety

- Escape delimiter, quote and newline characters correctly.
- Defend against spreadsheet formula injection: cells whose normalized content could be interpreted as formulas must be encoded using a reviewed safe export policy.
- Keep identifiers as text where leading zeros matter.
- Preserve decimal/currency values without binary float conversion.
- Use UTF-8 and document BOM behavior for supported spreadsheet clients.
- Prevent unintended hyperlink or formula evaluation from untrusted text.
- Apply maximum row count, file size, execution time and concurrent export limits.
- Do not export hidden/internal/private fields because they are present in an ORM object.

### 24.3 PDF exports

PDF report templates define page size, timezone, currency, organization identity fields, generated timestamp, filters, as-of cutoff, page numbering and footer/disclaimer as required. Never present an operational summary as a statutory tax invoice or audited financial statement.

### 24.4 Expiry and retention

Export retention, download lifetime, re-generation and legal-hold behavior follow DATA-LIFECYCLE.md. Signed URL expiry is not a substitute for checking access before URL issuance. Delete expired files and derivative copies according to data lifecycle; record minimal audit evidence.

## 25. Read models, aggregation and cache architecture

### 25.1 Source versus projection

A report read model may be a bounded SQL aggregation over source tables, database view, materialized view, transactionally maintained aggregate or asynchronously rebuilt projection.

Choose the simplest method that meets measured latency and freshness needs. Source records remain authoritative. Do not add a warehouse or event pipeline before scale and product needs justify it.

### 25.2 Freshness policy

Each report declares a freshness class:
- **Transactional/current:** authoritative source query or transactionally maintained projection for decisions requiring immediate consistency.
- **Near real-time:** asynchronous projection with visible watermark and bounded lag target.
- **Periodic:** scheduled snapshot for historical trends or heavy summaries.
- **Reproducible close:** immutable snapshot/export tied to cutoff, source set and metric version.

Do not imply a near-real-time projection is current at transaction time.

### 25.3 Cache isolation

Cache keys include report key and definition version, organization/platform scope, effective property/tenant scope fingerprint, normalized filters/date window/timezone/currency, relevant data version/watermark and permission/policy version where needed.

Do not cache an authorized response by URL alone. Re-check authorization on each request; cache is not permission.

### 25.4 Invalidation

Advance/invalidate report projections after committed source events:
- property/unit lifecycle and assignment changes;
- tenancy activation, date/occupancy changes and move-out;
- agreement execution/expiry changes;
- invoice issue/credit/payment allocation/refund;
- deposit movements;
- expense approval/payment/reversal;
- maintenance status/assignment;
- subscription plan/payment/entitlement/usage changes;
- moderation/public listing/search events for marketplace analytics.

Use outbox/versioned events. Consumers tolerate duplicates and out-of-order delivery. For sensitive or financial details, prefer source recomputation if projection invalidation cannot be proven.

## 26. Performance and query safety

- Apply tenant/organization and property scope in SQL before aggregation.
- Avoid one query per row; use grouped queries and bounded joins.
- Use explicit projections, not full ORM entity graphs.
- Index report filter/join paths based on measured query plans, especially organization/date/status combinations.
- Avoid expensive unbounded COUNT(DISTINCT) on every page load; use a justified projection when measured.
- Use cursor pagination for changing/high-volume detail lists and deterministic order with unique tiebreaker.
- Cap date ranges, page size, grouping cardinality, export rows and concurrent jobs.
- Separate heavy exports/analytics from payment, webhook and tenant mutation worker capacity.
- Read replicas may serve suitable reports only when lag is acceptable and visible; never use stale replicas for entitlement, payment, authorization or immediate financial decisions.
- Bound query duration and cancel expensive work safely.
- Add query telemetry and sample slow plans without logging tenant PII or financial payloads.
- A stale analytics panel must not block core rental operations.

## 27. Privacy, data minimization and small cohorts

- Include only fields necessary for report purpose.
- Use pseudonymous or aggregate identifiers for analytics where person identity is not required.
- Do not expose applicant identity or private listing reports in owner analytics.
- Suppress or coarsen small groups where aggregate values can identify a tenant/applicant; threshold is an explicit privacy/product decision.
- Exclude sensitive free-text notes, contact details, identity documents and full bank/provider identifiers from general exports.
- Use a separate finance export schema for authorized financial staff.
- Mask provider/bank references where full value is not required.
- Do not infer protected characteristics or create sensitive profiles from rent, location or engagement data.
- Apply purpose, consent/notice, retention and deletion under DATA-LIFECYCLE.md and future PRODUCT-ANALYTICS-EVENTS.md.
- Ensure erasure considers exports, materialized aggregates, analytics events, warehouses, caches and backups.
- Audit bulk exports and sensitive report access as required.

## 28. Product analytics event boundary

Operational reports and product analytics are not the same.

Operational data comes from authoritative domain facts such as issued invoice, confirmed payment, tenancy, listing state or maintenance request. Product analytics may use listing view, search interaction or onboarding step events, but these events are not authoritative domain facts.

PRODUCT-ANALYTICS-EVENTS.md owns the event taxonomy and collection contract:
- define event names/schema/version, actor and anonymous identifiers;
- define purpose, consent/notice and allowed destination;
- define deduplication and bot/internal traffic exclusion;
- define retention and deletion propagation;
- separate product analytics from financial reporting and audit logs;
- define small cohort suppression and dashboard access;
- define event loss/late delivery and metric correction behavior.

Do not use analytics event counts as source for invoice, collection, tenancy, occupancy or deposit truth.

## 29. Observability, completeness and report health

For every report family observe query duration, rows read/returned and timeout count, projection lag and source watermark, export queue age/generation duration/row count/file size/failure, stale/partial response frequency, cache hit/miss and invalidation lag, authorization denials and repeated scope probing, reconciliation difference count where financial, and metric/schema version.

Alert on stale critical financial projections, repeated export failures, queue backlog, incorrect row count/control totals, cross-tenant leakage signals and missing data imports. Thresholds require calibration; do not invent operational SLAs in code based solely on this document.

### 29.1 Zero is not always zero

Before displaying zero, verify expected source batches/periods are imported, workers/projections processed through declared watermark, no source query failed or was permission-filtered unexpectedly, actor scope is explicit and inclusion criteria are understood.

Otherwise display data delayed, partial, not available or approved safe state.

## 30. Testing contract

### 30.1 Metric formula tests

- Invoice outstanding equals invoice total less credits/valid allocations plus reversals under canonical finance policy.
- Refunds do not silently mutate original receipt or invoice.
- Confirmed collection excludes attempts, unknown outcomes and rejected offline entries.
- Payment allocation is not double-counted as a second receipt.
- Provider capture and settlement/bank credit remain separate.
- Incurred expenses and paid expenses use different date fields.
- Deposit balance reconciles to deposit movements.
- Occupancy counts unique eligible units, not tenant/occupant rows.
- Marketplace funnel denominator and event deduplication match approved definitions.
- Subscription reporting does not enter rent report totals.

### 30.2 Authorization and privacy tests

- Organization A cannot read or infer Organization B report totals by changing IDs/filters.
- Manager sees only assigned properties across detail, summary, chart, pagination and export.
- Operations Staff cannot read financial reports.
- Tenant sees only own statement and authorized tenancy data.
- Platform Finance can read subscription reports but not rent reports by default.
- Support Agent sees only approved case-scope report data.
- Small-cohort suppression prevents identification in analytics outputs.
- Export cannot include hidden private fields or retain access after revocation.

### 30.3 Date, currency and snapshot tests

- Organization timezone day boundary and daylight-saving zones where applicable.
- Inclusive-start/exclusive-end prevents overlap between adjacent ranges.
- Invoice issue/due/received/settlement/incurred/paid date filters select correct rows.
- As-of snapshot excludes later events and handles late-arriving facts transparently.
- Multi-currency totals remain grouped unless approved FX conversion is invoked.
- Null, zero, unavailable and not-applicable serialize distinctly.

### 30.4 Export and performance tests

- CSV formula injection, encoding, quote/newline and leading-zero identifiers.
- Large export is asynchronous, bounded, resumable or safely failed.
- Export job authorization re-check after membership/permission revocation.
- Download URL expires and cannot cross organization scope.
- Report query plans use expected indexes with representative data.
- Cursor pagination is stable under concurrent inserts.
- Projection duplicate/out-of-order events do not double-count.
- Stale projection has visible freshness and does not masquerade as current.

### 30.5 Reconciliation oracles

For each financial report compare source fact sample rows, report row values, grouped totals, authoritative operational balances or posted journals as applicable, and provider/bank control totals where settlement is included.

Any difference must be classified and explained; tests must not fix totals by changing source records.

## 31. Decisions required before authoritative reporting

Record decisions in PRD/ADR/Finance/Privacy decision register and update affected contracts.

| ID | Decision | Owner(s) | Blocks |
|---|---|---|---|
| REP-DEC-001 | Occupancy denominator and eligible inventory states | Product/Operations | Authoritative occupancy rate |
| REP-DEC-002 | Tenancy statuses that reserve/occupy a unit and date-boundary semantics | Product/Legal/Engineering | Occupancy/availability trend |
| REP-DEC-003 | Dashboard metric period defaults and comparison periods | Product | Owner overview |
| REP-DEC-004 | Cash/accrual basis and revenue recognition reports | Finance/Accountant | Income/financial statements |
| REP-DEC-005 | Fiscal year, accounting period and close snapshot policy | Finance/Accountant | Period close reporting |
| REP-DEC-006 | Aging bucket bands and overdue customer wording | Finance/Product | Receivable aging |
| REP-DEC-007 | Tax-inclusive/exclusive display and rounding per report | Finance/Tax | Customer/finance totals |
| REP-DEC-008 | Deposit disclosure to tenants and co-occupants | Product/Legal | Tenant deposit view |
| REP-DEC-009 | Expense statuses included in incurred/paid summaries | Finance/Operations | Expense report |
| REP-DEC-010 | Maintenance SLA clocks, calendars, pauses and thresholds | Operations/Product | SLA report |
| REP-DEC-011 | Marketplace event purposes, consent/notice and bot filtering | Product/Privacy | Funnel analytics |
| REP-DEC-012 | Small-cohort suppression threshold and aggregation | Privacy/Product | Marketplace and product analytics |
| REP-DEC-013 | Report data retention and export lifetime | Privacy/Legal/Security | Export release |
| REP-DEC-014 | CSV/PDF formats, field allow-lists and maximum sizes | Product/Finance/Security | Export formats |
| REP-DEC-015 | Bulk-export approval, step-up and separation of duties | Security/Finance | Sensitive finance exports |
| REP-DEC-016 | Read replica and projection freshness targets for each report | Engineering/Product | Near-real-time dashboards |
| REP-DEC-017 | FX source, rate timestamp and conversion policy | Finance/Tax | Cross-currency reporting |
| REP-DEC-018 | Tenant statement balance presentation and running-balance basis | Finance/Product | Tenant statement |
| REP-DEC-019 | Platform subscription accounting reports and access model | Platform Finance | Platform reporting |
| REP-DEC-020 | Report metric versioning and historical restatement policy | Product/Finance/Engineering | Reproducible reports |

A report depending on an unresolved decision may show raw/source facts with clear labels, remain provisional or be disabled. Do not silently choose a threshold, rate, accounting basis or legal policy.

## 32. Implementation sequence

1. Inventory actual report routes, current UI, source tables and test harness; distinguish present code from this target.
2. Approve metric definitions and decision gates for the first dashboard/report slice.
3. Define shared report request/response DTOs and Zod validation.
4. Implement organization/tenant/platform actor scoping and permission tests before aggregate queries.
5. Implement direct PostgreSQL aggregation for initial bounded reports.
6. Reconcile metric outputs against seeded source records and Finance calculation oracles.
7. Implement owner overview using the same report services as detail pages.
8. Implement filters, pagination, freshness indicators, empty/error/partial states.
9. Add asynchronous export jobs and private storage only after scope, retention and authorization decisions.
10. Measure query plans and add indexes/projections only when evidence requires.
11. Add marketplace analytics only after event taxonomy, privacy and small-sample policies are approved.
12. Add subscription/platform dashboards only with separate platform security and accounting controls.
13. Complete cross-tenant, concurrency, snapshot, export injection, performance and restore tests.
14. Release one report family at a time; keep accounting reports disabled until qualified policy sign-off.

## 33. Definition of Ready and Done

### Definition of Ready
- Report key, audience, owner and permission are known.
- Source records and report grain are explicit.
- Date basis, timezone and as-of semantics are documented.
- Formula, currency, inclusion and exclusions have a test oracle.
- Organization/property/tenant/platform authorization scope is defined.
- Data freshness and completeness behavior is specified.
- Export, privacy, retention and performance constraints are known.
- Blocking Finance/Product/Legal/Privacy decisions are approved.

### Definition of Done
- Backend calculation is authoritative and reused by dashboard/detail/export.
- Query scope is enforced before aggregation.
- Formula tests cover positive, zero, null, reversal, late-arrival and concurrency cases.
- Financial totals reconcile to sample source records and approved accounting outputs.
- Date/currency and as-of semantics are visible in UI and export.
- Stale/partial/unavailable sources are not rendered as zero.
- Export authorization is re-checked and artifacts expire under policy.
- Cross-organization, property-assignment, tenant and platform isolation tests pass.
- Performance/query plan and freshness behavior are measured.
- Audit, observability, retention and owner runbook are ready.
- Documentation/API/schema/permission/test contracts are updated.
- Exact commit and release evidence are attached before claiming production readiness.

## 34. Related documents and change control

- PRD.md — dashboard and initial report outcomes.
- BUSINESS-RULES.md — occupancy, invoice, payment, expense and deposit invariants.
- STATE-MACHINES.md — canonical lifecycle states.
- FINANCIAL-DOMAIN.md — finance facts and accounting basis.
- SAAS-SUBSCRIPTIONS.md — platform subscription reporting.
- SEARCH-AND-MARKETPLACE.md — marketplace funnel and owner insights.
- API-ROUTES.md and API-CONTRACTS.md — route, permission and response DTO contracts.
- API-BUSINESS-LOGIC.md — report query/use-case ownership.
- DATABASE-SCHEMA.md and DATABASE-CONSTRAINTS.md — source and derived data persistence.
- ROLE-PERMISSIONS-MATRIX.md and AUTHORIZATION.md — report/export access.
- DATA-LIFECYCLE.md — purpose, export, retention and deletion propagation.
- PERFORMANCE-AND-SCALING.md — query budgets and scale strategy.
- OBSERVABILITY.md and MONITORING-AND-ALERTING.md — report and projection health.
- PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md — finance reconciliation and exception operations.
- TESTING.md — fixtures and report correctness testing.
- IMPLEMENTATION-ROADMAP.md — milestone execution and acceptance.

Any new metric, formula, date basis, currency conversion, report permission, projection or export field must be reconciled with its owning domain, API, schema, privacy and tests. Do not let dashboard code become a second calculator or authorization system.
