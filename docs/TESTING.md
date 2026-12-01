# Nestora — Testing Strategy and Quality Engineering

**Status:** Target test architecture and release-quality contract  
**Product:** Nestora — India-first rental property management SaaS with integrated rental marketplace  
**Application:** Next.js App Router · React · TypeScript strict mode  
**Backend:** Modular monolith · Route Handlers · PostgreSQL · Prisma  
**Client/server state:** TanStack Query · React Hook Form + Zod · Redux Toolkit only where justified  
**Async processing:** PostgreSQL inbox/outbox · Redis-backed queue · separate TypeScript worker  
**Initial market:** India · INR · Asia/Kolkata  
**Related specifications:** PRD, IMPLEMENTATION-ROADMAP, ARCHITECTURE, FOLDER-STRUCTURE, FRONTEND-ARCHITECTURE, FRONTEND-STATE-MANAGEMENT, UI-ROUTES-AND-NAVIGATION, BUSINESS-RULES, STATE-MACHINES, DATABASE-SCHEMA, DATABASE-CONSTRAINTS, DATABASE-MIGRATIONS, API-ROUTES, API-BUSINESS-LOGIC, AUTHENTICATION, VERIFICATION-FLOWS, AUTHORIZATION, ROLE-PERMISSIONS-MATRIX, ADMIN-GOVERNANCE, PAYMENT-INTEGRATION, PAYMENT-RESILIENCE-AND-RECOVERY, WEBHOOKS-AND-IDEMPOTENCY, FINANCIAL-DOMAIN, BACKGROUND-JOBS, FILE-STORAGE, NOTIFICATIONS, AUDIT-LOGGING, DATA-LIFECYCLE, PERFORMANCE-AND-SCALING, BACKUP-AND-DISASTER-RECOVERY, INCIDENT-RUNBOOKS, DEPLOYMENT, SECURITY, ACCESSIBILITY-AND-INCLUSIVE-DESIGN

> This document defines the testing strategy to implement. It does not claim the proposed test tools, test environments, pipelines, mocks or suites are already configured. The current repository starter has only `dev`, `build`, `start` and `lint` package scripts and does not yet include Vitest/Playwright configuration. Install compatible test tooling in a reviewed implementation change rather than assuming it exists.

---

## 1. Purpose

Nestora handles multi-tenant personal data, rental inventory, tenant relationships, agreements, rent invoices, online/offline payments, refunds, deposits, financial ledgers, platform administration and private documents. Testing must prove more than whether a component renders or an endpoint returns HTTP 200.

The test system must establish that:
- business rules and lifecycle transitions are enforced;
- every organization/tenant/platform security boundary is enforced server-side;
- money and ledger state remain correct under duplicates, retries and concurrency;
- provider timeouts and webhook delivery ambiguity do not create unsafe financial actions;
- workers can crash/retry/replay without losing or duplicating business effects;
- database migrations and PostgreSQL constraints work on clean and upgraded databases;
- private files remain private and deletion/legal-hold behavior survives recovery;
- frontend screens communicate correct pending, failure, unknown, empty and permission-denied states;
- the product remains usable on target mobile/desktop devices and under realistic traffic;
- releases can be promoted and recovered with repeatable evidence.

**Quality principle:** A feature is not complete because the happy path works. It is complete only when its permissions, edge cases, failure modes, concurrency behavior, data integrity, observability and recovery behavior are tested to the risk level of the feature.

## 1.1 Accessibility test ownership

`design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md` owns the cross-client accessibility test matrix, critical task coverage, manual evidence, A0–A3 defect severity and release gates. Test automation must not be presented as WCAG or IS 17802 certification. Critical web journeys require keyboard and screen-reader testing, zoom/reflow and contrast checks; native M11 requires VoiceOver and TalkBack on supported devices. Keep audit scope, browser/OS/assistive-technology versions and known exceptions attached to the test evidence.

## 1.1 Native mobile test ownership

When M11 begins, native-client verification follows `MOBILE-APP-ARCHITECTURE.md` and includes Android/iOS device E2E, secure session storage/rotation/revocation, deep-link and push lifecycle, permission-denied paths, app background/termination, offline/unknown write outcomes, accessibility (TalkBack/VoiceOver), private file transfer and older-client API compatibility. Keep native tests in the mobile app or a dedicated mobile test package; do not imply the current root Next.js test tooling already supports React Native. Exact runner, device farm and build service require an implementation decision.

## 1.2 Localization and internationalization test ownership

Localization tests follow `LOCALIZATION-AND-I18N.md` and cover translation-key/parameter parity, enabled-locale completeness, plural rules, ICU/message syntax, `en-IN` formatting, date-only timezone invariance, decimal-safe currency formatting, user/device preference precedence, server/client hydration consistency, notification/PDF font rendering, Unicode input, text expansion and accessibility. RTL tests are mandatory before enabling any RTL locale. These are target tests; no i18n library or locale catalogue is claimed as installed.

## 2. Testing principles

1. **Test behavior and invariants, not implementation trivia.** Assertions should survive safe refactors.
2. **Test authorization at the server boundary.** Hiding buttons or checking a React role flag is not a security test.
3. **Use real PostgreSQL for database guarantees.** SQLite or mocked Prisma cannot prove PostgreSQL constraints, locking, transaction isolation or migration behavior.
4. **Test money with exact decimal-safe expectations.** Never use floating-point tolerance as a workaround for incorrect currency calculations.
5. **Test retries and concurrency deliberately.** Duplicate requests, workers, callbacks and simultaneous users are normal distributed-system conditions.
6. **Test negative paths.** Forbidden, invalid, stale, expired, duplicated, unknown, unavailable and partially completed states are first-class outcomes.
7. **Keep tests deterministic.** Freeze time where required, control randomness, use isolated databases and avoid live third-party calls.
8. **Prefer contract-preserving fakes at boundaries.** Mocks must obey the same input/output/error contract as real adapters.
9. **Use sandbox providers only for contract verification.** No CI test may create a real customer charge, send real OTPs to arbitrary numbers or upload customer files.
10. **Do not use production personal data.** Use synthetic or approved irreversibly sanitized fixtures.
11. **Test recovery, not only prevention.** Include backup restore, deletion tombstone replay and external reconciliation exercises.
12. **Measure critical quality gates.** A test suite that passes but takes hours or flakes constantly will be bypassed.
13. **Every bug fix gets a regression test.** Add the test at the narrowest reliable level and, for critical customer journeys, at an end-to-end level too.
14. **Docs, migrations, code and tests must agree.** When one changes, review the others.

## 3. Current repository baseline versus target tooling

### 3.1 Verified starter baseline

At the time this document was authored, the root `package.json` has:
- scripts: `dev`, `build`, `start`, `lint`;
- runtime dependencies: Next.js, React and React DOM;
- development dependencies: Tailwind tooling, ESLint, TypeScript and type packages.

The current repository did not contain:
- a Vitest configuration;
- a Playwright configuration;
- a test command in package scripts;
- configured test database/CI workflow in the inspected paths.

Do not claim these are installed or passing until the implementation commits them.

### 3.2 Proposed test-tooling baseline

| Need | Proposed tool | Notes |
|---|---|---|
| Unit and component test runner | Vitest | Choose a version compatible with selected Node, Next and React versions |
| React component testing | React Testing Library | Test accessible behavior and user interaction |
| DOM environment | jsdom or happy-dom | Choose per compatibility; browser-sensitive behavior belongs in Playwright |
| API mocking | MSW or typed adapter fakes | Prefer fakes at provider ports; MSW for HTTP boundary behavior |
| Browser E2E | Playwright | Isolated browsers, role-based journeys and network controls |
| Database integration | Real PostgreSQL test database | Container or managed ephemeral service; same major version as production |
| Load and stress | k6 | Run in controlled staging/performance environment |
| Accessibility | axe-core integration plus manual keyboard/screen-reader review | Automation does not prove full accessibility |
| Static checks | TypeScript compiler and ESLint | Required on every PR |
| Schema checks | Prisma validate and migration review | Run against selected Prisma/PostgreSQL versions |
| Dependency/security checks | Lockfile audit and approved scanning tools | Configure severity policy and exception process |

Tool names are recommendations, not current dependencies. Pin versions and validate compatibility before adding them. Do not adopt multiple overlapping test runners without a concrete need.

### 3.3 Suggested package scripts

After tooling is installed, use clear, composable scripts. Exact command flags depend on the versions selected:

```json
{
  "scripts": {
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "test:unit": "vitest run --project unit",
    "test:integration": "vitest run --project integration",
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "test:load": "k6 run tests/load/scenario.js",
    "db:validate": "prisma validate",
    "build": "next build"
  }
}
```

This is a target script shape, not a patch to the current root `package.json`. Do not invent Vitest project names or Playwright options until actual configuration is committed.

## 4. Test levels and responsibilities

| Layer | Purpose | Dependencies | Typical speed | Required in PR? |
|---|---|---|---|---|
| Static checks | Type safety, lint, schema validation | No external services | Fast | Yes |
| Domain unit | Pure rules, calculations, state transitions | No DB/provider | Very fast | Yes |
| Application/use-case | Orchestration, policy and transaction intent | Controlled repositories/adapters | Fast | Yes |
| Component | UI behavior, forms, accessibility basics | DOM/test utilities | Fast | Yes for changed UI |
| API/contract | Route validation, auth, DTO and provider contract | Test server/adapters | Fast-medium | Yes for changed APIs |
| Database integration | Actual SQL constraints, Prisma transactions, indexes and migration | PostgreSQL | Medium | Required for changed persistence |
| Worker integration | Inbox/outbox, queue, retries, idempotency and crash behavior | PostgreSQL + Redis or compatible test services | Medium | Required for changed jobs |
| E2E | Complete user journeys through browser/API | App + PostgreSQL + controlled adapters | Slower | Critical paths on PR or merge gate |
| Security/abuse | Isolation, IDOR, CSRF, rate-limit and privilege boundaries | Isolated integration/E2E | Medium | Critical paths |
| Performance | Load, stress, spike, soak and fairness | Staging-like infrastructure | Long | Scheduled/release gate |
| Recovery/DR | Restore, reconciliation, tombstone replay and failover | Isolated recovery environment | Long | Scheduled/release gate |

Do not put every assertion into browser E2E. Domain rules should be fast unit tests; database guarantees should be integration tests; user-facing critical flows need a smaller number of durable E2E journeys.

## 5. Test architecture and folder conventions

Test placement should align with FOLDER-STRUCTURE.md and module ownership.

Proposed pattern:

```text
src/
  modules/
    tenancy/
      domain/
        tenancy-rules.ts
        tenancy-rules.test.ts
      application/
        activate-tenancy.ts
        activate-tenancy.test.ts
      infrastructure/
        tenancy.repository.ts
        tenancy.repository.integration.test.ts
  app/
    api/
      v1/
        invoices/
          route.ts
          route.test.ts

features/
  properties/
    components/
    __tests__/
  invoices/
    components/
    __tests__/

tests/
  fixtures/
  factories/
  builders/
  helpers/
  integration/
  contract/
  e2e/
  security/
  load/
  recovery/
  migrations/
```

Rules:
- colocate focused tests with the behavior they protect;
- use central helpers only for genuinely shared infrastructure;
- avoid one giant `test-utils.ts` containing unrelated setup;
- keep test fixtures independent from production seed scripts;
- test files must not import private implementation details across feature boundaries;
- integration/e2e/load/recovery tests must be distinguishable by naming/configuration;
- no test may be able to connect to production by default.

## 6. Test environments and isolation

Use separate environments for local, CI, staging, performance and production.

### 6.1 Environment requirements

| Environment | Data | Provider access | Purpose |
|---|---|---|---|
| Local | Synthetic seed/factory data | Fakes or sandbox | Developer feedback |
| CI PR | Fresh isolated database/schema per job or worker | Fakes; no live secrets | Deterministic verification |
| CI integration | Real PostgreSQL and Redis test services | Contract fakes | DB/worker guarantees |
| Staging | Synthetic or approved sanitized data | Gateway sandbox and test messaging routes | Full integration rehearsals |
| Performance | Generated realistic volumes | Controlled provider simulators/stubs | Load and capacity |
| Production | Real customer data | Live provider credentials | Monitoring only; never general automated test target |

### 6.2 Safety controls

- Refuse to start tests when database URL resolves to production environment or an unapproved hostname.
- Use separate credentials with limited privileges.
- Reset only the test database/schema created by the test harness.
- Never run `migrate reset`, destructive seed or cleanup against shared staging/production without an explicit controlled procedure.
- Ensure test messages go to allowlisted destinations or provider sandbox.
- Ensure payment tests cannot capture real funds.
- Ensure object-store tests use dedicated test buckets/prefixes.
- Tag all generated rows with a test run ID where helpful.
- Clean up data by scoped test-run ownership rather than broad table truncation in shared environments.

### 6.3 Deterministic execution

Control:
- server clock/time zone and fake timers;
- UUID/random generators where stable assertion is needed;
- provider responses and callback order;
- network errors and timeouts;
- database transaction boundaries;
- queue scheduling and lease expiry;
- concurrency barrier/synchronization;
- locale and currency formatting.

Do not over-mock time in integration tests where PostgreSQL timestamp/date behavior is what is being tested.

## 7. Test data factories, fixtures and identities

> **Canonical data setup policy:** `DATABASE-SEEDING-AND-FIXTURES.md` owns the distinction between reference/catalog seeds, local demo data, per-test factories and privileged account bootstrap, including environment restrictions and reset safety. This document owns test-specific fixture identities, isolation and test execution. The two documents are complementary: a shared demo seed must never replace per-test setup.

Prefer factories/builders that create valid domain state through explicit helpers. Avoid giant copied JSON fixtures that drift from schemas.

Minimum reusable identities:
- unverified registrant;
- verified owner with one organization;
- owner with multiple organizations;
- Manager assigned to Property A only;
- Manager whose assignment is revoked;
- Accountant with limited finance permissions;
- Operations Staff;
- custom role member;
- Platform Super Admin;
- Platform Admin;
- Support Agent with and without active case grant;
- Finance Operations;
- Trust & Safety Moderator;
- Tenant A and Tenant B in different organizations;
- co-tenants/occupants where applicable;
- Applicant A and Applicant B;
- unauthenticated public visitor;
- system worker and provider callback principal.

Minimum organization fixture set:
- Organization A and B with unrelated users and resources;
- multiple properties/units with assigned and unassigned staff;
- active, ended and future tenancies;
- overlapping and adjacent date ranges;
- listed, unpublished, suspended and archived inventory;
- paid, partially paid, overdue, voided and disputed invoices;
- confirmed, pending, unknown and failed payment attempts;
- refunds, deposits, expenses and balanced journals;
- private identity documents/agreement versions;
- support case and time-limited support access grant.

Every test must state which fixture is valid for which invariant. Never reuse a global mutable singleton fixture across concurrently running tests.

## 8. Domain unit tests

Unit-test pure domain logic without Next.js, React, Prisma, Redis or provider SDK dependencies.

### 8.1 Money and billing
- decimal-safe arithmetic and currency scale;
- INR minor-unit conversion and rounding boundaries;
- rent proration/date boundary rules;
- invoice line totals, taxes/fees where configured and credits;
- outstanding balance derived from issued invoice and valid allocations;
- partial payment and multiple-invoice allocation math;
- overpayment/unapplied balance policy;
- payment/refund cap rules;
- security deposit liability and permitted deductions;
- ledger debit/credit balance validation.

### 8.2 Tenancy and inventory
- tenancy activation preconditions;
- exclusive tenancy overlap;
- adjacent-date semantics;
- future/ended tenancy transitions;
- occupant effective-date relationships;
- listing publication eligibility;
- unit archive does not erase tenancy history;
- availability is derived correctly from relevant tenancy dates and unit status.

### 8.3 Authorization policy
- permission plus scope evaluation;
- role does not imply permission outside its bundle;
- property assignment required for assigned-property permissions;
- tenant profile/tenancy relationship required;
- applicant can only access own application;
- platform role never implies organization membership;
- support grant must be active, case-scoped and unexpired;
- suspended account/organization policy denies prohibited actions.

### 8.4 State machines
For each state machine:
- all documented legal transitions accepted;
- every undocumented transition rejected;
- guards enforced at boundary values;
- terminal states cannot be reopened casually;
- side-effect intents emitted once;
- concurrency/version conflict handled safely;
- timestamps and actor context populated.

Use table-driven tests for transition matrices. Keep state-machine tests aligned with STATE-MACHINES.md.

## 9. Application and use-case tests

Test orchestration with controlled repositories/provider ports, but do not mock away the business rule under test.

Required categories:
- registration and verification workflow;
- organization creation and primary-owner invariant;
- ownership transfer and independent approval;
- membership invitation and revocation;
- property/unit/listing changes;
- applicant/viewing workflow;
- tenant linking and tenancy activation;
- agreement version lifecycle;
- invoice issuance and recurring billing;
- online/offline payment, allocation and receipt;
- refunds and deposit settlement;
- maintenance and notifications;
- file upload intent/finalization and deletion;
- audit write and outbox creation;
- data subject request and legal-hold orchestration.

Assertions:
- authorization runs before protected mutation;
- domain validation returns stable error types;
- database transaction boundary includes required audit/outbox writes;
- external network call is not made while a DB transaction is open;
- idempotency replay returns the original semantic result;
- same idempotency key with different request fingerprint conflicts;
- provider timeout produces unknown where acceptance cannot be ruled out;
- no notification is emitted before authoritative state commits;
- errors do not leak secrets or private records.

## 10. PostgreSQL and Prisma integration tests

These tests must run against actual PostgreSQL using the same major version and relevant extensions as production.

### 10.1 Schema and constraints
- Prisma schema validates.
- Fresh database migrations apply successfully.
- Upgrade from the previous committed migration state succeeds.
- Composite organization/resource FKs reject cross-organization relationships.
- Exactly one primary owner invariant is enforced under concurrent creation/transfer.
- Tenant/unit/tenancy references cannot cross organizations.
- tenancy date-range exclusion prevents overlapping active tenancy;
- invoice uniqueness and recurring occurrence uniqueness hold;
- payment allocation caps and refund caps are concurrency-safe;
- balanced ledger posting constraint/procedure rejects unbalanced journals;
- posted financial journal mutation/deletion is rejected;
- idempotency identity is unique and request-hash conflict is enforced;
- webhook inbox provider-event identity is unique;
- audit journal normal application identity cannot update/delete historical records.

### 10.2 Transactions and rollback
- multi-record organization creation is atomic;
- tenancy activation and required audit/outbox state commit together;
- payment finalization writes payment, allocation, ledger, audit and outbox atomically;
- failure at each step rolls back all local writes;
- database commit ambiguity is resolved by querying original idempotency identity;
- retry does not duplicate effects;
- deadlocks/serialization failures follow bounded retry policy.

### 10.3 Query and indexing behavior
- common list/detail queries use expected indexes with representative dataset;
- keyset pagination remains stable with concurrent inserts;
- queries remain bounded to organization scope;
- explain-plan checks use controlled staging/CI database and avoid brittle exact plan-text matching;
- query count catches N+1 regressions in selected hot paths.

### 10.4 Test database lifecycle
- migration clean install;
- prior-release upgrade;
- seed/factory setup;
- transactional test isolation where supported;
- explicit cleanup of created test schema/database;
- no production URL can be used by test harness.

Do not treat Prisma mocks or SQLite as a replacement for these PostgreSQL tests.

## 11. API and contract tests

Test every API route across:
- HTTP method/path;
- authentication;
- permission and relationship scope;
- request Zod schema;
- DTO serialization;
- status/error envelope;
- rate limiting;
- idempotency;
- pagination/filter validation;
- caching headers;
- request/correlation IDs.

### 11.1 Core negative cases
- unauthenticated request;
- expired/revoked session;
- suspended account;
- inactive/suspended organization;
- wrong organization ID;
- resource belonging to another organization;
- wrong property assignment;
- tenant using owner/staff endpoint;
- applicant accessing another applicant's ID;
- platform admin accessing owner financial records without support scope;
- support grant expired or wrong case;
- stale resource version;
- invalid/unknown query parameter;
- oversize body or abusive request rate.

### 11.2 Contract stability
- validate request/response DTOs against committed Zod schemas;
- verify error codes remain stable for frontend handling;
- money is serialized as decimal string/integer minor units;
- dates/timezones serialize unambiguously;
- private fields/provider payloads are excluded;
- paginated results include safe cursor metadata;
- unknown provider fields do not leak through API responses.

## 12. Authorization and multi-tenancy test matrix

Cross-organization isolation is a mandatory release gate.

| Actor | Resource | Expected |
|---|---|---|
| Owner A | Own Organization A property | Allow according to role/state |
| Owner A | Organization B property | Deny/not-found policy without leakage |
| Manager A assigned Property A1 | Property A1 | Allow permitted actions |
| Manager A assigned Property A1 | Property A2 unassigned | Deny |
| Manager after assignment revocation | Previously assigned Property A1 | Deny immediately on server |
| Accountant with finance scope | Organization invoices/ledger | Allow only configured scope |
| Operations Staff | Invoice mutation | Deny unless explicit financial permission |
| Tenant A | Own current tenancy/invoice/agreement | Allow permitted fields/actions |
| Tenant A | Tenant B document or invoice | Deny |
| Co-tenant A | Another occupant's private identity document | Deny unless explicit approved relationship/access |
| Applicant A | Own application | Allow permitted fields |
| Applicant A | Applicant B application | Deny |
| Platform Super Admin | Owner rent ledger | No automatic access |
| Support Agent with active case grant | Explicit support-scoped record | Allow minimum approved view; audit |
| Support Agent without grant/expired grant | Customer private data | Deny |
| Public visitor | Published listing projection | Allow public fields only |
| Public visitor | Draft listing/private owner/tenant fields | Deny |

For every allow case include:
- success path;
- wrong organization;
- wrong resource relationship;
- role permission removed;
- resource archived/suspended;
- direct API request bypassing UI;
- pagination/filter manipulation;
- cache-key and stale-cache scenario.

For every deny case assert both no data disclosure and no unauthorized side effect.

## 13. Authentication and verification tests

- registration requires a valid normalized E.164 phone;
- duplicate canonical phone/email policy behaves deterministically;
- phone challenge is purpose-bound and destination-bound;
- OTP values are never logged or returned to normal API response;
- wrong, expired, consumed, superseded and locked OTP rejected;
- resend cooldown, attempt count and destination/IP/device rate limits enforced;
- provider timeout results in delivery-unknown where appropriate;
- a valid OTP delivered despite timeout can still verify while challenge is active;
- OTP replay after success rejected;
- user cannot change phone/email without proving control of new destination and satisfying existing-account policy;
- reset token single-use and expiry enforced;
- session token stored hashed at rest;
- session rotation/revocation and CSRF enforced;
- logout/revocation invalidates private frontend cache and protected API access;
- account closure revokes access and preserves records according to DATA-LIFECYCLE.md;
- public responses do not reveal account existence.

Test abuse cases such as parallel OTP attempts, resend storms, OTP brute force, challenge enumeration and account recovery takeover.

## 14. Payment, webhook and financial correctness tests

These are critical risk tests and must not rely solely on mocked UI.

### 14.1 Payment adapter contract
- order creation maps amount/currency/receipt correctly;
- timeout, 429, 4xx, 5xx and malformed response classified correctly;
- provider IDs are retained safely;
- signature verification uses raw request body;
- invalid, missing, modified or wrong-secret signature rejected;
- provider-specific states map to normalized states without losing original reference;
- real credentials never appear in logs/test artifacts.

### 14.2 Payment lifecycle
- server creates order only for eligible invoice/tenant;
- client cannot choose another tenant's invoice or inflate amount;
- checkout redirect alone does not confirm payment;
- verified webhook/provider lookup required;
- matching order/payment/amount/currency/merchant account required;
- duplicate webhook creates one payment effect;
- out-of-order event cannot regress confirmed state;
- partial payment allocates correctly;
- one payment may allocate to permitted multiple invoices;
- two simultaneous allocations cannot exceed captured amount;
- duplicate client submit with same idempotency key returns original attempt;
- same key with different payload conflicts;
- provider order creation timeout does not blindly create a second order;
- browser closes after payment; provider confirmation still finalizes;
- provider succeeded but local DB commit failed; webhook/reconciliation recovers original attempt;
- refund timeout becomes unknown and is reconciled before retry;
- refund cumulative amount cannot exceed refundable amount;
- settlement fee/tax/net arithmetic is exact according to finance policy.

### 14.3 Ledger invariants
- each posted journal balances by currency;
- payment, refund, deposit and fee posting rules match FINANCIAL-DOMAIN.md;
- deposit liability is not recognized as rental revenue;
- source reference is idempotent;
- posted entries cannot be edited/deleted;
- reversal references original;
- adjustment/reversal leaves historical evidence;
- invoice balance recomputes from canonical records/projection;
- reconciliation mismatch creates an exception, not a silent edit.

### 14.4 Failure injection
Inject failure:
- before provider request;
- after request transmission but before response;
- after provider accepted but before local persistence;
- after webhook inbox commit but before worker execution;
- after local financial transaction commit but before queue acknowledgement;
- after refund accepted but callback lost;
- during settlement import;
- during database failover/restore.

After each test, verify no duplicate charge/refund/payment/ledger posting and that unknown cases remain visible for reconciliation.

## 15. Worker, queue and outbox tests

- outbox row is committed with the domain transaction;
- dispatcher recovers after process restart;
- Redis loss does not lose durable intent;
- duplicate queue message is harmless;
- worker crash before effect can retry;
- worker crash after effect but before ack is idempotent;
- lease expires and another worker safely reclaims;
- concurrent workers cannot create duplicate recurring invoice;
- job payload version/schema invalid is quarantined;
- retry/backoff respects provider rate limit/Retry-After;
- terminal failures reach dead-letter state;
- manual replay requires permission/reason and re-checks current authorization/expiry/hold;
- organization fairness prevents one tenant monopolizing workers;
- financial priority queue is isolated from bulk exports/media;
- graceful shutdown releases or safely expires leases;
- recurring scheduler recovers missed occurrences without duplicate invoices.

For each job type define:
- job input schema;
- stable idempotency identity;
- expected side effect;
- success/terminal states;
- retryable/permanent/unknown failure;
- maximum elapsed/attempt policy;
- observability;
- owner and recovery runbook.

## 16. File storage and data-lifecycle tests

### 16.1 Upload/download
- upload intent requires authorized resource and scope;
- object key generated server-side;
- file size/MIME/content detection enforced;
- malicious extension/content mismatch rejected;
- quarantined file is not accessible;
- scanner timeout/failure fails closed for publication;
- completion validates checksum/size;
- tenant A cannot download tenant B document;
- signed URL short-lived and never logged;
- private documents never enter public CDN path;
- public derivative generated only through approved listing publication;
- listing unpublish purges public derivative/cache as specified.

### 16.2 Deletion and retention
- active legal hold blocks deletion for exact scope;
- hold does not freeze unrelated tenant/org records;
- worker retry after object deleted but DB status not updated is safe;
- original, versions, previews, thumbnails, exports and temporary uploads accounted;
- processor HTTP 202/accepted is not treated as completed deletion;
- signed URLs and cache copies expire/revoke according to policy;
- data subject request is identity-verified and scoped;
- anonymization is not mislabeled when re-identification mapping remains;
- backup restore replays newer deletion tombstones and legal holds;
- financial/audit records preserved according to approved retention rules.

## 17. Notification tests

- recipient resolution reflects current membership/tenancy at dispatch;
- removed member does not receive future organization-private notification;
- one recipient's read state does not affect another;
- duplicate event creates one logical delivery;
- provider acceptance maps to persisted `sent`, not `delivered`;
- provider timeout maps to `delivery_unknown`; authenticated bounce callback maps to `failed_terminal`;
- preference/consent suppression and expiry before dispatch map to `cancelled` with safe reason codes, not provider failure;
- every provider request has one `notification_delivery_attempts` row; retries create a new attempt number and do not overwrite finalized prior attempts;
- duplicate `(notification_delivery_id, attempt_number)` is rejected; worker crash after provider acceptance is reconciled against the same provider message identity;
- invalid callback signature is rejected;
- callback duplicate/out-of-order update is idempotent;
- payment receipt only follows authoritative payment confirmation;
- paid/voided invoice suppresses stale reminder;
- user preferences and channel consent respected;
- mandatory security message follows approved exception policy;
- no OTP or session secret leaks into generic event payload, logs or templates;
- template variables are escaped and links are allowlisted;
- provider timeout is unknown where result cannot be determined.

### 17.1 Live notification stream tests

- Only an authenticated session can open the SSE stream; unauthenticated, expired and revoked sessions are rejected/closed.
- Organization stream requires current membership and `notification.read`; a guessed organization ID cannot subscribe another workspace.
- Tenant stream derives tenant identity from the session and relationship; client-supplied recipient/channel identifiers are ignored or rejected.
- SSE emits generic invalidation events only; assert no title/body, amount, raw notification metadata, PII, access token or signed URL is present.
- New committed notification publishes a recipient-scoped invalidation signal; the subsequent list/unread fetch returns the authoritative notification.
- A Pub/Sub message missed during disconnect does not lose the notification; reconnect and initial sync recover it from PostgreSQL.
- Publisher failure after notification commit does not roll back the notification or primary domain transaction; periodic reconciliation/fallback polling refreshes the browser.
- Multiple tabs/devices receive independent signals; one recipient's notification is never broadcast to another recipient or tenant.
- Event bursts are coalesced into bounded list/unread refreshes; test API request rate under load.
- EventSource reconnects after function-duration close, network loss and deployment restart; the client resynchronizes state after reconnect.
- Tab visibility/focus triggers a refresh; fallback polling is bounded, jittered and stopped/reduced when SSE is healthy.
- Subscriber subscriptions/listeners are removed on stream abort; no unbounded Redis connection growth occurs.
- Redis Pub/Sub outage does not break normal notification list/read APIs; session revocation closes streams within the documented revalidation window.

## 18. Frontend component and interaction tests

Use React Testing Library to test behavior through accessible roles, labels and user actions rather than component internals.

Cover:
- accessible form labels, validation and error summaries;
- loading, empty, error, retry and success states;
- unauthorized/forbidden states;
- responsive navigation menu behavior at keyboard/touch interaction level;
- workspace switch and cache isolation;
- role-aware controls, while remembering UI visibility is not authorization;
- pagination, filtering, sorting and search debounce;
- optimistic updates only where documented safe;
- 409 stale edit/conflict handling;
- unknown payment outcome messaging;
- payment pending/success/failure/refund status display;
- upload progress, rejected file and scanning state;
- notification read/archive states;
- modal focus, escape handling, focus return and keyboard control;
- reduced-motion behavior for animated UI;
- date/currency formatting with locale and timezone.

Avoid brittle snapshots for whole pages. Small snapshots may be appropriate for stable pure presentation primitives, but behavior assertions are preferred.

## 19. Accessibility and responsive testing

Automated axe-style scans are useful but insufficient.

Test:
- semantic landmarks and heading hierarchy;
- labels, descriptions and validation announcements;
- keyboard-only navigation;
- visible focus and focus order;
- modal/dialog focus trapping and restoration;
- screen-reader names/status announcements;
- color contrast and non-color state indicators;
- touch target sizes;
- zoom/reflow and narrow viewports;
- reduced motion;
- tables on mobile (responsive alternative or accessible horizontal handling);
- loading/async result announcements;
- authentication and payment error recovery without time-sensitive inaccessible interaction.

Test browser/device combinations based on Nestora's support policy and real-user analytics. At minimum include current Chromium and one WebKit/Firefox cross-browser pass for critical journeys where practical, plus low/mid-range Android viewport simulation. Emulator/device simulation does not equal real-device verification.

## 20. End-to-end Playwright journeys

E2E tests validate the product from browser action through API/database state using isolated synthetic data.

### 20.1 Account and workspace
1. Register using test phone destination/provider.
2. Verify OTP through controlled test adapter.
3. Complete account activation.
4. Create organization and confirm primary owner.
5. Sign out/in and verify session policy.
6. Switch between two organizations and ensure data/cache isolation.
7. Revoke a membership and verify direct deep link/API access denied.

### 20.2 Property and marketplace
1. Create property/building/unit.
2. Create and publish a listing.
3. Search from public marketplace.
4. Open listing and submit own application.
5. Ensure public response does not expose private owner/tenant data.
6. Unpublish listing and verify it disappears from public discovery/cache.
7. Preserve underlying unit/property inventory.

### 20.3 Tenant and tenancy
1. Owner/staff invites tenant through approved flow.
2. Tenant accepts after verification.
3. Authorized staff creates agreement and tenancy.
4. Tenant views only own agreement and authorized invoices.
5. Second tenant cannot access first tenant's private document.
6. End tenancy and verify historical records remain.

### 20.4 Billing and payment
1. Generate rent invoice.
2. Tenant views exact invoice amount.
3. Create server-side payment attempt.
4. Simulate gateway success and signed webhook.
5. Confirm payment, allocation, receipt and ledger.
6. Repeat webhook; assert no duplicate.
7. Simulate partial payment and remaining balance.
8. Initiate/refund through controlled adapter and verify state.
9. Ensure direct browser redirect cannot mark payment successful.

### 20.5 Operations and platform admin
- tenant raises maintenance request;
- authorized staff updates and assigns;
- tenant receives correct notification;
- Support Agent without grant is denied;
- approved case-scoped support access is logged and expires;
- Trust & Safety moderation updates public listing visibility;
- platform role does not create an organization membership.

E2E should cover a minimal high-value route set, not every possible filter/field combination. Detailed permutations belong in unit/API/integration suites.

## 21. API, provider and contract fakes

Fakes must be deterministic and behaviorally compatible with provider interfaces.

Requirements:
- typed fake adapters implement the production port;
- configurable response, timeout, network reset, malformed payload, 4xx, 429 and 5xx;
- provider IDs and timestamps stable within a test;
- callback signature generation uses test secrets and raw body bytes;
- fake provider state can be queried to reconcile ambiguous results;
- fake provider can deliver duplicate/out-of-order callbacks;
- no fake claims delivery/settlement beyond the behavior configured.

Use MSW or HTTP-level stubs when testing request serialization, API route behavior or client integration. Prefer direct typed fakes for domain unit tests. Avoid mocking internal functions of the module being tested, which can make a test pass without executing the behavior.

## 22. Concurrency, race and property-based tests

Nestora's most important data corruption risks occur when two valid operations execute simultaneously.

Test at least:
- two users create or transfer primary ownership concurrently;
- two active tenancy attempts overlap for one unit;
- two payment allocations consume the same remaining payment;
- multiple refund requests race against the refundable balance;
- recurring invoice scheduler and manual invoice action race;
- duplicate idempotency key arrives concurrently;
- webhook and provider reconciliation process the same payment concurrently;
- two workers claim the same outbox/job event;
- membership revocation races with sensitive document download;
- legal hold races with retention purge;
- two users edit one versioned agreement/property;
- multiple upload finalization requests process one upload intent.

Use synchronization barriers to force overlap, not arbitrary sleeps. Assert PostgreSQL constraints and authoritative state after all participants complete.

Property-based tests are useful for:
- money/rounding invariants;
- allocation sum never exceeding payment amount;
- refund sum never exceeding captured/refundable amount;
- ledger debits equal credits by currency;
- state transitions never reach undocumented state;
- date interval overlap logic;
- pagination cursor monotonicity;
- normalization idempotence.

A property-based testing library may be selected during tooling setup; do not add it unless maintainers are prepared to maintain generators and reproducible seeds.

## 23. Security and abuse tests

### Authentication and web security
- CSRF protection for cookie-authenticated mutations;
- session fixation/rotation/revocation;
- brute-force and rate-limit enforcement;
- OTP enumeration and SMS pumping controls;
- password reset token replay;
- safe redirect/redirect allowlist;
- CORS and security headers;
- open redirect and XSS in user content/templates;
- SSR/client bundle secret exposure;
- untrusted file content and MIME spoofing.

### Authorization and tenant isolation
- IDOR/BOLA using another organization/resource ID;
- role escalation and self-elevation;
- support grant scope/expiry bypass;
- stale client cache after membership revocation;
- direct API access bypassing hidden UI controls;
- cross-tenant search/filter/export leakage;
- signed URL access after revocation/expiry.

### Integration and infrastructure
- webhook signature forgery/replay;
- provider credential exposure;
- SSRF or arbitrary callback URL if any outbound URL feature exists;
- SQL injection through filters/sort keys;
- unbounded query/body/upload causing resource exhaustion;
- unsafe archive extraction/document preview;
- backup object access by application runtime identity.

Security findings must be triaged by exploitability, data sensitivity, financial impact and exposure—not only scanner severity.

## 24. Performance and load testing

PERFORMANCE-AND-SCALING.md owns budgets and capacity. This section defines test behavior.

### 24.1 Scenarios
- public marketplace browsing/search with representative filters;
- authenticated owner dashboard and property/tenant/invoice lists;
- tenant portal invoice/agreement history;
- payment status polling and webhook burst;
- OTP send/verify burst with provider rate limiting;
- recurring rent invoice generation;
- notification backlog recovery;
- file uploads, scanning and image processing;
- large report/export creation;
- concurrent ledger/allocation/refund operations;
- Redis outage and backlog drain.

### 24.2 Test types
- baseline: expected launch/normal concurrency;
- load: agreed sustained throughput and user mix;
- stress: increase until a component saturates;
- spike: sudden traffic burst;
- soak: sustained multi-hour resource/queue behavior;
- concurrency: contested domain operations and lock behavior;
- recovery: restore capacity and drain backlog after dependency outage;
- multi-tenant fairness: one very large organization alongside many small ones.

### 24.3 Assertions
- p50/p95/p99 and error rates within approved target;
- database connection and lock behavior within capacity;
- no unbounded memory/queue growth;
- no N+1 explosion;
- tenant fairness and authorization maintained;
- no duplicate financial effects;
- worker backlog recovers at an approved rate;
- provider throttles respected;
- performance cost/compute/database/egress reported.

Do not run high-volume tests against production payment, SMS, email or storage accounts. Use controlled staging and provider simulators/sandbox.

## 25. Migration and schema-evolution tests

For each Prisma migration:
1. validate Prisma schema;
2. generate migration SQL in reviewed development environment;
3. inspect generated and custom SQL;
4. apply to an empty PostgreSQL database;
5. apply upgrade from previous supported schema;
6. seed representative rows and validate backfill result;
7. test unique/FK/check/exclusion constraints;
8. test concurrency behavior where migration adds an invariant;
9. evaluate lock duration and large-table operations;
10. verify old/new application compatibility for expand/contract rollout;
11. test migration failure/recovery and forward-fix path;
12. archive migration test evidence.

Production uses `prisma migrate deploy` through the approved migration job. Never use `db push` as production migration strategy. Never edit a migration already applied in a shared/prod database; add a forward migration.

## 26. Audit, privacy and data-lifecycle tests

- critical mutation and audit insert commit atomically;
- audit failure rolls back critical change;
- audit runtime identity cannot update/delete rows;
- actor attribution distinguishes user/tenant/platform/worker/provider;
- sensitive reads are recorded before data disclosure where required;
- audit search/export is itself permission-checked and logged;
- metadata redaction blocks OTP, token, password, document contents and payment secrets;
- account closure revokes sessions and processes category policies;
- organization closure is not cascade deletion;
- data subject request cannot target another person/organization;
- legal hold blocks scoped deletion only;
- retention job cannot delete records with active hold;
- backup restore replays post-backup deletion tombstones and new holds;
- provider deletion acceptance is not marked completion without required evidence.

## 27. Backup, disaster recovery and incident exercise tests

Recovery is tested in an isolated environment, never by experimenting on production data.

Required exercises:
- PostgreSQL PITR restore to documented time/LSN;
- restore from a backup in a separate failure domain;
- object version restore with checksum verification;
- Redis total loss and queue rebuild from PostgreSQL;
- worker crash after provider effect but before acknowledgement;
- payment provider reconciliation across restore point;
- audit archive signature/hash verification;
- session/credential revocation replay;
- deletion tombstone/legal-hold replay after old snapshot;
- schema compatibility with restored application release;
- full runbook tabletop for payment, data exposure and infrastructure outage.

A drill passes only when data integrity, authorization, financial reconciliation and privacy state are validated—not merely when the environment boots.

## 28. Test coverage and quality metrics

Coverage is a diagnostic, not the definition of correctness.

Track:
- domain/use-case branch coverage for high-risk rules;
- permission matrix scenario coverage;
- state-machine transition coverage;
- database constraint and migration coverage;
- financial invariant coverage;
- error/retry/unknown-path coverage;
- API contract coverage;
- critical E2E workflow coverage;
- flaky test rate and rerun rate;
- test duration by pipeline stage;
- performance regression trends.

Proposed coverage targets for critical domain/application modules may start at 80% statement/branch coverage, but a team must review uncovered branches and risk. Do not require a blanket percentage across generated code, framework glue, UI styling and infrastructure config to create false confidence.

Mandatory invariants and negative authorization cases must be explicit tests even if coverage percentage is already high.

## 29. CI pipeline and merge gates

### 29.1 Pull request pipeline — target

1. Install from lockfile with deterministic package manager.
2. Formatting check (if formatter configured).
3. ESLint.
4. TypeScript `tsc --noEmit`.
5. Prisma schema validation and generated-client consistency.
6. Domain/unit tests.
7. Component tests for changed UI.
8. PostgreSQL integration tests for affected repositories/use cases/migrations.
9. API/contract tests for changed routes.
10. Build production Next.js application.
11. Security/dependency checks under approved policy.
12. Bundle-size/performance smoke checks for designated routes.

### 29.2 Merge/release pipeline — target

- full critical-path E2E suite;
- migration clean-install and upgrade test;
- payment/webhook/worker integration;
- security/tenant-isolation suite;
- staging smoke tests;
- production-like migration rehearsal;
- backup/restore and reconciliation checks at their scheduled cadence;
- release artifact and source SHA recorded;
- deployment approval and rollback/forward-fix path confirmed.

### 29.3 Required gates

A PR must not merge when:
- typecheck/lint/build fails;
- changed domain unit tests fail;
- migration validation fails;
- critical authorization or tenant-isolation test fails;
- financial invariant or idempotency test fails;
- an introduced secret/vulnerability violates security policy;
- required docs/ADR are not updated;
- an acknowledged flaky test is being ignored without an owner/expiry plan.

Do not make all long-running load/DR suites run on every tiny UI PR. Run them on schedule, release candidates or relevant infrastructure changes, and make critical correctness tests mandatory on the PR that changes the affected domain.

## 30. Flaky test policy and debugging

A flaky test is a defect in the test or the product and must not be normalized.

When a test flakes:
1. capture seed, browser trace, test run ID and logs;
2. reproduce with deterministic data and isolated resources;
3. distinguish race in product from race in test setup;
4. replace arbitrary sleeps with state polling/barriers;
5. ensure no shared database rows/ports/files collide;
6. fix clock/random/provider dependencies;
7. do not add retries that hide product race conditions;
8. quarantine only with an owner, reason, issue and expiry date;
9. never quarantine a critical payment, security or isolation test indefinitely.

A rerun that passes does not erase the original failure.

## 31. Test failure diagnostics and artifacts

CI artifacts may contain sensitive values even when generated from test data. Apply controls:
- redact cookies, authorization headers, OTPs, payment credentials and provider secrets;
- use synthetic names/phones/emails and fake documents;
- restrict Playwright traces/screenshots/videos to repository/CI maintainers;
- avoid putting full database dumps in build artifacts;
- expire artifacts after an approved period;
- retain only minimal reproduction data;
- ensure logs identify request/job/correlation IDs without raw PII.

Use Playwright traces and screenshots for UI debugging, but inspect them before sharing or attaching to a public issue.

## 32. Feature Definition of Done

A feature is test-complete only when:
- acceptance criteria from PRD/implementation plan are covered;
- domain rules and all documented transitions have tests;
- server-side authorization and cross-tenant negative cases pass;
- request validation and error behavior are covered;
- database constraints/migrations are validated on PostgreSQL;
- idempotency/concurrency are tested for contested operations;
- provider/worker failure states are tested where relevant;
- UI loading/empty/error/pending/unknown/success states are covered;
- accessibility behavior is checked for changed interactions;
- observability and mandatory audit events are present;
- privacy/retention/document access behavior is verified where relevant;
- performance impact is considered and measured for hot paths;
- developer docs and runbooks are updated;
- lint, typecheck, tests and production build pass.

## 33. Open decisions

| ID | Decision | Required owner/input |
|---|---|---|
| TEST-OD-01 | Confirm compatible Vitest/RTL/browser DOM versions | Engineering |
| TEST-OD-02 | Select PostgreSQL test-service/container strategy and version | Infrastructure |
| TEST-OD-03 | Choose Playwright browser matrix and CI parallelism | Engineering/QA |
| TEST-OD-04 | Select MSW vs typed fakes per adapter boundary | Engineering |
| TEST-OD-05 | Choose coverage provider and reporting thresholds | Engineering |
| TEST-OD-06 | CI pipeline provider, secrets and artifact retention | DevOps/security |
| TEST-OD-07 | k6 environment, traffic profile and load test schedule | Performance owner |
| TEST-OD-08 | Accessibility automation and manual review checklist | Product/design/QA |
| TEST-OD-09 | Security scan tooling and exception policy | Security |
| TEST-OD-10 | Test data volume and anonymized staging data policy | Privacy/engineering |
| TEST-OD-11 | Sandbox accounts and allowlisted notification destinations | Operations |
| TEST-OD-12 | Mandatory PR E2E suite duration and ownership | Engineering |
| TEST-OD-13 | Test database isolation strategy for parallel workers | Infrastructure |
| TEST-OD-14 | Recovery/financial drill cadence and required sign-off | Finance/security/operations |

Do not treat an open tooling choice as permission to skip testing. Pick a minimal compatible toolchain in the implementation milestone and commit its config/scripts with tests.

## 34. Cross-document consistency rules

- PRD and IMPLEMENTATION-ROADMAP define acceptance criteria and sequence.
- BUSINESS-RULES and STATE-MACHINES define invariants and legal transitions.
- DATABASE-SCHEMA, DATABASE-CONSTRAINTS and DATABASE-MIGRATIONS define persistence and migration guarantees.
- API-ROUTES and API-BUSINESS-LOGIC define request, authorization and application use-case contracts.
- AUTHENTICATION, AUTHORIZATION and ROLE-PERMISSIONS-MATRIX define security boundaries.
- PAYMENT-INTEGRATION, PAYMENT-RESILIENCE-AND-RECOVERY and FINANCIAL-DOMAIN define money movement, accounting and recovery truth.
- WEBHOOKS-AND-IDEMPOTENCY and BACKGROUND-JOBS define asynchronous delivery, retries and safe replay.
- FILE-STORAGE, NOTIFICATIONS, AUDIT-LOGGING and DATA-LIFECYCLE define cross-cutting data handling and evidence.
- FRONTEND-ARCHITECTURE, FRONTEND-STATE-MANAGEMENT and UI-ROUTES-AND-NAVIGATION define UI behavior and state.
- PERFORMANCE-AND-SCALING defines performance budgets and load profiles.
- BACKUP-AND-DISASTER-RECOVERY and INCIDENT-RUNBOOKS define recovery and incident exercise expectations.
- DEPLOYMENT and SECURITY define environments, release controls and security gates.

If the implementation behavior differs from a test oracle, determine whether the code or the specification is wrong. Do not weaken a test solely to make an implementation pass without a reviewed decision.

---

**Quality rule:** Test the invariants that protect tenants, organizations, money and data before optimizing for test count or coverage percentage. A passing happy path is not proof of a reliable rental platform.

---

## 35. Test fixture and factory implementation contract

Factories create valid, scoped domain records for a specific test. They are not production seed scripts and must not bypass the behavior under test.

### 35.1 Factory responsibilities

A shared factory layer should provide narrowly scoped builders for:
- users and credentials in controlled test-only form;
- sessions and authenticated test actors;
- organizations and memberships;
- property, rental unit and listing relationships;
- applicants, tenants and tenancy histories;
- rent schedules, invoices, payments, allocations, refunds, deposits and journal entries;
- platform grants, support cases and approvals;
- private file metadata, upload intents and storage objects;
- webhook inbox events, outbox events and worker jobs.

A factory should return a small reference object needed by the test, not an entire unrestricted database record graph.

Example conceptual result:

    type OrganizationScenario = {
      organizationId: string;
      ownerUserId: string;
      propertyIds: string[];
      unitIds: string[];
      memberIds: string[];
    };

Exact factory APIs should follow the repository's chosen test harness. Do not create a general-purpose factory DSL if a few explicit builder functions are sufficient.

### 35.2 Actor fixture contract

Every authenticated test actor must correspond to a real test identity/session understood by the server under test. Do not test authorization by passing a client-supplied role field or mocking a permission response while bypassing the server policy.

Actor builders should support:
- principal identity;
- security plane (organization, tenant, platform or internal service);
- organization membership and property scope;
- active/suspended/closed account state;
- verification state;
- platform grant and support case/time scope where applicable;
- session expiry/revocation state.

Raw session cookies or tokens, if needed by the test harness, exist only in process memory and must never be printed or stored in test artifacts.

### 35.3 Isolation and cleanup

- Every test run has a unique run identifier.
- Every test owns the rows and objects it creates.
- Prefer a separate database/schema or isolated namespace per worker.
- Clean up only data owned by the current test/run.
- Respect foreign-key dependency order when deleting fixtures.
- Do not use broad table truncation against shared staging.
- Use a dedicated bucket/prefix and test-only provider account for object fixtures.
- Test fixtures must not share mutable singleton state across concurrent tests.
- Parallel tests must use unique email/phone values and unique provider/event references.

## 36. Test tiers and execution policy

A test tier defines when a suite runs; it does not lower the correctness requirement for high-risk behavior.

| Tier | Trigger | Required content | Blocking |
|---|---|---|---|
| T0 Static | Every push/PR | Lint, typecheck, formatting if configured, schema validation | Yes |
| T1 Fast | Every PR | Domain unit tests, small pure application tests, changed component tests | Yes |
| T2 Integration | Every relevant PR | PostgreSQL, API contract, auth/scope, changed worker/provider adapter | Yes for affected domain |
| T3 Critical E2E | PR/merge gate for critical surfaces | Registration, organization, marketplace, tenancy, invoice/payment, tenant privacy | Yes for affected critical journey |
| T4 Full regression | Main merge/nightly | Full E2E, integration, security matrix and migration upgrade suite | Yes at configured release gate |
| T5 Operational | Scheduled/release candidate | Load, soak, restore, disaster recovery, reconciliation and incident tabletop | Yes before production launch or relevant high-risk change |

Do not run every long-running recovery/load suite for a CSS-only change. Conversely, do not skip payment, tenancy, authorization or migration integration tests when the corresponding code changes.

### 36.1 Test impact mapping

A pull request must identify affected domains and select required suites. Example:
- permissions, route guards or session code → authentication + authorization + cross-tenant tests;
- invoice/payment/ledger code → PostgreSQL + idempotency + concurrency + payment failure injection;
- worker/outbox code → worker integration + duplicate/replay + crash recovery;
- schema/migration code → clean install + upgrade + constraints + rollback/forward-fix review;
- file/storage code → upload/download + quarantine + tenant scope + retention/legal hold;
- frontend state/navigation code → component + cache isolation + relevant Playwright journeys.

A path-based CI selector may help, but its configuration must be reviewed so a renamed/shared dependency does not cause required tests to be skipped. The safe fallback for uncertain impact is to run the broader suite.

### 36.2 Failure policy

A required test suite that fails or cannot run is not a pass. Report it as failed or blocked with a reason and owner. Do not silently continue a release because a service container did not start or a test command was missing.

## 37. API and application test harness requirements

### 37.1 API contract harness

The API test harness must exercise the same route adapters, validation, authentication, authorization and response serializer used in runtime. Avoid testing only a mocked controller function if the security boundary lives in middleware or the repository layer.

Reusable assertions should verify:
- HTTP status;
- canonical success/error envelope;
- X-Request-Id equals meta.requestId;
- stable error code;
- response schema;
- no forbidden fields;
- cache/security headers;
- idempotency replay semantics;
- caller scope and permission enforcement.

The harness should support authenticated actors, unauthenticated requests, invalid/expired sessions, cross-organization attempts, rate-limit responses and provider-signed webhook requests.

### 37.2 Application harness

Use production application use cases with controlled repository/provider ports. Replace external providers, not the domain rule being tested. For transaction behavior, use PostgreSQL integration tests instead of pretending an in-memory fake can prove atomicity.

### 37.3 Response contract assertions

Avoid fragile full-response snapshots for large objects. Prefer explicit assertions on required fields, nullable/optional behavior, error codes, money/date serialization and forbidden fields. Snapshot only stable, privacy-safe, deliberately versioned public representations.

## 38. Deterministic concurrency test recipes

Use real PostgreSQL transactions and explicit synchronization barriers/latches to coordinate competing operations. Do not use arbitrary sleep calls as a concurrency mechanism.

For each contested operation:
1. create one valid initial resource state;
2. prepare two or more independent actors/requests;
3. pause each execution at a known pre-commit boundary using a test-only repository/provider hook or barrier;
4. release participants together;
5. await every result;
6. read authoritative rows using a fresh database connection;
7. assert the invariant, number of successful commands and durable audit/outbox/ledger effects.

Examples:
- Two tenancy-activation commands for the same exclusive unit: at most one succeeds.
- Two payment allocations competing for the same unapplied amount: total committed allocation never exceeds the confirmed payment amount.
- Two refund requests competing for the refundable balance: committed refunds never exceed the allowed amount.
- Two identical idempotency requests: one logical operation exists and both responses resolve to it.
- Webhook and reconciliation worker racing: one payment finalization and one set of ledger effects exist.
- Membership revocation racing with document download: the request follows the documented authorization decision boundary; a request begun after revocation must be denied.
- Retention purge racing with legal hold: active hold prevents deletion under the required transactional policy.

Also test the losing request's public error/status and that retrying after refreshing state does not create a duplicate side effect.

## 39. Failure-injection matrix by trust boundary

Failure injection must occur at specific boundaries, not only by throwing a generic error from the top-level function.

| Boundary | Injected condition | Required assertion |
|---|---|---|
| Browser → API | Connection closes after request transmission | Client resolves operation state; no blind second mutation |
| API → PostgreSQL | Transaction fails before commit | Local state/audit/outbox roll back together |
| PostgreSQL → API | Commit succeeds but acknowledgement is lost | Lookup by original operation identity prevents duplicate write |
| API → payment provider | Provider accepts request but response times out | Attempt remains outcome-unknown; reconcile same provider operation |
| Provider → webhook | Duplicate/out-of-order signed event | Durable dedupe and domain state checks prevent duplicate effects |
| Webhook → inbox database | Database unavailable before durable insert | Provider receives retryable non-success response |
| Inbox → worker | Worker crashes before processing | Event remains recoverable and is reclaimed safely |
| Worker → provider | Provider accepts external effect; worker crashes before local completion | Recovery fetches/reconciles original operation; no duplicate charge/refund |
| Worker → PostgreSQL | Local transaction fails after external state confirmed | Retry/reconciliation repairs local records idempotently |
| API → object storage | Upload succeeds but client misses response | Finalization verifies existing object and does not create unsafe duplicate attachment |
| Quarantine → scanner | Scanner unavailable or timeout | Object remains quarantined/review-required, never clean by default |
| Notification provider | Provider accepts message but acknowledgement is lost | Delivery status remains ambiguous; resend policy avoids uncontrolled duplicate |
| Redis → worker | Queue unavailable or payload duplicated | PostgreSQL durable source allows later dispatch; consumer remains idempotent |
| Backup restore | Snapshot predates deletion/hold/payment events | Replay tombstones/holds and reconcile provider/ledger before reopening |

For each injected failure, capture request/job/operation identity, expected durable state, retry classification, recovery owner and evidence required to declare resolution.

## 40. Payment and ledger test oracle

Financial tests must assert both the domain record and the accounting consequences.

For every successful collection/allocation/refund/deposit operation, verify:
- operation and provider identity;
- amount and currency;
- source invoice/payment/refund references;
- allocation totals and remaining unapplied funds;
- correct debit/credit accounts under the approved financial model;
- journal balance per currency;
- idempotency identity and stored result;
- audit event and required outbox event;
- invoice/tenant balance projection after authoritative recomputation;
- receipt/notification intent only after durable confirmation.

For every failed or unknown operation, verify:
- no success receipt or false paid state;
- no duplicate charge/refund/allocation;
- no silently discarded provider evidence;
- no unbalanced or partially committed local ledger;
- unknown stays distinct from known failed;
- reconciliation/manual-review path remains visible.

Use exact decimal assertions or integer minor-unit expectations under the centralized money policy. Do not compare formatted display strings as a substitute for financial equality.

## 41. Playwright fixture and browser isolation contract

### 41.1 Browser contexts

- Use a separate browser context per test so cookies, local storage, cache and service-worker state cannot leak.
- Use unique test users/organizations for parallel tests unless the scenario explicitly tests shared access.
- Keep test accounts synthetic and pre-provisioned through controlled test setup.
- Authenticate through the real login flow for authentication tests.
- For other tests, a test-only session bootstrap may be used only if it is impossible to deploy/enable in production, is isolated behind test environment controls and exercises the same server session validation and authorization middleware.
- Never create a production backdoor or a public route that accepts a user ID/role and issues a session.

### 41.2 Browser assertions

Prefer accessible locators and user-visible behavior:
- role and accessible name;
- label and form validation;
- visible pending/error/unknown/empty/success states;
- keyboard focus and dialog behavior;
- navigation and deep-link permissions;
- mobile viewport layout and overflow;
- appropriate loading and retry affordances.

Avoid brittle CSS selectors or tests that inspect private React state. Use API/database assertions in a separate test helper to verify authoritative outcomes after the browser action.

### 41.3 Browser/network control

- Route only external provider domains or approved third-party requests to deterministic stubs in E2E.
- Do not intercept the Nestora API in a way that skips the backend when testing a complete business journey.
- Capture trace/video only on failure or where the suite requires it.
- Scrub authentication headers/cookies from attachments.
- Ensure the browser test runner cannot reach live payment capture, real SMS destinations or production storage.

## 42. Frontend state, cache and error-state tests

Extend component and E2E coverage to prove:
- two authenticated users cannot share private TanStack Query cache;
- an organization switch clears old scoped cache before new private content renders;
- a late response from a previous scope cannot repopulate current cache;
- role downgrade or session revoke causes revalidation and denies protected API requests;
- cross-tab logout prompts other tabs to clear private state/revalidate;
- SSR hydration for one identity cannot be reused for another request;
- dirty form values survive background refetch and 409/412 version conflict;
- validation details map to correct public DTO fields;
- a network timeout on a critical mutation remains unknown;
- same logical operation key is reused for safe status resolution;
- generic query retry policy does not replay mutation commands;
- polling stops on terminal state, timeout, logout, scope switch and unmount;
- private cache and sensitive drafts are not restored from browser persistence.

Tests must verify the visible message and the underlying server-authoritative state. A UI showing "success" while the server remains pending is a failure even if the component test passes.

## 43. Accessibility and responsive regression contract

For each modified interactive page/component:
- run automated axe checks against representative rendered states;
- test keyboard-only navigation, focus order and visible focus;
- verify dialogs trap/restore focus and are dismissible according to their interaction model;
- verify form labels, error association and announcement behavior;
- verify contrast and non-color status indicators;
- verify zoom/reflow and no unintended horizontal overflow at supported viewport sizes;
- test touch target usability and mobile navigation;
- manually review high-impact flows with screen-reader/keyboard support.

Automation is a regression aid, not a certification. Manual review is required for critical sign-in, application, payment, document and administrative workflows.

## 44. Mutation testing and test-oracle quality

For high-risk domain modules, consider mutation testing during scheduled/release verification. The goal is to identify tests that pass even when a rule is deliberately altered.

Prioritize:
- permission predicates;
- tenancy overlap boundaries;
- invoice/payment/refund limits;
- ledger balancing;
- webhook signature/deduplication decisions;
- idempotency fingerprint comparisons;
- legal-hold/deletion checks;
- role and support-access expiry rules.

Do not make mutation testing a mandatory dependency for all UI components. First establish deterministic ordinary tests and review surviving mutations in high-risk modules. A mutation score is diagnostic evidence, not a replacement for domain review.

Every test oracle must cite the business rule, state transition, database constraint or API contract it is protecting. When a specification changes, review affected assertions rather than weakening them automatically.

## 45. Test ownership and failure triage

Each suite has an explicit owner:
- domain/application module owner for unit and use-case tests;
- database owner for constraint/migration/integration tests;
- API owner for transport/contract tests;
- frontend owner for component/cache/accessibility tests;
- payment/finance owner for payment, refund and ledger oracle;
- worker/integration owner for queue, retry and replay;
- security owner for abuse and isolation tests;
- operations owner for load, restore and incident exercises.

A failed CI run must be triaged as one of:
- product regression;
- test harness/fixture defect;
- environment/dependency failure;
- flaky/race condition;
- specification mismatch;
- expected failure with a documented issue and expiry.

The owner records evidence, affected commit, reproducer and next action. Do not relabel a product failure as "flaky" without reproducing and identifying the race/source.

## 46. Implementation readiness checklist for the test platform

Before relying on the testing strategy:
- [ ] compatible Vitest and React Testing Library versions selected and committed;
- [ ] Playwright config and supported browser matrix committed;
- [ ] PostgreSQL test service/version and isolated DB lifecycle implemented;
- [ ] Redis test service or compatible deterministic queue harness implemented;
- [ ] test database safety guard prevents production connection;
- [ ] typed actor/factory helpers created without production bypass endpoints;
- [ ] provider/storage/messaging fakes implement the real adapter contracts;
- [ ] time/random/network/concurrency controls are available;
- [ ] scripts and CI jobs match actual config;
- [ ] test artifacts redact credentials and sensitive personal data;
- [ ] critical payment, tenant-isolation, migration and recovery suites have named owners.

Do not mark any checkbox complete until the corresponding config, code or CI evidence exists in the repository.

## 47. AI and developer test implementation instructions

- Inspect the current repository, package scripts, versions and configuration before writing a test.
- Do not assume a package is installed because this document recommends it.
- Use real PostgreSQL for guarantees that depend on PostgreSQL.
- Use a test actor/session recognized by the real server authorization path.
- Do not mock the permission or financial rule whose behavior is under test.
- Make every parallel test own its data, browser context, ports and object namespace.
- Use barriers/latches for race tests; never rely on arbitrary sleep.
- Keep provider simulations deterministic and able to model accepted-but-response-lost scenarios.
- Verify durable database/ledger state after retry/replay, not only return values.
- Ensure critical UI displays unknown outcomes accurately and never starts a second charge automatically.
- Add regression tests for every fixed defect.
- Attach the exact PR/test evidence for security and release gate claims.
- Update test strategy when business rules, routes, database constraints or integration semantics change.
- Never mark the strategy's target tooling or a release gate as implemented without repository/CI evidence.
