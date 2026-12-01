# Nestora — Security Engineering Specification

**Status:** Proposed security baseline and implementation contract; controls described here are not claims that the software or infrastructure is already deployed or independently certified.  
**Product:** India-first rental property management SaaS with integrated rental marketplace  
**Web:** Next.js App Router · **Language:** TypeScript strict mode  
**Backend:** Modular monolith and versioned Route Handlers  
**Database:** PostgreSQL + Prisma  
**Authentication:** Custom server-managed sessions  
**Payments:** Razorpay initially behind a provider adapter; online and offline payment workflows  
**Files:** Private S3-compatible object storage  
**Background processing:** PostgreSQL durable inbox/outbox with Redis-backed worker  
**Related specifications:** PRD.md, ARCHITECTURE.md, AUTHENTICATION.md, VERIFICATION-FLOWS.md, AUTHORIZATION.md, ROLE-PERMISSIONS-MATRIX.md, ADMIN-GOVERNANCE.md, API-CONTRACTS.md, API-ROUTES.md, ERROR-HANDLING.md, DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, FILE-STORAGE.md, PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, WEBHOOKS-AND-IDEMPOTENCY.md, AUDIT-LOGGING.md, DATA-LIFECYCLE.md, PRODUCT-ANALYTICS-EVENTS.md, OBSERVABILITY.md, INCIDENT-RUNBOOKS.md, BACKUP-AND-DISASTER-RECOVERY.md and TESTING.md, LEGAL-AND-COMPLIANCE-CHECKLIST.md.

> This document is the central security engineering index and minimum security baseline. Feature-specific documents remain authoritative for their detailed lifecycle and data contracts. Any exception must have an owner, threat assessment, compensating control, expiry/review date and an accepted ADR. "Not implemented yet" must never be represented as "secure by default".

---

## 0.1 Legal reporting and evidence boundary

`LEGAL-AND-COMPLIANCE-CHECKLIST.md` owns the dated legal applicability register for CERT-In, DPDP transition, payment-system and other notification duties. Security engineering owns controls and evidence; the Security/Legal owners must verify the current reporting trigger, responsible entity, deadline and recipient before an incident. Do not infer statutory compliance from an alert or runbook being present.

## 1. Purpose and security objectives

Nestora stores and processes identity information, tenant and applicant personal data, rental agreements, property access information, invoices, payments, deposits, audit evidence and platform administration actions. A breach can harm individuals, expose private homes/documents, create financial loss, disrupt rental operations or undermine trust between owners, staff and tenants.

Security must protect:

1. **Confidentiality:** people can access only the data and documents they are entitled to see.
2. **Integrity:** rent, tenancy, invoice, payment, refund, deposit, agreement and permission state cannot be forged or silently changed.
3. **Availability:** critical rental and financial workflows recover from failure and resist abuse.
4. **Accountability:** consequential actions are attributable to the correct actor and retained according to approved policy.
5. **Privacy:** collection, use, disclosure, export, retention and deletion are purpose-bound.
6. **Tenant isolation:** one organization, property, applicant or tenant cannot read or mutate another scope by changing identifiers or exploiting cache/query behavior.
7. **Provider integrity:** external webhooks and callbacks are authenticated, deduplicated and reconciled.
8. **Recoverability:** backup, incident and restore procedures preserve the correct authoritative state without replaying unsafe operations.

Security is a continuous property of product design, implementation, deployment, operation and retirement—not a final penetration test.

## 2. Non-negotiable security principles

1. **Deny by default.** A request succeeds only when identity, active state, exact permission, resource scope and business preconditions all pass.
2. **Server authority.** UI guards, hidden buttons, query keys and client-supplied IDs are never authorization.
3. **Scope before exposure.** Load private records through server-derived organization/tenant scope, then verify resource permission.
4. **Separate trust planes.** Platform grants, organization memberships, tenant relationships, public visitor access and provider callbacks are distinct.
5. **Least privilege.** Humans, workers, service accounts, database roles, storage credentials and CI jobs receive only the permissions needed.
6. **Explicit trust boundaries.** Browser input, uploads, webhooks, queue messages, provider responses and imported files are untrusted until validated.
7. **Safe defaults.** Private files, authenticated responses, logs and backups are not public by default.
8. **Financial immutability.** Corrections use reversals/adjustments and reconciliation; privileged users cannot forge provider evidence or rewrite ledger history.
9. **No blind retries.** Ambiguous writes preserve operation identity and resolve outcome before a new operation can start.
10. **Fail closed where a control protects people or money.** If authorization, document scanning, webhook verification or mandatory audit cannot be established, do not bypass it for convenience.
11. **Defense in depth.** Application authorization, database constraints, storage policy, network controls and audit evidence reinforce one another.
12. **Observable but private.** Diagnostic signals are useful and correlated, but redacted before leaving the process.
13. **Secure recovery.** Restoring a database or queue must not reintroduce deleted data, repeat a charge or restore revoked access.
14. **Measured and reviewed exceptions.** Risk acceptance is explicit, time-limited and revisited.

## 3. Security scope and protected assets

### 3.1 Assets

| Asset | Examples | Principal security objectives |
|---|---|---|
| Account credentials | Password hashes, recovery challenges, session token hashes | Confidentiality, integrity, account takeover resistance |
| Contact identity | Phone, email, verification evidence | Privacy, integrity, enumeration resistance |
| Tenant/applicant data | Names, addresses, profiles, applications, communications | Confidentiality, integrity, minimization |
| Identity documents | Government ID and supporting documents | Strict confidentiality, access audit, controlled retention |
| Rental records | Properties, units, listings, applications, tenancies | Integrity, tenant isolation, availability |
| Agreements | Contract files, versions, signature evidence | Integrity, confidentiality, attributable history |
| Financial records | Invoices, payment attempts, captures, allocations, refunds, deposits and ledger | Integrity, auditability, reconciliation |
| Platform authority | Super Admin/Admin grants, approvals, support cases | Privilege protection, separation of duties |
| Provider integration | API keys, webhook secrets, provider references | Confidentiality, authenticity, replay resistance |
| Storage objects | Private documents, quarantined uploads, published media | Confidentiality, malware resistance, lifecycle correctness |
| Audit and security evidence | Audit events, incident evidence, access records | Integrity, retention, restricted access |
| Operational infrastructure | Database, Redis, queues, deployment credentials, backups | Availability, integrity, recovery |
| Source and build pipeline | Code, dependencies, build artifacts, CI tokens | Supply-chain integrity |

### 3.2 Data classification

Use at least these handling classes in the data inventory and code review:

| Class | Examples | Default handling |
|---|---|---|
| Public | Published listing description, approved public media | Public only after explicit publication |
| Internal | Non-sensitive operational configuration | Authenticated staff/service access |
| Confidential | Organization data, invoices, non-public property details, private contact data | Scope-based authorization; no shared public cache |
| Restricted | Identity documents, credentials, session material, payment secrets, privileged-access evidence | Narrow role/purpose access, stronger controls, redaction, access audit where required |

Classification must be assigned to API DTOs, file categories, logs, exports, backups and analytics—not only database columns. A field does not become public just because it is displayed somewhere in an owner dashboard.

## 4. Threat model and trust boundaries

### 4.1 Trust boundaries

| Boundary | Untrusted side | Trusted side | Required control |
|---|---|---|---|
| Browser → web/API | Query, body, headers, cookies, route IDs, file metadata | Server application | Runtime validation, session verification, CSRF, rate limiting, authorization |
| Public web → organization workspace | Anonymous visitor and applicant | Private organization records | Explicit publication DTOs and scoped server queries |
| Tenant → owner/staff data | Tenant-controlled identifiers and files | Organization financial/tenant records | Relationship authorization and field-level data minimization |
| Organization → another organization | Any caller attempting cross-scope access | Separate tenant data | Server-derived scope, composite constraints, isolation tests, optional RLS |
| Web/API → database | Application identity and generated SQL | PostgreSQL records | Least-privilege DB roles, parameterized queries, transaction integrity |
| Web/API → providers | Network/provider responses and timeouts | Nestora application state | Adapter validation, TLS, timeouts, signature/response verification |
| Provider → webhook endpoint | External callback and replay | Durable inbox | Raw-body signature verification, event dedupe, bounded payloads |
| Browser → object storage | Upload bytes and declared metadata | Quarantine/private storage | Short-lived scoped signed upload, server finalization, content inspection |
| Redis → worker | Duplicate, delayed, stale or forged queue payloads | Application use cases | Schema validation, durable identity, idempotency, current authorization/state checks |
| CI/CD → runtime | Build pipeline and deployment credentials | Production environment | Protected environments, scoped tokens, secret separation, approvals |
| Support/platform operator → customer data | Privileged human access | Restricted customer records | Case scope, step-up, approval, time limit, audit, review |

### 4.2 Threat modeling method

For each major feature and new integration, identify:
- assets and data classification;
- entry points and trust boundaries;
- attacker capabilities and likely abuse;
- confidentiality, integrity and availability impacts;
- preventive, detective and recovery controls;
- residual risk and owner;
- tests that demonstrate the control.

Use STRIDE as a practical checklist (spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege), but do not let a checklist replace domain-specific abuse analysis.

### 4.3 Minimum threat scenarios

| Scenario | Potential impact | Required control families |
|---|---|---|
| Tenant changes organizationId/invoiceId in request | Cross-tenant data leak or payment manipulation | Scoped reads, authorization, composite constraints, negative tests |
| Staff role downgraded but browser cache persists | Former staff continues seeing private data | Server reauthorization, context invalidation, short-lived sessions/cache clear |
| Public listing DTO accidentally includes tenant fields | Personal-data exposure | Explicit serializers, public DTO allow-list, contract tests |
| Malicious upload disguises executable as image/PDF | Malware execution or data exfiltration | Quarantine, content sniffing, scanning, isolated processing |
| Webhook replay or forged callback | Duplicate/forged payment | Raw-body signature verification, event uniqueness, idempotency |
| Provider timeout followed by new charge | Double charge | Unknown outcome state, stable operation identity, reconciliation |
| Support agent accesses tenant document without case | Privileged privacy breach | Narrow support grant, access audit, alerts and review |
| Compromised CI secret deploys malicious build | Persistent production compromise | Secret scoping/rotation, branch protection, protected environments, provenance |
| SSRF through URL import or image fetch | Internal service/metadata access | Avoid arbitrary fetch; destination allow-list and network egress policy |
| Password spraying or OTP guessing | Account takeover and SMS cost | Rate limit, throttling, anomaly alerts, generic responses |
| Redis message tampering/replay | Duplicate business side effects | Private network/ACL, payload validation, idempotent consumer |
| Database export/backups exposed | Broad sensitive-data breach | Encryption, least-privilege access, key management, restore and access audit |

## 5. Identity, authentication and sessions

The detailed authentication state machine and workflows are owned by AUTHENTICATION.md and VERIFICATION-FLOWS.md. This section establishes security requirements.

### 5.1 Passwords

- Hash passwords with Argon2id using a maintained implementation and parameters benchmarked on production-like hardware.
- Store only the password hash and required algorithm/version parameters; never store plaintext or reversible encrypted passwords.
- Use unique salts as provided by a vetted password-hashing library.
- Rehash on login when approved parameters change.
- Apply minimum length and breached/common-password policy. Avoid arbitrary composition rules that encourage predictable patterns.
- Rate-limit login and recovery; use credential-stuffing detection and progressive friction where approved.
- Compare credentials through a vetted library and avoid obvious timing/account-enumeration differences.
- Password reset tokens are high entropy, single use, time limited and stored as hashes where feasible.
- Password reset/change revokes sessions according to the approved session policy and notifies trusted channels safely.
- Never log passwords, password reset links/tokens or credential request bodies.

Do not invent Argon2 parameter values in application code without a documented benchmark and review. Record the selected memory/time/parallelism policy in the authentication implementation configuration.

### 5.2 Phone and email verification

- Mobile number is mandatory at registration, normalized and stored in E.164 format.
- Phone ownership is proven only after successful challenge verification; SMS provider acceptance is not proof.
- OTP challenge binds purpose, destination, user/registration reference and expiry.
- Store a hash or keyed verifier, not the raw OTP.
- Enforce attempt limits, resend cooldown, expiry, single use and abuse controls.
- Keep a prior valid challenge state safe when provider delivery outcome is ambiguous; follow verification flow semantics rather than invalidating a potentially delivered code blindly.
- Email verification remains a separate state. Whether mandatory at first release is an open product/security decision in AUTHENTICATION.md.
- Public registration/recovery responses must not reveal whether phone/email is registered.
- A contact change does not replace the verified current contact until the new destination is proven.

### 5.3 Session tokens and cookies

- Use opaque, cryptographically secure random session tokens with sufficient entropy.
- Store only token hash/keyed hash plus session metadata.
- Rotate sessions after authentication and defined step-up/security events.
- Support server-side expiry and immediate revocation.
- Cookie must be HttpOnly and Secure in production; SameSite and path/domain settings are explicitly configured.
- Do not put session tokens in JSON, URL parameters, localStorage, Redux, query cache or logs.
- Validate current account status and session revocation on protected requests.
- Clear private browser cache after logout, account switch, session revocation and context change.
- Session TTL, idle expiry, absolute expiry and rotation thresholds must be approved and recorded in AUTHENTICATION.md.

### 5.4 CSRF and origin protection

Because browser authentication uses cookies:
- protect state-changing requests with the approved CSRF and origin-validation strategy;
- validate Origin/Referer where appropriate and reject untrusted origins;
- use a synchronizer/double-submit token design only if specified and implemented securely;
- rely on SameSite as defense-in-depth, not the only CSRF control;
- do not allow state mutation through GET;
- apply equivalent controls to optional Server Actions;
- test cross-site form posts, fetch requests, subdomain and null-origin cases.

CORS is not a CSRF defense. Never combine credentialed requests with wildcard origins.

### 5.5 Privileged authentication

Platform Super Admin and other privileged operators require stronger authentication than ordinary rental users:
- MFA/step-up for sensitive actions;
- re-authentication for high-impact changes where policy requires;
- short-lived privileged context;
- phishing-resistant MFA preferred where operationally feasible;
- separate privileged grants from organization memberships;
- alerts for grant, step-up failures, unusual access and emergency access;
- revocation and review after role change or suspected compromise.

MFA method, recovery, device/session handling and enforcement scope require explicit approval before privileged production access is enabled.

## 6. Authorization and tenant isolation

### 6.1 Deny-by-default authorization

Every protected request must verify:
1. session/service/provider identity;
2. account and grant/membership state;
3. requested security plane (organization, tenant, platform, provider, internal);
4. exact permission/action;
5. organization/property/resource scope;
6. relevant relationship (such as tenant-to-tenancy);
7. business state/approval/step-up preconditions.

UI visibility is never proof of access. All page loaders, Route Handlers, Server Actions, background jobs and operation-status endpoints must enforce the relevant policy.

### 6.2 Separate authorization planes

- **Platform roles:** Super Admin, Platform Admin, Support Agent, Finance Operations, Trust & Safety Moderator.
- **Organization roles:** Primary Owner, Manager, Accountant, Operations Staff and custom roles.
- **Tenant:** relationship-based self-service identity, not an organization staff role.
- **Applicant/public visitor:** only explicitly public resources and permitted application flows.
- **Provider webhook:** authenticated by provider signature, not user cookie.
- **Worker/service identity:** narrowly scoped server-side capability; never impersonate a human owner.

Platform privilege does not silently grant access to private owner finances, tenant identity documents or unrelated organization data. Support access is case-scoped, time-limited, purpose-bound, approved and audited under ADMIN-GOVERNANCE.md.

### 6.3 Organization and property isolation

- Derive the actor and active membership from the server-managed session and database.
- A route organizationId, body field, query parameter or header is a requested scope, not proof of access.
- Scope database reads by trusted organization context before returning data.
- Check property assignments for roles whose permissions are property-scoped.
- Use composite foreign keys/unique constraints that include organization scope where specified by DATABASE-CONSTRAINTS.md.
- Consider PostgreSQL Row-Level Security as defense-in-depth only with a tested connection/session context lifecycle. Do not assume RLS is enabled merely because it is recommended.
- Avoid shared/global caches for private data; cache keys must include principal/scope and be cleared on context changes.
- Never allow direct object lookup by UUID to bypass ownership/relationship scope.
- Cross-organization access tests are mandatory for every new resource family.

### 6.4 Tenant and applicant isolation

A tenant may read only their own linked tenant profile, authorized active/historical tenancy, permitted agreements, invoices and documents. A property owner/staff member may read tenant information only under the required permission, property assignment and purpose policy. Applicants can read only their own applications and allowed public listing data. Co-occupant data requires explicit relationship and policy checks.

### 6.5 Platform operations

- Require a current platform grant and exact permission.
- Require approval/step-up for high-risk operations as set out by governance policy.
- No silent customer impersonation or generic "login as" endpoint.
- Break-glass access is rare, scoped, time-limited, alerted and reviewed.
- Every privileged view/action/denial/access grant is audited according to ADMIN-GOVERNANCE.md and AUDIT-LOGGING.md.
- Platform operators cannot forge gateway evidence, bypass balanced ledger constraints, overlap exclusive tenancy, or rewrite issued financial history.

## 7. API and application security

### 7.1 Runtime validation and mass-assignment prevention

- Validate path, query, headers, JSON, multipart metadata, webhook data and external responses with Zod or an approved runtime validator.
- Use strict DTO schemas for privileged and state-changing commands.
- Explicitly map allowed fields into application use cases.
- Reject unexpected sensitive fields such as role, permissions, paymentStatus, paidAmount, organization owner, verification flags or provider IDs.
- Do not pass raw request objects to Prisma create or update.
- Bound string size, array length, nesting and total body size.
- Normalize phone, money, dates and identifiers only through centralized domain utilities.
- Treat TypeScript types as compile-time aids, not runtime validation.

### 7.2 SQL injection and ORM safety

- Prefer Prisma parameterized query APIs.
- Any raw SQL must use parameterized bindings; never interpolate client values into SQL strings.
- Never accept client-controlled Prisma where/orderBy/include/select, relation paths or raw filter expressions.
- Allow-list sort/filter fields and map them to known query definitions.
- Review raw SQL, full-text search, geo queries and dynamic reports as security-sensitive code.
- Use a database role with minimum required permissions; schema migration/admin credentials are not runtime credentials.

### 7.3 XSS and untrusted content

- React escaping is the default; do not render untrusted HTML.
- Avoid dangerouslySetInnerHTML. If rich content is a product requirement, sanitize using a maintained allow-list sanitizer and a narrow supported markup profile.
- Validate/normalize user-generated text, but do not rely on input filtering as the primary XSS defense.
- Validate URL schemes before linking or redirecting.
- Set Content Security Policy with nonce/hash strategy compatible with the Next.js deployment. Avoid broad unsafe-eval; document any unavoidable exception.
- Set frame-ancestors to restrict embedding and prevent clickjacking.
- Do not place sensitive data in client-rendered HTML, metadata, preload payloads or hydration props.

### 7.4 CSRF, CORS and redirects

- Cookie-authenticated mutations require the approved CSRF/origin control.
- CORS origin list is explicit per environment; never use wildcard with credentials.
- Redirect/return URLs are relative or matched against an allow-list; reject arbitrary schemes, hostnames, protocol-relative URLs and encoded bypasses.
- Payment callback destinations are presentation hints only; do not allow open redirect via untrusted returnUrl.
- Do not forward inbound cookies or authorization headers to arbitrary downstream URLs.

### 7.5 Security headers and browser policy

Production deployment must configure and test a security header baseline, including as applicable:
- Strict-Transport-Security after HTTPS and domain/subdomain readiness are confirmed;
- Content-Security-Policy with explicit default-src, script-src, connect-src, img-src, font-src, style-src, object-src 'none', base-uri and frame-ancestors;
- X-Content-Type-Options: nosniff;
- Referrer-Policy that does not leak sensitive URL information;
- Permissions-Policy disabling unused powerful browser features;
- frame protection via CSP frame-ancestors;
- secure cookie attributes.

CSP must be derived from real framework/provider requirements and tested in report-only mode before enforcement. Avoid copying permissive policy snippets blindly. Ensure no secrets or sensitive IDs appear in URLs that could be sent via Referer.

### 7.6 SSRF and outbound requests

Any feature that fetches a URL supplied by a user/provider (image import, URL preview, document import, callback validation) is an SSRF risk.

Preferred rule: do not fetch arbitrary user-supplied URLs on the server. If necessary:
- allow-list provider hostnames or approved domains;
- require HTTPS and approved ports;
- resolve DNS and reject loopback, private, link-local, multicast, reserved and cloud metadata IP ranges;
- re-check destination after redirects and disable redirects unless explicitly required;
- defend against DNS rebinding and IPv4/IPv6 alternate encodings;
- apply egress firewall/network policy;
- set strict connect/read/body timeouts and response size limits;
- validate response type and content;
- never expose internal fetch error detail to the caller.

A hostname allow-list without DNS/IP validation is not sufficient.

## 8. File and document security

Detailed upload/object lifecycle lives in FILE-STORAGE.md.

### 8.1 Private by default

- All uploads start private and quarantined.
- Uploading an image does not publish it to the marketplace.
- Only an explicit listing-publication workflow can expose an approved public derivative.
- Private bucket/object ACLs are default; no public bucket policy for tenant documents.
- Object key is opaque and never an authorization token.
- Short-lived signed URL is a bearer capability; issue only after server authorization and keep it out of logs/analytics/referrers.

### 8.2 Upload validation

- Enforce size and quota before accepting a transfer intent.
- Allow-list file categories, extensions and declared MIME; inspect actual file signature/content.
- Do not trust browser-provided filename, MIME or metadata.
- Generate server-controlled object key and safe download filename.
- Validate checksum/size on finalization.
- Apply malware scanning and document inspection in an isolated worker/environment.
- Keep file quarantined if scanning is unavailable or ambiguous.
- Use safe image/PDF processing libraries with resource limits and patched versions.
- Prevent path traversal, archive bombs, decompression bombs, polyglot files and parser exploits.
- Do not allow executable content to be served inline from the main application origin.
- Restrict SVG and active content; rasterize/transform where suitable and approved.

### 8.3 Download authorization

- Authorize each document download against its parent resource, organization, property assignment and tenant relationship.
- Audit sensitive identity-document access.
- Use short-lived signed GET or a server streaming gateway with explicit content disposition.
- Set safe cache controls for private documents.
- Revoke access by expiring URL, deleting/revoking object version, or policy-mediated delivery; do not assume a signed URL can be recalled instantly after issuance.
- Public media is a separate approved derivative with a publication state and unpublish/revocation procedure.

### 8.4 File-processing isolation

Worker processing should use restricted service credentials and isolated temp storage. Do not execute uploaded content. Limit CPU, memory, file count, recursion depth and execution time. Do not allow a scanner/transform process to access unrelated organization objects or production secrets.

## 9. Payment and financial security

Detailed behavior belongs to PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, FINANCIAL-DOMAIN.md and BUSINESS-RULES.md.

### 9.1 Payment authority

- Server derives payable balance, currency, invoice ownership and tenant authorization.
- Client never sets payment success, capture status, settlement state, ledger value, fee or allocation authority.
- Browser callback/redirect is never authoritative.
- Confirm only after cryptographically verified webhook or approved server-to-server provider verification/reconciliation.
- Amount/currency/provider order/payment reference must match the stored attempt and server-side expected values.
- Provider secrets remain server-side.
- Payment, allocation, refund, settlement and ledger are separate records and transitions.

### 9.2 Sensitive payment data

- Do not store card PAN, CVV, authentication secrets or payment instrument credentials unless a separately approved and compliant architecture requires it.
- Prefer provider-hosted/tokenized checkout so Nestora does not handle raw card data.
- Never log card/bank details, OTPs, gateway signatures or complete provider payloads.
- Store minimum provider references and sanitized metadata needed for reconciliation/audit.
- Validate provider API credentials and webhook secrets by environment; test and live credentials must not be mixed.

### 9.3 Webhook authenticity and replay defense

- Read exact raw bytes before parsing.
- Verify signature against the exact body using the active secret and documented provider algorithm.
- Handle secret rotation through a controlled overlap/rollover procedure.
- Enforce HTTPS, request size/content type and provider-specific validation.
- Persist event identity durably with unique provider/event constraint before acknowledging intake.
- Deduplicate safely; process out of order by comparing canonical provider/resource state and domain transition rules.
- Do not accept status/amount/account claims from an unverified event.
- If durable inbox is unavailable, respond so the provider can retry according to its contract.
- A duplicate event must not duplicate a payment, allocation, ledger entry, refund or receipt.

### 9.4 Payment timeout and unknown result

- A provider/network timeout never proves that the provider did not accept the action.
- Preserve the original idempotency key and operation/provider reference.
- Do not create another charge/refund while the first result is unresolved.
- Resolve by webhook, provider fetch, settlement reconciliation or authorized manual review.
- If external success is known but local commit is uncertain, recover the original external transaction into Nestora; do not initiate a replacement charge.
- Corrections use reversal/compensation; never delete confirmed financial history.

## 10. Webhook, event and queue security

- Authenticate provider callbacks using provider signature, not user session.
- Validate raw body size/content type before costly processing.
- Verify signature before trusting payload fields.
- Validate parsed payload against a versioned Zod schema.
- Persist webhook inbox evidence and deduplication identity.
- Queue payloads are untrusted serialized input even when written by Nestora; validate schema/version at consumption.
- Redis must be network-isolated, authenticated and configured with least-privilege ACLs; never expose publicly.
- Keep queue credentials separate from database and provider credentials.
- Each worker loads current authoritative resource state and revalidates eligibility before performing an effect.
- Consumers are idempotent; assume at-least-once delivery.
- Replay preserves original event and idempotency identities and requires authorization, reason and audit.
- Do not run arbitrary code or dynamic imports from event payloads.
- Do not treat possession of a queue/job ID as permission to inspect or replay it.

## 11. Database and persistence security

### 11.1 Runtime database identity

- Use a dedicated runtime DB role with only required schema/table/sequence privileges.
- Use separate credentials for migrations and administrative recovery.
- Application process must not connect as PostgreSQL superuser/owner.
- Restrict network access to approved application/worker/administrative origins.
- Require TLS for managed database connections where supported.
- Rotate credentials through a tested deployment procedure without exposing them in build logs.

### 11.2 Data isolation and constraints

- Enforce organization scoping in application repositories/use cases.
- Use composite foreign keys, unique constraints and exclusion/check constraints as specified by DATABASE-CONSTRAINTS.md.
- Consider PostgreSQL RLS as additional defense, only after pooled-connection context setting/reset and bypass testing are proven.
- Test pooled connection reuse so one request's tenant scope cannot leak into another request.
- Never construct SQL from untrusted strings.
- Use transactions for invariant enforcement, audit and outbox atomicity.
- Keep financial writes append-only/corrected by explicit reversal or adjustment.

### 11.3 Database errors and exports

- Map Prisma/database exceptions to safe application errors.
- Never expose SQL, query parameters, hostnames, database names or constraint internals.
- Restrict production console/SQL access and record privileged data exports.
- Mask production data for development and test; do not copy production tenant documents/credentials to local machines without an approved, minimized process.
- Database dumps and snapshots are restricted assets with encryption, access audit and retention policy.

## 12. Secrets and cryptographic key management

### 12.1 Secret inventory

Maintain a secret inventory with:
- secret ID/name (not its value);
- purpose and service/environment;
- owning team/person role;
- storage location/secret manager reference;
- authorized readers;
- issue/rotation date and next review;
- dependent deployments/providers;
- revocation and emergency rotation procedure.

Secrets may include database credentials, session-hash keys, OTP HMAC keys, payment API keys, webhook secrets, storage credentials, email/SMS API keys, encryption/KMS keys, CI deployment tokens and observability DSNs where applicable.

### 12.2 Storage and access

- Store production secrets in a managed secret store or protected deployment environment.
- Do not commit secrets, paste them in issue/PR/chat logs or put them in client-exposed NEXT_PUBLIC variables.
- Restrict access by environment and service.
- Prefer workload identity/short-lived credentials over long-lived static keys when supported.
- Do not load production secrets into untrusted preview builds or forked PR workflows.
- Redact secret values from exceptions, command output, deployment logs and telemetry.
- Never use the same secret across development, preview and production.

### 12.3 Rotation and compromise

A rotation procedure must define:
1. issue new credential/secret;
2. configure consumers with controlled overlap if protocol supports it;
3. deploy/verify new version;
4. confirm old version no longer used;
5. revoke old secret;
6. inspect access/use evidence;
7. record completion and rollback boundary.

If compromise is suspected, prioritize containment/revocation over a routine overlap period. Rotate dependent session/key material where required and invalidate affected credentials. Do not claim rotation is complete until every consumer is verified.

### 12.4 Cryptography

- Use maintained standard libraries and platform cryptographic primitives.
- Do not invent custom encryption, signatures, password hashing or random generators.
- Use TLS for network traffic and authenticated encryption for application-level sensitive data where required.
- Separate keys by purpose and environment.
- Define key versioning, rotation, backup/recovery and access audit.
- Never use encryption as a replacement for authorization.
- Document how data encrypted with a rotated key remains recoverable until approved deletion.

## 13. Network, infrastructure and deployment security

### 13.1 Network segmentation

- PostgreSQL, Redis and private object storage administration must not be exposed to the public internet.
- Permit ingress only through documented application/administration paths.
- Restrict egress where practical, especially for URL-fetching and file-processing workers.
- Use TLS between services/providers where supported.
- Separate production, preview/staging and development resources, credentials and storage buckets.
- Administrative access requires strong identity controls and audit.

### 13.2 Vercel/web deployment considerations

The web app may be deployed to Vercel, with database, Redis, object storage and worker hosted separately. Deployment platform choice does not automatically satisfy application security.

Required:
- protect production environment variables and deployment settings;
- use least-privilege Git provider and deployment integration permissions;
- prevent untrusted preview deployments from receiving production secrets;
- configure production domains, HTTPS, cookies, CSP, CORS, rate limits and trusted proxy behavior;
- keep worker and migration credentials separate from web runtime;
- restrict preview access if preview contains non-public data;
- ensure logs/build artifacts do not include environment values;
- document region/data-transfer/vendor posture for privacy review.

### 13.3 Environment separation

Use separate:
- database instances/schemas/credentials;
- storage buckets/prefix policies and encryption context;
- Redis instances/ACLs;
- provider sandbox versus live credentials/webhook configuration;
- email/SMS destinations and sender identities;
- encryption keys and session/hash keys;
- telemetry projects/environments;
- OAuth/redirect allow-lists and domains.

Do not point a development build at production database/storage/provider resources.

### 13.4 Health and diagnostic endpoints

Expose only minimal health/liveness/readiness information. Do not return environment variables, dependency URLs, version-sensitive stack details, tenant data or credential presence. Restrict internal diagnostics to service identity/network policy and do not let readiness endpoints perform destructive checks.

## 14. Secure software development lifecycle

### 14.1 Repository controls

- Protect the main branch and production release path.
- Require reviewed pull requests for security-sensitive code, schema, workflow and infrastructure changes.
- Require CI checks before merge.
- Restrict who can change branch protection, GitHub Actions workflows, deployment credentials and production environments.
- Use CODEOWNERS for authentication, authorization, payment, storage, migrations, infrastructure and CI workflow paths where practical.
- Do not approve a security-sensitive change solely because tests pass; review threat assumptions and scope boundaries.

### 14.2 Dependency and supply-chain security

- Commit the package lockfile and use deterministic installs in CI.
- Review package ownership, maintenance, transitive dependencies and install scripts before adding dependencies.
- Keep framework, auth, ORM, payment, storage, image/PDF and cryptographic dependencies patched.
- Enable dependency vulnerability alerts and automated update proposals where available.
- Run dependency audit/SCA in CI with a defined triage process; do not blindly auto-upgrade breaking versions.
- Generate an SBOM for production releases when the build/release process supports it.
- Pin GitHub Actions to reviewed immutable references where required by policy; do not use untrusted actions with production secrets.
- Avoid unmaintained packages and dependency confusion/typosquatting risks.
- Remove unused dependencies and stale credentials.

### 14.3 Code analysis and review

Pipeline should progressively include:
- TypeScript strict type checking;
- ESLint and formatting;
- unit/integration/contract tests;
- secret scanning;
- dependency/SCA checks;
- static analysis/SAST;
- migration review and database constraint tests;
- build artifact checks for accidental secret exposure;
- container/image scanning if containers are introduced;
- DAST or authenticated security scanning in an isolated staging environment.

Tool choice and thresholds must be approved; do not claim a tool is installed before CI confirms it.

### 14.4 Secure change process

For a security-sensitive PR, include:
- threat/abuse scenario;
- affected data classification and trust boundaries;
- authorization changes and scope tests;
- secret/data/logging changes;
- failure/retry behavior;
- migration/backfill/rollback plan;
- observability/alert changes;
- tests and evidence;
- owner and rollout/rollback criteria.

## 15. API abuse prevention and availability security

Apply layered controls to:
- registration, login and recovery;
- OTP send/verify and contact changes;
- public marketplace search, maps/geocoding and listing view;
- applications, viewing requests and saved-list actions;
- file upload intent, completion, signed URL issuance and exports;
- payment order/refund commands;
- platform administrator/support routes;
- webhooks and internal operational interfaces.

Controls include:
- IP/account/session/destination/organization/provider-aware rate limits;
- progressive throttling and abuse monitoring;
- body size, page size, query complexity and concurrency limits;
- per-organization fairness where one customer could consume shared capacity;
- idempotency to prevent duplicate side effects;
- bounded timeouts and retries with jitter;
- queue backpressure and dead-letter isolation;
- database pool and expensive query limits;
- CAPTCHA/challenge only where justified by abuse risk and accessibility requirements.

Rate limits are not the only abuse defense and must not create cross-tenant denial of service through one global bucket. Exact quotas and thresholds require load testing and product approval.

## 16. Logging, audit and security monitoring

### 16.1 Separate record systems

- **Audit events:** accountability for consequential actions and sensitive access; append-only policy; transactional with critical writes where required.
- **Application/security logs:** operational diagnosis and suspicious-event signals; structured, redacted and access controlled.
- **Metrics/traces:** performance and workflow correlation; bounded labels and privacy controls.
- **Financial ledger:** authoritative accounting record, not a log.
- **Webhook inbox/outbox:** durable integration evidence and delivery state, not a replacement for the audit journal.

See AUDIT-LOGGING.md and OBSERVABILITY.md.

### 16.2 Security events to monitor

At minimum:
- repeated login failures, password spray and credential stuffing;
- OTP send/verify anomalies and challenge guessing;
- session token reuse, revocation and unusual privilege transitions;
- organization/property scope denials and cross-tenant probing;
- role/member/platform grant changes;
- privileged step-up/MFA failure and break-glass access;
- sensitive tenant document view/download/export;
- unusual bulk export or file access;
- invalid webhook signatures, duplicate/replay bursts and provider mismatch;
- payment/refund unknown states, duplicate attempts and reconciliation discrepancy;
- repeated upload rejection, malware detection and scanning backlog;
- rate limit spikes and resource exhaustion;
- secret/configuration changes and deployment workflow permission changes;
- audit pipeline failure and unusual audit read/export.

### 16.3 Redaction and access

Do not log passwords, OTPs, raw tokens/cookies, full identity documents, payment secrets, complete provider payloads or unnecessary PII. Redact before export from the process. Restrict logs/traces/audit search; access to observability data can itself expose private relationships. Use request/correlation IDs without treating them as credentials.

## 17. Privacy and data lifecycle security

The data inventory, privacy operations, retention and deletion process are defined by DATA-LIFECYCLE.md.

Security requirements:
- collect only fields required for a documented purpose;
- present accurate notices and collect/record consent or other required basis as reviewed by counsel;
- keep tenant/applicant/owner information separate by purpose and relationship;
- minimize public listing address precision and personal contact disclosure;
- restrict identity document access and track sensitive access;
- define retention triggers and deletion/anonymization per category;
- preserve financial/legal evidence only for approved purposes and periods;
- apply legal holds across database, object storage, exports, search, caches and backups;
- after restoring backup, replay deletion tombstones and current holds before opening customer access;
- restrict third-party processors and document data transfer/region/retention obligations;
- support access/correction/export/deletion requests under the approved operational process.

India privacy, consumer, rental, tax, payment and cybersecurity obligations require qualified legal/compliance review. This engineering document is not legal advice and does not invent statutory retention periods or incident notification deadlines.

## 18. Backup, disaster recovery and business continuity security

- Encrypt backups and restrict restore/export access.
- Separate backup administration from ordinary application runtime identity.
- Protect encryption keys and verify key-recovery procedure.
- Monitor backup success, age and integrity.
- Run scheduled restore drills and validate isolation.
- Restrict copied production data in non-production environments.
- During recovery, restore in isolation and validate schema, financial invariants, provider payments/refunds/settlement, audit chain/archive, inbox/outbox and deleted-data tombstones.
- Do not resume financial workers or private user access until reconciliation and security validation complete.
- Rotate secrets if backup exposure or restore environment compromise is suspected.
- A backup is not considered recoverable merely because a backup job reported success.

See BACKUP-AND-DISASTER-RECOVERY.md for RPO/RTO planning, restoration and runbooks.

## 19. Incident response and breach handling

When a security incident is suspected:
1. Open an incident record and appoint an Incident Commander.
2. Classify whether it involves confidentiality, integrity, availability, financial correctness or privacy.
3. Contain the active path without destroying evidence.
4. Revoke/rotate compromised credentials or sessions according to priority.
5. Restrict affected API, user, file, provider, worker or admin capabilities as needed.
6. Preserve request IDs, traces, audit events, object versions, provider references and timeline evidence.
7. Determine affected users/organizations/data categories and whether exfiltration or unauthorized access occurred.
8. Reconcile financial and business state against authoritative provider/database evidence.
9. Restore from clean systems only after trust and integrity are re-established.
10. Coordinate customer, regulator, provider and legal notifications based on approved obligations and counsel.
11. Complete root-cause analysis, corrective actions, evidence retention and post-incident review.

Do not delete suspicious logs, overwrite audit history, mass replay webhooks/jobs, or directly edit financial rows as an incident shortcut. Follow INCIDENT-RUNBOOKS.md, ADMIN-GOVERNANCE.md and AUDIT-LOGGING.md.

## 20. Security roles and operational ownership

| Responsibility | Accountable role (initial operating model) |
|---|---|
| Security baseline and risk register | Product/engineering owner with designated security lead |
| Authentication/session implementation | Backend/security engineering owner |
| Authorization and tenant isolation | Domain/API owner; security review for scope-sensitive changes |
| Platform privilege and support access | Platform governance owner |
| Payment/provider security | Payments owner plus Finance/Reconciliation reviewer |
| File scanning/storage access | Storage owner plus security reviewer |
| Database/backup security | Infrastructure/database owner |
| CI/dependency/release security | Repository maintainers and deployment owner |
| Incident command | Named Incident Commander from on-call/engineering leadership |
| Privacy/legal interpretation | Designated privacy/legal/compliance advisor |

A small initial team may have people wearing multiple hats, but approval and separation-of-duty requirements must not be bypassed for actions where the policy requires independent review.

## 21. Required security testing strategy

Security tests must validate denials, race conditions and recovery—not only successful access.

### 21.1 Authentication and session

- Password hashes use approved Argon2id implementation/configuration.
- Plaintext password, OTP and raw session token never persist/log/serialize.
- Session token rotation, expiry and revocation are enforced.
- CSRF/origin protection blocks cross-site state-changing requests.
- Login/recovery responses resist account enumeration.
- OTP purpose, destination, attempts, cooldown, expiry and single-use are enforced.
- Contact change cannot replace the old verified contact before new proof.
- Privileged routes require step-up/MFA/grant as configured.

### 21.2 Authorization and multi-tenancy

- User A cannot read/update User B's private profile or tenant data.
- Organization A cannot read/mutate Organization B's property/unit/listing/tenant/tenancy/invoice/payment/document.
- Manager/Operations Staff cannot exceed assigned property scope.
- Tenant can access only their own permitted tenancy, invoice, agreement and document.
- Public DTOs never contain private tenant/owner fields.
- Platform Admin/Support cannot bypass organization authorization or unrestricted document/financial access.
- Support access requires the case/time/scope grant and creates audit events.
- Role downgrade/session revocation takes effect on server requests and invalidates stale client cache.
- UUID guessing, cursor reuse and object-key knowledge do not bypass authorization.

### 21.3 Web/API abuse

- Strict Zod schemas reject unknown/forbidden fields and malformed inputs.
- SQL injection probes cannot change query semantics.
- XSS payloads are escaped/sanitized and cannot execute under the configured CSP.
- Open redirect, CORS and CSRF tests cover bypass encodings/origins.
- SSRF tests reject loopback, private, link-local and metadata addresses including redirect/DNS rebinding cases.
- Rate limits and body/query size caps work without cross-tenant interference.
- Error responses contain no stack, secrets, SQL, provider payload or unauthorized resource existence detail.

### 21.4 Files and storage

- Upload spoofed MIME/extension, executable/polyglot, oversized and archive-bomb fixtures.
- Upload is quarantined until validation and required scan pass.
- Scanner outage never releases file as clean.
- Organization/tenant scope is enforced for upload, finalize and download.
- Signed URL expiry and cache/referrer leakage are tested.
- Unpublish/delete/legal hold controls behave correctly.
- Public derivative cannot expose original private document.

### 21.5 Payments, webhook and worker

- Forged/invalid raw-body signature is rejected.
- Valid duplicate/out-of-order events do not duplicate effects.
- Amount, currency, provider account/order/payment match server records.
- Browser callback cannot confirm payment.
- Payment/refund timeout remains unknown until authoritative verification.
- Same idempotency key/fingerprint produces one logical effect; changed fingerprint conflicts.
- Webhook database outage results in provider-retryable response.
- Worker message tampering/schema mismatch is rejected/quarantined.
- Replay preserves idempotency and requires audit/approval.
- Ledger remains balanced and immutable under retry, crash and reconciliation.

### 21.6 Infrastructure and supply chain

- Runtime database credential cannot perform schema administration.
- Redis/object storage are not publicly accessible.
- Preview workflow cannot read production secrets.
- CI token has least privilege.
- Secret scanning catches seeded test credentials.
- Dependency scanning and patch process are exercised.
- Backup restore and key recovery are tested.
- Logging/telemetry redaction is verified with seeded secret/PII fixtures.

Use real PostgreSQL for tenant constraints, transactions and idempotency tests. Use deterministic provider fakes for failure injection and provider sandboxes for adapter compatibility. A third-party penetration test supplements, but does not replace, automated authorization and isolation tests.

## 22. Production security release gates

A release that introduces authentication, tenant data, files, payments or platform privileges must not proceed until applicable gates pass.

### Gate A — identity and authorization
- Session/CSRF controls implemented and tested.
- Exact permission and tenant/property scope enforced in server use cases.
- Cross-organization negative tests pass.
- Privileged MFA/step-up and support-access policy implemented before those capabilities are enabled.

### Gate B — data and storage
- Data classification and retention owner approved.
- Private storage/bucket policy reviewed.
- Upload quarantine/scanning workflow and failure mode tested.
- Sensitive document audit and download controls tested.
- Backup encryption and restore access reviewed.

### Gate C — payment and integration
- Provider secrets separated by environment.
- Raw-body signature verification and webhook inbox deduplication tested.
- Idempotency and unknown-outcome recovery tested.
- Finance reconciliation and incident runbooks approved.
- No unsafe retry path for charges/refunds.

### Gate D — code and infrastructure
- Production HTTPS/cookie/security-header policy verified.
- Database/Redis/storage network restrictions and service credentials verified.
- CI secret/dependency checks and branch/release protections enabled.
- Production and preview secrets/resources separated.
- Observability redaction and actionable security alerts configured.

### Gate E — privacy and operations
- Qualified legal/privacy review completed for applicable obligations.
- Notices, purposes, data processors, retention and deletion policies approved.
- Incident escalation/on-call ownership assigned.
- Restore and security incident drills completed.
- Exceptions and unresolved risks documented with explicit approval.

A checklist marked complete must link to implementation evidence, test run or configuration review. Documentation alone does not satisfy a release gate.

## 23. Risk register and exception process

Maintain a living security risk register. Each entry includes:
- risk ID and title;
- affected assets/data classes and trust boundaries;
- threat/attack path;
- likelihood/impact assessment and rationale;
- existing controls and evidence;
- residual risk;
- mitigation owner and due date;
- decision (mitigate, avoid, transfer, accept) and approver;
- exception expiry/review date;
- incident trigger/monitoring signal.

No permanent blanket exception. An exception must identify affected endpoints/data/tenants, compensating controls and rollback/disable switch. High-risk exceptions involving financial integrity, identity documents, cross-tenant access or privileged control require independent security review and approval.

## 24. Security decisions requiring approval

1. Final platform MFA method, recovery and required privileged roles.
2. Session idle/absolute TTL, rotation and step-up thresholds.
3. Argon2id parameters selected through production-like benchmark.
4. Exact CSRF token and Origin/Referer validation design.
5. CSP nonce/hash strategy and required third-party sources, including authorization of the first-party pre-hydration theme bootstrap without broad unsafe directives or unreviewed request-time rendering.
6. Whether PostgreSQL RLS will be enabled as defense-in-depth and its pooled-connection context design.
7. File malware scanning provider, isolation and scan-failure policy.
8. Encryption/KMS provider, key ownership, versioning and recovery.
9. Rate-limit thresholds, abuse challenge policy and customer support process.
10. Security monitoring/alert provider, access and retention.
11. Mobile authentication/session transport before native client launch.
12. Legal/privacy review of applicable India and future jurisdiction obligations.
13. Incident severity thresholds, on-call rota and notification decision authority.
14. Security test tooling and CI blocking thresholds.

The theme bootstrap described by design/ADR-023-THEME-BOOTSTRAP.md is executable first-party code. Security review must authorize its exact delivery mechanism together with the Next.js runtime/streaming scripts. A nonce/hash or same-origin allow-list choice must be tested in report-only mode. Do not add a request-wide nonce or relax script-src solely to avoid a theme flash.

Record accepted technical decisions in ADR.md. Do not invent statutory retention or breach notification periods; obtain qualified review.

## 25. Implementation sequence

1. Establish a threat model/data inventory for the first release scope.
2. Finalize authentication/session/verification and privileged MFA requirements.
3. Implement reusable server-side principal, permission and resource-scope enforcement.
4. Implement tenant-scoped repository/use-case patterns and database constraints.
5. Implement API validation, CSRF, origin/CORS and security response headers.
6. Implement safe error mapping, structured redacted logging and audit events.
7. Implement private upload/quarantine/scan/download pipeline.
8. Implement payment/provider signature, idempotency and reconciliation controls.
9. Lock down secrets, deployment environments, database, Redis and storage network access.
10. Add SAST/SCA/secret scanning and contract/authorization/security tests to CI.
11. Configure monitoring, alerts, incident response, backup and restore controls.
12. Run security review/penetration test for exposed surfaces and close critical/high findings before production release.
13. Reassess after material architecture, provider, data-classification or jurisdiction changes.

Do not build every security control as one giant middleware. Put controls at the correct layer and prove that alternate entry points—workers, Server Actions, internal calls and provider callbacks—cannot bypass them.

## 26. AI and developer implementation instructions

- Read this document and the relevant feature security contract before adding a route, query, provider integration, file flow or admin action.
- Treat all external inputs and all queue/provider payloads as untrusted.
- Resolve identity and authorization server-side on every protected request and operation-status read.
- Never rely on UUID secrecy, UI hiding, query cache, object key or signed URL alone as authorization.
- Keep platform, organization, tenant, applicant, webhook and worker trust planes separate.
- Use explicit Zod schemas and allow-listed DTO serializers.
- Never pass a raw request object into Prisma.
- Never interpolate user input into SQL or shell commands.
- Never fetch arbitrary user-supplied URLs from the server.
- Keep uploaded files private/quarantined until validated and scanned.
- Never log credentials, OTPs, tokens, private documents, signatures or raw sensitive payloads.
- Do not put secrets in client-exposed environment variables.
- Never treat client callbacks as payment authority.
- Never retry unknown payment/refund commands as new operations.
- Preserve audit, ledger and idempotency evidence; correct through approved reversal/compensation.
- Add negative authorization, cross-tenant and failure-injection tests for every sensitive feature.
- Keep development/preview/production secrets and data separate.
- Document exceptions and unresolved policy decisions; do not silently weaken security for implementation convenience.

**Definition of done:** The feature identifies its assets and trust boundary, validates all untrusted inputs, enforces server-side principal and resource scope, protects secrets and sensitive data, handles retries/unknown outcomes safely, emits redacted evidence, has negative and failure-path tests, and has an owner for operational response. A successful happy path alone is not sufficient evidence of security.
