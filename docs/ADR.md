# Architecture Decision Record (ADR)

**Status:** Accepted baseline · **Date:** 2026-11-29

Decisions are changed only through a new ADR documenting rationale, migration impact, risks, and rollout.

## ADR-001 — TypeScript
Use TypeScript with `strict: true` across Next.js, worker, shared packages, domain modules, scripts, and future mobile app. Avoid `any`; use `unknown` plus runtime validation at trust boundaries. TypeScript types do not replace Zod validation.

## ADR-002 — Modular monolith
Use one Next.js application plus a separately deployed worker, organized by domain. Do not start with microservices. Marketplace search, payments, notifications, and analytics are possible future extraction candidates only when justified.

## ADR-003 — PostgreSQL
PostgreSQL is the system of record. Use UUID identifiers, TIMESTAMPTZ, NUMERIC for money, explicit currency, transactions, composite foreign keys, and custom SQL constraints where needed.

## ADR-004 — Prisma
Prisma is the ORM and migration workflow. Commit and review migrations; use `prisma migrate deploy` in production; never use `db push` in production or edit an applied migration. Use custom SQL for exclusion constraints, triggers, and other unsupported features.

## ADR-005 — Custom authentication
Implement custom server-managed opaque sessions, Argon2id password hashing, mobile OTP verification, CSRF protection, rate limiting, rotation, and revocation. Do not invent cryptographic primitives.

## ADR-006 — Required mobile number
Mobile number is mandatory at registration, normalized to E.164, stored as a string, and verified by OTP before workspace creation or protected use. Enforce uniqueness on canonical verified phone identity. Default UI country may be India (+91), but storage supports international numbers. Number changes require re-verification.

## ADR-007 — Integrated marketplace
Listings reference rental units in the same product/database. Listing state is distinct from inventory occupancy and tenancy. Public output is allow-listed. Unpublishing never deletes inventory.

## ADR-008 — Workspace ownership
Each organization has exactly one primary owner. Owner must be an active owner member. Transfer is transactional and audited. One user may own multiple organizations.

## ADR-009 — Multi-tenancy
Use a shared database with organization-scoped records. Never trust client organization IDs. Use scoped repositories, composite foreign keys, and consider PostgreSQL RLS as defense in depth after connection-pooling design.

## ADR-010 — Web first
Deliver responsive web/PWA first. Expo/React Native comes later and consumes the same versioned API; domain rules are not duplicated in mobile UI.

## ADR-011 — Durable jobs
Use Redis-backed durable queues and a separate TypeScript worker for billing, reminders, notifications, documents, and reconciliation. Jobs are idempotent, retryable, observable, and recoverable.

## ADR-012 — Payments
Support online and offline rent payments. Start with Razorpay behind a provider adapter. Verify webhook signatures and deduplicate provider events. Manual payment records identify the actor and confirmation.

## ADR-013 — Financial integrity
Invoices, payments, allocations, refunds, deposits, and ledger entries are separate records. Support partial/multi-invoice allocations. Posted financial history is immutable; corrections use reversals/adjustments. Double-entry journal entries balance per currency. Deposits are not rent income.

## ADR-014 — Deployment
Vercel web, managed PostgreSQL, managed Redis, separate worker host, private S3-compatible storage, GitHub Actions, and Sentry/structured logs. Migrations run as a dedicated deployment step.

## ADR-015 — Currency and time
Default currency INR and workspace timezone Asia/Kolkata. Store instants in UTC TIMESTAMPTZ; use workspace timezone for billing calendar rules. Never use JS floating-point for money.
