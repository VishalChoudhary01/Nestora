# Nestora — Code Review and Pull Request Checklist

**Status:** Canonical pull-request, review and merge standard  
**Applies to:** Application code, UI, APIs, domain modules, database changes, workers, infrastructure, tests and documentation  
**Architecture baseline:** Modular monolith · Next.js App Router · TypeScript strict · PostgreSQL/Prisma target · durable worker target  
**Related documents:** ENGINEERING-STANDARDS.md, DEVELOPMENT-WORKFLOW.md, IMPLEMENTATION-ROADMAP.md, TESTING.md, SECURITY.md, DATABASE-MIGRATIONS.md and PRODUCTION-READINESS-CHECKLIST.md

> This document defines review expectations. It does not assert that GitHub branch protection, required reviewers, CI workflows, CODEOWNERS or automated checks are configured. Verify the repository settings and actual workflow files before calling a control enforced.

---

## 1. Purpose

A pull request is a controlled change to a system with sensitive identity, tenant, rental, financial and operational data. Review must establish not merely that code looks reasonable, but that the change preserves the product contract and can be safely tested, deployed, observed and recovered.

Reviewers are responsible for challenging assumptions and finding defects before merge. Authors are responsible for making the change understandable and providing evidence. CI is responsible for repeatable checks, not product-policy decisions or architectural judgment.

A PR must answer:

1. What user or operational outcome changes?
2. Which requirement and business rule authorize that behavior?
3. Which domain owns the behavior and persisted data?
4. Who may perform the operation, on which resource and under what conditions?
5. What happens on retries, concurrency, partial failure and uncertain outcomes?
6. What evidence proves correctness and prevents regression?
7. How is the change deployed, monitored and recovered?

## 2. Non-negotiable review principles

- Review behavior and risk, not only formatting.
- Treat server-side authorization and database integrity as mandatory.
- Require runtime validation at trust boundaries; TypeScript types alone are insufficient.
- Never accept browser-only enforcement for a protected operation.
- Do not accept cross-organization references or unscoped private-data queries.
- Do not accept financial mutations without idempotency, transaction and recovery semantics.
- Do not accept a migration without SQL review and upgrade-path testing appropriate to its risk.
- Do not accept secrets, real customer data or sensitive provider payloads in source, tests, screenshots or logs.
- Do not treat mocks, docs or screenshots as proof of a real provider/database integration.
- Require tests at the layer that owns the behavior.
- Verify the actual commands and CI checks; never infer results.
- Keep the PR focused and preserve unrelated user work.
- If the policy or source-of-truth documents conflict, pause and resolve the conflict rather than choosing silently.

## 3. Source-of-truth review map

| Concern changed | Review these sources |
|---|---|
| Product behavior | PRD.md, BUSINESS-RULES.md |
| Domain state/lifecycle | STATE-MACHINES.md, API-BUSINESS-LOGIC.md |
| System/module boundaries | ADR.md, ARCHITECTURE.md, BACKEND-ARCHITECTURE.md, FOLDER-STRUCTURE.md |
| Frontend route and UI behavior | FRONTEND-ARCHITECTURE.md, UI-ROUTES-AND-NAVIGATION.md, FRONTEND-STATE-MANAGEMENT.md |
| HTTP route and response | API-ROUTES.md, API-CONTRACTS.md, ERROR-HANDLING.md |
| Permissions and scope | AUTHORIZATION.md, ROLE-PERMISSIONS-MATRIX.md, ADMIN-GOVERNANCE.md |
| Data model and integrity | DATABASE-SCHEMA.md, ERD.md, DATABASE-CONSTRAINTS.md |
| Migration behavior | DATABASE-MIGRATIONS.md, DEVELOPMENT-WORKFLOW.md |
| Authentication and OTP | AUTHENTICATION.md, VERIFICATION-FLOWS.md |
| Payment/accounting | FINANCIAL-DOMAIN.md, PAYMENT-FLOWS.md, PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, WEBHOOKS-AND-IDEMPOTENCY.md |
| Jobs and side effects | BACKGROUND-JOBS.md, NOTIFICATIONS.md, FILE-STORAGE.md |
| Privacy and security | SECURITY.md, DATA-LIFECYCLE.md, AUDIT-LOGGING.md |
| Verification | TESTING.md, ENGINEERING-STANDARDS.md |
| Release/operations | DEPLOYMENT.md, ENVIRONMENT-CONFIGURATION.md, OBSERVABILITY.md, MONITORING-AND-ALERTING.md, INCIDENT-RUNBOOKS.md, BACKUP-AND-DISASTER-RECOVERY.md, PRODUCTION-READINESS-CHECKLIST.md |

Not every PR needs every document. The author must identify the applicable sources and explain any meaningful exception.

---

## 4. Change classification and review depth

Classify the PR by the highest risk it touches, not by the number of lines changed.

| Class | Examples | Minimum review depth |
|---|---|---|
| Documentation-only | Typo, link, diagram or explanation | Technical accuracy, links, Mermaid/code fence validation, proposed-vs-implemented wording |
| UI/presentation | Layout, responsive behavior, component styling | Accessibility, responsive behavior, visual regression, loading/error states |
| Read/query path | API list/detail, dashboard, search | Authentication, resource scope, DTO privacy, pagination, query performance, cache isolation |
| Domain/write path | Property, listing, tenancy, maintenance state changes | Business invariants, authorization, transaction, audit, concurrency and negative tests |
| Identity/security | Registration, OTP, session, role, support access | Security review, abuse limits, session/revocation, threat cases, independent reviewer where policy requires |
| Database/migration | Schema, constraint, index, backfill | SQL review, compatibility, lock/data-loss analysis, clean install, upgrade and recovery tests |
| Financial/payment | Invoice, payment, allocation, refund, deposit, ledger | Finance/domain review, idempotency, provider evidence, concurrency, reconciliation and compensation |
| Production/infrastructure | Secrets, deployment, network, backup, CI/CD | Operational/security owner review, isolation, rollback/forward-fix and runbook evidence |

A small change to authentication, tenant scoping or financial posting can be higher risk than a large visual refactor.

## 5. Severity and review outcome vocabulary

Review comments must communicate impact and merge consequence.

### 5.1 Finding severity

| Severity | Meaning | Typical merge consequence |
|---|---|---|
| BLOCKER | Proven path to critical data loss, cross-tenant exposure, unauthorized privileged action, duplicate/incorrect financial effect, credential compromise or unsafe destructive release | Do not merge until fixed or incident/architecture authority explicitly accepts a safe alternative |
| CRITICAL | Severe user/security/data-integrity defect likely to affect real workflows or compromise protected assets | Block merge |
| HIGH | Significant defect, missing essential control/test, unsafe migration or material operational risk | Normally block merge for affected behavior |
| MEDIUM | Correctness, maintainability, UX or coverage issue with bounded impact and a safe workaround | Fix before merge when practical; otherwise record owner and due date |
| LOW | Minor clarity, style or non-blocking improvement | May be addressed separately |

Severity is the impact of the defect, not the author's estimated effort or the reviewer's preference.

### 5.2 Review outcomes

- **APPROVE:** no unresolved blocking findings; required evidence is present.
- **COMMENT:** feedback is advisory or clarification is needed; this is not approval where repository policy requires an approval review.
- **REQUEST_CHANGES:** at least one issue must be resolved before merge.
- **PENDING:** required evidence, decision or test is missing; the PR is not ready.

A comment thread being resolved does not automatically prove the code was fixed. Re-check the final diff and relevant test.

### 5.3 Required finding format

Every blocking finding should state:
- Severity.
- File/line or exact behavior.
- Reproducible scenario or reasoning.
- User/security/data impact.
- Required correction or acceptance condition.
- Test that should prevent recurrence, where applicable.

Avoid vague comments such as "this is insecure" without identifying the trust boundary or attack path.

---

## 6. Author pre-review checklist

Before opening a PR, the author should verify:

- [ ] The branch is based on the expected base and contains only the intended scope.
- [ ] The working tree and staged diff contain no unrelated changes.
- [ ] The PR title and summary describe the actual behavior.
- [ ] The user outcome and acceptance criteria are clear.
- [ ] Relevant PRD/business-rule/use-case/state references are included.
- [ ] Domain ownership and dependency direction are respected.
- [ ] API, DTO, permission and resource-scope changes are listed.
- [ ] Schema, migration, index, backfill and lock impact are disclosed.
- [ ] Audit, outbox, jobs, notifications and provider side effects are disclosed.
- [ ] Runtime input is validated and server-side authorization is enforced.
- [ ] Positive, negative and relevant concurrency/failure tests are added.
- [ ] Lint, typecheck, applicable tests and production build have been run when configured.
- [ ] Screenshots or recordings are supplied for meaningful UI changes.
- [ ] Accessibility and responsive behavior are reviewed for UI changes.
- [ ] Environment variables and secret changes are documented without exposing values.
- [ ] Deployment and recovery notes are included.
- [ ] Documentation and ADRs are updated where behavior or architecture changed.
- [ ] Unrun tests, known gaps and unresolved decisions are stated honestly.

Do not check a box merely because a file or test name exists. The evidence must support the claim.

---

## 7. Product and business-rule review

Reviewers should confirm:

- The implementation matches approved product scope and acceptance criteria.
- Business terminology is used consistently: property, unit, listing, application, tenant, tenancy, agreement, invoice, payment, allocation, refund, deposit and subscription are not treated as synonyms.
- The feature has one authoritative domain owner.
- Legal state transitions and guards match STATE-MACHINES.md.
- Invalid transitions cannot be forced by arbitrary status updates.
- Preconditions are checked at the authoritative server boundary.
- Cancellation, reopening, expiry, archive, deletion and restore behavior are explicit.
- Historical records remain available where audit, tenancy or financial history requires them.
- Cross-domain workflows identify transaction ownership and failure recovery.
- Product decisions are approved or explicitly left out of scope; code does not silently invent policy.

For a transition, reviewers should be able to identify: source state, target state, actor, permission, resource scope, guards, transaction, history/audit record, emitted event, failure result and tests.

---

## 8. Authentication, authorization and tenant-isolation review

This section is mandatory for any protected data or mutation.

### 8.1 Trusted identity and context

- [ ] Actor identity is derived from the server-managed session or explicit workload identity.
- [ ] Client-supplied user ID, organization ID, tenant ID, role or permission is not treated as authority.
- [ ] The correct security plane is selected: public, platform, organization, tenant, applicant or workload.
- [ ] Account/session/membership/grant suspension and expiry are checked.
- [ ] Active organization selection is verified against the actor's membership.
- [ ] Platform grants do not implicitly create organization membership.
- [ ] Tenant relationship does not imply organization staff access.
- [ ] Worker payloads are validated and re-authorized against current records for consequential work.

### 8.2 Resource-level authorization

- [ ] Permission key matches ROLE-PERMISSIONS-MATRIX.md.
- [ ] Organization, property, unit, tenancy, tenant, applicant and document scope are checked as appropriate.
- [ ] Manager/staff property assignments are enforced server-side.
- [ ] Sensitive support access is time-limited, purpose-bound and audited.
- [ ] Step-up/MFA and second approval requirements are enforced for the operation.
- [ ] Permission is re-checked inside the transaction when concurrent revocation or resource reassignment could change access.
- [ ] Repository/query methods are scoped; unrelated records are not loaded before a denial.
- [ ] Concealed-resource behavior follows the API contract and does not disclose existence.
- [ ] Capability summaries in the UI are not treated as credentials.

### 8.3 Required negative tests

Add tests applicable to the changed route/use case:

- Organization A cannot read, update or delete Organization B resources by guessing IDs.
- A manager cannot access an unassigned property.
- A tenant cannot access another tenant's invoice, agreement, deposit or maintenance request.
- An applicant cannot read another applicant's application or private contact information.
- A revoked/suspended membership cannot use a stale route, session or cached action.
- A platform support role cannot access unrestricted organization finance or identity documents by default.
- A public response cannot serialize private or internal-only fields.
- A user cannot elevate a custom role beyond their delegation ceiling.
- A worker cannot perform a job using only an untrusted actor ID from its payload.

A test that checks only whether a button is hidden does not prove authorization.

---

## 9. API and contract review

For route/DTO changes, verify:

- [ ] HTTP method and path follow API-ROUTES.md.
- [ ] Principal, permission and resource scope are recorded.
- [ ] Path, query and body values are separately parsed and runtime-validated.
- [ ] Request size, content type and rate limits are appropriate.
- [ ] DTO is explicit and allow-listed; no raw Prisma/provider object is returned.
- [ ] Date, money, enum, pagination and nullable semantics match API-CONTRACTS.md.
- [ ] Error code and HTTP status follow ERROR-HANDLING.md.
- [ ] 401, 403, non-disclosing 404, 409, 412, 428 and 429 are not conflated.
- [ ] ETag/version preconditions are checked where concurrent edits require them.
- [ ] Idempotency keys are bound to operation and semantic payload for critical writes.
- [ ] Retry metadata is present only when retry is safe.
- [ ] Request/operation IDs are safe and correlated.
- [ ] API response does not expose internal IDs or fields without a documented reason.
- [ ] Compatibility impact for web and future mobile clients is reviewed.

Do not treat successful TypeScript compilation as proof that external JSON conforms to a DTO. Runtime validation remains necessary.

---

## 10. Frontend and UI review

For frontend changes:

### 10.1 Rendering and data boundaries
- [ ] Server Components are used by default for data-backed pages.
- [ ] Client Component boundaries are limited to interactive UI.
- [ ] Server-only imports/secrets do not enter client bundles.
- [ ] Protected data is fetched through authorized server loaders/API contracts.
- [ ] Private data is not statically rendered or placed in shared public caches.
- [ ] Query keys and cache invalidation respect user/security context and active organization/tenant.
- [ ] Logout/account switch/revocation clears the relevant private client cache.
- [ ] Server state is not duplicated into Redux/local storage without a documented requirement.
- [ ] Payment, invoice balance, tenancy and permission states remain server-authoritative.

### 10.2 Interaction states
- [ ] Initial loading and refresh are understandable.
- [ ] Empty state is distinct from zero or missing data.
- [ ] Validation errors are associated with relevant fields.
- [ ] Network errors preserve safe input where appropriate.
- [ ] Conflict/stale version states provide safe recovery.
- [ ] Unknown payment outcome does not display success or failure prematurely.
- [ ] Destructive/financial actions require clear confirmation where policy calls for it.
- [ ] Duplicate submission is controlled in UI and by server idempotency.
- [ ] Focus, keyboard and screen-reader behavior are correct.

### 10.3 Responsive and accessibility checks
- [ ] Mobile, tablet and desktop layouts are reviewed.
- [ ] Long Indian names, addresses, phone numbers and monetary amounts do not overflow.
- [ ] Keyboard navigation and visible focus are usable.
- [ ] Inputs have labels and useful descriptions.
- [ ] Status is not communicated by color alone.
- [ ] Dialogs manage focus and return it appropriately.
- [ ] Reduced-motion preferences are respected.
- [ ] Informative images have appropriate alt text; decorative images are ignored by assistive technology.
- [ ] Target WCAG 2.2 AA criteria are considered for critical workflows.

For a visual change, attach screenshots for relevant viewports and states, not only the happy-path desktop screen.

---

## 11. Backend and module-boundary review

- [ ] Route Handler remains a thin transport adapter.
- [ ] Domain rules live in the owning domain/application boundary, not in UI or duplicated route logic.
- [ ] Application use case has an explicit actor/context and validated input.
- [ ] Domain code does not depend on Next.js, React, Prisma or provider SDKs.
- [ ] Infrastructure implements inward-facing ports.
- [ ] Other modules do not directly mutate another module's owned tables.
- [ ] Cross-module commands use documented contracts/use cases.
- [ ] No circular dependency or deep import into another module's internals is introduced.
- [ ] Transaction coordinator and lock order are explicit for multi-domain workflows.
- [ ] Errors are typed/mapped and do not leak internal details.
- [ ] Tests assert behavior at the layer that owns the invariant.

A module folder or interface alone does not prove that the architecture boundary is enforced. Check actual imports, call sites and tests.

---

## 12. Database and migration review

Mandatory for schema, query, persistence, seed or data migration changes.

### 12.1 Schema and integrity
- [ ] Names, types, nullability and enum values match DATABASE-SCHEMA.md.
- [ ] Relationships match ERD.md and domain ownership.
- [ ] Tenant-owned relations have organization-scoped integrity where applicable.
- [ ] Unique constraints are correct with nullable/soft-deleted rows considered.
- [ ] Foreign keys, delete/update behavior and retention semantics are intentional.
- [ ] Check constraints prevent invalid values/ranges.
- [ ] Critical aggregate limits have a concurrency-safe enforcement strategy.
- [ ] Indexes support measured query/filter/order patterns.
- [ ] Public/private and financial data are separated appropriately.
- [ ] Sensitive/audit/financial history cannot be destructively cascaded.

### 12.2 Migration safety
- [ ] Migration uses the exact pinned ORM/tool version.
- [ ] Generated SQL is reviewed, not blindly trusted.
- [ ] Lock duration, table rewrite, index build and validation behavior are understood.
- [ ] Expand/contract compatibility is considered for old/new web and worker versions.
- [ ] Backfills are resumable, bounded, observable and idempotent where possible.
- [ ] Defaults/nullability are safe for existing rows and concurrent writes.
- [ ] Destructive changes have an approved data/recovery plan.
- [ ] Clean-database migration test passes.
- [ ] Supported upgrade-path migration test passes.
- [ ] Rollback versus forward-fix choice is documented.
- [ ] Migration runner and credentials follow DATABASE-MIGRATIONS.md.
- [ ] No applied migration file is rewritten.

### 12.3 Query review
- [ ] Query scopes organization/resource ownership in the query itself where appropriate.
- [ ] No N+1 or unbounded relation loading is introduced.
- [ ] Pagination is bounded and deterministic.
- [ ] Sorting/filtering cannot bypass authorization.
- [ ] Locking uses stable order and bounded transaction duration.
- [ ] PostgreSQL integration tests cover DB-owned invariants.

A mocked repository test cannot prove a composite foreign key, exclusion constraint, unique index or transaction lock.

---

## 13. Financial and payment review

Any change that affects invoices, collections, allocations, refunds, deposits, expenses or journals requires heightened review.

### 13.1 Money and accounting
- [ ] Amounts use decimal-safe arithmetic; no JavaScript floating-point for authoritative money.
- [ ] Currency is explicit and consistent on all related records.
- [ ] Rounding/precision is defined and tested.
- [ ] Payment, invoice, allocation, refund, deposit and journal are distinct records.
- [ ] Allocation cannot exceed available payment or invoice balance under concurrency.
- [ ] Refund cannot exceed refundable captured amount under concurrency.
- [ ] Security deposit is not treated as rent revenue.
- [ ] Posted journals balance debit/credit per currency.
- [ ] Posted financial history is immutable; corrections use reversals/adjustments.
- [ ] Gateway settlement and fees reconcile separately from capture.

### 13.2 Payment provider and webhook
- [ ] Stable internal payment attempt exists before provider call.
- [ ] No database transaction is held open across gateway network calls.
- [ ] Provider signature is verified against the documented raw body.
- [ ] Merchant account, order/payment reference, amount and currency are validated.
- [ ] Provider event is durably recorded and deduplicated.
- [ ] Duplicate, delayed and out-of-order webhooks are safe.
- [ ] Payment finalization is idempotent across worker retries/crashes.
- [ ] Unknown outcome is represented explicitly and reconciled against the same attempt.
- [ ] Browser redirect/callback never marks payment successful.
- [ ] Notification/receipt failure cannot reverse committed payment.
- [ ] Refund is a separate idempotent lifecycle.
- [ ] Provider success followed by local DB failure has a recovery path.
- [ ] Tests cover concurrency, timeout, webhook replay and reconciliation.

### 13.3 Required review roles/evidence

Where repository/team policy provides them, obtain review from the financial-domain owner and payment/integration owner. If such roles are not yet configured, record the named human reviewer/decision owner in the PR. Do not fabricate an approval or mark a finance review complete without it.

---

## 14. Authentication, privileged access and secrets review

- [ ] Password hashing/session design follows AUTHENTICATION.md.
- [ ] Session tokens are opaque, high entropy, stored as hashes and not exposed to browser JavaScript.
- [ ] Cookie attributes and CSRF behavior are preserved.
- [ ] OTPs/challenges are short-lived, single-use, attempt-limited and rate-limited.
- [ ] Account enumeration and recovery abuse are considered.
- [ ] Secret values are not committed, echoed, logged or added to screenshots.
- [ ] New environment variable is registered in ENVIRONMENT-CONFIGURATION.md.
- [ ] Secret is injected only into the process that needs it.
- [ ] Local/Preview/Staging/Production values and provider modes are isolated.
- [ ] Rotation/overlap/revocation impact is understood.
- [ ] Platform privileged operations require the correct MFA/step-up/approval controls.
- [ ] Support access is scoped, purpose-bound, expires and is auditable.
- [ ] No generic admin bypass or undocumented impersonation is introduced.

If a secret is exposed, do not merely remove it from the latest file. Revoke/rotate it and follow the security incident procedure.

---

## 15. Background jobs, storage and notifications review

### 15.1 Jobs and events
- [ ] The business mutation and outbox record are atomic where required.
- [ ] Job payload has a version and stable ID.
- [ ] Payload is validated on consumption.
- [ ] Worker re-fetches authoritative records before consequential writes.
- [ ] Consumer is idempotent under duplicate delivery.
- [ ] Retryable and terminal errors are distinguished.
- [ ] Backoff, maximum attempts, timeout, lease and concurrency are bounded.
- [ ] Dead-letter/manual review and replay are documented.
- [ ] Graceful shutdown and crash recovery are safe.
- [ ] Queue message is not treated as financial/business source of truth.

### 15.2 Files and notifications
- [ ] Upload intent and finalization require authorization.
- [ ] File size/type/content and malware-scan state are validated.
- [ ] Private object stays private; signed URL is short-lived and issued after authorization.
- [ ] Unscanned content cannot be publicly published.
- [ ] File retention/deletion and audit behavior are defined.
- [ ] Notification recipient resolution does not leak another user's contact data.
- [ ] Preferences/consent and template escaping are respected.
- [ ] Delivery retry does not repeat the underlying business transaction.
- [ ] Provider callbacks are authenticated and deduplicated.

---

## 16. Performance and reliability review

- [ ] Query patterns have appropriate indexes and bounded pagination.
- [ ] No unbounded synchronous work is added to a request path.
- [ ] External network calls are outside open DB transactions.
- [ ] Connection pool and worker concurrency impact are understood.
- [ ] Cache is not used as authorization authority.
- [ ] Cache invalidation follows committed source changes.
- [ ] Worker queue/backlog/retry metrics are available for new job types.
- [ ] Failure behavior for PostgreSQL, Redis, provider, storage and worker outages is defined.
- [ ] Health/readiness checks do not leak secrets or claim readiness when required dependencies are unavailable.
- [ ] Alerts/runbooks are updated for material new operational risk.
- [ ] Performance claims include measurement, environment and workload.

Do not introduce a new cache/search service or service boundary without measured need and ADR review.

---

## 17. Test evidence checklist

The author must provide exact commands and results. The reviewer should inspect the test implementation, not only the green badge.

| Change | Expected evidence |
|---|---|
| Pure domain rule | Unit tests for valid, invalid and boundary cases |
| Application workflow | Use-case tests for actor, orchestration, transaction and side effects |
| API route/DTO | Contract tests for validation, response, errors, auth and rate limits |
| Authorization | Positive grant and negative cross-scope tests |
| Database schema | Clean install, upgrade migration and PostgreSQL integration tests |
| Concurrency invariant | Parallel transaction/race test against PostgreSQL |
| Payment/webhook | Signature, duplicate, out-of-order, timeout, crash and reconciliation tests |
| Background job | Duplicate delivery, retry, terminal failure, dead-letter and restart tests |
| UI form/state | Validation, pending, error, empty, conflict and unknown state tests |
| Responsive/accessibility | Viewport screenshots, keyboard/focus and automated/manual checks |
| Production config | Environment schema, secret boundary and environment isolation checks |
| Operations/recovery | Restore, runbook, alert and replay evidence where affected |

If test infrastructure does not exist yet, the PR must not pretend it ran. Document the blocker and avoid merging a high-risk write path without the required safety evidence.

---

## 18. CI and merge gates

### 18.1 Target CI checks

The intended CI pipeline should include, as applicable:
1. Clean dependency installation from the committed lockfile.
2. Formatting check when a formatter is adopted.
3. ESLint.
4. TypeScript typecheck.
5. Unit/domain tests.
6. Component/API/contract tests.
7. PostgreSQL integration and migration tests.
8. Architecture/import-boundary checks.
9. Security/dependency/secret scanning.
10. Production build.
11. E2E smoke tests for critical paths.
12. Artifact/provenance and deployment preview checks where configured.

### 18.2 Current repository limitation

The inspected root package snapshot declares only dev, build, start and lint scripts; it does not declare test, typecheck, migration or worker scripts. The documentation branch also did not show a verified GitHub Actions workflow at the time of inspection.

Therefore:
- Do not say all target CI checks are enforced until workflows and branch protection prove it.
- For current work, run the checks that actually exist and use the direct TypeScript command only when supported by the installed toolchain.
- Introduce CI gates in the implementation foundation milestone and update this checklist with their actual names.
- A green CI run cannot replace mandatory human review of security, product decisions, migrations or financial correctness.

### 18.3 Merge conditions

Do not merge when:
- A BLOCKER/CRITICAL finding remains unresolved.
- A required HIGH finding lacks a safe resolution or formally accepted exception.
- Required branch protections/checks fail or are unknown for a sensitive release.
- A blocking product/security/financial decision is unresolved.
- Migration or data-loss risk is not understood.
- A critical authorization, tenant-isolation or payment recovery test is missing.
- Required reviewers/approvers have not approved.
- The final diff has not been re-reviewed after material changes.

---

## 19. Exceptions and risk acceptance

An exception is not a way to bypass a security or data-integrity invariant.

For a non-critical exception, record:
- Finding and affected paths/workflows.
- Severity and impact.
- Why immediate correction is not practical.
- Compensating control.
- Named owner.
- Expiry/review date.
- Follow-up issue.
- Approver with authority for that risk.

Do not accept exceptions for cross-tenant data exposure, secret compromise, arbitrary privilege escalation, duplicate financial posting, unverified payment success or destructive data loss without incident-level governance. When in doubt, block and escalate.

---

## 20. Reviewer workflow

1. Read the PR summary, acceptance criteria, risk classification and linked specifications.
2. Inspect the changed-file list and full diff; do not review only the rendered UI.
3. Trace user input through validation, actor resolution, authorization, application use case, persistence and response.
4. Inspect migrations and SQL when data changes exist.
5. Review failure/retry/concurrency behavior for side effects.
6. Inspect tests and confirm that critical tests would fail if the invariant were broken.
7. Check documentation, telemetry, deployment and recovery impacts.
8. Write actionable findings with severity and reproduction.
9. Re-review updated commits and confirm each finding is actually addressed.
10. Approve only when the remaining risk is understood and acceptable under policy.

Reviewers should avoid approving their own changes where independent review is required. Required approval count and reviewer ownership must come from actual GitHub repository settings or an explicit team decision, not from this document alone.

---

## 21. Pull request description template

The reusable GitHub template is maintained at .github/pull_request_template.md. Keep it aligned with this document. Authors should remove inapplicable sections only where the template explicitly permits it; important security/data/financial questions must not disappear silently.

## 22. Review completion record

For sensitive PRs, record a concise review summary in the PR:

- Risk class:
- Required reviewers:
- Blocking findings:
- Authorization/tenant-isolation evidence:
- Migration/data evidence:
- Financial/payment evidence (if applicable):
- CI/test run:
- Operational/recovery impact:
- Accepted exceptions and owners:
- Final decision:

Do not copy secrets or customer content into this record.

---

## 23. Policy maintenance

Update this document and the pull-request template when:
- Branch protection or required checks are configured or changed.
- New test/scan jobs become mandatory.
- New security or financial review ownership is approved.
- API, database or payment policy changes.
- A production incident reveals a missing review control.
- The team adopts code ownership, release approvals or risk exceptions.

A checklist is useful only when it reflects actual code, tools, team authority and evidence. Keep future controls marked as target until configured and verified.
