# Implementation Roadmap

Milestones are sequential. Each milestone has a review gate; do not build every domain in parallel.

## M0 — Engineering foundation
pnpm workspace; Next.js App Router TypeScript strict; Tailwind v4; ESLint; Prisma/PostgreSQL; shared DB client; env validation; logging/request IDs; API error envelope; Vitest/Playwright setup; CI.
**Accept:** clean install, DB connect, migration, Prisma generation, env checks, lint/test/build CI.

## M1 — Authentication and workspace
Registration with required mobile + E.164 normalization + OTP; email; Argon2id; login/logout; reset; sessions; workspace creation; primary owner.
**Accept:** duplicate phone blocked; OTP expiry/reuse/rate limits work; two isolated owners; revoked sessions rejected.

## M2 — Authorization and team
Memberships, roles, permissions, invitations, property assignments, owner transfer, audit.
**Accept:** manager limited to assigned properties; revoked member blocked; tenant is not staff role; owner invariant holds.

## M3 — Property inventory
Properties, optional buildings/floors, rental units, amenities, media, archive/restore.
**Accept:** multiple properties/units; scoped FKs; occupied units not destructively deleted.

## M4 — Marketplace
Listings, draft/publish/unpublish, search/filter, media, saved listings, applications, viewings, moderation.
**Accept:** public fields only; eligible units only; unpublish preserves inventory; applicant and owner access scoped.

## M5 — Tenant and tenancy
Tenant profiles, account linking/invitations, occupants, tenancy lifecycle, move-in/out, renewals, agreement versions.
**Accept:** explicit application approval before tenancy; no duplicate tenant profile; overlapping exclusive tenancies rejected; history retained.

## M6 — Rent and invoices
Versioned schedules, recurring billing worker, invoice items, due dates, proration/credits/adjustments, overdue status.
**Accept:** idempotent billing; rent changes future only; issued invoices immutable; decimal-safe balances.

## M7 — Payments
Offline collection, Razorpay orders/webhooks, signature verification, allocations, partial payments, refunds, receipts, reconciliation, ledger.
**Accept:** browser redirect cannot confirm; duplicate webhook harmless; allocations/refunds bounded; journals balance.

## M8 — Deposits and operations
Deposits, expenses, maintenance, assignments, notifications, reminders, basic reports.
**Accept:** deposit separate from rent; property scope enforced; durable notification retry.

## M9 — SaaS subscriptions/admin
Plans, entitlements, usage limits, subscription lifecycle/billing, moderation, support.
**Accept:** SaaS billing separate from rent; entitlements server-side; admin audit.

## M10 — Production hardening
Staging/prod, backups/restore, migrations, worker monitoring, payment production checks, security review, load/E2E tests, PWA, privacy/legal review, incident process.
**Accept:** restore proven; isolation/reconciliation pass; worker recovery works; critical E2E pass; alerts active.

## M11 — Mobile later
Expo/React Native using same versioned API, auth, tenant and owner/manager flows, push notifications, deep links. Do not duplicate domain logic.
