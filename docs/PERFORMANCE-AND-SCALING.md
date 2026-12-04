# Nestora — Performance and Scaling Architecture

**Status:** Target performance, capacity and scaling specification; numeric budgets require measurement and approval  
**Product:** Nestora — India-first rental property management SaaS with integrated rental marketplace  
**Application:** Next.js App Router · TypeScript strict · Tailwind CSS v4  
**Backend:** Modular monolith · versioned Route Handlers · PostgreSQL / Prisma  
**Client data:** TanStack Query · React Hook Form + Zod · Redux Toolkit only where justified  
**Async processing:** PostgreSQL inbox/outbox + Redis-backed queue + separate TypeScript worker  
**Storage:** Private S3-compatible object storage; public listing media is a separately approved derivative  
**Initial market:** India · INR · Asia/Kolkata  
**Related specifications:** PRD, ARCHITECTURE, FRONTEND-ARCHITECTURE, FRONTEND-STATE-MANAGEMENT, FOLDER-STRUCTURE, UI-ROUTES-AND-NAVIGATION, API-ROUTES, API-BUSINESS-LOGIC, DATABASE-SCHEMA, DATABASE-CONSTRAINTS, DATABASE-MIGRATIONS, BACKGROUND-JOBS, WEBHOOKS-AND-IDEMPOTENCY, FILE-STORAGE, NOTIFICATIONS, PAYMENT-INTEGRATION, PAYMENT-RESILIENCE-AND-RECOVERY, FINANCIAL-DOMAIN, SECURITY, OBSERVABILITY, TESTING, DEPLOYMENT, REPORTING-AND-ANALYTICS.md

> This document defines the performance architecture to implement and measure. It does not claim that a particular throughput, latency, tenant capacity, database plan or SLO has already been achieved. Proposed budgets are initial engineering targets, not customer-facing guarantees. Validate them using representative production-like data, device profiles, network conditions and provider limits.

---

## 1. Purpose

Nestora must remain responsive and reliable as users, organizations, properties, tenants, listings, documents, invoices, payments, reports and background jobs increase.

Performance is not achieved by adding Redis, indexes or more server instances indiscriminately. The platform must:
- keep common user workflows fast on mobile and desktop;
- prevent inefficient queries and uncontrolled database concurrency;
- isolate workloads so search, exports and notification bursts do not starve payment and rental operations;
- scale public marketplace traffic independently from private organization workloads where architecture permits;
- preserve strict organization/tenant authorization at every cache and query boundary;
- keep financial and identity operations correct under concurrency;
- provide bounded resource usage and graceful degradation;
- measure the bottleneck before adding infrastructure or complexity.

This document defines budgets, measurement, database/API/frontend/caching/search/worker/CDN strategies, load testing, capacity planning and optimization priorities.

## 2. Performance principles

1. **Correctness before speed.** Never weaken tenant isolation, financial invariants, audit requirements or authorization to reduce latency.
2. **Measure before optimizing.** Use traces, query plans, profiles and representative load tests rather than guesses.
3. **Optimize end-to-end workflows.** Browser render, API latency, database work, external provider latency and background completion are distinct.
4. **Bound all work.** Pagination, filter complexity, upload size, batch size, query time, concurrency and retries need explicit limits.
5. **Avoid unbounded fan-out.** Prevent N+1 queries, nested API waterfalls and per-record provider requests.
6. **Use the right execution model.** Server Components for server-rendered data, client state only where interaction requires it, and workers for long-running work.
7. **Cache only understood data.** Cache identity includes authorization scope; freshness is not permission.
8. **Scale bottlenecks independently.** Web, database, queue, workers, storage, search and external providers have different constraints.
9. **Prefer simple infrastructure initially.** A well-indexed modular monolith with measured connection limits is preferable to premature microservices.
10. **Protect tail latency.** Track p95/p99 and queue age, not only average response time.
11. **Degrade gracefully.** Non-critical search facets, dashboards or analytics may be delayed; payments, tenancy and financial state must never be fabricated.
12. **Every optimization needs a correctness test.** Cache invalidation, projections and concurrency optimizations must be tested against authoritative domain state.

## 3. Performance objectives and SLO model

### 3.1 Separate performance dimensions

| Dimension | Measures | Examples |
|---|---|---|
| User experience | Core Web Vitals, interaction latency, route transitions | Marketplace search, property form, tenant portal |
| API | Server duration, p50/p95/p99, error rate, payload bytes | Invoice list, tenant search, payment initiation |
| Database | Query duration, rows scanned, locks, pool wait, CPU/IO | Organization dashboard, reports, allocation |
| Async system | Queue age, job duration, retry rate, backlog | Rent generation, webhook processing, file scanning |
| Provider | Latency, rate limits, timeout/error rate | Razorpay, SMS, email, object storage |
| Throughput | Requests/jobs per second and concurrency | Public listing search, worker completion |
| Capacity | Connections, memory, storage, index growth, egress | PostgreSQL pool, object storage, CDN |
| Reliability | Availability, correctness and recovery time | Payment confirmation, tenancy activation |

Do not combine these into one “speed” score.

### 3.2 Initial planning budgets — proposed

The following are initial targets to evaluate. They are not promises and must be tuned after the first representative load test.

| Area | Initial target | Scope / caveat |
|---|---:|---|
| Public route initial server response | p75 ≤ 800 ms | Warm production-like environment; exclude external provider wait |
| Authenticated API read | p95 ≤ 500 ms | Common bounded list/detail reads; excludes large exports |
| Common simple mutation | p95 ≤ 800 ms | Database-only mutation with no external network call in request |
| Public marketplace search API | p95 ≤ 700 ms | Typical filters, capped page size and warm/cold measurements reported separately |
| Database primary query | p95 ≤ 100 ms | Hot-path query budget; complex reports are separately budgeted |
| DB pool acquisition | p95 ≤ 50 ms | Sustained pool waits are capacity/backpressure signals |
| Client interaction feedback | visible response within 100 ms target | Immediate local acknowledgement; not equivalent to server commit |
| Search index freshness | target ≤ 60 seconds | Only if an asynchronous index is selected; database remains authoritative |
| Notification queue age | category-specific | OTP/security and transaction categories have separate limits |
| Webhook durable receipt | target ≤ 1 second | Verify/persist/acknowledge path only; processing is asynchronous |
| File upload | depends on size/network | Track upload transfer separately from validation/scanning |
| Export/report generation | asynchronous | Show job status; never block a user request for a large export |

### 3.3 SLO design

For every critical service define:
- service and user-visible capability;
- eligible requests/events;
- success definition;
- measurement source;
- SLI formula;
- objective and evaluation window;
- excluded maintenance/provider failure policy, reviewed explicitly;
- alert threshold and owner;
- error-budget policy;
- degradation and recovery action.

Examples:
- API availability must exclude only explicitly defined invalid-client responses, not server faults disguised as 4xx.
- Payment status correctness is not equivalent to checkout page uptime.
- A webhook SLO should measure durable receipt and eventual processing separately.
- Queue throughput alone is not enough; oldest eligible job age is a critical measure.
- A successful file upload must include checksum/metadata validation, not merely a signed URL request.

Do not publish an external SLA until the SLO has operational history, contractual alignment and incident response coverage.

## 4. Measurement and profiling

### 4.1 Measure before tuning

Instrument a request end-to-end:
- edge/CDN and browser navigation timing;
- Next.js server render and route handler duration;
- request ID, trace ID and organization scope (safe opaque ID);
- application use case and repository operation;
- PostgreSQL query duration, rows and pool wait;
- external provider request duration and result class;
- queue enqueue, wait, execution, retry and completion;
- object-storage transfer and scan/processing durations.

Never use raw phone, email, tenant name, document name or unbounded identifiers as metric labels.

### 4.2 Required dashboards

1. Frontend/Core Web Vitals by route/device/network and release.
2. API request count, p50/p95/p99, error rate and top slow routes.
3. Database pool utilization, wait, active/idle connections, CPU, IO, locks and slow queries.
4. Query-level analysis for top statements, rows scanned/returned and index usage.
5. Redis latency, memory, evictions, connections and queue depth.
6. Queue oldest age, throughput, duration, attempts and dead-letter count by job class.
7. Marketplace search latency, result count, index freshness and no-result rate.
8. Payment/webhook latency and unknown/reconciliation state counts.
9. File upload/download throughput, scan queue age and storage errors.
10. Infrastructure capacity, spend and autoscaling events.

### 4.3 Profiling workflow

1. Reproduce the slow path using production-like data and permissions.
2. Capture baseline p50/p95/p99, throughput and resource usage.
3. Trace the slow operation to frontend, API, database, queue, storage or provider.
4. Inspect SQL with EXPLAIN (ANALYZE, BUFFERS) in a safe environment.
5. Identify rows scanned, join strategy, sort, lock and I/O behavior.
6. Change one bottleneck at a time.
7. Compare with same data, environment, concurrency and cache state.
8. Verify authorization, financial correctness and concurrency tests.
9. Release progressively and monitor regressions.
10. Remove optimizations that add complexity without measurable benefit.

Do not run expensive EXPLAIN ANALYZE or ad-hoc full scans against production during an incident without an approved safe plan.

## 5. PostgreSQL performance architecture

PostgreSQL remains the primary source of truth. Optimize query shape and indexing before adding caches or splitting databases.

### 5.1 Organization-first access patterns

Most private operational queries should scope by organization and then by resource/time/state.

Examples:
- invoices: organization + status/due date;
- properties: organization + status + created/updated time;
- units: organization + property + availability/status;
- tenancies: organization + unit + effective period;
- maintenance: organization + status + priority + created time;
- audit: organization + time + ID;
- notifications: recipient user + created time + read state;
- ledger: organization + account + posting date;
- payment allocations: payment ID and invoice ID.

Indexes must reflect actual WHERE, JOIN, ORDER BY and uniqueness patterns. Do not assume every column needs an index.

### 5.2 Index design

For each index document:
- query or integrity rule it supports;
- columns and order;
- partial predicate, if any;
- expected selectivity and cardinality;
- write/storage cost;
- migration plan and lock impact;
- query-plan evidence before/after;
- index owner and review date.

Consider:
- composite B-tree indexes matching equality filters before range/sort columns;
- partial indexes for active/unarchived or pending workflow rows;
- unique indexes for idempotency and business uniqueness;
- covering indexes only after measurement;
- GIN/JSONB indexes only for specific bounded query patterns;
- GiST/Exclusion support for date-range/geo requirements only where justified.

Avoid low-selectivity single-column indexes added without a query. Avoid redundant indexes with the same leading columns. Every index increases storage, vacuum work and write cost.

### 5.3 Example query/index reasoning

If invoice history is queried as:

```sql
SELECT id, invoice_number, due_date, total_amount, status
FROM invoices
WHERE organization_id = $1
  AND status = $2
ORDER BY due_date DESC, id DESC
LIMIT 50;
```

A candidate index may begin with `(organization_id, status, due_date DESC, id DESC)`. Validate with actual selectivity, sort direction, null handling, row width and real plans before committing to a migration.

An index is not a substitute for a bounded query or correct authorization predicate.

### 5.4 Pagination

- Use cursor/keyset pagination for frequently changing or large collections.
- Use a stable, unique order such as `created_at DESC, id DESC` or a domain-specific indexed key.
- Include the cursor fields in the supporting index.
- Enforce a maximum page size; use a modest default.
- Do not use arbitrary deep OFFSET pagination for large tables.
- Avoid total-count queries on every request if count is expensive; provide approximate/deferred counts where product permits.
- Keep filters and sort keys allowlisted.
- Cursor tokens should be opaque or validated; they must not bypass organization or resource authorization.
- Reapply authorization predicates on every page request.
- Cursor pagination must handle concurrent inserts without duplicate/skipped rows under the documented ordering model.

### 5.5 Query shape and Prisma

- Select only fields needed by the screen/use case.
- Avoid returning large nested relation graphs from generic repository methods.
- Avoid serializing Prisma entities directly into public API responses.
- Use explicit DTO projection and bounded relation loading.
- Batch repeated lookups where possible.
- Use joins or batched queries when the measured plan is better; do not assume one round-trip is always faster.
- Avoid per-row service calls or external provider requests inside a list loop.
- Use transactions only for logically atomic operations; do not keep them open while waiting for external networks.
- Prefer read-only transactions for complex reports where appropriate.
- Validate indexes/query plans with realistic distribution, not a tiny developer database.

### 5.6 N+1 prevention

Typical failure:
- fetch 50 tenancies;
- separately query each tenant profile;
- separately query each unit;
- separately query invoice balance for every row.

Correct approaches:
- fetch bounded projection with required relations;
- batch query related records using IDs;
- build an explicit read model for dashboard cards;
- avoid waterfall fetches from nested components;
- use DataLoader-like batching only where it fits the module and request lifecycle.

Do not solve N+1 by loading every relation or every invoice into memory. Bound the dataset and inspect query count/rows.

### 5.7 Connection pooling

Next.js serverless/concurrent execution can create many database clients if pools are unmanaged.

Requirements:
- use a managed pool/proxy for application traffic where required by hosting model;
- keep connection limits explicit per runtime/process;
- use a separate appropriate direct connection for migration jobs;
- reserve capacity for administration/recovery and critical worker paths;
- control worker concurrency relative to DB pool size;
- reuse Prisma client per warm process where the runtime supports it;
- never instantiate one PrismaClient per request;
- monitor pool acquisition wait and queueing;
- avoid opening long-lived transactions in serverless handlers;
- set sensible idle/max lifetime and timeout using provider guidance and tested traffic.

Do not set the web pool and worker pool independently to the database maximum. Their combined connections plus migrations, admin and monitoring must remain below safe server limits.

### 5.8 Transactions, locks and contention

- Keep transactions short and deterministic.
- Acquire locks in a consistent order to reduce deadlocks.
- Avoid locking an organization-wide row for unrelated actions.
- Use optimistic concurrency/version columns for editable non-financial records where suitable.
- Use database constraints and row-level locking for invariants that require serialization.
- Retry serialization/deadlock errors only for operations with safe idempotency and bounded retry.
- Do not automatically retry non-idempotent financial/provider effects.
- Avoid read-modify-write in application memory when an atomic database operation is required.
- Monitor lock waits and transaction age.

### 5.9 Financial hot paths

Performance optimization must preserve:
- idempotent payment finalization;
- allocation caps and partial-payment correctness;
- refund limits;
- balanced journals;
- immutable posted ledger history;
- recurring invoice uniqueness;
- settlement reconciliation;
- audit/outbox atomicity.

Do not denormalize or cache a financial balance as the only truth. A balance projection may improve reads but must be rebuildable and reconciled against the canonical invoice, allocation, adjustment and ledger records.

### 5.10 Reports and exports

Large reports must not run as an unbounded synchronous request:
- validate scope/filters;
- estimate or cap requested range;
- create a durable export job;
- stream or batch database reads;
- use appropriate read replica only when consistency semantics allow;
- generate artifact in private object storage;
- set expiry and deletion policy;
- audit request and download;
- never include unauthorized cross-organization rows.

Use dedicated report queries/read models only after measured workload justifies them. Avoid long-running transactions holding MVCC snapshots open while streaming a very large export.

## 6. Next.js and frontend performance

### 6.1 Server-first rendering

- Prefer React Server Components for data-backed routes, layouts and static content.
- Add Client Components only for interaction requiring browser state, event handlers, effects or browser APIs.
- Keep client boundaries small; avoid making the entire workspace layout a Client Component.
- Fetch related server data close to the route/data owner and avoid nested serial waterfalls.
- Use parallel server fetches only where independent and authorization-safe.
- Keep server-only modules (Prisma, secrets, provider SDKs) out of client bundles.
- Do not serialize large or sensitive server objects into client props.

### 6.2 Route-level loading strategy

For each route define:
- critical server data required before initial render;
- optional data that can load later;
- skeleton/fallback boundaries;
- error boundary and retry semantics;
- pagination/infinite-load behavior;
- server/client cache ownership;
- whether route can be statically rendered or must be dynamic/private.

Public marketing and published listing pages may benefit from static/ISR-style strategies where freshness policy permits. Private workspace, tenant and platform routes must not be accidentally shared or publicly cached.

### 6.3 Streaming and Suspense

Use streaming boundaries for independent non-critical sections:
- dashboard summary vs charts;
- listing detail vs optional similar listings;
- tenancy detail vs separate activity feed.

Do not stream partial sensitive content before authorization completes. A fallback should communicate loading, not imply zero/no records. Avoid dozens of tiny Suspense boundaries that add complexity without useful perceived performance.

### 6.4 Bundle size

- Inspect route-level JS bundles and dependency changes.
- Dynamically load heavy editors, charting, maps or media tools only where needed.
- Use tree-shakable imports and avoid importing a broad icon/utility package wholesale.
- Remove unused dependencies and duplicated libraries.
- Keep server-only dependencies on server modules.
- Avoid shipping large JSON/config payloads to the client.
- Use image dimensions, responsive sources and modern formats.
- Reserve space to prevent layout shift.
- Track bundle changes in pull requests when adding a significant dependency.

Do not add a library solely because it claims to improve performance. Verify the shipped bundle and runtime profile.

### 6.5 Image and media behavior

- Use responsive image sizes appropriate to card/detail viewport.
- Set width/height or aspect ratio to avoid layout shift.
- Lazy-load below-the-fold media; prioritize only the actual critical hero/LCP image.
- Use compressed, appropriately sized thumbnails in marketplace grids.
- Do not load original high-resolution tenant/property documents in list cards.
- Serve private documents via authorized short-lived access, not public optimization paths that leak data.
- Public listing images must be approved derivatives separate from private source objects.
- Avoid huge autoplay video and excessive client-side effects on low-end devices.

### 6.6 Forms and interaction

- Keep form state local unless it must be shared.
- Validate server-side regardless of client Zod validation.
- Debounce search inputs to avoid request storms, while preserving accessible responsive feedback.
- Cancel superseded search queries where safe.
- Do not debounce or delay security/financial confirmations in a way that loses user intent.
- Disable duplicate submission while a mutation is pending; use API idempotency for critical writes.
- Give immediate local feedback but do not label a financial action completed until server state confirms it.
- Preserve form drafts on safe network failures; avoid local persistence of sensitive fields by default.

### 6.7 React and rendering behavior

- Avoid state that mirrors props/server data without a reason.
- Avoid large context providers that cause unrelated app-wide rerenders.
- Memoize only after profiling; blanket memoization increases complexity and can hide stale dependencies.
- Use stable list keys and window/virtualize only genuinely large lists.
- Avoid rendering hundreds/thousands of DOM nodes.
- Keep event handlers and effects purposeful; fix repeated fetches caused by unstable dependencies.
- For large tables, use server pagination and optionally row virtualization, preserving keyboard/screen-reader behavior.

## 7. TanStack Query and client cache performance

FRONTEND-STATE-MANAGEMENT.md owns cache state and security boundaries. This document defines performance guardrails.

### 7.1 Query design

- Use typed, centralized query-key factories.
- Include current user/session context and organization/tenant scope in private query keys.
- Keep query results normalized only when there is a real consistency benefit.
- Avoid duplicate queries from nested components by sharing the same query identity.
- Set staleTime/refetch behavior by data criticality and update frequency.
- Keep retry attempts bounded and do not retry permanent 4xx responses.
- Do not poll every page or dashboard widget at a short interval by default.
- Use explicit refresh/invalidation after mutations or domain events.

### 7.2 Invalidation policy

Define invalidation by domain mutation:
- changing property details invalidates relevant property/unit/detail/list projections;
- issuing invoice invalidates invoice lists and appropriate balance projections;
- applying a payment invalidates affected invoice/payment/receipt queries;
- role or membership changes invalidate permission-sensitive workspace data;
- workspace switch/logout clears or isolates private caches.

Avoid invalidating the entire cache after every mutation. Also avoid leaving financial/permission-sensitive caches stale to save a network request.

### 7.3 Polling and live updates

Use polling only when the user needs visible progress and a push/SSE mechanism is not justified:
- payment status unknown/pending;
- export generation;
- file scanning;
- long-running background action.

Polling must:
- have bounded interval and maximum duration;
- stop when the component/page is inactive or terminal state is reached;
- back off on errors and rate limits;
- avoid synchronized polling bursts (jitter where appropriate);
- query only the relevant operation ID;
- not create new payment orders or mutations.

Future realtime events must re-check authorization and only invalidate/refetch relevant scoped queries; do not treat an event payload as authoritative permission.

## 8. Caching architecture

Caching is a performance optimization, not an authority boundary.

### 8.1 Cache types

| Cache | Good candidates | Do not cache casually |
|---|---|---|
| Browser/CDN public cache | Published marketing and approved public listing projections | Workspace, tenant, applicant or admin data |
| Next.js server/data cache | Truly public, stable and explicitly cacheable content | User/organization private responses without correct isolation |
| TanStack Query | Interactive client-managed server data scoped by user/workspace | Persisted sensitive data by default |
| Redis application cache | Short-lived derived lookup data, public facets, bounded reference data | Sole source of financial, role or tenancy truth |
| PostgreSQL read projection | Rebuildable dashboard/report aggregates | Irreversible duplicate source of truth |
| Object/CDN cache | Approved public image derivatives | Private documents or access-controlled source files |

### 8.2 Cache key design

For private data, key must include all identity dimensions required by the cache boundary:
- authenticated user/session generation;
- organization ID;
- tenant profile/tenancy scope where applicable;
- resource ID and query parameters;
- permission/role version where policy changes affect representation;
- data version or invalidation namespace where needed.

Prefer server-owned identifiers resolved from verified session context. Never rely on a client-provided organization slug alone.

### 8.3 Invalidation and staleness

For each cached item define:
- max age/TTL;
- source of truth;
- invalidation events;
- acceptable staleness;
- negative-cache behavior;
- privacy sensitivity;
- failure behavior if cache is unavailable.

Examples:
- published listing card projection may tolerate short staleness if unpublish/moderation invalidation is reliable;
- role/membership changes require immediate authorization enforcement in APIs even if UI cache has not updated;
- payment and invoice final state must be read from authoritative server state; a cached dashboard summary must not establish payment success;
- private document access must re-authorize and use current object state regardless of stale metadata cache.

### 8.4 Cache stampede and failure

- Use TTL jitter for hot keys.
- Consider request coalescing/single-flight for expensive read computations.
- Use stale-while-revalidate only for safe non-sensitive projections.
- Use circuit breakers/fallback to PostgreSQL for selected non-critical data, with load protection.
- Avoid letting Redis cache failure send every request into an unbounded database surge.
- Apply rate limits and bounded concurrency during cache rebuild.
- Do not cache authorization allow decisions beyond the approved permission/session validity model.

### 8.5 Redis queue, realtime Pub/Sub and cache isolation

BullMQ queue Redis must use `noeviction` and must not share a disposable cache eviction domain. PostgreSQL inbox/outbox remains the durable source; Redis AOF/snapshots and provider replication only shorten recovery.

For the initial notification rollout, Redis Pub/Sub may share the dedicated queue Redis service if measured connection count, memory, command latency, provider ACL support and failure isolation are acceptable. Use separate producer, worker, QueueEvents, Pub/Sub publisher and Pub/Sub subscriber connections/ACL roles. Do not use BullMQ's blocking worker connection for Pub/Sub subscription mode. Do not put cache keys on the queue/realtime Redis instance.

SSE runs through authenticated Vercel Route Handlers. Each open stream consumes function resources for its bounded lifetime. Use one application-shell EventSource per active notification scope, coalesce burst events into one list/unread refresh, multiplex a process-local Redis subscriber across local stream listeners, and always re-synchronize from PostgreSQL on connect/reconnect/focus. Process-local maps are optimizations only and cannot be correctness state across Vercel instances.

Scale or split realtime Pub/Sub to a separate Redis service when measured subscriber count, publish latency, worker queue latency, memory headroom, connection caps or recovery objectives justify it. Do not add separate Redis clusters pre-emptively without capacity evidence. If Redis Pub/Sub is unavailable, bounded API reconciliation keeps notification correctness; it must not turn into unbounded high-frequency polling.

## 9. Marketplace search and discovery

The public marketplace has a different access/performance profile from private property management.

### 9.1 Search source of truth

- PostgreSQL listing/property/unit state remains authoritative.
- Start with indexed PostgreSQL search and bounded filters if query volume and relevance requirements fit.
- Introduce a dedicated search engine only when measured volume, ranking, geo search, typo tolerance or index-query cost justifies it.
- Search index is a derived projection, never the source of availability or ownership truth.
- Re-check listing publication and availability before starting an application/viewing/booking-sensitive operation.

### 9.2 Search query controls

- allowlist filters and sort modes;
- cap page size and result windows;
- validate price range, locality/city/state, property type, furnishing and availability filters;
- prevent unbounded wildcard/regex queries;
- avoid expensive total counts on every keystroke;
- debounce user input and cancel stale requests;
- use cursor pagination for result pages where appropriate;
- apply rate limits and abuse protection;
- use bounding boxes or indexed geo strategy for location search;
- avoid returning private owner or tenant metadata in public results.

### 9.3 Search index freshness

If a dedicated index is selected:
- publish listing changes through durable outbox;
- process index updates asynchronously and idempotently;
- track source version/update timestamp;
- handle out-of-order events using version checks;
- support full re-index from authoritative PostgreSQL;
- remove unpublished/suspended/deleted listings;
- track lag and failed documents;
- make stale availability clear and revalidate at action time.

### 9.4 Marketplace SEO and public caching

- cache only public, published listing projections;
- purge/invalidate on unpublish, moderation, major price/availability change or deletion;
- canonicalize URLs and query parameters;
- keep authenticated application data non-indexable;
- avoid caching user-specific search history or saved listings in shared caches;
- render initial public results server-side where useful without leaking private context.

## 10. API performance and request governance

Every API route must define:
- authentication/authorization policy;
- request and response size limits;
- query/page limits;
- rate limit and abuse policy;
- timeout budget;
- DB query budget;
- idempotency requirement for mutations;
- cache policy;
- expected error envelope and retry behavior.

### 10.1 Response design

- Return only fields needed by the consumer.
- Use explicit DTO projections and stable pagination metadata.
- Avoid huge nested JSON collections.
- Avoid returning internal Prisma entities, raw provider payloads or audit metadata.
- Use decimal strings or integer minor units for money.
- Use compressed transport only where it reduces cost without excessive CPU.
- Provide request/correlation IDs for support.
- Separate synchronous command acceptance from asynchronous completion resources.

### 10.2 Rate limiting

Apply route/category-specific rate limits:
- public listing search and detail;
- login and OTP challenge/send;
- password recovery;
- public applications and enquiry submission;
- payment order creation and status polling;
- export/report creation;
- document upload/download signing;
- admin search and bulk export;
- integration/webhook callbacks.

Rate limits should consider user/account, IP/network, destination, organization, device/risk signals and provider contract where applicable. Avoid one shared quota that lets a large organization starve all other tenants.

Rate-limit storage must be resilient and privacy-aware. During Redis loss, use a conservative fallback or provider/edge controls for critical abuse paths; do not silently disable OTP/payment throttles.

### 10.3 Request timeouts and external providers

- Set bounded timeout per provider operation.
- Never hold an open DB transaction during external calls.
- Use outbox/worker for non-interactive long tasks.
- Distinguish timeout from provider rejection and unknown outcome.
- Use provider idempotency where supported.
- Do not retry non-idempotent external actions blindly.
- Respect Retry-After and provider rate limits.
- Track provider latency separately from Nestora's application latency.

## 11. Worker, queue and background throughput

BACKGROUND-JOBS.md defines delivery and job correctness. This section defines scaling.

### 11.1 Worker isolation by priority and resource profile

Group workloads by priority and resource consumption:
- critical payment/webhook confirmation and reconciliation;
- authentication/OTP and security notifications;
- recurring rent invoice/schedule processing;
- document scanning and PDF generation;
- ordinary transactional notifications;
- search indexing and cache projection;
- exports, reports and cleanup/retention.

Do not allow CPU-heavy PDF/media processing or bulk exports to starve payment confirmation.

### 11.2 Concurrency and capacity

- Set worker concurrency per job type based on database pool, provider rate limits and CPU/memory profile.
- Bound per-organization concurrent jobs to preserve tenant fairness.
- Use weighted/fair queues where one large organization cannot starve others.
- Use batch sizes that keep transactions short and memory bounded.
- Measure queue wait time and service time separately.
- Scale consumers based on oldest eligible job age, backlog slope, resource saturation and provider throttling—not queue count alone.
- Avoid scaling workers faster than database/provider capacity.
- Use leases/heartbeats only as delivery coordination; durable idempotency lives in PostgreSQL.
- Handle graceful shutdown and in-flight work recovery.

### 11.3 Backpressure

When downstream systems are saturated:
- stop or slow low-priority producers;
- bound queue growth and alert at thresholds;
- reject or defer new non-critical bulk work;
- preserve payment/webhook/security lanes;
- do not drop durable outbox intent;
- communicate delayed non-critical work honestly;
- apply retry-after/backoff where user-facing APIs accept asynchronous work.

### 11.4 Scheduling and recurring invoices

- Use deterministic organization/tenancy/period occurrence keys.
- Enforce invoice uniqueness in PostgreSQL.
- Avoid one huge scheduler query loading all active tenancies.
- select due work in bounded pages/batches with appropriate indexes.
- use row claiming/leases with concurrency-safe SQL.
- use stable job idempotency IDs.
- measure schedule drift and missed-period backlog.
- never generate duplicates to catch up a delayed scheduler.

## 12. File storage, images and CDN performance

- Use private source-object storage and separate approved public derivatives.
- Upload large files directly with short-lived signed upload capability after server authorization.
- Use multipart upload only above a measured size threshold and provider support.
- Verify object size/checksum and complete-upload state before accepting the file.
- Process images asynchronously into card/detail derivatives.
- Generate responsive sizes rather than repeatedly resizing the original on every request.
- Use CDN for approved public images with purge/versioning strategy.
- Serve private documents through authorization + short-lived signed access; do not place them in shared public cache.
- Set download range/streaming strategy for large authorized files.
- Limit concurrent scanning/transcoding to available CPU/worker capacity.
- Keep malware scanner failures fail-closed for file publication/access.
- Monitor storage egress and cache hit ratio, but never sacrifice document confidentiality for cache hit rate.

## 13. Read models and denormalization

Denormalization may improve dashboard/report performance but creates consistency obligations.

Use a projection only when:
- a concrete query is measured as expensive;
- the source records are identified;
- the projection can be rebuilt;
- update path is durable and idempotent;
- staleness is acceptable and visible;
- reconciliation detects drift;
- owner/module boundaries are documented.

Candidate projections:
- organization dashboard counts;
- invoice outstanding-balance summary;
- marketplace listing search document;
- property occupancy summary;
- unread notification count;
- analytics aggregates.

Do not:
- treat a projection as the only financial truth;
- update multiple copies without transactional/outbox design;
- calculate different balances using unrelated rounding rules;
- expose stale permission or availability state as authoritative;
- use triggers and application handlers to independently maintain the same projection without a clear ownership model.

## 14. Tenant fairness and noisy-neighbor protection

A shared database and worker fleet require workload isolation.

Controls:
- organization-aware rate limits and quotas;
- per-organization concurrency caps for exports, imports and bulk operations;
- query/page size ceilings;
- limits on active uploads and large media processing;
- weighted queue scheduling;
- safeguards against a single organization generating a huge audit/report query;
- support for per-tenant usage and resource metrics without exposing another tenant's data;
- fair retry and backoff behavior.

Do not create a dedicated database per organization at the start. Revisit sharding/isolation only when a measured capacity or compliance reason requires it.

## 15. Scaling stages

### Stage 0 — Correct baseline
- modular monolith;
- managed PostgreSQL with connection pooling;
- indexed organization-scoped queries;
- bounded pagination and response projection;
- separate Redis-backed queue and worker;
- private object storage;
- CDN for approved public static/media;
- observability and baseline load tests.

### Stage 1 — Vertical tuning
- correct slow queries and missing/redundant indexes;
- tune connection pools and transaction lengths;
- right-size DB/Redis/worker resources;
- cache safe reference/public data;
- optimize image delivery and client bundles;
- add query budgets and rate limits.

### Stage 2 — Independent horizontal scaling
- scale stateless web runtime within hosting limits;
- scale worker groups independently by job category;
- increase database capacity and pool only after measuring;
- separate queue and cache Redis workloads if necessary;
- add read replicas for appropriate read workloads if consistency allows;
- move heavy reporting to dedicated read models/replica.

### Stage 3 — Specialized components (only when justified)
- external search service for marketplace if PostgreSQL cannot meet relevance/scale target;
- dedicated analytics warehouse;
- partition high-volume tables after query/retention evidence;
- separate service/runtime for a domain only when ownership, deployment and scaling bottlenecks justify the complexity;
- tenant sharding only with proven capacity or data-residency need.

Do not use microservices, Kafka, a separate search engine or multi-region writes as default assumptions.

## 16. Read replicas and consistency

Read replicas can improve read throughput but may lag.

Appropriate candidates:
- analytics and historical reports;
- non-critical admin dashboards;
- public listing browse projections where freshness policy allows;
- long-running read-only exports with explicit consistency requirements.

Use the primary for:
- payment initiation/status reconciliation;
- invoice balance and allocation decisions;
- authorization and membership/role checks;
- tenancy availability/activation checks;
- ownership transfer and security actions;
- idempotency checks and financial mutations;
- read-after-write interactions where stale result changes user behavior.

Never authorize a request using a stale replica result. A replica can help serve a report, but the action endpoint must re-check authoritative primary state.

## 17. Connection, memory and runtime capacity planning

Track limits for:
- web function/process instances;
- per-instance Prisma pool;
- worker processes and per-worker pool;
- migration/admin connections;
- PostgreSQL max connections and reserved capacity;
- Redis clients/memory;
- CPU/memory per job class;
- object-storage transfer bandwidth;
- external provider quotas.

Capacity planning formula examples:

`peak potential DB connections = web instances × web pool + worker processes × worker pool + reserved/admin/migration connections`

This is a conservative ceiling, not expected active usage. Keep a safety margin below database/provider limits.

For memory:
- avoid loading all export rows or files into RAM;
- stream/batch large reads and file transfers;
- cap parallel PDF/image jobs;
- profile heap growth and garbage collection;
- prevent unbounded caches.

## 18. Performance and security interaction

- Every list/detail query must retain organization/resource authorization predicates.
- Cache keys must distinguish user, session, organization, tenant and permission context where needed.
- Role or membership revocation must take effect at the API even when frontend cache remains stale.
- Avoid leaking existence through different timing/error messages for private resources where that threat is relevant.
- Rate limits must not create cross-tenant denial of service.
- Do not expose SQL, query plans, stack traces or internal IDs in public errors.
- Query optimization must not bypass audit writes for sensitive reads or financial changes.
- Do not put tenant data into public CDN, shared cache or analytics labels.
- Avoid unbounded expensive filters that enable resource exhaustion.
- Ensure database constraints still protect concurrent writes after application scaling.

## 19. Load testing and capacity validation

Use realistic data distributions and traffic mixes:
- many small organizations;
- one large organization with many properties/units/tenants;
- high read/list/search ratio;
- simultaneous rent invoice generation;
- partial payments and competing allocations;
- payment webhook bursts;
- OTP send/verify bursts;
- file upload/scan/transcode bursts;
- exports and report generation;
- notification backlog after provider outage;
- worker restarts and retry storm;
- public listing traffic spikes.

### 19.1 Test types

- Baseline/load test: expected normal concurrency.
- Stress test: increase until a defined component saturates.
- Spike test: sudden traffic growth and bursty events.
- Soak test: sustained load to reveal memory/connection/queue leaks.
- Concurrency test: simultaneous conflicting financial and tenancy operations.
- Fault injection: Redis/database/provider/worker failure under load.
- Recovery test: backlog drain after outage.
- Multi-tenant fairness test: one noisy organization alongside normal tenants.

### 19.2 Test data

- Use synthetic or approved sanitized data.
- Never copy production tenant documents, phone numbers, payment payloads or credentials into test environments.
- Match realistic row counts, status distributions, index selectivity and historical depth.
- Include skew: one organization much larger than median, many tenants with partial payment history, many archived units/listings.
- Keep data generation deterministic and reproducible.

### 19.3 Required assertions

- p50/p95/p99 within approved budget;
- error rate and timeout rate;
- database pool wait and connection saturation;
- query count, rows scanned and query plans;
- queue oldest age, throughput and retry growth;
- external provider throttle/latency behavior;
- frontend Core Web Vitals and JavaScript bundle;
- no cross-organization data exposure;
- no duplicate invoice/payment/refund/ledger event;
- no balance or allocation invariant violation;
- recovery after scale-down/provider outage;
- cost per representative workload.

## 20. Frontend performance budgets and quality gates

Define per-route budgets for:
- LCP/INP/CLS or equivalent current Core Web Vitals measurement;
- route-level JS and CSS transfer;
- number of critical requests;
- image bytes and dimensions;
- hydration/client rendering cost;
- API waterfall count;
- accessibility and reduced-motion behavior.

Initial evaluation goals:
- prioritize Core Web Vitals “good” thresholds in real-user data;
- test low/mid-range Android devices and mobile networks common to the India-first audience;
- keep above-the-fold media appropriately sized;
- avoid layout shift from images, tables and delayed content;
- ensure client-side animation does not block navigation or input.

Do not hard-code one Lighthouse score as the only acceptance metric. Track real-user performance distributions and route-specific experience.

## 21. Performance regression prevention

Every significant performance change should include:
- baseline measurement;
- affected route/use case;
- test environment and data size;
- before/after result;
- query plan or profile evidence if relevant;
- authorization/consistency impact;
- cost trade-off;
- regression test or monitoring rule.

CI checks may include:
- typecheck/lint/test;
- bundle size budgets for selected routes;
- database migration lint/review;
- SQL query tests against PostgreSQL;
- API contract/performance smoke;
- frontend Lighthouse/Web Vitals in controlled environment;
- load tests in scheduled/staging pipeline.

Do not block all PRs on noisy, nondeterministic performance benchmarks. Use stable budgets and review thresholds.

## 22. Operational capacity and degradation modes

For each component define saturation signal, fallback and owner.

| Component | Saturation symptom | Safe degradation |
|---|---|---|
| PostgreSQL | Pool waits, CPU/IO, lock wait | Throttle non-critical reads/exports; preserve critical financial writes with bounded capacity |
| Redis | Latency, memory, evictions, unavailable | Queue transport recovery from DB; cache fallback only within DB load limits |
| Worker | Queue age, retry storms | Pause low-priority lanes; keep durable intent |
| Marketplace search | Latency, index lag | Simplify filters/facets or show stale projection clearly; revalidate at application |
| Object storage | Transfer latency/errors | Keep private records; retry authorized transfer; do not mark incomplete upload valid |
| Payment provider | Timeout/429/5xx | Present pending/unknown state; stop unsafe retries and reconcile |
| SMS/email | Delayed or rejected sends | Keep durable notifications; preserve OTP security and avoid duplicate send |
| Web runtime | Latency/error spike | Scale within DB budget; degrade non-critical dashboard sections |

The user-visible state must remain truthful. Missing data must not be shown as zero, and unknown payment state must not be shown as failed or successful.

## 23. Performance reviews and capacity ownership

At a regular engineering review:
- inspect SLO/error budget and p95/p99;
- review top database queries and unused indexes;
- evaluate pool/worker/Redis utilization;
- review largest organizations and noisy-neighbor patterns;
- measure marketplace search freshness and latency;
- review object egress and cache hit ratios;
- inspect job backlog, retry storms and dead letters;
- review cost per active organization/property or other approved unit;
- update capacity forecast and upcoming risks.

Assign an owner per service. Capacity reviews should happen before launches, large imports, marketing campaigns or expected seasonal peaks.

## 24. Implementation sequence

**P0 — Baseline instrumentation**
- request/trace correlation;
- API duration and route metrics;
- database pool/query metrics;
- queue age/throughput;
- frontend real-user metrics;
- provider latency and errors.

**P1 — Hot-path optimization**
- query inventory and EXPLAIN review;
- indexes for common organization-scoped queries;
- pagination/DTO projection;
- N+1 prevention;
- connection pool limits;
- route/client bundle and image optimization.

**P2 — Cache and workload control**
- cache policy/invalidation;
- rate limits and per-tenant fairness;
- worker priority isolation and backpressure;
- public listing cache/CDN;
- export/report asynchronous execution.

**P3 — Scale testing**
- representative synthetic dataset;
- load/stress/spike/soak/concurrency tests;
- restore/backlog-drain test;
- financial invariant checks under concurrency;
- cost and capacity baseline.

**P4 — Advanced scaling only when justified**
- read replicas;
- dedicated search;
- dedicated analytics/read models;
- partitioning;
- workload-specific infrastructure isolation.

## 25. Release gates

Do not describe Nestora as ready for material scale until:
- common API routes have measurable p95/p99;
- top database queries have reviewed plans and appropriate indexes;
- pool/worker concurrency fits provider/database limits;
- list and search operations are bounded and paginated;
- N+1 and oversized response tests pass;
- private data caches are scoped and invalidated safely;
- authorization is rechecked on every private read/action;
- marketplace search revalidates current listing state before consequential actions;
- large exports and document processing are asynchronous/bounded;
- payment, ledger and recurring invoice operations pass concurrency/load tests;
- worker queues isolate critical and bulk workloads;
- load/stress/soak and recovery tests have results and owners;
- alerts and degradation modes are documented;
- cost and capacity assumptions are reviewed.

## 26. Open decisions

| ID | Decision | Required owner/input |
|---|---|---|
| PERF-OD-01 | Production traffic/concurrency forecast and launch mix | Product/engineering |
| PERF-OD-02 | Final per-route/API/DB SLOs | Engineering/operations |
| PERF-OD-03 | PostgreSQL provider tier, connection pool and scaling limits | Infrastructure |
| PERF-OD-04 | Query/page size limits by endpoint | API/domain owners |
| PERF-OD-05 | Search implementation: PostgreSQL only vs dedicated index | Product/engineering |
| PERF-OD-06 | Public listing freshness and CDN purge policy | Marketplace/product |
| PERF-OD-07 | Redis separation for queue vs cache | Infrastructure/engineering |
| PERF-OD-08 | Worker priority lanes, concurrency and tenant fairness quotas | Engineering/product |
| PERF-OD-09 | Read replica consistency and eligible route list | Engineering/finance |
| PERF-OD-10 | Report/export workload and retention thresholds | Product/finance |
| PERF-OD-11 | RUM/observability provider, privacy policy and data region | Security/operations |
| PERF-OD-12 | Load test tool, dataset size and scheduled cadence | Engineering |
| PERF-OD-13 | Budget/cost thresholds per active organization or unit | Product/finance |
| PERF-OD-14 | Conditions that justify partitioning, search service or service extraction | Architecture review |

Do not adopt numerical scale claims until they are validated with repeatable load-test evidence and production measurements.

## 27. Cross-document consistency rules

- FRONTEND-ARCHITECTURE owns component/server/client boundaries.
- FRONTEND-STATE-MANAGEMENT owns query state, cache keys, invalidation and sensitive cache policy.
- UI-ROUTES-AND-NAVIGATION owns route requirements and private/public surface boundaries.
- DATABASE-SCHEMA and DATABASE-CONSTRAINTS own data integrity, indexes and concurrency constraints.
- DATABASE-MIGRATIONS owns safe index/migration execution.
- API-ROUTES and API-BUSINESS-LOGIC own request limits, use cases and authorization.
- BACKGROUND-JOBS owns job contracts, worker correctness, leases and retry behavior.
- WEBHOOKS-AND-IDEMPOTENCY owns event uniqueness and replay.
- FILE-STORAGE owns upload/download, media derivatives and storage security.
- PAYMENT-INTEGRATION and PAYMENT-RESILIENCE-AND-RECOVERY own payment truth and recovery.
- FINANCIAL-DOMAIN owns ledger and balance rules.
- SECURITY and AUDIT-LOGGING own privacy/security boundaries and sensitive-action evidence.
- OBSERVABILITY owns telemetry and alert implementation.
- TESTING owns performance, concurrency and failure-injection test suites.
- DEPLOYMENT owns provider/runtime resource configuration and rollout.

Performance optimization must not create an alternate source of financial truth, bypass tenant authorization, weaken audit, expose private files or make deleted data reappear.

---

**Engineering rule:** Optimize measured bottlenecks with bounded queries, explicit resource budgets, scoped caches and independently scalable workloads. Preserve financial correctness, authorization and recoverability at every scale.
