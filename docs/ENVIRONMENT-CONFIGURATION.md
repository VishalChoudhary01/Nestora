# Nestora — Environment Configuration & Secret Management

**Status:** Configuration contract and implementation handbook. Variable names and schemas below define the target interface; they are not claims that every integration or environment is provisioned.  
**Repository baseline reviewed:** Next.js 16.4.6 · React 19.3.0 · TypeScript dependency range ^5 · npm · root-level Next.js app  
**Environments:** Local · CI/Test · Preview · Staging · Production  
**Runtime units:** Web/API · Worker · Migration runner · CI/release automation  
**Target data services:** PostgreSQL/Prisma · Redis · private S3-compatible object storage  
**Target providers:** Razorpay · SMS/OTP · email · observability  
**Related documents:** DEPLOYMENT.md, SECURITY.md, AUTHENTICATION.md, VERIFICATION-FLOWS.md, PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, FILE-STORAGE.md, BACKGROUND-JOBS.md, OBSERVABILITY.md, MONITORING-AND-ALERTING.md, DATABASE-MIGRATIONS.md, TESTING.md and PRODUCTION-READINESS-CHECKLIST.md.

> **Source of truth:** This document defines how configuration is named, classified, validated, exposed to each runtime, rotated and tested. DEPLOYMENT.md defines where and when each environment is deployed. SECURITY.md defines the security controls. Feature documents define provider-specific behavior. A variable is required only when an enabled capability and its runtime actually consume it.

---

## 1. Purpose

Nestora has separate runtime environments and independently deployed processes. Each environment must use the correct database, queue, storage, identity keys, provider mode, origins and telemetry project.

A configuration mistake can connect Preview to Production data, send test OTPs to real people, create live charges from a test build, expose a database credential in browser JavaScript, invalidate sessions across deployments, break webhook verification during secret rotation, or prevent workers from processing durable operations.

This document standardizes these boundaries and provides a safe implementation pattern.

## 2. Non-negotiable configuration principles

1. **No secret in source control.** Commit names, descriptions and safe placeholders only.
2. **No server secret in a public variable.** A variable prefixed with NEXT_PUBLIC_ is browser-exposed.
3. **No implicit environment detection.** Use a validated application environment value; do not infer Production from a domain suffix.
4. **No production fallback.** Missing required configuration must fail startup or explicitly disable the affected capability.
5. **No shared credentials across environments.** Local, CI, Preview, Staging and Production use separate secrets and service resources.
6. **No broad secret injection.** Web, Worker and Migration runtimes receive only values they need.
7. **No configuration from user input.** Request bodies, query parameters, cookies and database rows cannot override process configuration.
8. **Validate at process boundaries.** Application code imports typed configuration, not raw process.env throughout the codebase.
9. **Fail closed for high-risk capabilities.** Payments, private storage, authentication and webhook processing must not silently use mock/default credentials in Production.
10. **Configuration changes are releases.** Review, deploy, verify and record their effect.
11. **Rotation is a procedure.** Changing a secret requires consumer rollout, overlap where supported, verification and revocation.
12. **No secrets in telemetry.** Validation errors may identify a missing variable name, never its value.
13. **Feature flags are not authorization.** A disabled feature must also be inaccessible through server routes and use cases.
14. **Evidence before claims.** A populated variable is not proof that a provider works; run a safe integration check.

## 3. Verified repository state versus target configuration

At the time of review on the documentation branch:

| Item | Verified state | Consequence |
|---|---|---|
| Application | Root-level Next.js app | Web config belongs to root app unless architecture changes |
| Package manager | package-lock.json | Use npm and npm ci |
| Next.js | 16.4.6 | Verify behavior against this pinned release |
| React | 19.3.0 | Keep React types/version aligned |
| TypeScript | ^5 in package manifest; strict true in tsconfig | Run typecheck using the lockfile-installed compiler |
| Environment template | .env.example not present | Add sanitized template during implementation |
| Environment schema | No central runtime environment contract verified | Create before connecting real providers |
| Prisma | Not in inspected package.json | Database variable consumers are target-only |
| Redis | Not in inspected package.json | Queue variables are target-only |
| Worker | No worker package/service verified | Worker environment schema is future work |
| Razorpay SDK | Not in inspected package.json | Provider variables are not active yet |
| SMS/email SDKs | Not verified in manifest | Provider-specific values remain pending |
| Object storage SDK | Not verified in manifest | Storage config remains pending |
| CI workflow | .github/workflows not found in inspected branch | CI secret scopes are future work |
| .gitignore | Ignores .env* | Local env files are ignored; preserve this protection |

This is a repository snapshot, not a permanent guarantee. Re-inspect package.json, lockfile, deployment settings and runtime consumers before implementing a variable.

## 4. Environment catalogue and semantics

Use an explicit application environment independent of NODE_ENV.

| Environment | APP_ENV | NODE_ENV | Purpose |
|---|---|---|---|
| Local development | local | development | Individual developer machine |
| Automated tests | test | test where supported by test runner; framework subprocesses may require their expected NODE_ENV | Isolated deterministic tests |
| Preview | preview | production | Protected pull request/review deployment |
| Staging | staging | production | Production-like release rehearsal |
| Production | production | production | Real customers and live integrations |

### 4.1 Why APP_ENV and NODE_ENV differ

Next.js and dependencies use NODE_ENV to select framework behavior. Preview and Staging are production-mode builds, so NODE_ENV should not be set to arbitrary values such as preview or staging.

APP_ENV describes Nestora's deployment purpose and selects provider mode, allowed origins, telemetry label, test-only capabilities and whether live payment features may be activated. It must be validated against the known set and must never be set by browser code.

### 4.2 Safe environment identity

Every process should be able to report non-secret metadata:
- APP_ENV;
- service name (web, worker, migration or test);
- deployment/release SHA where available;
- region;
- runtime version;
- configuration schema version.

Do not report secret values, connection strings or private hostnames from public health endpoints.

## 5. Configuration ownership and process boundaries

A variable belongs to a specific process. Do not create one giant shared environment file with every Production secret and load it into every runtime.

| Configuration | Web/API | Worker | Migration runner | CI/Test |
|---|---:|---:|---:|---:|
| Public app origin | Yes | Only for generated links | No | Test origin |
| Session verification keys | Yes | Only if worker validates sessions | No | Test-only keys |
| Runtime database URL | Yes | Yes | No | Isolated test DB |
| Direct migration URL | No | No | Yes | Disposable migration DB |
| Redis/queue URL | Only when web needs dispatch | Yes | No | Isolated Redis |
| Payment API secret | Payment routes only | Payment jobs only | No | Sandbox/fake only |
| Webhook secret | Webhook handler | Only if worker verifies event | No | Test secret |
| SMS/email API key | Prefer delivery worker | Yes | No | Fake/sandbox |
| Object storage credentials | Required web adapter paths | Scan/transform adapter | No | Dedicated test bucket/fake |
| Encryption/KMS credential | Specific encrypt/decrypt users | Specific job types | Usually no | Test key |
| Telemetry credential | Web telemetry | Worker telemetry | Only if needed | CI project only if approved |

This table expresses least-privilege intent. Verify actual consumers from imports, adapter composition and deployment settings.

Prefer distinct typed entry points:
- webEnv for Next.js server runtime;
- workerEnv for background worker;
- migrationEnv for schema job;
- testEnv for deterministic test harnesses;
- publicEnv for values intentionally allowed in browser bundles.

A worker must not import the web environment module. A migration job must not receive payment or storage credentials.

## 6. Naming and classification conventions

### 6.1 Naming

- Use UPPER_SNAKE_CASE for environment variable names.
- Use descriptive prefixes only when a family is genuinely related.
- Do not encode environment name in the variable itself; environment scope belongs in the secret manager/deployment environment.
- Avoid aliases for the same value unless a provider adapter requires them.
- Choose one canonical name and migrate old names atomically.
- Do not accept multiple names for the same secret indefinitely.

### 6.2 Classification

| Class | Meaning | Examples |
|---|---|---|
| Public | Intentionally safe for browser exposure | NEXT_PUBLIC_APP_URL only if client code truly needs it |
| Configuration | Not secret, but integrity-sensitive | APP_ENV, APP_BASE_URL, storage region, provider mode |
| Secret | Confidential credential | DATABASE_URL, REDIS_QUEUE_PRODUCER_URL, REDIS_QUEUE_WORKER_URL, REDIS_QUEUE_EVENTS_URL, REDIS_REALTIME_PUBLISH_URL, REDIS_REALTIME_SUBSCRIBE_URL, provider API secret |
| High-impact secret | Can compromise accounts, money, encryption or infrastructure | SESSION_HASH_KEY, migration URL, KMS key, live payment secret |

Classify a DSN by its actual contents and provider semantics, not by its variable name.

## 7. Canonical variable registry

The names below are the target contract. Variables are required only when the capability is enabled and the runtime consumes them. Do not add every row to every environment by default.

### 7.1 Core application identity

| Variable | Meaning | Consumers | Classification | Policy |
|---|---|---|---|---|
| APP_ENV | local/test/preview/staging/production | All runtimes | Configuration | Required; validated enum |
| APP_BASE_URL | Canonical absolute app origin | Web, worker for links | Configuration | Required in deployed environments; HTTPS outside local |
| APP_DISPLAY_NAME | Display label | Web/messages if needed | Configuration | Optional reviewed default |
| APP_TIME_ZONE | IANA business/display timezone | Web/worker | Configuration | Asia/Kolkata only where domain policy permits |
| APP_RELEASE_SHA | Deployed source identity | Web/worker/release | Configuration | Injected by deployment pipeline |
| APP_REGION | Runtime/provider region label | Web/worker | Configuration | Required in deployment inventory |
| NODE_ENV | Framework runtime mode | Next.js/Node | Framework variable | Managed by framework; never preview/staging |
| LOG_LEVEL | debug/info/warn/error | Server/worker | Configuration | Validated, no production debug default |
| PORT | Listener port where applicable | Worker/Node host | Configuration | Platform-provided or safe local default |

APP_TIME_ZONE does not replace timezone-aware domain handling. Store instants correctly and use explicit timezone rules for local schedules.

### 7.2 URL, origin, cookie and CORS configuration

| Variable | Meaning | Consumers | Classification | Policy |
|---|---|---|---|---|
| AUTH_TRUSTED_ORIGINS | Explicit trusted browser origins | Web/API | Configuration | Required for cookie mutation security |
| CORS_ALLOWED_ORIGINS | Origins allowed for cross-origin requests, if needed | API | Configuration | Default deny; never wildcard with credentials |
| AUTH_COOKIE_NAME | Session cookie name | Web/API | Configuration | Coordinate any rename |
| AUTH_COOKIE_DOMAIN | Cookie domain for approved subdomain sharing | Web/API | Configuration | Prefer host-only; omit unless needed |
| AUTH_COOKIE_SECURE | Secure cookie behavior | Production web | Configuration | Must be true for deployed HTTPS |
| AUTH_COOKIE_SAME_SITE | Approved SameSite policy | Web/API | Configuration | Enum aligned with CSRF/auth flow |
| AUTH_COOKIE_PATH | Cookie path | Web/API | Configuration | Explicitly reviewed |
| APP_BASE_URL | Canonical origin for links and callbacks | Web/worker | Configuration | Never derive from untrusted Host header |

Do not construct password-reset, verification or payment links from arbitrary inbound Host/Forwarded headers. Use a validated configured origin.

### 7.3 Database and Prisma

| Variable | Meaning | Consumers | Classification | Policy |
|---|---|---|---|---|
| DATABASE_URL | Runtime PostgreSQL connection | Web/worker | Secret | Least-privilege user; pooled endpoint where recommended |
| DIRECT_DATABASE_URL | Direct schema/migration connection | Migration runner only | High-impact secret | Never inject into web/worker |
| DATABASE_POOL_MAX | Pool cap if supported by selected driver | Web/worker | Configuration | Numeric bounded value |
| DATABASE_CONNECT_TIMEOUT_MS | Connection acquisition timeout | Web/worker | Configuration | Positive bounded integer |
| DATABASE_STATEMENT_TIMEOUT_MS | Query timeout where supported | Web/worker | Configuration | Positive bounded integer |
| DATABASE_SSL_MODE | Provider-supported TLS mode | Web/worker/migration | Configuration | Enforce provider TLS verification |
| DATABASE_APPLICATION_NAME | DB connection identity | Web/worker/migration | Configuration | Service/environment, no customer data |

Do not assume every Prisma version/driver supports identical connection parameters. Confirm the selected Prisma major, driver adapter and database provider. Do not append provider-specific parameters without a tested contract.

Runtime and migration credentials must be distinct. The application user must not be a superuser or schema owner.

### 7.4 Redis and worker

| Variable | Meaning | Consumers | Classification | Policy |
|---|---|---|---|---|
| REDIS_QUEUE_PRODUCER_URL | BullMQ producer connection | Outbox dispatcher / scheduler publisher | Secret | Producer ACL; fail promptly during Redis outage |
| REDIS_QUEUE_WORKER_URL | BullMQ worker connection | Separate worker runtime | Secret | Worker ACL; reconnect and resume safely |
| REDIS_QUEUE_EVENTS_URL | BullMQ QueueEvents reader | Worker operations / queue monitoring | Secret | Dedicated event-reader ACL/connection |
| REDIS_REALTIME_PUBLISH_URL | Notification invalidation publisher | Notification worker after notification commit | Secret | Publish-only ACL where supported |
| REDIS_REALTIME_SUBSCRIBE_URL | Realtime notification subscriber | Web SSE Route Handler runtime | Secret | Subscribe-only ACL where supported |
| BULLMQ_PREFIX | BullMQ key namespace prefix | Dispatcher / worker / QueueEvents | Configuration | Maps to BullMQ `prefix`; never use ioredis `keyPrefix` |
| QUEUE_NAME_PREFIX | Environment-specific logical queue-name prefix | Dispatcher / worker | Configuration | Never shared across Preview/Staging/Production |
| WORKER_CONCURRENCY | Worker concurrency limit | Worker | Configuration | Positive bounded value |
| WORKER_SHUTDOWN_TIMEOUT_MS | Graceful shutdown window | Worker | Configuration | Positive bounded duration |
| WORKER_HEARTBEAT_INTERVAL_MS | Heartbeat cadence | Worker | Configuration | Positive bounded duration |
| OUTBOX_POLL_INTERVAL_MS | Durable outbox dispatch interval | Dispatcher/worker | Configuration | Positive bounded duration |
| JOB_MAX_ATTEMPTS | Default retry cap where policy permits | Worker | Configuration | Domain job policy can override |
| JOB_LEASE_DURATION_MS | Worker lease period | Worker | Configuration | Aligned with renewal/execution model |

The same managed Redis endpoint may serve queue and Pub/Sub roles only with separate credentials/ACLs and dedicated client connections. Separate URLs may point to the same host but must not reuse a broad shared credential. Redis Pub/Sub channel names must include the APP_ENV-derived environment prefix because logical Redis database numbers do not isolate Pub/Sub. Queue names and concurrency are not security boundaries. Validate payloads, enforce idempotency and keep durable PostgreSQL state authoritative.

### 7.5 Authentication and cryptographic keys

| Variable | Meaning | Consumers | Classification | Policy |
|---|---|---|---|---|
| SESSION_HASH_KEY | Key for session verifier hashing if selected | Web/API | High-impact secret | Random high entropy; version/rotation plan |
| OTP_HASH_KEY | Key for OTP verifier protection if HMAC selected | Web/worker as needed | High-impact secret | Separate from session key |
| CSRF_SECRET | Secret only if selected CSRF design needs one | Web/API | High-impact secret | Separate purpose |
| DATA_ENCRYPTION_KEY or KMS reference | Application encryption key/reference if approved | Specific web/worker | High-impact secret | Prefer managed KMS and versioning |
| MFA_ENCRYPTION_KEY or KMS reference | MFA/recovery secret protection if required | Web/platform admin | High-impact secret | Never reuse session key |

This registry does not force a cryptographic design. AUTHENTICATION.md and SECURITY.md own the final decision. Do not generate keys from human passwords, reuse one key across purposes or place keys in NEXT_PUBLIC variables.

Rotation differs by key type:
- session key: account for existing session verification and possible forced revocation;
- OTP key: account for active challenge expiry and key version;
- data encryption key: preserve decryptability or re-encrypt with verified key versions;
- webhook secret: coordinate endpoint/provider overlap, then revoke old secret;
- API credentials: verify every web/worker consumer before revocation.

### 7.6 Razorpay and payment provider configuration

| Variable | Meaning | Consumers | Classification | Policy |
|---|---|---|---|---|
| PAYMENT_PROVIDER | Approved adapter selection, e.g. razorpay | Web/worker | Configuration | Enum |
| PAYMENT_MODE | sandbox/live | Web/worker | Configuration | Live only in Production after release gate |
| RAZORPAY_KEY_ID | Provider key identifier; browser only if hosted checkout requires | Payment server | Configuration/public-by-provider | Follow provider guidance; not proof of payment |
| RAZORPAY_KEY_SECRET | Provider API authentication secret | Payment server/worker | Secret | Never browser |
| RAZORPAY_WEBHOOK_SECRET | Webhook signature secret | Webhook handler | High-impact secret | Distinct per endpoint/environment |
| PAYMENT_RETURN_URL | Approved callback/return URL if required | Web/server | Configuration | Exact allow-listed origin/path |
| PAYMENT_FEATURE_ENABLED | Switch for new online attempts | Web/API | Configuration | False until live gates pass |
| PAYMENT_RECONCILIATION_ENABLED | Worker reconciliation capability | Worker | Configuration | Does not silently disable webhook intake |
| PAYMENT_PROVIDER_ACCOUNT_ID | Provider account/merchant identity if required | Web/worker | Configuration | Validate environment/account |

Live payment activation requires the separate release gate and Finance/Engineering sign-off in PRODUCTION-READINESS-CHECKLIST.md.

The payment switch must stop new attempts without deleting, cancelling unsafely or hiding existing unknown operations. Required reconciliation and webhook recovery must remain available.

### 7.7 SMS, OTP and email

| Variable | Meaning | Consumers | Classification | Policy |
|---|---|---|---|---|
| SMS_PROVIDER | Approved SMS adapter | Composition | Configuration | Enum |
| SMS_PROVIDER_API_KEY | SMS credentials | Delivery worker | Secret | Separate per environment |
| SMS_SENDER_ID | Approved sender identity | Delivery worker | Configuration | Provider/country approved |
| SMS_TEMPLATE_REGISTRATION_ID | Provider OTP template identifier | Delivery worker | Configuration | Required when flow enabled |
| SMS_TEMPLATE_LOGIN_ID | Login/recovery template identifier if separate | Delivery worker | Configuration | Required when flow enabled |
| EMAIL_PROVIDER | Approved email adapter | Composition | Configuration | Enum |
| EMAIL_PROVIDER_API_KEY | Email credentials | Delivery worker | Secret | Separate per environment |
| EMAIL_FROM | Approved sender address | Delivery worker | Configuration | Validate sender/domain |
| EMAIL_REPLY_TO | Support/reply address | Delivery worker | Configuration | Allow-listed |
| PUBLIC_SUPPORT_URL | Customer support link | Web/worker | Configuration | HTTPS in deployed environments |

OTP provider acceptance does not prove delivery or verification. Challenge state, expiry, resend and purpose live in the authoritative verification system. Provider timeouts must preserve ambiguous delivery state as described in VERIFICATION-FLOWS.md.

### 7.8 Object storage

| Variable | Meaning | Consumers | Classification | Policy |
|---|---|---|---|---|
| STORAGE_PROVIDER | Approved S3-compatible adapter | Web/worker | Configuration | Enum |
| STORAGE_ENDPOINT | Provider endpoint | Web/worker | Configuration | HTTPS in deployed environments |
| STORAGE_REGION | Bucket/service region | Web/worker | Configuration | Match provider |
| STORAGE_BUCKET_PRIVATE | Private/quarantine/source bucket | Web/worker | Configuration | Required for private uploads |
| STORAGE_BUCKET_PUBLIC_MEDIA | Approved public derivative bucket if separate | Publisher/CDN | Configuration | Never store private documents |
| STORAGE_ACCESS_KEY_ID | Storage access ID | Storage adapters | Secret/configuration | Scoped credentials |
| STORAGE_SECRET_ACCESS_KEY | Storage secret | Storage adapters | High-impact secret | Separate worker scopes where possible |
| STORAGE_SIGNED_URL_TTL_SECONDS | Signed URL lifetime | Web | Configuration | Positive, policy-bounded |
| STORAGE_UPLOAD_MAX_BYTES | Upload size cap | Web/worker | Configuration | Positive bounded integer |
| STORAGE_PUBLIC_MEDIA_BASE_URL | CDN/public derivative origin | Web | Configuration | Only if public derivatives are enabled |

A signed URL is a bearer capability. Authorize the resource before generating it. No client-controlled bucket, key or TTL may override server policy. FILE-STORAGE.md owns the upload, scan, download and publication lifecycle.

### 7.9 Observability and diagnostics

| Variable | Meaning | Consumers | Classification | Policy |
|---|---|---|---|---|
| SENTRY_DSN | Error reporting destination | Web/worker | Configuration; inspect semantics | Separate environment projects |
| OTEL_EXPORTER_OTLP_ENDPOINT | Telemetry collector endpoint | Web/worker | Configuration | TLS in deployed environments |
| OTEL_EXPORTER_OTLP_HEADERS | Collector auth headers | Web/worker | Secret | Never log |
| OTEL_SERVICE_NAME | Service identity | All runtimes | Configuration | Distinguish web/worker/migration |
| OTEL_RESOURCE_ATTRIBUTES | Safe deployment metadata | All runtimes | Configuration | No PII/high-cardinality IDs |
| TELEMETRY_ENABLED | Telemetry capability switch | Web/worker | Configuration | Alert on unexpected telemetry silence |

Never add OTP, cookie, identity document, payment payload or signed URL to trace attributes. OBSERVABILITY.md and MONITORING-AND-ALERTING.md define redaction/monitoring.

### 7.10 Rate limits and optional external integrations

If implemented, use typed config for route-family rate windows/quotas, trusted proxy/IP extraction, callback/redirect allow-lists, geocoding/map provider keys, CAPTCHA public/site key and private verification key, and OAuth client IDs/secrets/callbacks.

Do not add vague variables such as ALLOWED_URLS or TRUST_ALL_PROXIES without precise semantics. OTP, payment, webhook and public-search limits have separate threat models.

## 8. Browser-public versus server-only variables

### 8.1 NEXT_PUBLIC rule

Any Next.js variable with the NEXT_PUBLIC_ prefix may be inlined into browser JavaScript at build time. Treat it as permanently public:
- it cannot contain credentials, secrets, private URLs or sensitive internal identifiers;
- changing a deployment's server environment later may not rewrite a previously built browser bundle;
- values that differ by environment must be correct for the artifact being built, or supplied through a carefully designed runtime-public config endpoint.

Do not use NEXT_PUBLIC_ merely to make a variable easier to import.

### 8.2 Explicit public configuration

Prefer a small allow-listed object:

~~~ts
export type PublicRuntimeConfig = {
  appName: string;
  appBaseUrl: string;
  supportUrl: string | null;
};

export function getPublicRuntimeConfig(): PublicRuntimeConfig {
  return {
    appName: validatedAppConfig.appName,
    appBaseUrl: validatedAppConfig.appBaseUrl,
    supportUrl: validatedAppConfig.supportUrl
  };
}
~~~

Only values safe for all visitors belong here. Never spread process.env into page props or public JSON.

### 8.3 Module boundaries

- Server environment modules should use a server-only marker where supported.
- Client components import only explicit public config.
- Do not export a server environment object from a module that can enter the browser graph.
- Do not dynamically expose arbitrary env values to the client.
- Add a build/test check that scans browser bundles for seeded test-secret values.

## 9. Typed environment validation architecture

Validate once at each process boundary and return a typed immutable object.

Target layout (adapt to FOLDER-STRUCTURE.md):

~~~text
src/
  config/
    app-env.ts
    web-env.ts
    public-env.ts
    worker-env.ts
    migration-env.ts
    env-errors.ts
~~~

If the project adopts a packages/ workspace, place these modules under the corresponding app/infrastructure package while preserving process boundaries.

### 9.1 Zod schema pattern

When Zod is installed and its version is pinned:

~~~ts
import "server-only";
import { z } from "zod";

const baseEnvSchema = z.object({
  APP_ENV: z.enum([
    "local",
    "test",
    "preview",
    "staging",
    "production"
  ]),
  APP_BASE_URL: z.string().url(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info")
});

const parsed = baseEnvSchema.safeParse(process.env);

if (!parsed.success) {
  const invalidNames = parsed.error.issues
    .map((issue) => issue.path.join("."))
    .join(", ");

  throw new Error(
    "Invalid server environment configuration. Check: " + invalidNames
  );
}

export const appEnv = Object.freeze(parsed.data);
~~~

This validates a shared subset only. Each runtime extends the schema for exactly the variables it consumes. Do not print failed values or raw process.env.

### 9.2 Separate schemas per runtime

~~~ts
const webEnvSchema = baseEnvSchema.extend({
  DATABASE_URL: z.string().min(1),
  SESSION_HASH_KEY: z.string().min(32),
  AUTH_TRUSTED_ORIGINS: z.string().min(1),
  REDIS_REALTIME_SUBSCRIBE_URL: z.string().min(1).optional()
});

const workerEnvSchema = baseEnvSchema.extend({
  DATABASE_URL: z.string().min(1),
  REDIS_QUEUE_PRODUCER_URL: z.string().min(1),
  REDIS_QUEUE_WORKER_URL: z.string().min(1),
  REDIS_QUEUE_EVENTS_URL: z.string().min(1),
  REDIS_REALTIME_PUBLISH_URL: z.string().min(1),
  OTEL_SERVICE_NAME: z.literal("nestora-worker")
});

const migrationEnvSchema = z.object({
  APP_ENV: z.enum(["test", "staging", "production"]),
  DIRECT_DATABASE_URL: z.string().min(1),
  MIGRATION_RELEASE_SHA: z.string().min(7)
});
~~~

A minimum string length does not prove a cryptographic key is strong or properly generated. Validate format/encoding and enforce generation/rotation procedures separately.

### 9.3 Validation rules

- Parse at process startup, not on every request.
- Do not dynamically read process.env from domain/business functions.
- Export readonly typed values.
- Do not provide Production defaults for secrets or infrastructure endpoints.
- Defaults are acceptable only for low-risk local behavior with explicit environment conditions.
- Reject unknown environment/provider/mode values.
- Validate absolute URLs, HTTPS requirements and host/origin rules.
- Validate numeric settings as safe integers with min/max bounds.
- Parse origin lists and reject malformed entries.
- Treat empty strings as missing for required secrets.
- Do not use one generic optional schema that silently drops a runtime's required fields.
- Avoid one global env object that exposes every secret to all modules.

### 9.4 Conditional configuration

A capability's configuration must be internally consistent. Example payment schema:

~~~ts
const paymentConfigSchema = z.discriminatedUnion("PAYMENT_FEATURE_ENABLED", [
  z.object({
    PAYMENT_FEATURE_ENABLED: z.literal(false),
    PAYMENT_MODE: z.enum(["sandbox", "live"]).optional()
  }),
  z.object({
    PAYMENT_FEATURE_ENABLED: z.literal(true),
    PAYMENT_PROVIDER: z.literal("razorpay"),
    PAYMENT_MODE: z.enum(["sandbox", "live"]),
    RAZORPAY_KEY_ID: z.string().min(1),
    RAZORPAY_KEY_SECRET: z.string().min(1),
    RAZORPAY_WEBHOOK_SECRET: z.string().min(1)
  })
]);
~~~

The Production validation layer must additionally enforce that live mode is allowed only when APP_ENV=production and the separate payment release gate has been approved. A boolean cannot bypass server-side permission checks.

## 10. URL and origin validation

At startup:
- parse APP_BASE_URL as an absolute URL;
- require HTTPS in Preview, Staging and Production;
- permit exact local loopback/http exceptions only in local development;
- normalize and validate AUTH_TRUSTED_ORIGINS and CORS_ALLOWED_ORIGINS;
- reject wildcard origins when credentials are used;
- reject path/query/hash where an origin-only value is expected;
- validate callback/redirect URLs against the exact allow-list;
- ensure payment return URLs match the configured environment domain;
- do not derive trusted origin from arbitrary Host or Forwarded headers.

Do not confuse an origin with a full URL. An origin consists of scheme, host and optional port. A callback URL may include a path but still must use an approved origin/path contract.

## 11. Environment matrix and isolation rules

### 11.1 Resource mapping

| Resource | Local | CI/Test | Preview | Staging | Production |
|---|---|---|---|---|---|
| PostgreSQL | Local/disposable | Ephemeral DB | Isolated non-prod DB | Dedicated staging DB | Dedicated production DB |
| Redis | Local instance/container | Ephemeral Redis | Isolated Preview Redis | Staging Redis | Production Redis |
| Storage | Local fake/test bucket | Per-run prefix/bucket | Preview-only private bucket | Staging bucket | Production bucket |
| Payment | Fake/sandbox | Fake only | Sandbox | Sandbox | Live only after gate |
| SMS/OTP | Fake/local sink | Fake only | Sandbox/test destinations | Sandbox/test destinations | Approved live provider |
| Email | Local sink/fake | Fake only | Test inbox/sandbox | Staging sender/sink | Approved sender |
| Session/OTP keys | Local random | Per-run random | Preview-specific | Staging-specific | Production-managed |
| Encryption keys | Local dev key | Test key | Preview key | Staging key | Production KMS/key |
| Telemetry | Local/disabled | CI project or none | Preview project | Staging project | Production project |
| Domain/origins | Localhost | Test origin | Protected Preview | Staging host | Production host |

### 11.2 Prohibited connections

- Preview must never use Production DATABASE_URL, Redis, storage credentials, session keys or provider secrets.
- Staging must not use Production customer data or live payment credentials by default.
- CI tests must never receive Production secrets.
- Forked pull request workflows must not receive repository/deployment secrets.
- Local scripts must not silently load Production connection strings.
- Production must not use fake/test adapters as an unnoticed fallback.
- An environment prefix is not isolation if the credential can access all resources.

### 11.3 Per-preview strategy

Prefer an ephemeral database, bucket/prefix and Redis namespace per Preview, or a carefully isolated shared non-production service with strict namespace and cleanup. Preview cleanup must delete only Preview-owned data and never affect Staging.

Do not share signed URL signing keys, session hashing keys or webhook secrets across Preview deployments.

## 12. Local developer configuration

### 12.1 Files and loading behavior

Use local-only ignored files such as:
- .env.local for developer web-server configuration;
- .env.test.local only if the test tool explicitly loads it and it contains test-only values;
- a separate worker-local env file only if the worker runner has an explicit loader and its own schema.

The exact file-loading convention must match Next.js and the chosen worker runner. Do not assume Next.js automatically loads a separate worker's environment file.

### 12.2 Local setup sequence

1. Install dependencies with npm ci.
2. Copy the sanitized .env.example after it is added.
3. Fill only local database/Redis/storage/provider-fake values.
4. Start local dependencies or use approved test adapters.
5. Run environment schema validation.
6. Run typecheck, lint and relevant tests.
7. Start Next.js with npm run dev.
8. Verify local process labels and safe health output.

Local setup must work without live provider credentials. Provide fakes or sandbox adapters for payment, SMS/email, storage and webhooks.

### 12.3 Local secret policy

- Never ask a developer to copy Production secrets locally.
- Do not commit .env.local, .env.test.local or worker-specific secret files.
- Use separate local session/OTP keys per developer.
- Use synthetic users, phones, emails, property data and payment references.
- Avoid importing real tenant/owner documents into local machines.

## 13. CI and automated test configuration

CI variables are scoped to the workflow/job that needs them.

### 13.1 CI defaults

- APP_ENV=test.
- Test-only session, OTP and encryption keys generated for the run or loaded from non-production secret storage.
- Ephemeral PostgreSQL and Redis services for tests that need them.
- Fake payment/SMS/email/storage adapters by default.
- No Production provider keys.
- No customer personal data.
- Telemetry disabled or sent to a dedicated CI project when useful.

### 13.2 Pull request trust

- Do not expose deployment secrets to untrusted fork PR code.
- Do not run PR code with Production deployment credentials.
- Avoid printing environment variables for debugging.
- Limit job permissions and token scopes.
- Use protected environments for release jobs.
- Test migrations against disposable databases, not shared Staging/Production.

### 13.3 Test isolation

Each parallel test worker/run needs unique database namespace, test identity, provider references, object prefix and idempotency keys. Teardown deletes only resources owned by that test run. See TESTING.md.

## 14. Preview configuration

Preview is a review environment, not a route to Production.

Required target:
- APP_ENV=preview and NODE_ENV=production;
- protected Vercel Preview deployment;
- dedicated non-production database and Redis;
- Preview-only storage bucket/prefix and credentials;
- sandbox/fake payment provider;
- SMS/email sink or allow-listed test recipients;
- distinct session/OTP/CSRF/encryption secrets;
- Preview-specific allowed origins and callback URLs;
- separate telemetry project/environment labels;
- no production customer data by default;
- restricted test/admin access.

Preview capability policy:
- disable live payments;
- disable live customer messaging;
- restrict privileged platform features;
- disable public indexing or protect access;
- prevent exports from reaching arbitrary destinations;
- enable only test user flows.

If Preview deployments share a Staging backend, enforce separate identities/namespaces and safe cleanup. A protected frontend alone does not protect its API or backing services.

## 15. Staging configuration

Staging approximates Production behavior without using Production credentials or customer data.

Required target:
- APP_ENV=staging and NODE_ENV=production;
- separate PostgreSQL, Redis and storage;
- staging-only session, OTP and encryption keys;
- Razorpay sandbox credentials and dedicated webhook endpoint/secret;
- SMS/email sandbox or controlled test destinations;
- isolated telemetry and alert routes;
- production-like DB extensions, pooling and migration workflow;
- protected access and synthetic data;
- safe deployment approval and smoke tests.

Staging may receive anonymized/minimized data only under a documented approval and masking process. Never copy raw identity documents, session records, tokens or payment data for convenience.

## 16. Production configuration

Production values come from approved secret/configuration managers and protected environment scopes.

Required controls:
- APP_ENV=production and NODE_ENV=production;
- canonical HTTPS APP_BASE_URL and trusted origins;
- private PostgreSQL/Redis endpoints with TLS and authentication;
- least-privilege runtime DB and worker identities;
- direct migration URL only in the migration job;
- session/OTP/CSRF and encryption keys from approved key management;
- live payment credentials only after the payment launch gate;
- live webhook secret for the exact Production endpoint;
- private object storage by default;
- approved SMS/email sender and recipient rules;
- Production telemetry project and paging routes;
- backup/restore and incident procedures active;
- explicit feature capabilities and safe rollback controls.

No Production secret may be stored in README, .env.example, code comments, PR description, issue or chat transcript.

## 17. Feature flags and capability configuration

Feature flags are configuration controls, not authorization grants.

Flags may disable online payment initiation, marketplace publication, invitations, bulk export or a risky integration rollout.

Rules:
1. Define a finite typed flag registry.
2. Use explicit environment defaults.
3. Keep high-risk features disabled until their release gate passes.
4. Validate who may change a flag and audit Production changes.
5. Do not expose internal rollout cohorts or security flags in public config.
6. Server-side use cases enforce flags; hiding UI is insufficient.
7. Existing pending financial operations remain visible/recoverable when new payment attempts are disabled.
8. A flag never bypasses tenant authorization or database constraints.
9. Record owner, purpose, rollout plan and removal date for temporary flags.
10. Remove stale flags after rollout.

Typed feature registry example:

~~~ts
export const featureFlagNames = [
  "onlinePayments",
  "marketplacePublishing",
  "bulkExports"
] as const;

export type FeatureFlag = (typeof featureFlagNames)[number];

export type FeatureFlagConfig = Readonly<
  Record<FeatureFlag, boolean>
>;
~~~

A feature-management service is acceptable only with explicit access control, audit and server-side evaluation.

## 18. Secret generation, storage and access

### 18.1 Generation

- Use a cryptographically secure random generator or managed KMS/secret service.
- Generate independent keys for each purpose and environment.
- Use sufficient entropy for the cryptographic role and record encoding/format.
- Do not derive Production secrets from project names, dates, usernames or human passwords.
- Never use a predictable sample value from documentation.

### 18.2 Storage

Preferred order:
1. Managed secret manager/workload identity where supported.
2. Protected Vercel environment variables for web runtime.
3. Protected GitHub Actions environment secrets for release steps.
4. Local ignored env file only for developer/test values.

Never store secrets in repository variables exposed to untrusted workflows or in build logs/artifacts.

### 18.3 Access

Use separate access scopes for web runtime, worker runtime, migration/release job, security/incident responder and human local developer.

Developers should not need Production secret read access for routine work. Grant temporary Production access only for an approved operational task, with MFA, reason, audit and revocation.

### 18.4 Rotation inventory

Every secret inventory entry records:
- canonical variable/secret identifier;
- owning service and environment;
- purpose/classification;
- secret-manager reference, not value;
- authorized human/service principals;
- version/creation/rotation date;
- dependent deployments;
- rotation and rollback procedure;
- revocation status.

### 18.5 Rotation procedure

1. Create a new secret version/value.
2. Configure verifier/consumer for approved overlap if protocol supports it.
3. Deploy/restart each consumer.
4. Verify new operations use the new version.
5. Confirm no consumer still relies on the old value.
6. Revoke the old value.
7. Inspect access evidence and close the rotation record.

For suspected compromise, prioritize containment/revocation; do not wait for the normal overlap period. Follow SECURITY.md and INCIDENT-RUNBOOKS.md.

Do not rotate session, OTP, encryption, webhook and API secrets with one generic procedure. Their migration/recovery semantics differ.

## 19. Runtime validation and safe failure behavior

### 19.1 Fail startup for unsafe conditions

The process must fail startup when required configuration is missing or invalid, for example:
- DATABASE_URL missing in a web/worker runtime that requires DB access;
- Any required role-specific Redis URL missing for an enabled queue, QueueEvents, or realtime notification capability;
- SESSION_HASH_KEY missing when session verification is enabled;
- webhook secret missing when provider webhook endpoint is enabled;
- deployed HTTPS/origin policy invalid;
- provider mode or capability combination impossible;
- numeric limits/timeouts/concurrency malformed or out of bounds;
- private storage credentials missing when file operations are enabled.

### 19.2 Safe degradation

Degrade only when the capability is optional and safe behavior is defined:
- payment initiation disabled: existing status/reconciliation remains available as required;
- email provider unavailable: durable notification stays pending/retryable;
- optional public media derivative unavailable: listing may show approved placeholder without exposing private source;
- telemetry export unavailable: application continues while alternate alerting is used, unless telemetry is itself a mandatory compliance control;
- non-critical worker queue unavailable: preserve durable outbox and report backlog; do not drop work.

Never substitute fake payments, fake authentication, public storage, permissive CORS or development secrets in Production.

### 19.3 Error messages

A startup error may say "Missing required configuration: DATABASE_URL". It must not print connection strings, credentials, key contents, parsed URL credentials or complete process.env.

## 20. Configuration testing

Test the configuration schema itself.

### Unit tests
- valid Local/Preview/Staging/Production combinations parse;
- unsupported APP_ENV is rejected;
- required missing variable is rejected;
- empty required secret is rejected;
- invalid URL or non-HTTPS deployed origin is rejected;
- wildcard CORS with credentialed cookie auth is rejected;
- invalid numeric timeout/concurrency is rejected;
- live payment mode outside Production is rejected;
- live payments enabled without all provider credentials is rejected;
- worker schema does not require migration-only URL;
- web schema does not require worker-only Redis unless web uses it;
- public config cannot contain secret keys;
- malformed origin list is rejected.

### Integration/deployment tests
- Preview connects only to Preview DB/Redis/storage;
- Staging uses sandbox payment and isolated messaging;
- Production web runtime cannot read migration credentials;
- Worker receives only necessary provider/storage/service keys;
- CI/fork PR cannot access Production secret scopes;
- environment variable changes trigger correct consumer redeployment;
- browser bundle contains no seeded secret fixtures;
- missing required Production variable blocks rollout before traffic promotion;
- rotation reaches all consumers and old key is revoked;
- payment disable flag blocks new attempts but preserves existing unknown operations.

Use synthetic test secrets. Never echo real secret values in failed assertions or snapshots.

## 21. Operational procedures

### 21.1 Add a variable

1. Identify consuming process and purpose.
2. Assign classification.
3. Choose one canonical name and exact type/format.
4. Update this registry.
5. Add it to the narrow process-specific schema.
6. Add safe placeholder/comment to .env.example when that file is created.
7. Add value to the correct environment/secret manager.
8. Add validation and safe failure behavior.
9. Add schema/consumer tests.
10. Update deployment/provider/security/runbook documents if behavior changes.
11. Deploy and verify the exact consumer.
12. Record owner/access metadata for secrets.

### 21.2 Change a variable

Treat a rename, URL/region change, provider account change, cookie name change or key algorithm change as a compatibility change:
- inventory every consumer;
- deploy compatible readers before producers where relevant;
- use temporary dual-read only with a removal date;
- verify old configuration is unused;
- remove obsolete secret access and values.

### 21.3 Roll back configuration

Rollback only to a previously valid and secure configuration. Never restore a known-compromised secret or point Preview/Staging at Production. If rollback crosses cookie/key/provider/database versions, use the relevant rotation/recovery runbook instead of blind environment restoration.

### 21.4 Environment drift

Periodically compare expected variable names, scopes and secret versions with each deployment. Do not retrieve or expose raw values. Use metadata, version identifiers and provider configuration state.

Alert on:
- unexpected missing/extra variable names;
- secret version not rolled out to a required consumer;
- Preview/Production resource reference mismatch;
- live payment key in non-production;
- Production using sandbox credentials;
- unapproved origin/callback URL;
- unexpected debug logging in Production.

## 22. Safe .env.example contract

When implemented, the committed .env.example contains variable names, purpose comments, safe local-only placeholders and an explicit warning that placeholders are not deployable credentials.

Example shape:

~~~dotenv
# Local Nestora web application. Local-only placeholders.
APP_ENV=local
APP_BASE_URL=http://localhost:3000
LOG_LEVEL=debug

# Configure a local/disposable database before enabling database-backed routes.
DATABASE_URL=

# Configure role-specific local Redis credentials only when the related capability is implemented.
REDIS_QUEUE_PRODUCER_URL=
REDIS_QUEUE_WORKER_URL=
REDIS_QUEUE_EVENTS_URL=
REDIS_REALTIME_PUBLISH_URL=
REDIS_REALTIME_SUBSCRIBE_URL=

# Never paste Production or live provider secrets here.
PAYMENT_FEATURE_ENABLED=false
PAYMENT_MODE=sandbox
~~~

This is a teaching excerpt, not a complete or committed .env.example. Required local schema behavior must define whether empty values are rejected or optional when a capability is disabled.

The repository .gitignore already ignores .env*. Preserve that rule. If .env.example is committed, add a narrow exception such as !.env.example and verify ignore behavior. Do not unignore all environment files.

## 23. Configuration change and release checklist

- [ ] Purpose and owner documented.
- [ ] Consuming process identified.
- [ ] Classification assigned.
- [ ] Variable added to correct typed schema.
- [ ] Required/optional and feature-conditional behavior explicit.
- [ ] Value stored in correct environment scope.
- [ ] Preview/Staging/Production isolation rechecked.
- [ ] No secret reaches browser bundle, source, logs or artifacts.
- [ ] Provider account/mode/origin aligns with environment.
- [ ] Consumer restart/redeploy requirement understood.
- [ ] Tests cover valid, invalid, missing and unsafe combinations.
- [ ] Rotation/rollback procedure exists where applicable.
- [ ] Docs, secret inventory and release evidence updated.
- [ ] Post-deploy smoke test verifies actual consumer.

## 24. Open decisions

| ID | Decision | Owner/input |
|---|---|---|
| ENV-OD-01 | Final config module/package location matching FOLDER-STRUCTURE.md | Architecture owner |
| ENV-OD-02 | Zod version and sharing across web/worker | Backend owner |
| ENV-OD-03 | APP_ENV and deployment metadata injection per host | DevOps/platform |
| ENV-OD-04 | PostgreSQL provider, Prisma major, pooled/direct connection contract | Database owner |
| ENV-OD-05 | Redis provider, TLS/ACL and queue namespace | Infrastructure |
| ENV-OD-06 | Session/OTP/CSRF key formats, versioning and rotation | Security/Auth |
| ENV-OD-07 | KMS/encryption provider and per-data-key policy | Security/Infrastructure |
| ENV-OD-08 | Razorpay account(s), mode, webhook endpoint and rotation | Payments/Finance |
| ENV-OD-09 | SMS provider, sender IDs and approved templates | Auth/Operations |
| ENV-OD-10 | Email provider, sender domain and delivery policy | Operations |
| ENV-OD-11 | Storage provider, bucket topology and signed URL policy | Storage/Security |
| ENV-OD-12 | Sentry/OTel platform, DSNs, authentication and retention | Observability owner |
| ENV-OD-13 | Per-Preview isolation and cleanup model | DevOps/Security |
| ENV-OD-14 | Runtime-public config endpoint versus build-time values | Frontend/Platform |
| ENV-OD-15 | Feature flag service versus typed server config for MVP | Product/Engineering |
| ENV-OD-16 | Secret manager/workload identity per hosting provider | Infrastructure |
| ENV-OD-17 | Local dependency and test-adapter approach | Engineering |

No example secret, URL or provider variable resolves these decisions by itself.

## 25. Implementation sequence

1. Approve APP_ENV semantics and environment naming.
2. Create server-only typed environment module and explicit public config.
3. Add sanitized .env.example exception to .gitignore and verify it is the only committed env file.
4. Add environment schema tests and a typecheck script.
5. Create local/test fake adapters so development does not require live secrets.
6. Select PostgreSQL/Prisma major and define web/worker/migration connection contracts.
7. Provision separate Preview/Staging/Production resources and scopes.
8. Add narrow web, worker and migration secret scopes.
9. Add provider-specific schemas as integrations are implemented.
10. Add conditional payment enablement and server-side live-mode gate.
11. Add startup diagnostics that list invalid variable names without exposing values.
12. Add configuration drift/secret rotation procedures and alerts.
13. Verify build artifacts and browser bundles for secret leakage.
14. Complete the Production readiness configuration gate before customer traffic or payments.

Do not install every integration SDK or provision all vendors as a documentation-only task. Add configuration alongside the actual feature adapter and prove it in an isolated environment.

## 26. AI and developer implementation instructions

- Inspect package.json, lockfile, tsconfig, runtime entry points and host configuration before adding variables.
- Use this registry as the naming source of truth; do not invent aliases.
- Add only variables consumed by the feature/process being implemented.
- Keep APP_ENV separate from NODE_ENV.
- Validate process.env at startup and export immutable, process-specific typed config.
- Treat external/untyped values as unknown until parsed.
- Never expose server env modules to Client Components.
- Never put secrets in NEXT_PUBLIC variables.
- Do not provide Production fallbacks, fake credentials or permissive origin defaults.
- Keep web, worker, migration, CI and Preview secret access separate.
- Use one credential per environment/service where possible.
- Make provider mode and feature capability conditions explicit.
- Never let a client flag or environment value replace authentication, authorization, business invariants or database constraints.
- Do not log process.env, secret values, credential-bearing URLs or provider auth headers.
- Add tests for missing, malformed, invalid-combination and environment-isolation cases.
- Keep .env* ignored; commit only the deliberately sanitized .env.example.
- Update this file and affected provider/deployment/security documents when configuration changes.
- Record implementation status honestly; a documented target variable is not proof of a deployed value.

**Definition of done:** Each process receives only the validated configuration it needs, every value belongs to the correct environment, secrets remain server-side and scoped, unsafe combinations fail before traffic is served, changes are tested and auditable, and no provider or feature is reported as configured without verification.
