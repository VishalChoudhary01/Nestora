# Nestora — CI/CD Pipeline Architecture

**Status:** Target CI/CD design and staged implementation specification  
**Repository:** VishalChoudhary01/Nestora  
**Observed application:** Root-level Next.js application · npm · TypeScript  
**Target CI:** GitHub Actions  
**Target web deployment:** Vercel  
**Target data/runtime:** PostgreSQL, Prisma, Redis-backed queue, separate worker and private object storage  
**Release model:** reviewed feature integration → Staging rehearsal → protected Production promotion

> This document defines the pipeline architecture. It does not claim that GitHub Actions, Vercel environments, PostgreSQL, Prisma, Redis, worker hosting, test runners, secrets or branch protection are configured. Commands and gates are conditional until their scripts, services and workflows exist. The implementation must follow the pinned package/tool versions and the current repository state.

---

## 1. Purpose

CI/CD must make changes reproducible, testable, traceable and safe to release. Nestora has several independently failing parts: the web application, database schema, background worker, queue, private files, payment provider, messaging providers and operational telemetry. A green web build alone cannot establish that all of them are compatible.

The pipeline must:

1. Validate every proposed change with repeatable checks.
2. Prevent secrets and Production credentials from entering untrusted pull-request code.
3. Test domain, API, authorization, tenant isolation, database constraints and financial behavior at the layer that owns each invariant.
4. Build immutable, traceable application artifacts.
5. Coordinate schema migration, worker release and web release.
6. Isolate Preview, Staging and Production data and credentials.
7. Require human approval for sensitive Production promotion.
8. Verify the deployed commit and critical workflows after release.
9. Preserve evidence for rollback, forward-fix, payment reconciliation and incident response.
10. Avoid claiming checks or deployments that have not actually run.

## 2. Current repository baseline: verified vs target

The following was inspected on \`docs/architecture-baseline\` during this update.

| Item | Observed state | Pipeline consequence |
|---|---|---|
| Default branch | GitHub metadata reports \`main\` | Treat main as the current default branch |
| Integration branch | Branch search did not find \`develop\` | Do not assume Staging branch flow exists yet |
| Package manager | \`package-lock.json\` and npm project | Use \`npm ci\` for reproducible CI installs |
| Package scripts | \`dev\`, \`build\`, \`start\`, \`lint\` | Only lint and build are declared verification scripts |
| Application dependencies | Next.js 16.4.6, React 19.3.0 | Pin/runtime compatibility must be reviewed via lockfile |
| TypeScript | TypeScript 5.x range in package manifest | Exact compiler resolved by lockfile |
| Tailwind | Tailwind CSS 4.3.3 | Build uses current committed framework setup |
| Prisma | Not declared in inspected package.json | Migration/Prisma CI jobs are future work |
| Redis/worker | No worker or Redis integration verified in inspected package manifest | Queue/worker jobs are future work |
| Test runner | No test script or runner declared | Unit/integration test jobs cannot be assumed |
| Playwright | Not declared in inspected package manifest | Browser E2E job is future work |
| GitHub Actions | Common workflow paths under \`.github/workflows/\` were not found | No CI workflow was verified at those paths |
| Vercel | Target in DEPLOYMENT.md; actual project settings not verified | Do not assume Preview/Production automation |
| Branch protection | Effective rules not verified | Required check names and approval counts are not yet enforceable claims |

This is a point-in-time repository check. Re-inspect the target branch, package manifest, lockfile, workflow directory and deployment settings before implementing any pipeline.

### 2.1 Current vs future verification commands

Currently declared scripts:

\`\`\`bash
npm ci
npm run lint
npm run build
\`\`\`

The TypeScript dependency is present, but no \`typecheck\` script is declared in the inspected manifest. A direct check may be used after confirming the toolchain:

\`\`\`bash
npx tsc --noEmit
\`\`\`

The following commands must not be placed in CI as if already available: \`npm test\`, \`npm run test:e2e\`, \`npm run db:migrate\`, \`npm run worker:build\`, or any unimplemented Prisma/Redis scripts. Add each command only with its package script, configuration, service dependencies, documentation and verified result.

---

## 3. Pipeline environments and trust boundaries

| Environment | Trigger | Services/data | Credentials | Deployment authority |
|---|---|---|---|---|
| Pull request CI | PR opened/synchronized/reopened | Ephemeral services only when needed; synthetic fixtures | No Production secrets; read-only token by default | Validation only |
| Feature Preview | Reviewed feature PR | Isolated Preview DB/Redis/storage or safe fakes | Preview-scoped secrets only | Preview deployment |
| Documentation Preview | Docs PR if a preview is useful | No production dependencies | No Production secrets | No Production deployment |
| Staging | Approved integration/release candidate | Dedicated Staging services and synthetic/approved sanitized data | Staging secrets and sandbox provider credentials | Staging release |
| Production | Approved main promotion/release | Production services and customer data | Production environment secrets, least privilege | One authorized release orchestrator |

A Preview or Staging deployment is not automatically isolated. Check the actual database URL, Redis credentials/namespace, storage bucket, encryption keys, payment mode, webhook secret, SMS destination policy, email sender, callback origins and telemetry project.

### 3.1 Untrusted pull-request boundary

PR code is untrusted, including code from branches that appear to belong to the same repository. A pull-request workflow must not:
- Receive Production secrets.
- Receive a token with unnecessary write/admin permissions.
- Deploy to Production.
- Access Production databases, Redis, storage or live payment credentials.
- Execute privileged deployment steps after checking out untrusted code.
- Upload sensitive customer data or unrestricted logs as artifacts.

Use read-only permissions by default. Separate privileged deployment workflows from PR code execution.

### 3.2 Environment identity

Every deployment artifact/run should be traceable to:
- repository and source commit SHA;
- branch/tag/ref;
- workflow run ID and attempt;
- environment;
- web and worker artifact/version;
- migration version where applicable;
- release approver and deployment ID.

Do not expose secrets or connection strings in this metadata.

---

## 4. Target workflow topology

\`\`\`mermaid
flowchart TB
  Dev["Developer branch / PR"]
  PR["Pull request validation"]
  Lint["Lint + TypeScript"]
  Unit["Unit / component / contract"]
  DB["PostgreSQL integration + migration"]
  Build["Production build"]
  Preview["Protected Preview"]
  Develop["Develop integration PR"]
  Stage["Staging release approval"]
  Smoke["Staging E2E + migration/worker checks"]
  Main["Protected main promotion"]
  ProdApproval["Production environment approval"]
  Migration["Serialized migration job"]
  Worker["Worker deploy"]
  Web["Web deploy / promote"]
  Verify["Post-deploy smoke + monitoring"]

  Dev --> PR
  PR --> Lint
  PR --> Unit
  PR --> DB
  PR --> Build
  PR --> Preview
  Preview --> Develop
  Develop --> Stage
  Stage --> Smoke
  Smoke --> Main
  Main --> ProdApproval
  ProdApproval --> Migration
  Migration --> Worker
  Worker --> Web
  Web --> Verify
\`\`\`

The diagram is the target release flow. The actual project may adopt either a GitHub Actions-controlled Vercel deployment or a Vercel-native release orchestrator, but it must select exactly one authority for Production ordering. Do not allow two independent pipelines to deploy Production or race on migrations.

---

## 5. Workflow inventory

Use separate workflow files for distinct trust and lifecycle boundaries. Names below are target names, not files verified in the repository.

| Target workflow | Trigger | Purpose | Privilege |
|---|---|---|---|
| \`ci.yml\` | PR to develop/main; push to approved integration branch | Install, lint, typecheck, tests, build | Read-only |
| \`docs.yml\` | Docs path changes | Markdown/link/diagram checks if tooling is adopted | Read-only |
| \`migration-check.yml\` | PR with schema/migration changes | Validate migrations, clean install and upgrade tests | Ephemeral DB; no Production access |
| \`preview.yml\` | Approved PR event after CI | Deploy protected Preview | Preview environment only |
| \`staging.yml\` | Approved develop/release candidate | Migration rehearsal, deploy compatible artifacts, smoke tests | Staging environment |
| \`production.yml\` | Protected main promotion or approved release tag | Serialized migration and web/worker release | Production environment approval |
| \`security.yml\` | PR, schedule and release | Dependency, secret, static and supply-chain checks | Read-only unless a specific upload/report permission is required |

Do not create every workflow before its underlying test or deployment tooling exists. Start with the current app checks and evolve one stage at a time.

---

## 6. Pull-request CI: required job model

### 6.1 Recommended job graph

\`\`\`mermaid
flowchart TD
  Install["Install from lockfile"]
  Static["Lint + TypeScript"]
  Unit["Unit / component / contract tests"]
  DB["PostgreSQL integration tests"]
  Build["Next.js production build"]
  Security["Dependency / secret / static scans"]
  Summary["Required checks summary"]

  Install --> Static
  Install --> Unit
  Install --> DB
  Install --> Build
  Install --> Security
  Static --> Summary
  Unit --> Summary
  DB --> Summary
  Build --> Summary
  Security --> Summary
\`\`\`

Independent jobs may run concurrently after dependency installation. A required summary job must fail when a required upstream job fails or is unexpectedly skipped.

### 6.2 Minimal current-stage checks

Until more tooling is configured, the first CI workflow should:
1. Check out the exact PR commit.
2. Set the repository-approved Node.js version.
3. Run \`npm ci\`.
4. Run \`npm run lint\`.
5. Run \`npx tsc --noEmit\` only after confirming it works with the committed TypeScript config and dependency lock.
6. Run \`npm run build\`.
7. Publish no secret-bearing artifacts.
8. Report exact commit SHA and each command outcome.

The current package snapshot has no test, Prisma, worker or Playwright scripts. A workflow must not invent them.

### 6.3 After the test foundation exists

Add jobs incrementally:
- unit/domain tests;
- application/use-case tests;
- React component and accessibility tests;
- API/DTO/contract tests;
- authorization and cross-tenant tests;
- PostgreSQL integration tests;
- worker and webhook tests;
- browser E2E tests for critical user journeys;
- architecture/import-boundary tests.

Use explicit test scripts and stable job names. Tests must be isolated and deterministic. See TESTING.md for exact ownership and test data rules.

---

## 7. Dependency installation and runtime pinning

- Select and pin a supported Node.js major in repository configuration.
- Use the same Node major in local development, CI and deployment where runtime compatibility requires it.
- Use npm and the committed package-lock.json.
- Use \`npm ci\` rather than a floating install for CI.
- Do not run dependency updates as part of normal CI.
- Cache npm's package download cache using the lockfile hash; do not treat cached node_modules as authoritative.
- Do not cache secrets, .env files, generated private data or Production database contents.
- Run dependency install in a controlled step before executing repository scripts.
- Report the Node/npm versions used by the workflow.
- Pin Actions to reviewed immutable commit references according to the repository security policy; do not blindly copy moving third-party tags into a privileged workflow.

A future \`engines\` policy, \`.nvmrc\`/runtime file and package-manager version must be approved and committed before CI relies on them.

---

## 8. Type checking, lint and build

### 8.1 Lint

Use the repository's configured lint script. Do not add a second conflicting ESLint invocation without an explicit reason. Treat warnings according to the agreed lint policy; do not silence rules globally just to pass CI.

### 8.2 TypeScript

- Run the lockfile-resolved TypeScript compiler.
- Keep strict mode enabled.
- Add stronger options after the codebase is compatible and the team accepts the migration.
- Do not use \`any\`, broad casts or disabled diagnostics to force a green build.
- Do not claim a typecheck succeeded if only Next.js development server startup was tested.

### 8.3 Production build

- Build from a clean install.
- Use a deterministic, non-secret build environment.
- Provide only the public build-time variables the framework requires.
- Do not place runtime service secrets in build arguments or browser-exposed variables.
- Test server/client module boundaries and private data caching behavior.
- Do not use a development build as Production release evidence.

A build can pass while tests, authorization, migration or provider behavior remain broken. Build success is one gate, not the whole release.

---

## 9. Test service topology

Only start service containers for jobs that require them. Use synthetic data and per-run isolation.

| Service | CI usage | Isolation requirements |
|---|---|---|
| PostgreSQL | Integration tests and migration validation | Ephemeral instance/database per run or isolated job; no external Production host |
| Redis | Queue/worker integration tests after worker exists | Per-job instance or unique database/key prefix; disposable data |
| Object storage | File workflow tests | Fake adapter or disposable test bucket/prefix with restricted credentials |
| Payment provider | Payment integration tests | Deterministic fake by default; sandbox only in isolated integration job |
| SMS/email | Verification/notification tests | Fake transport or provider test sink; no real customer destinations |
| Browser | Playwright/E2E once configured | Test base URL and synthetic accounts; isolated storage state |

### 9.1 Test database rules

- Use a dedicated database created for the workflow run.
- Never set CI variables to Production database or a shared developer database.
- Apply migrations from an empty database.
- Run supported upgrade-path tests when schema changes.
- Destroy service state after the job.
- Avoid concurrent tests mutating the same tenant/user fixtures unless the test explicitly verifies concurrency.
- Test constraints using real PostgreSQL, not SQLite substitutions when PostgreSQL semantics matter.

### 9.2 Redis and worker rules

When queue processing is introduced:
- Test duplicate job delivery.
- Test worker restart and lease expiry.
- Test retry/backoff and dead-letter behavior.
- Test outbox publish recovery.
- Test event idempotency and payload version compatibility.
- Verify shutdown does not lose acknowledged work.
- Do not require live external provider secrets for unit-level worker tests.

---

## 10. Migration validation pipeline

Migration validation is a separate, high-risk gate.

### 10.1 Pull-request migration checks

For any Prisma schema, SQL migration or data migration change:
1. Detect whether migration-relevant paths changed.
2. Install the exact pinned ORM/CLI version.
3. Validate schema/contracts using the official command for that pinned major.
4. Create an ephemeral PostgreSQL database.
5. Apply all migrations from an empty database.
6. Apply the candidate migration sequence to a supported prior schema fixture.
7. Inspect or validate generated SQL and required custom SQL.
8. Run database constraint and domain integration tests.
9. Run backfill verification when a data migration is present.
10. Store safe job output and migration artifact identity.

Prisma major-version command and artifact conventions are intentionally not hard-coded here. DATABASE-MIGRATIONS.md and the pinned dependency version own that exact sequence.

### 10.2 Production migration rules

- Migrations run once through a dedicated serialized release job.
- The migration job uses a dedicated, least-privilege schema credential.
- Web and worker runtimes do not run migrations on startup.
- Preflight verifies current schema version and expected prior state.
- Backup/PITR and recovery requirements are checked before risky migrations.
- Only reviewed committed migration artifacts are applied.
- A migration failure stops downstream deployment.
- Ambiguous migration state blocks release until reconciled.
- Destructive contract changes follow expand/backfill/contract and compatibility rules.
- Do not automatically run a down migration to recover Production.

---

## 11. Build artifacts and release provenance

Where the platform supports immutable artifacts:
- Build once for the target release and promote the same artifact to the next environment where compatible.
- Record source commit SHA and artifact digest.
- Keep web and worker artifact versions linked.
- Associate migration version with the release.
- Retain artifact evidence for the rollback/forward-fix window.
- Do not rebuild different code under the same release tag and call it the same artifact.
- Do not include .env files, credentials, private test data, database dumps or customer documents in artifacts.
- Use deployment metadata or provenance attestation where it is supported and configured.

Vercel may build/promote artifacts according to its own deployment model. If a GitHub Actions workflow is the Production orchestrator, document how it identifies the exact Vercel deployment/artifact to promote and how duplicate deployments are prevented.

---

## 12. Preview deployment pipeline

Preview is a review environment, not a substitute for Staging.

Recommended sequence:
1. PR validation passes.
2. The PR is eligible for Preview under the configured trust policy.
3. Build/deploy the exact reviewed PR commit.
4. Protect the Preview URL.
5. Inject Preview-scoped variables only.
6. Use isolated Preview data services or an explicitly safe fake mode.
7. Keep payment and messaging in sandbox/fake mode.
8. Run smoke tests against the Preview deployment.
9. Record deployment URL, commit SHA and smoke result on the PR.
10. Tear down ephemeral resources or expire them according to a retention policy.

Never expose Production secrets to fork PRs or untrusted PR execution. If Preview requires a privileged deploy token, isolate deployment into a trusted workflow that does not execute arbitrary PR code with the token.

Documentation-only PRs need not deploy the app unless a rendered preview materially helps review. They must never trigger a Production deployment.

---

## 13. Staging release pipeline

Staging validates the combined integration branch/release candidate and its operational dependencies.

Expected sequence:
1. Select the reviewed integration candidate; the intended branch is develop once created and adopted.
2. Confirm all PR checks and required reviews.
3. Validate Staging configuration and service isolation.
4. Build web and worker artifacts from the intended source revision.
5. Apply compatible Staging migrations through the dedicated migration job.
6. Deploy worker/web versions in the order defined by DEPLOYMENT.md.
7. Run health/readiness checks.
8. Run critical E2E journeys for identity, workspace, inventory, marketplace, tenancy and enabled financial workflows.
9. Test queue/outbox processing, webhook replay and file handling where configured.
10. Verify monitoring, logs, alerts, database connectivity and queue age.
11. Record migration version, artifact IDs, commit SHA and smoke-test evidence.
12. Block Production promotion until required failures are resolved or explicitly accepted by the authorized owner.

Use synthetic or approved sanitized data only. Staging must use sandbox payment credentials and controlled SMS/email destinations.

---

## 14. Production deployment pipeline

### 14.1 Single release authority

Choose one:
- **GitHub Actions orchestrates Production:** Vercel Git integration may generate Preview builds, but automatic Production promotion must be disabled or gated so it cannot race the release workflow; or
- **Vercel orchestrates Production:** Vercel is the single release authority and provides equivalent migration ordering, approval, worker coordination and post-deploy verification.

Do not run two independent Production deployment paths.

The current Vercel project configuration and production branch setting were not verified in this repository review. Confirm them before implementing the pipeline.

### 14.2 Required production sequence

1. Start only from the protected main promotion or approved immutable release tag.
2. Validate reviewer approvals and required CI checks.
3. Require Production environment approval where supported.
4. Identify exact source SHA and web/worker artifacts.
5. Run preflight checks and confirm current deployment/schema compatibility.
6. Confirm backup/PITR and migration recovery readiness.
7. Acquire a deployment/migration concurrency lock.
8. Run the dedicated reviewed migration job.
9. Stop immediately if migration fails or state is ambiguous.
10. Verify migration/backfill results.
11. Deploy worker compatible with queued payloads and expanded schema.
12. Deploy/promote web artifact compatible with the same schema and worker contracts.
13. Run health/readiness and critical post-deploy smoke checks.
14. Verify outbox/webhook lag, job backlog, error rates, database pool and provider signals.
15. Run financial reconciliation checks where payment features are enabled.
16. Record release commit, deployment ID, migration version, web/worker versions, approver and evidence.
17. Monitor the release and invoke rollback/forward-fix procedures if thresholds or invariants fail.

The exact ordering of worker and web depends on backward compatibility. The release plan must state why that order is safe for the particular change.

### 14.3 Production secrets

Production secrets must:
- Be scoped to the Production environment or a dedicated trusted deployment identity.
- Be unavailable to pull-request jobs and untrusted forks.
- Be limited to the runtime/job that needs them.
- Use short-lived OIDC/federated credentials where supported and approved.
- Never be printed, placed in artifacts, or exposed in client bundles.
- Be rotated through a reviewed procedure.
- Be audited for access and use.

A Production workflow must not execute arbitrary branch code before obtaining privileged deployment credentials.

---

## 15. GitHub Actions security and permissions

Target security baseline:
- Set workflow-level GITHUB_TOKEN permissions to read-only by default.
- Grant contents: write, deployments: write, packages: write or other permissions only to the job that requires them.
- Avoid a personal access token where the built-in token or OIDC can safely perform the task.
- Pin third-party actions to reviewed immutable commit SHAs.
- Set timeouts for jobs and service containers.
- Avoid expression injection from untrusted PR title, branch name, issue text or commit message in shell commands.
- Do not use pull_request_target to check out and execute an untrusted PR head with privileged secrets.
- Use artifact upload/download only for expected non-secret build outputs.
- Verify artifact source SHA before promotion.
- Restrict deployment environments to approved refs and reviewers.
- Avoid broad repository-wide secrets when environment-scoped secrets suffice.
- Use dependency review and secret scanning where available; verify licensing/plan availability and repository settings.
- Do not store customer documents, DB dumps or live provider payloads in workflow artifacts.

---

## 16. Concurrency, cancellation and timeouts

Different workflow types need different concurrency policies.

| Workflow | Concurrency policy | Cancellation |
|---|---|---|
| PR validation | Group by PR/ref | Older run may be cancelled when a newer commit supersedes it |
| Docs validation | Group by PR/ref | Safe to cancel superseded run |
| Preview deployment | Group by PR/ref and exact commit | Superseded Preview may be cancelled after verifying platform behavior |
| Staging release | Serialize per Staging environment | Do not cancel migration/deploy mid-operation without recovery design |
| Production release | Serialize globally per Production environment | Never blindly cancel a running migration or financial release step |
| Scheduled security scans | Avoid overlapping equivalent scans | Safe cancellation only when scan output is not required for a release decision |

Every job needs a bounded timeout. Service startup, test duration, migration lock waiting and deployment polling need explicit limits.

Retry only transient, idempotent operations. Do not automatically retry:
- A payment creation request without its idempotency contract.
- A refund with a new key after an ambiguous result.
- A migration when its applied state is uncertain.
- A destructive deployment step with unknown completion.

---

## 17. Failure handling and recovery

| Failure | Pipeline response | Required recovery |
|---|---|---|
| Install/lint/typecheck/test/build fails | Fail PR checks; block merge | Fix and rerun against final commit |
| PostgreSQL service unavailable in CI | Fail integration job; do not silently skip required tests | Diagnose service health or use deterministic retry for readiness only |
| Migration validation fails | Block migration PR/release | Correct migration and rerun clean/upgrade tests |
| Preview deploy fails | Mark Preview unavailable; PR checks still show validation separately | Retry safe deployment or fix config |
| Staging migration fails | Stop Staging promotion | Inspect migration state and follow migration runbook |
| Staging smoke fails | Block Production promotion | Fix and repeat affected regression checks |
| Production migration fails | Stop web/worker promotion | Follow DATABASE-MIGRATIONS.md; inspect state and forward-fix/restore decision |
| Worker deployment fails | Pause promotion or retain compatible worker per release plan | Restore compatible worker and preserve queued messages |
| Web deploy fails after migration | Determine schema compatibility; use previous compatible web artifact or forward-fix | Do not blindly roll back schema |
| Health/smoke fails | Stop further rollout and declare/review incident as needed | Rollback application or forward-fix according to compatibility |
| Payment outcome ambiguous | Do not retry charge from pipeline | Reconcile same attempt/provider order through payment runbook |
| Secret exposure | Cancel/contain affected workflow | Revoke/rotate secret and follow security incident response |

A green pipeline cannot prove that an external payment was not captured. Provider reconciliation and durable operation state remain authoritative.

---

## 18. Status checks and branch protection integration

Required check names must be taken from successful, actual GitHub workflow runs. Do not configure branch protection with guessed names.

### 18.1 Target required checks

For early M0 foundation:
- install
- lint
- typecheck
- build

As test/service infrastructure is implemented:
- unit
- API/contract
- PostgreSQL integration
- authorization/tenant-isolation
- migration validation
- security/dependency scan
- critical E2E

For sensitive domain PRs, job-level path filters must not accidentally skip a required check in a way that permits merge without evidence. Prefer a stable final summary job that evaluates whether every applicable required job ran and passed.

### 18.2 Check stability

- Use stable, unique job names.
- Ensure required jobs report on pull_request events for the protected target branch.
- Confirm merge-result checks or branch-up-to-date policy is effective.
- Re-run checks after conflict resolution or a material code change.
- Do not accept an old successful workflow run for a newer commit.
- Do not use a manual success status to bypass a failed required test.
- Do not make all jobs optional merely because some tooling is not implemented.

See GIT-AND-BRANCH-PROTECTION.md for repository ruleset policy and the evidence register.

---

## 19. Artifact retention and audit evidence

Retain only what is needed for review, debugging and release audit, according to repository/platform retention settings.

Recommended evidence:
- CI workflow run URL and exact commit SHA.
- Test result summaries and safe logs.
- Migration validation summary and migration artifact identity.
- Build artifact digest or platform deployment ID.
- Staging smoke/E2E report.
- Production approval and deploy record.
- Worker/web versions and migration state.
- Post-deploy health/reconciliation evidence.
- Rollback/forward-fix or incident record when applicable.

Do not upload:
- .env files or credentials.
- Production database dumps.
- Customer documents or identity evidence.
- Raw OTPs, sessions, payment secrets or webhook authorization headers.
- Full unredacted provider payloads containing personal/financial data.

Artifact deletion/retention must not destroy evidence needed for an active incident or legally required audit.

---

## 20. Rollback and forward-fix policy

CI/CD must not treat every failure as an automatic Git revert.

- **Before deployment:** cancel the release candidate, fix the branch and rerun validation.
- **Preview failure:** redeploy the same or corrected PR commit after review.
- **Staging failure:** stop promotion and preserve evidence; no Production action.
- **Application-only regression with compatible schema:** redeploy/promote a known-good compatible artifact.
- **Worker regression:** pause affected consumers or restore a compatible worker; preserve queue messages and operation IDs.
- **Migration already applied:** prefer a compatible application rollback or reviewed forward-fix; do not assume a down migration is safe.
- **Backfill failure:** stop, preserve checkpoint and inspect affected rows before resuming or repairing.
- **Financial mismatch:** reconcile provider and local ledger; correct through audited reversal/adjustment rather than deleting records.
- **Provider outcome unknown:** query/reconcile the same operation; never create a fresh payment/refund solely because the workflow timed out.

Full recovery follows DEPLOYMENT.md, DATABASE-MIGRATIONS.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, BACKUP-AND-DISASTER-RECOVERY.md and INCIDENT-RUNBOOKS.md.

---

## 21. Implementation phases

Implement the pipeline in phases that match repository readiness.

### Phase 0 — Current application CI

Prerequisites:
- Confirm supported Node version and add repository runtime pin.
- Confirm npm lockfile is current.
- Add/verify a stable typecheck script after validating the direct compiler command.
- Confirm lint and build work on a clean install.
- Add workflow permissions, timeouts and safe concurrency.

Initial checks:
- checkout exact commit;
- setup pinned Node/npm;
- npm ci;
- npm run lint;
- typecheck;
- npm run build.

Do not add test, Prisma, Redis, worker or Playwright jobs until the dependencies/configuration/scripts are committed.

### Phase 1 — Test foundation

- Add chosen unit/component/API test tools.
- Add isolated PostgreSQL integration service and migration harness.
- Add Playwright only when critical web journeys exist.
- Add stable test scripts and CI job names.
- Configure branch protection only after successful runs expose exact check names.

### Phase 2 — Database and worker CI

- Pin Prisma major and migration toolchain.
- Add clean database and supported upgrade migration validation.
- Add PostgreSQL concurrency tests.
- Add Redis/worker integration tests.
- Add inbox/outbox, webhook duplicate/replay and graceful-shutdown tests.
- Add artifact compatibility checks for web and worker.

### Phase 3 — Preview and Staging

- Configure protected Preview with isolated data and sandbox providers.
- Decide whether Vercel Git integration or GitHub Actions owns each deployment.
- Add a Staging environment with dedicated database, Redis, storage and provider credentials.
- Add migration rehearsal and critical E2E smoke tests.
- Record release evidence and status check names.

### Phase 4 — Production release governance

- Configure a single Production orchestrator.
- Protect main and Production environment.
- Require approval and exact source commit/artifact.
- Add serialized migration job and worker/web rollout.
- Add post-deploy health, queue and payment reconciliation checks.
- Test failure/recovery paths in Staging before enabling live payment features.

---

## 22. Pipeline configuration ownership

| Configuration | Owner document |
|---|---|
| Branch names, PR requirement and required checks | GIT-AND-BRANCH-PROTECTION.md |
| Local development and feature workflow | DEVELOPMENT-WORKFLOW.md |
| Exact scripts and code quality gates | ENGINEERING-STANDARDS.md and TESTING.md |
| Node/package manager/runtime pin | ENVIRONMENT-CONFIGURATION.md and repository config |
| Environment variable names and secret scope | ENVIRONMENT-CONFIGURATION.md |
| Vercel, database, worker and service deployment topology | DEPLOYMENT.md |
| Migration command/version and rollout | DATABASE-MIGRATIONS.md |
| Test layers and fixtures | TESTING.md |
| Production GO/NO-GO evidence | PRODUCTION-READINESS-CHECKLIST.md |
| Incident recovery | INCIDENT-RUNBOOKS.md and BACKUP-AND-DISASTER-RECOVERY.md |

This document defines pipeline coordination and responsibilities; it does not duplicate every variable, migration command, test case or provider-specific instruction.

---

## 23. Pipeline acceptance checklist

The CI/CD implementation is ready for its first protected merge only when:
- [ ] Workflow files exist and have been run successfully.
- [ ] Node/npm versions are pinned and consistent.
- [ ] npm ci works from a clean checkout.
- [ ] Lint, typecheck and build run on the exact PR commit.
- [ ] Required check names are stable and visible in GitHub.
- [ ] Workflow permissions are least-privilege.
- [ ] PR workflows have no Production secrets.
- [ ] Fork/untrusted PR behavior is safe.
- [ ] Failure and cancellation behavior is defined.
- [ ] Branch protection requires the actual successful checks.

The database/worker gates are ready only when:
- [ ] PostgreSQL integration service is isolated and ephemeral.
- [ ] Migrations pass clean install and supported upgrade paths.
- [ ] Critical constraints/concurrency tests run against PostgreSQL.
- [ ] Redis/worker jobs test duplicate delivery, retry and crash recovery.
- [ ] Web/worker artifacts are version-compatible.

Staging/Production gates are ready only when:
- [ ] Preview/Staging/Production data and secrets are isolated.
- [ ] Production branch and release orchestrator are verified.
- [ ] Staging migration and critical E2E rehearsal pass.
- [ ] Production approval and serialized migration job are enforced.
- [ ] Worker and web deployment order is compatibility-tested.
- [ ] Post-deploy smoke, observability and reconciliation checks exist.
- [ ] Rollback/forward-fix and incident runbooks have been rehearsed.
- [ ] Exact release commit, artifacts, migration and approver are recorded.

---

## 24. Current implementation status

At the time of this update, the inspected documentation branch has:
- package scripts for dev, lint, build and start;
- no verified GitHub Actions workflow under the common workflow filenames checked;
- no Prisma dependency in the inspected package manifest;
- no Redis/worker runtime in the inspected package manifest;
- no configured test runner or Playwright dependency in the inspected package manifest;
- no verified Vercel project settings or Production deployment orchestrator;
- no confirmed develop branch in the repository branch search.

Therefore this document is a target pipeline specification. No workflow YAML, deployment secret, branch protection rule, Preview deployment, Staging service or Production release was created by authoring this document.

Update this status only after inspecting the implementation branch, actual workflows, repository settings, environments and successful run evidence.

---

## 25. Change control

Any change to workflow triggers, permissions, status-check names, environment approvals, migration ordering, deployment authority, artifact identity, secret scope or rollback behavior must be reviewed against this document and its owning specifications.

Before modifying a Production workflow:
1. Inspect the currently deployed source and existing release automation.
2. Identify running deployments/migrations and active release candidates.
3. Record the current workflow and environment configuration.
4. Make the smallest reviewed change.
5. Test the workflow in a non-production environment.
6. Verify the effective GitHub/Vercel settings after applying.
7. Update GIT-AND-BRANCH-PROTECTION.md, DEPLOYMENT.md, ENVIRONMENT-CONFIGURATION.md and the implementation roadmap as applicable.
8. Preserve run links and recovery evidence.

A pipeline is production-ready only when it has been exercised successfully, including failure and recovery paths. A YAML file existing in the repository is not proof that the release process is safe.
