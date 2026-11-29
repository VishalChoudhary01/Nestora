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