# Nestora — Git and Branch Protection Policy

**Status:** Repository governance specification; protection configuration requires explicit application and verification  
**Repository:** VishalChoudhary01/Nestora  
**Default branch verified:** main  
**Current delivery intent:** feature branches → develop/Staging → main/Production  
**Applies to:** All contributors, maintainers, AI coding agents, CI identities and release automation

> This document specifies the intended Git governance model. It does not itself configure GitHub branch protection, repository rulesets, environments, required reviewers or deployment policies. Only repository administrators can apply those settings, and the effective configuration must be verified in GitHub after application.

---

## 1. Purpose and governance goals

Git is part of Nestora's production safety boundary. Branches and pull requests must ensure that:
- Production code comes from a reviewed, identifiable commit.
- Changes are traceable to requirements, tests and approvals.
- Sensitive code receives appropriate ownership review.
- Unreviewed pushes cannot silently change the production branch.
- Database migrations and web/worker deployments remain compatible.
- Hotfixes are possible without bypassing all safeguards.
- Documentation-only work cannot accidentally trigger a Production release.
- Recovery and release evidence are preserved.

The objective is not to add process for its own sake. Controls should be proportional to change risk, reliable enough to enforce, and practical for the current repository/team size.

## 2. Verified repository baseline

The following was checked through the connected GitHub repository metadata and file lookups during this documentation update.

| Item | Observed value | Meaning |
|---|---|---|
| Repository | VishalChoudhary01/Nestora | Public GitHub repository |
| Default branch | main | GitHub reports main as the default branch |
| Matching branch search for main | main exists | Confirmed |
| Matching branch search for develop | No result | A develop branch was not found by the repository branch search |
| Documentation branch | docs/architecture-baseline | Current documentation work target |
| Merge commit allowed | Yes | Repository metadata permits merge commits |
| Rebase merge allowed | Yes | Repository metadata permits rebase merges |
| Squash merge allowed | Yes | Repository metadata permits squash merges |
| Auto-merge allowed | No | Repository metadata reports auto-merge disabled |
| Update branch allowed | No | Repository metadata reports the update-branch feature disabled |

### 2.1 Configuration not verified

The repository metadata available during this review does not expose the effective branch protection/ruleset configuration. Therefore the following are **UNKNOWN**, not enabled or disabled:

- Required pull requests for main.
- Required review count and CODEOWNER approval.
- Dismissal of stale approvals.
- Approval of the most recent push.
- Required status checks and their exact names.
- Conversation resolution requirement.
- Force-push/deletion restrictions.
- Required deployment environments or deployment approvals.
- Tag protection.
- Bypass actor list and emergency bypass policy.

The following exact paths were not found on the inspected main branch:
- CODEOWNERS
- .github/CODEOWNERS
- docs/CODEOWNERS
- .github/pull_request_template.md
- .github/PULL_REQUEST_TEMPLATE.md
- .github/workflows/ci.yml
- .github/workflows/ci.yaml

The same common PR-template paths were also not found on the documentation branch when checked. These lookups do not prove that no workflow exists under a different filename or that no protection setting exists in GitHub.

**Do not describe a control as active until the repository settings or committed configuration have been inspected and a test demonstrates the behavior.**

---

## 3. Branch model

### 3.1 Long-lived branches

| Branch | Purpose | Stability expectation | Deployment intent |
|---|---|---|---|
| **main** | Production source of truth | Always reviewed and releasable | Production |
| **develop** | Integration branch for the next release | Features integrated and collectively tested | Staging, once configured |

The intended team workflow uses develop as the integration branch. Because develop was not found during this repository check, it must be created from the agreed main baseline by an authorized maintainer before the team relies on the feature → develop → main workflow. Do not assume the branch exists or create it silently as part of a documentation-only change.

### 3.2 Short-lived branches

Use one purpose-specific branch for each coherent change.

| Prefix | Created from | Purpose | Merge target |
|---|---|---|---|
| feature/ | develop | New product capability | develop |
| fix/ | develop | Normal bug fix not requiring an urgent Production patch | develop |
| docs/ | develop, or agreed documentation baseline | Documentation-only work | develop |
| refactor/ | develop | Behavior-preserving structural change | develop |
| test/ | develop | Test-only or test-infrastructure work | develop |
| chore/ | develop | Tooling/dependency/configuration maintenance | develop |
| hotfix/ | main | Urgent Production correction | main, then back-merge to develop |
| release/ | develop | Optional stabilization branch if the team adopts release branches | main after release approval |

Do not create a release branch by default. The normal promotion path should remain simple unless stabilization needs justify it.

### 3.3 Naming

Use lowercase kebab-case after the prefix.

Good examples:
- feature/property-unit-creation
- feature/listing-publication
- fix/payment-webhook-deduplication
- docs/git-branch-protection
- refactor/tenant-query-boundary
- hotfix/session-revocation-regression

Avoid personal names, ticket details that may be confidential, vague names such as update or changes, and permanent branches for individual contributors.

### 3.4 Branch lifecycle

~~~text
main
  └── develop
        ├── feature/<capability>
        ├── fix/<issue>
        ├── docs/<topic>
        ├── refactor/<area>
        └── chore/<task>

main
  └── hotfix/<production-defect>
        └── merge/cherry-pick back into develop
~~~

A feature branch should remain focused and short-lived. Delete it after merge unless it is needed for a documented release or investigation.

---

## 4. Branch creation and synchronization

### 4.1 Start a normal feature

First ensure develop exists and is the approved current integration baseline:

~~~bash
git fetch origin
git switch develop
git pull --ff-only origin develop
git switch -c feature/property-unit-creation
~~~

If develop does not exist, stop and confirm whether the team is still using main directly or is ready to establish develop. Do not substitute main without an explicit decision.

### 4.2 Keep a feature branch current

~~~bash
git fetch origin
git switch feature/property-unit-creation
git merge origin/develop
~~~

After resolving conflicts:
- Inspect every conflicted file.
- Check generated files and lockfile consistency.
- Re-run relevant tests and quality checks.
- Review migrations and API contract changes.
- Do not force-push a shared branch to hide or rewrite the conflict history.

Rebase may be used for a private, unshared branch only if the team permits it. Do not rewrite commits already used by another contributor.

### 4.3 Documentation-only work

Documentation changes use docs/<topic>. They should:
- Be based on the agreed documentation/integration baseline.
- Avoid unrelated application or generated-file changes.
- Never be configured as a Production deployment source.
- Update the README and documentation inventory when a new canonical document is introduced.
- State clearly when content describes a target rather than implemented behavior.

The current documentation branch is docs/architecture-baseline. It is not a substitute for a protected main/develop model.

### 4.4 Hotfix branch

~~~bash
git fetch origin
git switch main
git pull --ff-only origin main
git switch -c hotfix/payment-outcome-recovery
~~~

A hotfix starts from the currently deployed main commit, not from develop. After approval and Production release, merge or cherry-pick the exact fix back into develop and resolve any divergence. Verify that the fix is not lost in the next promotion.

---

## 5. Protected-branch policy

Use GitHub branch rulesets or classic branch protection according to the repository's supported configuration and the maintainer's choice. Do not configure two overlapping rule sets without understanding precedence and bypass behavior.

The following are recommended target controls, not settings verified as active.

### 5.1 main protection — highest priority

| Control | Recommended policy | Reason |
|---|---|---|
| Require pull request | Required; no ordinary direct pushes | Every Production change is reviewed |
| Required approvals | At least 1 independent approval; raise to 2 for high-risk changes when team size permits | Independent review |
| CODEOWNERS review | Require for paths only after valid owners are configured | Domain expertise |
| Dismiss stale approvals | Enabled | New commits can invalidate prior review |
| Require approval of latest push | Enabled where supported | Reviewer inspects the final pushed changes |
| Require conversation resolution | Enabled | Blocking review discussion is addressed |
| Required status checks | Require stable checks after CI exists | Reproducible quality gates |
| Require branch up to date | Use only if CI/merge-queue cost is acceptable; otherwise use merge queue or re-run checks on the merge result | Avoid stale validation |
| Force pushes | Prohibited | Preserve review and history |
| Branch deletion | Prohibited | Preserve Production source of truth |
| Restrict bypass | Administrators/automation bypass only for documented emergency policy; ordinary contributors cannot bypass | Controlled emergency path |
| Deployment protection | Production deployment requires approved main source and environment approval | Prevent accidental release |

For changes to authentication, authorization, tenant isolation, schema constraints, migrations, payment, refunds, ledger or cryptographic secrets, require review from a qualified domain/security/finance owner where such a reviewer is available. A required approval count is not a substitute for expertise.

### 5.2 develop protection — integration stability

| Control | Recommended policy | Reason |
|---|---|---|
| Require pull request | Required | Avoid unreviewed integration commits |
| Required approvals | At least 1 independent approval | Catch cross-feature issues |
| Required status checks | Lint, typecheck, unit tests and build once implemented; integration/E2E for affected domains | Verify feature integration |
| Require conversation resolution | Enabled | Review completion |
| Force pushes | Prohibited | Preserve shared integration history |
| Deletion | Prohibited | Keep stable integration base |
| Bypass | Limited to administrators for incident recovery | Avoid informal bypass |

A feature PR targets develop. A separate promotion PR targets main. Do not give every feature contributor direct push access to develop merely for convenience.

### 5.3 release and tag protection

If release branches are adopted, protect release/* against force-push and deletion while active. Limit changes to stabilization fixes and release metadata. Merge critical fixes back to develop.

Protect version tags such as v* against unauthorized creation, movement or deletion. A release tag should point to the exact reviewed commit/artifact that was deployed. Do not move a published Production tag to a different commit.

### 5.4 Short-lived branch policy

Feature/docs/fix branches normally do not need the same protections as main. They should still:
- Have a PR before merging to protected branches.
- Run appropriate checks.
- Avoid shared force-push/rewrite after review unless coordinated.
- Be deleted after merge.
- Never be used as the direct Production branch.

---

## 6. Review and approval rules

Use CODE-REVIEW-AND-PR-CHECKLIST.md for detailed review content.

- PR author cannot approve their own PR as an independent review.
- Approval must apply to the latest relevant changes.
- Material changes after approval require re-review.
- Blocking review threads must be resolved before merge.
- Reviewers must inspect the final diff, not only PR description or screenshots.
- High-risk PRs need the appropriate domain/security/finance review.
- The maintainer should not invent CODEOWNER identities or teams.
- If team size prevents independent approval, explicitly record the temporary exception, risk and owner rather than pretending independent review occurred.

### 6.1 Suggested review matrix

| Change area | Minimum reviewer competency |
|---|---|
| UI-only | React/Next.js and accessibility |
| API contract | Backend/API and client compatibility |
| Authentication/session | Security and identity |
| Authorization/tenant scope | Security and domain ownership |
| Database/migration | PostgreSQL/Prisma and operations |
| Payment/refund/ledger | Financial domain and payment integration |
| Worker/webhook | Backend reliability and provider integration |
| Deployment/secrets/CI | Platform/operations/security |
| Product state/business policy | Product owner/domain owner |

This is a competency requirement, not a claim that those formal teams already exist.

---

## 7. CODEOWNERS policy

A CODEOWNERS file should be added only after valid GitHub users or teams are chosen and have access to the repository.

Recommended location:
- .github/CODEOWNERS

Possible ownership patterns, with placeholders that must be replaced before activation:

~~~text
# Replace every placeholder with a valid GitHub username or team.
# Do not commit these placeholder values as active owners.

/docs/                         @VALID_DOCS_OWNER_OR_TEAM
/src/app/                      @VALID_FRONTEND_OWNER_OR_TEAM
/src/server/modules/identity/  @VALID_SECURITY_OWNER_OR_TEAM
/src/server/modules/access-control/ @VALID_SECURITY_OWNER_OR_TEAM
/prisma/                       @VALID_DATABASE_OWNER_OR_TEAM
/src/server/modules/payments/  @VALID_FINANCE_OR_PAYMENT_OWNER_OR_TEAM
/.github/                      @VALID_REPOSITORY_MAINTAINER
~~~

Before enabling required CODEOWNER approval:
1. Confirm each owner exists and has repository read access.
2. Confirm teams are visible to the repository where team ownership is used.
3. Ensure every critical path has an owner.
4. Avoid broad catch-all owners that make reviews meaningless.
5. Test a PR touching each protected path.
6. Enable required CODEOWNER review only after ownership assignments work.

Do not invent teams such as @Nestora/backend if they do not exist. For an individual-maintainer repository, use the actual maintainer handle only where the maintainer has agreed to own that area.

---

## 8. Merge strategy

Repository metadata currently permits merge commits, rebase merges and squash merges. The configured default merge method and branch-specific use are not verified.

Recommended policy:
- **Feature/fix/docs → develop:** squash merge for a focused, readable integration history.
- **develop → main:** use the team's chosen release-promotion method consistently; a merge commit can preserve the release boundary, while squash may be chosen if the team wants a single release commit.
- **hotfix → main:** preserve traceability to the exact hotfix commit and incident; use the same documented release-promotion convention.
- **hotfix back-merge → develop:** use a normal PR or reviewed cherry-pick with an explicit source commit.

Choose one default merge method in repository settings and document exceptions. If linear history is required, do not simultaneously depend on merge commits for the same protected branch. Avoid mixing methods arbitrarily.

Auto-merge is currently reported disabled. Do not assume it is available; even if later enabled, sensitive migrations and Production promotion still need the required human approval and release sequence.

---

## 9. Commit policy

Use clear, imperative messages that describe the change. Conventional prefixes are recommended:

~~~text
feat: add property creation workflow
fix: prevent duplicate payment allocation
docs: add branch protection policy
test: cover cross-organization access denial
refactor: isolate listing publication policy
chore: update verified toolchain configuration
revert: disable unsafe payment retry behavior
~~~

Rules:
- Keep commits logically reviewable.
- Do not put secrets, customer data or private incident details in commit messages.
- Do not claim tests or deployment ran unless they did.
- Do not amend/rewrite shared commits without coordination.
- Use revert commits for shared history where practical; do not reset protected history to erase an incident.

---

## 10. CI status checks and merge gate

The exact status-check names must be taken from real configured workflows. Do not configure required checks against guessed names.

### 10.1 Target check set

When CI is implemented, consider the following checks as separate, visible jobs:
1. Dependency install from the committed lockfile.
2. Lint.
3. Typecheck.
4. Unit/domain tests.
5. API/contract/component tests as configured.
6. PostgreSQL integration and migration tests.
7. Architecture/import-boundary checks.
8. Security/dependency/secret scanning.
9. Production build.
10. Critical-path E2E smoke tests where runtime infrastructure exists.

The current repository snapshot previously showed only dev/build/start/lint package scripts. Prisma, Redis, worker and automated test runners were not declared in that package snapshot, and a CI workflow at the common ci.yml/ci.yaml paths was not found on main. Re-inspect before configuring the final required-check list.

### 10.2 Rules for required checks

- A required check must be emitted by a trusted workflow and have a stable name.
- Confirm the check actually runs for the correct PR target branch.
- Avoid duplicate jobs with identical ambiguous names.
- Do not allow skipped jobs to satisfy a gate unless skip semantics are intentional.
- Require checks on the merge result or require the branch to be current before merge.
- Re-run checks after relevant changes.
- Do not require checks that are permanently absent or impossible to satisfy.
- Do not mark a failed check as passed through manual comments or status spoofing.

### 10.3 Pull request draft and ready states

Use Draft while work or tests are incomplete. Mark Ready for review only when the author checklist is satisfied and the reviewer can assess a coherent diff. A Draft PR is not eligible for Production promotion.

---

## 11. Deployment and Production branch safeguards

Production must deploy from main only, after the accepted release process.

Recommended safeguards:
- Configure the Production deployment environment to accept only the protected main branch or an approved release tag produced from main.
- Require deployment approval for Production where supported and appropriate.
- Restrict Production secrets to the Production environment and authorized deployment workflow.
- Do not provide Production secrets to docs/*, feature/*, forks or untrusted PR workflows.
- Keep Preview and Staging data stores and provider credentials separate from Production.
- Make documentation-only changes incapable of accidentally triggering a Production deployment.
- Use one Production deployment orchestrator; avoid competing Vercel/GitHub Actions pipelines.
- Apply migrations in a dedicated serialized migration step, not at web/worker boot.
- Deploy compatible worker and web artifacts in the order documented in DEPLOYMENT.md.
- Record commit SHA, migration version, worker/web release and smoke-test evidence.

A successful build or merge does not prove that Production deployment is healthy. Follow DEVELOPMENT-WORKFLOW.md, DEPLOYMENT.md and PRODUCTION-READINESS-CHECKLIST.md.

---

## 12. GitHub Actions and token permissions

When workflows are added:

- Set workflow-level permissions to read-only by default.
- Grant write permissions only to the individual job that requires them.
- Pin third-party actions to reviewed immutable references according to the repository security policy.
- Do not expose repository secrets to untrusted fork PR code.
- Separate build/test jobs from deployment jobs.
- Use environment-scoped secrets for Staging and Production.
- Require protected environment approval for high-risk deployment where supported.
- Prevent pull-request workflows from deploying to Production.
- Avoid running untrusted code with a privileged token.
- Keep artifact provenance and source SHA traceable.
- Cancel superseded non-deployment PR runs where safe; do not cancel a migration/deployment job in the middle of a critical operation without a designed recovery path.

---

## 13. Tagging and release identity

Use release tags only when the project adopts a release versioning policy.

Recommended conventions:
- Stable release tags use vMAJOR.MINOR.PATCH.
- Pre-release tags may use -rc.N when a release candidate workflow is adopted.
- A tag is created from the approved main commit.
- Never move or delete a published Production tag to disguise a deployment.
- Record the tag, commit SHA, deployment ID, migration version and release notes.
- A rollback should deploy a known-good artifact/commit, not rewrite the old release tag.

Do not create tags for every documentation commit unless the repository explicitly adopts a documentation release version policy.

---

## 14. Emergency bypass and break-glass rules

A bypass permission is a security capability.

Normal policy:
- No contributor bypasses PR, required review or required checks.
- Only explicitly named repository administrators or approved automation may use a bypass if GitHub settings support it.
- Bypass is reserved for urgent containment or recovery when normal review is unavailable and delay increases harm.
- A bypass must include a reason, incident/issue reference, exact commit and affected branch.
- The change must receive retrospective independent review.
- Any skipped checks must be rerun as soon as safe.
- Required docs/tests/runbooks must be updated.
- Record the actor, time, reason, scope and follow-up action.

Never use bypass to ship a convenience change, avoid fixing a failing test, skip a migration review or suppress a security finding.

If a payment outcome, tenant exposure, credential compromise or data-loss risk is unclear, follow the relevant incident runbook rather than force-merging an uncertain change.

---

## 15. Branch deletion and cleanup

After a PR merges:
- Delete the short-lived remote branch unless it is an approved release/hotfix investigation branch.
- Keep main and develop.
- Do not delete branches used by an active deployment, rollback or incident investigation.
- Retain release tags and audit evidence according to repository policy.
- Remove stale branches only after confirming no open PR, pending CI, deployment or operational dependency exists.

Automatic branch deletion may be enabled after the team confirms it does not interfere with release evidence or workflows.

---

## 16. Repository access and least privilege

Grant access according to actual responsibility:
- Read: review or inspect code.
- Triage: manage issues/PR metadata without writing code.
- Write: contribute branches and PRs.
- Maintain: manage repository operations/settings within assigned scope.
- Admin: change repository governance and high-risk settings.

Do not grant Admin simply because someone needs to merge code. Use teams only after team membership and ownership are understood. Review collaborators periodically and remove access when no longer needed.

Protect:
- Production environment secrets.
- Branch/ruleset configuration.
- Webhook and deployment credentials.
- Migration/admin database credentials.
- Release tag creation and deletion.
- Workflow modification permissions.

Access changes and emergency actions should be attributable and reviewed.

---

## 17. Initial rollout plan

Because the current branch search found main but no develop, and repository protection settings were not verified, apply this policy in controlled stages.

### Stage A — Establish the baseline
- [ ] Confirm main is the intended Production source branch.
- [ ] Confirm the currently deployed Production commit and Vercel Production branch setting.
- [ ] Decide whether to create develop as the integration branch.
- [ ] Confirm repository maintainers and reviewer availability.
- [ ] Choose the default merge method.
- [ ] Inspect existing workflows and status-check names.
- [ ] Inspect current GitHub rulesets/branch protection in repository settings.
- [ ] Record the current bypass actors and Production environment permissions.

### Stage B — Add governance files
- [ ] Add and review a PR template.
- [ ] Add CODEOWNERS only after valid owners are assigned.
- [ ] Add CI workflows and stable check names.
- [ ] Add documentation for release tag and hotfix conventions.
- [ ] Validate that docs branches cannot deploy to Production.

### Stage C — Protect main
- [ ] Require PRs and independent approval.
- [ ] Require latest-push review and stale approval dismissal.
- [ ] Require conversation resolution.
- [ ] Require the stable CI status checks.
- [ ] Block force-push and deletion.
- [ ] Restrict bypass.
- [ ] Restrict Production deployment branch and environment secrets.
- [ ] Test protections with a safe test PR and verify direct push is rejected.

### Stage D — Protect develop
- [ ] Create develop from the reviewed main baseline if approved.
- [ ] Configure PR and approval requirements.
- [ ] Require core CI checks.
- [ ] Block force-push and deletion.
- [ ] Configure Staging only after its services/secrets are isolated.
- [ ] Test feature → develop → Staging → main promotion.

Do not enable required status checks until the corresponding workflow has run successfully and the exact check name is visible in GitHub.

---

## 18. Verification and evidence register

After applying settings, record:

| Control | Target branch/environment | Evidence | Status |
|---|---|---|---|
| Default branch | Repository | Repository settings snapshot | UNKNOWN |
| Main PR requirement | main | Ruleset/branch protection view plus test PR | NOT_VERIFIED |
| Main approval count | main | Protection setting and approval test | NOT_VERIFIED |
| CODEOWNER review | main | CODEOWNERS plus path ownership test | NOT_CONFIGURED |
| Required CI checks | main/develop | Workflow names and successful PR run | NOT_VERIFIED |
| Force-push restriction | main/develop | Ruleset view and safe rejection test | NOT_VERIFIED |
| Branch deletion restriction | main/develop | Ruleset view | NOT_VERIFIED |
| Production deployment restriction | Production environment | Vercel/GitHub environment settings and deployment test | NOT_VERIFIED |
| Production secrets isolation | Production | Environment configuration audit | NOT_VERIFIED |
| Tag protection | v* | Tag ruleset view and test | NOT_VERIFIED |
| Hotfix back-merge | develop | Merged PR/commit evidence | NOT_APPLICABLE until hotfix occurs |

Update this register only with observed evidence. Do not change status to VERIFIED based on intended configuration or a screenshot that does not show the effective rule.

---

## 19. Change control

Changes to branch naming, protected branches, merge method, bypass actors, release permissions, tag protection or Production deployment source require maintainer review.

When changing Git governance:
1. Record current settings before editing.
2. Identify active PRs, release branches and running deployments.
3. Communicate the change to contributors.
4. Apply the smallest configuration change.
5. Test with a safe PR/direct-push attempt in a controlled branch.
6. Verify the actual settings after save.
7. Update this document, DEVELOPMENT-WORKFLOW.md, DEPLOYMENT.md and README where appropriate.
8. Preserve the evidence and owner of the change.

Do not lock the repository in a state where no maintainer can merge, no required status check can be satisfied or Production cannot be recovered.

---

## 20. Related documents

- CODE-REVIEW-AND-PR-CHECKLIST.md — review severity, required evidence and merge conditions.
- DEVELOPMENT-WORKFLOW.md — local work, feature branches, review, promotion, hotfix and recovery.
- ENGINEERING-STANDARDS.md — contributor and AI-agent behavior.
- IMPLEMENTATION-ROADMAP.md — milestone sequencing and acceptance evidence.
- DEPLOYMENT.md — environment promotion, migration order and Production deployment.
- ENVIRONMENT-CONFIGURATION.md — environment and secret separation.
- DATABASE-MIGRATIONS.md — reviewed schema change and recovery process.
- TESTING.md — CI/test layers and required evidence.
- SECURITY.md — repository, supply-chain and credential security.
- PRODUCTION-READINESS-CHECKLIST.md — release GO/NO-GO controls.

This document defines target governance. GitHub settings, CI workflows, CODEOWNERS, deploy protection and branch existence must be configured and verified separately.
