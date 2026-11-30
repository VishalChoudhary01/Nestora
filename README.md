# Nestora

Nestora is an India-first rental property management SaaS with an integrated rental marketplace. It connects property owners, their teams, tenants, and rental seekers through one property and financial system of record.

## Approved technical baseline

| Concern | Decision |
|---|---|
| Web | Next.js App Router |
| Language | TypeScript, strict mode |
| Styling | Tailwind CSS v4 |
| Backend | Modular monolith; versioned Route Handlers |
| Database / ORM | PostgreSQL / Prisma |
| Authentication | Custom server-managed sessions |
| Registration | Mobile number required; E.164 normalization and OTP verification |
| Marketplace | Integrated with rental inventory |
| Payments | Online and offline; Razorpay initially behind adapter |
| Background jobs | Redis-backed durable queue + separate worker |
| Storage | Private S3-compatible object storage |
| Mobile | Later: Expo / React Native using same API |
| Initial market | India; INR and Asia/Kolkata defaults |

## Documentation — source of truth

### Product and delivery
- [**Canonical Product Requirements Document (PRD)**](docs/PRD.md) — what Nestora is, who it serves, product surfaces, complete rental lifecycle, feature requirements, business rules, acceptance criteria, unresolved decisions, and AI/developer instructions.
- [Product requirements overview](docs/PRODUCT-REQUIREMENTS.md) — earlier requirements baseline; PRD is authoritative.
- [Milestone implementation plan](docs/IMPLEMENTATION-ROADMAP.md)
- [**Development and release workflow**](docs/DEVELOPMENT-WORKFLOW.md) — clean setup, branch flow, environment safety, feature implementation, migrations, testing, PR review, Preview/Staging/Production promotion, hotfixes and recovery.
- [**Code review and PR checklist**](docs/CODE-REVIEW-AND-PR-CHECKLIST.md) — risk-based review, authorization, tenant isolation, migrations, payments, test evidence, CI gates and merge criteria.
- [**Git and branch protection policy**](docs/GIT-AND-BRANCH-PROTECTION.md) — branch model, main/develop protections, approvals, CODEOWNERS, merge strategy, CI gates, Production safeguards, hotfixes and emergency bypass.
- [**CI/CD pipeline architecture**](docs/CI-CD-PIPELINE.md) — PR validation, test gates, migration checks, Preview/Staging/Production promotion, workflow security, artifacts, deployment recovery and rollout phases.
- [**Database seeding and test fixtures**](docs/DATABASE-SEEDING-AND-FIXTURES.md) — safe reference data, local demo scenarios, synthetic identities, isolated test factories, financial fixtures, privileged bootstrap safeguards, idempotency and environment-specific cleanup.
- [**Production readiness and release go/no-go checklist**](docs/PRODUCTION-READINESS-CHECKLIST.md) — evidence-based release gates for product scope, identity, tenant isolation, API, data integrity, marketplace, billing, payments, files, workers, security, performance, tests, monitoring, backup/DR, deployment, incident response and sign-off.
- [**Canonical business rules**](docs/BUSINESS-RULES.md) — 40-section domain rulebook with module/use-case ownership, enforcement and test traceability, end-to-end workflows, cross-document decision gates, and business-rule change checklist.
- [**State machines and lifecycle transitions**](docs/STATE-MACHINES.md) — canonical aggregate/version/signer states, challenge vs delivery, membership vs invitation, invoice document vs derived settlement, payment attempt/refund/offline lifecycles, maintenance, transition guards, actors, transaction side effects and race/recovery tests.
- [**Documentation consistency and implementation-readiness audit**](docs/DOCUMENTATION-CONSISTENCY-AUDIT.md) — cross-document findings register with severity, exact source sections, owners, remediation and closure evidence.
- [**Documentation completion roadmap**](docs/DOCUMENTATION-ROADMAP.md) — current inventory, gaps, required next documents, platform/organization role hierarchy, payment resilience requirements, and authoring order.

### Architecture and data
- [System architecture](docs/ARCHITECTURE.md)
- [**Backend architecture specification**](docs/BACKEND-ARCHITECTURE.md) — modular monolith boundaries, domain/application/infrastructure layers, request pipeline, server-derived actor context, transaction ownership, provider adapters, outbox/inbox, financial consistency, security, testing and implementation sequence.
- [Architecture decision record](docs/ADR.md)
- [Detailed entity relationship diagram](docs/ERD.md)
- [**Database schema specification**](docs/DATABASE-SCHEMA.md) — canonical field-level PostgreSQL/Prisma data dictionary, nullability and type conventions, identity/access, inventory, marketplace, tenancy, billing, payments, ledger, operations, infrastructure records, enum alignment, indexes, relationships and unresolved schema decisions.
- [**PostgreSQL constraints and integrity specification**](docs/DATABASE-CONSTRAINTS.md) — composite foreign keys, tenancy/rent overlap, allocation/refund limits, balanced ledger, idempotency, and concurrency enforcement.
- [**Support data model and database constraints**](docs/SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md) — case aggregate, customer/internal messages, append-only events, assignments, tasks, typed business links, private evidence, separate internal/statutory clocks, retention, legal holds, PostgreSQL integrity and migration gates.
- [**PostgreSQL and Prisma migration operations**](docs/DATABASE-MIGRATIONS.md) — dependency phases, SQL review, expand-and-contract, resumable backfills, lock and concurrent-index safety, web/worker compatibility, CI/staging/production procedures, recovery and forward-fix, evidence, security, and version-pinned Prisma workflow.
- [**Repository and monorepo folder structure**](docs/FOLDER-STRUCTURE.md) — current starter versus target workspace layout, app/feature/domain/application/infrastructure ownership, Prisma and worker boundaries, import rules, conditional feature generation, tests and staged migration.

- [**Canonical design system**](docs/DESIGN-SYSTEM.md) — Architectural Ink & Brass visual identity, semantic tokens, typography, themes, Tailwind CSS v4 mapping, responsive rules, component contracts, motion and accessibility pairings.
- [**Design system**](docs/DESIGN-SYSTEM.md) — canonical Architectural Ink & Brass visual tokens, themes, typography, component contracts, responsive rules, motion and accessibility pairings.
- [**Design-system repository audit**](docs/DESIGN-SYSTEM-IMPLEMENTATION-AUDIT.md) — actual starter baseline, documentation ownership and outstanding decisions.
- [**Design-system implementation guide**](docs/DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md) — future file-by-file CSS/Tailwind, font, theme, component and verification sequence; no implementation authorized.
### Frontend architecture
- [**Design-system repository audit (Phase 1)**](docs/DESIGN-SYSTEM-IMPLEMENTATION-AUDIT.md) — actual Next.js/Tailwind/font/theme/component baseline, existing design-document ownership, gaps and file plan; documentation-only, no frontend implementation performed.
- [**Frontend architecture specification**](docs/FRONTEND-ARCHITECTURE.md) — App Router topology with one shared permission-driven organization workspace, public/tenant/platform boundaries, Server/Client Components, server loaders and API use cases, feature ownership, cache isolation, forms, accessibility, security, performance and release verification.
- [**Frontend state management specification**](docs/FRONTEND-STATE-MANAGEMENT.md) — implementation contracts for typed query-key factories, SSR QueryClient isolation, hydration ownership, security-context epochs, mutation/idempotency lifecycles, invalidation matrices, payment unknown states, form conflicts, URL state, polling, offline boundaries and Redux Toolkit criteria.
- [**UI routes and navigation specification**](docs/UI-ROUTES-AND-NAVIGATION.md) — public/auth/workspace/tenant/platform route inventory, shared permission-aware workspace navigation, direct-link authorization, redirects, breadcrumbs, responsive navigation, SEO and route-level tests.
- [**Native mobile app architecture**](docs/MOBILE-APP-ARCHITECTURE.md) — future Expo/React Native M11 client, API reuse, native authentication decision, secure storage, navigation, deep links, push, offline boundaries, payments, files, accessibility, testing and store release gates.
- [**Localization and internationalization specification**](docs/LOCALIZATION-AND-I18N.md) — cross-client locale policy, translation catalogues/glossary, language preferences, number/currency/date/timezone/phone/address formatting, notifications/documents, accessibility, SEO, privacy and localization release gates.
- [**Accessibility and inclusive design specification**](docs/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md) — WCAG 2.2 AA web engineering baseline, Indian RPwD/IS 17802 applicability review, semantic UI, keyboard/focus, screen readers, contrast/reflow, forms, financial data, motion, native VoiceOver/TalkBack, accessible documents, testing and release evidence. Legal applicability and conformance claims require qualified review.

### Security and application contracts
- [**API contracts and DTO specification**](docs/API-CONTRACTS.md) — shared `/api/v1` wire conventions, TypeScript/Zod DTOs, canonical 401/403/concealed-404 outcomes, step-up and approval preconditions, safe error/retry metadata, tenant/applicant/support scope, ETag concurrency, idempotency, async-operation authorization, upload/webhook contracts and client recovery tests.
- [**Error handling and failure semantics**](docs/ERROR-HANDLING.md) — canonical public error codes/status mapping, authentication vs authorization vs concealed-resource outcomes, step-up/approval errors, validation/domain/provider failures, safe retry rules, payment unknown outcomes, worker/frontend recovery, request correlation and tests.
- [**Complete API route specification**](docs/API-ROUTES.md)
- [**API business logic and application use cases**](docs/API-BUSINESS-LOGIC.md) — 29-section use-case contract with exact command permissions, actor/resource scope, legal state transitions, transaction/lock ownership, idempotency, provider recovery, transition/audit/outbox writes, decision gates, traceability matrix and implementation/test template.
- [**Role and permissions matrix**](docs/ROLE-PERMISSIONS-MATRIX.md) — platform vs organization roles, complete API permission catalogue, property/resource scopes, custom-role grant ceilings, delegation, upload/document boundaries, sensitive approvals and route-registry drift tests.
- [**Authentication and account security**](docs/AUTHENTICATION.md) — mandatory mobile registration, phone verification, password/session security, CSRF, recovery, contact changes, and account lifecycle.
- [**Verification flows and OTP security**](docs/VERIFICATION-FLOWS.md) — OTP lifecycle, delivery ambiguity, resend/lockout, phone/email changes, recovery, tenant linking, and invitation verification.
- [**Customer support and grievance operations**](docs/CUSTOMER-SUPPORT-AND-GRIEVANCE-OPERATIONS.md) — case intake, classification, priority, ownership, escalation, statutory grievance assessment, payment/privacy/safety handoffs, evidence, customer communications, retention, access controls, reporting and go-live gates. Targets and statutory obligations require staffing and legal approval.
- [**Statutory grievance and regulatory deadline controls**](docs/STATUTORY-GRIEVANCE-AND-REGULATORY-DEADLINE-CONTROLS.md) — conditional Indian e-commerce applicability, 48-hour acknowledgement, one-calendar-month redressal, 2027 amendment cutover, recorded-complaint copy, NCH convergence, evidence, clock integrity and release gates.
- [**Platform admin governance**](docs/ADMIN-GOVERNANCE.md) — privileged grants, MFA/step-up, dual approval, break-glass, support access, suspension, moderation, appeals, audit, and emergency revocation.
- [**Audit logging and activity history**](docs/AUDIT-LOGGING.md) — attributable organization/platform events, sensitive-read auditing, atomic writes, append-only controls, tamper-evident archives, scoped audit access, retention, and incident investigation.
- [**Authorization architecture and enforcement**](docs/AUTHORIZATION.md) — trusted actor context, security planes, RBAC/ABAC/ReBAC, organization/property/tenant/applicant scope, support access, transaction-time checks, step-up/approval, revocation, worker identity, document access, RLS considerations and test strategy.
- [**Security engineering specification**](docs/SECURITY.md) — threat model, trust boundaries, identity/session hardening, tenant isolation, API and file security, payment/webhook integrity, secrets, infrastructure, secure SDLC, monitoring, incident response, security tests and production release gates.
- [**Data lifecycle, retention and privacy operations**](docs/DATA-LIFECYCLE.md) — data inventory, classification, India DPDP phased-readiness, account/organization closure, legal holds, rights requests, anonymization, deletion propagation, processor copies, backup tombstones and retention controls.
- [**Legal and compliance checklist**](docs/LEGAL-AND-COMPLIANCE-CHECKLIST.md) — India-first applicability/evidence register for DPDP transition, intermediary/e-commerce, consumer grievances, rental/property law, electronic agreements, RBI payment-aggregator boundary, GST/income tax, CERT-In, communications, vendors, retention and launch gates. Requires qualified Indian legal and tax review; not a compliance certification.

### Financial and operational domains
- [**Financial domain and accounting specification**](docs/FINANCIAL-DOMAIN.md) — immutable invoices, money/currency/rounding, payment attempts and allocations, refunds, deposit liability, property expenses, double-entry ledger, illustrative journal patterns, gateway settlement/reconciliation, financial authorization, concurrency, reporting and open Finance/Accounting decisions.
- [**Reporting and analytics specification**](docs/REPORTING-AND-ANALYTICS.md) — owner/manager/accountant/tenant/platform reports, metric definitions, date and as-of semantics, occupancy, receivables, collections, deposits, expenses, subscriptions, accounting reports, privacy, exports, projections and reconciliation tests.
- [**Product analytics event specification**](docs/PRODUCT-ANALYTICS-EVENTS.md) — versioned event taxonomy and schemas, purpose/consent governance, anonymous and authenticated identity, safe collection, marketplace funnels, deduplication, bot/internal traffic filtering, event delivery, retention/deletion, privacy-preserving aggregation, observability and test/release gates.
- [**SaaS subscriptions, plans and entitlements**](docs/SAAS-SUBSCRIPTIONS.md) — immutable plan versions, server-side entitlements, usage metering/quotas, subscription lifecycle, renewals, invoices/payments, upgrades/downgrades, cancellation, platform finance, reconciliation and approval-gated commercial/tax decisions.
- [**End-to-end payment flows**](docs/PAYMENT-FLOWS.md) — online and offline collection, checkout, durable webhooks, partial/split allocation, duplicate charges, unknown outcomes, refunds, disputes, settlement reconciliation, recovery sequences, permissions, idempotency and release tests.
- [**Payment integration specification**](docs/PAYMENT-INTEGRATION.md) — Razorpay adapter, order creation, signature verification, durable webhooks, payment finalization, refunds, settlement, security, testing, and launch gates.
- [**Payment resilience and recovery**](docs/PAYMENT-RESILIENCE-AND-RECOVERY.md) — ambiguous outcomes, duplicate charges, webhook/worker recovery, idempotency, refund failures, reconciliation, ledger corrections, incident runbooks, and disaster recovery.
- [**Payment operations and finance runbook**](docs/PAYMENT-OPERATIONS-AND-FINANCE-RUNBOOK.md) — daily finance controls, provider and bank reconciliation, offline receipt evidence, unapplied funds, refunds, disputes, period close, maker-checker approvals, emergency suspension and operator checklists.
- [**Offline payment confirmation and reconciliation**](docs/OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md) — ADR-020 Option B, pending submission vs confirmed payment, maker-checker, cash/bank/UPI evidence, atomic confirmation, rejection, reversal and finance reconciliation.
- [**Webhooks and idempotency**](docs/WEBHOOKS-AND-IDEMPOTENCY.md) — durable inbox/outbox, API command idempotency, event deduplication, worker retries, event versioning, replay protection, and operational recovery.
- [**Background jobs and worker architecture**](docs/BACKGROUND-JOBS.md) — durable queue topology, job contracts, recurring billing, payment/refund processing, notifications, retries, dead-letter recovery, worker lifecycle, concurrency, security, monitoring, and operational runbooks.
- [**File storage and document security**](docs/FILE-STORAGE.md) — private object storage, upload authorization, quarantine and malware scanning, safe media processing, signed access, tenant isolation, public listing publication, retention, deletion, backup, recovery and audit.
- [**Notifications architecture**](docs/NOTIFICATIONS.md) — in-app/email/SMS/future push, recipient resolution, templates, consent and preferences, OTP safety, durable delivery, retries, provider callbacks, privacy, observability and recovery.
- [**Testing strategy and quality engineering**](docs/TESTING.md) — unit/domain, PostgreSQL integration, API/contract, authorization/isolation, payment/ledger, worker/retry, frontend/accessibility, E2E, concurrency, security, load, migration, recovery and CI quality gates.
- [**Environment configuration and secret management**](docs/ENVIRONMENT-CONFIGURATION.md) — APP_ENV/NODE_ENV, canonical variable registry, process-specific schemas, browser/server boundaries, local/CI/Preview/Staging/Production isolation, secret generation/rotation, feature flags, validation, testing and release checklist.
- [Deployment and operations](docs/DEPLOYMENT.md)
- [**Backup and disaster recovery**](docs/BACKUP-AND-DISASTER-RECOVERY.md) — PostgreSQL PITR, object-version recovery, Redis queue reconstruction, secret recovery, payment/ledger reconciliation, deletion tombstone replay, RPO/RTO, restore drills and release gates.
- [**Incident response and operational runbooks**](docs/INCIDENT-RUNBOOKS.md) — severity/declaration, containment, payment/webhook/database/queue/OTP/storage/security/ledger/deployment/privacy incidents, communications, evidence, escalation and postmortems.
- [**Performance and scaling architecture**](docs/PERFORMANCE-AND-SCALING.md) — SLOs/budgets, PostgreSQL indexes/queries/pooling, Next.js and TanStack Query, scoped caching, marketplace search, worker throughput, load testing, capacity planning and safe degradation.
- [**Observability, monitoring and SLO architecture**](docs/OBSERVABILITY.md) — structured logs, metrics, distributed traces, request/job correlation, payment and worker signals, database/provider health, privacy redaction, dashboards, alerts, SLOs and operational ownership.
- [**Monitoring and alerting operations**](docs/MONITORING-AND-ALERTING.md) — operational alert catalogue for web/API, database, workers, billing, payments, webhooks, security, files, backups and deployments; severity, ownership, routing, thresholds, deduplication, silences, on-call escalation, alert tests and runbook mapping.
- [**Search and marketplace architecture**](docs/SEARCH-AND-MARKETPLACE.md) — canonical listing/unit boundaries, public DTO privacy, location and filter search, PostgreSQL-first indexing, projection freshness, applications, viewings, saved listings, moderation, abuse prevention, SEO and release gates.

### Engineering standards
- [**TypeScript handbook and type-safety standard**](docs/TYPESCRIPT-HANDBOOK.md) — strict compiler settings, inference, narrowing, generics, utility types, React props/events/state, Zod form/API validation, server-side API guards, typed Redux Toolkit store/slices/selectors/thunks, anti-patterns and review exercises.
- [Engineering standards](docs/ENGINEERING-STANDARDS.md)
- [Rental SaaS engineering checklist](docs/Engineering%20Standards%20%E2%80%94%20Rental%20SaaS.md)

## Repository status

These documents define the approved target architecture and implementation plan. They do not claim that application domains, database schema, migrations, integrations, or infrastructure are already implemented.

Update relevant documents and ADRs whenever implementation changes an architectural decision. Code, migration SQL, and tests must agree with documented invariants. If documents conflict, the accepted ADR defines the technical decision; the canonical PRD defines product intent and scope; implementation plan defines milestone sequencing and acceptance gates.
