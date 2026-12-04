
# Nestora — File Storage and Document Security Specification

**Status:** Proposed implementation and operational contract; retention periods, file limits, scanning provider, region and legal holds require approval.
**Initial storage:** Private S3-compatible object storage
**Architecture:** Storage-provider adapter behind application ports; PostgreSQL stores metadata and opaque object keys
**Web:** Next.js App Router with authenticated upload/download orchestration
**Async processing:** Separate worker for scanning, media processing, exports, cleanup and retention
**Security model:** Default-private objects, server authorization, short-lived signed transfer URLs
**Related documents:** PRD.md, ARCHITECTURE.md, FOLDER-STRUCTURE.md, DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, DATABASE-MIGRATIONS.md, ROLE-PERMISSIONS-MATRIX.md, AUTHORIZATION.md, AUTHENTICATION.md, SECURITY.md, DATA-LIFECYCLE.md, BACKGROUND-JOBS.md, WEBHOOKS-AND-IDEMPOTENCY.md, UI-ROUTES-AND-NAVIGATION.md, API-ROUTES.md, API-CONTRACTS.md, TESTING.md, DEPLOYMENT.md

> This is a storage design specification, not evidence that an object-storage account, bucket, scanner, upload route or worker has been provisioned. All private file access must be authorized by Nestora before a short-lived storage transfer URL is issued.

---

## 1. Purpose and scope

Nestora stores user-uploaded and system-generated content that supports property operations, rental marketplace listings, tenant onboarding, tenancy agreements, identity verification, maintenance and financial workflows.

This document defines:
- Object storage topology and provider abstraction.
- File categories and privacy classes.
- Upload intent, direct upload, multipart upload and completion workflows.
- Validation, malware scanning and safe processing.
- Object keys, metadata and database ownership.
- Private download and public media delivery.
- Authorization, organization isolation and audit.
- Media derivatives, document previews and exports.
- Versioning, replacement, deletion and retention.
- Quota, cleanup, backup, disaster recovery and monitoring.
- Security tests and operational runbooks.

It does not define the legal retention period for every document category. Such periods depend on business, contractual, privacy, tax and legal requirements and must be approved before production.

## 2. Non-negotiable principles

1. **Private by default.** An uploaded object is private unless an explicit product workflow publishes a derived public asset.
2. **Metadata is not authority.** A database row or object key does not prove the caller can access the file.
3. **Authorize before signing.** Nestora checks actor, permission, organization, property, tenant relationship, resource state and file visibility before issuing an upload/download URL.
4. **No arbitrary public URLs.** Persist opaque storage keys and provider metadata; do not store user-controlled permanent URLs as the canonical file reference.
5. **Object storage is not the database.** PostgreSQL owns file records, relationships, processing states, access policy and audit references; object storage holds bytes.
6. **Untrusted bytes remain quarantined.** A file is not available for normal preview/download/publication until validation and required scanning complete.
7. **Never trust the filename or MIME header.** Detect actual content and enforce category-specific allow-lists.
8. **Organization isolation is mandatory.** Object keys, metadata lookups, signed URL issuance and download routes must enforce organization/resource scope.
9. **Tenant privacy is relationship-based.** Staff access to tenant identity documents and co-occupant files requires explicit permission and relationship scope.
10. **Public listing media is a separate publication decision.** Uploading a photo does not make it public.
11. **Do not overwrite immutable evidence.** Replacements create a new object/version/record and preserve required legal/audit history.
12. **Signed URLs are bearer credentials.** Keep expiry short, avoid logs/analytics/referrers, and never issue them before authorization.
13. **Deletion is a lifecycle.** Tombstone, retention, legal hold, object purge and metadata retention must be coordinated.
14. **Workers are idempotent.** Scanning, transforms, cleanup and export processing must tolerate duplicate job delivery.
15. **No secrets in client code.** Storage credentials, signing keys and service credentials remain server-side.

## 3. Storage architecture

### 3.1 Logical topology

~~~mermaid
flowchart TD
  USER[Browser / future mobile client] --> API[Nestora upload/download API]
  API --> AUTH[Authenticate and authorize]
  AUTH --> META[(PostgreSQL file metadata)]
  API --> SIGN[Storage adapter signs scoped transfer]
  SIGN --> PRIVATE[(Private quarantine / source bucket)]
  PRIVATE --> EVENT[Durable outbox / processing job]
  EVENT --> WORKER[Storage worker]
  WORKER --> SCAN[Type validation and malware scan]
  SCAN --> TRANSFORM[Safe image / document derivatives]
  TRANSFORM --> PRIVATE
  TRANSFORM --> PUBLIC[(Published public-media bucket or prefix)]
  API --> DOWNLOAD[Authorized download URL]
  DOWNLOAD --> CLIENT[Browser receives bytes from storage]
~~~

### 3.2 Responsibility by layer

| Layer | Responsibility |
|---|---|
| Frontend | Select file, display allowed formats/size, upload progress, show server processing status |
| Route Handler | Authenticate, validate request, resolve scope, create upload intent, complete upload, issue authorized download |
| Application use case | Verify business context, file category and permission; manage intent and lifecycle |
| Domain | File-purpose rules, allowed state transitions, visibility/publication constraints |
| Database | File metadata, parent relationship, state, ownership, retention, audit references and idempotency |
| Storage adapter | Put/head/get/delete/copy/multipart and signed URL operations |
| Worker | Scan, inspect, transform, publish approved derivatives, reconcile and purge |
| Operations | Secrets, bucket policies, lifecycle configuration, quota/alerts, incident response |

### 3.3 Provider abstraction

Application code depends on a Nestora-owned storage port, not S3 SDK types. The initial implementation uses an S3-compatible adapter.

The adapter may expose operations such as:
- Create a scoped upload URL or multipart upload.
- Inspect object metadata without downloading the entire object.
- Read an object stream for trusted processing.
- Copy an approved object to a new private/public key.
- Delete an object or a specific version where configured.
- Abort incomplete multipart uploads.
- Create a short-lived download URL.
- Verify checksum/size where supported.

Keep SDK types, provider error codes, bucket names, access credentials and signing implementation inside the infrastructure adapter.

Do not assume every S3-compatible provider implements every AWS extension identically. Confirm checksum, multipart, versioning, encryption, object lock, event, lifecycle and signed URL semantics with the chosen provider.

## 4. Storage classes and privacy classification

Every file has a purpose/category and an explicit visibility class. Do not infer visibility from the parent table alone.

| Class | Examples | Default visibility | Delivery |
|---|---|---|---|
| QUARANTINED | Newly uploaded bytes awaiting validation/scan | Private; processing services only | No user download/public access |
| ORGANIZATION_PRIVATE | Property records, internal expense evidence, staff attachments | Authorized organization members by permission/scope | Authorized short-lived signed URL |
| TENANT_PRIVATE | Tenant identity/supporting documents, tenant-only attachments | Explicit tenant-document permissions and linked tenant relationship | Authorized short-lived signed URL |
| AGREEMENT_PRIVATE | Draft/executed rental agreements and signature evidence | Parties and authorized staff under agreement policy | Authorized short-lived signed URL |
| PLATFORM_RESTRICTED | Support evidence, security incidents, moderation evidence | Narrow platform permission/case scope | Case-scoped signed URL |
| PUBLIC_PUBLISHED | Explicitly published listing images and approved public media derivatives | Public | Public CDN/object URL only for approved derivative |
| SYSTEM_PRIVATE | Generated reports, exports, receipts and internal processing artifacts | Creator/authorized scope | Authorized short-lived signed URL |
| TEMPORARY | Upload staging, transform scratch and transient work files | Service identities only | Never public |

A document can be visible to a tenant and authorized staff without being public. Tenant-visible is not the same as organization-wide or public.

### 4.1 Public/private separation

Preferred design:
- Keep original uploads and all private documents in private storage.
- Create a sanitized derivative for public listing use.
- Copy only the approved derivative to a dedicated public-media bucket or public namespace with independent bucket policy.
- Keep the canonical private original inaccessible from public delivery.
- Track the source file and publication approval in PostgreSQL.
- Unpublish by revoking the public media relationship and purging/invalidation of the public derivative according to cache policy.

A public bucket must contain only approved public derivatives. Do not use a single bucket with broad public-read permissions for both public listing photos and tenant documents.

If the provider cannot guarantee sufficiently isolated public/private policies, use private storage with an authenticated media delivery layer rather than making the whole bucket public.

## 5. File categories and ownership

Initial logical categories include:

| Category | Parent/domain owner | Default class | Notes |
|---|---|---|---|
| Property image | Properties | Quarantine → private source; approved derivative may be public | Public only when linked to published listing and approved |
| Unit image | Properties | Quarantine → private source | Public derivative only through listing publication |
| Listing image | Marketplace | Public derivative only after publish approval | Listing pause/unpublish revokes public exposure |
| Tenant identity document | Tenants | TENANT_PRIVATE | Highly sensitive; narrow permission, audit every access |
| Tenant supporting document | Tenants | TENANT_PRIVATE | Category-specific retention/access |
| Rental agreement version | Agreements | AGREEMENT_PRIVATE | Executed version immutable; upload is not signature/execution |
| Signature evidence | Agreements | AGREEMENT_PRIVATE | Preserve integrity/checksum and evidence linkage |
| Maintenance attachment | Maintenance | Tenant-private or organization-private according to message visibility | Staff-only notes/attachments never leak to tenant |
| Expense receipt | Expenses | ORGANIZATION_PRIVATE | Finance permission and property scope |
| Payment receipt/export | Payments/Accounting | SYSTEM_PRIVATE or restricted financial class | Do not treat gateway payload as an uploaded user file |
| Generated report/export | Reports | SYSTEM_PRIVATE | Owner/requester and authorized staff only |
| Support/moderation evidence | Platform | PLATFORM_RESTRICTED | Case assignment and time-limited access |

The domain owning a file relationship decides who may access it. A generic file endpoint must not become a broad bypass around feature permissions.

## 6. Object key and naming strategy

Object keys are opaque storage identifiers, not user-readable folder paths.

Suggested key shape:

~~~text
quarantine/{environment}/{opaque-file-id}/{random-object-token}
private/{environment}/{opaque-file-id}/{object-version-token}
derived/{environment}/{opaque-file-id}/{transform-version}/{random-object-token}
public-media/{environment}/{opaque-public-asset-id}/{transform-version}/{random-object-token}
exports/{environment}/{opaque-file-id}/{random-object-token}
~~~

Rules:
- Use cryptographically secure random IDs/tokens.
- Do not include user name, phone, email, tenant name, property address, invoice number, identity number or other PII in object keys.
- Do not expose organization IDs or internal record IDs in public paths unless a reviewed design requires it.
- Never accept a complete storage key from the browser as the authority for upload/download.
- The backend derives the key after validating the upload intent.
- Store the key as an opaque value in the file record.
- Use a separate key for every immutable source/derivative version.
- Do not reuse a deleted key for a different file.
- Keep environment separation at bucket/account/prefix policy level.
- Do not interpolate untrusted filenames into key paths.

Original filename is display metadata only. Normalize/length-limit it, strip path separators/control characters, and encode it safely when returned in Content-Disposition.

## 7. Database metadata model

The existing schema already includes storage-key metadata on property/unit media, listing media, tenant documents and agreement versions. Before implementation, reconcile those records against a unified logical file model. Do not create two competing ownership systems.

### 7.1 Recommended logical file asset record

A shared file asset record may contain:

| Field | Purpose |
|---|---|
| id | Opaque UUID/ID |
| organization_id | Nullable only for explicitly global/public/platform-owned assets; scope policy must be explicit |
| owner_type / owner_id | Domain relationship or aggregate reference |
| category | Controlled file category |
| visibility | QUARANTINED, ORGANIZATION_PRIVATE, TENANT_PRIVATE, AGREEMENT_PRIVATE, PLATFORM_RESTRICTED, PUBLIC_PUBLISHED or SYSTEM_PRIVATE |
| storage_provider | Adapter key, not secret |
| bucket_alias | Logical bucket alias, not raw credential/config |
| storage_key | Opaque object key |
| object_version_id | Provider object version when supported |
| original_filename | Sanitized display filename |
| detected_mime_type | Content-detected media type |
| declared_mime_type | Client-declared value for diagnostics only |
| size_bytes | Verified object size |
| checksum_algorithm / checksum | Server/provider verified digest |
| processing_status | Upload/validation/scan/derivative lifecycle |
| uploaded_by_user_id / member_id | Actor identity appropriate to the surface |
| scan_status / scan_engine_version | Malware scan result and scanner version |
| retention_until | Policy-calculated date where applicable |
| legal_hold_status | Whether purge is blocked by hold |
| created_at / uploaded_at / processed_at | Lifecycle timestamps |
| archived_at / deleted_at | Logical removal timestamps |

Avoid polymorphic owner references without integrity controls. If owner_type/owner_id cannot be protected by foreign keys, require application-level scope checks and maintain an explicit attachment relation per domain with transaction-safe creation/removal. An alternative is a common file_assets table plus domain-specific join tables with real foreign keys.

### 7.2 Separate upload intent

Upload intents represent authorized, temporary permission to upload one object. They may contain:
- Intent ID and actor.
- Organization/resource context.
- Expected category and visibility.
- Expected MIME/category restrictions.
- Maximum permitted byte count.
- Server-generated storage key.
- Upload nonce/token hash or provider multipart reference.
- Expiry.
- Status (CREATED, UPLOADING, COMPLETED, EXPIRED, ABORTED, REJECTED).
- Idempotency key and request fingerprint.
- Created/completed timestamps.

Upload intent is not proof that a file has been uploaded or accepted. The file asset record is created/activated only after server completion checks according to the selected model.

### 7.3 Database constraints and indexes

Proposed protections:
- Unique storage provider + bucket alias + object key.
- Unique upload intent idempotency identity in its actor/operation scope.
- Unique provider multipart upload identity where applicable.
- Foreign keys from domain attachments to file assets and parent records.
- Composite tenant/organization constraints where organization-owned.
- Index file assets by organization/category/status/created_at.
- Index upload intents by status/expiry.
- Index files by parent relationship and visibility.
- Check size_bytes is non-negative and within system integer range.
- Check lifecycle timestamps/state combinations.
- Ensure a public listing attachment points only to a published/approved derivative.
- Prevent deletion of evidence referenced by executed agreement, financial/audit record or legal hold except through the approved retention process.

Exact Prisma models and PostgreSQL SQL belong in DATABASE-SCHEMA.md and DATABASE-CONSTRAINTS.md. Use custom reviewed migrations for partial indexes or other constraints Prisma cannot express.

## 8. Upload lifecycle

~~~mermaid
stateDiagram-v2
  [*] --> INTENT_CREATED
  INTENT_CREATED --> UPLOADING: client uploads to scoped key
  UPLOADING --> UPLOAD_REPORTED: client asks to complete
  UPLOAD_REPORTED --> VALIDATING: server confirms object exists
  VALIDATING --> QUARANTINED: size/type/checksum accepted
  VALIDATING --> REJECTED: invalid metadata/content
  QUARANTINED --> SCANNING: worker claims job
  SCANNING --> CLEAN: scanner/inspection pass
  SCANNING --> INFECTED: malware detected
  SCANNING --> REVIEW_REQUIRED: scanner unavailable/ambiguous
  CLEAN --> PROCESSING: derivatives if required
  PROCESSING --> READY_PRIVATE: private asset ready
  PROCESSING --> READY_PUBLIC_CANDIDATE: public derivative awaiting publish approval
  READY_PUBLIC_CANDIDATE --> PUBLIC_PUBLISHED: explicit listing publish/approval
  READY_PRIVATE --> ARCHIVED: detach/archive request
  PUBLIC_PUBLISHED --> ARCHIVED: unpublish/archive
  INFECTED --> REJECTED
  REVIEW_REQUIRED --> SCANNING: controlled retry
  ARCHIVED --> DELETION_PENDING: retention/owner policy allows
  DELETION_PENDING --> PURGED: object purge confirmed
~~~

State names are conceptual; reconcile final enum names with STATE-MACHINES.md and the database schema.

### 8.1 Create upload intent

Client sends:
- Parent resource reference or an explicitly supported draft context.
- File category.
- Original filename for display only.
- Declared MIME type and size.
- Optional checksum if supported by the client/provider flow.
- Idempotency key.

Client does not send an authoritative organization ID, storage key, bucket, visibility, verified MIME type, uploader identity, retention period or permission.

Server:
1. Authenticates the actor.
2. Resolves user, tenant/member, organization, property and resource context from trusted session/relationship state.
3. Authorizes create/upload permission for this exact file category and parent.
4. Checks parent lifecycle and whether attachments are allowed at this point.
5. Validates declared size/type against category limits.
6. Creates a server-generated opaque storage key and upload intent.
7. Creates a narrowly scoped upload URL/credentials with short expiry and required headers.
8. Returns only the minimum client upload information.

### 8.2 Direct-to-storage upload

For typical large media, use browser-to-object-storage upload with a short-lived signed URL so file bytes do not unnecessarily pass through the Next.js application server.

Signed upload constraints:
- One object key only.
- One allowed HTTP method.
- Short expiry.
- Required content type/headers where provider supports them.
- Content length/checksum restrictions where provider supports them.
- No bucket listing, arbitrary reads, deletes or other key access.
- No public ACL changes.
- No ability to override server-owned metadata/visibility.

If the provider cannot enforce a required size or checksum condition in its signed upload mechanism, the completion step must independently verify it and reject/quarantine the file. Do not trust browser progress as completion evidence.

Small files may be proxied through a server endpoint only if the platform size/runtime limits are known and documented. Do not use server proxy upload as the default for large documents/media.

### 8.3 Complete upload

After transfer, the client calls a completion endpoint using the upload intent ID.

Server:
1. Authenticates and verifies the same actor/context or approved delegated completion policy.
2. Loads upload intent under actor and organization scope.
3. Checks intent status and expiry.
4. Uses storage adapter HeadObject/metadata inspection to confirm the object exists at the exact server-generated key.
5. Verifies actual size, provider metadata, checksum where supported and allowed content signature.
6. Rejects empty, oversized, mismatched or invalid objects.
7. Creates/updates file asset metadata transactionally.
8. Marks file as QUARANTINED, not READY.
9. Writes processing outbox/job record in the same database transaction.
10. Returns pending processing state.

If completion response is lost, retry the same intent. The endpoint must be idempotent and return the existing result; it must not create an unrelated second object/file row.

### 8.4 Abort/expiry

- User may cancel an in-progress intent.
- Expired intents cannot be completed using an old upload URL after policy expiry; where storage URLs may still be valid briefly, the worker cleans up the resulting object.
- Multipart uploads must be explicitly aborted on cancellation/expiry when provider supports it.
- Cleanup is idempotent and does not delete an object already linked to a valid file asset.
- Expiry never deletes a completed file merely because the original intent has reached its expiry timestamp.

## 9. File validation and malware scanning

A successful network upload is not a safe file.

### 9.1 Validation controls

Validate at least:
- Declared file category and purpose.
- Declared MIME type against category allow-list.
- Actual content signature/magic bytes.
- File size and empty-file policy.
- Filename length and character safety.
- Image dimensions, pixel count and decoder validity.
- PDF structure and parser safety when PDF is allowed.
- Archive/container policy (default deny unless a business requirement explicitly needs it).
- Embedded content/macros/active content policy for office documents.
- Decompression ratio/zip-bomb risk where archives are enabled.
- Page count and resource limits where document processing is used.
- Provider object checksum/size against upload intent where supported.

Never rely only on extension or Content-Type header. Content detection must be server-side.

### 9.2 Malware scanning

- Scan untrusted documents before making them downloadable to normal users.
- Use a maintained malware scanner/service with a documented update cadence.
- Scanner runs in an isolated worker/container with resource limits and no unnecessary network access.
- A scanner failure, timeout or unknown result is REVIEW_REQUIRED or retryable, never CLEAN.
- Infected files are quarantined and not delivered.
- Store scan timestamp, engine/version, result and sanitized finding code; avoid exposing raw scanner detail to tenants.
- Do not scan already trusted object metadata instead of actual uploaded content.
- Define an emergency policy when scanning service is unavailable; sensitive document access remains blocked by default.

### 9.3 Safe processing

Image processing:
- Decode and re-encode using maintained libraries.
- Enforce pixel and memory limits.
- Strip EXIF GPS and unnecessary metadata from public derivatives.
- Generate fixed approved sizes/formats as needed.
- Do not make an untrusted original public.
- Keep private originals only if business/retention policy requires them.

PDF/document processing:
- Do not render or inline untrusted files before validation.
- Avoid active content execution.
- Consider content-disarm/reconstruction for supported document categories.
- Use sandboxed conversion services where needed.
- Set limits on processing time, memory, file size and page count.
- Do not enable arbitrary HTML/SVG uploads as user-provided display content without a separately approved sanitization policy.

## 10. File size, type and quota policy

Define allow-lists and limits per file category. Exact limits are deployment/product configuration and must be approved; do not invent one global limit.

| Category | Candidate formats | Policy |
|---|---|---|
| Property/unit images | JPEG, PNG, WebP; HEIC only if conversion is explicitly supported | Decode/re-encode; derive thumbnails |
| Listing public images | Approved image derivatives only | Require explicit publication eligibility |
| Tenant identity documents | Approved PDF and image formats | Highly restricted; scan; private only |
| Supporting tenant documents | Approved PDF/image formats | Category and retention policy |
| Rental agreements | PDF and approved image/scanned formats | Immutable version after issue/execute |
| Signature evidence | Provider-approved evidence format/reference | Integrity and audit retention |
| Maintenance attachments | Narrow image/PDF allow-list | Tenant/staff visibility enforced |
| Expense receipts | PDF/image | Finance scope, retention policy |
| Exports | Server-generated CSV/PDF or approved format | Private, requester/role scoped |

The product owner and security reviewer must approve:
- Per-category maximum size.
- Maximum image dimensions/pixel count.
- Maximum PDF pages.
- Total per-organization quota.
- Temporary upload quota and concurrent-upload limits.
- Retention/archival limits.
- Allowed MIME types and extensions.
- Any video/office/zip format support (default is not supported until justified).

Enforce quotas server-side during intent creation and again at completion to handle concurrent uploads. A client-side file picker limit is UX only.

## 11. Download and preview authorization

### 11.1 Authorized download flow

~~~mermaid
sequenceDiagram
  actor User
  participant App as Nestora API
  participant DB as PostgreSQL
  participant Store as Private object storage
  User->>App: Request file download by file ID
  App->>DB: Resolve file and parent under trusted scope
  App->>App: Authenticate and authorize current relationship/permission
  App->>Store: Sign short-lived GET for exact object key/version
  Store-->>User: File bytes through signed URL
  App-->>User: Minimal filename/type/expiry metadata
~~~

Server must:
1. Authenticate current session.
2. Load file record by opaque ID under correct organization/tenant/platform scope.
3. Verify parent resource relationship and visibility.
4. Check current permission and file lifecycle state (READY only).
5. Check legal hold/retention restrictions only where they affect access policy.
6. Create short-lived signed URL for the exact key/version.
7. Audit sensitive document access.
8. Return signed URL and minimal metadata.

Do not provide a generic endpoint that accepts arbitrary storage key. Do not let users list bucket objects.

### 11.2 Signed URL policy

- Use short configurable TTLs based on file category/risk.
- Keep identity documents and platform evidence TTL shorter than low-risk property media where product allows.
- Do not put signed URLs in analytics, support logs, referrer headers or persistent browser storage.
- Use restrictive referrer policy.
- Return Cache-Control appropriate to private content, typically private/no-store at the application response; configure object response cache headers per class.
- Treat a signed URL as a bearer capability until it expires; it may be shared by the recipient.
- If immediate revocation is required, proxy through an authorization gateway or revoke/change the underlying object access rather than assuming a previously issued URL can be recalled.
- Never expose signed URL in error traces.

### 11.3 Content disposition and browser behavior

- Default sensitive documents to attachment download rather than inline preview unless preview is an approved product behavior.
- Use server-generated safe filename, safe MIME and Content-Disposition.
- Set X-Content-Type-Options: nosniff where delivery path permits.
- Do not render uploaded HTML/SVG directly on the Nestora origin.
- Consider a separate cookieless media origin for public media.
- Use sandboxed viewer/preview service for PDF where needed; access to preview must repeat authorization.

## 12. Public marketplace media publication

Publication is a domain action, not a storage flag chosen by a browser.

Workflow:
1. Owner/staff has listing media management permission and valid listing/unit scope.
2. Source image is uploaded privately and reaches CLEAN/READY.
3. Listing publication use case checks listing state, unit eligibility, organization status and media rules.
4. It selects allowed assets and creates sanitized public derivatives.
5. Publication is recorded in listing/media relationship data and audit.
6. Public page receives a public DTO referencing only approved derivatives.
7. When listing is paused/unpublished/moderated, public references are revoked and cache/CDN invalidation is triggered.

Rules:
- Private original remains private.
- Tenant/agreement/expense/identity documents can never be repurposed as public listing media.
- Public media must not contain embedded location/identity metadata that should not be disclosed.
- A public image must not reveal keys, faces/documents, private interiors or other sensitive information contrary to listing policy; review requirements are a product/security decision.
- Do not expose upload intent IDs or private source keys publicly.
- Public object key should be immutable per derivative version to make cache invalidation reliable.
- If public cache cannot be invalidated reliably, use short bounded TTL and a policy for removal/urgent takedown.

## 13. Replace, version, archive and delete

### 13.1 Replacement

- Replacing an image/document creates a new upload intent and file version/asset.
- Do not overwrite the old object key.
- Keep old references while a draft edit is pending.
- Commit parent attachment change and new file relationship transactionally.
- Preserve old agreement versions and executed documents as immutable evidence.
- Archive old non-evidence files according to retention policy.
- Record actor, reason and file IDs in audit.

### 13.2 Archive and detach

Archiving a file removes it from normal product views but does not necessarily delete its bytes. Check whether it is referenced by:
- Published or historical listing.
- Current/historical tenancy.
- Executed agreement.
- Invoice/payment/refund or accounting audit evidence.
- Legal hold, dispute or support case.
- Another file version/derivative.

Use explicit state and reference checks before detach/purge.

### 13.3 Deletion lifecycle

Proposed lifecycle:
1. User requests removal or a parent record is archived.
2. Server verifies file-delete permission and policy.
3. File moves to ARCHIVED or DELETION_PENDING.
4. Public relationships are revoked where applicable.
5. A retention evaluator checks policy, legal hold, disputes and historical references.
6. If eligible, worker deletes object versions/derivatives and confirms absence.
7. Database records are retained or minimized according to audit/data-lifecycle policy.
8. Completion is audited; failed deletion remains retryable and visible.

Do not cascade-delete legal/financial evidence when a tenant, user, listing or organization is closed. Deletion must respect DATABASE-SCHEMA.md and DATA-LIFECYCLE.md.

### 13.4 Legal hold

- Legal hold is an explicit server-controlled state with actor, reason, start/end and case reference.
- A hold blocks purge, not necessarily all access.
- Access remains based on permissions and case scope.
- Releasing a hold requires permission and audit.
- A scheduled cleanup must re-check hold status immediately before deletion.
- Backup retention and object version lifecycle must account for holds if required by the approved legal policy.

## 14. Worker processing and idempotency

Background jobs are defined in BACKGROUND-JOBS.md. Storage-specific job types may include:
- file.validate-upload
- file.scan-malware
- file.generate-image-derivatives
- file.generate-document-preview
- file.publish-public-derivative
- file.revoke-public-derivative
- file.abort-multipart-upload
- file.cleanup-expired-intent
- file.cleanup-orphan-object
- file.apply-retention
- file.delete-object
- file.verify-object-integrity
- export.generate
- export.expire

Every job payload should contain:
- Stable file/intent/asset ID.
- Job version.
- Organization/scope reference where applicable (not trusted without reloading).
- Correlation/causation IDs.
- Idempotency identity.
- Minimal processing options.

Worker rules:
- Re-load file metadata and parent relationship from PostgreSQL.
- Check current state and authorization/purpose rules before side effects.
- Claim processing with a durable lease or compare-and-set transition.
- Use immutable object keys and deterministic derivative identity where possible.
- Persist each successful phase so retry resumes safely.
- Do not hold database transactions open while scanning or copying large files.
- Mark CLEAN only after successful validation and scan.
- Mark public only after publication use case approves it.
- Use bounded streaming rather than buffering arbitrarily large files in memory.
- Retry transient storage/scanner errors; quarantine or reject permanent/invalid content.
- Duplicate jobs must not create duplicate active attachments or public derivatives.
- Do not delete source object until all required derivatives/evidence are durable and policy allows source purge.

## 15. Security and access controls

### 15.1 Organization and resource isolation

- Every organization-owned file metadata lookup requires organization scope from trusted server context.
- Parent resource and file metadata must have matching organization ownership; enforce through composite FKs where schema allows.
- A guessed file UUID or object key returns a privacy-safe not-found/forbidden response.
- Property permission does not automatically grant tenant identity document access.
- Co-occupancy does not grant access to another occupant's private documents.
- Tenant access requires verified linked profile and permitted tenancy relationship.
- Staff-only maintenance attachment never appears in tenant query DTO.
- Platform support access is case-scoped, purpose-bound, time-limited and audited.
- Super Admin is not a blanket bypass to tenant documents.

### 15.2 Permissions and audits

Use permission keys defined in ROLE-PERMISSIONS-MATRIX.md, including the relevant property/listing media and tenant-document permissions. Do not invent frontend-only privileges.

At minimum, authorization must differentiate:
- Upload file.
- Read metadata.
- Download original.
- Preview/thumbnail.
- Replace.
- Archive/delete.
- Verify tenant document.
- Publish/unpublish public media.
- Export/download bulk data.
- Access platform-restricted evidence.

Audit sensitive operations:
- Identity document download/preview.
- Agreement/signature evidence download.
- Export creation/download.
- Platform restricted-evidence access.
- Manual file verification/rejection.
- Public publication/revocation.
- Delete, retention override and legal hold.

Audit event should include actor, scope, file ID, parent resource ID, action, timestamp, request/correlation ID, purpose/reason where required and outcome. Never log signed URLs, object credentials or file bytes.

### 15.3 Storage infrastructure policy

- Block public access to all private buckets.
- Disable public ACLs; use bucket policies/IAM identities.
- Use separate credentials/roles for web signing, worker read/process, public publication and cleanup where practical.
- Restrict each identity to required bucket and prefix/actions.
- Encrypt objects at rest with provider-managed or KMS-managed encryption according to approved policy.
- Enforce TLS for storage requests.
- Rotate service credentials and restrict secret access.
- Enable provider access/audit logs where supported.
- Avoid leaking bucket names, private keys and signed query strings to logs.
- Apply network restrictions/private endpoints where supported and justified.
- Use separate production and non-production buckets/accounts/credentials.
- Do not enable object-level public ACL from the browser.

## 16. Privacy, retention and compliance

Define file retention by category and purpose, not one global age.

Potential retention dimensions:
- Temporary upload intents and incomplete multipart uploads.
- Rejected/infected files and forensic metadata.
- Public listing derivatives after unpublish.
- Property and maintenance photos.
- Tenant identity/supporting documents.
- Rental agreements and signature evidence.
- Expense receipts and financial support documents.
- Reports/exports.
- Support/moderation evidence.
- Backups and object versions.

Before launch, approve:
1. Retention period and deletion trigger for each category.
2. Legal/contractual retention requirements and jurisdiction.
3. Right-to-access/correction/deletion/anonymization process.
4. Legal hold/dispute process.
5. Data residency and cross-region replication policy.
6. Encryption/key management and key destruction policy.
7. Whether original identity documents must be retained after verification.
8. Whether public media should remain after listing archive for historic listing pages.
9. Backup/object-version expiry relative to metadata purge.
10. Audit metadata retention after object deletion.

Do not claim compliance certification based solely on enabling encryption or choosing an S3-compatible provider. Obtain qualified review of applicable Indian privacy, tenancy, tax and contractual obligations before launch.

## 17. Quota, cost and abuse protection

- Calculate quota from persisted file assets and active upload reservations.
- Reserve quota atomically at upload intent creation to prevent concurrent over-allocation.
- Release reservation on rejected, aborted or expired intent.
- Reconcile reservation with verified object size at completion.
- Enforce per-user, per-organization, per-category and system-level limits as approved.
- Rate-limit upload-intent creation and signed URL issuance.
- Limit concurrent multipart uploads.
- Apply upload URL short expiry.
- Restrict allowed content types and size before storage transfer.
- Prevent repeated completion requests from creating duplicate records.
- Alert on unusual upload volume, high reject/infection rate, public asset spikes and storage cost changes.
- Do not let a client set quota, storage tier, retention or public visibility.

## 18. Orphan detection and cleanup

Orphan scenarios include:
- Upload succeeded but completion endpoint was never called.
- Completion transaction failed after object upload.
- Intent expired while object remained.
- Derivative generated but file record was not committed.
- File row exists but object is missing.
- Multipart upload was abandoned.
- Public derivative remains after unpublish.

Cleanup worker:
1. Queries expired intents and stale processing records.
2. Uses exact server-generated object keys/provider references.
3. Confirms object is not referenced by an active file/parent/version.
4. Checks retention and legal hold.
5. Deletes/aborts only eligible objects.
6. Persists outcome and retries transient provider failures.
7. Emits alert/case for referenced-but-missing object or repeated failure.

Never perform bucket-wide deletion based on a user-provided prefix. Orphan scans should be bounded, paginated and reconcile storage inventory against PostgreSQL metadata.

## 19. Backup, restore and disaster recovery

- Enable backup/versioning/replication based on data criticality and provider capabilities; exact settings require RPO/RTO and legal review.
- Database backup and object backup must be coordinated but are not one atomic snapshot.
- Keep encryption keys and recovery credentials separately protected.
- Test restore of both PostgreSQL file metadata and representative objects.
- After database restore, verify object existence/checksums for critical files.
- After object restore, detect orphaned objects and missing references.
- Do not reopen downloads/public publication until authorization metadata and object access policy are consistent.
- Reconcile objects uploaded after the database recovery point.
- Keep public derivative cleanup/revocation process available during incidents.
- Document provider region/account outage recovery and credential rotation.

A database restore does not restore object storage bytes. A storage restore does not restore database relationships. Both sides require reconciliation.

## 20. API responsibilities

Exact paths, HTTP methods and response envelopes are owned by API-ROUTES.md and API-CONTRACTS.md. Expected endpoint responsibilities include:

| Operation | Caller | Key checks |
|---|---|---|
| Create upload intent | Authenticated user/member/tenant as feature allows | Parent scope, category permission, quota, file limits |
| Complete upload | Same authorized uploader or approved workflow actor | Intent ownership/status, object metadata/checksum |
| Abort upload | Authorized uploader/staff | Intent scope, state and multipart cleanup |
| Get file metadata | Authorized related principal | Parent scope, visibility, current status |
| Request download URL | Authorized related principal | Resource permission, file READY, visibility and audit |
| Request preview | Authorized related principal | Same as download plus safe derivative exists |
| Replace/archive | Authorized feature actor | Resource state, references and retention |
| Publish listing media | Authorized owner/staff | Listing publication policy and approved derivative |
| Verify tenant document | Explicitly authorized staff | tenant.document.verify, assigned scope and audit |
| Request export | Authorized actor | Export permission, scope and async job |
| Download export | Authorized requester/role | Export not expired; scope still valid |

Do not create a public endpoint that accepts storage keys. A file ID is only a lookup reference; authorization remains mandatory.

## 21. Observability and alerting

Structured logs/events may include:
- file_id, upload_intent_id.
- organization_id where access-controlled.
- parent type/id.
- category/visibility/processing state.
- provider alias and bucket alias (not secret).
- correlation/request/job ID.
- verified size and detected MIME.
- scanner engine/version/result code.
- processing duration and retry count.
- actor ID and action for audited access.

Never log:
- Object bytes.
- Session/access tokens.
- Signed upload/download URLs or query signatures.
- Storage credentials/secrets.
- Identity document numbers/content.
- Full tenant document filenames if they can reveal sensitive information.
- Unredacted scanner payloads that may contain sensitive fragments.

Metrics:
- Upload intents created/completed/expired/aborted.
- Upload completion failures and size/type mismatches.
- Malware scan pass/fail/unknown counts and age.
- Quarantined file age.
- Derivative processing latency/failure.
- Signed URL issuance by category (count only; no URL).
- Private download denial/access audit count.
- Orphan objects and missing referenced objects.
- Multipart upload age/count.
- Storage bytes by bucket/category/organization (aggregate).
- Quota rejection and unusual upload rate.
- Retention/deletion backlog and legal-hold count.

Alert on sensitive categories stuck in quarantine, scanner outage, unexpected public asset exposure, missing critical agreement objects, cleanup backlog and abnormal access patterns.

## 22. Failure scenarios and required behavior

| Scenario | Required behavior |
|---|---|
| Client upload URL expires | Create/refresh a valid intent only after checking old upload state; do not create duplicate file |
| Upload succeeds, browser closes | Completion/reconciliation discovers object; intent remains safely recoverable |
| Completion response lost | Retry same intent idempotently |
| Object missing at completion | Reject/retry intent according to policy; never mark READY |
| Size/type/checksum mismatch | Quarantine/reject; do not deliver |
| Malware scanner unavailable | Keep quarantined/review; never treat unknown as clean |
| Malware detected | Block access, mark infected/rejected, notify authorized operator according to policy |
| Worker crashes after transform | Retry with deterministic derivative identity and no duplicate active relationship |
| Database commit fails after object upload | Retry same completion or clean up orphan after safe window |
| Database has file row but object missing | Alert integrity case; do not return broken signed URL as success |
| Storage provider outage | Preserve metadata/state; retry safe operations and show recoverable status |
| Signed URL leaked | Treat as bearer capability until expiry; revoke underlying access or use proxy if immediate revocation required |
| User role revoked after URL issued | New URL request denied; previously issued URL remains valid until expiry unless object access is revoked |
| Listing unpublished | Revoke public relationship and remove/invalidate public derivative delivery |
| Organization suspended | Apply approved access/retention policy; do not delete evidence |
| Delete blocked by legal hold | Keep retained; record hold reason and prevent purge |
| Orphan multipart upload | Abort through bounded cleanup job |
| Public/private bucket policy misconfigured | Stop publication/upload flow, alert security and follow incident runbook |

## 23. Testing requirements

### Unit tests
- Category-to-visibility policy.
- Filename normalization and Content-Disposition encoding.
- MIME allow-list and magic-byte detection.
- File size/quota calculations.
- Upload intent state transitions.
- Retention eligibility and legal hold decision.
- Object key generation and non-PII guarantee.
- Signed URL TTL configuration.

### Integration tests
- Upload intent authorization with tenant/organization scope.
- Direct upload completion HeadObject verification.
- Checksum/size/type mismatch rejection.
- Duplicate completion idempotency.
- Orphan cleanup does not delete referenced file.
- Private download URL requires current access.
- Public media derivative only after explicit publish.
- Unpublish revokes public association.
- File row and parent attachment transaction consistency.
- Legal hold blocks purge.
- Storage provider timeout/retry handling.

### Security tests
- Guessing another organization's file ID.
- Cross-organization object key manipulation.
- Tenant A attempts Tenant B document download.
- Co-occupant attempts another occupant's private document.
- Manager without document permission attempts access.
- Support Agent without case grant attempts access.
- Client attempts public ACL/visibility override.
- Signed URL and secrets do not appear in logs/analytics.
- SVG/HTML/polyglot/oversized/decompression-bomb inputs are rejected or safely processed.
- Malware scanner unknown/failure does not produce READY status.
- Public bucket contains no private originals or documents.

### End-to-end tests
1. Owner uploads a property photo and it remains private until listing publish.
2. Approved image derivative is public after authorized publication.
3. Unpublish removes public delivery according to cache policy.
4. Staff uploads tenant document and only permitted staff can access it.
5. Tenant downloads own allowed document; cannot access another tenant's.
6. Executed agreement version cannot be overwritten or deleted through UI.
7. Maintenance attachment visibility follows tenant/staff conversation policy.
8. Export can be downloaded only by authorized actor and before expiry.
9. Expired upload intent cleans up its temporary object/multipart parts.
10. Storage outage leaves retryable state and does not create duplicate attachments.

Use a dedicated non-production bucket and test credentials. Never use live tenant identity documents or real payment evidence in automated tests.

## 24. Operational runbooks

### Runbook A — Upload stuck in quarantine

1. Locate file and upload intent IDs.
2. Confirm object exists and metadata/checksum match.
3. Inspect scanner/worker health and job lease state.
4. Retry scanning with the same job identity if transient.
5. If result is ambiguous, keep quarantined and assign review.
6. Confirm no public/private download path is available prematurely.
7. Record resolution and audit trail.

### Runbook B — Suspected malware

1. Block download and publication immediately.
2. Preserve object in isolated quarantine for security review/forensics as policy permits.
3. Identify source intent, uploader, parent records, access/download events and scanner result.
4. Determine whether any recipient received a signed URL or downloaded the object.
5. Revoke underlying object access/public derivatives where feasible.
6. Escalate through incident response and privacy notification policy.
7. Update signatures/scanner and re-scan affected objects only through controlled process.
8. Do not restore accessibility solely because a user requests it.

### Runbook C — Private file exposed publicly

1. Disable affected public object/prefix or publication path.
2. Revoke listing media relationships and purge/invalidate CDN copies where supported.
3. Preserve logs and evidence securely.
4. Identify impacted files, tenants/organizations, request/access timeline and recipients if available.
5. Escalate security/privacy incident process and qualified legal review.
6. Rotate/restrict credentials if policy misconfiguration or compromise is suspected.
7. Restore only after policy, tests and access boundaries are verified.

### Runbook D — Missing object referenced by database

1. Confirm correct provider, bucket alias, object key and version.
2. Check provider outage, accidental lifecycle deletion and object version/replication state.
3. Attempt approved recovery/restore.
4. Keep download/preview unavailable rather than returning a false success.
5. Preserve file metadata and parent relationship.
6. Reconcile affected users and critical agreement/business records.
7. Record incident and corrective migration/operational action.

### Runbook E — Storage quota/cleanup backlog

1. Inspect organization/category usage and pending upload reservations.
2. Confirm no cleanup process is deleting referenced/held files.
3. Check expired intents, multipart uploads, orphan objects and worker lag.
4. Process bounded cleanup batches.
5. Compare provider inventory with database records.
6. Alert affected organizations when quota is reached.
7. Record unresolved mismatches for review; do not delete user files solely to reduce cost.

## 25. Implementation sequence

1. Confirm provider, region, encryption, object versioning, lifecycle and public/private bucket strategy.
2. Reconcile existing media/document records with the unified file metadata model.
3. Finalize file categories, visibility classes, role permissions, quotas and retention policy.
4. Add database models/constraints/migrations for assets, upload intents, processing state and audit references.
5. Implement storage port and S3-compatible adapter with test bucket.
6. Implement upload-intent and completion use cases with idempotency.
7. Implement private download authorization and signed URL service.
8. Implement quarantine, validation and malware scanner integration.
9. Implement image/document processing workers and deterministic derivatives.
10. Implement listing public-media publication/unpublish flow.
11. Implement archive, retention, legal hold, orphan cleanup and export expiry.
12. Add observability, runbooks, security and concurrency tests.
13. Rehearse provider outage, scanner outage, credential rotation, object restore and public-media takedown before production.

Do not enable public uploads or tenant identity document upload until permissions, scanner behavior, retention, audit, and recovery have passed review.

## 26. Production readiness checklist

- [ ] Private storage buckets are not public and public ACLs are disabled.
- [ ] Public media delivery is separated from private originals/documents.
- [ ] Object keys are server-generated and do not contain PII.
- [ ] Upload intents are scoped, expiring and idempotent.
- [ ] Completion verifies actual object, size, type and checksum as supported.
- [ ] Files remain quarantined until required validation/scanning passes.
- [ ] Scanner outage/unknown status does not mark file clean.
- [ ] Malware processing is isolated and resource-bounded.
- [ ] Tenant documents and agreement evidence have explicit narrow permissions.
- [ ] Cross-organization and co-occupant isolation tests pass.
- [ ] Every private download re-authorizes before signing.
- [ ] Signed URL TTL and logging/referrer policy are configured.
- [ ] Listing publication creates only approved sanitized public derivatives.
- [ ] Unpublish/moderation revokes public delivery and cache.
- [ ] Executed agreement and financial evidence are immutable/retention-protected.
- [ ] Legal hold blocks purge and is audited.
- [ ] Quotas and concurrent upload reservations are enforced server-side.
- [ ] Orphan/multipart cleanup is bounded and safe.
- [ ] Backup/restore reconciles database metadata and object bytes.
- [ ] Monitoring alerts on scan backlog, public exposure and missing critical objects.
- [ ] Provider/scanner outage and public exposure runbooks have been rehearsed.

## 27. Decisions requiring explicit approval

1. Storage provider, account model, region and data-residency requirements.
2. One private bucket plus separate public bucket versus separate provider accounts/projects.
3. Server-side scanning provider/tool, isolation model and response when it is unavailable.
4. Exact file categories and allow-listed MIME types.
5. Maximum bytes, pixel dimensions, PDF page counts and concurrent uploads by category.
6. Organization/user storage quotas and quota reservation policy.
7. Signed URL TTLs by category and whether highly sensitive documents require proxied delivery.
8. Object versioning, replication, encryption key management and backup retention.
9. Legal retention periods for identity documents, agreements, receipts, exports and support evidence.
10. Whether original identity documents may be deleted after verification and what metadata remains.
11. Public listing photo moderation/review, metadata stripping and urgent takedown policy.
12. Whether video, office documents, archives or e-signature attachments are in MVP.
13. Whether co-occupants can see shared agreement documents or only their own documents.
14. Whether tenants can upload documents before an active tenancy.
15. Legal hold authority, approval and release workflow.
16. Public media CDN/cache TTL and invalidation guarantees.
17. Whether generated receipts/exports use the same asset model or a dedicated export record plus object reference.
18. Exact audit event and retention requirements for sensitive file access.

Record approved decisions in ADR.md, PRD.md and relevant security/data lifecycle documents. Do not silently choose legal retention, provider region or access policy in code.

---

## AI coding agent and developer instructions

- Inspect current database models and existing storage integrations before implementation.
- Treat this document as a target design, not proof of deployed infrastructure.
- Keep object storage provider SDKs inside the infrastructure adapter.
- Keep PostgreSQL metadata and domain relationships as the authority for access.
- Use server-generated opaque keys; never accept a client-supplied bucket/key as permission.
- Upload to private quarantine and verify the stored object before creating a usable file asset.
- Do not expose an original/private object through public listing media.
- Authorize every upload, preview and download by current principal, organization, resource relationship and file category.
- Do not let a generic file API bypass tenant-document, agreement, finance, maintenance or platform permissions.
- Never mark a scanner timeout/unknown result as clean.
- Do not render untrusted HTML/SVG or unscanned documents on the main application origin.
- Keep signed URLs short-lived, unlogged and out of analytics/referrer paths.
- Never overwrite executed agreements or financial/audit evidence.
- Apply retention and legal-hold checks immediately before destructive purge.
- Make all storage workers idempotent, bounded and safe under duplicate delivery.
- Reconcile object storage with PostgreSQL after failures and restores.
- Add cross-organization, cross-tenant, co-occupant, support-scope and public/private exposure tests.
- Update DATABASE-SCHEMA.md, DATABASE-CONSTRAINTS.md, ROLE-PERMISSIONS-MATRIX.md, DATA-LIFECYCLE.md, BACKGROUND-JOBS.md and API contracts when the final storage model changes.
- If retention, legal authority, provider capability or public exposure policy is unresolved, stop and record the decision rather than inventing a permanent behavior.


---

## 28. Support case evidence storage contract

The support evidence metadata model is defined in `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md`. This section governs object storage and transfer mechanics.

### 28.1 Classification and object namespace

- Support evidence is always `PLATFORM_RESTRICTED`, private and unavailable from public/CDN listing paths.
- Use a server-generated opaque object key scoped to environment, case and evidence ID; do not embed requester email, phone, public reference or raw case text in the key.
- Store provider object version, size, SHA-256 checksum, MIME metadata, scanner result, retention policy key and deletion tombstone.
- Evidence metadata belongs to one support case. If attached to a message, a composite FK must prove that message belongs to the same case.
- Do not reuse a tenant document or listing-media row to represent support evidence.

### 28.2 Upload lifecycle (disabled until approval)

1. Authenticate requester/agent and authorize the exact case and upload capability.
2. Verify the requester is the case owner or the agent has current assignment, permission and required grant.
3. Validate file category, extension, expected MIME, size, count, rate limit and policy version.
4. Create a one-time upload intent bound to case, actor, evidence ID, opaque object key, expiry and checksum/size constraints.
5. Transfer only to private quarantine.
6. Finalize server-side; inspect actual object version, bytes, checksum and content signature.
7. Run malware scanning and any approved content-disarm step.
8. Mark evidence clean only after a trusted scanner result; timeout/error remains unavailable.
9. Link evidence to a customer-visible message or restricted internal record through an authorized command.
10. Audit upload, scan, preview, download, rejection, quarantine and deletion.

The customer API does not accept raw storage keys, public URLs, object version IDs, scan status, visibility or classification. The initial requester support API has no attachment endpoint; do not enable this sequence until SUP-DB-005 and the support upload threat model are approved.

### 28.3 Download and preview

- Every download rechecks current case ownership/assignment, command permission, support grant, evidence scan state, retention and legal hold.
- Internal evidence is never exposed to a requester merely because it is linked to the same case.
- A clean customer-submitted file may be returned only through the approved customer-visible evidence policy.
- Use short-lived, single-purpose signed URLs; never persist them in messages, audit metadata, analytics, referrer headers or browser local storage.
- Disable inline rendering of untrusted HTML/SVG and active content. Prefer safe download or isolated preview.
- Record actor, case, evidence ID, grant, purpose, request ID and outcome for sensitive reads without copying file contents into audit logs.

### 28.4 Retention and deletion

- Recheck scoped legal holds immediately before deleting bytes.
- Delete exact object versions; do not assume deleting a key removes versioned objects.
- Persist metadata tombstone and provider deletion result; retry idempotently.
- Restore workflows must replay deletion tombstones and holds before serving restored objects.
- Retention duration is owned by DATA-LIFECYCLE.md and counsel; this document defines no statutory period.

### 28.5 Failure behavior and tests

- Upload timeout/unknown result: inspect object state; do not create a clean evidence row from client progress.
- Scanner unavailable: retain quarantine and retry; never fail open.
- Case closed/reassigned/grant revoked before download: deny the next access.
- Object missing/checksum mismatch: mark unavailable, alert and preserve metadata for investigation.
- Test cross-case evidence IDs, cross-requester access, internal-note attachment, revoked grant, scan timeout, versioned deletion, hold, restore replay and signed-URL leakage.

**Release gate:** evidence upload/download stays disabled until Product, Security, Privacy and Legal approve the file classes, limits, scan workflow, access matrix and retention schedule.
