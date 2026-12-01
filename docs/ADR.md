# Nestora — Architecture Decision Record (ADR)

**Document status:** Accepted architecture baseline  
**Decision date:** 2026-11-29  
**Scope:** Product architecture, application stack, identity, tenancy, marketplace, financial domain, and operations  
**Supersedes:** Earlier high-level architecture notes in this repository

This document is the decision source of truth. Each ADR records the context, decision, alternatives considered, consequences, and implementation guardrails. A later change must add a new ADR or explicitly supersede an existing one; do not silently rewrite a decision after implementation has started.

## Decision summary

| Area | Approved decision |
|---|---|
| Product | India-first rental property management SaaS with integrated rental marketplace |
| Web | Next.js App Router |
| Language | TypeScript with strict compiler checks |
| UI styling | Tailwind CSS v4 |
| Backend | Modular monolith |
| API | Versioned Route Handlers at `/api/v1` |
| Database | PostgreSQL |
| ORM/migrations | Prisma plus reviewed custom SQL where required |
| Authentication | Custom server-managed sessions |
| Registration identity | Email and required mobile number; mobile number verified by OTP |
| Password hashing | Argon2id |
| Runtime validation | Zod |
| Forms | React Hook Form + Zod |
| Server state | TanStack Query where client-side fetching/caching is useful |
| Shared client state | Local React state first; Redux Toolkit only for justified cross-feature state |
| Jobs | BullMQ 6.x + ioredis over managed Redis; PostgreSQL inbox/outbox remains durable truth (ADR-021) |
| Realtime notifications | Server-Sent Events (SSE) over authenticated Vercel Route Handlers; Redis Pub/Sub is a best-effort invalidation signal (ADR-022) |
| Payments | Online and offline; Razorpay initially behind a provider adapter |
| Offline persistence | Separate `offline_payment_submissions`; create confirmed `payments` only after authorized confirmation (ADR-020) |
| File storage | Private S3-compatible object storage |
| Initial platform | Responsive web / PWA |
| Future platform | Expo / React Native using the same API |
| Deployment | Vercel web, managed PostgreSQL/Redis, separate worker host |
| Market defaults | INR and Asia/Kolkata; international phone format supported |

---

## ADR-001 — Use a modular monolith

**Status:** Accepted

### Context
The product contains connected workflows across inventory, marketplace, tenancy, rent, invoices, payments, deposits, accounting, and operations. Many workflows require atomic database transactions. A microservice architecture would introduce distributed transactions, service discovery, deployment overhead, and operational complexity before there is a proven need.

### Decision
Build one modular backend application with clear domain boundaries. The initial web application uses Next.js Route Handlers as transport adapters. A separately deployed worker handles durable asynchronous work. The application and worker use shared domain/application packages and PostgreSQL.

### Alternatives considered
- Microservices from day one: rejected due to operational and consistency cost.
- A single unstructured codebase: rejected because ownership of business rules and data access would become unclear.
- Next.js route handlers containing all business logic: rejected because workflows would be difficult to test and reuse.

### Consequences and guardrails
- Route handlers stay thin.
- Domain and application modules must not depend on React or Next.js request objects.
- Prisma access stays behind repository/data-access modules.
- Cross-domain workflows use explicit application services and transaction boundaries.
- Extract marketplace search, notifications, payments, or analytics only when operational measurements justify it.

## ADR-002 — Use Next.js App Router for the initial web application

**Status:** Accepted

### Context
The product needs public marketplace routes, authenticated role-based workspaces, server-rendered public content, and API endpoints. The repository already contains a Next.js App Router TypeScript starter.

### Decision
Use Next.js App Router for the responsive web product and initial versioned API. Keep server-only modules isolated from client bundles. Use Route Handlers for HTTP APIs and application use cases for business workflows.

### Consequences
- Public listing pages can use server rendering and appropriate caching.
- Protected routes still require server-side authorization; middleware/layout guards are not the security boundary.
- The API remains independently consumable by a future mobile client.
- Follow the Next.js version and conventions pinned by the repository; check the locally installed Next.js documentation before relying on version-sensitive APIs.

## ADR-003 — TypeScript is the only application language

**Status:** Accepted

### Context
The earlier engineering note contained a JavaScript instruction. The project decision has since been finalized as TypeScript, and the current starter includes TypeScript configuration.

### Decision
Use TypeScript across web, API, workers, shared packages, domain modules, tests, configuration, and scripts. Enable strict type checking. New application source should use `.ts` and `.tsx`; do not introduce JavaScript modules except narrowly justified tooling files where the tool requires them.

### Consequences and guardrails
- Enable `strict`, `noImplicitAny`, and `strictNullChecks`.
- Avoid `any`; use `unknown` at trust boundaries and narrow it.
- Use discriminated unions for stateful workflows.
- Use explicit request/response DTOs.
- TypeScript does not validate runtime input; use Zod at external boundaries.
- Keep domain types independent of generated Prisma model types where practical.

## ADR-004 — PostgreSQL is the source of truth

**Status:** Accepted

### Context
Rental inventory, tenancy, access control, invoices, payments, and accounting are strongly relational and require reliable transactions and constraints.

### Decision
Use PostgreSQL as the primary transactional database.

### Consequences and guardrails
- UUID primary keys.
- `TIMESTAMPTZ` for instants; store UTC instants and apply workspace timezone for calendar/billing rules.
- `NUMERIC` for persisted monetary values.
- Explicit currency on every financial record.
- Composite foreign keys for organization-scoped relationships.
- Custom SQL for exclusion constraints, partial indexes, deferred triggers, or invariants Prisma cannot represent.
- Index actual query patterns and review query plans before premature denormalization.

## ADR-005 — Prisma is the ORM and migration tool

**Status:** Accepted

### Decision
Use Prisma Client behind repository/data-access modules. Prisma schema and migrations are committed with the code that depends on them.

### Guardrails
- Review generated SQL before merging.
- Test migrations on a clean database and an upgrade path.
- Use `prisma migrate deploy` in production.
- Never use `prisma db push` in production.
- Never edit an already-applied migration; create a corrective migration.
- Run production migrations once in a dedicated deployment job, not from every web/worker instance.
- Use custom SQL migrations for PostgreSQL constraints that Prisma schema cannot express.
- Ensure raw SQL writes maintain audit fields such as `updated_at`.

## ADR-006 — Build custom server-managed authentication

**Status:** Accepted

### Context
The product needs owner, staff, applicant, and tenant account flows, phone verification, account invitations, and server-controlled session revocation.

### Decision
Implement application-owned authentication with secure, opaque, server-managed sessions. Do not implement cryptographic algorithms manually.

### Security requirements
- Argon2id for password hashing.
- Cryptographically random opaque session tokens; store only token hashes.
- HttpOnly cookies; Secure in production; appropriate SameSite and Path attributes.
- Server-side expiry, rotation, and revocation.
- CSRF protection for cookie-authenticated state-changing requests.
- Single-use, expiring, hashed password-reset and verification challenges.
- Rate limits and abuse monitoring for login, registration, OTP, and recovery.
- Generic public responses where needed to reduce account enumeration.

## ADR-007 — Mobile number is mandatory at registration

**Status:** Accepted

### Context
A verified phone number is a core contact and identity channel for India-first rental workflows, notifications, tenant coordination, and account recovery.

### Decision
Registration requires a mobile number in addition to the required account fields. Normalize it to E.164 using a maintained phone-number parsing library. Store it as a string, never a numeric type. A number must be OTP-verified before workspace creation and protected product use.

### Rules
- Default the registration UI country to India (+91), but support valid international numbers.
- Enforce uniqueness on the canonical phone identity according to the account policy.
- A pending/unverified challenge cannot confer verified status.
- OTPs are short-lived, single-use, attempt-limited, and resend-rate-limited.
- Store a keyed hash or a trusted provider challenge reference, never plaintext OTP.
- Changing a number requires verification of the new number; retain the old verified value until the new one succeeds.
- Do not merge two accounts solely because a user submitted an unverified matching number.

### Consequences
Registration, verification, login/recovery policy, tenant invitations, and account linking must all account for verified phone identity. SMS delivery is an external dependency and requires retry/status handling without logging codes.

## ADR-008 — Use shared-database organization multi-tenancy

**Status:** Accepted

### Decision
Multiple independent owner workspaces share one PostgreSQL database. Organization-owned records carry `organization_id` directly or reference a parent through an explicitly documented, safe ownership path.

### Guardrails
- Resolve the active organization from the authenticated server-side membership context.
- Never trust a client-supplied organization ID as authorization.
- Require organization scope in repository methods.
- Use composite foreign keys to prevent cross-organization relationships.
- Add PostgreSQL Row-Level Security only as defense in depth after evaluating connection pooling and transaction-local context.
- Test isolation at API, application, and database levels.

## ADR-009 — One primary owner per workspace; role-based staff access

**Status:** Accepted

### Decision
Each organization has exactly one primary owner. Other users are organization members with explicit roles and, where applicable, property assignments. A user may own more than one organization.

### Roles
Platform administrator, primary owner, manager, accountant, operations staff, tenant, and public visitor are separate security principals/capabilities. Tenant is not an organization staff role.

### Guardrails
- Primary owner must be an active owner member of the same organization.
- Owner transfer is a controlled transaction and audit event.
- Managers are restricted to assigned properties.
- Tenant access derives from tenant profile and tenancy relationships, not staff membership.
- Authorization is enforced in application use cases, not only UI routes.

## ADR-010 — Integrate marketplace with inventory and tenancy

**Status:** Accepted

### Decision
The marketplace is a first-class module in the same product and database. A listing advertises an existing rental unit; it is not a separate property, unit, or tenancy.

### Consequences
- Listing lifecycle is separate from unit lifecycle and tenancy lifecycle.
- Unpublishing a listing never deletes inventory or rental history.
- Only eligible units may be published.
- Public API uses an explicit allow-list and must never expose tenant PII, agreements, internal notes, or private documents.
- Applications and viewing requests are not tenancies. A tenancy is created only after owner approval and the required onboarding/agreement steps.

## ADR-011 — Web/PWA first; native mobile later

**Status:** Accepted

### Decision
Deliver a responsive web application and PWA first. Native mobile is a later phase using Expo / React Native and the same versioned API.

### Consequences
- Keep APIs client-agnostic.
- Do not put business rules only in browser components.
- Reuse API contracts and domain/application behavior.
- Do not introduce mobile-specific infrastructure before the mobile milestone.

## ADR-012 — Keep API contracts versioned and explicit

**Status:** Accepted

### Decision
Expose APIs under `/api/v1`. Validate inputs with Zod and serialize explicit DTOs rather than returning Prisma records.

### Guardrails
- Consistent success/error envelope and request IDs.
- Cursor pagination for large or frequently changing lists.
- Rate limiting on authentication, OTP, applications, search, and payments.
- Idempotency keys for financial mutations.
- No stack traces or internal database errors in production responses.
- Future mobile clients consume the same contracts.

## ADR-013 — Use durable background jobs and an outbox

**Status:** Accepted

### Decision
Use a Redis-backed durable queue and a separate TypeScript worker for recurring invoice generation, reminders, notifications, document processing, and reconciliation. Where a DB transaction must reliably trigger a job, persist an outbox event in that transaction and publish it asynchronously.

### Guardrails
Jobs must be idempotent, retryable with bounded backoff, observable, and recoverable after worker restart. Failed jobs need explicit handling/replay. Do not use in-process timers in serverless request handlers.

## ADR-014 — Support online and offline payments through adapters

**Status:** Accepted

### Decision
Support online gateway payments and owner-entered offline collections. Start with Razorpay behind an internal payment-provider interface.

### Guardrails
- Browser redirects do not prove payment success.
- Verify provider webhook signatures against the raw request body.
- Deduplicate provider events.
- Validate amount, currency, order reference, and payment reference server-side.
- Manual payments record entering actor, confirmer where required, method, date, and audit event.
- Keep gateway API calls outside open database transactions.
- Reconcile provider state and bank settlement.

## ADR-015 — Separate financial records and use double-entry accounting

**Status:** Accepted

### Decision
Invoices, invoice items, payments, payment allocations, refunds, security deposits, expenses, and ledger journals are separate records.

### Guardrails
- One payment can allocate to multiple invoices; one invoice can receive partial/multiple payments.
- Posted invoice and ledger history is immutable; use credit notes, reversals, and adjustments.
- Security deposits are not rental income.
- Every posted journal balances debits and credits per currency.
- Allocation and refund totals cannot exceed valid amounts.
- Financial writes use transactions, idempotency, and auditable actors.
- Rental billing is distinct from Nestora SaaS subscription billing.

## ADR-016 — Use private object storage for documents and media

**Status:** Accepted

### Decision
Use private S3-compatible storage. Persist object keys and metadata, not permanent public URLs. Deliver private documents through short-lived signed URLs after authorization.

### Consequences
Identity documents and agreements require strict access checks, audit events, retention policy, content/type validation, and safe upload limits.

## ADR-017 — Use explicit frontend state and form tools

**Status:** Accepted

### Decision
Use React Hook Form + Zod for forms and TanStack Query where client-side server-state fetching/caching is useful. Prefer local React state for local UI behavior. Add Redux Toolkit only when a concrete cross-feature client-state requirement justifies it.

### Consequences
- Do not duplicate server records in a global store without a clear need.
- Server remains source of truth for authorization, tenancy, billing, and payment state.
- Loading, empty, validation, and error states are part of feature acceptance.

## ADR-018 — Deploy web, database, queue, and worker separately

**Status:** Accepted

### Decision
Use Vercel for web, managed PostgreSQL, managed Redis, a separately hosted worker, private object storage, GitHub Actions, and Sentry/structured logging.

### Guardrails
Separate local, staging, and production infrastructure and secrets. Run migrations in a dedicated step. Verify backup restoration, queue retry, webhook reconciliation, and incident procedures before production launch.

## ADR-019 — Use explicit currency and timezone semantics

**Status:** Accepted

### Decision
Default new Indian workspaces to INR and Asia/Kolkata. Persist timestamps as UTC instants. Evaluate rent billing periods, due dates, and reminders using the workspace's configured timezone. Store money as PostgreSQL NUMERIC / Prisma Decimal or integer minor units; never use JavaScript floating-point arithmetic for monetary calculations.

### Consequences
Currency conversion is not implicit. Any future multi-currency feature must define exchange-rate source, date, precision, and accounting treatment in a new ADR.

## ADR-020 — Use a separate submission aggregate for offline collections

**Status:** Accepted technical persistence baseline; Product/Finance launch-policy ratification required  
**Decision date:** 2026-11-30

### Context

A pending owner-entered cash, bank or UPI assertion is not yet a confirmed payment. The earlier schema offered two alternatives: a pending row in `payments` plus an optional confirmation row (Option A), or a separate pending intent that creates the canonical payment only after approval (Option B). The domain vocabulary defines `payments` as confirmed receipts, so Option A would put an unverified claim into the confirmed-collection aggregate and create two mutable status sources.

### Decision

Select **Option B**. Persist unverified offline collection claims in `offline_payment_submissions` with `offline_submission_status`. Create a canonical `payments` row only after an authorized confirmation command succeeds. Link it using unique `payments.offline_payment_submission_id`. Remove `payment_status.pending_confirmation`, `offline_payment_confirmations` and `offline_confirmation_status` from the target schema.

### Alternatives considered

- **Option A — pending payment plus confirmation table:** rejected because the payment aggregate would contain a non-payment claim and the two status representations could disagree.
- **Option B — separate submission then confirmed payment:** accepted because it preserves domain vocabulary and makes it structurally impossible for a pending submission to allocate, settle an invoice, post a collection journal or generate a payment receipt.

### Guardrails and consequences

- Submission, confirmation, rejection and confirmed-payment reversal are separate commands/states.
- Confirmation creates one payment and approved downstream financial facts transactionally and idempotently.
- Rejection preserves the submission and creates no confirmed financial effect.
- Default maker-checker denies submitter self-confirmation. Primary Owner exception, role grants, thresholds, evidence rules, cash custody and unapplied-funds treatment require Product/Finance/Security approval; no numeric thresholds are invented.
- Actual bank/UPI receiving-account evidence is required under the approved method policy; screenshots/typed references alone are not independent proof.
- This is a technical persistence decision, not authorization for a regulated funds flow or a claim that the feature is implemented.
- See `OFFLINE-PAYMENT-CONFIRMATION-AND-RECONCILIATION.md` for the complete operating and implementation contract.



## ADR-021 — Use BullMQ with ioredis for Redis-backed background jobs

**Status:** Accepted technical baseline; implementation and provider provisioning remain pending  
**Decision date:** 2026-11-30

### Context

The background-job contract already requires a Redis-backed transport, durable PostgreSQL inbox/outbox records, a separately deployed TypeScript worker, at-least-once processing, idempotent consumers and safe recovery. The remaining open choice was the queue framework and its production connection/configuration semantics.

### Decision

Use **BullMQ 6.x with ioredis** as the initial Node.js/TypeScript queue implementation. Pin an exact compatible BullMQ and ioredis release in the application lockfile when worker code is introduced; do not install or claim the packages are present merely because this ADR is accepted.

Use BullMQ `Queue`, `Worker` and `QueueEvents` through a Nestora-owned queue adapter. Keep domain/application code independent of BullMQ types and APIs. The selected logical queue lanes are:

- `critical-financial`
- `provider-events`
- `scheduled-billing`
- `notifications`
- `documents-exports`
- `maintenance`

The PostgreSQL outbox/inbox, operation records, uniqueness constraints and domain state remain authoritative. BullMQ job IDs and Redis state are transport-level deduplication/coordination aids only. A job must be safe when delivered more than once, after a worker crash, or after the Redis queue is rebuilt.

### Guardrails

- Use a managed Redis service/version supported by the exact BullMQ release. Redis 6.2 or later is the minimum baseline for implementation compatibility; validate the selected provider and server version in CI and staging.
- Production queue Redis must use `maxmemory-policy noeviction`, authenticated TLS/private networking, environment isolation, memory headroom alerts and persistence appropriate to the provider. Enable AOF persistence where available; benchmark the provider's durability mode and performance.
- Queue producers must fail promptly during a Redis outage so PostgreSQL outbox rows remain pending and retryable. Worker connections must reconnect according to BullMQ/ioredis worker guidance; do not share producer and worker connection settings blindly.
- Use separate least-privilege credentials/connections for producers, workers, operational event readers and realtime Pub/Sub roles.
- Keep job payloads minimal and free of OTPs, credentials, raw contact destinations and unnecessary PII. Store stable record IDs and versioned metadata.
- Use deterministic opaque BullMQ job IDs, bounded retry/backoff policies, explicit retention/removal, graceful shutdown and audited dead-letter replay. PostgreSQL uniqueness/idempotency remains the final correctness control.
- BullMQ `QueueEvents` is for cross-worker job/operational event observation. Its Redis Stream retention is bounded and it is not the business notification store or a substitute for notification outbox records.
- Do not use this queue as a direct substitute for a transactional outbox. Do not perform critical billing/payment/refund side effects from a Redis-only schedule or payload.
- Keep Redis queue workload separate from disposable cache workload. Re-evaluate a separate realtime Pub/Sub Redis service only when measured memory, connection, latency or failure-isolation needs justify it.

### Consequences

BullMQ supplies mature job lifecycle, delayed work, retries, worker concurrency and cross-worker events. It adds Redis operations and library-version constraints. The system remains recoverable because required business work is reconstructible from PostgreSQL, not because Redis is assumed never to fail.

### References

- [BullMQ production guidance](https://docs.bullmq.io/guide/going-to-production)
- [BullMQ connection guidance](https://docs.bullmq.io/guide/connections)
- [BullMQ QueueEvents](https://docs.bullmq.io/guide/events)
- [Redis BullMQ integration and compatibility](https://redis.io/docs/latest/integrate/bullmq/)

---

## ADR-022 — Use SSE for one-way in-app notification updates

**Status:** Accepted technical baseline; implementation and production limits remain pending  
**Decision date:** 2026-11-30

### Context

The in-app notification centre needs to update an already-open browser when a new notification is committed. This is a one-way server-to-browser signal. A persistent bidirectional WebSocket protocol would add client/server protocol and reconnect complexity that the notification centre does not require.

Vercel Functions support SSE and WebSockets, but each streamed connection is bounded by the configured function maximum duration. SSE also has native browser reconnection behavior.

### Decision

Use **Server-Sent Events (SSE)** through authenticated, same-origin Next.js Route Handlers and the browser `EventSource` API for the initial web/PWA notification centre. Use Redis Pub/Sub as a best-effort, low-payload fan-out signal to the Route Handler instances. Do not use WebSockets for this one-way notification feature.

The stream carries only invalidation signals such as `notification.changed` and `sync.required`. It does not carry notification bodies, financial values, contact details, tenant data, access tokens or authorization decisions. After every stream open/reconnect and every invalidation signal, the browser fetches the normal authenticated notification list and unread-count APIs; PostgreSQL remains authoritative.

Redis Pub/Sub has at-most-once delivery semantics. A missed signal is acceptable because the client resynchronizes from PostgreSQL on reconnect, tab visibility/focus and a bounded low-frequency reconciliation interval. When SSE is unavailable, the client falls back to bounded, jittered API polling.

### Guardrails

- Stream authentication uses the existing secure same-origin session cookie. Resolve recipient and organization context on the server; never accept a recipient ID or Redis channel name from the browser.
- Authorize the organization-scoped stream with the same active membership and `notification.read` permission as the notification list endpoint. Tenant self-service derives the tenant identity from the authenticated session.
- Use environment-prefixed, HMAC-derived per-recipient Redis channel names. Use separate publisher and subscriber connections/ACL roles. Redis channel payloads contain only a generic invalidation kind and safe correlation metadata.
- The SSE endpoint sends no private notification content. The client retrieves data through existing recipient-scoped, authorization-checked APIs.
- Register the subscription before requesting the initial notification snapshot to avoid a connection-start race. Send a synchronization signal immediately after stream setup.
- Use heartbeat comments, explicit stream cleanup on disconnect, per-user/IP connection limits, server-side session revalidation and graceful behavior during Redis reconnects.
- Treat a Vercel function-duration close as expected. The browser reconnects, re-authenticates and reloads unread state; do not promise a permanent connection or rely on one function instance's in-memory state.
- Do not depend on Redis Pub/Sub or an SSE `Last-Event-ID` for durable replay. Reconciliation always comes from PostgreSQL APIs.
- Keep WebSocket support deferred unless a later feature requires sustained bidirectional messages (for example live collaboration or typing indicators).

### Consequences

SSE is simpler for server-to-browser notification invalidation and supports native browser reconnects. Redis Pub/Sub provides low-latency fan-out across function instances but is not durable. Reconnect/focus/poll reconciliation protects correctness, at the cost of occasional API refreshes and function/Redis connection usage.

### References

- [Vercel: WebSockets and choosing SSE](https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections)
- [Redis Pub/Sub delivery semantics](https://redis.io/docs/latest/develop/pubsub/)
- [BullMQ QueueEvents and real-time updates](https://docs.bullmq.io/guide/events)


---

## ADR-023 — Apply browser theme preference before hydration without request-time server reads

**Status:** Proposed for design/security review  
**Date:** 1 December 2026  
**Scope:** Web visual theme initialization only  
**Related:** DESIGN-SYSTEM.md Sections 10.3–10.5; SECURITY.md Sections 7.5 and 24; DEPLOYMENT.md Section 14

### Context

Nestora uses Next.js App Router with `cacheComponents: true`. The design system persists one non-sensitive browser preference (`nestora_theme`) with values `system`, `light` or `dark`. The desired behavior is to apply an explicit saved preference before the first theme-dependent paint, while keeping server output and publicly cacheable HTML independent of this browser preference.

Next.js documents `cookies()` and `headers()` as asynchronous request-time Dynamic APIs. Under Cache Components, request-time access must be isolated behind a Suspense boundary to preserve the static shell, and runtime APIs cannot be called from a `use cache` scope. A request-time nonce for CSP can also make HTML response-specific. The project's final CSP nonce/hash strategy is not yet approved in SECURITY.md.

### Decision proposed

Use one small first-party, same-origin theme bootstrap in the root App Router layout, loaded with `next/script` using `strategy="beforeInteractive"`.

The bootstrap:
1. Reads only the exact `nestora_theme` cookie.
2. Accepts only `system`, `light` or `dark`; missing, malformed or unsupported values resolve to `system`.
3. Sets `data-theme="light"` or `data-theme="dark"` on `document.documentElement` for explicit preferences.
4. Removes the explicit theme attribute for `system`, allowing CSS `prefers-color-scheme` to select the palette.
5. Does not make a request, write storage, read authentication state, alter cache keys or execute business logic.

The server-rendered root layout must not call `cookies()` or `headers()` solely to determine visual theme. Server HTML remains identical across users' theme cookie values.

After hydration, one client theme controller owns preference changes. It updates the same cookie and root attribute together, and follows OS preference changes only when the selected mode is `system`. No localStorage mirror or second theme provider is permitted. Keep the selector markup hydration-stable; if the bootstrap's expected attribute mutation requires hydration-warning suppression, restrict it to the root `html` element.

The exact bootstrap delivery must be verified to run before first theme-dependent paint in the installed Next.js 16.4.6 build. Next.js documents `beforeInteractive` as executing before Next.js code and hydration; that alone is not accepted as proof of a flash-free first paint.

### CSP and security conditions

- The bootstrap is first-party executable application code and must be covered by SECURITY.md's approved `script-src` policy.
- Do not add `unsafe-inline` or `unsafe-eval` for convenience.
- Do not introduce a global request-specific nonce solely for the theme bootstrap. Security must decide how the bootstrap and normal Next.js hydration/streaming scripts are authorized together.
- Test CSP in report-only mode first; do not enforce until the theme bootstrap and Next.js runtime scripts are verified.
- If the final CSP blocks the bootstrap, do not move it to `afterInteractive` and claim no flash. Revisit CSP/boot architecture.

### Alternatives considered

| Alternative | Assessment |
|---|---|
| Read `cookies()` in root layout and set `html[data-theme]` on the server | Rejected as the default. It couples the root document to request-time data and may undermine the static shell; it needs a deliberate rendering/caching design and does not justify a visual preference alone. |
| Read the cookie in a client `useEffect` after hydration | Rejected as the primary path. The page can paint in system/default theme and visibly switch afterwards. |
| Read request data in a child Server Component under Suspense | Rejected for root theme selection. It can preserve a static shell, but a child boundary cannot set the root HTML attribute before paint; its fallback risks a late theme switch. |
| Add middleware/proxy to vary root output or inject a nonce solely for theme | Rejected. It adds request processing and may introduce response-specific CSP/rendering behavior for a browser-only preference. |
| Ignore persisted choice and always use OS preference | Rejected. It removes explicit saved light/dark preference behavior. |

### Consequences and guardrails

- Public server output can remain cacheable and independent of theme preference.
- The browser applies explicit theme before hydration if the bootstrap's first-paint timing is proven.
- The theme cookie remains readable to same-origin JavaScript, but holds only a validated display enum; it is never an authentication or authorization cookie.
- An absent/invalid cookie or unavailable bootstrap falls back to system theme and must not block content.
- The root theme mutation must not create broad hydration-warning suppression.
- The preference must not vary API responses, authorization, metadata, server data or cache keys.
- The final CSP strategy remains Security-owned; this proposal does not close SECURITY.md decision 5 or authorize any policy relaxation.

### Verification required before acceptance

1. Inspect installed Next.js 16.4.6 documentation and actual generated HTML/script order.
2. Verify explicit light while OS is dark and explicit dark while OS is light on cold production load, throttled network and warm cache; no wrong-theme frame before paint.
3. Verify system mode tracks OS preference and explicit mode remains stable.
4. Verify the same cacheable server HTML is independent of the cookie; no theme-driven Dynamic API or route-wide request rendering.
5. Verify CSP report-only and enforced modes authorize the bootstrap and all Next.js runtime/streaming scripts without broad unsafe directives.
6. Verify hydration produces no warning beyond a narrowly justified root attribute change; no mismatch in the theme selector.
7. Verify malformed/absent cookie and blocked/missing script fall back to system without a blank page.
8. Verify preference change, reload, new tab and logout preserve expected behavior.

### References

Official Next.js references checked 1 December 2026:
- Cache Components: https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents
- cookies() request-time API: https://nextjs.org/docs/app/api-reference/functions/cookies
- Cache Components migration and Suspense boundaries: https://nextjs.org/docs/app/guides/migrating-to-cache-components
- use cache runtime API constraints: https://nextjs.org/docs/app/api-reference/directives/use-cache
- Script component and beforeInteractive: https://nextjs.org/docs/app/api-reference/components/script
- Content Security Policy guidance: https://nextjs.org/docs/14/app/building-your-application/configuring/content-security-policy

Re-check the installed Next.js 16.4.6 documentation at implementation time; the installed package is authoritative for APIs and behavior.

This ADR remains proposed until Design, Security and Engineering approve the CSP/first-paint evidence. It does not authorize implementation during the documentation-only phase.