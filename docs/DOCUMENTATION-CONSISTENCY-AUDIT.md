# Nestora — Documentation Consistency and Implementation-Readiness Audit

**Audit date:** 30 November 2026  
**Repository:** `VishalChoudhary01/Nestora`  
**Branch reviewed:** `docs/architecture-baseline`  
**Audit type:** Cross-document specification review  
**Status:** Findings recorded; remediation and owner decisions remain open unless explicitly marked otherwise

> This is a review of documentation consistency and implementation readiness, not a code audit, legal opinion, security certification, schema validation, or production-readiness approval. No application code or infrastructure was changed. Findings refer to the documentation as it existed on the audit branch at the time of review.

---

## 1. Executive summary

Nestora's documentation now has a substantial domain, security, finance, API, operations and product specification set. The central product and domain boundaries are generally consistent: payment attempts are not confirmed collections; settlement is separate from capture; refund and ledger correction are append-oriented; support access is distinct from organization membership; and platform/organization permissions remain separate.

The audit originally found six material implementation-readiness findings and one documentation-maintenance finding. AUD-001 remains closed at the documentation-contract level, with runtime validation pending. The AUD-002 documentation gap is remediated, but its P0 legal classification and release-evidence gate remains open. AUD-003 through AUD-006 remain partially open; AUD-007 remains pending target-branch review: 

| ID | Severity | Area | Finding | Current disposition |
|---|---|---|---|---|
| AUD-001 | Closed (documentation) | Database types | 65 canonical enum types and 65 ownership mappings; schema type references reconciled | Runtime validation pending |
| AUD-002 | P0 — live-payment hard stop | Legal / payments | Capability-specific PA/PG, marketplace, merchant and fund-flow classification plus release approval still require external evidence | Documentation control remediated; counsel/provider/Finance decisions and implementation evidence pending |
| AUD-003 | P1 — feature-contract gap | Support API | Authenticated requester routes, DTOs and use cases are now specified; public channels, participants, attachments and operational approval remain gated | Partially remediated — authenticated requester contract documented; product/security approval and tests pending |
| AUD-004 | P1 — persistence gap | Support data | Detailed support data model, schema/constraint alignment, retention, storage and audit contracts are now documented; approvals and migration evidence remain | Partially remediated — design authored and reconciled; approvals/implementation pending |
| AUD-005 | P1 — legal-operations gate | Grievances | A detailed effective-dated statutory grievance control model now binds conditional 48-hour acknowledgement / one-calendar-month redressal to evidence, receipt, officer, escalation and 2027 amendment cutover | Partially remediated — design and cross-document controls documented; counsel decision and implementation remain |
| AUD-006 | P1 — M7 decision blocker | Offline payments | Approved offline submission/persistence model exists; evidence, maker-checker policy and implementation remain outstanding | Option B documented consistently; policy approval, migration/code/tests pending |
| AUD-007 | P2 — documentation hygiene | Roadmap / README | Roadmap inventory, progress history and index consistency | Cleanup applied on `docs/architecture-baseline`; target-branch merge/review pending |

**Positive control:** a literal permission-key comparison found **131 unique permission keys** referenced by `API-ROUTES.md` and **131 unique keys** in `ROLE-PERMISSIONS-MATRIX.md`, with no set differences. That check does not replace runtime authorization tests.

**Readiness conclusion:** the specifications are a useful implementation baseline. The enum vocabulary is now reconciled at the documentation level, but database generation still requires actual Prisma/SQL validation and the remaining decision gates. The Redis queue and live-notification contracts are now also reconciled across ADR, environment, API, deployment, observability, testing and roadmap documents. These are documentation decisions only: no dependency, worker, Redis service, SSE route or frontend connection has been implemented. Affected support/payment capabilities should not proceed until their P0/P1 findings and associated decisions are closed with recorded evidence.

## 2. Audit scope and method

The review compared the following source-of-truth documents on the selected branch, with a further 30 November 2026 reconciliation of the BullMQ/SSE decision set:

- Product intent and delivery: `PRD.md`, `IMPLEMENTATION-ROADMAP.md`, `DOCUMENTATION-ROADMAP.md`.
- Domain behavior: `BUSINESS-RULES.md`, `STATE-MACHINES.md`.
- Persistence: `DATABASE-SCHEMA.md`, `DATABASE-CONSTRAINTS.md`.
- Application/API authorization: `API-ROUTES.md`, `ROLE-PERMISSIONS-MATRIX.md`, `API-BUSINESS-LOGIC.md`, `AUTHORIZATION.md`, `ADMIN-GOVERNANCE.md`.
- Finance and payments: `FINANCIAL-DOMAIN.md`, `PAYMENT-FLOWS.md`, `PAYMENT-INTEGRATION.md`, `PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md`.
- Security and operations: `SECURITY.md`, `CUSTOMER-SUPPORT-AND-GRIEVANCE-OPERATIONS.md`, `PRODUCTION-READINESS-CHECKLIST.md`, `TESTING.md`.
- Legal issue register: `LEGAL-AND-COMPLIANCE-CHECKLIST.md`.
- Navigation: `README.md`.

Checks performed:

1. Compared permission-key sets between API routes and the role/permission registry.
2. Compared persisted payment, refund, maintenance and support statuses with the state-machine definitions.
3. Searched schema field types against the schema's canonical enum catalogue.
4. Compared the support feature scope with its schema and route contracts.
5. Compared the live-payment activation gate with the payment/legal release requirements.
6. Compared statutory grievance requirements with the support operating procedure.
7. Reviewed open decisions and stale/duplicate authoring instructions.

This audit did **not** run a TypeScript build, Prisma validation, SQL migration, application test suite, provider sandbox test, legal research opinion or deployment check. A documentation statement is not implementation evidence.

## 3. Findings register

### AUD-001 — Canonical enum catalogue omitted custom types used by schema columns

<badge color="success">Closed — documentation contract</badge>

**Sources updated**

- `DATABASE-SCHEMA.md` §4 now defines 65 canonical enum types with explicit values.
- `DATABASE-SCHEMA.md` §12.12 now maps all 65 enum types to their column usage and owning lifecycle/domain document.
- `STATE-MACHINES.md` §10 defines auxiliary lifecycles for assignment, owner transfer, moderation, document/media publication, adjustments, credit notes, financial periods, plan catalogue, actor attribution and classifications.
- `DATABASE-CONSTRAINTS.md` §21.9 adds enum/type existence, ownership, migration compatibility and test requirements.

**Resolution**

The original review excerpt identified 11 missing status/action types. A complete custom-type scan found 16 additional enum definitions missing from the original catalogue; the canonical catalogue is now expanded from 49 to 65 types.

Three misleading types were removed rather than given invented lifecycle values:
- `accounts.status` now reuses `record_status`; no separate `account_status` is defined.
- `signer_type` is a controlled `VARCHAR(60)` until Legal/Product approve the exact party-role catalogue.
- `proration_method` is a controlled nullable `VARCHAR(40)` until billing policy approves the allowed methods.

Other flexible identifiers (such as `adjustment_type`, `agreement_type`, `document_type`, source/reference types, event/resource/target keys, provider keys and MIME types) remain controlled strings, not invented enums. Settlement values are now explicit and aligned with STATE-MACHINES §7.4; `not_applicable` is derived rather than stored on a gateway-settlement row.

**Why this closes the documentation finding**

Every declared enum now has an explicit value set and an ownership/use mapping. The schema no longer references the removed `account_status`, `signer_type` or `proration_method` custom types. The constraint checklist prevents future undocumented types and unreviewed enum migrations.

**Remaining implementation verification — not yet complete**

- [ ] Extract actual Prisma/SQL enum declarations once implementation schema exists and compare them against all 65 types.
- [ ] Run ORM/schema validation and clean-install migration tests.
- [ ] Add positive/negative persistence tests for enum values and lifecycle guards.
- [ ] Confirm decision-gated values and omit optional types from migrations until their feature decisions are approved.

**Accountable owners:** Backend / Database owner, with domain owners for Finance, Platform Governance, Marketplace, Product and Legal.  
**Status meaning:** Closed as a documentation-consistency defect only. This does not claim Prisma models, SQL enums, migrations or runtime validation have been implemented.

### AUD-002 — Live third-party payment legal classification and approval evidence remain outstanding

<badge color="danger">P0 — hard stop for live third-party merchant collection</badge>

**Sources reviewed**

- `PAYMENT-INTEGRATION.md` opening regulatory/legal activation hard gate and §§19–20.
- `LEGAL-AND-COMPLIANCE-CHECKLIST.md` §15, including the PA/PG definitions, §§15.1–15.4 and LEG-DEC-004 through LEG-DEC-007.
- `PRODUCTION-READINESS-CHECKLIST.md` §12.3 — Live launch restriction.
- `IMPLEMENTATION-ROADMAP.md` M7 and M10 exit evidence.
- `PAYMENT-FLOWS.md` — payment capture, offline receipt and provider-settlement distinctions.

**Current evidence**

The documentation control gap originally recorded for this finding has been remediated:

- The production checklist §12.3 now expressly requires a dated written opinion from qualified Indian counsel identifying the legal entity/entities, activity, merchant of record, marketplace/e-commerce role, provider role and end-to-end funds flow.
- The same release gate expressly requires assessment of the current RBI Payment Aggregator Direction and its PA marketplace-business restriction, evidence-linked LEG-DEC-004 through LEG-DEC-007 (and LEG-DEC-017 where relevant), the approved fund-flow diagram, provider/merchant model, and Finance, Security, Engineering and Product approvals.
- `PAYMENT-INTEGRATION.md` keeps the live capability disabled until a release-specific approval packet exists for the exact entity, capability, provider account and environment.
- `IMPLEMENTATION-ROADMAP.md` M7 and M10 now separate sandbox/technical acceptance from live third-party collection activation and require the Legal/PA/marketplace and fund-flow evidence.
- `LEGAL-AND-COMPLIANCE-CHECKLIST.md` §15 now states the functional distinction: a PA aggregates customer payments and subsequently settles collected funds to merchants (paragraph 4(i)); a PG supplies payment-routing technology without handling funds (paragraph 4(j)). It records the PA-to-merchant contractual relationship requirement (paragraph 10(a)) and the PA marketplace-business prohibition (paragraph 10(b)), with the related PG boundary in paragraphs 10(g)–(h).

**Why the finding remains P0**

The documents define the required decision and controls; they do not supply the real-world facts or approvals. Nestora's legal entity structure, merchant-of-record arrangement, provider account/product, settlement beneficiary, account ownership, custody/control rights and actual end-to-end funds flow still require written classification by qualified Indian counsel and confirmation by the provider and Finance. The present documents do not prove that any particular live rent, deposit, fee, payout, split, netting or custody flow is legally approved or operationally implemented.

**Remaining remediation — external decisions and implementation evidence**

1. Obtain a dated counsel opinion classifying each enabled payment capability by legal entity, merchant, provider role, marketplace relationship and actual funds flow. The opinion must expressly address the current RBI PA/PG test and marketplace restriction.
2. Obtain provider confirmation of the contracted product, merchant/sub-merchant onboarding model, KYC allocation, settlement destination, refund/dispute responsibilities and permitted platform role.
3. Approve and version the fund-flow diagram and LEG-DEC-004 through LEG-DEC-007, with LEG-DEC-017 tax treatment where applicable; record counsel's rationale for any N/A conclusion.
4. Complete Finance/CA, Security, Product and Engineering approval for the exact capability and release SHA.
5. Implement and test the server-side fail-closed capability gate, kill switch and evidence linkage. Keep all unapproved live third-party money movement disabled.

**Accountable owners:** Legal / qualified Indian counsel; Board / Finance; Product; Security; Engineering.  
**Closure evidence:** signed and current capability-specific opinion, provider confirmation, approved fund-flow and entity/merchant matrix, linked decision/sign-off packet, and passing tests proving no live capability can be enabled outside its approved scope.

**Boundary:** The documentation gap is remediated. AUD-002 remains open as a substantive legal, business-model and release-evidence gate. This is not a conclusion that Nestora is a PA, a PG, exempt from PA requirements, or that a legal violation has occurred.
### AUD-003 — Support API catalogue does not define the customer-facing case lifecycle

<badge color="warning">P1 — partially remediated; release remains gated</badge>

**Sources**

- `PRD.md` §§6.5 and 8.16.
- `API-ROUTES.md` §16 and §16.1.
- `API-CONTRACTS.md` §§15, 33.4 and 40.
- `API-BUSINESS-LOGIC.md` §30.
- `ROLE-PERMISSIONS-MATRIX.md` §6.7.
- `AUTHORIZATION.md`.
- `STATE-MACHINES.md` §8.6.
- `CUSTOMER-SUPPORT-AND-GRIEVANCE-OPERATIONS.md` §35.

**Original finding**

The original route inventory defined platform operator case operations but not customer-facing case creation, read, reply and reopen contracts.

**Remediation now documented**

- Authenticated requester routes: list/create/read own case, read customer-visible messages, reply and request reopen from resolved.
- Platform agent routes remain separate and require platform grant, assigned case and command-specific permissions.
- Customer identity is derived from the session; foreign and missing case IDs are concealed identically.
- Internal notes, agent metadata and staff-only evidence are excluded at query/projection level.
- Create/reply are idempotent; case transitions, outbox and audit behavior are mapped to application use cases.
- DTOs, error behavior and negative authorization tests are specified.
- PRD, route inventory, API contract, business logic, state machine, role matrix, authorization and support runbook are aligned.

**Remaining blockers**

1. Product/Security approval of the authenticated requester model, exact categories and reopen policy.
2. Decide public intake, email/phone ingestion, guest applicant access and participant/proxy rules. These are not included in the authenticated baseline.
3. Obtain approval for the documented AUD-004 case/message/event/evidence/assignment/retention model, then complete its actual Prisma/SQL migration, backfill and PostgreSQL tests before enabling support persistence.
4. Add runtime DTO schemas, route-to-permission drift tests, abuse/rate-limit tests, PostgreSQL authorization tests and implementation evidence.
5. Keep attachments, anonymous intake and statutory grievance registration disabled until their separate Product/Legal/Security/Privacy/Operations decisions and implementation-specific release gates are approved and evidenced.

**Accountable owners:** Product / Support Operations; Backend API; Security / Authorization; Legal for public notices and statutory intake.

**Current disposition:** The authenticated customer API contract is documented, but AUD-003 is not closed. No runtime implementation or staffed support capability is claimed.

### AUD-004 — Support persistence model is smaller than the operating contract

<badge color="warning">P1 — design documented; approval and implementation remain open</badge>

**Sources updated**

- `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md` — new 31-section persistence contract.
- `DATABASE-SCHEMA.md` §§12.11–12.17 — core support tables, typed links, evidence and separate clock families.
- `DATABASE-CONSTRAINTS.md` §21.12 — support foreign keys, append-only rules, concurrency and tests.
- `DATA-LIFECYCLE.md` §31 — category-specific retention, holds, erasure and restore.
- `FILE-STORAGE.md` §28 — private support evidence upload, scan, download and deletion.
- `AUDIT-LOGGING.md` §26 — case, message, assignment, evidence and sensitive-read audit.

**Original finding**

The canonical schema had only a compact `support_tickets` row and conditional `support_access_grants`, while the operating contract required messages, internal notes, case events, assignment history, tasks, evidence, typed links and deadline records.

**Remediation now documented**

1. Defined the case aggregate with requester-derived identity, immutable received time, server-owned priority/classification and safe customer projection.
2. Defined customer-visible messages separately from internal-only notes, with immutable author/visibility and controlled redaction.
3. Added append-only per-case event sequence, assignment/handoff history and internal task records.
4. Defined typed organization-scoped link tables instead of an unconstrained polymorphic resource pointer; links do not grant target access.
5. Specified private `PLATFORM_RESTRICTED` evidence metadata, quarantine/scan/download/deletion gates.
6. Separated versioned internal SLA clocks from conditional statutory grievance records and statutory clock evidence.
7. Added retention/legal-hold/restore, audit, concurrency, FK and negative-test requirements.
8. Kept existing `support_access_grants` as the single governance-owned grant model; no duplicate grant or impersonation model is introduced.

**Remaining blockers**

- Product/Support approval of taxonomy, priority, reopen and internal SLA policies.
- Security/Privacy approval of evidence classes, upload threat model, access matrix and retention.
- Legal approval of statutory grievance applicability, designated officer, instrument version and exact statutory clock before enabling those tables/workflows.
- Reconcile the proposed model against actual Prisma schema, migrations and existing data; dry-run backfill and rollback before implementation.
- Implement and pass PostgreSQL FK/concurrency tests, requester/agent authorization tests, evidence scanner/restore tests and migration verification.

**Accountable owners:** Backend / Database; Product / Support Operations; Security / Privacy; Legal for statutory records.

**Current disposition:** The design is documented and reconciled across canonical documents. AUD-004 remains partially open until decisions, actual schema/migration, backfill, automated tests and release evidence exist. No runtime support persistence or attachment capability is claimed.

### AUD-005 — Consumer and intermediary grievance deadlines require separate effective-dated controls

<badge color="warning">P1 — design documented; legal applicability and implementation remain open</badge>

**Sources reconciled**

- `STATUTORY-GRIEVANCE-AND-REGULATORY-DEADLINE-CONTROLS.md` — statutory operations specification covering Consumer E-Commerce entity/seller obligations, IT Intermediary Rules clocks and the 2027 commencement.
- `LEGAL-AND-COMPLIANCE-CHECKLIST.md` §10.3 and §33 — current/future-effective legal basis, applicability and official Gazette register.
- `CUSTOMER-SUPPORT-AND-GRIEVANCE-OPERATIONS.md` §§23.2–23.3 — conditional Consumer E-Commerce and IT Intermediary operating procedures.
- `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md` §§15–16 — proposed obligation records and separate statutory clock instances/events.
- `DATABASE-SCHEMA.md` §12.12 — expanded conditional statutory register and event requirements.
- `PRODUCTION-READINESS-CHECKLIST.md` §§24.1–24.2 — conditional Consumer E-Commerce and intermediary release gates.
- `README.md` — document index.

**Legal baseline and commencement**

The 2020 Consumer Protection (E-Commerce) Rules, G.S.R. 462(E), provide separate 48-hour acknowledgement/one-month redressal duties for covered e-commerce entities (Rule 4(4)–(5)) and covered marketplace sellers (Rule 6(4)(b)). Applicability to Nestora's legal entity, rental/marketplace role, supplier categories and complaints remains for qualified Indian counsel.

The consolidated IT Intermediary Rules, updated 10 February 2026, provide a separate conditional Rule 3(2)(a)(i) 24-hour acknowledgement/seven-day resolution process, Rule 3(2)(a)(ii) receipt/acknowledgement of authority orders without a stated numeric period, a narrow 36-hour content-removal subset, a two-hour remove/disable-access action for specified Rule 3(2)(b) individual-content complaints, and a separate three-hour response to qualifying court/Government actual knowledge under Rule 3(1)(d). Rule 3(1)(g) requires 180-day preservation in specified removal cases, and Rule 3A provides a Grievance Appellate Committee route using digital online dispute resolution from filing through decision. G.S.R. 120(E) brought the relevant 2026 amendments into force on 20 February 2026; G.S.R. 148(E) is the 26 February 2026 corrigendum. Whether any Nestora entity/service is an intermediary, and the exact order/content-category eligibility, remain for qualified Indian counsel.

The 2026 Amendment, G.S.R. 789(E), dated 9 September 2026, commences **1 January 2027**. From that date, amended Rule 4(5) additionally requires a copy of the complaint as recorded by the grievance officer; amended Rule 4(7) makes National Consumer Helpline convergence partnership mandatory for covered e-commerce entities. The original best-efforts NCH wording remains the baseline through 31 December 2026, subject to any further amendment.

**Remediation now documented**

1. Added a legal entity/activity/supplier/consumer/channel-scoped applicability decision; `under_review` is not silently treated as not applicable.
2. Separated source receipt, authoritative entity receipt and system ingestion; assignment or delayed entry cannot reset receipt.
3. Defined independent clock policy representation: Consumer E-Commerce 48-hour/one-calendar-month entity and seller clocks, and conditional IT Intermediary 24-hour/seven-day, specified 36-hour, specified two-hour action and qualifying three-hour Rule 3(1)(d) legal-order tracks; no regime or internal SLA may substitute for another.
4. Separated statutory clocks from internal support SLAs, payment-provider deadlines and generic ticket lifecycle; added independent officer/receipt identity, 180-day Rule 3(1)(g) preservation and Rule 3A appeal/order-compliance records.
5. Defined grievance officer appointment/deputy, acknowledgement evidence, immutable original complaint and separate officer-recorded copy for the amended period.
6. Defined redressal evidence, supplier investigation, NCH convergence, public disclosures, breach monitoring, permissions and privacy/retention controls.
7. Added effective-date, clock-boundary, failed-delivery, authorization, no-pause, idempotency and restore test requirements.
8. Added a conditional production release gate and indexed the specification.

**Remaining blockers**

- Dated counsel opinion for each covered Nestora legal entity, service/activity, supplier category, consumer class and intake channel.
- Formal officer/deputy appointment, public disclosure, staffing and continuity coverage.
- Counsel approval of exact receipt trigger, one-calendar-month calculation boundary/timezone, transitional cases and definition/evidence of redressal.
- Confirmed NCH partner/convergence onboarding and separate seller-side Rule 6(4)(b) officer/deadline responsibility where required.
- Counsel decision on intermediary classification, Rule 3(2)(a) applicability, 36-hour exclusions, Rule 3(2)(b) two-hour categories, Rule 3(1)(d) written-delegation/rank/content-locator validation and three-hour coverage, Rule 3(1)(g) preservation and Rule 3A GAC appeals.
- Approve a staffed Rule 3(2)(a)(ii) authority-notice receipt/acknowledgement channel and evidence process (without inventing a numeric statutory period), and select the digital Rule 3A(6) ODR workflow for filing through decision and Rule 3A(7) compliance reporting.
- Implement schema/migrations, independent statutory clock instances, routes/permissions, officer commands, effective-dated clock worker, notifications, reports and runbooks for each approved obligation.
- Complete regime-specific boundary, eligibility/exclusion, authorised-order, two-/three-hour urgent-action, 180-day preservation, GAC appeal, authorization, evidence, failure, retention and restore tests; rehearse 1 January 2027 Consumer E-Commerce cutover.

**Accountable owners:** Qualified Indian counsel / Legal; designated Grievance Officer; Support Operations; Backend / Database; Privacy / Security; Product / Marketplace.

**Current disposition:** AUD-005 is partially remediated at the specification and cross-document level, now covering separate e-commerce entity, seller and potential intermediary grievance/order/preservation/appeal processes. It remains open until counsel signs scoped applicability/content/order decisions and the corresponding officer, operational and technical controls are implemented and evidenced. No Nestora legal coverage, officer appointment, NCH partnership, IT Rules intermediary status, production monitoring or compliance is claimed.

### AUD-006 — Offline payment persistence alternatives

<badge color="success">Decision resolved — policy and implementation remain gated</badge>

**Sources reconciled**
- `ADR.md` — ADR-020 selects Option B.
- `OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md` — canonical 23-section decision/implementation contract.
- `BUSINESS-RULES.md` §31.11; `STATE-MACHINES.md` §7.5.
- `DATABASE-SCHEMA.md` §§4, 12.8 and 12.13; `DATABASE-CONSTRAINTS.md` §15.1.
- `PAYMENT-FLOWS.md` §§3.2 and 7; `FINANCIAL-DOMAIN.md` §11.
- `PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md` §15.1.
- `API-ROUTES.md`, `API-CONTRACTS.md`, `API-BUSINESS-LOGIC.md`.
- `ROLE-PERMISSIONS-MATRIX.md`, `AUTHORIZATION.md`, `AUDIT-LOGGING.md`.

**Decision**

Select **Option B**: a pending claim is stored in `offline_payment_submissions`, never in `payments`. Only authorized confirmation creates one canonical confirmed `payments` row linked by unique `offline_payment_submission_id`. The legacy `payment_status.pending_confirmation`, `offline_confirmation_status` and `offline_payment_confirmations` alternatives are removed from the target schema.

**Remediation documented**

1. Added ADR-020 and a dedicated offline payment confirmation/reconciliation specification.
2. Replaced the open A/B persistence choice in Business Rules and State Machines.
3. Updated payment schema and enum ownership to the separate submission aggregate.
4. Added PostgreSQL integrity, actor, same-organization, uniqueness and concurrency requirements.
5. Updated the offline sequence/confirmation policy and Financial Domain semantics.
6. Added route/DTO/use-case contracts, maker-checker permission boundaries and audit events.
7. Added method-specific cash/bank/UPI evidence, daily reconciliation, exception and release controls.
8. Updated M7 roadmap dependencies and README index.

**Remaining blockers — do not mark production-ready**

- Product/Finance/Security must ratify submitter roles, confirmer roles, Primary Owner self-confirm exception, second-approval thresholds and step-up rules.
- Finance must approve cash custody/receipt numbering, receiving-account registration, bank/UPI evidence, duplicate-reference override, backdating, unapplied-funds/overpayment, partial allocation and deposit posting.
- Implement Prisma schema/migrations, API handlers, permissions, worker/outbox, receipt and reconciliation reports.
- Dry-run historical migration/backfill and verify no duplicate/lost financial facts.
- Pass PostgreSQL concurrency, maker-checker, evidence, idempotency, journal, reversal and restore tests.

**Accountable owners:** Product / Finance / Security / Backend / Database.

**Current disposition:** Persistence alternative is resolved at the documentation level. AUD-006 remains **partially open** until policy ratification, migration/code/tests and release evidence are complete. No runtime feature is claimed.

### AUD-007 — Documentation inventory and authoring history needed reconciliation

<badge color="warning">Branch remediation and focused PR review complete — independent review/merge pending</badge>

**Files checked**
- `docs/DOCUMENTATION-ROADMAP.md`
- `README.md`
- The live `docs/` directory on `docs/architecture-baseline`
- Pull request [#1 — docs: add Nestora architecture baseline](https://github.com/VishalChoudhary01/Nestora/pull/1)

**Verified branch baseline**
- The live `docs/` directory contains **68 Markdown files**.
- The roadmap inventory contains **68 unique relative links**; after URL-decoding the legacy filename containing spaces/em dash, there are no missing, stale or duplicate inventory entries.
- README contains **68 unique document links**; after URL-decoding encoded paths, there are no missing, stale or duplicate links.
- The roadmap has one legal-checklist progress heading, one native-mobile progress heading and one current next-action section. Old authoring recommendations are retained only as historical progress.
- The previous roadmap inventory contained duplicate rows for 11 files and omitted specifications; that was corrected on this branch.

**Remediation applied**
1. Rebuilt the roadmap inventory from the live repository tree: 68 files, each listed once.
2. Replaced the stale P0/P1 authoring backlog with an implementation-readiness register tied to AUD-001 through AUD-006.
3. Consolidated duplicate legal and mobile progress sections while preserving distinct evidence.
4. Reclassified old “next documentation” recommendations as completed historical work.
5. Replaced the outdated authoring order with explicit document ownership and a pointer to the single implementation plan, `IMPLEMENTATION-ROADMAP.md`.
6. Added one current next-action section prioritizing remaining approval and implementation gates.
7. Re-ran roadmap and README link checks against the live branch tree: **68/68 exact matches for each index, zero duplicates, zero missing paths and zero stale paths**.

**Focused PR review evidence — 30 November 2026**
- PR #1 targets `main` from `docs/architecture-baseline`; its reviewed head was `5128cbb58e9fa69810f4f6d2e8d47c32bf23fc65`.
- GitHub reports the PR as **open**, **mergeable**, with merge state **clean**; it contains 70 changed files: 68 Markdown documents, `README.md`, and `.github/pull_request_template.md`. No application source files are part of this PR.
- No review submissions, review comments, status contexts or CI check runs were present at the time of this check. The branch-side inventory/authoring-hygiene review is not a substitute for an independent repository-owner review or a full substantive review of every architecture/legal specification.
- The target `main` branch still has the starter README and no `docs/` directory. Therefore post-merge target-branch verification has **not** been performed.

**Remaining closure evidence**
- Obtain an independent maintainer/repository-owner review and merge PR #1 to `main`.
- Re-run the 68-file inventory and README link checks against `main` after merge, and record the resulting target commit SHA.
- Keep AUD-007 open until both merge and target-branch verification are evidenced.

**Accountable owner:** Documentation maintainer / repository owner.

**Current disposition:** Branch cleanup and focused AUD-007 PR review are complete. AUD-007 remains open for independent review/merge and post-merge target verification. No README change was necessary because its current branch index passes the normalized 68/68 check.


### Cross-document reconciliation — ADR-021 / ADR-022 (30 November 2026)

**Scope:** Documentation-only alignment of the background-job queue and live in-app notification stream. No application source, package manifest, lockfile, Prisma schema, migration, infrastructure resource or deployment setting was changed.

**Decisions recorded**
- ADR-021 selects BullMQ 6.x with ioredis behind a Nestora-owned queue adapter. Redis transports work; PostgreSQL outbox/inbox and operation records remain durable truth.
- ADR-022 selects authenticated Server-Sent Events for one-way browser notification invalidation. Redis Pub/Sub is at-most-once and best-effort; notification list/unread APIs backed by PostgreSQL resynchronize after missed signals and reconnects.
- Redis connection ownership is now explicit: queue producer, worker, QueueEvents reader, realtime publisher and realtime subscriber use role-specific credentials/connections. Role URLs may target one managed Redis service only when ACLs and provider capacity support the separation.
- The shared API contract distinguishes `text/event-stream` from the JSON response envelope, defines pre-stream versus post-stream failure semantics and prohibits treating Pub/Sub or Last-Event-ID as durable replay.
- The implementation roadmap assigns queue/worker and SSE implementation to M8, and Redis-loss/reconnect/operational drills to M10.

**Documents reconciled**
- `ADR.md` — accepted technical choices ADR-021 and ADR-022.
- `BACKGROUND-JOBS.md` and `NOTIFICATIONS.md` — queue and notification execution contracts.
- `ENVIRONMENT-CONFIGURATION.md` and `DEPLOYMENT.md` — role-specific server-only Redis variables and operational boundaries.
- `API-ROUTES.md` and `API-CONTRACTS.md` — authenticated stream routes and SSE wire semantics.
- `OBSERVABILITY.md`, `PERFORMANCE-AND-SCALING.md` and `TESTING.md` — telemetry, capacity and failure-test ownership.
- `IMPLEMENTATION-ROADMAP.md` — M8/M10 tasks and acceptance evidence.

**Static consistency checks**
- The role-specific Redis variable names match between the canonical environment registry and deployment summary.
- The two stream paths match the route inventory and are covered by the SSE API contract.
- The API contract explicitly excludes JSON envelopes and durable SSE replay.
- BullMQ/ioredis and SSE/Pub/Sub are recorded as accepted decisions, not as installed or running services.
- All five edited Markdown files retain balanced triple-backtick code fences.

**Remaining implementation evidence**
- Pin exact BullMQ/ioredis package versions and verify the selected managed Redis version, ACL support, persistence, failover and connection limits.
- Implement the queue adapter, outbox dispatcher, worker runtime and durable notification processors.
- Implement authenticated SSE Route Handlers, Pub/Sub publisher/subscriber lifecycle and browser EventSource synchronization.
- Load-test per-instance connection limits, stream duration, heartbeats, resynchronization cadence, fallback polling and Redis connection budgets.
- Pass Redis loss/rebuild, worker crash, duplicate job, Pub/Sub loss, revoked-session and cross-tenant isolation drills.

**Disposition:** Documentation contract aligned. Runtime implementation and release readiness remain NOT STARTED until code, infrastructure and test evidence exist. This reconciliation does not close AUD-001 through AUD-007 or replace their existing decision/approval gates.

### Cross-document reconciliation — payment and notification persistence vocabulary (30 November 2026)

**Findings before correction**
- The `BR-OFFPAY` use-case map still said the pending/confirmed physical payment mapping was awaiting approval, despite ADR-020 Option B already being canonical.
- `DATABASE-SCHEMA.md` §12.13 contained a malformed/orphaned “Offline confirmation” table row.
- `STATE-MACHINES.md` §7.4 listed `not_applicable` as a suggested settlement state without saying that the schema explicitly excludes it from the persisted enum.
- Notification prose used conceptual states (`pending`, `accepted`, `bounced`, `unknown`, `suppressed`, `expired`) as if they were persisted delivery states, while `delivery_status` uses a different canonical vocabulary. The channel union also had `web_push`/`mobile_push` while the database enum used `push_later`.
- The notification specification required per-send attempt history, but the database schema documented only an `attempt_count` projection and no attempt-history relation.

**Documentation remediation applied**
1. Reconciled the offline-payment use-case map to ADR-020 Option B: pending claims live in `offline_payment_submissions`; a canonical `payments` row is created only after authorized confirmation.
2. Replaced the malformed schema alignment row with a complete offline confirmation mapping.
3. Clarified that `not_applicable` is a derived settlement display label, never a stored `settlement_status`.
4. Aligned notification channel enum values with the documented channel contract: `in_app`, `email`, `sms`, `web_push`, `mobile_push`.
5. Mapped provider/conceptual notification outcomes to the exact persisted `delivery_status` values and added a per-send `notification_delivery_attempts` table with unique attempt numbering, outcome normalization, indexes, ERD relation, migration phase and test requirements.
6. Kept channel suppression/expiry distinct from provider failure: a pre-dispatch suppressed/expired delivery is `cancelled` with a safe reason code; it is not a failed provider request.

**Documents reconciled**
- `DATABASE-SCHEMA.md`, `DATABASE-CONSTRAINTS.md`, `DATABASE-MIGRATIONS.md`, `ERD.md`
- `NOTIFICATIONS.md`, `STATE-MACHINES.md`, `BUSINESS-RULES.md`
- `TESTING.md`, `DATA-LIFECYCLE.md`

**Static checks**
- Persisted notification delivery states match across schema, notification specification and state-machine specification.
- Persisted notification channel values match the documented channel contract.
- Per-send attempt history is represented in the schema, relationship matrix, constraints, migration phase, ERD and tests.
- Offline payment persistence remains Option B in the business use-case map and schema alignment.
- `not_applicable` is not described as a persisted settlement enum.
- Markdown code fences and the corrected schema enum-alignment table remain structurally balanced.

**Disposition:** Documentation consistency remediation complete for these findings. No schema, migration, code, package, infrastructure or runtime tests were executed or created. The proposed table/constraints remain unimplemented until the dedicated database implementation phase and approval gates.

## 4. Checks that passed or remain intentionally gated

| Check | Result | Notes |
|---|---|---|
| API route permission keys vs role registry | **PASS** | 131 unique references on each side; no missing or extra keys in the document-level comparison |
| Online payment-attempt state values | **PASS** | Schema catalogue, State Machines §7.3 and Financial Domain §10.1 use the same persisted vocabulary |
| Refund state values | **PASS** | Schema catalogue and State Machines §7.6 align, including `outcome_unknown` and `review_required` |
| Support ticket states | **PASS** | Schema `support_ticket_status` and State Machines §8.6 align |
| Payment attempt vs confirmed payment vs settlement | **PASS** | Capture/confirmed payment and provider/bank settlement are separate; `settlement_status` is present in the 65-type enum catalogue and ownership map |
| Offline confirmation storage model and lifecycle | **PASS — DOCUMENTATION** | ADR-020 Option B; `offline_payment_submissions` is the pending aggregate; persisted submission values are `pending_confirmation`, `confirmed`, `rejected`, `cancelled`; `reversed` belongs to the linked payment correction lifecycle. Code/migration not verified |
| Notification delivery state/channel/attempt alignment | **PASS — DOCUMENTATION** | Schema enum, notification contract, state machine and channel union now match; durable attempt history has a schema/constraint/migration/ERD/test contract. Not implemented or migration-tested |
| Gateway settlement non-applicable representation | **PASS — DOCUMENTATION** | `not_applicable` is explicitly derived for direct/offline collections and is not a persisted `settlement_status` value |
| Tenancy date interval/occupancy blocking states | **DECISION OPEN** | Business Rules and Database Constraints label interval/predicate examples as approval-gated; illustrative SQL must not be treated as approved |
| RBI PA/PG and marketplace classification | **LEGAL GATE OPEN — DOCUMENTED** | PA/PG definitions, PA-to-merchant contract and PA marketplace prohibition are recorded in `LEGAL-AND-COMPLIANCE-CHECKLIST.md` §15; counsel's classification of Nestora's actual entity and funds flows remains required (AUD-002) |
| BullMQ queue and role-specific Redis environment contract | **PASS — DOCUMENTATION** | ADR-021, `BACKGROUND-JOBS.md`, `ENVIRONMENT-CONFIGURATION.md` and `DEPLOYMENT.md` agree on producer/worker/QueueEvents roles; package pinning, provider selection and runtime validation are not complete |
| SSE notification route and wire contract | **PASS — DOCUMENTATION** | ADR-022, `API-ROUTES.md`, `API-CONTRACTS.md` and `NOTIFICATIONS.md` agree on authenticated streams, generic invalidation events and PostgreSQL resynchronization; endpoints and browser client are not implemented |
| Realtime queue operational and acceptance plan | **PASS — DOCUMENTATION** | `OBSERVABILITY.md`, `TESTING.md` and M8/M10 roadmap tasks cover Pub/Sub loss, stream reconnect and Redis reconstruction; no operational drill has been run |

The passing results are document-level checks. They are not evidence that the permission engine, state transitions, PostgreSQL constraints or provider workflows exist in code.

## 5. Prioritized remediation sequence

Recommended order:

1. **Close AUD-002 before any live rent, deposit or merchant collection.** Obtain the actual capability-specific counsel opinion, provider confirmation, Finance/CA approval and evidence-linked release packet; keep unapproved money movement disabled. The documentation gate is already present.
2. **Complete AUD-001 runtime verification before schema generation/migrations.** Validate actual Prisma/SQL declarations against the 65 documented enum types, run clean-install migrations and add persistence/lifecycle tests.
3. **Complete AUD-006 before M7 offline-payment launch.** ADR-020 resolves persistence to Option B; ratify evidence/roles/thresholds, implement migration/API and pass PostgreSQL tests.
4. **Close AUD-003 and AUD-004 before enabling the support feature.** Approve customer-facing routes, permission keys and durable case/evidence persistence.
5. **Close AUD-005 before enabling a covered e-commerce/consumer workflow.** Obtain counsel's applicability decision and encode the statutory clock only where it applies.
6. Implement the BullMQ/outbox/worker and authenticated SSE/Pub/Sub flow only after the documentation phase is explicitly closed; use M8 acceptance criteria and defer production recovery/load drills to M10.
7. Merge and review the AUD-007 roadmap cleanup; the README index already matches the current docs tree.

Do not resolve a finding by adding a note to only one document. Changes affecting state, schema, permissions or release gates must update the owning source-of-truth documents together and add regression tests.

## 6. Ownership and status register

| Finding | Primary owner | Dependency | Status |
|---|---|---|---|
| AUD-001 | Backend / Database | Domain state owners | CLOSED — documentation contract; runtime validation pending |
| AUD-002 | Legal / Board / Finance / Product / Security / Engineering | Capability-specific counsel opinion, provider confirmation and implementation-tested fail-closed gate | OPEN — documentation controls present; external classification and release evidence pending |
| AUD-003 | Product / Backend API / Security | Approved channels, requester model, DTOs and authorization tests | PARTIAL — authenticated requester contract documented; approvals/tests pending |
| AUD-004 | Backend / Database / Privacy | Approved case/event/evidence model, migration and tests | PARTIAL — model and cross-document contracts documented; approval/implementation pending |
| AUD-005 | Legal / Grievance owner / Support | Applicability opinion, appointed officer, effective-dated statutory policy, evidence and tests | PARTIAL — design documented; counsel and implementation pending |
| AUD-006 | Product / Finance / Security / Backend / Database | Offline evidence and maker-checker policy, implementation and tests | PARTIAL — Option B cross-document contract aligned; policy/code/tests pending |
| AUD-007 | Documentation maintainer | Merge/review of verified roadmap cleanup | PARTIAL — branch cleanup applied; target-branch evidence pending |

A finding is closed only when its remediation is merged to the target branch and supporting decision/test/release evidence is linked. Updating this register alone does not close an item.

## 7. Audit limitations and change control

- This review compares authored specifications. It does not certify their completeness against every possible feature or legal regime.
- The legal source register is not independently revalidated by this engineering audit. Current legal requirements must be checked by qualified Indian counsel at the time of the relevant launch.
- Provider API behavior, current Razorpay implementation, external bank settlement behavior and actual fund flows were not tested here.
- No schema/Prisma validation was possible from documentation alone. The 65-type enum catalogue and ownership map were checked at the documentation level; runtime Prisma/SQL declarations, migrations and persistence behavior remain unverified.
- No milestone status has been changed. M0–M11 must continue to be updated only from repository implementation and acceptance evidence.

The next implementation-preparation work should resolve the P0/P1 findings in the authoritative documents—not create another broad specification until these contracts are reconciled.
