# Nestora — Database Seeding and Test Fixtures

**Status:** Data setup, synthetic seed and fixture specification  
**Database target:** PostgreSQL · Prisma after exact ORM major is approved  
**Environments:** Local · CI/Test · Preview · Staging · Production  
**Data policy:** Synthetic by default; real customer data is prohibited in development and test fixtures  
**Related specifications:** DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, DATABASE-MIGRATIONS.md, TESTING.md, ENVIRONMENT-CONFIGURATION.md, AUTHENTICATION.md, AUTHORIZATION.md, ROLE-PERMISSIONS-MATRIX.md, FINANCIAL-DOMAIN.md, PAYMENT-FLOWS.md, WEBHOOKS-AND-IDEMPOTENCY.md and DEVELOPMENT-WORKFLOW.md

> This document defines what data may be seeded, how seed execution is made safe, and how test fixtures differ from demo/bootstrap data. It does not claim Prisma, a seed script, database tooling or test harness is configured. The exact seed command must be chosen only after pinning the Prisma major and implementing the corresponding scripts.

---

## 1. Purpose and separation of data setup types

Nestora needs repeatable data for local development, automated tests, Preview reviews and Staging rehearsals. Those environments have different trust and persistence requirements. A single script that creates an administrator, tenant, properties, invoices and payments everywhere is unsafe.

Use four distinct mechanisms:

| Mechanism | Purpose | Allowed environments | Data lifetime |
|---|---|---|---|
| **Reference/catalog seed** | Stable system-owned lookup data required for the application to operate | Local, CI/Test, Preview, Staging; Production only through reviewed deployment/bootstrap policy | Durable and versioned |
| **Demo/development seed** | Human-readable sample workspace and synthetic rental lifecycle for local UI development | Local only by default; Preview only by explicit isolated opt-in | Disposable |
| **Test fixture/factory** | Create the minimum valid state needed by an isolated test | CI/Test and local test database | Test/run scoped and cleaned up |
| **Privileged account bootstrap** | Establish the first platform Super Admin or a new emergency administrator through a controlled process | Explicit one-time controlled operation, never automatic application startup | Auditable, high privilege |

These are not interchangeable:
- A fixture is not a shared demo dataset.
- A demo user is not a real operator account.
- A role/permission catalog is not an administrator account.
- A Production bootstrap is not a routine seed.
- A test payment row is not evidence of a real provider transaction.

The seed strategy must match the authority and lifecycle of the records being created.

## 2. Non-negotiable safety rules

1. **Production safety comes first.** Demo/test seed and reset operations must fail closed in Production.
2. **No real personal data.** Use synthetic names, email addresses, phone numbers, addresses and documents.
3. **No real credentials.** Never seed a known password, reusable OTP, session token, API key, webhook secret or payment credential.
4. **No automatic Super Admin.** Application startup and ordinary seed execution must never create a privileged platform administrator.
5. **No fake financial success.** Demo/test payment fixtures must be clearly synthetic and must not impersonate provider success.
6. **Idempotent reruns.** Re-running an approved seed must not create duplicate users, organizations, roles, permissions or reference records.
7. **Explicit environment targeting.** The target database/environment is validated from trusted process configuration and connection identity, not a CLI-supplied label alone.
8. **Isolated cleanup.** A test cleans only data it owns; broad truncation/reset is forbidden against shared environments.
9. **Schema-first.** Migrations run before seeds. Seed scripts must not replace schema migrations or silently repair schema drift.
10. **Versioned ownership.** Every seeded record has a documented owner, key, update policy and deletion policy.
11. **No production demo data.** Demo workspaces, sample tenants, sample invoices and sample payments are never created in Production.
12. **Evidence before claims.** A seed plan or example does not mean the script is implemented or has run.

## 3. Current repository status

At the time of this document review:
- The root app uses npm and has a package lockfile.
- The inspected root package manifest does not declare Prisma or a seed command.
- The exact Prisma ORM major has not been selected in the implementation baseline.
- No verified seed file or database bootstrap script was found through the checked paths.
- TESTING.md defines a target fixture/factory contract, but a documented contract is not proof of a working fixture harness.

Therefore the sections below are the required design for implementation. Do not add a made-up command such as \`npm run db:seed\` until the chosen Prisma/tooling version and script actually exist.

## 4. Data categories and ownership

### 4.1 Reference/catalog data

Reference data is controlled by code/release policy and generally changes through versioned seed updates or migrations.

Potential examples:
- Stable permission definitions and permission metadata.
- Built-in/system role templates where the selected role model requires them.
- Static domain code catalogs that are not better represented as PostgreSQL enums.
- Internal platform configuration records with no secret values.
- Currency/locale/timezone metadata only if the application chooses to store a maintained catalog rather than use a library/runtime source.

Reference data must not contain:
- User passwords, OTP values, session tokens or recovery secrets.
- Real customer or staff identities.
- Live provider references or payment credentials.
- Demo properties or rental transactions.
- Unapproved SaaS plan names, prices, quotas or commercial promises.

### 4.2 Demo data

Demo data is optional synthetic data for local UI and manual workflow exploration. It may include:
- A clearly labelled demo organization and demo owner.
- Synthetic staff with representative role grants.
- Properties, buildings, floors and rental units.
- Draft/published listings and sample applicant workflows.
- Synthetic tenant profiles, occupants, agreements and tenancies.
- Rent schedules and sample invoices.
- Clearly labelled fake payment attempts, payment records, allocations, refunds and balanced journals.
- Maintenance requests and notification delivery examples.
- Private file metadata referencing synthetic test objects only.

Demo data must be visibly distinguishable from real workspace/customer data through a dedicated marker or isolated namespace. If the production schema has no demo marker, keep demo records isolated by a local-only database or a clearly dedicated demo organization that cannot be confused with customer workspaces. Do not add a persistent schema field solely for convenience without reviewing the domain model.

### 4.3 Test fixtures

Fixtures should create the smallest valid state needed for a test and return narrow references, not a giant mutable global object graph.

Factories belong to the test harness and should invoke domain builders/use cases when the test is intended to exercise those behaviors. They may use lower-level persistence helpers for setup only where the test clearly isolates a different invariant.

A fixture must not bypass the behavior under test. For example:
- To test owner onboarding, use the registration/workspace path or test the owner invariant separately; do not insert an already-active owner and claim onboarding passed.
- To test permission evaluation, use a real test identity/membership/grant recognized by the server policy; do not pass a client-supplied role.
- To test webhook verification, submit a signed raw test payload to the actual verifier; do not insert an already-verified event and claim signature verification passed.
- To test ledger posting, create balanced entries through the posting path or deliberately attempt an invalid journal at the database boundary.

### 4.4 Privileged account bootstrap

The first platform Super Admin is an operational trust-root decision, not ordinary reference data.

Required policy:
- No default Super Admin is created by application startup, normal local demo seed or recurring production seed.
- A controlled bootstrap operation must be explicitly invoked by an authorized operator after infrastructure and identity requirements are ready.
- The bootstrap process must verify the target environment and target user identity through an out-of-band approved procedure.
- The initial account must use a verified identity and secure password setup/invitation flow; do not write a known password into a script or repository.
- Require MFA/step-up enrollment before privileged platform actions are enabled, according to ADMIN-GOVERNANCE.md.
- Create the platform grant with least privilege and required approval/reason metadata.
- Write an audit event identifying the bootstrap operation, actor/operator, target account and environment.
- Make repeat execution safe: it must not silently create additional Super Admin grants or broaden an existing user's privilege.
- Preserve break-glass recovery as a separate, reviewed procedure with short-lived access and post-use review.

If bootstrap is unavailable, fail with actionable instructions. Never silently fall back to a hard-coded administrator.

## 5. Environment policy matrix

| Environment | Reference seed | Demo seed | Test fixtures/factories | Privileged bootstrap |
|---|---|---|---|---|
| Local development | Allowed after migrations | Allowed by explicit command/opt-in | Allowed in disposable local test DB | Only when intentionally testing platform governance with synthetic identity |
| CI/Test | Allowed if the test schema requires it | No shared demo seed by default | Required, isolated per run/worker | Dedicated synthetic test grant only; never Production identity |
| Preview | Only when the app needs reference rows | Optional only in a dedicated isolated Preview database and protected review context | E2E setup only; clean up or expire after test | Prohibited |
| Staging | Controlled reference data | Normally no demo workspaces; use synthetic scenario data only if clearly segregated | Isolated E2E setup with cleanup/retention | Separate explicit staging-only test bootstrap if required; not a Production account |
| Production | Only reviewed mandatory catalog/bootstrap data | Prohibited | Prohibited | Separate controlled one-time procedure with approval and audit |

### 5.1 Environment is not caller-controlled

The seed process must read validated process configuration. It must not decide that the database is safe because a caller supplied \`--env local\`.

At minimum, verify:
- APP_ENV is an allowed value.
- NODE_ENV and framework runtime mode are consistent.
- The seed mode is permitted for APP_ENV.
- The connection target matches the approved host/database/cluster identity for that environment.
- The database role is appropriate for the operation.
- Production host/database patterns are explicitly denied to demo/test/reset commands.
- No fallback to a default database URL exists.

A local label pointed at a Production connection must still be rejected.

## 6. Seed command and execution interface

Use separate commands/modes. Exact npm script names should be added only when implementation exists.

Conceptual interface:

| Operation | Intended purpose | Safety level |
|---|---|---|
| \`seed:reference\` | Upsert code-owned reference/catalog rows | Controlled |
| \`seed:demo\` | Create synthetic demo scenario data | Local-only; explicit opt-in |
| \`test:fixtures\` | Run factories through the test harness | Test DB only |
| \`admin:bootstrap\` | One-time privileged account setup | High-risk, operator-controlled |
| \`db:reset:test\` | Recreate a disposable test database/schema | Test only; hard guard |
| \`demo:reset\` | Remove a known demo namespace | Local only; exact scope |

Do not combine these into a single command with an ambiguous \`--all\` option.

### 6.1 Safe command behavior

Every destructive or data-generating command should:
1. Print the operation mode and non-secret environment identity.
2. Resolve and validate the target database identity.
3. Verify that the operation is permitted in the target environment.
4. Require an explicit opt-in for demo/reset/bootstrap operations.
5. Refuse if the connection identity is missing, ambiguous or inconsistent.
6. Refuse if the database role has broader privileges than required where the check is available.
7. Use transactions/batches and idempotency appropriate to the operation.
8. Record structured progress and counts without printing personal/secret values.
9. Exit non-zero on partial failure unless the operation has a documented resumable checkpoint.
10. Produce a safe summary with created/updated/skipped counts and run ID.

No command should print a full database URL, password, OTP, session token, API key or raw personal record.

### 6.2 Confirmation is not the safety boundary

An interactive prompt such as "Are you sure?" is useful but insufficient. CI is non-interactive, flags can be copied incorrectly and environment labels can be wrong. Protection must be enforced in code using trusted configuration and database-target checks. Production denial for demo/reset/test modes must be unconditional.

## 7. Dependency ordering

Seeds must respect foreign-key and business dependency order. This is an illustrative dependency graph; the actual schema is canonical.

\`\`\`mermaid
flowchart TD
  M["Apply schema migrations"]
  P["System permissions / stable catalogs"]
  R["Built-in role templates"]
  U["Synthetic test users and verification state"]
  O["Organizations"]
  OM["Memberships and owner relationship"]
  G["Role grants and property assignments"]
  I["Properties, buildings, floors, units"]
  L["Listings and media metadata"]
  A["Applicants and applications"]
  T["Tenant profiles and verified account links"]
  TE["Tenancies, occupants and agreements"]
  B["Rent schedules and invoices"]
  PA["Payment attempts and confirmed test payments"]
  AC["Allocations, deposits and balanced ledger"]
  OP["Maintenance, notifications and operations"]

  M --> P --> R
  R --> U --> O --> OM --> G
  G --> I --> L --> A
  I --> T --> TE --> B --> PA --> AC
  TE --> OP
\`\`\`

### 7.1 Recommended order

1. Apply reviewed schema migrations.
2. Insert/update stable permission catalog entries.
3. Insert/update approved built-in role templates and their permission mappings.
4. Create synthetic users/credentials only for local/demo/test modes.
5. Establish organizations/workspaces.
6. Create active memberships and ensure the primary-owner invariant.
7. Apply organization role grants and property assignments.
8. Create properties, optional building/floor hierarchy and units.
9. Create listing drafts and synthetic media metadata.
10. Create applicant identities and applications where scenario requires them.
11. Create tenant profiles and verified account links only when the scenario requires those relationships.
12. Create tenancy, occupants, agreement/version/signer records in valid lifecycle states.
13. Create rent schedule versions and invoices.
14. Create payment attempts/confirmed test payments via a dedicated fake-provider/test pathway.
15. Create allocations, deposits and balanced ledger journals through valid application/domain setup paths.
16. Create maintenance/notification scenarios and test file metadata.
17. Verify invariants and print a safe summary.

Do not create a payment/ledger child before its invoice/payment/organization relationships exist. Do not create a tenancy from an application unless the scenario explicitly exercises the approved conversion workflow.

## 8. Reference data: roles and permissions

### 8.1 Permissions

Permission keys are global, stable identifiers defined by ROLE-PERMISSIONS-MATRIX.md and API-ROUTES.md.

Seed rules:
- Use the canonical permission key as an idempotent natural key.
- Include security plane, resource/action metadata and description where the schema supports it.
- Do not change the meaning of an existing permission key in a seed update.
- Do not delete a permission merely because a route temporarily stopped using it; deprecation and removal require code/docs migration.
- Fail validation when a route references an unknown permission key.
- Keep platform permission catalog and organization permission grants in separate security planes.

### 8.2 Built-in role templates

Potential role templates include the approved organization staff roles and platform role definitions. Role assignment and scope remain separate.

- Primary Owner, Manager, Accountant and Operations Staff belong to the organization plane.
- Platform Super Admin, Platform Admin, Support Agent, Finance Operations and Trust & Safety belong to the platform plane.
- Tenant is a relationship-based principal, not an organization staff role.
- Public visitor has no persisted role grant by default.
- Property assignment is a separate scope relation; a Manager role alone must not grant every property.
- Support access is a separate, case-scoped, time-limited grant and is not seeded as permanent organization access.

A reference seed may create role definitions. It must not grant a real user a privileged platform role.

### 8.3 Permission reconciliation

Add validation tests that compare:
- route permission keys;
- role matrix permission catalog;
- seed catalog values;
- application policy references.

The test should fail on missing/unknown permission keys, duplicate keys, accidental security-plane mismatch or an unintended role permission change.

## 9. Organization and user scenarios

### 9.1 Local demo identities

A local demo scenario may create:
- Demo Owner A with Organization A.
- Demo Owner B with Organization B.
- A user belonging to more than one organization.
- Manager assigned to Property A only.
- Manager assigned to a different property.
- Accountant with limited finance grants.
- Operations Staff with maintenance scope.
- Tenant A and Tenant B belonging to different organizations.
- Applicants A and B with separate application ownership.

These identities exist to explore workflows and demonstrate authorization boundaries. Their emails/phones must use reserved synthetic/testing values and must not map to real people. They must not be usable against an external SMS/email provider or Production deployment.

### 9.2 Account verification state

Do not create a verified account merely by setting a boolean in a generic user seed if the test intends to validate OTP registration.

Separate scenarios:
- unverified registrant with pending challenge;
- verified user created through the verification flow;
- verified test actor created through a controlled test builder when the test is about another feature;
- expired/locked/superseded challenge;
- revoked or suspended account/session.

Use valid challenge state and audit/delivery history where those records are part of the behavior under test. Never seed a reusable known OTP into Preview or Production.

### 9.3 Primary owner invariant

Workspace creation must preserve exactly one active primary owner according to DATABASE-CONSTRAINTS.md.

A demo seed must:
- create the owner user;
- create the organization;
- create the owner membership/role relationship;
- establish the authoritative primary-owner relation;
- persist required audit/creation history where the normal application path requires it;
- verify that exactly one eligible owner exists at commit.

Do not independently set organization.primary_owner_id and a separate membership owner flag unless the approved schema constraint synchronizes them. A seed that violates the chosen owner-membership model must fail, not "fix" it by arbitrary updates.

## 10. Property, listing and tenancy demo scenarios

A representative local scenario can contain:

### Organization A
- Two synthetic properties.
- Several units with distinct types, statuses and rent amounts.
- One draft listing and one eligible published listing.
- One archived unit that cannot be published.
- Staff members with different property assignments.
- One applicant awaiting review and one application in an approved/converted example state, if the state machine permits the setup.

### Organization B
- Separate owner and staff identities.
- A property and unit with no relationship to Organization A.
- A tenant and maintenance request for negative isolation testing.

### Tenant/tenancy states
Use distinct scenarios rather than forcing every state into one aggregate:
- tenant profile without a user account;
- verified tenant profile linked to a synthetic account;
- future tenancy;
- active tenancy;
- ended tenancy with historical agreement/invoice references;
- agreement version in draft/pending signature/executed states only where all required signer/history fields are valid.

Do not create impossible lifecycle combinations, such as an executed agreement without its required signatures/evidence or an active exclusive tenancy on an ineligible unit. Use transition workflows or explicitly documented fixture builders that preserve the invariants under test.

## 11. Financial and payment fixtures

Financial fixtures are especially sensitive. Demo/test data must be synthetic, internally consistent and clearly marked as non-provider evidence.

### 11.1 Allowed scenarios

A test/demo setup may include:
- rent schedule with approved effective dates;
- draft/issued invoice fixtures;
- unpaid, partially paid, paid, overdue and voided/credited invoice cases only when supported by the canonical lifecycle;
- payment attempts in created, checkout pending, unknown, failed and succeeded states;
- fake provider references with an unmistakable test namespace;
- allocations that do not exceed payment amount or invoice due;
- refund requests/confirmed test refunds within refundable balance;
- deposit receipt/deduction/refund fixtures;
- expense entries and balanced ledger journals.

### 11.2 Never fake provider proof

- Do not set a provider payment reference that could collide with a real provider reference.
- Do not call the live gateway from a seed script.
- Do not synthesize a webhook and claim provider signature verification passed.
- Do not mark a payment as succeeded in a test of the provider callback/verification path without going through the fake provider adapter or verifier test harness.
- Clearly distinguish \`provider_mode=test\`, fake gateway references and synthetic rows from live provider outcomes.
- Do not import Production webhook payloads into local fixtures.
- Never store live card, UPI, bank or payment credentials in fixture files.

For a test of payment finalization, use the dedicated fake provider contract and call the same application finalization path with test evidence. For a test of signature validation, construct a test signature using a test-only secret and call the real verifier. For a test of external reconciliation, use a sandbox/test provider account and isolated environment.

### 11.3 Ledger fixture integrity

- Use the same approved chart-of-accounts model as production code.
- Every posted fixture journal balances debits and credits per currency.
- Each line has positive amount and a valid debit/credit side.
- Deposit liability remains separate from rental income.
- Use reversals/adjustments for correction scenarios; do not mutate posted history.
- Use unique source/idempotency keys in the test namespace.
- Assert balances after seed completion and in fixture teardown where relevant.

A seed script must not bypass database constraints or invoke raw SQL that disables integrity protections.

## 12. Subscription and plan data

The PRD explicitly leaves final plan names, prices, commissions and usage limits as future commercial decisions. Therefore:

- Do not invent Starter/Pro/Enterprise plans or seed unapproved prices/quotas.
- Do not treat a temporary feature flag as a subscription entitlement.
- Seed plan catalog entries only after Product/Finance approves plan IDs, prices, currency, billing cadence, entitlements, trial/grace/suspension rules and effective dates.
- Keep Nestora subscription invoices/payments separate from rental invoices/payments.
- A test may create an explicitly named synthetic plan fixture for a unit test without making it a real commercial offering.
- Production plan/catalog updates require a reviewed change and release record.

If the application needs an empty catalog state, that should be a supported product state rather than silently inventing default pricing.

## 13. Synthetic data generation and privacy

Use synthetic values that cannot accidentally contact or identify real customers.

### 13.1 Identity data

- Use reserved/test-controlled email domains such as \`example.invalid\` or a dedicated non-deliverable test domain approved by the team.
- Use test-only phone numbers accepted by the fake verification provider; do not invent a real person's number or send messages to random +91 numbers.
- Names should be obviously synthetic or from a deterministic fictional dataset.
- Passwords used by automated tests must be generated or injected at test runtime and never reused in Production.
- Session/OTP/reset tokens exist only in process memory/test harness and are not printed or persisted in fixtures.

### 13.2 Address and property data

- Use synthetic property names and clearly fictional addresses.
- Do not use real customer addresses, precise coordinates, access codes or photographs.
- If location search needs geospatial data, use public/synthetic coordinates specifically selected for testing and do not associate them with a person.
- Use generated documents/watermarked fake files; never copy a real lease, identity card, utility bill or bank statement into the repository.

### 13.3 Payment and communication data

- Provider refs use a test-only prefix/namespace.
- Use fake gateway, fake SMS/email transports or isolated sandbox accounts.
- Prevent test jobs from sending real notifications.
- CI secrets are test-only and scoped to the job/environment that needs them.
- Redact test tokens/phone/email from workflow logs where appropriate.

### 13.4 Synthetic-data validation

Add a CI check when fixture tooling exists to detect:
- suspicious live-looking credentials or private keys;
- real provider key patterns;
- raw OTP/session/reset tokens;
- prohibited Production host/database references;
- unexpected image/document binaries;
- duplicate test phone/email values in concurrently executed fixtures.

Do not rely on string scans alone to prove privacy. Review generated fixtures and provider routing.

## 14. Idempotency and seed updates

Reference seeds and demo seeds have different update semantics.

### 14.1 Reference seed

- Use a stable natural key such as permission key or immutable catalog code.
- Upsert only fields owned by the seed definition.
- Do not overwrite runtime-managed fields, user changes or audit history.
- Never delete unknown rows as a "sync" operation.
- Make deprecation explicit; preserve old identifiers until all code references are removed.
- Validate that duplicate keys cannot exist.
- Use a transaction for related catalog changes.
- Report inserted/updated/unchanged counts.

### 14.2 Demo seed

- Use a dedicated demo namespace/organization key.
- Upsert only that namespace.
- Never match real users by email/phone and silently convert them into demo identities.
- On collision with a non-demo record, stop and require operator review.
- Never mutate non-demo rows.
- Provide an explicit reset that deletes only the known demo namespace and dependent demo-owned objects.
- Prefer a fresh disposable database over destructive cleanup in shared Preview/Staging.
- Reset must not delete reference catalog, test harness state or real user data.

### 14.3 Test fixture factories

- Use a unique run ID and test/worker namespace.
- Generate unique email/phone/provider refs per test or worker.
- Return minimal IDs/references needed by the test.
- Avoid shared mutable global singleton fixtures.
- Use transaction rollback only when the test semantics and framework allow it; do not assume rollback cleans queues, object storage or external provider state.
- Cleanup only rows/objects created by that test/run.
- Preserve failing-test artifacts safely and expire them under retention policy.

## 15. Test factory architecture

The exact folder path must follow FOLDER-STRUCTURE.md and the test framework adopted in M0. The following is conceptual, not proof that these folders or packages exist:

~~~text
tests/
  factories/
    identity.factory.ts
    organization.factory.ts
    access-control.factory.ts
    property.factory.ts
    marketplace.factory.ts
    tenancy.factory.ts
    billing.factory.ts
    payment.factory.ts
    accounting.factory.ts
    operations.factory.ts
    documents.factory.ts
    platform.factory.ts
  fixtures/
    scenario.builders.ts
    test-identities.ts
    fake-provider.references.ts
  support/
    test-database.ts
    test-run-context.ts
    cleanup.ts
~~~

Prefer explicit builder functions over a generic factory DSL. Each factory should:
- accept only the options required for the scenario;
- generate unique IDs and natural keys;
- create valid parent relationships first;
- return a typed narrow reference;
- record ownership/run ID for cleanup;
- avoid automatically creating unrelated domains;
- expose invalid-state helpers only when testing the rejection boundary.

### 15.1 Typed fixture reference example

~~~ts
export type OrganizationFixture = {
  organizationId: string;
  ownerUserId: string;
  ownerMembershipId: string;
};

export type PropertyFixture = {
  organizationId: string;
  propertyId: string;
  unitIds: readonly string[];
};

export type TenantFixture = {
  organizationId: string;
  tenantProfileId: string;
  linkedUserId: string | null;
};

export type PaymentFixture = {
  organizationId: string;
  invoiceId: string;
  paymentAttemptId: string;
  paymentId: string | null;
  providerMode: "fake" | "sandbox";
};
~~~

Do not put raw passwords, OTPs, session cookies, provider secrets or full ORM record graphs in these returned objects.

### 15.2 Scenario builders

Scenario builders should express a recognizable business starting point:
- owner workspace with inventory;
- listing ready for publication;
- applicant awaiting review;
- active tenancy with current rent schedule;
- overdue invoice with partial allocation;
- payment outcome unknown and awaiting reconciliation;
- maintenance request assigned to staff;
- tenant from another organization for isolation tests;
- platform support case with an expiring grant.

A builder should not silently complete a workflow the test intends to test. For example, the "listing ready for publication" builder may create a valid draft; the publication test must still execute the publish command.

## 16. Test isolation and parallel execution

Each test run and parallel worker must have a unique ownership namespace.

Required controls:
- Separate disposable database/schema per worker where feasible, or an equally strong row namespace with transaction/cleanup guarantees.
- Unique user email, phone and external reference per run/worker.
- No shared mutable singleton fixture objects.
- Cleanup scoped by run ID and foreign-key dependency order.
- Unique object-storage prefix/test bucket per run.
- Fake provider transport that records requests without contacting live services.
- Queue namespace isolated per run and fully drained/cleaned after tests.
- No broad table truncation against shared Staging or Production.
- No resetting a shared database while other jobs may be using it.

If a test fails, preserve enough safe evidence to reproduce it without preserving secrets or personal data.

## 17. Reset and cleanup operations

### 17.1 Test database reset

A reset command may exist only for an explicitly disposable test database. It must validate:
- APP_ENV=test or the dedicated test runner identity;
- database host and database name match the approved test target;
- connection role is not a Production/runtime credential;
- destructive operation is explicitly requested;
- no shared service/database is targeted.

The reset must refuse when any check is missing, ambiguous or inconsistent.

### 17.2 Demo reset

Demo reset:
- requires local environment and explicit opt-in;
- identifies the demo organization by immutable seed namespace/key;
- verifies the organization is marked/owned as demo according to the implemented model;
- deletes only demo-owned records and demo object prefixes;
- follows foreign-key order and respects immutable financial/audit record policy;
- never deletes global permission/reference catalogs;
- refuses if any target record is linked to a non-demo user/resource or real external provider reference.

Where demo financial history is present, prefer dropping the entire disposable local database. Do not run ad hoc destructive deletes against shared environments.

### 17.3 Production

Production must reject:
- demo seed;
- fixture seed;
- test reset;
- broad truncate/drop/delete cleanup;
- synthetic users/properties/tenancies/payments;
- any command with a local/Preview/Staging target label but Production database identity.

A deliberate Production reference-data migration/bootstrap is separate, reviewed, least-privilege and auditable.

## 18. Seed verification and invariant checks

After seeding, run read-only assertions appropriate to the operation.

Reference catalog:
- required permission keys exist exactly once;
- role template keys are unique;
- security plane metadata is consistent;
- no role receives an unintended privilege.

Organization/demo:
- each organization has exactly one eligible primary owner;
- owner is an active member of the same organization;
- every organization-owned child references a parent in the same organization;
- property assignments belong to members of that organization;
- listing publication eligibility matches unit state;
- no invalid overlapping exclusive active tenancies exist.

Financial:
- allocations do not exceed payment/invoice balances;
- refund totals do not exceed refundable collection;
- all posted journals balance by currency;
- deposit liability is not classified as rental income;
- no payment is represented as real provider-confirmed evidence unless a sandbox/fake test flow produced that evidence.

Environment/privacy:
- no email/phone collides with prohibited real identities;
- all provider refs carry test namespace;
- no secret/token/OTP appears in seed output;
- all demo rows belong to the dedicated demo namespace;
- no Production connection was used.

A failed invariant check must make the seed fail non-zero. Do not silently continue with partial inconsistent data.

## 19. Observability and seed run reporting

A seed execution should report:
- operation name and version;
- run ID;
- non-secret APP_ENV and service identity;
- target database identity in redacted form;
- migration/schema version;
- inserted/updated/unchanged/skipped counts;
- validation results;
- elapsed duration;
- failure stage and safe correlation ID.

Do not report:
- full DATABASE_URL or REDIS_URL;
- passwords or hashes;
- OTP, reset or session token;
- private user documents;
- full payment/provider payloads;
- unnecessary contact data.

For resumable reference/demo seeds, persist a run/checkpoint only if it cannot create an authorization bypass or leave partial data in an invalid state. Use transactions for atomic catalog groups; for large demo imports, use explicit checkpoints and idempotent batches.

## 20. CI/CD integration

When test/seed tooling is implemented:

### Pull request CI
- Build an ephemeral PostgreSQL database.
- Apply migrations from empty.
- Run reference seed if application startup/tests require catalog rows.
- Use test factories for each test, not a shared mutable demo seed.
- Run authorization and tenant-isolation fixtures.
- Use fake payment/SMS/email/storage adapters by default.
- Destroy the database and service namespace after the run.

### Preview
- Do not run demo seeds automatically in every Preview.
- If a demo scenario is required, use a dedicated isolated Preview dataset and explicit opt-in.
- Never expose Production secrets or external messaging destinations.
- Expire preview data and object prefixes according to policy.

### Staging
- Use controlled synthetic scenarios for E2E and release rehearsals.
- Ensure fixtures are isolated from any approved manual test accounts.
- Do not seed a platform Super Admin or any account with Production-equivalent access.
- Clean only the scenario namespace after test completion.
- Keep payment providers in sandbox mode.

### Production
- Never execute demo or test seed.
- Apply only approved reference/catalog changes or one-time privileged bootstrap procedures.
- Use a separate least-privilege job and audit record.
- Do not place an unrestricted seed command in the standard application build/start lifecycle.

---

## 21. Runbook: adding a new reference-data item

1. Decide whether the value is truly code-owned reference data or a product-managed entity.
2. Add it to the authoritative permission/catalog/schema specification.
3. Add a stable immutable key and documented meaning.
4. Define whether it is safe to modify/deprecate and how existing records behave.
5. Add an idempotent seed update or migration using the pinned toolchain.
6. Add validation tests for duplicates, missing keys and dependent role mappings.
7. Test on an empty database and an existing database.
8. Update the documentation and CI job.
9. Deploy through the approved migration/reference-data release step.
10. Verify the catalog after deployment and record evidence.

Do not use a seed update to silently change a permission's meaning or commercial plan pricing.

## 22. Runbook: adding a new demo scenario

1. Identify the user workflow and exact state that the scenario should represent.
2. Reuse existing factory/builders where possible.
3. Create only the parent and dependent records needed.
4. Use synthetic identities and fake provider references.
5. Give demo rows a stable namespace/marker.
6. Preserve all database constraints and business invariants.
7. Ensure the scenario does not bypass the command under test.
8. Add assertions for owner, tenant, permission and financial invariants.
9. Test repeat execution and scoped reset.
10. Keep it local-only unless Preview use is explicitly approved.

## 23. Runbook: adding a privileged platform bootstrap

1. Obtain explicit approval from the repository/product/security owner.
2. Verify Production/Staging/local target through independently checked connection identity.
3. Confirm the target user's identity and verified contact channel out of band.
4. Verify the account has completed the approved authentication setup.
5. Apply only the requested platform grant with least privilege.
6. Require MFA/step-up enrollment and approval metadata as policy requires.
7. Persist audit evidence atomically with the grant.
8. Verify no second active Super Admin was created unless approved.
9. Revoke temporary bootstrap operator credentials and close the procedure.
10. Conduct post-bootstrap review and record evidence.

Never put the account password, recovery code or MFA seed in SQL, seed files, workflow logs or repository secrets intended for ordinary test jobs.

---

## 24. Implementation sequence

The data setup capability should be implemented only after the underlying runtime and schema are real.

### Phase A — Foundation
- Confirm Node/npm version and runtime scripts.
- Pin Prisma major and migration workflow.
- Create database client and environment validation boundaries.
- Create a disposable PostgreSQL test database strategy.
- Add test framework and test-run context.
- Define APP_ENV and database identity safety checks.

### Phase B — Reference data
- Finalize permission key catalog and role mappings.
- Implement idempotent reference seed/upsert.
- Add schema/route/permission catalog consistency tests.
- Add a controlled execution mode and safe reporting.
- Decide whether any other code-owned catalog needs rows.

### Phase C — Test factories
- Add synthetic identity and organization builders.
- Add actor/security-plane fixtures.
- Add property/listing/tenant/tenancy builders.
- Add billing/payment/accounting fixture helpers.
- Add worker/webhook/document/operations fixtures.
- Add per-run isolation and cleanup.
- Test parallel execution and no real provider side effects.

### Phase D — Demo data
- Add local-only explicit demo seed.
- Add clear demo namespace/marker and collision detection.
- Add representative owner/staff/tenant workflows.
- Add repeat-run/upsert and scoped reset tests.
- Keep it separate from test fixture creation.

### Phase E — Controlled privileged bootstrap
- Resolve Super Admin enrollment/approval/MFA policy.
- Implement separate operator-controlled command or procedure.
- Add strong environment/database identity checks.
- Add audit and repeat-execution protection.
- Test in non-production first.
- Require a reviewed operational procedure before Production use.

Do not implement a privileged bootstrap until platform governance and authentication policy are approved.

---

## 25. Acceptance checklist

A seeding/fixture implementation is acceptable only when:

- [ ] Reference data, demo data, test factories and privileged bootstrap are separate mechanisms.
- [ ] Every operation has an explicit environment allow-list.
- [ ] Production refuses demo, fixture and destructive reset modes unconditionally.
- [ ] Target database identity is verified independently of the supplied CLI label.
- [ ] No secrets, credentials, raw OTPs or session tokens are stored in seed files.
- [ ] Synthetic emails, phones, properties, addresses and provider references are used.
- [ ] Reference seeds are idempotent and do not overwrite runtime-owned data.
- [ ] Demo seeds are namespaced, collision-safe, idempotent and locally resettable.
- [ ] Fixtures are minimal, per-test/per-run and safe under parallel execution.
- [ ] Actor fixtures are recognized by real server authorization logic.
- [ ] Workspace owner and tenant-isolation invariants are verified.
- [ ] Payment fixtures use fake/sandbox provider boundaries and do not claim live proof.
- [ ] Ledger journals balance per currency and preserve immutable history.
- [ ] Plan names/prices/entitlements are not invented before commercial approval.
- [ ] Privileged Super Admin bootstrap is never automatic and has an audit/review procedure.
- [ ] Seed output is structured and redacted.
- [ ] CI tests clean setup, rerun idempotency, concurrency and cleanup.
- [ ] Documentation and scripts match the exact pinned Prisma/runtime versions.
- [ ] No feature or milestone is marked implemented without linked test evidence.

---

## 26. Related documents and conflict handling

- PRD.md — required product identity and business scope; does not approve arbitrary commercial plans.
- DATABASE-SCHEMA.md and ERD.md — authoritative tables, relationships and lifecycle representation.
- DATABASE-CONSTRAINTS.md — database-enforced ownership, allocation, refund, ledger and concurrency invariants.
- DATABASE-MIGRATIONS.md — schema creation, migration sequencing and recovery.
- TESTING.md — test factory contract, fixture identities, isolation, cleanup and test tiers.
- AUTHENTICATION.md and VERIFICATION-FLOWS.md — verified identity and challenge state.
- AUTHORIZATION.md, ROLE-PERMISSIONS-MATRIX.md and ADMIN-GOVERNANCE.md — role/security-plane and privileged grant rules.
- FINANCIAL-DOMAIN.md, PAYMENT-FLOWS.md and PAYMENT-RESILIENCE-AND-RECOVERY.md — financial fixture correctness and provider outcomes.
- ENVIRONMENT-CONFIGURATION.md — environment and secret validation.
- DEVELOPMENT-WORKFLOW.md and CI-CD-PIPELINE.md — local, CI, Preview, Staging and Production execution.
- PRODUCTION-READINESS-CHECKLIST.md — Production data/bootstrap and operational readiness.

Where this document differs from a schema or business rule, do not invent a field or state. Resolve the owning document first and update the fixture plan to match.
