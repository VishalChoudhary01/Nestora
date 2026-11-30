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
**Scope:** Confirm existing Next.js App Router TypeScript starter and repository agent instructions; strict TypeScript checks; lint/test/build scripts; Tailwind CSS v4 baseline; Zod environment validation; Prisma/PostgreSQL setup; connection strategy; structured logging and request IDs; safe error envelope; Vitest and PostgreSQL integration harness; Playwright setup; GitHub Actions CI.
**Deliverables:** Working app, health/readiness endpoint, database client boundary, .env.example without secrets, local setup instructions.
**Acceptance:** Clean clone install; typecheck, lint, tests, production build pass; local PostgreSQL connection; initial migration applies to empty DB; secrets are not exposed; CI runs on PRs.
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
**Scope:** Offline entry/confirmation; Razorpay adapter/order/webhook; payment allocations and partial payments; refunds; double-entry chart of accounts/journals; receipts; reconciliation; idempotency; gateway fees and settlement accounting.
**Acceptance:** Browser callback cannot mark payment successful; invalid webhook signature rejected; duplicate/out-of-order event does not double-post; amount/currency/order validated; one payment can allocate to multiple invoices; one invoice can receive multiple payments; allocation cannot exceed payment/invoice due; refund bounded; offline actor/method/date/confirmation recorded; journals balance; gateway clearing/fees/bank settlement reconcile; original records never deleted.

### M8 — Deposits and operations
**Goal:** Complete core landlord operations.
**Scope:** Security deposits and deductions/refunds; property expenses and receipts; maintenance requests/comments/assignments/attachments; notification preferences/delivery; reminders; occupancy and financial reports.
**Acceptance:** Deposit separate from rent revenue; expense scoped to organization and optionally property; maintenance tenant visibility enforced; staff assignment enforced; notifications retry safely and honor preferences; reports reconcile with source records.

### M9 — SaaS subscriptions and platform administration
**Goal:** Introduce Nestora subscription/support operations after core rental value works.
**Scope:** Plans/entitlements; usage limits; subscription lifecycle; subscription invoices/payments; upgrade/downgrade/trial/grace/cancellation/failed payment; platform moderation/support/audit.
**Acceptance:** SaaS billing distinct from rent billing; entitlements enforced server-side; plan transitions auditable; admin access separate; subscription failure does not corrupt tenant rent records.

### M10 — Production hardening and launch
**Goal:** Prove system security, observability, recoverability, and operational readiness.
**Scope:** Staging/production isolation; migration runbooks; backups/PITR and restore drills; worker scaling/graceful shutdown/dead-letter/replay; live payment certification/reconciliation; security/privacy review; load tests/query optimization; Sentry/metrics/alerts/incident runbooks; PWA/accessibility audit; qualified legal/privacy/tax/payment review.
**Acceptance:** Backup restore demonstrated; no cross-organization/tenant test failures; payment reconciliation passes; migration recovery documented/tested; worker restart/retry has no lost/duplicated financial effects; critical staging E2E passes; alerts active; secrets and personal data handled by policy; launch checklist signed off.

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
| M7 Payments/ledger | M6 | `PAYMENT-FLOWS.md`, `PAYMENT-INTEGRATION.md`, `PAYMENT-RESILIENCE-AND-RECOVERY.md`, `WEBHOOKS-AND-IDEMPOTENCY.md`, `FINANCIAL-DOMAIN.md`, `DATABASE-CONSTRAINTS.md` | Sandbox certification; duplicate/out-of-order webhook tests; unknown-outcome recovery; allocation/refund concurrency; balanced ledger; settlement reconciliation |
| M8 Deposits/operations | M7 | `FINANCIAL-DOMAIN.md`, `STATE-MACHINES.md`, `NOTIFICATIONS.md`, `BACKGROUND-JOBS.md`, `FILE-STORAGE.md`, `AUTHORIZATION.md` | Deposit liability/reversal tests; maintenance visibility and assignment tests; notification retry/preferences; operational report reconciliation |
| M9 SaaS/platform admin | M8 | `ADMIN-GOVERNANCE.md`, `AUTHORIZATION.md`, `ROLE-PERMISSIONS-MATRIX.md`, `FINANCIAL-DOMAIN.md`, future `SAAS-SUBSCRIPTIONS.md` | Entitlement enforcement; separate subscription ledger/billing; audited platform grants; suspension and support-access tests |
| M10 Production launch | M0–M9 | `SECURITY.md`, `TESTING.md`, `OBSERVABILITY.md`, `MONITORING-AND-ALERTING.md`, `BACKUP-AND-DISASTER-RECOVERY.md`, `INCIDENT-RUNBOOKS.md`, `DEPLOYMENT.md`, `PRODUCTION-READINESS-CHECKLIST.md` | Staging E2E; security review; load evidence; restore drill; incident exercise; payment reconciliation; signed GO/NO-GO |
| M11 Native mobile | M10 plus stable API | `API-CONTRACTS.md`, `AUTHENTICATION.md`, `AUTHORIZATION.md`, `FRONTEND-ARCHITECTURE.md`, future `MOBILE-APP-ARCHITECTURE.md` | Shared API contract; secure token lifecycle; deep-link authorization; mobile accessibility/offline/error tests |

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
