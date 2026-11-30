# Nestora — Production Readiness Checklist

**Status:** Release governance checklist and evidence register template. It is not proof that any checklist item has passed. Every item must be verified against the implementation and target environment for the specific release.  
**Product:** India-first rental property management SaaS with integrated rental marketplace  
**Initial platform:** Responsive Next.js web application; native mobile is a later milestone  
**Initial market defaults:** India · INR · Asia/Kolkata  
**Release authority:** Named Release Owner with required Engineering, Security, Finance and Operations approvals  
**Canonical product source:** PRD.md  
**Canonical implementation sequence:** IMPLEMENTATION-ROADMAP.md  
**Related documents:** SECURITY.md, AUTHENTICATION.md, AUTHORIZATION.md, ROLE-PERMISSIONS-MATRIX.md, API-CONTRACTS.md, ERROR-HANDLING.md, DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, DATABASE-MIGRATIONS.md, BUSINESS-RULES.md, STATE-MACHINES.md, PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, WEBHOOKS-AND-IDEMPOTENCY.md, FILE-STORAGE.md, NOTIFICATIONS.md, BACKGROUND-JOBS.md, TESTING.md, DEPLOYMENT.md, OBSERVABILITY.md, MONITORING-AND-ALERTING.md, BACKUP-AND-DISASTER-RECOVERY.md, INCIDENT-RUNBOOKS.md and DATA-LIFECYCLE.md.

> **Use this checklist for a specific release candidate.** Copy it into a release record or issue and fill in the evidence columns. Do not mark an item complete because the documentation describes the desired behavior. "Not applicable" requires a reason and owner. A failed or unknown critical item is not a pass.

---

## 1. Purpose and release philosophy

This checklist is the final control that connects product acceptance, engineering verification, financial correctness, privacy/security, deployment readiness and operational ownership.

Nestora is not ready for real customers merely because:
- the homepage renders;
- the application builds;
- the happy-path demo works;
- the database accepts inserts;
- the payment provider sandbox redirects successfully;
- a documentation checklist exists.

A production release must demonstrate that the end-to-end rental lifecycle works, private data remains scoped, financial records are correct, external failures recover safely, operators can detect/respond to incidents, and the deployed version can be rolled forward or safely contained.

### 1.1 Release principles

1. Release only a defined and approved product scope.
2. Test the exact source commit and artifacts being promoted.
3. Treat financial integrity, tenant isolation, identity protection and legal holds as hard gates.
4. Enable optional/high-risk capabilities only after their separate gates pass.
5. Do not use production customer data or live payment methods for routine smoke tests.
6. Preserve durable operation identity through timeout, retry, replay, deployment and restore.
7. Every critical capability has an owner, support path, monitoring and runbook.
8. A failed/unknown gate remains visible; no implicit waiver.
9. An exception is explicit, scoped, time-limited and approved by the correct risk owner.
10. A go decision is recorded with evidence and named signatories.

## 2. Release profile and scope declaration

Before reviewing individual items, define exactly what this release enables.

### 2.1 Release identity

| Field | Release value |
|---|---|
| Product/release name | [Complete] |
| Environment | [Staging / Production] |
| Git repository | VishalChoudhary01/Nestora |
| Source branch/tag | [Complete] |
| Source commit SHA | [Complete] |
| Pull request(s) | [Complete] |
| Web deployment ID/URL | [Complete] |
| Worker artifact/version | [Complete or N/A with reason] |
| Database migration/contract version | [Complete] |
| API version | /api/v1 |
| Release Owner | [Named person/role] |
| Incident Commander/on-call | [Named role/contact route] |
| Planned release window | [Complete with timezone] |
| Rollback/forward-fix owner | [Complete] |
| Finance approver | [Complete when financial scope is enabled] |
| Security/privacy approver | [Complete when sensitive data/security scope is enabled] |

### 2.2 Capability activation matrix

Choose one state for each capability. Do not interpret "built" as "enabled for customers."

| Capability | Planned state | Release gate |
|---|---|---|
| Mobile registration and OTP | [Enabled / Disabled] | Authentication, abuse and delivery gates |
| Owner workspace/property/unit inventory | [Enabled / Disabled] | Authorization and tenant isolation |
| Public listing/search | [Enabled / Disabled] | Public DTO privacy and listing eligibility |
| Applications and viewings | [Enabled / Disabled] | Duplicate, eligibility and privacy rules |
| Tenant linking and tenant portal | [Enabled / Disabled] | Relationship verification and isolation |
| Tenancy and agreements | [Enabled / Disabled] | Overlap, lifecycle, document and legal review |
| Rent schedule and invoice generation | [Enabled / Disabled] | Billing idempotency and schedule accuracy |
| Offline payment recording | [Enabled / Disabled] | Permissions, evidence, allocation and audit |
| Online payment initiation | [Enabled / Disabled] | Separate live-payment gate in Section 13 |
| Refunds | [Enabled / Disabled] | Refund policy, maker-checker and reconciliation |
| Security deposits | [Enabled / Disabled] | Separation from rent revenue and dispute policy |
| Expenses and maintenance | [Enabled / Disabled] | Role/property scope and tenant privacy |
| Notifications | [Enabled / Disabled] | Consent/preferences, recipient and template checks |
| Platform administration/support | [Enabled / Disabled] | Privileged MFA, case scope, approval and audit |
| Public uploads/listing media | [Enabled / Disabled] | Validation, scanning and publication review |
| Private identity/agreement documents | [Enabled / Disabled] | Private storage and access audit |

A capability disabled at launch must be blocked server-side or by a secure feature capability—not merely hidden in the UI. Disabled capabilities must not be reachable through a guessed API route or stale client.

### 2.3 MVP boundary

The PRD's first usable release emphasizes a trustworthy rental lifecycle. The release owner must decide whether online payments are enabled at initial launch. Offline payment recording and allocation may be a separate MVP path if online payment readiness is not established.

Capabilities explicitly later in the PRD—such as native mobile, complex subscription billing, advanced accounting, AI pricing, automated background verification, paid listing promotion, multi-country legal/tax and complex multi-currency accounting—must not silently enter MVP scope without a product decision and their own release gates.

## 3. Evidence and checklist status model

### 3.1 Item status

Use only:
- **PASS:** requirement is implemented and verified with reviewable evidence.
- **FAIL:** requirement is not satisfied or a test found a defect.
- **BLOCKED:** verification cannot be completed because a dependency, environment or owner is missing.
- **N/A:** capability is deliberately out of release scope and is safely inaccessible; reason and approving owner are recorded.

An unchecked box is not a pass.

### 3.2 Evidence requirement

For every critical item record:
- evidence link (CI run, test report, PR, deployment, configuration review, restore drill, reconciliation report or approved sign-off);
- tested commit/version and environment;
- execution date/time and timezone;
- reviewer/owner;
- result and any known limitation;
- linked defect/exception where applicable.

Do not place secrets, session tokens, tenant documents, payment instruments or unnecessary personal data in evidence attachments.

### 3.3 Severity of unresolved findings

| Finding | Release treatment |
|---|---|
| Critical security/data exposure, cross-tenant access, payment duplication, ledger corruption, unbalanced journal, unauthorized money movement, failed legal hold protection | **NO-GO** |
| Authentication/session bypass, unverified webhook accepted, private document accessible without authorization, mandatory audit bypass, unsafe migration/recovery | **NO-GO** |
| Critical workflow unavailable with no safe workaround, failed backup/restore requirement, unresolved payment outcomes without an owner/reconciliation path | **NO-GO** |
| High issue with limited scope but material risk | Block unless risk owner approves a specific, time-bound mitigation that does not weaken a hard invariant |
| Medium/low issue with safe workaround and no effect on security/financial correctness | May be accepted only with owner, deadline and support/workaround |
| Cosmetic issue with no accessibility/security/functionality impact | May be scheduled with product approval |

A business deadline cannot override a hard security or financial correctness gate.

## 4. Product, scope and user journey readiness

### 4.1 Product scope

- [ ] Release scope matches the approved PRD/MVP boundary.
- [ ] Every enabled feature has an owner and acceptance criteria.
- [ ] Explicit unresolved PRD decisions affecting enabled capabilities are resolved in an ADR/product decision record.
- [ ] Deferred capabilities are disabled server-side and excluded from customer-facing claims.
- [ ] User-visible terminology matches actual system behavior; no "paid", "verified", "signed", "available" or "approved" claim without authoritative state.
- [ ] Public pages, private workspaces, tenant portal and platform admin access boundaries are documented.
- [ ] Customer support process and escalation route exist for every critical customer-facing workflow.
- [ ] Pricing, charges, payment fees, refund and deposit disclosures are approved before customer exposure.
- [ ] Product notices and consent/authorization text have been reviewed by the relevant owner.
- [ ] Analytics/success metrics do not collect unnecessary personal or financial data.

### 4.2 Required user journeys

For every enabled journey, complete an E2E run using synthetic/test identities and preserve the test report.

- [ ] Visitor can browse only published, approved public listings.
- [ ] Registration requires a valid mobile number and the approved verification flow.
- [ ] Verified user can sign in, sign out and recover account access safely.
- [ ] Owner can create a workspace with a consistent primary owner relationship.
- [ ] Owner can create properties and units without cross-organization access.
- [ ] Owner/staff permissions respect organization membership and property assignment.
- [ ] Eligible unit can be published as a listing and safely unpublished.
- [ ] Applicant can submit/view only their own allowed application data.
- [ ] Viewing request/schedule follows current listing/application state.
- [ ] Direct tenant onboarding works where the PRD permits it.
- [ ] Applicant conversion/tenant linking cannot claim another person's identity.
- [ ] Tenancy activation rejects exclusive date overlap.
- [ ] Move-out/end preserves historical tenancy and agreement information.
- [ ] Rent schedule creates invoices for eligible billing periods exactly once.
- [ ] Partial payments and allocations follow approved domain policy.
- [ ] Offline payment record/confirmation is attributable to the correct actor.
- [ ] Tenant can access only their authorized tenancy, invoice, agreement and maintenance records.
- [ ] Maintenance and expenses obey role/property scope.
- [ ] Critical actions create required audit records.
- [ ] Notification delivery failure does not undo a committed business transaction.

### 4.3 UX and accessibility

- [ ] All critical screens have loading, empty, error, forbidden and not-found states.
- [ ] Mutation uncertainty is represented explicitly; payment is not shown as failed/successful without evidence.
- [ ] Forms preserve user input on validation and recoverable errors.
- [ ] No critical action is accessible only by hover or pointer.
- [ ] Keyboard navigation and visible focus pass for sign-in, applications, payments, documents and admin flows.
- [ ] Form labels, field errors, dialogs and announcements are accessible.
- [ ] Supported mobile/tablet viewport sizes have been checked for overflow and hidden actions.
- [ ] Contrast and status indicators do not rely only on color.
- [ ] Browser zoom/reflow and touch-target usability are reviewed.
- [ ] Accessibility test results and manual review are recorded.

## 5. Identity, authentication and session readiness

- [ ] Registration requires mobile number and canonical E.164 normalization.
- [ ] Phone ownership is established only by successful purpose-bound OTP verification.
- [ ] OTP is single-use, expires, is attempt-limited and resend-throttled.
- [ ] OTP destination and purpose cannot be changed by modifying a request payload.
- [ ] Provider timeout/delivery ambiguity does not incorrectly invalidate a potentially delivered valid challenge.
- [ ] Login, registration and recovery resist account enumeration.
- [ ] Passwords use the approved Argon2id configuration; plaintext is never stored/logged.
- [ ] Password reset/change tokens are high entropy, single-use, expiring and stored safely.
- [ ] Session tokens are opaque, random and stored as hashes/keyed hashes server-side.
- [ ] Cookies are HttpOnly, Secure in production and use reviewed SameSite/path/domain settings.
- [ ] CSRF/origin checks protect cookie-authenticated mutation requests.
- [ ] State-changing operations cannot be triggered through GET.
- [ ] Logout, session expiry, revocation and security-sensitive account changes take effect server-side.
- [ ] Session rotation and TTL/idle/absolute expiry policy are approved and tested.
- [ ] Account suspension and membership revocation block protected operations.
- [ ] Contact change requires proof of the new destination and does not silently replace a verified contact.
- [ ] Privileged platform roles have approved MFA/step-up before activation.
- [ ] Session cookies, tokens, OTPs and reset links are absent from logs, analytics, URLs and client state.
- [ ] Auth abuse/rate limits and monitoring are enabled for the actual production identity providers.
- [ ] Account recovery/support identity-verification steps are documented.

**Evidence:** Authentication/verification E2E report, session/CSRF tests, configuration review, rate-limit test and privileged-access sign-off.

## 6. Authorization and tenant isolation readiness

- [ ] Platform roles, organization roles, tenant identities, public visitors, provider callbacks and workers are separate trust planes.
- [ ] Every protected route/use case resolves identity from a trusted server-side session or verified service/provider identity.
- [ ] Client-supplied organizationId, tenantId, role, permission, ownerId or property assignment is never accepted as proof of authority.
- [ ] Every organization request validates active membership and exact permission.
- [ ] Property-scoped staff permissions check assignments at execution time.
- [ ] Tenant relationship is verified before reading tenancy, invoice, agreement or maintenance data.
- [ ] Platform operator access is limited by grant, case, purpose, time, approval and audit policy.
- [ ] Super Admin does not silently obtain unrestricted owner finance or tenant-document access.
- [ ] Support impersonation is not available as an unrestricted generic login flow.
- [ ] Every operation-status and signed-document URL issuance request repeats authorization.
- [ ] Database queries scope private reads by trusted organization/tenant context.
- [ ] Composite foreign keys/constraints protect cross-organization references where specified.
- [ ] PostgreSQL RLS, if enabled, is tested with pooled connection reuse and context reset. If not enabled, do not claim it as a control.
- [ ] Public listing DTOs contain no private tenant/owner contacts, identity documents, internal notes or unapproved address precision.
- [ ] Unauthorized resource existence is concealed where policy requires 404 behavior.
- [ ] Frontend navigation/cache is not treated as authorization.
- [ ] Organization switching clears/cancels old private cache and prevents stale response repopulation.
- [ ] Role downgrade/session revoke is effective immediately according to the approved policy.
- [ ] Cross-organization negative tests cover list, detail, mutation, export, file, cursor and operation status paths.
- [ ] Automated test matrix includes owner A vs owner B, staff property scope, tenant vs tenant, applicant vs applicant and platform support scope.

**Hard gate:** Any confirmed cross-organization or cross-tenant data exposure is NO-GO.

## 7. API and application contract readiness

- [ ] All enabled endpoints are listed in API-ROUTES.md with actor, permission and scope.
- [ ] API responses follow the canonical success/error envelopes in API-CONTRACTS.md.
- [ ] Stable error codes and status mappings follow ERROR-HANDLING.md.
- [ ] Request IDs are server-generated and match the response header/meta field.
- [ ] Params, query, headers, JSON, multipart metadata and provider payloads receive runtime validation.
- [ ] Strict schemas reject unapproved mass-assignment fields.
- [ ] Prisma records and provider SDK objects are never serialized directly as public DTOs.
- [ ] Money is a decimal string plus explicit currency code; no JavaScript floating-point money values.
- [ ] Date-only rental/billing dates are not accidentally timezone-shifted.
- [ ] Timestamps are explicit timezone-aware ISO values.
- [ ] Null, omitted and empty values have consistent documented meaning.
- [ ] Pagination cursors are bounded, validated and bound to scope/filter/sort.
- [ ] Sort/filter names are allow-listed; arbitrary query expressions cannot reach Prisma/SQL.
- [ ] ETag/If-Match or the approved expected-version contract protects sensitive edits.
- [ ] Idempotency is required for the commands identified by the route contract.
- [ ] Critical mutations do not receive automatic generic client retries.
- [ ] Async 202 responses are returned only after durable operation acceptance.
- [ ] Operation status retrieval repeats authorization.
- [ ] Malformed success responses and network timeouts are treated as protocol/unknown outcomes where a write may have committed.
- [ ] CORS, CSRF, redirect allow-lists, body-size limits and rate limits are production configured.
- [ ] Error responses contain no stack trace, SQL, Prisma internals, secrets, provider raw payload or unauthorized resource detail.
- [ ] API contract tests cover all enabled critical endpoints and representative failure statuses.

## 8. Database, data integrity and migration readiness

### 8.1 Schema and integrity

- [ ] DATABASE-SCHEMA.md matches the committed Prisma schema and actual database target.
- [ ] DATABASE-CONSTRAINTS.md invariants are implemented in PostgreSQL where required.
- [ ] Owner/membership consistency is enforced.
- [ ] Organization-scoped relationships use correct composite constraints.
- [ ] Exclusive tenancy overlap is prevented under concurrent activation.
- [ ] Billing-period invoice uniqueness prevents duplicate invoice generation.
- [ ] Payment allocation limits are enforced under concurrency.
- [ ] Refund limits are enforced under concurrency.
- [ ] Deposit movements are separate from rent revenue.
- [ ] Financial journal entries balance per currency under the approved accounting model.
- [ ] Issued financial history is not destructively overwritten; corrections use approved reversal/adjustment flows.
- [ ] Audit, idempotency and inbox/outbox persistence is atomic with the critical write when required.
- [ ] Database runtime identity is least-privilege and not a schema owner/superuser.
- [ ] Connection pooling and limits are tested under web/worker concurrency.
- [ ] Production data export/SQL access is restricted and attributable.

### 8.2 Migration readiness

- [ ] Exact Prisma ORM/CLI major is pinned and migration documentation matches that version.
- [ ] Generated migration artifacts are committed and reviewed.
- [ ] Migration runs successfully from an empty database in CI.
- [ ] Upgrade from the previous release schema is tested.
- [ ] PostgreSQL major/extensions and production-like constraints are represented in test environment.
- [ ] Destructive changes use expand-and-contract.
- [ ] Large backfills are bounded, resumable and observable.
- [ ] Lock/rewrite impact and operational window are reviewed.
- [ ] Backup/restore point is available for high-risk changes.
- [ ] Migration runs through one serialized dedicated job.
- [ ] No web or worker startup path runs migrations.
- [ ] Production does not use prisma db push.
- [ ] Failure/partial-application recovery has been rehearsed.
- [ ] Old application/worker compatibility with expanded schema has been verified.
- [ ] Migration status, schema version and source SHA are recorded after deployment.

**Hard gate:** Unknown migration state, unreconciled schema drift or an untested destructive migration is NO-GO.

## 9. Marketplace, inventory and rental workflow readiness

- [ ] Listing is a published representation of an existing rental unit, not duplicate inventory.
- [ ] Listing publication checks current unit/property eligibility and availability.
- [ ] Public listing response includes only approved public fields.
- [ ] Unpublish/expiry preserves unit, application and historical data correctly.
- [ ] Search/filter/sort/cursor behavior is deterministic and bounded.
- [ ] Search projection freshness and failure recovery are understood; PostgreSQL remains authoritative.
- [ ] Application submission rechecks listing availability and duplicate policy transactionally.
- [ ] An applicant can read only their own private application data.
- [ ] Owner/staff application review follows role and property scope.
- [ ] Viewing requests validate current application/listing state and time rules.
- [ ] Duplicate application/viewing requests are safely handled.
- [ ] Applicant conversion requires explicit authorized action and verified linking policy.
- [ ] Direct tenant onboarding works where included in the MVP.
- [ ] Tenant profile linking cannot claim another person's identity.
- [ ] Tenancy activation prevents exclusive overlap under real PostgreSQL concurrency.
- [ ] Move-in, move-out, end and cancellation preserve historical evidence.
- [ ] Agreement versions, approvals and signature/evidence workflow match the product/legal decision.
- [ ] Private address precision and owner contact disclosure match approved marketplace privacy policy.
- [ ] Moderation, abuse reporting and appeal controls are enabled if public listings are open.
- [ ] Marketplace E2E covers publish → search → application → viewing → conversion → tenancy where in scope.

## 10. Billing, invoices and accounting readiness

- [ ] Rent schedule effective-date and due-day semantics are approved.
- [ ] Proration, grace period, late fees, credits and adjustment decisions are resolved for enabled billing behavior.
- [ ] Billing period/occurrence has a stable unique idempotency identity.
- [ ] Re-running a billing job cannot issue a duplicate invoice.
- [ ] Schedule edits do not silently mutate already issued invoices.
- [ ] Invoice snapshots preserve approved line items/totals and audit history.
- [ ] Invoice balance is derived from authoritative allocations/adjustments, not a browser value.
- [ ] Partial payments work with correct remaining balance.
- [ ] One payment to multiple invoices follows approved allocation ordering.
- [ ] Unapplied/overpayment handling has an approved policy.
- [ ] Offline collection has explicit method/reference/evidence and actor identity.
- [ ] Manager/accountant permissions for offline payment confirmation are approved.
- [ ] Deposit transactions are kept separate from rent revenue and expenses.
- [ ] Expense ownership/category/receipt and approval rules are enforced.
- [ ] Financial reports reconcile to source records and define date/time/currency semantics.
- [ ] Financial correction uses reversal/adjustment and maker-checker where required.
- [ ] Invoice, payment, refund, deposit and ledger audit evidence is present.
- [ ] Finance reviewer signs off reconciliation test reports.

**Hard gate:** Financial balances cannot be trusted, posted journals do not balance, or a duplicate invoice/payment can be created by retry/concurrency: NO-GO.

## 11. Offline payment readiness

If offline collections are enabled:

- [ ] Only authorized roles can record/confirm collections.
- [ ] Tenant, invoice, organization and property scope are revalidated.
- [ ] Amount and currency are server-validated.
- [ ] Method/reference/evidence fields follow the approved policy.
- [ ] Recording and verification are distinct if maker-checker policy requires it.
- [ ] Offline collection is not represented as a verified gateway capture.
- [ ] Duplicate reference/entry handling is defined and tested.
- [ ] Allocation and ledger posting are atomic/idempotent.
- [ ] Correction/reversal process is tested and audited.
- [ ] Tenant receipt/notification is issued only after the appropriate confirmation state.
- [ ] Disputes and mistaken records have an owner and runbook.

## 12. Online payment production enablement gate

This section is mandatory only when live online payments are enabled. If online payments are disabled for initial launch, confirm server-side disablement and retain the adapter architecture without enabling live credentials.

### 12.1 Provider configuration

- [ ] Business/provider account onboarding and required product approvals are complete.
- [ ] Live credentials are separate from sandbox credentials.
- [ ] Webhook endpoint and live webhook secret are configured and tested.
- [ ] Secret storage, access and rotation procedure are approved.
- [ ] Callback/return URLs are allow-listed.
- [ ] Provider API/SDK version and error mapping are pinned/reviewed.
- [ ] Customer payment method data is handled through approved provider-hosted/tokenized flow; Nestora does not unnecessarily collect/store card secrets.
- [ ] Payment fees/taxes, receipt language, settlement and support policy are approved.

### 12.2 Correctness and security tests

- [ ] Server calculates amount/currency from current invoice and authorization context.
- [ ] Provider order is bound to the internal payment attempt and expected amount/currency.
- [ ] Checkout/browser callback cannot independently confirm payment.
- [ ] Webhook signature verifies against exact raw request body.
- [ ] Provider account/environment identity is checked.
- [ ] Event deduplication is durable and backed by unique constraint.
- [ ] Duplicate/out-of-order webhook does not duplicate payment, allocation, ledger or receipt.
- [ ] Webhook intake is durable before successful acknowledgement.
- [ ] Database outage before inbox persistence leads to provider-retryable response.
- [ ] Provider success and local finalization are independently observable.
- [ ] Provider timeout/response lost remains outcome-unknown until authoritative resolution.
- [ ] Original idempotency key and provider operation reference are preserved.
- [ ] A new charge is blocked while previous attempt remains unknown.
- [ ] Payment allocation and journal posting are idempotent and atomic.
- [ ] Refund limits, provider refund identity and approval rules are enforced.
- [ ] Refund timeout remains unknown and resolves the same refund operation.
- [ ] Settlement/reconciliation process is running and exceptions have an owner.
- [ ] Finance has reviewed sandbox evidence and production reconciliation procedure.
- [ ] Payment outage and duplicate charge runbooks have been rehearsed.
- [ ] Alerts for unknown state age, missing finalization, duplicate references and ledger mismatch are active.
- [ ] Feature flag/kill switch can stop new attempts without deleting or corrupting existing pending operations.

### 12.3 Live launch restriction — legal and funds-flow approval required

Do not run a real card/UPI charge merely to test production readiness. Use sandbox, deterministic provider fakes, provider test tools and verified configuration.

**No live third-party merchant collection, rent/deposit collection, owner payout, split settlement, fee netting or custody/holding capability may be enabled until the release-specific approval packet below is complete.** A provider account, SDK, signed gateway contract, sandbox certification or merchant onboarding does not replace legal classification.

Required evidence for the exact capability, legal entity, provider account and release candidate:

- [ ] Dated written opinion from qualified Indian counsel identifies the legal entity/entities, activity, merchant-of-record, marketplace/e-commerce role, provider role and end-to-end funds flow.
- [ ] Opinion explicitly assesses the current RBI Payment Aggregator Direction, including the restriction on a PA business carrying out marketplace business, and explains how the approved structure complies or why the capability is outside the PA activity.
- [ ] LEG-DEC-004, LEG-DEC-005, LEG-DEC-006 and LEG-DEC-007 have recorded, evidence-linked decisions; LEG-DEC-017 tax treatment is approved where relevant. “Not applicable” requires counsel's written rationale.
- [ ] Approved funds-flow diagram identifies payer, supplier/merchant, provider/acquirer, every account holder, settlement beneficiary, refund source and every party able to receive, hold, pool, split, net, redirect or control funds.
- [ ] Provider contract/product approval and merchant onboarding responsibilities match the written opinion and diagram.
- [ ] Finance approves accounting, tax, reconciliation, refund, dispute, settlement and bank-evidence procedures.
- [ ] Security approves provider/data controls, secrets, webhook verification, incident obligations and production access.
- [ ] Engineering verifies server-side live gate, environment/provider account identity, idempotency, reconciliation, kill switch and no client-side bypass.
- [ ] Product approves customer disclosures, merchant identity, fee/charge transparency and exact enabled scope.
- [ ] Release record stores counsel opinion reference, decision IDs, diagram version/hash, provider contract reference, sign-off names/timestamps, candidate SHA and enabled capability list in an access-controlled evidence system.

**Offline collection distinction:** Recording an owner-confirmed cash/bank/direct-UPI receipt may be a recordkeeping workflow rather than Nestora receiving funds, but that classification depends on actual conduct and controls. Do not let Nestora receive, pool, control, route or settle the funds under the guise of recording a receipt unless that model has its own written legal approval. Finance must approve evidence and maker-checker controls.

**Nestora SaaS subscriptions:** Keep subscriptions for Nestora's own supply distinct from landlord rent/deposit and third-party merchant collections. Review the contracting entity, merchant-of-record, tax and provider account independently; approval of SaaS subscription payments does not authorize owner rent/deposit flows.

**Hard gate:** Missing/expired legal classification, unresolved PA/marketplace relationship, inconsistent merchant/fund flow, missing approval, forged webhook accepted, duplicate charge/refund possible through retry, unresolvable unknown outcome, incorrect amount/currency binding, or unreconciled financial state: NO-GO.

## 13. File storage, agreements and private document readiness

- [ ] Storage account/bucket is environment-isolated and private by default.
- [ ] Runtime, upload, download and scanner credentials have least privilege.
- [ ] Object keys are opaque and do not grant access.
- [ ] Upload intent binds to approved parent resource, organization, purpose, size and file category.
- [ ] Browser MIME/extension is not treated as proof of content.
- [ ] File signature/content, size, checksum and metadata are validated.
- [ ] Uploads begin quarantined.
- [ ] Malware scanner and image/PDF transformation run in constrained environment.
- [ ] Scanner timeout/unavailability keeps files quarantined.
- [ ] Polyglot, archive bomb, path traversal, oversized and active-content cases are tested.
- [ ] Finalization is idempotent and cannot reassign a file to another organization/resource.
- [ ] Private download requires fresh server-side authorization.
- [ ] Signed URLs are short-lived, not logged and not placed in analytics/referrer paths.
- [ ] Private docs use safe content disposition/cache headers.
- [ ] Listing media is an approved public derivative; original private documents remain private.
- [ ] Identity/agreement sensitive reads are audited where policy requires.
- [ ] Retention, deletion, legal hold and object version recovery are verified.
- [ ] Tenant document download and cross-tenant denial are in E2E/security tests.

## 14. Notifications, OTP and communication readiness

- [ ] SMS/email providers and environment credentials are approved.
- [ ] Test and production sender identities are isolated.
- [ ] OTP messages follow verification security policy.
- [ ] Recipient is resolved from authoritative account/resource relationship.
- [ ] Tenant/owner/staff notification templates have recipient-specific data minimization.
- [ ] User preference, consent and quiet-hour rules are implemented as approved.
- [ ] Template variables are escaped and versioned.
- [ ] Duplicate logical notification intents are deduplicated.
- [ ] Provider timeout/acceptance/delivery statuses are distinguished.
- [ ] Retry exhaustion and dead-letter/manual review are monitored.
- [ ] Wrong-recipient and incorrect-sensitive-content procedures are tested.
- [ ] Failed notification cannot roll back a committed payment/tenancy/invoice.
- [ ] Receipt and payment-confirmation messages occur only after authoritative server confirmation.
- [ ] Email/SMS testing cannot reach real customer destinations accidentally.
- [ ] Provider outage and notification incident runbook has an owner.

## 15. Background worker and scheduler readiness

- [ ] Worker is deployed as a separate supported long-running process/service.
- [ ] Worker uses environment-specific, least-privilege credentials.
- [ ] Job envelopes are versioned and runtime validated.
- [ ] PostgreSQL inbox/outbox/operation rows provide durable source for critical work.
- [ ] Redis loss/rebuild procedure is tested.
- [ ] Job consumers are idempotent under at-least-once delivery.
- [ ] Retry classification distinguishes transient, permanent and outcome-unknown failures.
- [ ] Exponential backoff is bounded and jittered where applicable.
- [ ] Dead-letter queue has access controls, ownership and replay approval.
- [ ] Worker graceful shutdown releases/recover leases safely.
- [ ] Worker concurrency respects database and provider capacity.
- [ ] Old/new worker versions can process compatible message envelopes during deploy.
- [ ] Recurring invoice scheduler has durable occurrence identity and duplicate prevention.
- [ ] Delayed scheduler recovery catches up without duplicate invoices.
- [ ] Payment/refund tasks reconcile original operations after crash/timeout.
- [ ] File scanning/export/deletion tasks preserve security and legal holds.
- [ ] Worker health, oldest eligible job age, retries and dead letters have alerts.
- [ ] Harmless staging job and worker restart/replay test pass.

**Hard gate:** Critical financial or privacy jobs can be lost, repeated unsafely or replayed without authority: NO-GO.

## 16. Security and privacy readiness

### 16.1 Application security

- [ ] Threat model and data classification are reviewed for enabled release scope.
- [ ] TypeScript strict checks and runtime validation are enabled for implemented code.
- [ ] SQL is parameterized; client cannot supply raw ORM query structures.
- [ ] XSS handling, CSP and security headers are tested.
- [ ] CSRF, Origin, CORS and open-redirect protections are tested.
- [ ] SSRF controls exist for any server-side URL fetch/import capability.
- [ ] Request/file/body/query size limits and abuse protections are configured.
- [ ] Secrets are never committed or exposed in NEXT_PUBLIC bundles.
- [ ] Dependency and secret scanning have been run.
- [ ] Critical/high security findings are resolved or formally blocked/approved under policy.
- [ ] Production database, Redis, object storage and admin paths are not publicly exposed.
- [ ] Preview builds cannot access production credentials/resources.
- [ ] Production access is least-privileged and MFA-protected as required.
- [ ] Security logs/alerts are redacted and access-controlled.

### 16.2 Privacy and legal readiness

- [ ] Personal-data inventory, purposes and recipients are documented.
- [ ] User-facing privacy notice and terms are reviewed by qualified counsel/product owner.
- [ ] Consent or other applicable processing basis and record is defined where required.
- [ ] Public listing disclosure and address precision are approved.
- [ ] Tenant/applicant document access and retention are approved.
- [ ] Data access/correction/export/deletion procedures have owners.
- [ ] Legal-hold behavior is defined and tested.
- [ ] Processor/vendor contracts, data location and transfer posture are reviewed.
- [ ] Retention periods are approved by qualified legal/tax/compliance review; they are not invented by engineering.
- [ ] Privacy incident identification, escalation and notification decision authority are documented.
- [ ] Data copied to test/staging is synthetic or approved sanitized data.

Do not treat this checklist as legal advice. Applicable India privacy, cybersecurity, rental, consumer, tax and payment obligations need current professional review.

## 17. Auditability and administrative governance

- [ ] Critical financial, permission, ownership and lifecycle mutations create required audit events.
- [ ] Mandatory audit write failure rolls back the associated critical mutation when specified.
- [ ] Audit records are append-only under the approved database/service controls.
- [ ] Actor attribution distinguishes user, tenant, platform operator, provider and worker.
- [ ] Sensitive document access is audited under the data classification policy.
- [ ] Platform grant, role change, support access, approval and break-glass actions are attributable.
- [ ] Audit data is not exposed through broad owner/tenant endpoints.
- [ ] Audit archive integrity and restoration are verified.
- [ ] Support/impersonation policy does not enable unrestricted access.
- [ ] Maker-checker separation applies to high-risk financial/admin actions.
- [ ] Emergency access has expiry, reason, alert and post-use review.
- [ ] Operators cannot edit/delete immutable ledger history or forge provider evidence.

## 18. Performance, capacity and resilience readiness

- [ ] Performance budgets and SLOs have owners and approved targets.
- [ ] Load test uses production-like data volume and expected concurrency.
- [ ] Peak web concurrency and database connection budget are validated.
- [ ] Query plans and indexes are reviewed for critical dashboards, listing search, invoice lists and financial reports.
- [ ] N+1 and unbounded result queries are tested/reviewed.
- [ ] Request, transaction, provider and job timeouts are bounded.
- [ ] Queue throughput and backlog drain capacity are measured.
- [ ] Per-organization fairness/backpressure protects shared services.
- [ ] Storage upload/download and image delivery have size/throughput limits.
- [ ] Degraded provider/dependency behavior is safe.
- [ ] Circuit breaker does not mark pending payments failed or suppress reconciliation/webhook intake.
- [ ] Cache invalidation and organization/user isolation are tested.
- [ ] No global mutable server cache leaks request/tenant data.
- [ ] Soak/spike/load test results and bottlenecks are recorded.
- [ ] Cost/capacity limits and budget alerts are reviewed.

Numeric latency, throughput and capacity thresholds must come from the approved SLO and actual load tests, not invented checklist values.

## 19. Testing and quality gates

- [ ] Clean install with committed lockfile succeeds.
- [ ] Lint and TypeScript typecheck pass.
- [ ] Unit/domain tests pass for rules affected by the release.
- [ ] PostgreSQL integration tests pass for affected constraints/transactions.
- [ ] API contract tests pass for affected routes.
- [ ] Authentication/authorization/cross-tenant tests pass.
- [ ] Payment/refund/ledger tests pass when financial code changes.
- [ ] Webhook duplicate/out-of-order/failure injection tests pass.
- [ ] Worker retry/lease/crash/dead-letter tests pass when worker code changes.
- [ ] File upload/quarantine/download/privacy tests pass when storage code changes.
- [ ] Frontend component and state-cache tests pass for changed UI.
- [ ] Playwright critical journeys pass on the release candidate.
- [ ] Accessibility tests and required manual review pass.
- [ ] Migration clean-install and upgrade-path tests pass.
- [ ] Security/abuse tests pass for affected attack surfaces.
- [ ] Performance/load tests pass where the release changes capacity-sensitive code.
- [ ] Test reports are tied to exact source commit SHA.
- [ ] Flaky tests have identified causes and are not silently skipped.
- [ ] Required test unavailable/blocked is reported as BLOCKED, never PASS.

## 20. Monitoring, alerting and support readiness

- [ ] Web/API, database, Redis, worker and provider telemetry is operational.
- [ ] Deployment/source SHA markers are visible in dashboards.
- [ ] Critical user capability SLOs and SLIs are approved.
- [ ] Alerts exist for availability/latency, DB saturation, queue age and worker failure.
- [ ] Billing occurrence gaps and duplicate prevention signals are monitored.
- [ ] Payment unknown age, missing finalization, refund and reconciliation mismatch are monitored.
- [ ] Webhook signature failures and inbox processing lag are monitored.
- [ ] Authentication abuse and privilege anomalies are monitored.
- [ ] Cross-organization access anomalies are monitored.
- [ ] Private file, malware scanning, deletion and legal-hold failures are monitored.
- [ ] Backup freshness/restore readiness is monitored.
- [ ] Every alert has an owner, severity, runbook, dashboard, test and recovery condition.
- [ ] Paging/notification route and secondary escalation were tested.
- [ ] Alternate escalation path exists for monitoring-provider/channel outage.
- [ ] Dashboards enforce role-scoped access and do not expose PII/secrets.
- [ ] Log/trace redaction is tested with seeded secret/PII fixtures.
- [ ] Customer support playbooks and status messaging are ready.
- [ ] On-call rota/primary and secondary owners are assigned before public launch.

## 21. Backup, restore and disaster recovery readiness

- [ ] PostgreSQL automated backup and PITR capability is confirmed with provider evidence.
- [ ] Backup encryption and access restrictions are reviewed.
- [ ] Backup freshness meets approved RPO target.
- [ ] Restore to isolated environment has succeeded.
- [ ] Restore drill validates schema, constraints and critical customer records.
- [ ] Financial invariants and ledger balance are verified after restore.
- [ ] Payment/refund/settlement reconciliation after restore is documented and tested.
- [ ] Object storage versions/replication/deletion behavior is reviewed and restore-tested.
- [ ] Redis queue can be rebuilt from PostgreSQL durable records.
- [ ] Worker/outbox/inbox/idempotency state is reconciled.
- [ ] Audit archive integrity and continuity are verified.
- [ ] Deleted-data tombstones and legal holds are replayed before restored system is opened to users.
- [ ] Session revocation/credential rotation after restore is considered and tested.
- [ ] RTO/RPO targets are approved and achieved in a drill, not just written down.
- [ ] DR owner and communication path are assigned.

**Hard gate:** No tested restore path for a production data system, missing critical encryption key recovery, or financial/privacy state not reconcilable: NO-GO.

## 22. Deployment and environment readiness

- [ ] Exact source commit is reviewed and approved.
- [ ] Branch, tag and production release source are correct; documentation branch is not configured as production source.
- [ ] Production build succeeds from clean checkout and committed lockfile.
- [ ] Node/npm/runtime versions are pinned and compatible with deployment.
- [ ] Vercel project/root directory/production branch are verified.
- [ ] Preview and staging are protected and isolated from production resources.
- [ ] Production environment variables are schema-validated without exposing values.
- [ ] No secret is stored in repository or browser bundle.
- [ ] Database migration uses the approved pinned Prisma version and one dedicated job.
- [ ] Web/worker rollout order and message compatibility are rehearsed.
- [ ] Database connection pooling and region selection are verified.
- [ ] DNS, HTTPS, TLS, canonical host, cookies, CSP, CORS and CSRF settings are checked.
- [ ] Worker is independently deployed and healthy.
- [ ] Object storage and provider sandbox/live configuration are separated.
- [ ] Post-deploy smoke test has been run on the intended release.
- [ ] Source SHA, deployment ID, migration state and worker version are recorded.
- [ ] Rollback/forward-fix path is approved and compatible with current schema/data.
- [ ] No migration runs automatically at every web/worker startup.
- [ ] Only one production deployment orchestrator is active.

## 23. Incident response and on-call readiness

- [ ] Incident Commander role and deputy are assigned.
- [ ] Severity/declaration thresholds are understood by responders.
- [ ] Runbooks cover payment, webhook, DB, queue, OTP, storage, cross-tenant exposure, compromised credentials, ledger mismatch, deployment, notification, deletion/legal hold, backup/DR and privileged-admin misuse.
- [ ] Finance, Security, Privacy, Engineering and Support escalation contacts are recorded.
- [ ] Customer/stakeholder communication templates are approved.
- [ ] Evidence preservation and access restrictions are tested.
- [ ] Provider support/account escalation details are documented.
- [ ] Emergency secret rotation and session revocation are rehearsed.
- [ ] Worker pause/provider disable/feature flag actions are understood.
- [ ] Incident tabletop has been completed and action items assigned.
- [ ] Postmortem and corrective action ownership is defined.

## 24. Customer support, legal and operational readiness

- [ ] Support can identify account/workspace/operation using safe request and operation references.
- [ ] Support cannot request passwords, OTPs, session cookies or payment secrets.
- [ ] Support access to customer data is restricted, case-scoped and auditable.
- [ ] Escalation exists for wrong payment, duplicate charge, refund, disputed offline payment and rent balance issue.
- [ ] Tenant privacy and document-access requests have approved support workflow.
- [ ] Customer communication explains payment unknown state without asking tenant to pay again.
- [ ] Terms, privacy notice, refund/deposit/payment disclosures and agreement templates are reviewed.
- [ ] Required provider, payment and domain/business onboarding is complete.
- [ ] Finance reconciliation ownership and settlement review cadence are assigned.
- [ ] Data protection/privacy request owner and legal escalation contact are assigned.
- [ ] Support hours and out-of-hours expectations are published accurately.
- [ ] No customer is promised an SLA or feature that operations cannot deliver.

### 24.1 Statutory consumer grievance readiness — conditional on Legal applicability

- [ ] Dated counsel opinion confirms applicability by legal entity, service/activity, supplier role, consumer and intake channel; unresolved classification remains gated.
- [ ] Formal grievance officer and deputy/continuity appointment, public contact details and command permissions are verified.
- [ ] Source receipt, authoritative entity receipt and system ingestion timestamps are distinct and auditable.
- [ ] 48-hour acknowledgement and one-calendar-month redressal calculation use a counsel-approved, versioned rule and boundary tests.
- [ ] Statutory clock cannot pause/reset on queue, assignment, seller/provider/customer waiting, ticket closure or internal SLA events.
- [ ] Original complaint and officer-recorded copy are separately preserved; amended Rule 4(5) copy workflow is tested for complaints governed from 1 January 2027.
- [ ] Effective-date transition from the original 2020 Rules to the 2026 Amendment is rehearsed; no future requirement is misrepresented as already effective.
- [ ] NCH partnership/convergence requirement from 1 January 2027 is assessed and completed where the covered entity is required to comply.
- [ ] Marketplace ticket number, legal entity/officer/contact disclosures and seller-side obligations are approved where applicable.
- [ ] Redressal is evidenced by an authorized decision and completed action; a reply, supplier referral, ticket closure or refund initiation alone cannot mark redressed.
- [ ] Breach escalation, staffed continuity, privacy, retention, legal hold, restore and evidence reporting are exercised.
- [ ] Legal, Support Operations, Privacy/Security and Engineering sign the dated release evidence packet.

**Hard gate:** Do not enable the covered statutory workflow or claim compliance until each applicable item is evidenced. This gate does not decide whether Nestora is legally covered.

### 24.2 Intermediary grievance and urgent-content readiness — conditional on Legal applicability

- [ ] Dated counsel opinion identifies the exact legal entity, computer resource/service, intermediary role, content surfaces and complaint categories covered by Rule 3(2).
- [ ] Intermediary Grievance Officer and deputy/continuity coverage are formally appointed, publicly disclosed where required, access-tested and staffed for the approved receipt channels.
- [ ] Rule 3(2)(a)(i) 24-hour acknowledgement and seven-day resolution use a distinct counsel-approved policy, receipt basis, event evidence and tests.
- [ ] Rule 3(2)(a)(ii) orders/notices/directions from the Appropriate Government, competent authority or court are received and acknowledged with source/evidence and actor attribution; no unsupported numeric acknowledgement period is invented.
- [ ] The 36-hour first proviso is enabled only for requests to remove information/links relating to Rule 3(1)(b), with sub-clause (i), (iv) and (xi) exclusions enforced and tested.
- [ ] Rule 3(2)(b) two-hour remove/disable-access handling is enabled only for its specified individual private-area/nudity/sexual-act/impersonation content and individual/on-behalf complaint conditions; this is tracked as an action, not falsely marked as full grievance resolution.
- [ ] Rule 3(1)(d) qualifying court orders/reasoned authorised Government or agency intimations have a validated three-hour remove/disable-access path measured from the legally relevant actual-knowledge event. Written intimations prove written delegation, Joint Secretary/Director or police-DIG rank as applicable, the legal basis/statutory provision, nature of unlawful act and exact content locator.
- [ ] Rule 3(1)(g) removed/disabled information and associated records are preserved for at least 180 days in the specified cases, or longer where a court/lawfully authorised Government agency requires it; deletion and restore tests prove the hold cannot be bypassed.
- [ ] Rule 3A Grievance Appellate Committee appeal is implemented through online dispute resolution from filing to decision; filing date, Grievance Officer communication, applicable 30-day filing window, Committee decision, order receipt, compliance action and upload/report are evidenced. Unresolved/no-communication filing trigger is counsel-approved.
- [ ] Urgent intake, escalation, evidence preservation, victim-safe communication and moderation authority are exercised; 24/7 coverage is provided where required by the actual channel and approved operating model.
- [ ] IT Rules acknowledgement/resolution/action clocks remain distinct from Consumer E-Commerce Rule 4/Rule 6 clocks, internal support SLAs and general content-moderation targets.
- [ ] Rule-specific route/permission, abuse safeguards, exact content classifications, dispatch/action evidence, alerting, retention and restore tests pass.
- [ ] Legal, Trust & Safety/Support Operations, Security/Privacy and Engineering sign the dated evidence packet for the exact service and release.

**Hard gate:** Do not publish or enable an intermediary grievance channel or claim IT Rules compliance until its applicability, appointment, intake, clocks, operational coverage and technical evidence are approved. This gate does not presume Nestora is an intermediary.

## 25. Go/no-go decision

The Release Owner records one outcome only after reviewing evidence from all applicable sections.

### GO conditions

A release may be marked GO only when:
- all applicable hard gates are PASS;
- no unresolved critical/high risk has been accepted in violation of policy;
- all N/A decisions are safe, server-enforced where appropriate and approved;
- evidence is tied to the exact candidate commit/environment;
- release, rollback/forward-fix and incident owners are present;
- finance/security/privacy approvals are complete for the capabilities enabled;
- the team understands what features are enabled and disabled;
- post-release monitoring and support coverage are active.

### NO-GO conditions

The decision is NO-GO when:
- cross-tenant/private data exposure is possible or confirmed;
- payment/refund/ledger outcome cannot be trusted;
- duplicate charge/refund or duplicate invoice can occur through ordinary retries/concurrency;
- unverified webhook can mutate financial state;
- critical audit or legal-hold control can be bypassed;
- migration/database state is unknown;
- restore path is untested for required production data;
- critical alerts/runbooks/support ownership are missing;
- deployment is not reproducible or safe to contain;
- required evidence is absent or the responsible owner cannot explain the recovery path.

### 25.1 Final sign-off record

| Role | Name | Decision | Evidence/reference | Date/time |
|---|---|---|---|---|
| Release Owner | [Complete] | [GO / NO-GO] | [Link] | [Complete] |
| Engineering Lead | [Complete] | [Approve / Block] | [Link] | [Complete] |
| Security Lead | [Complete] | [Approve / Block / N/A with reason] | [Link] | [Complete] |
| Finance Operations | [Complete] | [Approve / Block / N/A with reason] | [Link] | [Complete] |
| Operations/DR Owner | [Complete] | [Approve / Block] | [Link] | [Complete] |
| Product Owner | [Complete] | [Approve / Block] | [Link] | [Complete] |
| Privacy/Legal Reviewer | [Complete] | [Approve / Block / N/A with reason] | [Link] | [Complete] |
| Indian Payments/Regulatory Counsel (live payment capabilities only) | [Complete] | [Approve / Block; no N/A without written rationale] | [Opinion + fund-flow diagram] | [Complete] |

A signature is not a blanket acceptance of every future release. It applies only to the candidate SHA, environment, capability matrix and evidence reviewed.

## 26. Release record template

Copy this into the release issue/PR or controlled change record:

~~~markdown
# Nestora Release Record

- Release:
- Environment:
- Source SHA:
- PR/tag:
- Web deployment ID:
- Worker version:
- Database migration/contract state:
- API version:
- Release Owner:
- Incident Commander/on-call:
- Planned start:
- Actual completion:
- Enabled capabilities:
- Disabled capabilities:

## Evidence
- CI/test report:
- Security review:
- Tenant-isolation test:
- Payment/Finance reconciliation:
- Migration review:
- Backup/restore evidence:
- Staging E2E:
- Monitoring/alert verification:
- Smoke test:
- Rollback/forward-fix plan:

## Open risks and exceptions
| Risk/issue | Impact | Mitigation | Owner | Expiry | Approver |
|---|---|---|---|---|---|

## Decision
- [ ] GO
- [ ] NO-GO

## Sign-offs
| Role | Name | Decision | Evidence | Date/time |
|---|---|---|---|---|
~~~

Do not store confidential evidence, customer documents or production secrets directly in the release record. Link to an access-controlled system.

## 27. Post-release verification window

The release does not finish when deployment turns green. For the approved observation window:

- [ ] Confirm web and worker release SHA/version.
- [ ] Confirm migration status and schema compatibility.
- [ ] Confirm login, owner workspace, tenant portal and public marketplace checks.
- [ ] Confirm cross-organization denial tests remain safe using controlled test accounts.
- [ ] Watch API errors, latency, DB pool, Redis and worker backlog.
- [ ] Watch invoice schedule occurrence gaps and duplicate conflicts.
- [ ] Watch payment unknown outcomes, webhook lag, refunds and reconciliation exceptions.
- [ ] Confirm no sensitive data appears in logs/traces/alert payloads.
- [ ] Confirm file scanning and document access controls remain healthy.
- [ ] Confirm backup job and deletion/hold processing health.
- [ ] Review support contacts and customer reports.
- [ ] Record release outcome and any rollback/forward-fix decision.
- [ ] Close release only after the observation criteria are met.

The observation window duration and alert thresholds are release configuration decisions; do not invent a universal duration for all releases.

## 28. Re-release and continuous compliance triggers

Run the relevant checklist sections again whenever a change affects:
- authentication, session, OTP or recovery;
- role/permission, organization scope or tenant relationships;
- schema, migration, financial record or ledger;
- payment provider, webhook, refund or settlement;
- file upload, private document or storage policy;
- worker envelope, retries, scheduling or idempotency;
- data retention, privacy, deletion or legal hold;
- production region, database, Redis, storage, secrets or deployment workflow;
- security headers, CSRF/CORS, rate limiting or dependency versions;
- incident monitoring, backups, restore or alert ownership.

A minor UI-only release may use a narrower release profile if the impact assessment proves there is no change to the critical trust/security/data boundaries. The narrower profile must be documented; it is not an automatic waiver.

## 29. Open decisions that must not be guessed

The following remain product, legal, architecture or operating decisions until approved:
1. Exact MVP feature boundary and whether online payments are enabled at first launch.
2. Mandatory email verification in addition to phone verification.
3. OTP provider, length, cooldown and sender registration.
4. Guest applications versus account-required applications.
5. Agreement signing provider and legally acceptable execution process.
6. Rent due-day, proration, grace period and late-fee rules.
7. GST/tax and legally required invoice fields.
8. Overpayment treatment and payment allocation priority.
9. Refund approval matrix and tenant/owner refund policy.
10. Deposit deduction/dispute/settlement policy.
11. Final staff role templates and custom permission scope.
12. SaaS subscription/trial/quotas and enforcement launch scope.
13. Marketplace moderation/ranking/contact disclosure.
14. Data retention periods and document schedules following qualified review.
15. Platform support customer-data access policy.
16. Approved SLO/RPO/RTO and service support commitments.
17. Production region/provider and data-processing terms.
18. On-call and escalation coverage.

No implementation agent may silently invent these decisions. Record approvals in ADR.md or the appropriate product/legal record, then update canonical documents and tests.

## 30. AI and developer release instructions

- Use this checklist only against a specific release candidate and environment.
- Read the PRD and implementation roadmap to confirm scope.
- Read all affected domain/security/payment/storage/deployment documents before marking an item.
- Inspect actual code, config, CI and provider settings; documentation text alone is not evidence.
- Verify the exact commit deployed and tested.
- Keep disabled features inaccessible on the server.
- Never waive tenant isolation, payment correctness, ledger balance, verified webhook, mandatory audit or legal-hold protection to meet a deadline.
- Do not use real customer data, live card/UPI charges or production OTP destinations for routine testing.
- Do not invent thresholds, retention windows, statutory deadlines or support SLAs.
- Use explicit N/A with reason and approval for genuinely disabled capabilities.
- Link evidence and name the owner for each critical PASS.
- Record failures and unknowns honestly; never convert BLOCKED into PASS.
- Re-run relevant gates after code, schema, provider, secret, environment or deployment changes.
- Keep the release record and post-release observation evidence.
- Do not claim production readiness, certification or successful launch without completed evidence and sign-off.

**Definition of production readiness:** Nestora is ready only for the specific set of capabilities that has passed its functional, security, privacy, financial, data-integrity, deployment, recovery and operational gates, with a named team able to detect, contain, support and recover failures. A product-wide "ready" label must never exceed the evidence for the capabilities actually enabled.
