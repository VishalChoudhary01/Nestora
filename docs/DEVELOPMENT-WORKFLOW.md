# Nestora — Development Workflow

**Status:** Team development and release workflow specification  
**Repository shape reviewed:** Root-level Next.js application · npm lockfile  
**Application:** Next.js App Router · TypeScript  
**Branch/deployment intent:** feature branches → develop/staging → main/production; docs branches remain non-production  
**Scope:** Local setup, environment safety, implementation, database changes, tests, review, preview, staging, production and recovery

> This is the operational workflow for contributors. It separates commands verified in the repository snapshot from commands that become available only after their tooling is implemented. It does not claim that a database, Prisma, Redis, worker, automated test runner, CI workflow, Preview environment or Production environment is configured. Re-check the branch and package manifest before every implementation task.

---

## 1. Purpose and operating principles

This document describes how a change moves from a clean checkout to reviewed code and, when appropriate, a controlled deployment.

Nestora development must preserve these principles:

1. **Inspect before changing.** Understand the repository, branch, lockfile, current code and owning documentation before editing.
2. **One vertical slice at a time.** Implement a coherent user outcome through data, backend, authorization, UI, tests and operations.
3. **One source of truth per concern.** Do not duplicate rules in UI, route handlers, workers and database scripts.
4. **Local and CI repeatability.** A clean clone must be able to reproduce the supported install and verification process.
5. **Environment isolation.** Local, CI, Preview, Staging and Production must not share production credentials or data by accident.
6. **Database changes are reviewed releases.** Schema, backfills, indexes and constraints are tested before deployment.
7. **Financial side effects are durable and idempotent.** A retry must not duplicate a charge, allocation, refund or ledger posting.
8. **Security is tested negatively.** Prove that unauthorized users and cross-tenant references are denied.
9. **Evidence determines status.** A document, branch, mock, successful dev server or open PR does not prove a feature is complete.
10. **No unsafe shortcut under release pressure.** Stop when identity, authorization, data integrity or payment outcome is uncertain.

### 1.1 Related documents

- PRD.md — product scope and acceptance criteria.
- ADR.md and ARCHITECTURE.md — accepted technical decisions and system topology.
- ENGINEERING-STANDARDS.md — coding, review and AI-agent rules.
- IMPLEMENTATION-ROADMAP.md — milestone order, dependencies, vertical slices and gates.
- ENVIRONMENT-CONFIGURATION.md — environment variables, process ownership and secrets.
- DATABASE-MIGRATIONS.md — schema changes, deployment compatibility and recovery.
- TESTING.md — test layers, fixtures, CI tiers and test-data safety.
- DEPLOYMENT.md — Preview/Staging/Production topology and promotion.
- PRODUCTION-READINESS-CHECKLIST.md — release GO/NO-GO evidence.

If a local instruction or branch configuration conflicts with this proposed workflow, inspect the discrepancy and resolve it with the repository owner before changing the shared policy.

---

## 2. Verified repository baseline and command policy

At the repository snapshot reviewed for this workflow:

| Item | Observed state | Workflow consequence |
|---|---|---|
| Application root | Root-level Next.js app | Run commands from repository root |
| Package manager | package-lock.json | Use npm; CI should use npm ci |
| Package scripts | dev, build, start, lint | Only these npm scripts are currently declared |
| Framework | Next.js 16.4.6 in package.json | Verify framework-specific commands against the installed version |
| React | 19.3.0 in package.json | Keep React and type packages compatible |
| Tailwind | 4.3.3 in package.json | Follow the current Tailwind v4 setup |
| TypeScript | Installed through a ^5 dependency range | Lockfile determines exact compiler version |
| Prisma | Not declared in the inspected package.json | Database/migration commands are not yet runnable from the root scripts |
| Redis/worker | No worker or queue runtime verified | Worker startup and queue commands are future implementation work |
| Test runner | No test script or test runner declared | Do not report automated tests as configured |
| Playwright | Not declared in the inspected package.json | Browser E2E workflow must be added before use |
| GitHub Actions | No workflow file was verified in the inspected branch | CI steps below are target behavior until workflows exist |
| Environment template | .env.example was not present in the inspected tree | Follow ENVIRONMENT-CONFIGURATION.md when adding it |
| Local service orchestration | No Docker Compose workflow verified here | Do not assume docker compose up is available |

This is a time-bound snapshot. Re-run the repository audit on the branch being changed. Package versions, scripts and infrastructure may have changed.

### 2.1 Current commands

From the repository root:

~~~bash
npm ci
npm run dev
npm run lint
npm run build
npm run start
~~~

Command meaning:

| Command | Purpose | Important note |
|---|---|---|
| npm ci | Reproducible install from package-lock.json | Requires a committed lockfile consistent with package.json |
| npm run dev | Start Next.js development server | Does not prove production build correctness |
| npm run lint | Run the configured ESLint command | Does not replace typecheck or tests |
| npm run build | Create the production build | Run before release; may expose issues not visible in dev |
| npm run start | Serve the production build | Run only after a successful build |

The root package snapshot did not declare a typecheck/test/Prisma/worker script. TypeScript is installed, so a direct check may be run as:

~~~bash
npx tsc --noEmit
~~~

Confirm the command works against the actual lockfile and TypeScript configuration. Add stable npm scripts only through a reviewed package.json change.

### 2.2 Do not invent commands

Commands such as db:migrate, db:seed, test, test:e2e, worker:dev, worker:start, format, typecheck or docker compose up are not available merely because this document discusses them. First implement and document their scripts/configuration, then use them.

When tooling is added, update this document, package scripts, CI and the owning architecture/test documents in the same change.

---

## 3. Developer machine prerequisites

Before cloning or installing:

- Use a supported Node.js release selected by the repository owner and pinned consistently for local development, CI and deployment.
- Use the npm version compatible with the lockfile and selected Node release.
- Install Git and configure authentication for the repository.
- Use an editor with TypeScript and ESLint support.
- Confirm the machine can access approved package registries and development services.
- Do not use production credentials or customer data on a developer machine.

The repository snapshot did not establish an approved Node major or an .nvmrc/.node-version file. Do not invent one. The team must choose and pin the supported runtime in a reviewed foundation change.

### 3.1 Clone and inspect

~~~bash
git clone https://github.com/VishalChoudhary01/Nestora.git
cd Nestora
git status --short --branch
git branch --show-current
git remote -v
~~~

Before switching branches, check for uncommitted changes. Commit or safely preserve your own work first. Never discard another contributor's changes to make the checkout clean.

### 3.2 Install dependencies

~~~bash
npm ci
~~~

Use npm ci for clean, reproducible installs. Do not run npm install as a substitute for reviewing unexpected lockfile changes. If npm ci fails:

1. Capture the complete error.
2. Confirm Node/npm versions match the repository's declared support.
3. Check whether package.json and package-lock.json are consistent.
4. Check network/proxy/registry access.
5. Retry only after understanding the failure.
6. Do not delete the lockfile or change package versions blindly.

### 3.3 Local editor setup

Recommended editor behavior:
- Respect repository TypeScript and ESLint configuration.
- Format only files in the intended diff.
- Preserve LF/CRLF conventions already used by the repository.
- Enable visible diagnostics and import resolution.
- Do not auto-fix unrelated repository files.
- Do not let editor-generated environment files or credentials enter Git.

A shared formatter configuration should be added only when the project adopts one. Do not invent a formatting command or CI check before it exists.

---

## 4. Local environment and dependent services

### 4.1 Environment file safety

Read ENVIRONMENT-CONFIGURATION.md before adding environment variables.

Rules:
- Use local-only values and isolated local services.
- Never copy a Production .env file to a developer machine.
- Never commit .env, credentials, tokens, private keys or provider secrets.
- Keep .env.example sanitized and limited to names plus safe explanatory placeholders.
- Do not add real secrets to screenshots, terminal recordings, bug reports or AI prompts.
- Validate required server configuration at the process boundary.
- Keep browser-exposed variables explicitly public and non-sensitive.
- Preview/Staging must not reuse Production service credentials.

The inspected .gitignore ignores .env*; preserve that protection. A future .env.example may require a deliberate allow-list exception so the sanitized template can be committed without allowing secret files.

### 4.2 Required service inventory

Do not provision every future service before a feature needs it. For each implementation milestone, identify the required local/test services and provide a reproducible setup path.

| Service | When required | Local/test rule |
|---|---|---|
| PostgreSQL | Once persistence/migrations are implemented | Dedicated local or disposable test database; never Production |
| Redis | Once durable jobs/queue are implemented | Dedicated local/test instance and unique namespace |
| Object storage | Once upload/download workflows are implemented | Fake adapter or isolated bucket with disposable data |
| Payment gateway | When payment adapter is implemented | Provider sandbox or deterministic fake; never live credentials in tests |
| SMS/OTP provider | When phone verification is implemented | Fake provider or sandbox with controlled destinations |
| Email provider | When email delivery is implemented | Fake transport or test sink |
| Observability | As runtime instrumentation is introduced | Development/test project, safe metadata only |

The current repository snapshot does not include a verified Docker Compose file or service orchestration scripts. If the team chooses containers, add the compose definition, health checks, initialization, test isolation and cleanup as a separate reviewed infrastructure change.

### 4.3 Local startup sequence when infrastructure exists

Once the required scripts and services have been added, the intended sequence is:

1. Start only the services required for the feature.
2. Confirm each dependency is healthy and points to local/test resources.
3. Validate environment configuration.
4. Apply the approved local migration workflow.
5. Load synthetic seed data using the documented seed command, if implemented.
6. Start the web application.
7. Start the worker only for features that require asynchronous processing.
8. Verify the expected health/readiness endpoints.
9. Run feature tests against the isolated environment.

Do not assume migration or seed scripts exist until package.json and the corresponding implementation confirm them.

---

## 5. Branch and environment workflow

### 5.1 Branch model

The intended team flow is:

~~~text
main
  └── develop
        └── feature/<short-description>

docs/<short-description>     documentation-only work
fix/<short-description>      non-emergency defect correction
hotfix/<short-description>   urgent production correction from main
release/<version-or-date>    optional stabilization branch, only if adopted
~~~

Normal feature delivery:

1. Update the local develop branch from origin.
2. Create a focused feature branch from develop.
3. Implement and test the change.
4. Push the branch and open a PR into develop.
5. Review, resolve feedback and pass CI.
6. Merge the feature into develop.
7. Validate the combined release candidate in the configured Staging environment.
8. Open a promotion PR from develop into main.
9. Merge only after release approval and production checks.
10. Record the exact production commit and post-deploy evidence.

Documentation-only work uses docs/<short-description> and must not become the Production deployment source.

The repository's actual protected branch rules, remote tracking and Vercel production branch must be inspected before relying on this model. DEPLOYMENT.md identifies the intended mapping as feature/docs Preview, develop Staging and main Production, but it also states that the actual Vercel settings were not verified at the time of its review.

### 5.2 Branch preparation commands

~~~bash
git fetch origin
git switch develop
git pull --ff-only origin develop
git switch -c feature/property-unit-creation
~~~

Use a unique descriptive branch name. If the base branch does not exist or differs from the approved team model, stop and confirm the current repository policy. Do not create or rename shared branches unilaterally.

### 5.3 Keep a feature branch current

~~~bash
git fetch origin
git switch feature/property-unit-creation
git merge origin/develop
~~~

Resolve conflicts deliberately. Re-run the full applicable verification after conflict resolution. Do not merge develop into a feature branch while leaving generated migrations, lockfiles or API contracts in an unresolved mixed state.

Rebase is acceptable only if the team explicitly permits it for that branch and no shared commits are rewritten. Do not force-push a shared branch.

### 5.4 Branch-to-environment mapping

| Branch/ref | Target | Restrictions |
|---|---|---|
| feature/* | Protected Preview | Isolated services and sandbox providers |
| docs/* | Protected Preview only when a preview is useful | Never Production |
| develop | Staging/custom environment when configured | Dedicated database, queue, storage and secrets |
| main | Production release source | Protected merge and release approval |
| release tag | Immutable release identity | Must point to the deployed source/artifact |

A Preview deployment is not inherently isolated. Validate its database, Redis, bucket, provider mode, webhook secret, notification destinations and access protection before use.

---

## 6. Start a feature: plan before editing

Every non-trivial feature starts with a written implementation plan.

### 6.1 Feature scope

Record:
- User outcome and acceptance criteria.
- Included behavior and explicit non-goals.
- Relevant PRD requirements and business-rule references.
- Application use case and owning domain module.
- API route/DTO changes.
- Actor/security plane and permissions.
- Database tables, constraints, indexes and migration impact.
- State transitions and side effects.
- Audit/outbox/job/notification/provider impact.
- UI routes/components and responsive/accessibility states.
- Unit, integration, security, concurrency and E2E tests.
- Environment/configuration and operational impact.
- Open product decisions and dependencies.

### 6.2 Definition of Ready

Do not start a risky write path until:
- Requirements and affected domain ownership are clear.
- Blocking product decisions are resolved.
- Authorization and resource scope are defined.
- Data relationships and financial effects are understood.
- Migration strategy is reviewed.
- Failure and recovery behavior is specified.
- Acceptance tests can be written.

If a requirement is ambiguous, identify the exact decision and owner. Do not infer product policy from a similar feature.

### 6.3 Implementation order

Prefer this order for a vertical slice:

1. Define/confirm domain contract and legal transitions.
2. Define or update runtime input/output schemas.
3. Implement domain behavior and application use case.
4. Implement persistence adapter and reviewed migration if required.
5. Implement authorization and scoped resource loading.
6. Implement Route Handler/DTO or server loader boundary.
7. Implement UI and all relevant states.
8. Implement audit/outbox/worker/provider side effects.
9. Add tests at the layer that owns the behavior.
10. Update the owning docs and operational procedures.

Some slices will need a different technical order, but security and persistence invariants must be decided before exposing write endpoints.

---

## 7. Database development workflow

This section is a process contract. The exact Prisma commands are version-gated in DATABASE-MIGRATIONS.md because Prisma has major-version-specific schema and migration workflows.

### 7.1 Before a schema change

- Read DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, ERD.md and DATABASE-MIGRATIONS.md.
- Identify the owning domain and canonical fields/relations.
- Decide required/optional/null semantics and deletion/retention behavior.
- Identify tenant-scoped composite keys and foreign keys.
- Identify unique constraints and concurrent write risks.
- Define money precision, currency, date/time and state representation.
- Assess data backfill, table lock and existing application compatibility.
- Review rollback versus forward-fix behavior.

### 7.2 Local migration lifecycle

Once Prisma and migration scripts are implemented:

1. Change the schema and migration source in a feature branch.
2. Generate the migration using the exact pinned Prisma version and documented command.
3. Inspect the generated SQL; never assume generated SQL is operationally safe.
4. Add custom SQL where a constraint or PostgreSQL feature is required.
5. Test applying from an empty database.
6. Test upgrading from the supported previous schema version.
7. Run data/backfill tests and validate row counts/invariants.
8. Test concurrent behavior for uniqueness, allocation, refunds, owner transfer or tenancy overlap as applicable.
9. Verify the current and next application versions are compatible during deployment.
10. Commit schema, migration, tests and relevant documentation together.

Do not edit an already-applied migration. Add a corrective migration. Do not run db push against Production.

### 7.3 Seed data

Seed data must be:
- Synthetic and clearly separated from production.
- Deterministic where tests depend on it.
- Scoped to the disposable database.
- Created by an explicit, documented seed command.
- Free of real customer phone numbers, email addresses, identity documents, payment credentials or secrets.

Never use a production database dump as a local seed. Any sanitized data use requires an approved privacy/security process and documented transformation.

### 7.4 Migration stop conditions

Stop the release if:
- Migration status is ambiguous.
- The SQL can lock a high-traffic table beyond the approved window.
- A destructive change has no tested backfill/recovery plan.
- Old web/worker versions cannot safely run during an expand/contract rollout.
- Constraint validation fails.
- The runtime/migration credential boundary is not safe.
- Backup/restore evidence required by the release policy is missing.

See DATABASE-MIGRATIONS.md for lock handling, online index creation, expand/contract, recovery and production runbooks.

---

## 8. Testing and local verification

### 8.1 Required verification layers

Choose tests based on the behavior changed. A feature is not adequately tested by only rendering a page or mocking a repository.

| Layer | Typical coverage |
|---|---|
| Type checking | TypeScript contracts, null safety, module boundaries |
| Lint/static checks | Code quality and prohibited patterns |
| Unit/domain | Invariants, calculations, state transitions, policy decisions |
| Application | Use-case orchestration, transaction intent, idempotency |
| PostgreSQL integration | Composite FKs, uniqueness, constraints, transactions, migration |
| API contract | Input/output DTOs, errors, auth, pagination and headers |
| Authorization/security | Cross-organization, property, tenant, applicant and platform denial |
| Worker/provider | Retry, crash, duplicate delivery, webhook verification and reconciliation |
| Component/accessibility | Forms, labels, keyboard, focus, responsive states |
| End-to-end | Complete user journey through real application boundaries |
| Operational/recovery | Restore, alerts, replay, reconciliation and incident runbooks |

### 8.2 Minimum PR verification

For the current root repository snapshot, the commands known to exist are:

~~~bash
npm run lint
npm run build
~~~

Also run the direct TypeScript check when available in the checkout:

~~~bash
npx tsc --noEmit
~~~

After test scripts and test configuration are implemented, the PR must run the exact commands declared in package.json and documented in TESTING.md. Do not add made-up command names to PR descriptions.

If a test cannot run:
- State why it was not run.
- Identify the risk left unverified.
- Provide a follow-up issue or explicit release blocker.
- Never report skipped tests as passed.

### 8.3 Critical negative and concurrency tests

For protected domains, add negative tests including:
- User from Organization A guesses an Organization B resource ID.
- Manager accesses an unassigned property.
- Tenant accesses another tenant's invoice or agreement.
- Applicant accesses another applicant's application.
- Revoked/suspended member tries an old session or cached URL.
- Platform support user tries unrestricted organization finance access.
- Public endpoint tries to serialize private owner/tenant fields.
- Concurrent requests attempt duplicate invoice generation or payment allocation.
- Duplicate/out-of-order webhooks attempt to repeat financial side effects.
- Worker crashes between external success and local finalization.

Mocks cannot prove PostgreSQL uniqueness, locking or real transaction semantics. Use PostgreSQL integration tests for database-owned invariants.

---

## 9. Documentation and change traceability

When implementation changes behavior, update its owning documents in the same PR or a clearly linked documentation PR.

| Change type | Required documentation review |
|---|---|
| New user-facing capability | PRD acceptance criteria, BUSINESS-RULES and UI route docs |
| New state or transition | STATE-MACHINES and BUSINESS-RULES |
| New API route/permission/DTO | API-ROUTES, API-CONTRACTS, ROLE-PERMISSIONS-MATRIX and authorization docs |
| Schema/relationship/index | DATABASE-SCHEMA, ERD, DATABASE-CONSTRAINTS and DATABASE-MIGRATIONS |
| New domain/module dependency | ARCHITECTURE, BACKEND-ARCHITECTURE, FOLDER-STRUCTURE and ADR if architecture changes |
| Payment/refund/ledger change | FINANCIAL-DOMAIN, PAYMENT-FLOWS, PAYMENT-INTEGRATION, PAYMENT-RESILIENCE-AND-RECOVERY |
| Job/webhook/provider change | BACKGROUND-JOBS, WEBHOOKS-AND-IDEMPOTENCY, NOTIFICATIONS or provider-specific spec |
| New environment variable | ENVIRONMENT-CONFIGURATION, deployment settings and secret inventory |
| Security/privacy behavior | SECURITY, AUTHORIZATION, DATA-LIFECYCLE and AUDIT-LOGGING |
| Operational behavior | DEPLOYMENT, OBSERVABILITY, MONITORING-AND-ALERTING and INCIDENT-RUNBOOKS |

A documentation update must distinguish proposed behavior from implemented evidence. Update IMPLEMENTATION-ROADMAP.md only when there is evidence supporting the new status.

---

## 10. Local quality gate before pushing

Before pushing a feature branch:

1. Review the changed-file list.
2. Review the diff for unrelated modifications, secrets and generated artifacts.
3. Confirm no environment files, credentials, database dumps or customer data are staged.
4. Run the current lint, typecheck, relevant tests and production build commands.
5. Validate migrations and test isolation when data changes exist.
6. Review authorization and cross-tenant negative tests.
7. Verify payment idempotency/recovery tests for financial mutations.
8. Update documentation and screenshots/evidence where needed.
9. Check the branch is based on the expected remote base.
10. Commit focused changes and push.

Useful Git review commands:

~~~bash
git status --short
git diff --check
git diff --stat
git diff
git status --short
~~~

Before staging, inspect the diff. Prefer staging explicit paths:

~~~bash
git add path/to/changed-file
git diff --cached --check
git diff --cached
~~~

Avoid staging every file blindly when local environment, generated or unrelated changes may exist.

---

## 11. Commit and pull request workflow

### 11.1 Commit

Use clear imperative messages and keep commits logically reviewable. Examples:

~~~text
feat: add property and unit creation
fix: prevent duplicate payment allocation
test: cover cross-organization access denial
docs: clarify local development workflow
refactor: isolate listing publication policy
chore: update verified tooling configuration
~~~

A commit message must not claim tests, migration or deployment that did not occur.

### 11.2 Pull request into develop

A normal feature PR should include:

- What user/operational outcome is delivered.
- Requirements and business-rule references.
- Changed modules/routes and API contracts.
- Permissions and resource scope.
- Tables, constraints, migration and backfill impact.
- Audit, outbox, notifications, worker and provider effects.
- Tests run, with exact commands and results.
- Security, privacy and tenant-isolation review.
- Screenshots/video for meaningful UI changes.
- Deployment and recovery notes.
- Known gaps and unrun tests.

Keep PRs focused. Split independent features rather than combining several milestones into one unreviewable change.

### 11.3 Review and merge

- Require at least the repository's configured reviewer/approval policy.
- Resolve all blocking review threads.
- Require configured CI checks to pass.
- Re-run affected checks after resolving conflicts.
- Confirm migrations are compatible with deploy ordering.
- Use the repository's agreed merge strategy.
- Do not bypass branch protection or force-push shared work without explicit authorization.

### 11.4 Promote develop to main

Promotion is a release decision, not an automatic consequence of merging a feature.

Before the promotion PR:
- Confirm develop is the intended release candidate.
- Review all included commits and migration files.
- Confirm required decisions and M0–M10 dependencies.
- Confirm Staging environment isolation and smoke tests.
- Confirm worker/web compatibility and queue backlog health.
- Confirm payment provider mode and reconciliation where payments are enabled.
- Confirm backup, monitoring, alert and incident readiness appropriate to the change.
- Attach release evidence and owners.

Merge to main only through the protected production release process.

---

## 12. Preview and staging workflow

### 12.1 Preview

Preview is for reviewing a branch or pull request.

Before using Preview:
- Confirm deployment is protected.
- Confirm Preview variables are assigned only to Preview.
- Confirm database, Redis, storage and provider credentials are isolated.
- Use synthetic fixtures or approved sanitized data.
- Use sandbox/fake payment and notification providers.
- Confirm public DNS, cookie domain and redirect URLs cannot collide with Production.
- Do not expose personal documents or real financial records.
- Verify the preview source SHA matches the reviewed branch.

A Preview deployment may run a successful web build while lacking a worker or backend integration. State exactly what was exercised.

### 12.2 Staging

Staging is the production-like rehearsal environment.

Recommended sequence:
1. Select the release candidate commit.
2. Build web and worker artifacts from the same intended source revision.
3. Validate environment schema and service connectivity.
4. Back up staging data if it contains any approved persistent test state.
5. Apply the reviewed migration with the dedicated migration runner.
6. Deploy compatible worker code and web code in the order defined by DEPLOYMENT.md.
7. Run health/readiness checks and critical E2E smoke tests.
8. Test login, workspace authorization, inventory, marketplace, tenancy and enabled financial workflows.
9. Test webhook delivery/replay, queue retries and notification behavior where configured.
10. Review logs, metrics, error rate, queue age and database saturation.
11. Record failures, resolve blockers and repeat the affected test.

Never use Production payment credentials or customer data in Staging.

---

## 13. Production release workflow

Production release is allowed only through the selected, single release orchestrator. GitHub Actions/Vercel coordination is defined in DEPLOYMENT.md; do not create a second independent pipeline that can race with migrations or worker promotion.

### 13.1 Pre-release checklist

- [ ] Main points to the reviewed release candidate.
- [ ] PR approval and required CI checks are complete.
- [ ] Release notes identify behavior, risks and affected domains.
- [ ] Required product/architecture decisions are approved.
- [ ] Database migration SQL and compatibility are reviewed.
- [ ] Backup/PITR state and restore readiness meet the release gate.
- [ ] Runtime and migration credentials are separated.
- [ ] Web and worker configuration are valid and environment-specific.
- [ ] Payment mode is explicitly correct; live payments remain gated.
- [ ] Queue, webhook, storage, SMS/email and telemetry services are ready where enabled.
- [ ] Monitoring, alert routing, on-call owner and runbooks are available.
- [ ] Rollback versus forward-fix plan is understood.
- [ ] Named release approver accepts remaining risk.

### 13.2 Production sequence

The exact sequence depends on the migration and application compatibility plan. The release orchestrator must enforce a serialized sequence equivalent to:

1. Freeze and identify the exact release commit/artifacts.
2. Run preflight checks against Production without mutating data.
3. Confirm database backup/PITR and migration lock ownership.
4. Apply the reviewed backward-compatible expand migration through one dedicated migration job.
5. Verify schema/migration state and any required backfill.
6. Deploy worker code compatible with the current schema and queued payload versions.
7. Deploy/promote web code compatible with the same schema and worker contracts.
8. Run health/readiness and targeted post-deploy smoke checks.
9. Verify queue backlog, outbox lag, webhook processing, errors and database health.
10. Verify business-critical invariants and payment reconciliation where applicable.
11. Record deployed commit, migration version, worker/web versions and evidence.
12. Keep the release under enhanced monitoring for the agreed observation period.

Do not run migrations automatically on every application instance. Do not deploy code that requires a column before the compatible migration is verified.

### 13.3 Post-release verification

Verify with safe, non-destructive checks:
- Web and API health.
- Login/session and active-organization context.
- Permission denial and resource-concealment behavior.
- A controlled inventory read/write if the release changes inventory.
- Listing publication/search freshness if marketplace behavior changed.
- Invoice/payment status consistency if financial behavior changed.
- Webhook inbox/outbox and worker backlog.
- Notification delivery status without sending unintended real messages.
- Error rate, latency, database connections, queue retries and alerts.
- No secrets/PII leakage in logs or browser bundles.

A successful HTTP 200 or homepage load is not a complete release verification.

---

## 14. Rollback, forward-fix and compensation

Rollback strategies depend on what changed. Application code, database schema, business data and external side effects have different reversibility.

| Change/failure | Preferred response | Never do |
|---|---|---|
| Web UI regression with backward-compatible schema | Roll back/promote last known-good web artifact | Delete user data to restore UI |
| Worker regression | Stop/reduce affected consumers, deploy compatible prior worker or forward fix, preserve queued messages | Drop queue data or mark jobs complete to clear backlog |
| Additive migration | Usually keep schema and roll application back if compatible | Assume every migration has a safe down migration |
| Destructive/contract migration | Use only after old code is retired and explicit recovery plan exists; often forward-fix is safer | Blindly run down migration in Production |
| Bad backfill | Stop job, preserve checkpoints/evidence, assess repair or restore in an isolated plan | Re-run a non-idempotent backfill from the beginning |
| Duplicate/incorrect financial posting | Reconcile and create audited compensating reversal/adjustment | Delete or rewrite posted financial history |
| Provider charge succeeded but local state is wrong | Verify provider outcome and idempotently finalize/reconcile | Ask customer to pay again while outcome is unknown |
| Refund outcome unknown | Query provider and reconcile same refund operation | Create another refund with a new key blindly |
| Notification failure | Retry delivery separately | Reverse the underlying business transaction |
| Private file exposure | Contain access, revoke links/credentials, preserve evidence, investigate and follow incident plan | Delete evidence before incident review |

### 14.1 Rollback decision sequence

1. Stop further rollout or affected job execution if user/data harm is ongoing.
2. Establish the exact deployed web/worker commit and migration state.
3. Identify whether the problem is code, schema, data, provider outcome or configuration.
4. Determine whether the previous application version is compatible with the current schema and queued payloads.
5. Select rollback, feature disablement, worker pause, forward fix, compensating entry or restore based on evidence.
6. Obtain required incident/release approval.
7. Preserve payment, audit, webhook, worker and deployment evidence.
8. Verify integrity after recovery and communicate impact.
9. Add regression tests and a post-incident review.

A database restore can discard valid transactions created after the backup. Any restore plan must include replay/reconciliation for financial operations, outbox/inbox, deletion tombstones and external provider results. See BACKUP-AND-DISASTER-RECOVERY.md and INCIDENT-RUNBOOKS.md.

---

## 15. Hotfix and emergency workflow

A hotfix is for an active Production incident or high-severity defect that cannot safely wait for the normal develop promotion cycle.

1. Confirm incident severity, incident commander and business/security impact.
2. Create hotfix/<short-description> from the currently deployed main commit.
3. Implement the smallest safe correction; avoid opportunistic refactors.
4. Add a regression test for the incident.
5. Review authorization, data, financial and migration effects.
6. Run available lint/typecheck/tests/build and any critical targeted checks.
7. Obtain the emergency approver/reviewer required by repository policy.
8. Deploy through the same single Production orchestrator.
9. Run incident-specific post-deploy verification.
10. Merge/cherry-pick the released hotfix back into develop so the defect is not reintroduced.
11. Update runbooks, release notes and postmortem actions.
12. Preserve exact commit and evidence.

If the hotfix requires a destructive migration, ambiguous payment action or unreviewed data repair, do not bypass the relevant stop condition. Use the incident and database recovery process.

---

## 16. Documentation-only workflow

Documentation changes use docs/<short-description> and should remain separate from feature implementation unless a code change and its owning documentation must ship together.

Before a documentation PR:
- Verify claims against current repository files and actual tool output.
- Link to the correct relative documents.
- Keep terminology, state names, permissions, API errors and schema fields consistent.
- Mark proposed architecture separately from implemented behavior.
- Validate Mermaid diagrams and code blocks.
- Search for stale commands, outdated versions and duplicated specifications.
- Update DOCUMENTATION-ROADMAP.md when the document inventory or remaining work changes.
- Update README.md when a new canonical document should be discoverable.
- Do not mark implementation milestones complete solely because documentation was authored.

Documentation-only branches must never be configured as Production deployment sources.

---

## 17. AI coding-agent workflow

AI agents must follow ENGINEERING-STANDARDS.md and this operational workflow.

### Before changing files

- Inspect current branch, working tree, lockfile, scripts and repository instructions.
- Read PRD and the domain documents relevant to the requested task.
- Search for existing code before creating duplicate files/components/functions.
- State the plan and affected files for substantial work.
- Identify unresolved decisions and stop before unsafe assumptions.
- Preserve uncommitted or unrelated user changes.

### During implementation

- Work in one vertical slice.
- Follow approved module and server/client boundaries.
- Validate all untrusted inputs at runtime.
- Derive actor and resource context from server authority.
- Add migrations and tests for persistent invariants.
- Do not fabricate provider integrations, API routes, environment variables or test results.
- Do not add dependencies without compatibility and security review.
- Do not bypass checks or weaken safeguards just to make a build pass.
- Keep changes focused and update the owning documentation.

### After implementation

- Run the commands that actually exist and record the exact results.
- Inspect diff/status and check for accidental secrets or user-data artifacts.
- State clearly what was implemented, tested, not tested and left blocked.
- Link commits and PRs only when created and verified.
- Do not claim deployment or production success without checking the target environment.
- Update milestone status only with linked evidence.

### Prohibited actions

- Force-push shared branches or rewrite history without explicit approval.
- Delete or overwrite unrelated work.
- Apply unreviewed Production migrations.
- Use live payment credentials in development/test.
- Use production customer data as fixtures.
- Claim a mock proves provider integration.
- Claim a document or diagram proves software implementation.
- Mark skipped tests as passing.
- Infer successful deployment from a commit or build alone.

---

## 18. Troubleshooting and escalation

| Symptom | First checks | Safe next step |
|---|---|---|
| npm ci fails | Node/npm version, lockfile consistency, registry/network | Capture error and resolve cause; do not delete lockfile blindly |
| Dev server fails | Port conflict, dependency install, Next config and terminal error | Fix the first reported error; avoid changing unrelated config |
| Lint/typecheck fails | Exact file/line, installed tool version, config | Fix types/rules; do not add any or disable rules without review |
| Production build differs from dev | Build output, environment validation, server/client imports | Reproduce with same lockfile and supported Node runtime |
| API returns 401/403/404 | Session, active security plane, membership, resource scope | Verify server-side access policy; do not bypass guard |
| Database migration fails | Current schema version, migration status, locks and backup | Stop deployment and follow migration runbook |
| Queue jobs repeat | Idempotency key, lease, worker crash window, retry policy | Preserve messages; inspect safe idempotent replay |
| Payment status unknown | Attempt/order ID, webhook inbox, provider status | Reconcile the same attempt; do not initiate a blind second charge |
| Preview touches wrong data | Deployment env assignment, connection URL, provider mode | Disable access/integration immediately and treat as a security incident |
| Secret appears in Git/logs | Staged files, commit and provider audit | Revoke/rotate exposed secret and follow incident response; removing text alone is insufficient |

Escalate security exposure, cross-tenant access, payment ambiguity, data corruption, destructive migration risk, private-document exposure and suspected credential compromise immediately through INCIDENT-RUNBOOKS.md.

Do not put secrets, raw OTPs, session cookies, payment tokens or private customer content into issue descriptions or chat transcripts.

---

## 19. Workflow completion criteria

A normal feature is ready to merge only when:
- Scope and acceptance criteria are clear.
- Implementation follows the architecture and ownership boundaries.
- Validation, authorization and tenant isolation are enforced server-side.
- Schema/migrations and concurrency behavior are reviewed.
- Financial idempotency/recovery is covered where relevant.
- Audit/outbox/worker side effects are handled where required.
- Tests are added at the appropriate layers.
- Lint, typecheck, relevant tests and production build pass where configured.
- UI loading, empty, validation, conflict, error and unknown states are handled.
- Accessibility and responsive behavior are reviewed for UI changes.
- Documentation and operational procedures are updated.
- The PR contains exact verification evidence and limitations.

A production release is complete only when:
- The exact reviewed source commit is deployed.
- Migration and worker/web versions are compatible.
- Smoke checks and critical business checks pass.
- No blocking security/data-integrity issue remains.
- Monitoring and alerting are active.
- Payment and operational reconciliation requirements pass for enabled capabilities.
- Release evidence, approver and known residual risks are recorded.

---

## 20. Workflow policy maintenance

The repository owner should review this workflow when:
- Branch protection or branch naming changes.
- Production deployment orchestration changes.
- Node/npm/Next.js/Prisma major versions change.
- Test, migration, worker or local service scripts are added.
- New environments or providers are introduced.
- Incident learnings reveal a missing control.
- The implementation roadmap changes milestone order or acceptance.

Update this document together with DEPLOYMENT.md, ENVIRONMENT-CONFIGURATION.md, DATABASE-MIGRATIONS.md, TESTING.md and IMPLEMENTATION-ROADMAP.md as applicable.

The workflow must reflect what the repository can actually do. Keep future commands and infrastructure marked as planned until their scripts, configuration, services and verification evidence exist.
