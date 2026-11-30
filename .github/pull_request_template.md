## Summary

Describe the user-visible or operational outcome. Keep this focused on what changed.

## Change classification

- [ ] Feature
- [ ] Bug fix
- [ ] Refactor
- [ ] Documentation
- [ ] Test/tooling
- [ ] Database/migration
- [ ] Security/authorization
- [ ] Financial/payment
- [ ] Deployment/infrastructure

Risk level: LOW / MEDIUM / HIGH / CRITICAL

## Traceability

- PRD requirement:
- Business rule / decision:
- Use case / domain owner:
- State transition (if applicable):
- Related issue:

## API and authorization

- Routes / DTOs changed:
- Permission keys and resource scope:
- Tenant / property / applicant scope:
- Error contract / idempotency impact:

## Data and migration

- Tables / fields / indexes / constraints:
- Migration / backfill:
- Compatibility and lock risk:
- Rollback or forward-fix plan:

- [ ] No database change
- [ ] Database change reviewed

## Side effects and operations

- Audit events:
- Outbox / jobs / notifications:
- Provider / webhook / storage behavior:
- Logs / metrics / alerts / runbooks:
- Environment variables / secrets:

## Security and privacy

- [ ] Actor and organization context are server-derived.
- [ ] Authorization is enforced server-side for the resource and action.
- [ ] Cross-organization / tenant isolation cases are tested where applicable.
- [ ] No secrets, credentials, OTPs, tokens or customer data are committed or logged.
- [ ] Public DTOs and UI props expose only permitted fields.
- [ ] Sensitive reads/writes are audited where required.
- [ ] Security/privacy impact is documented.

## Tests and verification

Commands actually run:

~~~
# Add exact commands and results here
~~~

- [ ] Unit/domain tests
- [ ] Application/integration tests
- [ ] API/contract tests
- [ ] Authorization/security tests
- [ ] PostgreSQL/concurrency tests
- [ ] Worker/provider/replay tests
- [ ] E2E tests
- [ ] Accessibility/responsive checks
- [ ] Lint
- [ ] Typecheck
- [ ] Production build

Do not check a box for a test/check that was not run. List skipped checks and why:

## UI evidence

Screenshots/video and viewports (remove if not applicable):

## Known limitations and decisions

- Known gaps:
- Unresolved decisions:
- Follow-up issue(s):

## Deployment and recovery

- Deployment order:
- Feature flag / rollout:
- Smoke checks:
- Rollback vs forward-fix:
- Recovery/runbook:

## Author confirmation

- [ ] This PR follows ENGINEERING-STANDARDS.md and CODE-REVIEW-AND-PR-CHECKLIST.md.
- [ ] Documentation and ADRs were updated where behavior/architecture changed.
- [ ] The final diff contains only intended changes.
- [ ] I have not claimed unrun tests or unverified deployment.
