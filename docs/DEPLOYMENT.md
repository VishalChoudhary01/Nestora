# Nestora — Deployment & Production Operations

**Status:** Target deployment architecture and release contract. This document does not claim that cloud resources, Vercel project settings, DNS, worker services, databases, CI workflows or production credentials have been provisioned.  
**Repository baseline:** Root-level Next.js application · npm lockfile  
**Web platform:** Vercel (target)  
**Application:** Next.js App Router · TypeScript  
**Database:** Managed PostgreSQL · Prisma (exact ORM major must be approved before implementation)  
**Async processing:** Separate worker · Redis-backed queue · PostgreSQL durable inbox/outbox  
**Object storage:** Private S3-compatible storage  
**Payments:** Razorpay behind provider adapter  
**Initial market defaults:** India · INR · Asia/Kolkata  
**Related specifications:** PRD.md, ARCHITECTURE.md, IMPLEMENTATION-ROADMAP.md, FOLDER-STRUCTURE.md, DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, DATABASE-MIGRATIONS.md, BACKGROUND-JOBS.md, FILE-STORAGE.md, PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, WEBHOOKS-AND-IDEMPOTENCY.md, OBSERVABILITY.md, SECURITY.md, BACKUP-AND-DISASTER-RECOVERY.md, INCIDENT-RUNBOOKS.md, TESTING.md and ERROR-HANDLING.md and MOBILE-APP-ARCHITECTURE.md.

> **Repository reality check:** At the time this document was expanded, the inspected branch had a root package.json with npm scripts dev/build/start/lint, Next.js 16.4.6, React 19.3.0 and Tailwind CSS 4.3.3. Prisma, Redis, a worker package, GitHub Actions workflows, vercel.json and .env.example were not present in the inspected repository paths. The deployment topology below is the target architecture. It is not evidence of deployed infrastructure.

---

## 1. Purpose

This document defines how Nestora moves from a developer's machine to preview, staging and production; how schema changes, web releases and worker releases are coordinated; how secrets and environment data are isolated; how deployments are verified; and how a failed release is contained or recovered.

Deployment is not simply running a build command. Nestora has multiple independently failing components:
- web application and API;
- PostgreSQL data and migration history;
- Redis and asynchronous workers;
- durable inbox/outbox and recurring schedules;
- private object storage and file-processing workers;
- payment, SMS/OTP, email and other providers;
- domains, DNS, TLS and security policy;
- logs, metrics, traces, alerts and incident response.

A release is successful only when the application version, database schema, worker behavior, provider state, security controls and operational evidence are compatible.

## 2. Non-negotiable deployment principles

1. **One production release authority.** Choose one orchestrator for production deployment; do not let multiple independent pipelines race to deploy the same release.
2. **No automatic migration at app startup.** Web/serverless instances and worker replicas must never independently run schema migrations during boot.
3. **One migration runner.** A dedicated, serialized job applies approved migrations with a narrowly scoped direct database connection where required.
4. **Backward-compatible rollout.** Schema, web code and worker code must be deployed in an order that keeps old and new versions compatible.
5. **Separate environments.** Preview/staging must never use production database, Redis, storage, secrets or live payment credentials.
6. **No secrets in build artifacts.** Public browser bundles contain only explicitly public configuration.
7. **Workers deploy independently.** A web deployment does not prove that worker code, queue configuration or recurring schedules are healthy.
8. **Financial work is durable.** Payment, refund, invoice and ledger operations rely on PostgreSQL operation identity/inbox/outbox, not an in-memory process or browser response.
9. **Rollback is not database reversal.** Application rollback may be safe while schema rollback is unsafe; use expand-and-contract and forward repair.
10. **Verify after deployment.** Health, auth, authorization, data integrity, queue age, provider reconciliation and error budgets must be checked.
11. **Production access is restricted and audited.** Secrets, database administration, storage exports, deployment permissions and emergency changes require least privilege.
12. **Evidence before claims.** A deployment is not declared healthy until its exact commit, migration state and smoke-test results are recorded.

## 3. Target service topology

### 3.1 Logical topology

~~~mermaid
flowchart TB
  U[Browser / Future Mobile Client] --> CDN[Vercel Edge / CDN]
  CDN --> WEB[Next.js Web + Route Handlers]
  WEB --> POOL[(Managed PostgreSQL)]
  WEB --> OBJ[Private S3-Compatible Storage]
  WEB --> R[(Managed Redis)]
  PROVIDER[Razorpay / SMS / Email] --> HOOK[Webhook Route]
  HOOK --> DB[(PostgreSQL Inbox)]
  POOL --> OUTBOX[(Outbox / Operation Records)]
  OUTBOX --> DISPATCH[Dispatcher / Scheduler]
  DISPATCH --> R
  R --> WORKER[Separate Worker Service]
  WORKER --> DB
  WORKER --> OBJ
  WORKER --> PROVIDER
  WEB --> TELEMETRY[Logs / Metrics / Traces / Sentry]
  WORKER --> TELEMETRY
~~~

The diagram is a target topology, not proof that any service has been provisioned.

### 3.2 Service responsibility

| Component | Responsibility | Must not own |
|---|---|---|
| Vercel web deployment | Next.js rendering, browser assets, Route Handlers and authorized server-side composition | Long-running queue worker process or the only durable scheduler |
| PostgreSQL | Durable business records, sessions, audit, financial ledger, idempotency, inbox/outbox, operation state | Ephemeral cache or replaceable search projection |
| Redis | Queue transport, short-lived coordination/cache where explicitly approved | Sole record of payments, invoices, scheduled obligations or audit history |
| Worker service | Durable asynchronous processing, reconciliation, scanning, notifications, recurring billing | A separate copy of business rules or authority independent of PostgreSQL |
| Object storage | Private document/media bytes and approved public derivatives | Authorization decision or business ownership |
| Payment provider | External payment order/capture/refund/settlement evidence | Nestora invoice/ledger as source of truth |
| Observability stack | Operational logs, traces, metrics, alerts and error tracking | Financial ledger, audit journal or personal-data store |
| CI/release pipeline | Validate source, test migrations, coordinate approved release | Unreviewed access to arbitrary production data |

### 3.3 Deployment units

The intended deployment units are:
1. **web:** Next.js application deployed to Vercel;
2. **worker:** independently deployed long-running TypeScript process on a worker-capable host;
3. **database:** managed PostgreSQL;
4. **queue:** managed Redis;
5. **storage:** private S3-compatible object storage;
6. **scheduled trigger:** a durable scheduler/worker capability that creates idempotent scheduled operations;
7. **migration runner:** one controlled CI/release job;
8. **observability:** selected log, metrics, trace and error-reporting services.

Do not force the worker into a Vercel request lifecycle. If a scheduler uses a platform cron or an HTTP trigger, it should only enqueue/record a durable operation; the durable worker still owns processing and recovery.

## 4. Verified repository baseline and deployment implications

### 4.1 Current repository state

The following was confirmed from the documentation branch at the time of this review:

| Item | Observed state | Deployment implication |
|---|---|---|
| Application root | Root-level Next.js app | Vercel root directory should remain repository root unless a reviewed structural migration changes it |
| Package manager | package-lock.json present | Use npm and npm ci in CI; do not introduce a second package manager casually |
| Scripts | dev, build, start, lint | typecheck/test/migration/worker scripts must be added only when their tooling/code exists |
| Next.js | 16.4.6 in package.json | Pin/upgrade through reviewed dependency PRs; revalidate config/build behavior |
| React | 19.3.0 | Test compatibility with the selected Next.js release |
| Tailwind | 4.3.3 | Ensure build pipeline uses the committed Tailwind/Turbopack configuration |
| Prisma | Not present in inspected package.json | Database runtime/migration steps are target-only until Prisma major and generator setup are selected |
| Redis/worker | No worker deployment package/service verified | Create as an implementation milestone; do not claim background jobs run today |
| GitHub Actions | .github/workflows path not found on inspected branch | CI/CD workflows remain to be implemented |
| Vercel config | vercel.json not found | Use framework defaults until configuration is required and reviewed |
| Environment template | .env.example not found | Add a sanitized variable-name template during infrastructure implementation; never commit secret values |
| Automated tests | Existing strategy says Vitest/Playwright are not configured | Add test commands/configuration before claiming CI test gates pass |

### 4.2 Next.js configuration warning

The inspected next.config.ts contains version-sensitive configuration, including cacheComponents, partialPrefetching, experimental agentFeedback and a Tailwind Turbopack CSS rule. A deployment engineer must:
- verify each option against the installed Next.js release at the time of deployment;
- run the production build in CI using the same lockfile and Node major as the deployment runtime;
- test cache invalidation and dynamic/private data behavior;
- verify the selected deployment region/runtime supports the required database and provider libraries;
- remove or change an option only through a reviewed code/configuration change.

Do not assume a local dev server proves a production build or serverless runtime is compatible.

## 5. Environment strategy

### 5.1 Required environments

| Environment | Purpose | Data/provider policy |
|---|---|---|
| Local | Developer work | Local or isolated disposable services; synthetic data; fakes/sandbox only |
| CI | Pull request validation | Ephemeral database/Redis; synthetic fixtures; no live provider credentials |
| Preview | Review every feature/docs branch and pull request | Protected access; isolated preview database/Redis/storage prefix; sandbox providers or fakes |
| Staging | Production-like release rehearsal | Dedicated services; synthetic or approved sanitized data; gateway sandbox and test messaging |
| Production | Customer traffic | Live services, least-privilege credentials, monitored releases, backups and restore procedures |

A Vercel Preview deployment is not automatically an isolated data environment. Environment variables must explicitly point it to non-production services. Some database integrations can populate Preview and Production with the same default connection value; verify every environment rather than assuming separation.

### 5.2 Environment isolation matrix

Each environment must have separate:
- PostgreSQL database/cluster and credentials;
- Redis instance/database/ACL and key namespace;
- private object storage bucket or equivalently isolated storage resource and credentials;
- encryption/session/OTP keys;
- payment provider mode and credentials;
- webhook endpoint and webhook secret;
- SMS/OTP provider sender/destination allow-list;
- email sender/domain and test recipient policy;
- OAuth/redirect/callback URL allow-list;
- observability project/environment label and access policy;
- deployment domains, cookies and CORS/origin allow-list.

Do not let a Preview or Staging deployment reach the Production database, live gateway, production bucket or production notification recipients. A separate prefix inside the same bucket is not enough if credentials can read all production objects.

### 5.3 Branch-to-environment model

The intended model is:

| Git ref | Deployment target | Notes |
|---|---|---|
| feature/* | Protected Preview | Pull request review and automated tests |
| docs/* | Protected Preview if web build is triggered | Documentation changes must not trigger production release |
| develop | Staging/custom environment if formally configured | Use its own services and variables |
| main | Production release source | Release only through protected merge and approved production orchestrator |
| release tag | Immutable release identity | Tag should map to the deployed commit/artifact, not silently rebuild unrelated source |

The repository's current Vercel project settings and production branch have not been inspected/verified. Confirm the actual production branch in Vercel before enabling automatic release. Do not connect docs/architecture-baseline as the production branch.

If a long-lived develop branch or Vercel custom Staging environment is not available on the selected plan, use the approved Preview/staging alternative—but keep its database and all integration credentials isolated.

### 5.4 Preview access protection

Preview builds can contain unfinished features, schema details and synthetic customer workflows. Configure deployment protection deliberately:
- require authenticated team access for previews;
- keep the public production domain reachable anonymously only when the product is launched publicly;
- use the least permissive approved sharing method for external reviewers;
- do not expose a sensitive Preview just because the URL is hard to guess;
- protect preview API access and backing services as well as the frontend URL.

Vercel deployment protection options and plan availability can change; verify the current project settings and the official documentation when configuring the project.

## 6. Vercel project configuration

### 6.1 Project import and root directory

Target configuration:
- connect the Nestora GitHub repository to one Vercel project for the web app;
- framework preset: Next.js;
- root directory: repository root for the current structure;
- install command: npm ci;
- build command: npm run build;
- output directory: framework-managed default; do not force static export because the target needs Route Handlers, server rendering and authenticated data;
- production branch: main only after settings verification;
- preview deployments: enabled and protected;
- production domains: configured only after TLS, cookie and origin checks are ready.

Do not hardcode a custom build command simply because an example on the internet uses it. Keep Prisma migration execution out of the Vercel build command.

### 6.2 Deployment and build ownership

Choose one production deployment orchestrator. Recommended target:
- Vercel Git integration may create Preview builds for review branches;
- GitHub Actions/release automation is the single orchestrator for Production ordering, including migration gates, worker release, web promotion and smoke tests;
- disable or gate any automatic Production deployment path that could race ahead of the migration/release orchestrator;
- do not run a second independent vercel --prod pipeline from another workflow.

An alternative Vercel-native deployment pipeline is acceptable only if it provides the same ordering, approval, migration serialization, worker coordination and post-deploy verification. Record the choice in an ADR.

### 6.3 Function runtime and region

- Use the Node.js runtime for Prisma/database/provider integrations unless a specific route is proven compatible with another runtime.
- Do not mark database/provider routes as Edge runtime by default.
- Place dynamic web functions close to PostgreSQL and required services to reduce round trips.
- Static assets can be CDN-delivered globally; do not move database compute to a far region merely to be close to end users.
- Worker and database should be regionally close where possible.
- Region choice must consider provider connectivity, data-residency/legal review, database availability and cost—not latency alone.
- Re-run smoke/performance checks after changing region/runtime configuration.

Vercel function region settings can require a redeployment to take effect; verify current platform behavior before changing production.

### 6.4 Serverless and connection management

The web process must not create an unbounded database connection pool per invocation/instance. Select a supported managed connection pool or database-provider pooling arrangement:
- application/API traffic uses the provider-recommended pooled endpoint where appropriate;
- migration/schema-admin traffic uses the direct endpoint where the database provider/ORM requires it;
- cap pool size and total concurrency based on database connection capacity;
- share/reuse client instances only according to the current framework/runtime lifecycle and ORM guidance;
- ensure suspended/serverless instances release idle connections using the supported provider/framework mechanism;
- set statement/query timeouts and monitor pool wait time and saturation.

Prisma connection-pooling advice is provider- and runtime-specific. Verify current Prisma/driver-adapter guidance and selected database vendor before choosing pooler mode. A connection string working locally does not prove it is safe under serverless concurrency.

## 7. Database provisioning and migration release

### 7.1 Provisioning

Before production use:
- create a managed PostgreSQL instance with region, version and capacity approved;
- create separate runtime, migration and administrative identities;
- configure TLS, network allow-lists/private networking and connection limits;
- configure automated backups and PITR where supported;
- confirm required extensions and collation/timezone behavior;
- test restore in an isolated environment;
- configure metrics for connection use, query latency, locks, disk and storage growth.

The web/worker runtime identity must not be a database superuser or schema owner.

### 7.2 Prisma major-version gate

**Prisma has version-sensitive migration tooling.** The current Nestora repository does not yet pin/install Prisma, so do not copy a migration command into CI until the exact Prisma major and migration model are approved.

As of this document's review:
- Prisma ORM 7 documentation uses prisma migrate deploy in production pipelines.
- Prisma ORM 8 documentation describes a newer contract/migration workflow and replaces ORM 7's migrate deploy with prisma db migrate and explicit contract references.
- The existing Nestora database documentation was originally written around the schema.prisma / migration history workflow and must be reconciled with the chosen ORM major before implementation.

Therefore:
1. Pin one Prisma ORM major and CLI version in package-lock.json.
2. Update DATABASE-SCHEMA.md, DATABASE-MIGRATIONS.md and the implementation plan to that exact major.
3. Commit all generated contract/schema/migration artifacts required by that version.
4. Use the exact official command for that pinned version.
5. Test clean install, migration planning/review, fresh database, upgrade path and recovery on the same version.
6. Never mix ORM 7 and ORM 8 command instructions or artifact layouts in one release workflow.

Official Prisma references are listed in Section 29. Re-check them whenever Prisma is added or upgraded.

### 7.3 Dedicated migration job

Migration job requirements:
- one job per target environment and release;
- serialized execution (no two releases migrate the same database concurrently);
- least-privilege migration credential;
- direct DB connection when required by provider/ORM;
- exact source commit and migration artifact recorded;
- preflight of backup, current migration status and release compatibility;
- apply only committed/reviewed migrations;
- post-migration verification and smoke checks;
- fail the release if migration fails or state is ambiguous;
- never continue web/worker deployment under the assumption that migration succeeded.

Migration commands are version-gated in Section 7.2. This document intentionally does not hardcode migrate deploy as a permanent command.

### 7.4 Migration order and expand/contract

For a compatible release:
1. Build and test candidate web/worker code against the expanded schema in CI/staging.
2. Verify migration can run while the currently deployed application continues to operate.
3. Apply additive/expand migration.
4. Verify schema and required backfill.
5. Deploy compatible worker and web versions.
6. Monitor correctness and error signals.
7. Remove obsolete columns/indexes/constraints only in a separate later contract release after old code no longer references them.

Never combine a destructive schema change with the first code release that needs the new schema. Avoid long locks and unbounded backfills. Use bounded, restartable tasks with checkpoints.

### 7.5 Production migration stop conditions

Stop before deploying application code if:
- pre-deployment backup/restore point is unavailable when required by risk level;
- migration status differs from expected source;
- migration checksum/hash/contract artifacts do not match reviewed commit;
- lock duration or table rewrite risk exceeds the approved window;
- database connections/replication lag/health are unsafe;
- backfill validation fails;
- migration partially applied and state is not understood;
- release code is incompatible with the resulting schema.

Do not manually delete migration history or edit an already-applied migration. Recover through the version-specific supported repair/forward-migration workflow with DBA review.

## 8. Worker deployment

### 8.1 Separate runtime

The worker is a separate process/service with:
- its own deployment artifact and release version;
- environment-specific database/Redis/storage/provider credentials;
- controlled concurrency and provider rate limits;
- health/liveness/readiness signals;
- graceful shutdown and lease handling;
- structured logs/traces and alert ownership;
- restart policy and bounded resource allocation.

Do not launch an unbounded worker process from a Next.js Route Handler, server component, request callback or serverless function.

### 8.2 Worker/web compatibility

Worker deployments must tolerate:
- messages created by the previous web release;
- messages created by the new web release;
- jobs redelivered after worker crash;
- duplicate and out-of-order provider events;
- partial external outcomes;
- deploys while old worker replicas are shutting down.

Version job envelopes and validate supported versions. Deploy consumers that understand old and new message versions before producers begin emitting a new required shape. Remove old message support only after the queue/backlog and replay window prove it is safe.

### 8.3 Worker rollout sequence

Recommended:
1. ensure database schema supports old and new worker code;
2. deploy worker version that can consume both current and new compatible envelopes;
3. wait for healthy readiness and controlled consumer registration;
4. deploy web/API producer that emits the new envelope/command version;
5. observe queue lag, retries and dead-letter rates;
6. drain and retire old workers;
7. remove old envelope support only in a later reviewed release.

For changes that require stopping financial processing, pause intake/consumers through the documented operational control, reconcile in-flight operations, then resume after verification.

### 8.4 Graceful shutdown

On termination:
- stop accepting new queue claims;
- finish only work that fits the shutdown grace period;
- otherwise release/expire lease so another worker can reclaim;
- persist operation state and attempt metadata;
- never acknowledge a queue item before durable handoff/completion;
- close Redis/database/provider resources;
- ensure external side effects can be reconciled by original operation identity.

A process killed after a payment provider accepted a request must recover the same provider operation; it must not create another charge.

## 9. Environment variables and secret inventory

### 9.1 Variable categories

The canonical target names, classifications, runtime ownership, schema examples, environment matrix, secret rotation and configuration testing rules are maintained in [ENVIRONMENT-CONFIGURATION.md](ENVIRONMENT-CONFIGURATION.md). The following inventory is a concise deployment-oriented summary; names remain subject to provider/implementation verification and are not a claim that these variables exist today.

| Category | Example variable names | Consumers | Classification |
|---|---|---|---|
| Public origin | APP_BASE_URL, AUTH_TRUSTED_ORIGINS | Web/server | Non-secret configuration, still validated |
| Database runtime | DATABASE_URL | Web/worker | Secret |
| Database migration/admin | DIRECT_DATABASE_URL or provider-specific migration URL | Migration job only | High privilege secret |
| Redis queue producer | REDIS_QUEUE_PRODUCER_URL | Outbox dispatcher / scheduler publisher | Secret; producer-only ACL |
| Redis queue worker | REDIS_QUEUE_WORKER_URL | Separate TypeScript worker | Secret; worker ACL and reconnect policy |
| Redis queue events | REDIS_QUEUE_EVENTS_URL | QueueEvents / operations reader | Secret; dedicated event-reader ACL |
| Redis realtime publisher | REDIS_REALTIME_PUBLISH_URL | Notification worker after notification commit | Secret; publish-only ACL where supported |
| Redis realtime subscriber | REDIS_REALTIME_SUBSCRIBE_URL | SSE Route Handler runtime | Secret; subscribe-only ACL where supported |
| BullMQ namespace | BULLMQ_PREFIX, QUEUE_NAME_PREFIX | Dispatcher / worker | Non-secret configuration; environment-specific, not an ioredis keyPrefix |
| Session/security | SESSION_HASH_KEY, OTP_HASH_KEY, CSRF_SECRET where applicable | Server only | High sensitivity secret |
| Object storage | STORAGE_ENDPOINT, STORAGE_BUCKET, STORAGE_REGION | Server/worker | Configuration |
| Object credentials | STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY | Server/worker | Secret |
| Payment | RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET | Server/webhook worker | Secret; only explicitly public checkout key may reach browser |
| SMS/OTP | SMS_PROVIDER_KEY, SMS_SENDER_ID | Server/worker | Secret/configuration |
| Email | EMAIL_PROVIDER_KEY, EMAIL_FROM | Server/worker | Secret/configuration |
| Observability | SENTRY_DSN or provider-specific server DSN, OTEL_EXPORTER_* | Relevant runtime | Review DSN exposure and credentials |
| Runtime metadata | NODE_ENV, TZ, release SHA/version | Runtime | Non-secret |

These names are the canonical target variable contract shared with `ENVIRONMENT-CONFIGURATION.md`. A same-host Redis deployment may issue different role-scoped URLs/credentials for producer, worker, events, publisher and subscriber; do not collapse them into one broad credential. Do not copy these names into implementation until the selected provider's URL/ACL format and the matching process schema have been verified.

### 9.2 Variable policy

- Validate required environment variables at process startup with a typed schema.
- Fail fast when a required secret/configuration is absent or malformed.
- Keep server-only variables out of NEXT_PUBLIC_ names.
- Never read or log secret values as part of a health check.
- Do not put production secrets in GitHub repository files, issue comments or Vercel preview scopes.
- Use separate credentials for Web, Worker and Migration where possible.
- Use short-lived/workload credentials where supported.
- Rotate exposed/expired credentials promptly and record verification.
- Changes to environment variables may require a new deployment/restart; verify platform behavior and redeploy consumers after updates.
- Do not share production credentials with local development or Preview.

### 9.3 Environment schema

When implemented, create a sanitized .env.example containing variable names, safe placeholders and comments only. Create an environment schema that distinguishes:
- required versus optional;
- server-only versus browser-public;
- per-environment values;
- web versus worker versus migration consumer;
- secret versus ordinary configuration.

Do not include actual connection strings, tokens, private keys, webhook secrets or sample values that resemble real credentials.

## 10. Git and release workflow

### 10.1 Branch rules

Target:
- feature branches for focused implementation;
- pull request to the agreed integration branch (for example develop, if adopted);
- staging rehearsal from the designated staging/integration ref;
- pull request to main for production release;
- protected main with required checks and review;
- release tag/source SHA recorded for every production release.

The repository's current documentation branch is docs/architecture-baseline; it is not a production release branch. Do not merge its open PR automatically or change branch protection/deployment settings as part of documentation work.

If the team elects to use only main plus short-lived feature branches, use protected previews and a controlled release approval instead of introducing a develop branch without operational need.

### 10.2 Pull request requirements

Every PR must include:
- purpose and affected modules;
- source-of-truth documents reviewed;
- database migration impact;
- environment variable/secret changes;
- auth/tenant scope changes;
- worker/job/provider compatibility;
- test evidence;
- observability/alert changes;
- rollback/forward-fix plan;
- screenshots or preview URL for UI changes;
- risk and reviewer ownership.

### 10.3 Deployment identity

Record:
- Git commit SHA;
- PR number and review;
- build artifact/deployment ID;
- Next.js/runtime version and lockfile hash;
- migration/contract state applied;
- worker release version;
- environment;
- smoke-test result;
- approver and deployment timestamp.

A deployment URL alone is not sufficient evidence of which source and schema are running.

## 11. CI/CD pipeline

### 11.1 Pull request pipeline

Target workflow:
1. checkout exact PR commit;
2. setup pinned Node.js/npm version;
3. run npm ci using committed package-lock.json;
4. verify formatting when configured;
5. run ESLint;
6. run TypeScript typecheck once implemented;
7. run Prisma schema/contract validation once Prisma is selected;
8. run domain/unit/component tests;
9. start isolated PostgreSQL and Redis services for relevant integration tests;
10. run API/contract/security/tenant-isolation tests;
11. build production Next.js application;
12. validate worker build where affected;
13. run dependency/secret/SAST scans under approved policy;
14. publish protected preview for review;
15. attach only redacted test artifacts and logs.

A missing test command or unavailable database service is a failed/blocked gate, not a pass.

### 11.2 Staging release pipeline

1. identify candidate release commit;
2. ensure staging resources and credentials are isolated;
3. deploy candidate worker/web using the selected orchestrator;
4. apply staging migration with the exact pinned ORM tooling;
5. run staging smoke and critical E2E suites;
6. test login, OTP in sandbox, marketplace, tenant isolation, documents, background jobs and payment sandbox;
7. verify webhook signature/deduplication and worker retry/recovery;
8. verify backup/restore readiness and migration compatibility;
9. review alerts, logs, queue age, database pool and provider health;
10. record approval to promote.

A staging smoke test must not create live charges or send messages to real customer destinations.

### 11.3 Production release pipeline

Recommended ordered phases:
1. **Preflight:** confirm source SHA, approvals, release notes, environment, secrets, backup and migration status.
2. **Candidate validation:** build artifact and run required tests against production-compatible dependencies.
3. **Migration gate:** apply only approved compatible migrations through one dedicated serialized job.
4. **Schema verification:** check expected contract/migration state and critical invariant queries.
5. **Worker rollout:** deploy compatible consumer version and verify readiness.
6. **Web rollout:** deploy/promote the matching Next.js release.
7. **Smoke tests:** public routes, login/session, key APIs, organization isolation, tenant access, read paths and operation status.
8. **Financial verification:** ensure payment/webhook/reconciliation processing is healthy; do not generate a real charge as a smoke test.
9. **Observability review:** check 5xx, latency, database pool, queue age, dead-letter, webhook failures and security alerts.
10. **Release confirmation:** record deploy IDs, migration version, source SHA, approver and unresolved risks.

If the selected orchestrator cannot guarantee this ordering, do not enable unattended production auto-deploy until a safe gate exists.

### 11.4 Avoid duplicate deployment orchestration

Choose exactly one owner for the Production deployment:
- Vercel Git integration with a separately enforced pre-deploy migration gate; or
- a GitHub Actions release workflow using Vercel's supported deployment CLI/API to build, migrate, promote and verify; or
- another approved single orchestrator.

Do not run Vercel automatic production build and a second independent vercel --prod job for the same commit without a deliberate promotion design. Duplicate deploys create ambiguous artifact/alias ownership and may race migrations.

## 12. Build and artifact reproducibility

- Build from a clean checkout and committed lockfile.
- Use the same Node/npm major versions locally and in CI/release as declared in repository configuration.
- Pin runtime versions; avoid unreviewed latest commands in production.
- Record build SHA and lockfile hash.
- Do not build a different source commit after migration without verifying compatibility.
- Separate build-time variables from runtime secrets.
- Ensure server-only modules are not bundled into browser assets.
- Run production build with the same Next.js configuration that will be deployed.
- Test dynamic routes, route handlers, cache behavior, image/media delivery and server component data access after build.
- Do not set static export for an application that relies on authenticated server routes and server-side data.
- Verify next.config.ts options against the pinned Next.js version before release.

For the current repository, npm ci and npm run build correspond to existing package scripts/lockfile. typecheck, tests, worker build and Prisma commands are target steps until implemented.

## 13. Health checks and smoke tests

### 13.1 Health endpoint separation

If health endpoints are added, distinguish:
- **liveness:** process is running and event loop is responsive; must not depend on every external provider;
- **readiness:** instance can safely serve its assigned workload, including required database access;
- **worker readiness:** worker can reach required database/queue and is able to claim permitted work;
- **diagnostics:** restricted operational data available only to authorized operators.

Do not return credentials, connection strings, tenant data, provider secrets, SQL or stack traces from health endpoints. Do not expose internal dependency topology publicly.

### 13.2 Post-deploy smoke checklist

- production hostname resolves and TLS certificate is valid;
- public homepage/marketplace loads;
- protected preview remains access-controlled;
- authentication/session routes respond with safe headers;
- organization context and permission checks work;
- cross-organization/tenant negative checks pass;
- invoice/payment status read returns canonical DTO;
- no payment action is initiated by smoke tests;
- upload/download authorization works using test-only files;
- worker readiness and a harmless test job succeed;
- queue backlog is not growing unexpectedly;
- webhook endpoint accepts/rejects test-signed requests in a controlled sandbox;
- no unexpected 5xx, crash loop or unhandled exception;
- release SHA and schema state match intended candidate.

Run the smallest safe smoke suite immediately; run the full critical E2E suite at the release gate.

## 14. Domain, DNS, TLS and browser security

Before public launch:
- register/configure the approved production domain and DNS;
- verify DNS records and domain ownership;
- confirm HTTPS and automatic certificate issuance/renewal;
- configure canonical host and safe redirects;
- configure cookie domain/path/Secure/SameSite attributes for actual hostnames;
- configure CSRF allowed origins and credentialed CORS allow-list;
- configure CSP/security headers and test required Next.js/provider sources, including the design/ADR-023-THEME-BOOTSTRAP.md pre-hydration theme bootstrap;
- enable HSTS only after HTTPS and subdomain readiness are verified;
- ensure Preview domains are protected and not indexed/shared inadvertently;
- configure robots/SEO policy separately for public marketplace vs authenticated/private screens;
- prevent sensitive values from appearing in URLs, browser history and Referer headers.

For the theme bootstrap, verify both CSP report-only and enforced behavior, no first-paint flash, same-origin execution, and unchanged cacheable HTML across preference-cookie values. Do not add unsafe-inline, unsafe-eval or a route-wide request nonce solely for this visual preference.

Do not use wildcard CORS with credentials. Do not assume a Vercel preview URL is a production domain. Do not expose storage bucket endpoints or internal services through DNS.

## 15. Database connection and capacity planning

### 15.1 Connection budgets

Create a connection budget covering:
- web function concurrency multiplied by per-instance pool;
- worker replica count multiplied by worker pool;
- migration/administration reserve;
- monitoring/backup and provider tools;
- database maximum connection and pooler limits.

Use the database provider's recommended pooling behavior. Do not increase the pool simply because requests are waiting; first inspect connection saturation, long transactions and query plans.

### 15.2 Runtime safeguards

- set bounded pool sizes and connection acquisition timeouts;
- set statement/transaction timeouts appropriate to use case;
- keep transactions short;
- never call external providers while a DB transaction is open;
- keep expensive exports/reports out of latency-critical request paths;
- limit worker concurrency against DB pool and provider rate;
- monitor lock waits, deadlocks, slow queries, pool wait and connection count;
- define a safe overload response rather than exhausting all connections.

### 15.3 Direct versus pooled endpoints

The exact choice depends on the selected PostgreSQL provider and Prisma/driver version. The target pattern is:
- pooled endpoint for high-concurrency application/serverless traffic where recommended;
- direct endpoint for migrations, schema introspection and administrative tools where the provider/ORM requires session semantics;
- separate credentials and permissions for both.

Never put a direct unrestricted admin URL in the web runtime environment if a lower-privilege runtime endpoint is available.

## 16. Redis and queue operations

### 16.1 BullMQ queue Redis

The selected queue framework is BullMQ 6.x with ioredis under ADR-021. The exact package patch and managed Redis provider/version are pinned and verified during implementation; the documentation does not imply the packages or service already exist.

Production requirements:
- Use a managed Redis release supported by the pinned BullMQ version; Redis 6.2+ is the minimum compatibility baseline.
- Enable TLS and private networking. Require authentication and separate ACL credentials for queue producer and worker roles.
- Set `maxmemory-policy noeviction`; arbitrary key eviction is incompatible with BullMQ queue correctness.
- Enable AOF persistence where the provider supports it; document the provider failover/persistence contract and benchmark the selected configuration.
- Reserve memory headroom, alert before exhaustion, monitor rejected writes/evictions and apply bounded job retention.
- Keep disposable application cache workloads off the queue Redis memory/eviction domain.
- Use environment-isolated endpoints/namespaces and credentials for Local, CI, Preview, Staging and Production.
- Keep PostgreSQL inbox/outbox and job-operation records as the only durable business handoff. Redis snapshots/AOF shorten recovery; they do not replace PostgreSQL recovery records.
- Store only minimal, versioned, non-sensitive IDs/metadata in BullMQ job data. Never put OTP values, session credentials, raw contact addresses, financial credentials or complete tenant/document records in jobs.
- Use a distinct client/connection policy for queue producers, workers and QueueEvents. Producers fail promptly so outbox intent remains pending; workers reconnect and recover. Validate exact ioredis settings with the pinned BullMQ release.
- Do not flush production Redis as a generic fix for stuck work.

Queue recovery must rebuild or republish eligible work from PostgreSQL with deterministic job identity and consumer idempotency. Before launch, test complete Redis loss, failover, queue corruption, duplicate enqueue, worker crash after an external effect and recovery under bounded load.

### 16.2 Realtime Pub/Sub and SSE

ADR-022 selects SSE for one-way notification updates. The initial deployment may use the same dedicated Redis service for low-volume Pub/Sub invalidation and BullMQ only when provider connection limits, ACLs and capacity support it; do not add cache workloads to that service. Use separate publisher/subscriber clients and least-privilege ACLs. Split realtime Pub/Sub onto a separate managed Redis service if measured throughput, connections, latency or failure isolation require it.

Redis Pub/Sub is best-effort and at-most-once. It carries generic notification invalidation signals only; it is not a delivery ledger. The browser always re-fetches notification list/unread state through authenticated APIs on stream connect/reconnect, event, tab focus and periodic reconciliation.

The SSE endpoint is a Next.js Route Handler on Vercel using the authenticated same-origin session and native browser EventSource. Configure a route-level `maxDuration` supported by the actual project plan and deployment runtime. Vercel closes streams at the configured function duration; EventSource reconnect and PostgreSQL resynchronization are required. Test actual maximum duration, concurrent connection capacity, billing/compute behavior, proxy buffering, session expiry and deployment shutdown in Preview/Staging. Do not assume an SSE connection is permanent or survives a deployment.

Use environment-prefixed HMAC-derived Pub/Sub channel names, never raw user IDs, emails, phone numbers, organization names or tenant data. Pub/Sub payloads contain only generic event kind/correlation metadata. Do not accept channel names or recipient IDs from the browser. Enforce connection limits, heartbeat, disconnect cleanup, session revalidation and bounded fallback polling.

Monitor:
- Redis availability, latency, memory, evictions/rejected writes, connections and failover;
- BullMQ queue depth, oldest eligible job age, retries, stalled jobs, worker count and dead letters;
- PostgreSQL outbox backlog independently of Redis queue depth;
- Pub/Sub publish failures/subscriber reconnects and active SSE connection counts;
- client reconnect rate, stream lifetime, resync fetch failures and fallback polling volume.

If realtime delivery fails, the notification centre must remain correct and usable from its normal PostgreSQL-backed list/unread endpoints.

## 17. Object storage deployment

- Create environment-specific private buckets or equivalently isolated storage resources.
- Configure default private ACL/policy, encryption and lifecycle/versioning per FILE-STORAGE.md.
- Restrict application upload/download roles to required bucket/prefix/action.
- Use separate credentials for scanning/processing and web signed URL issuance where feasible.
- Keep tenant documents private; publish only approved derivatives.
- Configure CORS only for exact required browser origins and methods.
- Validate signed URL expiry, content disposition and cache/referrer behavior.
- Test backup/version restore, deletion, legal hold and tombstone replay.
- Do not make an entire bucket public for marketplace images; use approved public derivatives/CDN path.

## 18. Payment and external provider deployment

### 18.1 Provider environments

- Configure Razorpay test and live credentials separately.
- Configure separate webhook endpoints/secrets for sandbox and production.
- Verify secret rotation and callback URL configuration.
- Use allow-listed redirect/return destinations.
- Confirm required API product settings and account onboarding before enabling payment features.
- Store credentials only in server-side secret storage.
- Verify provider API version/SDK behavior against the pinned adapter.

### 18.2 Production enablement gate

Before accepting live payment:
- payment amount/currency and provider order mapping tested;
- raw-body webhook signature verification tested;
- duplicate/out-of-order callback behavior tested;
- durable inbox/outbox and idempotency verified;
- payment unknown outcome and refund unknown outcome tested;
- provider fetch/reconciliation path operational;
- ledger and allocation invariants tested on PostgreSQL;
- support/finance manual review access approved and audited;
- alerts and payment incident runbook active;
- customer communications and receipt policy reviewed.

Do not enable a live checkout button just because sandbox checkout succeeded. Use a feature flag/capability gate to control rollout and a rapid disable path that does not corrupt pending provider operations.

### 18.3 Provider outages

When a provider is unavailable:
- stop unsafe new attempts only according to payment policy;
- preserve any existing unknown attempt;
- keep status and reconciliation capability available where possible;
- do not delete the payment attempt;
- do not blindly retry a charge/refund with a new key;
- reconcile when provider service recovers;
- notify operations/finance according to incident runbook.

## 19. Scheduled billing and recurring jobs

- Recurring invoice generation is driven by durable scheduled operation identity and database uniqueness, not one process-local timer.
- The scheduler records due work in PostgreSQL/outbox transactionally.
- The worker claims and executes using leases and idempotency.
- A schedule occurrence has a stable period/occurrence identity that prevents duplicate invoice issuance.
- Timezone and date-only policy follow Asia/Kolkata/default and rental calendar semantics, not host-local machine timezone.
- Do not run duplicate schedulers without a durable leader/claim/uniqueness mechanism.
- Deploying two worker versions must not cause both to issue the same invoice.
- After a pause/outage, reconcile missed occurrences before normal processing.
- Payment and invoice generation must not be silently skipped because a platform cron invocation was delayed.

## 20. Observability and alerting after release

Monitor web and worker independently.

Minimum dashboard signals:
- deployment version/source SHA;
- request rate, status class, p50/p95/p99 latency;
- Route Handler and Server Component error rates;
- authentication/OTP success and failure;
- authorization denial anomalies;
- PostgreSQL connections, pool waits, locks, slow queries and storage;
- Redis connectivity, memory and evictions;
- queue depth/age, retries, worker crashes and dead letters;
- invoice schedule gaps and duplicate-prevention conflicts;
- payment/refund unknown-state age and reconciliation drift;
- webhook signature failure, intake lag and processing backlog;
- object upload/scan/download failure;
- Sentry/telemetry ingestion health;
- backup freshness and restore drill status.

Every alert has severity, owner, dashboard, runbook and safe response. Do not page on every transient exception. Alert on customer impact, financial correctness, security and growing backlog.

## 21. Deployment failure and rollback policy

### 21.1 Classify the release failure

| Failure | Preferred response |
|---|---|
| Build/test fails before migration | Do not deploy; fix source and rerun |
| Migration not started | Keep current app; correct/review migration |
| Migration partially applied/failed | Stop rollout; inspect migration state; follow ORM-specific repair/forward-fix |
| Additive migration succeeds, web deploy fails | Usually keep schema; rollback app only if previous app is compatible |
| Worker deploy fails | Keep compatible old worker if safe; pause producer changes as needed; resolve backlog |
| Web deploy healthy but worker broken | Disable affected producer/feature safely; restore worker; preserve durable operations |
| New code has application bug | Roll back app to compatible deployment or use feature flag; verify worker/schema compatibility |
| External provider outage | Degrade safely; preserve attempts and reconcile; do not create replacement charges |
| Data corruption/security incident | Contain access, stop unsafe jobs, preserve evidence, follow incident/DR runbooks |

### 21.2 Application rollback

A Vercel deployment rollback can restore a prior application artifact/alias, but it does not revert:
- database schema/data;
- payments already accepted by provider;
- webhook inbox/outbox events;
- worker side effects;
- notifications already delivered;
- signed URLs already issued;
- audit/ledger records.

Before rollback verify:
- previous code is compatible with current schema;
- worker job envelope versions are supported;
- pending operations remain processable;
- secrets/configuration remain compatible;
- feature flags are safe;
- no destructive migration has made old code unusable.

### 21.3 Database recovery

Never automatically reverse a production migration merely because web rollback is requested. Prefer forward repair or a tested restore procedure. A restore may lose post-backup data and must be reconciled with external payment provider, ledger, audit and deletion tombstones.

Follow DATABASE-MIGRATIONS.md and BACKUP-AND-DISASTER-RECOVERY.md.

## 22. Release and rollback runbook

### 22.1 Pre-release checklist

- [ ] Exact source commit, PR and approver confirmed.
- [ ] Required CI suites pass on that commit.
- [ ] Production configuration/secret schema validated without revealing values.
- [ ] Staging release and smoke suite pass.
- [ ] Migration SQL/contract changes reviewed and rehearsed.
- [ ] Backup freshness and restore readiness checked.
- [ ] Web/worker compatibility plan reviewed.
- [ ] External providers and webhook secrets confirmed.
- [ ] Observability dashboards and alerts ready.
- [ ] Support/finance/on-call owner aware of release window.
- [ ] Rollback/forward-fix decision path understood.

### 22.2 Post-release checklist

- [ ] Deployment reports healthy and source SHA matches.
- [ ] Database schema/migration status matches intended release.
- [ ] Web liveness/readiness and key routes pass.
- [ ] Authentication, permission and cross-tenant smoke tests pass.
- [ ] Worker heartbeat and harmless test job pass.
- [ ] Queue age/dead-letter count stable.
- [ ] Payment/webhook/reconciliation health reviewed.
- [ ] No unexpected spike in errors, latency or DB pool wait.
- [ ] No security/PII redaction regression observed.
- [ ] Release record, deploy IDs and evidence archived.

### 22.3 Rollback checklist

- [ ] Incident/release owner appointed.
- [ ] Affected web/worker/feature traffic contained.
- [ ] Previous release is schema/message compatible.
- [ ] Financial operations remain paused or safe as required.
- [ ] No migration is reversed without DBA/approval.
- [ ] Provider and queue operations are reconciled.
- [ ] Smoke tests run against restored app.
- [ ] Audit/incident timeline preserved.
- [ ] Customers/support informed where required.
- [ ] Root cause and follow-up issue recorded.

## 23. Production access and emergency change controls

- Restrict Vercel team/project roles and GitHub deployment permissions.
- Use separate production approvers where required by risk.
- Restrict secret access and database administration.
- Require MFA/step-up for privileged infrastructure actions.
- No shared root/admin credentials among developers.
- Emergency deploys use break-glass approval, reason, incident ID and post-use review.
- Production SQL/data repair requires reviewed change, backup/restore plan and audit evidence.
- Never edit financial ledger records directly as an operational shortcut.
- Revoke access promptly when a staff member/vendor changes role or leaves.
- Review deployment/audit/secret access periodically.

## 24. Disaster recovery integration

Deployment procedures must align with BACKUP-AND-DISASTER-RECOVERY.md:
- PostgreSQL backups/PITR and restore drills;
- object version recovery;
- Redis total-loss recovery;
- worker/outbox/inbox reconstruction;
- secret and key recovery;
- Razorpay payment/refund/settlement reconciliation;
- audit archive verification;
- deletion tombstone and legal-hold replay;
- RPO/RTO targets validated through actual drills.

After database restore:
1. keep public/private traffic and financial workers isolated;
2. validate schema and financial invariants;
3. reconcile provider transactions/refunds/settlements;
4. replay post-backup deletion tombstones and legal holds;
5. rebuild Redis queue from durable PostgreSQL sources;
6. verify worker/job idempotency and audit integrity;
7. obtain finance/security/operations approval;
8. progressively reopen services and monitor.

## 25. Cost, capacity and vendor review

Before production and at regular review:
- estimate web function usage/compute and regional data transfer;
- estimate PostgreSQL compute, storage, backup and connection pool costs;
- estimate Redis memory, persistence and network cost;
- estimate worker baseline, peak concurrency and queue backlog drain time;
- estimate object storage, API requests, egress and retention versions;
- account for observability retention and high-cardinality ingestion cost;
- track payment provider fees and settlement reconciliation;
- identify plan limits for custom Vercel environments, deployment protection, build concurrency and function execution;
- define budget alerts and usage owners.

Do not choose a vendor or region solely on initial free-tier convenience. Evaluate availability, restore capability, security, data region, lock-in, support and sustainable operating cost.

## 26. Deployment readiness and open decisions

These decisions require explicit approval before the corresponding implementation/release work:

| ID | Decision | Owner/input |
|---|---|---|
| DEP-OD-01 | Confirm Vercel project, team, root directory and actual production branch | Repository/platform owner |
| DEP-OD-02 | Decide production deployment orchestrator (Vercel Git promotion vs GitHub Actions/CLI) | Engineering/DevOps |
| DEP-OD-03 | Select Node.js version supported by pinned Next.js/runtime and declare it in repo | Engineering |
| DEP-OD-04 | Select Prisma ORM major; reconcile v7/v8 migration model and schema docs | Backend/DB owner |
| DEP-OD-05 | Select managed PostgreSQL provider, region and pooling/direct connection design | Infrastructure |
| DEP-OD-06 | Select Redis provider, topology, persistence and worker host | Infrastructure |
| DEP-OD-07 | Select S3-compatible storage provider, region, versioning and key policy | Infrastructure/security |
| DEP-OD-08 | Define Preview/CI/Staging database and integration isolation | Security/engineering |
| DEP-OD-09 | Define branch-to-environment mapping and deployment protection | Repository/platform owner |
| DEP-OD-10 | Define web/worker versioning and release order | Backend/operations |
| DEP-OD-11 | Define migration approval, serialization, backup and stop conditions | DB/finance/operations |
| DEP-OD-12 | Select health/readiness endpoint semantics and public exposure | Engineering/security |
| DEP-OD-13 | Define domain, DNS, TLS, CSP, CORS, cookie and CSRF production settings | Security/platform |
| DEP-OD-14 | Select observability vendor, alert owners, retention and access | Operations/security |
| DEP-OD-15 | Assign release approvers, on-call and break-glass roles | Engineering/platform |
| DEP-OD-16 | Approve RPO/RTO and DR drill cadence | Product/operations |
| DEP-OD-17 | Confirm provider sandbox/live credentials, webhook endpoints and feature flags | Finance/integrations |
| DEP-OD-18 | Define deployment rollback versus database forward-fix authority | Engineering/DB owner |

## 27. Implementation sequence

1. Confirm actual production Git branch, Vercel project and current settings.
2. Pin supported Node.js/npm versions and verify root Next.js production build.
3. Select PostgreSQL, Redis, worker host and object-storage providers/regions.
4. Approve Prisma ORM major and reconcile DATABASE-SCHEMA.md / DATABASE-MIGRATIONS.md.
5. Create environment variable schemas and sanitized .env.example.
6. Provision local/CI/Preview/Staging/Production resources with isolation.
7. Create dedicated database runtime/migration credentials and pooling.
8. Create GitHub Actions validation and controlled deployment workflow.
9. Configure Vercel Preview protection and the single Production orchestrator.
10. Create migration job with version-correct CLI and staged rehearsal.
11. Build/deploy worker independently with health, graceful shutdown and compatibility.
12. Configure provider sandbox/webhook and file-storage environment.
13. Add health checks, smoke tests, observability, alerts and runbook links.
14. Execute payment, privacy, tenant-isolation, migration and restore drills.
15. Approve production release only after all applicable gates have evidence.

Do not provision every vendor or write deployment YAML as a documentation-only follow-up. Implement the smallest deployable vertical slice, validate it, and update the runbook with the exact resource/configuration names after approval.

## 28. AI and developer deployment instructions

- Inspect actual package scripts, lockfile, Node version and platform settings before writing deployment code.
- Do not claim the worker, Prisma, Redis, database, object storage, GitHub Actions or Vercel project is configured until verified.
- Keep the current root-level Next.js project layout unless a reviewed migration changes it.
- Use npm ci with the committed package-lock.json.
- Keep server-only credentials out of NEXT_PUBLIC variables and browser bundles.
- Use separate environment credentials and services for Preview/Staging/Production.
- Never allow Preview to connect to production database, live payments, production bucket or customer messaging destinations.
- Do not run migrations in Next.js build, each serverless instance startup or every worker boot.
- Pin the exact Prisma major and use that major's official migration workflow; do not assume v7 and v8 commands/artifacts are interchangeable.
- Use one serialized migration runner and one Production deployment orchestrator.
- Deploy schema expand changes before code that requires them; remove old schema only in a later contract release.
- Deploy worker consumers compatibly before producers emit new job envelope versions.
- Preserve durable operation identity through restart, rollback and reconciliation.
- Do not blindly roll back schema, ledger, payment, webhook or external provider effects.
- Run health, smoke, financial reconciliation and security checks after deployment.
- Record source SHA, deployment ID, migration state and approval evidence.
- Update deployment documentation whenever providers, environment names, branch mapping, runtime version, release ordering or recovery controls change.

**Definition of done:** A release is reproducible from a committed source SHA, uses isolated credentials/data, applies only reviewed schema changes through one controlled job, deploys web and worker in a compatible order, passes smoke/security/financial checks, is observable, and has a rehearsed recovery path.

---

## 29. Official platform and tooling references

These links are implementation references, not a substitute for checking the current provider plan, pinned tool version and repository configuration.

- [Vercel Git deployments](https://vercel.com/docs/deployments/git) — Git-connected Preview and Production deployment behavior.
- [Vercel Environments](https://vercel.com/docs/deployments/environments) — environment scope and custom environment configuration.
- [Vercel Environment Variables](https://vercel.com/docs/environment-variables) — environment-specific variables and redeploy behavior.
- [Vercel Function Regions](https://vercel.com/docs/functions/configuring-functions/region) — select compute region in relation to application dependencies.
- [Vercel Deployment Protection](https://vercel.com/docs/deployment-protection) — control access to preview/deployment URLs.
- [Next.js deployment guide](https://nextjs.org/docs/app/getting-started/deploying) — production build and hosting modes.
- [Next.js support policy](https://nextjs.org/support-policy) — supported release lines and maintenance status.
- [Prisma ORM 7 production migrations](https://www.prisma.io/docs/orm/v7/prisma-client/deployment/deploy-database-changes-with-prisma-migrate) — v7 migrate-deploy workflow.
- [Prisma ORM 8 applying migrations](https://www.prisma.io/docs/orm/migrations/applying-a-migration) — v8 contract/migration workflow and production application.
- [Prisma connection pooling](https://www.prisma.io/docs/postgres/database/connection-pooling) — pooled versus direct connection guidance for Prisma Postgres.

Re-check links and version-specific CLI instructions during implementation. Provider features, plan availability and CLI commands can change independently of this document.
