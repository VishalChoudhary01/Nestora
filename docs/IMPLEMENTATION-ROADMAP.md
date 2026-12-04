# Nestora — Implementation Plan and Delivery Specification

**Status:** Approved phased delivery plan  
**Language:** TypeScript strict  
**Database:** PostgreSQL  
**ORM:** Prisma  
**Backend:** Modular monolith + separate durable worker  
**Execution rule:** One milestone at a time. Plan → implement → test → review → merge. Do not skip acceptance gates.

## 1. Delivery principles
1. Build a trustworthy vertical slice before expanding feature breadth.
2. Establish security, tenant isolation, and financial integrity before building sensitive UI.
3. Database constraints protect invariants; UI validation is not sufficient.
4. Every API mutation validates with Zod and authorizes in application services.
5. Every schema change includes a reviewed migration and tests.
6. Financial writes are transactional and idempotent.
7. Long-running/retryable tasks run in a durable worker, not in a serverless request timer.
8. Keep the modular monolith; do not introduce microservices without measured need and a new ADR.
9. Documentation and tests change with implementation.
10. Do not claim production readiness before operational and recovery gates pass.

## 2. Workstream dependency map

Identity/foundation → authorization → property inventory → marketplace → tenant/tenancy → rent/invoices → payments/ledger → operations/deposits → SaaS administration → production hardening → native mobile later.

Marketplace and tenancy depend on inventory and authorization. Billing depends on active tenancy. Payments depend on invoices. Native mobile depends on stable API contracts and production web workflows.

## 3. Milestones

### M0 — Engineering foundation
**Goal:** Create a reproducible TypeScript application foundation before domain features.
**Scope:** Confirm existing Next.js App Router TypeScript starter and repository agent instructions; strict TypeScript checks; lint/test/build scripts; Tailwind CSS v4 baseline; the documented Nestora design-system foundation (global token integration, approved fonts and one theme bootstrap after its cache/CSP gate); Zod environment validation; Prisma/PostgreSQL setup; connection strategy; structured logging and request IDs; safe error envelope; Vitest and PostgreSQL integration harness; Playwright setup; GitHub Actions CI.

**Design-system sources:** `design/DESIGN-SYSTEM.md` owns visual values and component appearance; `design/DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md` owns the future file-by-file execution plan. This is a later implementation task, not permission to change source files during the documentation-only phase.
**Deliverables:** Working app, health/readiness endpoint, database client boundary, .env.example without secrets, local setup instructions.
**Acceptance:** Clean clone install; typecheck, lint, tests, production build pass; local PostgreSQL connection; initial migration applies to empty DB; secrets are not exposed; CI runs on PRs. Design-system acceptance additionally requires token-to-Tailwind mapping, licensed font/script coverage, a theme bootstrap that does not cause unintended route-wide dynamic rendering, both-theme contrast verification, and keyboard/reduced-motion checks; documentation alone does not constitute implementation.
**Not in scope:** Business domain schema, payments, production data.

### M1 — Identity, phone verification, and workspace
**Goal:** A user securely registers with a required verified mobile number and creates an owner workspace.
**Scope:** Users, credentials, sessions, verification challenges, reset tokens; required name/email/mobile/password; E.164 normalization and duplicate handling; SMS adapter and OTP lifecycle; Argon2id; login/logout/session rotation/revocation/password recovery; organization and primary owner membership; workspace onboarding.
**Acceptance:** Missing phone rejected server-side; invalid phone rejected; phone stored as string; OTP expiry, attempt cap, resend cooldown, reuse prevention, and rate limits work; duplicate verified phone cannot create a second account; retries safely resume or reject; raw session token not stored; logout/reset revokes sessions; two users create independent organizations; exactly one primary owner per organization.
**Dependencies:** SMS provider credentials, privacy/consent wording, email provider decision.

### M2 — Authorization, staff, and audit
**Goal:** Secure workspace collaboration and property-scoped staff permissions.
**Scope:** Memberships/invitations; roles/permissions; property assignments; owner transfer; authorization policies; audit log; active organization resolution.
**Acceptance:** Owner A cannot access Owner B data by guessing IDs; manager limited to assigned properties; revoked/suspended membership loses access; client organization IDs cannot bypass policy; owner transfer is transactional, audited, and leaves one primary owner; tenant remains distinct from staff membership.

### M3 — Property inventory
**Goal:** Owners manage properties and rentable units independent of public listing state.
**Scope:** Properties, optional buildings/floors, rental units, amenities, media, unit status, archive/restore, property dashboard summary.
**Acceptance:** Multiple properties and units; same-organization references only; optional building/floor hierarchy validated; occupied unit cannot be destructively deleted; archived unit cannot be listed or newly tenanted; manager assignment enforced; private media is served only after authorization.

### M4 — Integrated marketplace
**Goal:** Publish eligible inventory and support seeker discovery/application.
**Scope:** Listing lifecycle/media; public search/filter/detail; saved listings; applications/viewing requests; owner review queue; moderation/reporting; public DTO allow-list and cache invalidation.
**Acceptance:** Only eligible units published; listing linked to unit; unpublish preserves inventory and application history; public APIs expose no tenant PII/internal notes/private documents; applications scoped to applicant and authorized staff; search pagination bounded and indexed.

### M5 — Tenant profiles and tenancy lifecycle
**Goal:** Onboard tenants and maintain reliable occupancy/agreement history.
**Scope:** Tenant profiles/account linking/invitations/private documents; tenancy and occupants; agreement versions; draft/pending/active/ended/cancelled lifecycle; move-in, renewal, move-out; application approval handoff.
**Acceptance:** Profile can exist before account and link safely; no account linking by unverified contact alone; tenant sees only own data; activation requires approval and onboarding/agreement steps; exclusive tenancies cannot overlap; adjacent date semantics tested; move-out preserves history; executed agreement versions immutable.

### M6 — Rent schedules and invoices
**Goal:** Predictable, repeatable rent billing.
**Scope:** Versioned rent schedules; billing timezone rules; invoices/items; recurring invoice worker and outbox; due dates/grace periods/overdue processing; credits/proration/adjustments/receipts.
**Acceptance:** Invoice generation idempotent under retries/concurrent workers; rent changes affect future invoices only; issued invoice immutable; unique billing period prevents duplicates; decimal-safe arithmetic; workspace timezone drives billing boundaries; ended tenancy follows configured billing rules; job failures retry and are observable.

### M7 — Payments, refunds, and accounting ledger
**Goal:** Reliably record online/offline collections and reconcile financial events.
**Scope:** Offline entry/confirmation; Razorpay adapter/order/webhook; payment allocations and partial payments; refunds; double-entry chart of accounts/journals; receipts; reconciliation; idempotency; gateway fees and settlement accounting. Live third-party merchant collection is a separately gated capability and is not enabled by completing the technical milestone alone.
**Acceptance:** Browser callback cannot mark payment successful; invalid webhook signature rejected; duplicate/out-of-order event does not double-post; amount/currency/order validated; one payment can allocate to multiple invoices; one invoice can receive multiple payments; allocation cannot exceed payment/invoice due; refund bounded; offline actor/method/date/confirmation recorded; journals balance; gateway clearing/fees/bank settlement reconcile; original records never deleted. Sandbox/technical acceptance is distinct from live activation. No live rent/deposit/third-party collection, owner payout, split or netting is enabled until the flow-specific written Legal classification, PA/marketplace analysis, provider/merchant model, Finance/CA, Security, Engineering and Product approvals are linked to the release record per `PRODUCTION-READINESS-CHECKLIST.md` §12.3 and `LEGAL-AND-COMPLIANCE-CHECKLIST.md` §§15.1–15.4. Unresolved or changed facts keep the affected feature disabled.

### M8 — Deposits and operations
**Goal:** Complete core landlord operations.
**Scope:** Security deposits and deductions/refunds; property expenses and receipts; maintenance requests/comments/assignments/attachments; notification preferences/delivery; reminders; occupancy and financial reports. Notification delivery uses the BullMQ 6.x + ioredis queue adapter selected by ADR-021. Live in-app invalidation uses authenticated SSE with best-effort Redis Pub/Sub as selected by ADR-022; PostgreSQL remains the notification source of truth.
**Acceptance:** Deposit separate from rent revenue; expense scoped to organization and optionally property; maintenance tenant visibility enforced; staff assignment enforced; BullMQ notification jobs are idempotent, retry safely and preserve dead-letter evidence; SSE streams enforce tenant/workspace authorization, emit invalidation signals only and recover from Pub/Sub loss through PostgreSQL resynchronization; reports reconcile with source records; each report declares source/grain/formula/date basis/timezone/currency/as-of/freshness; authorization scope is applied before aggregation; owner dashboard and detail views share metric definitions; exports are asynchronous, scoped, audited and expiry-controlled; accounting statements remain disabled until Finance approves basis/chart/period-close policy. Detailed contract: `REPORTING-AND-ANALYTICS.md`.

### M9 — SaaS subscriptions and platform administration
**Goal:** Introduce Nestora subscription/support operations after core rental value works.
**Scope:** Authenticated requester support cases (create/list/read/reply/request reopen), assigned platform-agent queue and case actions, strict customer/staff message visibility separation, case audit/outbox and requester-scoped authorization; anonymous/public intake, email/phone ingestion, attachments, proxy participants and statutory grievance filing remain gated by Product/Legal/Security and AUD-004. Immutable plan catalogue/versions; server-side entitlements; idempotent usage metering and concurrent quota reservations; subscription lifecycle; immutable subscription invoices; subscription-specific checkout/payment/refund; renewal/dunning; upgrade/downgrade; cancellation/suspension; platform finance and audit. Detailed contract: `SAAS-SUBSCRIPTIONS.md`. Commercial, tax, trial, grace, retry, quota and cancellation policies remain decision-gated.
**Acceptance:** Authenticated customer support API passes requester-only list/detail/message/reply/reopen authorization tests; agent commands require assigned-case and exact platform permission; internal notes never appear in customer DTOs; create/reply idempotency and audit/outbox are verified; `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md` is approved, reconciled against actual Prisma/migration state, and its backfill, FK, concurrency, retention and authorization tests pass before support is enabled. Evidence upload and statutory grievance persistence remain separately gated by Security/Privacy and Legal decisions. Public intake/attachments remain disabled until separately approved. Published immutable plan version bound to subscription; entitlements enforced server-side across API/worker; usage and quotas idempotent/concurrency-safe; subscription invoices/payments/refunds cannot enter rent allocations; provider unknown outcomes reconcile without duplicate charge; platform finance is isolated; downgrade/cancel/suspension preserve historical resources; approved commercial/tax/security gates and finance reconciliation evidence exist.

### M10 — Production hardening and launch
**Goal:** Prove system security, observability, recoverability, and operational readiness.
**Scope:** Staging/production isolation; migration runbooks; backups/PITR and restore drills; BullMQ/Redis failover, worker scaling/graceful shutdown/dead-letter/replay; SSE connection-duration/reconnect and Pub/Sub degradation drills; live payment certification/reconciliation; security/privacy review; load tests/query optimization; Sentry/metrics/alerts/incident runbooks; PWA/accessibility audit; qualified legal/privacy/tax/payment review.
**Acceptance:** Backup restore demonstrated; no cross-organization/tenant test failures; payment reconciliation passes; migration recovery documented/tested; worker restart/retry and complete Redis queue reconstruction have no lost/duplicated financial effects; SSE reconnects after stream-duration close, deployment restart and Pub/Sub loss without unbounded polling or stale authorization; critical staging E2E passes; alerts active; secrets and personal data handled by policy; launch checklist signed off. Any enabled live rent/deposit/third-party collection or payout capability additionally requires the capability-specific dated Legal classification, RBI PA/marketplace assessment, provider/merchant and fund-flow evidence, Finance/CA, Security, Engineering and Product sign-offs linked to the exact release record under `PRODUCTION-READINESS-CHECKLIST.md` §12.3. A technically ready release remains NO-GO for that capability if the legal model is unresolved.

### M11 — Native mobile (later)
**Goal:** Add native clients after responsive web workflows and API contracts stabilize.
**Scope:** Expo/React Native; shared API client/contracts; authentication/session lifecycle; tenant self-service first; owner/manager workflows prioritized by usage; push notifications; deep links; secure document viewing.
**Acceptance:** Same server authorization and business rules as web; no duplicated financial/tenancy logic; secure token storage/revocation; mobile API contract tests pass; accessibility/error/offline states and release process reviewed.

## 4. Cross-cutting test plan
**Domain unit tests:** permission matrix; tenancy state/date overlap; rent schedule effective dates; invoice totals/credits/due dates; allocation/refund boundaries; ledger balancing; listing eligibility.
**PostgreSQL integration tests:** organization composite FKs; owner membership invariant; tenancy exclusion constraint; invoice uniqueness under concurrency; allocation race conditions; webhook uniqueness; ledger posting; migration from empty and previous release.
**End-to-end journeys:** register with required mobile → OTP verify → workspace; owner creates property/units; publish listing → application → review; tenant link → tenancy → agreement; rent schedule → invoice; partial online payment → verified webhook; offline collection → audit/receipt; maintenance request → assignment; cross-org and cross-tenant access denied.

## 5. Engineering workflow per milestone
1. Review source-of-truth docs and repository state.
2. Create a focused branch from the agreed base.
3. Write implementation plan and affected-file list.
4. Identify schema changes and invariants before coding.
5. Implement the smallest vertical slice.
6. Add unit, integration, and E2E tests.
7. Run formatting, lint, typecheck, tests, Prisma validation, and build.
8. Review migration SQL, authorization, logs, and diff.
9. Update docs and ADRs in the same branch.
10. Open a PR with summary, risks, test evidence, migration notes, and UI screenshots where relevant.
11. Merge only after review and CI; deploy according to environment policy.

## 6. Release gates and non-goals
Do not combine unrelated milestones into one large PR. Do not add microservices, native mobile, advanced AI, or complex multi-currency accounting before core workflows and operational reliability are proven. A milestone is complete only when acceptance criteria, tests, documentation, and operational consequences are satisfied.

---

## 7. Milestone traceability and implementation contracts

This section turns the milestone plan into an execution contract. It does not change the approved milestone order. The referenced documents define requirements; implementation must still inspect the current repository and prove that each requirement is satisfied.

### 7.1 Traceability rules

Every implementation issue or pull request must identify:

- **Product requirement:** PRD requirement or acceptance criterion being delivered.
- **Business rule:** stable rule/decision reference from `BUSINESS-RULES.md`.
- **Use case:** application command/query from `API-BUSINESS-LOGIC.md`.
- **State transition:** source state, target state and guards from `STATE-MACHINES.md`, where applicable.
- **API surface:** method, path, principal, permission and resource scope from `API-ROUTES.md`.
- **Data contract:** affected tables, columns, relations, indexes and constraints from `DATABASE-SCHEMA.md` and `DATABASE-CONSTRAINTS.md`.
- **Authorization:** security plane, permission key, relationship and resource scope from `AUTHORIZATION.md` and `ROLE-PERMISSIONS-MATRIX.md`.
- **Side effects:** audit event, outbox event, notification, job and provider interaction.
- **Verification:** unit, integration, contract, authorization, concurrency, E2E and recovery tests applicable to the change.
- **Operations:** metrics, logs, alerts, runbook, migration and rollback/forward-fix consequences.

A reference is not evidence of completion. Link to test runs, reviewed migration output, CI checks, screenshots or operational drills as appropriate. Mark a requirement **not applicable** only with a short reason.

### 7.2 Cross-cutting ownership map

| Concern | Primary specification | Required implementation evidence |
|---|---|---|
| Product scope and acceptance | `PRD.md` | Accepted product scenarios and sign-off |
| Domain invariants | `BUSINESS-RULES.md` | Domain/application tests and rule traceability |
| Lifecycle transitions | `STATE-MACHINES.md` | Transition guards, history and invalid-transition tests |
| Data model | `DATABASE-SCHEMA.md`, `ERD.md` | Prisma schema, generated migration and PostgreSQL tests |
| Relational integrity | `DATABASE-CONSTRAINTS.md` | SQL constraints and adversarial/concurrency tests |
| Migration operation | `DATABASE-MIGRATIONS.md` | Rehearsed migration, backfill and recovery evidence |
| Backend module boundaries | `BACKEND-ARCHITECTURE.md`, `FOLDER-STRUCTURE.md` | Import/dependency checks and module tests |
| HTTP routes and wire format | `API-ROUTES.md`, `API-CONTRACTS.md` | Route/contract tests and generated or maintained API reference |
| Use-case orchestration | `API-BUSINESS-LOGIC.md` | Application service tests and transaction review |
| Identity and verification | `AUTHENTICATION.md`, `VERIFICATION-FLOWS.md` | OTP/session/recovery security tests |
| Authorization | `AUTHORIZATION.md`, `ROLE-PERMISSIONS-MATRIX.md` | Cross-tenant and cross-role denial tests |
| Platform governance | `ADMIN-GOVERNANCE.md` | MFA, approval, support-grant and audit evidence |
| Financial correctness | `FINANCIAL-DOMAIN.md`, `PAYMENT-FLOWS.md` | Balanced journal, allocation and reconciliation tests |
| Gateway integration | `PAYMENT-INTEGRATION.md`, `PAYMENT-RESILIENCE-AND-RECOVERY.md` | Provider sandbox tests and failure-injection evidence |
| Webhooks and retries | `WEBHOOKS-AND-IDEMPOTENCY.md`, `BACKGROUND-JOBS.md` | Duplicate/replay/crash-window tests |
| Frontend behavior | `FRONTEND-ARCHITECTURE.md`, `FRONTEND-STATE-MANAGEMENT.md` | Component, cache-isolation, accessibility and E2E tests |
| Runtime configuration | `ENVIRONMENT-CONFIGURATION.md` | Per-process validation and environment-isolation tests |
| Privacy and retention | `DATA-LIFECYCLE.md`, `SECURITY.md` | Retention/deletion tests and reviewed policy |
| Operations and recovery | `OBSERVABILITY.md`, `MONITORING-AND-ALERTING.md`, `INCIDENT-RUNBOOKS.md`, `BACKUP-AND-DISASTER-RECOVERY.md` | Dashboards, tested alerts, runbooks and restore drills |
| Release decision | `PRODUCTION-READINESS-CHECKLIST.md`, `DEPLOYMENT.md` | Evidence-based GO/NO-GO approval |

### 7.3 Milestone dependency and exit matrix

| Milestone | Required prior milestone | Required specifications to review | Minimum exit evidence |
|---|---|---|---|
| M0 Foundation | None | `ADR.md`, `ARCHITECTURE.md`, `FOLDER-STRUCTURE.md`, `TYPESCRIPT-HANDBOOK.md`, `ENGINEERING-STANDARDS.md`, `ENVIRONMENT-CONFIGURATION.md`, `TESTING.md`, `DEPLOYMENT.md` | Reproducible install; validated environment; database connectivity; CI typecheck/lint/test/build; health/readiness checks |
| M1 Identity/workspace | M0 | `PRD.md`, `BUSINESS-RULES.md`, `STATE-MACHINES.md`, `AUTHENTICATION.md`, `VERIFICATION-FLOWS.md`, `API-CONTRACTS.md`, `DATABASE-SCHEMA.md`, `DATABASE-CONSTRAINTS.md`, `SECURITY.md` | OTP abuse/expiry/replay tests; session rotation/revocation tests; duplicate identity tests; isolated workspace creation; recovery tests |
| M2 Authorization/staff/audit | M1 | `AUTHORIZATION.md`, `ROLE-PERMISSIONS-MATRIX.md`, `ADMIN-GOVERNANCE.md`, `AUDIT-LOGGING.md`, `API-ROUTES.md`, `API-BUSINESS-LOGIC.md` | Permission registry/route parity; cross-organization denial; property-scope denial; revocation freshness; audited owner transfer |
| M3 Property inventory | M2 | `DATABASE-SCHEMA.md`, `DATABASE-CONSTRAINTS.md`, `BUSINESS-RULES.md`, `STATE-MACHINES.md`, `FILE-STORAGE.md`, `API-CONTRACTS.md` | Property/unit CRUD and archive rules; composite-FK tests; private media authorization; audit/outbox assertions |
| M4 Marketplace | M3 | `SEARCH-AND-MARKETPLACE.md`, `API-ROUTES.md`, `API-CONTRACTS.md`, `AUTHORIZATION.md`, `FILE-STORAGE.md`, `FRONTEND-ARCHITECTURE.md` | Publication eligibility tests; public DTO privacy tests; bounded/indexed search; application ownership/scope tests; cache invalidation |
| M5 Tenant/tenancy | M4 | `BUSINESS-RULES.md`, `STATE-MACHINES.md`, `DATABASE-CONSTRAINTS.md`, `AUTHENTICATION.md`, `AUTHORIZATION.md`, `API-BUSINESS-LOGIC.md` | Safe tenant linking; occupant access isolation; overlap/concurrency tests; immutable executed agreement versions; move-in/out history |
| M6 Rent/invoices | M5 | `FINANCIAL-DOMAIN.md`, `STATE-MACHINES.md`, `BACKGROUND-JOBS.md`, `DATABASE-MIGRATIONS.md`, `API-BUSINESS-LOGIC.md` | Decimal-safe totals; timezone boundary tests; duplicate concurrent billing prevention; immutable issued invoice; retry/recovery evidence |
| M7 Payments/ledger | M6 | `PAYMENT-FLOWS.md`, `PAYMENT-INTEGRATION.md`, `PAYMENT-RESILIENCE-AND-RECOVERY.md`, `WEBHOOKS-AND-IDEMPOTENCY.md`, `FINANCIAL-DOMAIN.md`, `DATABASE-CONSTRAINTS.md`, `LEGAL-AND-COMPLIANCE-CHECKLIST.md` | Sandbox certification; duplicate/out-of-order webhook tests; unknown-outcome recovery; allocation/refund concurrency; balanced ledger; settlement reconciliation; written Legal/PA/marketplace and fund-flow classification for each live flow; Finance/CA, Security, Engineering and Product approvals linked to the exact release; live third-party collection remains disabled unless all gates pass |
| M8 Deposits/operations | M7 | `FINANCIAL-DOMAIN.md`, `STATE-MACHINES.md`, `NOTIFICATIONS.md`, `BACKGROUND-JOBS.md`, `FILE-STORAGE.md`, `AUTHORIZATION.md` | Deposit liability/reversal tests; maintenance visibility and assignment tests; notification retry/preferences; operational report reconciliation |
| M9 SaaS/platform admin | M8 | `SAAS-SUBSCRIPTIONS.md`, `ADMIN-GOVERNANCE.md`, `AUTHORIZATION.md`, `ROLE-PERMISSIONS-MATRIX.md`, `FINANCIAL-DOMAIN.md`, `PAYMENT-INTEGRATION.md`, `PAYMENT-RESILIENCE-AND-RECOVERY.md` | Entitlement enforcement; separate subscription ledger/billing; audited platform grants; suspension and support-access tests |
| M10 Production launch | M0–M9 | `SECURITY.md`, `TESTING.md`, `OBSERVABILITY.md`, `MONITORING-AND-ALERTING.md`, `BACKUP-AND-DISASTER-RECOVERY.md`, `INCIDENT-RUNBOOKS.md`, `DEPLOYMENT.md`, `PRODUCTION-READINESS-CHECKLIST.md`, `LEGAL-AND-COMPLIANCE-CHECKLIST.md` | Staging E2E; security review; load evidence; restore drill; incident exercise; payment reconciliation; signed GO/NO-GO; any live merchant payment capability has a current written Legal/PA/marketplace and fund-flow classification plus Finance/CA, Security, Engineering and Product approval linked to exact release SHA |
| M11 Native mobile | M10 production gates plus stable, versioned API and approved mobile-auth ADR | `MOBILE-APP-ARCHITECTURE.md`, `API-CONTRACTS.md`, `AUTHENTICATION.md`, `AUTHORIZATION.md`, `ROLE-PERMISSIONS-MATRIX.md`, `NOTIFICATIONS.md`, `FILE-STORAGE.md`, `SECURITY.md`, `DATA-LIFECYCLE.md`, `TESTING.md`, `DEPLOYMENT.md` | Expo SDK/RN compatibility; native session transport/secure storage/rotation/revocation; API contract compatibility; deep-link reauthorization; push-token ownership/payload minimization; private file transfer; no blind offline mutation replay; payment unknown-outcome recovery; accessibility and real-device E2E; signed build/release/rollback evidence |

A milestone may be split into smaller vertical slices, but its exit gate cannot be waived by marking the milestone partially complete.

### 7.4 Vertical slice sequence

Deliver one end-to-end business capability at a time. Each slice includes database, backend, authorization, API, UI, audit/events, tests and operations appropriate to its scope.

| Slice | User-visible outcome | Backend/data boundary | Mandatory proof |
|---|---|---|---|
| VS-00 Foundation health | Team can run and validate the application | Runtime config, DB connection, health/readiness | Clean clone CI and local setup |
| VS-01 Register and verify | User registers and verifies required mobile | User, credential, challenge, delivery and session | OTP expiry/replay/rate-limit and session tests |
| VS-02 Create workspace | Verified user creates owner workspace | Organization and owner membership | Exactly-one-owner and isolation tests |
| VS-03 Invite and manage staff | Owner invites staff and grants bounded role | Invitation, membership, role and permission | Token expiry/replay, grant-ceiling and revocation tests |
| VS-04 Create property and unit | Authorized staff create inventory | Property/building/floor/unit/amenity | Tenant-scoped FKs and property assignment tests |
| VS-05 Upload private media | Authorized user uploads and views private files | Upload intent, object metadata, scan state | Ownership, MIME/size, quarantine and signed-access tests |
| VS-06 Publish listing | Eligible unit becomes publicly discoverable | Listing/version/public projection | Eligibility, public DTO privacy and cache invalidation |
| VS-07 Apply and request viewing | Seeker applies and requests a viewing | Applicant/application/viewing | Applicant isolation, duplicate/idempotency and staff scope |
| VS-08 Link tenant and create tenancy | Approved person becomes tenant/occupant | Tenant profile, link proof, tenancy, occupants | Safe identity linking, approval and overlap constraints |
| VS-09 Execute agreement | Parties sign an immutable agreement version | Agreement aggregate/version/signers | Signer authorization, version immutability and audit |
| VS-10 Generate rent invoice | Active tenancy receives a billing-period invoice | Rent schedule, invoice, lines, recurring job | Timezone, decimal and concurrent idempotency tests |
| VS-11 Collect and reconcile payment | Tenant pays or staff records a verified offline collection | Attempt/payment/allocation/refund/ledger | Provider proof, unknown outcome, duplicate event and ledger tests |
| VS-12 Operate tenancy | Tenant/staff handle maintenance and notifications | Maintenance, attachments, delivery jobs | Visibility, assignment, retry and preference tests |
| VS-13 Close tenancy and settle deposit | Move-out, deductions and deposit refund are recorded | Tenancy history, deposit liability, adjustments | No history deletion; bounded deductions/refunds and reconciliation |
| VS-14 Platform subscription | Organization plan and entitlement are enforced | Subscription, entitlement, subscription billing | Separation from rental receivables and audited plan changes |

The sequence is a planning baseline, not a claim that every slice is currently implemented. A slice can be reordered only after documenting its dependency change and confirming that security, data and financial prerequisites remain satisfied.

### 7.5 First vertical slice: property → unit → listing draft → publication

The first recommended domain slice after foundation and authorization prerequisites is property inventory through listing publication. Do not start it before M0 and the applicable M1/M2 security foundations are accepted.

**Step A — Property creation**
- Resolve the authenticated actor and active organization on the server.
- Require the property-create permission and validate organization membership status.
- Validate normalized address/location fields and required ownership/management metadata.
- Persist the property and its audit event in one transaction.
- Do not trust organization IDs, actor IDs or ownership fields supplied by the browser.
- Test valid creation, missing fields, duplicate/idempotency behavior if exposed, revoked membership, and cross-organization references.

**Step B — Unit creation**
- Confirm the property belongs to the actor's authorized organization and falls within assigned scope.
- Validate unit type, floor/building relationship, occupancy and rentable attributes.
- Enforce same-organization composite relationships and applicable uniqueness.
- Prevent destructive deletion when tenancy, payment, application or audit history references the unit.
- Test property mismatch, duplicate unit reference, archived parent, assigned-manager scope and concurrent create behavior.

**Step C — Listing draft**
- Require a unit eligible for marketplace listing and an authorized listing-management permission.
- Keep internal unit data separate from the public listing projection.
- Store draft content and media references without making it publicly discoverable.
- Validate price/currency, availability, required public fields and allowed media states.
- Test ineligible/archived/occupied unit, unscanned media, missing required content and unauthorized actor.

**Step D — Publication**
- Re-evaluate eligibility inside the authoritative application transaction; a previous UI check is not sufficient.
- Use a concurrency-safe publication guard so simultaneous requests cannot publish conflicting or ineligible inventory.
- Persist publication state/history and an outbox event atomically.
- Build/update the public search projection asynchronously and make projection freshness observable.
- Invalidate relevant cache keys only after committed state is available.
- Test duplicate publish, concurrent publish/unpublish, unit becoming unavailable during publication, outbox retry, projection rebuild and public DTO privacy.

**Slice exit gate**
- Database constraints prove organization/resource relationships.
- API contract tests prove request and response shapes.
- Authorization tests prove cross-organization and property-scope denial.
- Integration tests prove transaction and outbox behavior.
- E2E proves an authorized owner can create inventory and publish a valid listing.
- E2E proves another organization cannot read or mutate it.
- Public response tests prove tenant, owner-private and internal operational data are excluded.
- Logs and audit history identify the actor and organization without leaking secrets or sensitive personal data.
- Migration, rollback/forward-fix and deployment consequences are reviewed.

### 7.6 Product and architecture decision gates

The following policies must be resolved by the product owner/appropriate reviewer before the affected feature is implemented. Engineers must not silently convert an example or proposed default into approved policy.

| Decision | Affected milestone | Required decision / owner |
|---|---|---|
| Required email vs mobile-only registration; verification requirements for each contact | M1 | Product owner; reconcile PRD, authentication and schema before identity migration |
| SMS/email OTP provider, consent wording, delivery fallback and regional restrictions | M1 | Product and operations; security/privacy review |
| Session duration, concurrent sessions, trusted devices and recovery policy | M1 | Product/security |
| Owner transfer acceptance, cooling-off and emergency transfer rules | M2 | Product/legal/security |
| Custom-role creation and maximum delegable permission set | M2 | Product/security; enforce grant ceilings |
| Property/unit uniqueness and address normalization policy | M3 | Product/domain |
| Listing eligibility, pricing disclosure, availability freshness and moderation appeal | M4 | Product/trust & safety |
| Tenant linking proof, co-occupant consent and identity mismatch handling | M5 | Product/legal/security |
| Agreement execution method, signer evidence and e-sign legal review | M5 | Product/legal |
| Billing timezone, due-date calendar, grace periods, proration and rounding | M6 | Product/finance |
| Offline payment evidence and who may confirm/reverse it | M7 | Product/finance/security |
| Gateway merchant account, refund approval and settlement accounting | M7 | Finance/operations/security |
| Deposit deductions, evidence, dispute and refund deadlines | M8 | Product/legal/finance |
| Notification channels, transactional consent and quiet-hour policy | M8 | Product/privacy/operations |
| Subscription plans, trial, grace, suspension and usage measurement | M9 | Product/finance |
| Data retention periods, legal holds and deletion exceptions | M10 | Legal/privacy/security |
| Launch risk acceptance and incident ownership | M10 | Named launch approvers |

A decision record must include the selected policy, alternatives considered, user impact, data/API implications, migration consequences, security/privacy impact, effective date and affected documents. Record architectural decisions in `ADR.md`; product-policy decisions belong in the PRD/business decision register as appropriate.

### 7.7.1 Blocking vs deferrable decisions

- **Blocking:** Affects identity uniqueness, authorization, financial balances, legal execution, data ownership, destructive deletion, or irreversible provider behavior. Do not implement the affected write path until resolved.
- **Deferrable:** Affects presentation, non-critical copy, optional analytics, or a reversible feature flag. Record an owner and deadline; implement only behind an explicit safe default.
- **Never defer:** Tenant isolation, authorization, payment idempotency, auditability of sensitive actions, data backup/recovery, or secure secret handling.

### 7.8 Standard implementation issue template

Every milestone task should use this checklist in its issue or pull request:

```md
## Outcome
What user-visible or operational capability will exist?

## Traceability
- PRD requirement:
- Business rule IDs:
- Use case / command:
- State transition:
- API method and path:
- Permission and resource scope:

## Data and migration
- Tables/columns/indexes/constraints:
- Migration and backfill:
- Lock/availability risk:
- Rollback or forward-fix:

## Security and privacy
- Actor/security plane:
- Authorization checks:
- Tenant isolation tests:
- Sensitive data and logging review:

## Side effects
- Audit event:
- Outbox/domain event:
- Worker/notification/provider calls:
- Idempotency and retry behavior:

## Verification
- Unit:
- PostgreSQL integration:
- API/contract:
- Authorization:
- Concurrency/failure injection:
- E2E/accessibility:
- Commands executed and results:

## Operations
- Logs/metrics/traces:
- Alert/runbook:
- Deployment/configuration:
- Recovery procedure:

## Review
- Changed documents/ADR:
- Known limitations and unresolved decisions:
- Acceptance evidence:
```

### 7.9 Definition of ready and definition of done

**Definition of ready**
- User outcome and scope are unambiguous.
- Dependencies and source-of-truth documents are identified.
- Blocking product decisions are resolved.
- API, authorization, state and data changes are understood.
- Migration and operational risks are reviewed.
- Acceptance tests can be stated before implementation begins.

**Definition of done**
- Acceptance criteria pass on the target test environment.
- Typecheck, lint, unit, integration, contract and applicable E2E tests pass.
- Authorization and tenant-isolation negative tests pass.
- Migration has been reviewed and tested from an empty database and supported prior version.
- Financial changes have idempotency, concurrency and reconciliation evidence.
- Audit, outbox and retry behavior are verified where applicable.
- Logs and metrics are useful and redact secrets/PII.
- Documentation, ADR and operational runbooks are updated.
- CI evidence and reviewer approval are linked.
- No unresolved critical/high security or data-integrity issue remains.
- Release/rollback/forward-fix plan is documented.

A task that is merged but lacks required operational or recovery evidence is not considered production-ready.

### 7.10 Status vocabulary and evidence register

Use only these statuses in milestone tracking:

| Status | Meaning |
|---|---|
| `NOT_STARTED` | No implementation work has begun |
| `IN_PROGRESS` | Work is active; acceptance is incomplete |
| `BLOCKED` | A named dependency, decision or defect prevents safe progress |
| `IN_REVIEW` | Implementation and required evidence are ready for review |
| `ACCEPTED` | Acceptance criteria and required evidence have been reviewed |
| `RELEASED` | Accepted change is deployed to the intended environment and smoke checks pass |
| `DEFERRED` | Explicitly postponed with owner and revisit condition |

Do not infer status from a document being present, a branch existing, or code compiling. Keep a milestone evidence record containing commit/PR, environment, migration version, CI run, test report, security review, operational drill and approver. Record unavailable evidence as missing, not passed.

---

## 8. First implementation execution plan

The first implementation cycle begins with a repository reality check, not immediate feature coding.

### 8.1 Repository and toolchain audit
- Inspect the default branch, current branch, clean/dirty working tree and recent commits.
- Read the actual package manifest, lockfile, Next.js/React/TypeScript versions and scripts.
- Inspect existing app routes, components, configuration and installed dependencies.
- Confirm whether Prisma, PostgreSQL, Redis, worker process, test runner, Playwright and CI workflows exist.
- Compare the actual tree against `FOLDER-STRUCTURE.md` and `ENVIRONMENT-CONFIGURATION.md`.
- Record each finding as **present and verified**, **absent**, **partial**, or **unknown**. Do not report a planned dependency as installed.
- Do not overwrite user changes or regenerate the starter without an explicit, reviewed plan.

### 8.2 Foundation implementation order
1. Confirm and document the supported Node.js version and package-manager/lockfile policy.
2. Add or verify strict TypeScript, lint, formatting and deterministic scripts.
3. Establish validated server-only environment configuration and a safe example file.
4. Establish PostgreSQL/Prisma only after selecting and pinning compatible versions.
5. Add structured logging, correlation IDs and safe error serialization.
6. Add unit and PostgreSQL integration test harnesses.
7. Add CI for install, lint, typecheck, tests and production build.
8. Add health/readiness checks with dependency-aware semantics.
9. Document local setup and verify the clean-clone workflow.

### 8.3 Foundation acceptance evidence
- Clean checkout installs from the committed lockfile.
- No required secret is committed; example values are clearly non-production.
- Invalid/missing required server configuration fails safely at startup.
- Browser bundles contain no server-only secret or database code.
- Health endpoint does not expose environment values, stack traces or infrastructure credentials.
- Readiness accurately reports required dependency availability without leaking connection details.
- CI executes the same core quality commands used locally.
- A clean database can be migrated to the current schema; migration SQL is reviewed.
- Test fixtures cannot access production services or production credentials.

### 8.4 Stop conditions
Stop and resolve before domain implementation if:
- The repository branch or user working tree is not the expected baseline.
- Existing dependencies/configuration contradict the approved architecture.
- Required product policy affects identity or financial data but is unresolved.
- A migration would destroy or reinterpret existing data without a reviewed backfill/recovery plan.
- Tenant isolation cannot be enforced and tested at the application and database boundaries.
- Provider behavior is unknown and the proposed flow would risk duplicate external financial effects.
- CI cannot reproduce the local verification process.

---

## 9. Change control

This roadmap is a controlled planning document, not permission to implement every milestone at once.

- Change one milestone's scope only through a reviewed issue/PR and update this roadmap.
- Any change to module ownership, data ownership, security plane, financial posting, provider behavior, or deployment topology requires review of the relevant ADR.
- A new API route must be added to `API-ROUTES.md`, permission inventory and contract tests in the same change.
- A new persisted state must be reflected in schema, state machine, API DTO, business rules, migration and tests.
- A new financial operation must define its idempotency boundary, transaction, ledger posting, reversal, reconciliation and audit behavior before coding.
- A background job must define payload version, idempotency, retry/backoff, lease/concurrency, dead-letter and replay behavior.
- A new file category must define upload authorization, scanning, access policy, retention and deletion behavior.
- A new environment variable must be added to the canonical registry, process schema, secret store and deployment configuration without exposing its value.
- Update the documentation roadmap when a document is expanded, completed, superseded or found inconsistent.
- Never mark a milestone accepted based only on documentation authoring.

## 10. Current execution status

At the time this roadmap is maintained, this document defines the target plan. It does not assert that M0 or any later milestone is implemented, deployed, or accepted.

Maintain the following evidence table as work begins:

| Milestone | Status | Evidence link | Blockers / decision owner |
|---|---|---|---|
| M0 — Foundation | NOT_STARTED until verified | — | Repository/toolchain audit |
| M1 — Identity/workspace | NOT_STARTED | — | M0; identity and verification decisions |
| M2 — Authorization/staff/audit | NOT_STARTED | — | M1; role/ownership policies |
| M3 — Property inventory | NOT_STARTED | — | M2 |
| M4 — Marketplace | NOT_STARTED | — | M3; listing/moderation policy |
| M5 — Tenant/tenancy | NOT_STARTED | — | M4; tenant-link/agreement policy |
| M6 — Rent/invoices | NOT_STARTED | — | M5; billing calendar/rounding policy |
| M7 — Payments/ledger | NOT_STARTED | — | M6; finance/provider approval |
| M8 — Deposits/operations | NOT_STARTED | — | M7; deposit/notification policies |
| M9 — SaaS/platform administration | NOT_STARTED | — | M8; subscription plan decisions |
| M10 — Production hardening/launch | NOT_STARTED | — | M0–M9; operational/legal/security gates |
| M11 — Native mobile | DEFERRED | — | M10 and stable production API |

Update these statuses only with linked evidence and reviewer approval. If repository inspection shows existing implementation, replace the initial status with a verified assessment and cite the relevant commit, tests and deployment environment.


---

### Offline payment confirmation decision — ADR-020 / AUD-006

M7 uses Option B: `offline_payment_submissions` is the pending aggregate; create the canonical `payments` row only after authorized confirmation. Do not generate `payment_status.pending_confirmation`, `offline_confirmation_status` or `offline_payment_confirmations`. Confirmation atomically creates the payment, approved allocations, balanced journal, audit and outbox intent. Rejection has no payment effect; post-confirmation correction uses the canonical payment reversal workflow.

Before enabling offline collection, Product/Finance/Security must approve submitter and confirmer roles, Primary Owner self-confirm exception, second-approval thresholds, cash custody, bank/UPI evidence, duplicate-reference handling, unapplied funds/overpayment, partial allocation and deposit accounting. See `OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md`. Do not invent thresholds or account mappings.

### Statutory consumer grievance release gate (AUD-005)

Before enabling any legally covered e-commerce grievance workflow:
- obtain a dated counsel applicability decision by legal entity, activity, supplier/consumer scope and intake channel;
- appoint and staff the grievance officer/deputy and approve public disclosures;
- implement immutable receipt evidence and the counsel-approved 48-hour / one-calendar-month policy;
- keep statutory clocks independent of internal support SLA and ticket state;
- implement recorded-complaint copy and NCH convergence from 1 January 2027 where the amended Rules apply;
- implement seller-side routing, separate Rule 6(4)(b) officer/receipt/deadline ownership, redressal authority, monitoring, evidence, retention and restore controls;
- obtain a separate counsel decision on whether each Nestora content service/entity is an intermediary under the IT Rules;
- where covered, implement Rule 3(2)(a)(i) 24-hour acknowledgement/seven-day resolution, Rule 3(2)(a)(ii) order/notice/direction receipt and acknowledgement (without inventing a numeric deadline), the limited 36-hour Rule 3(1)(b) removal path with exclusions, and the specified two-hour Rule 3(2)(b) remove/disable action as distinct events/clock instances;
- implement the separate three-hour Rule 3(1)(d) response to validated court/Government actual knowledge, with written-delegation and Joint Secretary/Director or police-DIG rank checks for written intimations, statutory-basis/nature-of-unlawful-act validation and exact-information locator evidence;
- enforce Rule 3(1)(g) 180-day preservation of the specified removed information and associated records, including longer lawful holds and restore replay;
- implement Rule 3A appeal intake and fully digital online dispute resolution from filing through decision, Committee order and compliance-report handling; use the 30-day filing period from receipt of Grievance Officer communication and obtain counsel approval for qualifying unresolved/no-communication cases;
- staff and rehearse urgent intake, officer coverage, moderation authority and evidence capture for the approved channels;
- pass exact boundary, eligibility/exclusion, effective-date, authorization, failure and audit tests; and
- rehearse and approve the 1 January 2027 commencement cutover.

See `STATUTORY-GRIEVANCE-AND-REGULATORY-DEADLINE-CONTROLS.md`. This gate does not presume Nestora is covered. AUD-005 remains open until Legal and operational implementation evidence are approved.

## 11. Evidence-driven milestone execution matrix

This section makes each M0–M11 milestone executable and reviewable. It adds traceability, implementation sequencing, evidence and recovery requirements; it does not replace the milestone goals and acceptance criteria in Sections 3 and 7.

### 11.1 How to read the traceability references

- **BR references** point to stable rule IDs in BUSINESS-RULES.md. The ranges below are inclusive and must be checked against the current rulebook before implementation.
- **State references** point to canonical sections in STATE-MACHINES.md. The state-machine section is authoritative for status names, guards, allowed transitions and side effects.
- **API references** point to route groups in API-ROUTES.md. Representative paths and permissions are included where useful; the route inventory remains canonical.
- **Use-case references** point to the numbered use-case families in API-BUSINESS-LOGIC.md. Route Handlers call these use cases; they do not own domain behavior.
- **Data references** point to logical table groups in DATABASE-SCHEMA.md. These are proposed schema contracts, not evidence that Prisma models or migrations exist.
- **Migration references** point to ordered phases in DATABASE-MIGRATIONS.md. A phase number is a dependency guide, not permission to generate or apply a migration before final schema and policy review.
- **Test references** describe the minimum evidence for acceptance. TESTING.md owns the test harness, fixture isolation, tiers and shared test conventions.

A rule range is not a claim that every rule in the family is relevant to every code change. The issue/PR must narrow it to the exact rules enforced by the slice and explain any applicable rule omitted from tests.

### 11.2 Milestone-to-source traceability matrix

| Milestone | Business rule IDs | State-machine sections / decisions | API route groups and representative permissions | Use-case families |
|---|---|---|---|---|
| M0 — Foundation | No domain BR range. Security, configuration and engineering standards apply cross-cuttingly. | No business aggregate state. Health/readiness and deployment lifecycle are operational contracts. | No domain route required beyond health/readiness endpoints approved by deployment design. | Runtime/bootstrap, configuration validation, health/readiness, database boundary, logging/error infrastructure. |
| M1 — Identity/workspace | BR-ID-001..018; BR-ORG-001..003 where workspace bootstrap applies; BR-AUD-001..008 for authentication/security audit coverage. | STATE-MACHINES 3.1–3.3; decision gates SM-DEC-001 and SM-DEC-002. | API-ROUTES §3: POST /auth/register, /auth/verify-phone, /auth/resend-phone-otp, /auth/login, /auth/logout, /auth/password/reset; identity is public-challenge/authenticated-self, not organization RBAC. | API-BUSINESS-LOGIC §7 identity and authentication. Workspace creation begins only after verified identity; see §8.1. |
| M2 — Authorization/staff/audit | BR-ORG-001..015; BR-PLAT-001..008; BR-AUD-001..008; BR-CON-001..008 where grants, revocation and ownership race. | STATE-MACHINES 4.1–4.5; decisions SM-DEC-003, SM-DEC-004 and SM-DEC-020. | API-ROUTES §5 organization/membership; §16 platform administration. Representative keys: organization.read, member.read, member.invite, member.suspend, member.remove, platform.admin_grant.create/manage, with exact registry names verified before coding. | API-BUSINESS-LOGIC §8 organization/access control and platform admin operations. |
| M3 — Property inventory | BR-INV-001..010; applicable BR-ORG scope rules; BR-AUD-001..008 for sensitive inventory changes. | STATE-MACHINES §5.1 record lifecycle, occupancy and operational availability as independent dimensions. | API-ROUTES §6: /organizations/{organizationId}/properties, /properties/{propertyId}/units, archive/restore; permissions property.read/create/update/archive/restore and unit.read/create/update. | API-BUSINESS-LOGIC §9 property inventory and §9.3 media upload. |
| M4 — Marketplace | BR-MKT-001..013; BR-APP-001..010; relevant BR-INV rules for listing eligibility; BR-AUD rules for moderation. | STATE-MACHINES §§5.2–5.5 listing, application, viewing and moderation/report lifecycles; decisions SM-DEC-005..008. | API-ROUTES §§4 and 7: public GET /marketplace/listings; organization listing draft/publish/pause/unpublish; application/viewing/report routes. Permission families listing.*, application.*, viewing.*; applicant own-resource routes remain relationship-based. | API-BUSINESS-LOGIC §10 marketplace, listing publication, search, applications and viewings. |
| M5 — Tenant/tenancy | BR-TEN-001..009; BR-LEASE-001..015; BR-AGR-001..006; relevant BR-APP rules for approval handoff. | STATE-MACHINES §§6.1–6.3; decisions SM-DEC-009..011. | API-ROUTES §§8 and 13: tenant profiles, tenant invitations/documents, tenancy lifecycle, tenant self-service. Permission families tenant.*, tenancy.*, agreement.*; tenant self-service is relationship-based, not staff RBAC. | API-BUSINESS-LOGIC §§11–12 tenant linking, tenancy, move-in/out and agreements. |
| M6 — Rent schedules/invoices | BR-BILL-001..012; BR-PAY-001..009; BR-CON-001..008 where recurring jobs, invoice uniqueness or concurrent balance updates apply. | STATE-MACHINES §§7.1–7.2 rent schedule, invoice document and derived balance; decision SM-DEC-012 and applicable SM-DEC-013. | API-ROUTES §9: rent-schedule and invoice routes; permission families rent_schedule.*, invoice.*. | API-BUSINESS-LOGIC §13 rent schedules, recurring invoice generation, manual invoice/credit and balance queries. |
| M7 — Payments/refunds/ledger | BR-ONPAY-001..012; BR-OFFPAY-001..006; BR-REF-001..009; BR-ACC-001..008; BR-PAY-001..009; BR-CON-001..008; applicable BR-AUD rules. | STATE-MACHINES §§7.3–7.6 and §7.8; decisions SM-DEC-014 and SM-DEC-015. Keep payment attempt, captured payment, refund, settlement and ledger status separate. | API-ROUTES §10 and §18.1: tenant payment attempts/status; POST /webhooks/razorpay; offline receipt/confirm/reverse; payment allocation/reversal; refund request/approve/reject/status; settlement/reconciliation routes. Permission families payment.*, refund.*, reconciliation.*. | API-BUSINESS-LOGIC §§14.1–14.9 payment attempt/order, checkout verification, webhook, unknown outcome recovery, allocation, offline confirmation, refunds, settlement and ledger posting. |
| M8 — Deposits/operations | BR-DEP-001..006; BR-EXP-001..005; BR-MNT-001..007; BR-NOT-001..008; applicable BR-ACC and BR-AUD controls. | STATE-MACHINES §7.7 deposits; §§8.1–8.4 expenses, maintenance, notifications and background jobs; decision gates SM-DEC-016..018. | API-ROUTES §§11, 12, 13, 14 and 15. Permission families deposit.*, expense.*, maintenance.*, notification.*, report.*. | API-BUSINESS-LOGIC §§15–18 deposits, expenses, maintenance, notifications, workers and reporting. |
| M9 — SaaS/platform administration | BR-SUB-001..005; BR-PLAT-001..008; BR-AUD-001..008; applicable BR-CON rules for billing/idempotency. | STATE-MACHINES §§4.5, 8.5 and 8.6; decision SM-DEC-019 and platform support decision SM-DEC-020. | API-ROUTES §§16–17: /platform administration and /organizations/{organizationId}/subscription; permission families platform.*, subscription.*, subscription.invoice.*, subscription.payment.*. | API-BUSINESS-LOGIC §8.6 platform operations and subscription use-case family in `SAAS-SUBSCRIPTIONS.md`; add canonical use cases to API-BUSINESS-LOGIC before implementation. |
| M10 — Production hardening/launch | All applicable BR families; mandatory focus on BR-AUD-001..008, BR-CON-001..008, security/privacy/retention and financial correctness. | All state machines exercised in deployed workflows; no new status is introduced merely for operations. | API-ROUTES §§18.1–18.2, privileged platform operations, exports and operational endpoints; permission and workload-identity policy must be verified. | Cross-cutting: deployment, migrations, backup/restore, outbox/inbox, monitoring, incident response, reconciliation and release operations. |
| M11 — Native mobile | Reuse the relevant BR-ID, BR-TEN, BR-LEASE, BR-BILL, BR-PAY, BR-ONPAY, BR-REF and BR-AUD rules; no duplicate mobile-specific business-rule authority. | Reuse authentication/session, tenancy, payment and notification states; no client-owned state transition. | Reuse stable API-ROUTES groups §§3, 8–10 and 13–17 as appropriate. No mobile-only privilege or alternate financial endpoint. | Reuse the same application use cases and API contracts; add a mobile transport/client adapter only. |

### 11.3 Data and migration dependency map by milestone

The table names logical data groups from DATABASE-SCHEMA.md and migration ordering from DATABASE-MIGRATIONS.md. Final table/column names, relationship options, nullability and uniqueness must be reconciled with the approved schema before migration generation.

| Milestone | Principal logical data groups | Migration phases | Data-integrity gate before dependent code |
|---|---|---|---|
| M0 | PostgreSQL baseline; shared IDs/timestamps; environment/configuration; only the shared audit/idempotency/inbox/outbox primitives needed by the first slice. | Phase 00; selected Phase 01 primitives. | Empty-database migration succeeds; roles/extensions/connection limits are reviewed; no secrets in schema, fixtures or logs. |
| M1 | users, credentials, sessions, phone_verification_challenges, email_verification_challenges, password_reset_tokens, login_attempts. | Phase 02 after baseline/shared primitives. | Unique normalized identity policy approved; challenge purpose/destination/expiry/replay constraints; raw session/reset tokens not persisted; safe account enumeration behavior. |
| M2 | organizations, organization_members, organization_invitations, permissions, organization_roles, organization_role_permissions, member_roles, property_assignments, ownership_transfers; platform role/grant records. | Phases 03–04. | Exactly one primary owner invariant; organization-scoped composite relationships; permission registry ownership; revocation and grant ceiling; platform/organization foreign-key boundaries. |
| M3 | properties, buildings, floors, rental_units, amenities, property_amenities, unit_amenities, property_media, unit_media. | Phase 05. | Composite organization/property relationships; valid optional hierarchy; archive/delete guards; no cross-organization child references. |
| M4 | listings, listing_revisions where required, listing_media, saved_listings, rental_applications, application_status_history, application_internal_notes, property_viewings, listing_reports, moderation_actions. | Phase 06. | One listing-to-unit policy; listing eligibility; public projection allow-list; unique saved-listing identity; history preservation and moderation audit. |
| M5 | tenant_profiles, tenant_documents, tenant_invitations, tenancies, tenancy_occupants, rental_agreements, agreement_versions, agreement_signatures, tenancy_status_history. | Phase 07. | Safe tenant-account link proof; same-organization relationships; exclusive occupancy exclusion/concurrency policy; date boundary decision; executed agreement-version immutability. |
| M6 | rent_schedules, rent_schedule_versions, rent_schedule_items where needed, invoices, invoice_items, credit_notes, credit_note_items, invoice_number_sequences. | Phase 08 plus required Phase 01 worker/outbox primitives. | One invoice per approved billing identity; immutable issued snapshot; exact decimal/currency policy; effective-dated schedule versions; unique numbering; concurrent worker idempotency. |
| M7 | payment_attempts, payment_attempt_allocations only if multi-invoice checkout is approved, payments, offline_payment_submissions, payment_allocations, refunds, payment_webhook_events, gateway_settlements, gateway_settlement_items, accounts, ledger_transactions, ledger_entries, reconciliation_batches, reconciliation_items. | Phase 09 followed by Phase 10; Phase 01 inbox/outbox/idempotency must already be ready. | Provider-account-scoped unique identities; durable webhook inbox; allocation/refund concurrency; confirmed-payment-only allocation; balanced per-currency journals; immutable source facts and idempotent posting. |
| M8 | security_deposits, deposit_transactions, financial_adjustments, expense_categories, expenses, expense_attachments, maintenance_requests, maintenance_comments, maintenance_attachments, maintenance_status_history, notifications, notification_deliveries, notification_preferences. | Phase 10 for deposit/accounting dependencies; Phase 11 for operations and notifications. | Deposit liability separate from rent; bounded deductions/refunds; expense approval and paid state separation; maintenance scope; private attachment authorization; notification idempotency. |
| M9 | Subscription plans/versions, organization subscriptions, entitlements/usage, subscription invoices/payments, platform finance and support/audit records as defined in the final schema. | Phase 12. | No subscription/rent record mixing; entitlement enforcement server-side; platform identity/scope separation; idempotent plan transitions and billing. |
| M10 | Hardening constraints/indexes; retention/archival metadata; reconciliation and restore evidence; operational configuration and monitoring records where approved. | Phase 13 and any reviewed expand/contract hardening migration. | Backup/PITR restore, restore-gap reconciliation, migration rehearsal, index/constraint validation, production access review and rollback/forward-fix evidence. |
| M11 | Prefer no new domain tables. Add device/push registration records only after a separate schema decision and privacy/retention review. | No default new phase; reviewed additive migration only if a real mobile capability requires persistence. | Existing API/resource authorization remains authoritative; token revocation, device ownership, expiry and deletion policy tested. |

### 11.4 Milestone execution cards

Each card defines the minimum implementation order, proof and recovery boundary. The narrower feature issue must still list the exact changed files and rules.

#### M0 — Engineering foundation

**Implementation order**
1. Audit the actual repository, lockfile, runtime, scripts, framework versions and existing routes.
2. Decide and pin the supported Node.js/package-manager/tooling versions.
3. Add server-only validated environment configuration and a safe example file.
4. Establish database client and migration execution boundary only after version compatibility is confirmed.
5. Establish structured logs, request correlation, health/readiness and safe error contracts.
6. Add deterministic unit/integration test harness and CI jobs.
7. Prove a clean clone and empty-database path before beginning a domain slice.

**Minimum test evidence**
- Clean install from committed lockfile on supported runtime.
- Invalid/missing required environment value fails safely; no secret appears in browser bundle or logs.
- Health/readiness does not expose environment values, stack traces or credentials.
- Database connection failure is distinguishable from process liveness.
- Typecheck, lint, tests and production build run through the same CI commands as local verification.
- Migration test starts from an empty database and captures the reviewed SQL/result.

**Acceptance evidence**
- Repository/toolchain audit attached to the M0 issue.
- CI run on the exact PR commit.
- Redacted environment validation tests and database migration log.
- Reviewer confirms the implemented starter matches the approved architecture or records an ADR deviation.

**Rollback/recovery boundary**
- Revert application/config changes when no persistent data has been written.
- Treat schema changes as forward-fix unless a migration-specific recovery plan proves reversal is safe.
- Never delete environment secrets or user files while reverting scaffolding.

#### M1 — Identity, phone verification and workspace bootstrap

**Implementation order**
1. Approve required identity/contact and verification policy; resolve SM-DEC-001/002.
2. Add identity schema and constraints.
3. Implement password hashing, registration challenge, OTP send/verify, resend/cooldown and rate limits.
4. Implement session issuance, rotation, logout, logout-all, password recovery and revocation.
5. Add workspace creation only after verified identity; create organization and primary-owner membership atomically.
6. Add audit and notification/outbox behavior for security-sensitive lifecycle events.

**Minimum tests**
- Valid/invalid registration; missing or malformed required contact fields; normalized duplicate identity.
- OTP wrong purpose/destination, expired, consumed, replayed, attempt-exhausted, resend cooldown and provider failure.
- Rate limiting and generic public response prevent account enumeration.
- Password hashing and credential reset; reset revokes sessions under approved policy.
- Session rotation, logout, logout-all, expiry and suspended/revoked access.
- Two independent users create isolated organizations; workspace creation retry does not create duplicate owner/workspace.

**Acceptance evidence**
- API contract tests for the auth routes.
- PostgreSQL uniqueness and concurrent verification tests.
- Security review for cookie/session/CSRF/rate-limit choices.
- E2E register → verify phone → login → create workspace.
- Audit evidence for registration/verification/session/security changes.

**Rollback/recovery boundary**
- Disable the affected registration/verification route or provider feature flag; preserve existing users and challenge evidence.
- Revoke compromised sessions/tokens; never restore a consumed OTP or reactivate a revoked raw token.
- Use additive corrections for identity data; do not delete accounts to hide duplicate identity defects.
- Roll back only additive schema pieces with no dependent production data; otherwise use a forward migration.

#### M2 — Authorization, staff, platform governance and audit

**Implementation order**
1. Finalize organization vs platform security planes and actor-context model.
2. Introduce the canonical permission registry and role templates.
3. Implement membership, invitation, role assignment, property assignment and revocation.
4. Implement server-side policy evaluation and repository/resource scoping.
5. Implement ownership transfer and administrative/support grants as separate protected workflows.
6. Persist required audit events in the same transaction as critical state changes.
7. Add route-to-permission registry drift test before expanding route surface.

**Minimum tests**
- Owner A cannot list/read/mutate Owner B organization resources by identifier substitution.
- Manager can access only assigned properties and only explicitly granted finance/operational capabilities.
- Revoked/suspended membership and platform grants lose access at the required freshness boundary.
- Custom role cannot grant platform, primary-owner or out-of-ceiling permissions.
- Owner transfer concurrency leaves exactly one primary owner and preserves history.
- Support grant is case-scoped, expires/revokes and does not permit financial mutation by default.
- Permission denial, sensitive read and approved mutation generate expected audit events.

**Acceptance evidence**
- Complete permission registry and route inventory parity report.
- Positive, negative, cross-organization, cross-property and revocation tests.
- Ownership-transfer integration test and audit record.
- Security reviewer approval of platform/organization separation and step-up/approval policies.

**Rollback/recovery boundary**
- Revoke unsafe grants and disable the affected route/permission; do not delete historical grants or audit rows.
- For a faulty permission rollout, restore the prior registry version or remove the specific grant through the reviewed migration/service workflow.
- Do not restore privileges automatically when reverting an application deployment.
- Ownership-transfer corrections require an explicit audited transfer/reversal procedure, not manual owner-column edits.

#### M3 — Property inventory

**Implementation order**
1. Implement property create/read/update and organization scoping.
2. Add optional buildings/floors only if the approved product scope needs them.
3. Implement units and hierarchy validation.
4. Implement archive/restore rules and safeguards for referenced/occupied units.
5. Add private property/unit media through upload intent, quarantine, scanning and authorized download.
6. Add inventory dashboards from defined source records.

**Minimum tests**
- Same-organization and correct-property parent/child references.
- Cross-organization property/unit/building/floor IDs denied at application and database boundaries.
- Archive/restore eligibility and uniqueness; referenced/occupied inventory cannot be destructively deleted.
- Concurrent create/update and stale version behavior.
- Private media MIME/size/quarantine and signed-download authorization.
- Assigned manager access vs unassigned property denial.

**Acceptance evidence**
- PostgreSQL composite-FK and constraint tests.
- API tests for property/unit CRUD and lifecycle commands.
- E2E create property → create unit → archive/restore under authorized role.
- Private media access test for both authorized and unauthorized actors.

**Rollback/recovery boundary**
- Disable writes to the affected inventory feature while retaining reads where safe.
- Hide/unpublish dependent listings before correcting invalid inventory references.
- Prefer archive/forward-fix; do not hard-delete units with tenancy, application, invoice, payment or audit history.
- Reconcile object-storage objects and DB metadata before any cleanup.

#### M4 — Marketplace and applicant workflows

**Implementation order**
1. Implement listing draft from an eligible unit.
2. Implement media association and public/private projection boundary.
3. Implement publish/pause/unpublish/archive as guarded state transitions.
4. Build public search/read from an allow-listed projection.
5. Add saved listings, applications and viewing requests with own-resource identity.
6. Add owner review, moderation/report and cache invalidation/outbox behavior.

**Minimum tests**
- Archived, occupied, unavailable or otherwise ineligible units cannot publish.
- Publish re-checks eligibility in the authoritative transaction under concurrent inventory changes.
- Public API omits tenant PII, internal notes, private documents and owner-only metadata.
- Applicant reads only own applications/viewings; staff reads follow property scope.
- Duplicate submit is idempotent; withdrawal/review/moderation transitions follow state guards.
- Search pagination is bounded; filters use allowed fields; cache invalidation occurs after committed publication state.
- Private/unscanned media cannot appear in public listing projection.

**Acceptance evidence**
- Public DTO privacy snapshot/contract tests.
- Listing eligibility and concurrent publish/unpublish integration tests.
- E2E public discovery → application/viewing → owner review.
- Moderation audit evidence and indexed-query plan for representative search.

**Rollback/recovery boundary**
- Pause/unpublish affected listings without deleting listing or application history.
- Rebuild the public projection from authoritative records after a projection defect.
- Invalidate cache after the corrected committed state; do not restore stale public data as a rollback shortcut.
- Revert a search-indexer deployment independently of source listing state where possible.

#### M5 — Tenant profiles, tenancy and agreements

**Implementation order**
1. Create tenant profiles with strict organization scope and minimal PII exposure.
2. Implement invitation and verified account-link proof; resolve duplicate/mismatched identity handling.
3. Implement tenancy draft, submit, approve, activate, move-in, notice, renewal and move-out.
4. Enforce occupant links and exclusive unit occupancy/date-boundary policy.
5. Implement agreement aggregate, immutable versions, signer identity/evidence and authorized downloads.
6. Connect approved applications to tenancy without treating application approval as automatic activation.

**Minimum tests**
- Tenant profile can exist before account link, but unverified contact alone cannot link an account.
- Tenant sees only own tenancy, occupants, agreements and documents.
- Cross-organization tenant and document IDs are denied.
- Two exclusive active tenancies cannot overlap, including a two-connection concurrent race.
- Date adjacency/inclusive-vs-exclusive boundary follows approved decision.
- Application approval does not activate tenancy without activation prerequisites.
- Executed agreement versions/signatures are immutable and access-controlled.
- Move-out preserves prior history, invoices, payments and evidence.

**Acceptance evidence**
- PostgreSQL overlap/exclusion concurrency tests.
- E2E owner onboarding tenant → verified link → tenancy approval/activation → agreement.
- Tenant self-service E2E with cross-tenant denial.
- Legal/product approval for agreement execution and signer evidence.

**Rollback/recovery boundary**
- Suspend the affected transition rather than deleting a tenancy or agreement.
- Correct an incorrect date/status through an authorized audited correction preserving prior version/history.
- If an agreement execution provider is ambiguous, verify the same execution reference; do not create duplicate signing sessions without policy.
- Preserve tenant documents and legal holds during deployment rollback.

#### M6 — Rent schedules and invoices

**Implementation order**
1. Approve timezone, billing-day fallback, proration, grace/late-fee and rounding decisions.
2. Implement effective-dated rent schedule versions and recurring charge definitions.
3. Implement invoice generation identity and recurring billing job/outbox.
4. Implement invoice items, numbering, draft/issue and immutable issued snapshot.
5. Implement credit notes/adjustments as separate records.
6. Implement derived outstanding/overdue calculations and tenant/owner read models.

**Minimum tests**
- Amount, currency and rounding use exact decimal arithmetic and approved scale.
- Month-end, leap-year, due-date and organization-timezone boundaries.
- Schedule version changes affect only future eligible invoices; issued invoice remains immutable.
- Duplicate/concurrent billing jobs create one invoice per approved tenancy/period identity.
- Ended/suspended tenancy follows approved billing cut-off.
- Credit note changes collectible balance without rewriting issued invoice.
- Invoice number concurrency, unique period and retry/recovery behavior.

**Acceptance evidence**
- Product/Finance decision record for billing calendar and arithmetic.
- Clean and upgrade migration tests.
- PostgreSQL concurrent invoice-generation test.
- E2E tenancy/rent schedule → generated invoice → issued invoice → derived balance.
- Audit/outbox and retry evidence for recurring billing.

**Rollback/recovery boundary**
- Disable or pause new billing runs while retaining existing invoice reads.
- Do not delete issued invoices or rewrite historical rent schedules to repair past billing.
- Use approved credit note/reissue or future-period correction workflow.
- Resume recurring jobs only after checking job identity, already-created invoice keys and outbox state.

#### M7 — Payments, refunds and ledger

**Implementation order**
1. Resolve offline confirmation (SM-DEC-014), refund approval/retry (SM-DEC-015), partial/split allocation and unapplied-funds policies.
2. Approve merchant model, provider account, test/live credential isolation and accounting chart/mapping. Keep sandbox certification and live capability activation as separate deliverables; live activation additionally requires the exact flow/entity legal opinion and approval packet in `PRODUCTION-READINESS-CHECKLIST.md` §12.3.
3. Implement logical payment attempt and provider order adapter; never perform provider call inside a DB transaction.
4. Implement checkout UX that presents pending/unknown states and cannot mark success.
5. Implement raw-body signed webhook intake, durable inbox, idempotent worker and provider lookup.
6. Implement capture finalization, allocations, unapplied funds and balanced journal in one local transaction.
7. Implement offline receipt pending/confirmation and audit.
8. Implement refund request/approval/provider submission/reconciliation and accounting compensation.
9. Implement settlement import, bank match and finance exception queue.
10. Certify sandbox and rehearse failure/duplicate/restore scenarios before any live switch.

**Minimum tests**
- Valid/invalid provider signature, wrong merchant account/order/amount/currency.
- Duplicate event, different event IDs for same payment, out-of-order failure after success and late success after expiry.
- Provider order/payment/refund timeout remains unknown and resolves using the same logical identity.
- Provider capture followed by DB rollback; retry finalizes exactly one payment/allocation/journal.
- Concurrent invoice allocation and cumulative refund-cap race against real PostgreSQL.
- Online/offline race, settled invoice during checkout, overpayment and unapplied-funds disposition.
- Offline receipt unauthorized actor, wrong property, duplicate bank reference, pending/rejected confirmation and maker-checker.
- Full/partial refund, approval payload mutation, unknown response and provider success/local ledger failure.
- Settlement gross/fee/tax/net and bank-credit reconciliation with missing/duplicate/mismatch rows.
- Tenant cannot read another tenant's attempt/payment/receipt; manager/platform support cannot exceed explicit grant.

**Acceptance evidence**
- Provider sandbox test report and verified provider contract/version.
- Reviewed migrations and database uniqueness/constraint/concurrency proof.
- Webhook inbox/outbox/worker replay evidence.
- Balanced journal evidence by currency and traceable source identity.
- Finance-approved accounting mapping and documented unresolved exceptions.
- Reconciled provider settlement and bank evidence for test period.
- Signed finance/security/engineering gate before live credential activation.

**Rollback/recovery boundary**
- Feature-flag or circuit-break **new** checkout/refund submissions when unsafe; continue safe webhook intake and reconciliation.
- Never mass-mark attempts failed, cancel captured payments or blindly replay provider requests.
- External capture/refund is irreversible by application rollback; resolve with provider evidence and explicit compensating refund/reversal.
- Roll database forward where a destructive reversal would lose financial evidence; pause financial mutation workers until restored data is reconciled.
- Restore service only after existing attempts, captures, refunds, inbox/outbox, ledger and settlement are reconciled.

#### M8 — Deposits and operations

**Implementation order**
1. Implement deposit obligation/receipt and separate liability movements.
2. Implement deductions, disputes and refund with amount ceilings and evidence.
3. Implement expense draft, submission, approval, paid event and reversal.
4. Implement maintenance request, assignment, comments, attachment and lifecycle.
5. Implement the BullMQ 6.x + ioredis adapter and PostgreSQL outbox dispatcher/notification worker using the role-specific Redis credentials from `ENVIRONMENT-CONFIGURATION.md`.
6. Implement notification preferences, templates, delivery attempts, bounded retry and durable dead-letter evidence.
7. Implement authenticated SSE notification streams and Redis Pub/Sub invalidation; reconnect, focus refresh and fallback synchronization must read authoritative PostgreSQL-backed APIs.
8. Implement occupancy/financial/operations reports from authoritative records.

**Minimum tests**
- Deposit receipt is not rent revenue; deductions/refunds cannot exceed held amount under concurrency.
- Disputed/incorrect deduction preserves original facts and approval/evidence.
- Expense approval and mark-paid are separate; unauthorized actor cannot approve or pay.
- Maintenance tenant visibility, property assignment, comments and private attachments.
- Notification duplicates, provider failure, retry, preference and recipient-scope checks.
- BullMQ duplicate enqueue, Redis outage/rebuild, worker restart, QueueEvents loss, and dead-letter replay preserve durable PostgreSQL intent and evidence.
- SSE authentication, cross-tenant isolation, generic event payload, reconnect, Pub/Sub missed-message recovery, tab synchronization and bounded fallback load tests pass.
- Reports reconcile to invoices, collections, deposits, expenses and maintenance source records.

**Acceptance evidence**
- Deposit ledger/liability review by Finance.
- PostgreSQL cap/concurrency tests.
- Tenant/owner/staff maintenance E2E.
- Notification retry and provider callback test report.
- Redis loss/reconstruction and worker crash-window exercise report.
- SSE reconnect, Pub/Sub outage and notification resynchronization test report.
- Report reconciliation sample with as-of date, timezone, scope and currency.

**Rollback/recovery boundary**
- Disable affected mutation/notification producer but keep historical records readable.
- Retry notifications independently; never undo a financial record because a notification failed.
- Correct deposits/expenses through explicit reversal or adjustment.
- Preserve maintenance and attachment evidence; deletion follows file/data lifecycle policy.

#### M9 — SaaS subscriptions and platform administration

**Source of truth:** `SAAS-SUBSCRIPTIONS.md` defines the M9 target contract and decision register. `BUSINESS-RULES.md`, `STATE-MACHINES.md`, `API-ROUTES.md`, `DATABASE-SCHEMA.md`, `ROLE-PERMISSIONS-MATRIX.md` and `FINANCIAL-DOMAIN.md` remain canonical for their respective concerns.

**Implementation order**
1. Approve plan catalogue, entitlement definitions, trial/grace/cancellation and usage-measurement policy.
2. Implement separate subscription aggregate and entitlement evaluation.
3. Implement subscription invoices/payments using platform financial identity and distinct source references.
4. Implement upgrade/downgrade/cancel/reactivate lifecycle.
5. Implement platform administration, support case access, moderation and suspension with approval/audit.
6. Prove subscription delinquency cannot corrupt tenant rental obligations or erase organization history.

**Minimum tests**
- Entitlement enforced server-side across UI/API/worker paths.
- Organization cannot self-assign a higher plan by changing a client payload.
- Plan transitions are idempotent, versioned and audited.
- Subscription invoices/payments cannot be allocated to rent invoices.
- Platform Finance and Support cannot silently become organization members or access organization financial PII.
- Suspension preserves inventory, tenancy and financial history; reinstatement follows policy.

**Acceptance evidence**
- Approved commercial and entitlement decision record.
- Subscription billing contract and independent test ledger.
- Cross-plane authorization and support-grant expiry tests.
- E2E plan change → entitlement effect → subscription invoice/payment.
- Product/Finance/Security sign-off.

**Rollback/recovery boundary**
- Disable new plan changes/checkout while continuing to evaluate existing entitlements under an approved fallback.
- Do not delete subscription invoices/payments or rewrite historical plan periods.
- Use explicit entitlement correction or credit/refund flow.
- If a platform grant is over-broad, revoke it and invalidate caches; do not undo unrelated organization membership.

#### M10 — Production hardening and launch

**Implementation order**
1. Freeze release scope and enumerate every enabled capability.
2. Verify environment isolation, secrets, database roles, backups and deployment topology.
3. Rehearse migrations on a production-like copy, including lock/timeout and recovery paths.
4. Run full security/privacy/tenant-isolation review and resolve critical/high findings.
5. Validate dashboards, alert thresholds, on-call ownership and incident contacts.
6. Perform backup restore and restore-gap reconciliation.
7. Perform worker restart, queue outage, webhook backlog, provider outage and payment reconciliation exercises.
8. Run performance/load and accessibility checks against representative workloads.
9. Complete production-readiness checklist and record independent GO/NO-GO approval.
10. Promote a specific tested artifact gradually and verify smoke checks before enabling sensitive writes.

**Minimum tests and drills**
- Full unit/API/PostgreSQL/E2E suite on the release commit.
- Two-organization and two-tenant isolation/security suite.
- Migration from supported previous schema and clean install.
- Restore to isolated environment, validate data and reconcile external provider gap.
- Worker crash before/after commit, queue outage, outbox replay and dead-letter recovery.
- Provider outage, invalid webhook signature, unknown payment/refund and settlement mismatch drill.
- Secret rotation/revocation and access review.
- Load test for critical read/write/query patterns; accessibility audit for core journeys.
- Incident exercise with named commander, technical lead, Finance/Security and customer communication owner.

**Acceptance evidence**
- Production-readiness record for exact commit/artifacts/environment.
- CI and E2E run links; migration rehearsal and restore log.
- Pen-test/security/privacy findings and closure/accepted-risk evidence.
- Dashboard/alert screenshots or query links and successful test alert.
- Rehearsed operational runbooks and signed recovery drill.
- Finance reconciliation sign-off and legal/privacy review where required.
- Explicit GO/NO-GO with approvers.

**Rollback/recovery boundary**
- Application artifact rollback is permitted only when database changes are backward compatible with both versions.
- Use expand-and-contract; do not reverse an applied destructive migration as a routine deployment rollback.
- For incompatible or irreversible data changes, stop promotion and use a forward-fix or rehearsed restore with recovery-gap reconciliation.
- Keep payment/webhook intake and evidence preservation safe during a UI rollback.
- Define per-capability kill switches; do not assume all features can be safely disabled with one global switch.

#### M11 — Native mobile (later)

**Implementation order**
1. Confirm M10 release gates and stable versioned API contracts.
2. Define mobile architecture, supported OS versions, secure storage and deep-link ownership in an ADR.
3. Reuse authentication/session, tenant relationship, permissions and API DTOs.
4. Implement tenant self-service before owner/manager workflows unless product usage proves another priority.
5. Implement secure document access, push-token registration and deep links only with consent/retention policy.
6. Add offline/read-only behavior carefully; no offline authority for payment, tenancy or approval mutations.
7. Release through controlled mobile beta and app-store review.

**Minimum tests**
- Secure token storage, rotation, logout/revocation and lost-device handling.
- Deep links cannot bypass API authorization or switch tenant/organization scope.
- API contract parity with web; no duplicated business rules or client-side financial calculations.
- Document URLs expire and re-check access.
- Push token is bound to authenticated user/device and can be revoked.
- Offline states do not queue unsafe financial/tenancy/admin mutations for blind replay.
- Accessibility, screen size, network transition and app upgrade tests.

**Acceptance evidence**
- Mobile ADR and threat/privacy review.
- Contract tests against the same API schema.
- Device matrix and beta E2E results.
- Token revocation, deep-link and private-document security evidence.
- Support/release/rollback plan for mobile versions.

**Rollback/recovery boundary**
- Revoke mobile release or disable affected remote capability where the app supports it.
- Preserve server-side authorization and API compatibility; never rely on app removal as access revocation.
- Version server contracts before breaking changes and maintain a compatibility window for supported clients.
- Revoke compromised push/device tokens and sessions without deleting user financial history.

### 11.5 Required evidence packet for every slice

Attach or link the following evidence to each implementation issue/PR. Mark a field N/A only with a reason and reviewer.

| Evidence item | Required content |
|---|---|
| Scope and traceability | User outcome, in-scope BR IDs, state sections, API routes, permissions and use cases |
| Repository baseline | Base commit, branch, actual files/dependencies inspected and any deviations from target docs |
| Data/migration | Schema diff, migration SQL, preflight/lock notes, empty DB and upgrade result, backfill result and recovery plan |
| Authorization | Actor/security plane, resource scope, positive and negative access tests, cross-tenant test |
| State and business invariants | Allowed/forbidden transition tests and invariant assertions |
| Side effects | Audit/outbox records, notification/provider calls, idempotency key and retry behavior |
| Test execution | Exact commands, CI run, PostgreSQL version/fixture strategy, unit/integration/contract/E2E results |
| Failure proof | Relevant timeout, duplicate, concurrency, worker crash, provider failure or rollback/forward-fix test |
| Security/privacy | Secret/log review, data minimization, file access/retention and threat findings |
| Operations | Logs/metrics/traces, alert, runbook, feature flag and operational owner |
| Release | Tested commit/artifact, environment, migration version, smoke result and deploy/rollback/forward-fix decision |
| Review | Code reviewer, domain/product owner and specialist approval where required; open decisions and accepted risk |

A green CI run without the right tests is not evidence that a business invariant is correct. A screenshot is not evidence of tenant isolation. A successful sandbox redirect is not evidence of payment finalization or settlement.

### 11.6 Migration, release and rollback policy across all milestones

1. **Add before remove.** Prefer additive schema changes and backward-compatible code before removing old columns, enums, routes or projections.
2. **One migration owner.** Production migrations run through one controlled deployment job, not concurrently from web or worker instances.
3. **Preflight first.** Check database identity, migration history, row counts, lock risk, invalid existing data and backup/restore state.
4. **Rehearse large operations.** Backfills and index/constraint validation run in bounded batches or an approved PostgreSQL online pattern.
5. **Keep mixed-version compatibility.** During rolling deploy, old and new web/worker code must tolerate the schema version until the contract phase is approved.
6. **No routine rollback of destructive migrations.** Revert application code only when schema remains compatible; otherwise forward-fix or use an approved restore plan.
7. **External effects need compensation.** Provider captures/refunds, sent messages, signed agreements and uploaded/deleted objects may not be undone by application rollback.
8. **Pause only the unsafe operation.** Preserve safe reads, evidence intake, webhook verification and reconciliation when possible.
9. **Reconcile after restore.** Compare restored internal state with provider, bank, notification and storage facts over the recovery gap before resuming writes.
10. **Record exact versions.** Migration ID, application commit, worker commit, provider mode, environment, feature flags and test evidence belong in the release record.
11. **No implicit data loss.** A rollback plan must state which data can be lost, which facts are external/irreversible and how they will be reconstructed.
12. **Forward-only correction where necessary.** Financial, legal and identity records are corrected by explicit versioned/compensating actions, not destructive rewrites.

### 11.7 Milestone sequencing and parallel-work constraints

- M0 is the required foundation. Do not begin domain write paths until environment, database migration, CI and test boundaries are reproducible.
- M1 precedes M2 because organization membership and owner authority depend on trusted identity/session context.
- M2 precedes M3–M9 because each workspace feature needs authorization, property/resource scope and audit behavior.
- M3 precedes M4 because listings must reference valid inventory.
- M4 precedes M5 only for the marketplace-to-applicant conversion path. Direct owner-created tenant/tenancy onboarding may be developed as a separately gated sub-slice if its identity, authorization and inventory dependencies are met; do not create a fake marketplace dependency for direct onboarding.
- M5 precedes M6 because recurring rent schedules and invoices require an authorized tenancy/billing relationship.
- M6 precedes M7 because rental collection depends on issued invoices and authoritative outstanding balances.
- M7 precedes M8 only for workflows that depend on payment/refund/ledger primitives. Maintenance and notifications may be implemented earlier as isolated sub-slices after M2/M3, but must not bypass the milestone exit requirements or create unreviewed schema duplication.
- M9 follows core rental/payment operations to prevent platform subscription concerns from distorting tenant rent accounting.
- M10 is a launch gate, not a feature bucket that can be skipped. Hardening begins earlier, but launch acceptance requires evidence across all enabled capabilities.
- M11 remains deferred until web APIs and production workflows are stable.

Parallel work is allowed only for independent read-only documentation, UI prototypes, test design or bounded features with stable contracts. Do not parallelize conflicting schema migrations, shared enum design, permission-registry edits, financial posting rules or deployment changes without one named integration owner.

### 11.8 Blocking decision register by implementation family

The existing decision tables in PRD.md, BUSINESS-RULES.md, STATE-MACHINES.md, FINANCIAL-DOMAIN.md, ROLE-PERMISSIONS-MATRIX.md and API documents remain authoritative. This table provides a milestone gate index, not a second decision source.

| Family | Source decision references | Must be resolved before |
|---|---|---|
| Identity and verification | SM-DEC-001, SM-DEC-002; corresponding PRD/authentication decisions | Enforcing required contact verification, uniqueness and recovery behavior |
| Workspace and platform governance | SM-DEC-003, SM-DEC-004, SM-DEC-020; role matrix/admin-governance decisions | Organization suspension/closure, owner transfer, platform support elevation |
| Inventory and marketplace | SM-DEC-005..008; listing/application/viewing decisions | Reservation/hold, listing expiry/moderation, guest applications and viewing commitments |
| Tenancy and agreement | SM-DEC-009..011; tenancy/agreement decision register | Occupancy boundary, activation prerequisites, executed agreement/signature evidence |
| Billing | SM-DEC-012, SM-DEC-013; financial-domain invoice/credit policy | Proration, due-date rules, credit note and invoice balance impact |
| Payments/offline/refunds | SM-DEC-014, SM-DEC-015; Financial Domain and payment decision registers | Offline confirmation, refund threshold/retry/cap, allocation, unapplied funds and live gateway |
| Deposits/expenses/maintenance | SM-DEC-016..018; finance/operations policy | Deposit deductions/refunds, expense approval, maintenance SLA/reopen |
| SaaS subscriptions | SM-DEC-019; subscription commercial decision register | Plans, trials, grace periods, entitlement and subscription billing |
| Production/privacy | Retention/legal/incident decisions in DATA-LIFECYCLE, SECURITY and release checklist | Production retention, legal hold, data deletion, incident notification and launch approval |

A decision is resolved only when the decision owner, selected behavior, alternatives, rationale, effective date and impacted documents are recorded. A code default or an unreviewed value in an example is not approval.

### 11.9 Change and drift control

When an implementation reveals that a route, rule, table, permission or state is missing:

1. Stop the affected implementation path if the missing item changes security, money, identity, legal evidence or irreversible external behavior.
2. Identify the source document owner and propose the smallest consistent update.
3. Update BR/SM, schema/constraints, API/use-case and permission documents together where applicable.
4. Add a decision/ADR for a changed architectural or product policy.
5. Update this roadmap's slice mapping and acceptance evidence.
6. Add regression tests before marking the issue ready for implementation review.
7. Do not silently create an alternate enum, route, permission alias or shadow table.

The implementation must pass a source-to-code drift review: every implemented route has an API inventory entry and authorization policy; every persisted state has a canonical state-machine entry; every financial write has a business rule, transaction/idempotency identity, journal/reversal and reconciliation behavior; every schema relationship has a constraint/migration strategy.

