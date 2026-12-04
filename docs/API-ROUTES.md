# Nestora — API Route Inventory and Access Specification

**Status:** Proposed API route contract for implementation review  
**API base:** /api/v1  
**Application language:** TypeScript strict  
**Runtime validation:** Zod  
**Backend:** Next.js Route Handlers over a modular monolith  
**Authentication:** Custom server-managed sessions  
**Database:** PostgreSQL + Prisma

> This document is the canonical route inventory. It defines HTTP method, path, principal, permission boundary, important request behavior, idempotency, and expected errors. It is not an OpenAPI file or a claim that these routes exist in code. Exact field-level schemas and reusable envelopes live in API-CONTRACTS.md. Routes must invoke application use cases; they must not contain domain workflows or direct Prisma logic.

---

# 1. API design principles

1. All routes are versioned under /api/v1.
2. Use resource-oriented plural nouns and explicit action endpoints for important state transitions.
3. Organization-owned resources are nested under /organizations/{organizationId}.
4. An organizationId in a URL is a workspace selector, never proof of access. The server resolves the authenticated principal, active membership, permission, organization status, and property assignment for every request.
5. Tenant self-service routes use /tenant/me and derive tenant identity from the authenticated user's verified tenant-profile link and tenancy relationship. Never accept tenantProfileId as proof of identity.
6. Platform administration uses /platform and requires an active platform grant, correct platform permission, privileged session/step-up requirements, and audit.
7. Public marketplace routes expose only allow-listed published listing fields.
8. Route handlers authenticate, parse, validate, call an application use case, and serialize a DTO. They do not implement business rules or access Prisma directly.
9. State changes use named commands such as publish, approve, activate, issue, confirm, refund, and suspend. Do not allow generic PATCH status jumps.
10. Every mutation validates input with Zod. TypeScript types do not validate untrusted input.
11. Do not return Prisma models directly. Use explicit request/response DTOs.
12. Financial and retryable commands use Idempotency-Key and server-side request hashing.
13. Versioned mutable resources may use If-Match/ETag or an explicit expectedVersion field to prevent lost updates.
14. Use stable error codes, request IDs, pagination limits, and privacy-safe messages.
15. API contracts must remain usable by a future Expo/React Native client.

# 2. URL, authentication, and request conventions

## 2.1 Resource namespaces

| Namespace | Purpose | Typical principal |
|---|---|---|
| /auth | Registration, verification, login, recovery | Public / authenticated user |
| /me | Current account/profile/session information | Authenticated user |
| /marketplace | Public listings and public discovery | Public / applicant |
| /organizations/{organizationId} | Owner/staff workspace operations | Owner/staff membership |
| /tenant/me | Tenant self-service | Linked tenant user |
| /platform | Platform governance and operations | Platform grant |
| /webhooks | Provider-to-platform callbacks | Verified provider signature |
| /internal | Private operational probes only, if deployed | Infrastructure identity |

## 2.2 Headers

| Header | Use |
|---|---|
| Cookie | Secure HttpOnly server-managed session |
| X-CSRF-Token | Required for cookie-authenticated state-changing requests according to CSRF design |
| Idempotency-Key | Required for payment, refund, invoice issue/generation, ownership transfer, and other retryable financial/state-changing commands |
| If-Match | Optional/required on selected versioned resources for optimistic concurrency |
| X-Request-Id | Optional client correlation value; server validates/limits it or generates a new ID |
| Content-Type | application/json for JSON bodies; multipart/form-data for approved upload endpoints |

Never trust organization, user, tenant, role, permission, payment status, or provider identity headers supplied by a client.

## 2.3 HTTP semantics

- GET: read only; must not perform business mutation.
- POST: create or execute a named command.
- PATCH: partial edit of mutable draft/profile/settings fields only; never arbitrary status changes.
- PUT: replace a complete representation only where the API explicitly defines replacement semantics.
- DELETE: reserved for safe, non-financial, non-historical resources such as an unsent draft or saved-listing relation. Prefer archive/revoke commands for business records.
- 202 Accepted: asynchronous command accepted, not yet completed.
- 204 No Content: successful operation with no response body.
- 409 Conflict: valid request cannot apply to current resource state, version, uniqueness, or concurrency condition.
- 422 Unprocessable Entity: field/business validation failure where the request is syntactically valid.
- 429 Too Many Requests: rate limit.
- 503 Service Unavailable: temporary dependency/infrastructure unavailability where retry may be safe.

---

# 3. Authentication and account routes

| Method | Route | Principal | Purpose / rules |
|---|---|---|---|
| POST | /auth/register | Public | Create pending registration; requires name, email, mobile, password and consent fields; normalize phone to E.164; rate-limit and avoid account enumeration |
| POST | /auth/verify-phone | Public with challenge | Verify registration/phone-change challenge; single-use, unexpired, purpose/destination bound |
| POST | /auth/resend-phone-otp | Public with challenge reference | Resend/rotate challenge under cooldown and send limits; prior code invalidated per policy |
| POST | /auth/verify-email | Public with challenge | Verify email if email verification is enabled/required |
| POST | /auth/resend-email-verification | Authenticated or pending-registration policy | Resend email challenge with cooldown |
| POST | /auth/login | Public | Authenticate using approved identifier and password; generic failure response; rate-limit |
| POST | /auth/logout | Authenticated | Revoke current session; clear cookie |
| POST | /auth/logout-all | Authenticated | Revoke all active sessions; step-up may be required |
| GET | /auth/me | Authenticated | Return minimal user identity, verification flags, and security state |
| POST | /auth/password/forgot | Public | Start reset flow; do not reveal whether account exists |
| POST | /auth/password/reset | Public with reset token | Consume single-use reset token, change password, revoke sessions according to policy |
| POST | /auth/password/change | Authenticated | Verify current credential, set new password, rotate/revoke sessions |
| POST | /auth/phone/change | Authenticated | Start verified phone-change workflow; do not replace verified phone immediately |
| POST | /auth/phone/change/confirm | Authenticated with challenge | Confirm new phone and complete change atomically |
| GET | /me/profile | Authenticated | Read own profile |
| PATCH | /me/profile | Authenticated | Update allow-listed personal fields; cannot update verification flags or roles |
| GET | /me/sessions | Authenticated | List current user's active/recent sessions without exposing tokens |
| DELETE | /me/sessions/{sessionId} | Authenticated | Revoke one session belonging to current user |
| GET | /me/verification-status | Authenticated | Return verification status, never OTP/token values |
| POST | /me/account-closure | Authenticated, step-up | Request closure; check tenancy/financial/legal retention policy |
| DELETE | /me/account-closure | Authenticated | Cancel closure request if policy allows |

Registration creates a pending identity/challenge; successful phone verification moves the account to the active/verified state according to AUTHENTICATION.md. Workspace creation is a separate command.

---

# 4. Public marketplace routes

These routes are public unless marked authenticated. Responses must use a public listing DTO and exclude private owner, tenant, agreement, and workspace fields.

| Method | Route | Principal | Purpose / rules |
|---|---|---|---|
| GET | /marketplace/listings | Public | Search published listings; allow-listed filters, cursor pagination, bounded page size |
| GET | /marketplace/listings/{listingId} | Public | Read one currently public listing; re-check publication/visibility |
| GET | /marketplace/locations/suggestions | Public | Location suggestions; rate-limit and validate query |
| GET | /marketplace/filters | Public | Return supported filter metadata, not private inventory |
| GET | /marketplace/featured-listings | Public | Curated/eligible published listings; ranking policy explicit |
| POST | /marketplace/listings/{listingId}/applications | Public or authenticated per product decision | Submit application; idempotent request; re-check listing eligibility and guest/account policy |
| POST | /marketplace/listings/{listingId}/viewings | Public or authenticated per product decision | Request viewing; re-check listing and applicant contact policy |
| POST | /marketplace/listings/{listingId}/reports | Public/authenticated with abuse controls | Report suspicious/inaccurate listing; moderation workflow, rate-limit |
| GET | /me/saved-listings | Authenticated | List own saved listings |
| POST | /me/saved-listings | Authenticated | Save listing; unique user/listing |
| DELETE | /me/saved-listings/{listingId} | Authenticated | Remove own saved listing |
| GET | /me/applications | Authenticated | List applications associated with verified user identity |
| GET | /me/applications/{applicationId} | Applicant | Read only own application, no internal notes |
| POST | /me/applications/{applicationId}/withdraw | Applicant | Withdraw if current state permits |
| GET | /me/viewings | Authenticated applicant | List own viewing requests |
| POST | /me/viewings/{viewingId}/cancel | Applicant | Cancel own viewing if cancellation policy allows |

Search results are not authorization. An application or viewing command must revalidate the listing and unit in the database at command time. A saved listing does not reserve a unit.

---

# 5. Organization and workspace routes

Organization IDs are explicit in the route, but every route must verify membership and permissions. Owner transfer is a named, high-risk workflow.

| Method | Route | Required permission | Purpose / rules |
|---|---|---|---|
| POST | /organizations | Verified user | Create workspace with primary owner membership atomically |
| GET | /organizations | Authenticated user | List only organizations where caller has active membership |
| GET | /organizations/{organizationId} | organization.read | Read workspace details |
| PATCH | /organizations/{organizationId} | organization.settings.update | Update allow-listed workspace profile, timezone/currency constraints |
| POST | /organizations/{organizationId}/suspend-request | Primary owner / policy | Request suspension or closure according to platform policy |
| POST | /organizations/{organizationId}/closure-request | Primary owner, step-up | Request controlled closure; reject while blockers remain |
| GET | /organizations/{organizationId}/members | member.read | List members, role summaries, and status |
| POST | /organizations/{organizationId}/invitations | member.invite | Invite staff; intended role must be within grantable permissions |
| GET | /organizations/{organizationId}/invitations | member.invitation.read | List pending/history |
| POST | /organizations/{organizationId}/invitations/{invitationId}/resend | member.invite | Rotate token; invalidate old token |
| POST | /organizations/{organizationId}/invitations/{invitationId}/revoke | member.invite | Revoke pending invitation |
| POST | /invitations/{invitationToken}/accept | Intended recipient | Accept invitation after identity/recipient verification |
| POST | /organizations/{organizationId}/members/{memberId}/suspend | member.suspend | Suspend member; cannot suspend sole primary owner |
| POST | /organizations/{organizationId}/members/{memberId}/reinstate | member.manage | Reinstate if policy allows |
| POST | /organizations/{organizationId}/members/{memberId}/revoke | member.remove | Revoke membership and assignments; preserve history |
| GET | /organizations/{organizationId}/members/{memberId}/roles | role.read | Read assigned roles |
| PUT | /organizations/{organizationId}/members/{memberId}/roles | role.assign | Replace active role bundle under grant ceiling |
| GET | /organizations/{organizationId}/roles | role.read | List system and permitted custom roles |
| POST | /organizations/{organizationId}/roles | role.manage | Create custom role if supported |
| PATCH | /organizations/{organizationId}/roles/{roleId} | role.manage | Edit custom role only; system roles protected |
| DELETE | /organizations/{organizationId}/roles/{roleId} | role.manage | Delete unused custom role or archive; reject if assigned |
| GET | /organizations/{organizationId}/permissions | role.read | Return grantable organization permission catalogue |
| GET | /organizations/{organizationId}/members/{memberId}/property-assignments | property.assignment.read | List property scope |
| PUT | /organizations/{organizationId}/members/{memberId}/property-assignments | property.assignment.manage | Replace active assignments after validation |
| POST | /organizations/{organizationId}/ownership-transfers | organization.owner.transfer | Initiate transfer, step-up and audit |
| GET | /organizations/{organizationId}/ownership-transfers/{transferId} | organization.owner.transfer | Read transfer status |
| POST | /organizations/{organizationId}/ownership-transfers/{transferId}/accept | Proposed owner | Accept transfer |
| POST | /organizations/{organizationId}/ownership-transfers/{transferId}/approve | Current owner / required approver | Complete required approval step |
| POST | /organizations/{organizationId}/ownership-transfers/{transferId}/cancel | Current owner / policy | Cancel before completion |
| GET | /organizations/{organizationId}/audit-logs | audit.read | Filtered audit records; no secrets |
| GET | /organizations/{organizationId}/settings | organization.settings.read | Read workspace settings |
| PATCH | /organizations/{organizationId}/settings | organization.settings.update | Update supported settings; protected settings need step-up |

The server must prevent a user from granting permissions they do not possess or promoting staff to owner/platform roles.

---

# 6. Property, building, floor, and rental-unit routes

All routes require organization membership, the relevant property permission, and property assignment where applicable.

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/properties | property.read | Cursor-paginated property list |
| POST | /organizations/{organizationId}/properties | property.create | Create property |
| GET | /organizations/{organizationId}/properties/{propertyId} | property.read | Read scoped property |
| PATCH | /organizations/{organizationId}/properties/{propertyId} | property.update | Update mutable property fields with version check |
| POST | /organizations/{organizationId}/properties/{propertyId}/archive | property.archive | Archive without deleting history |
| POST | /organizations/{organizationId}/properties/{propertyId}/restore | property.restore | Restore after uniqueness/occupancy checks |
| GET | /organizations/{organizationId}/properties/{propertyId}/buildings | property.read | List buildings |
| POST | /organizations/{organizationId}/properties/{propertyId}/buildings | property.update | Create optional building |
| PATCH | /organizations/{organizationId}/properties/{propertyId}/buildings/{buildingId} | property.update | Update building |
| GET | /organizations/{organizationId}/properties/{propertyId}/floors | property.read | List floors |
| POST | /organizations/{organizationId}/properties/{propertyId}/buildings/{buildingId}/floors | property.update | Create floor under correct building/property |
| PATCH | /organizations/{organizationId}/properties/{propertyId}/floors/{floorId} | property.update | Update floor |
| GET | /organizations/{organizationId}/properties/{propertyId}/units | unit.read | List units with separate occupancy/availability read models |
| POST | /organizations/{organizationId}/properties/{propertyId}/units | unit.create | Create rental unit |
| GET | /organizations/{organizationId}/units/{unitId} | unit.read | Read one unit in organization/property scope |
| PATCH | /organizations/{organizationId}/units/{unitId} | unit.update | Edit safe inventory fields; version-aware |
| POST | /organizations/{organizationId}/units/{unitId}/archive | unit.archive | Archive; reject destructive removal where history exists |
| POST | /organizations/{organizationId}/units/{unitId}/restore | unit.restore | Restore after eligibility check |
| POST | /organizations/{organizationId}/units/{unitId}/availability | unit.availability.manage | Explicit operational availability action; occupancy remains tenancy-derived |
| GET | /organizations/{organizationId}/amenities | amenity.read | Read global and workspace catalogue allowed to caller |
| POST | /organizations/{organizationId}/amenities | amenity.manage | Create workspace amenity if supported |
| PUT | /organizations/{organizationId}/properties/{propertyId}/amenities | property.update | Replace property amenity associations |
| PUT | /organizations/{organizationId}/units/{unitId}/amenities | unit.update | Replace unit amenity associations |
| POST | /organizations/{organizationId}/properties/{propertyId}/media/upload-intents | property.media.upload | Create private upload intent |
| POST | /organizations/{organizationId}/units/{unitId}/media/upload-intents | unit.media.upload | Create unit upload intent |
| POST | /organizations/{organizationId}/media/{mediaId}/complete | media.upload.complete | Verify upload metadata/object exists and attach |
| DELETE | /organizations/{organizationId}/media/{mediaId} | media.delete | Detach/archive media; protect documents referenced by agreements/financial records |

Upload-intent endpoints must validate declared size/type and generate constrained storage instructions. Completion must verify actual object metadata. Do not accept arbitrary external storage URLs.

---

# 7. Owner-managed marketplace routes

These routes manage the organization's listings independently from public marketplace routes.

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/listings | listing.read | List organization's listings |
| POST | /organizations/{organizationId}/units/{unitId}/listings | listing.create | Create draft listing from existing unit |
| GET | /organizations/{organizationId}/listings/{listingId} | listing.read | Read listing and internal metadata |
| PATCH | /organizations/{organizationId}/listings/{listingId} | listing.update | Edit draft/allowed mutable fields |
| POST | /organizations/{organizationId}/listings/{listingId}/publish | listing.publish | Revalidate unit eligibility and publish |
| POST | /organizations/{organizationId}/listings/{listingId}/pause | listing.pause | Pause with reason |
| POST | /organizations/{organizationId}/listings/{listingId}/unpublish | listing.unpublish | Stop public discovery, preserve history |
| POST | /organizations/{organizationId}/listings/{listingId}/republish | listing.publish | Revalidate availability and publish |
| POST | /organizations/{organizationId}/listings/{listingId}/archive | listing.archive | Archive listing without deleting unit |
| PUT | /organizations/{organizationId}/listings/{listingId}/media | listing.media.manage | Set ordered public listing media |
| GET | /organizations/{organizationId}/applications | application.read | List applications within permission/property scope |
| GET | /organizations/{organizationId}/applications/{applicationId} | application.read | Read staff view with internal notes only for authorized staff |
| POST | /organizations/{organizationId}/applications/{applicationId}/start-review | application.review | Move submitted to under review |
| POST | /organizations/{organizationId}/applications/{applicationId}/request-information | application.review | Ask for more information; record requested fields/deadline |
| POST | /organizations/{organizationId}/applications/{applicationId}/approve | application.approve | Approve only; does not activate tenancy |
| POST | /organizations/{organizationId}/applications/{applicationId}/reject | application.review | Reject with controlled reason |
| POST | /organizations/{organizationId}/applications/{applicationId}/convert-to-tenant | tenant.create | Explicitly create/link tenant and initiate tenancy draft |
| POST | /organizations/{organizationId}/applications/{applicationId}/notes | application.note | Create staff-only internal note |
| GET | /organizations/{organizationId}/viewings | viewing.read | List viewings |
| GET | /organizations/{organizationId}/viewings/{viewingId} | viewing.read | Read viewing |
| POST | /organizations/{organizationId}/viewings/{viewingId}/propose | viewing.manage | Propose a time |
| POST | /organizations/{organizationId}/viewings/{viewingId}/confirm | viewing.confirm | Confirm only after schedule conflict checks |
| POST | /organizations/{organizationId}/viewings/{viewingId}/complete | viewing.manage | Record completion |
| POST | /organizations/{organizationId}/viewings/{viewingId}/decline | viewing.manage | Decline with reason |
| POST | /organizations/{organizationId}/viewings/{viewingId}/cancel | viewing.manage | Cancel with actor/reason |

Approval does not reserve a unit unless an explicit reservation feature is approved. Conversion to tenancy is a separate controlled workflow.

---

# 8. Tenant profile and tenancy management routes

## 8.1 Owner/staff tenant management

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/tenants | tenant.read | Search/list tenant profiles; minimize PII in list DTO |
| POST | /organizations/{organizationId}/tenants | tenant.create | Direct tenant profile creation |
| GET | /organizations/{organizationId}/tenants/{tenantId} | tenant.read | Read scoped profile |
| PATCH | /organizations/{organizationId}/tenants/{tenantId} | tenant.update | Update allowed profile fields; verified contact workflow required |
| POST | /organizations/{organizationId}/tenants/{tenantId}/invite | tenant.invite | Invite tenant to claim/link account |
| POST | /organizations/{organizationId}/tenants/{tenantId}/documents/upload-intents | tenant.document.upload | Create private document upload intent |
| POST | /organizations/{organizationId}/tenants/{tenantId}/documents/{documentId}/verify | tenant.document.verify | Verify document with actor/audit |
| GET | /organizations/{organizationId}/tenants/{tenantId}/documents | tenant.document.read | List metadata; file download remains separately authorized |
| GET | /organizations/{organizationId}/tenants/{tenantId}/documents/{documentId}/download | tenant.document.read | Short-lived signed URL after resource authorization |
| POST | /organizations/{organizationId}/tenants/{tenantId}/archive | tenant.archive | Archive profile only if history/relationship policy permits |

## 8.2 Tenancy lifecycle

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/tenancies | tenancy.read | List with date/status/unit/tenant filters |
| POST | /organizations/{organizationId}/tenancies | tenancy.create | Create draft tenancy; direct onboarding supported |
| GET | /organizations/{organizationId}/tenancies/{tenancyId} | tenancy.read | Read full authorized tenancy summary |
| PATCH | /organizations/{organizationId}/tenancies/{tenancyId} | tenancy.update | Edit draft only or permitted pre-activation fields |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/submit | tenancy.submit | Submit draft for approval |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/request-changes | tenancy.approve | Return pending tenancy to draft with reason |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/approve | tenancy.approve | Record approval; activation may still require other guards |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/activate | tenancy.activate | Activate only after all guards and overlap constraint pass |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/move-in | tenancy.move_in | Record actual move-in event/date |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/notice | tenancy.notice | Record authorized notice and effective date |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/cancel-notice | tenancy.notice | Cancel notice only if policy/state allows |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/move-out | tenancy.move_out | End occupancy and trigger final billing/deposit workflow |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/terminate | tenancy.terminate | Controlled early termination with reason/financial policy |
| GET | /organizations/{organizationId}/tenancies/{tenancyId}/occupants | tenancy.read | List occupants |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/occupants | tenancy.occupant.manage | Add occupant with effective date |
| PATCH | /organizations/{organizationId}/tenancies/{tenancyId}/occupants/{occupantId} | tenancy.occupant.manage | Update allowed occupant relationship fields |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/occupants/{occupantId}/end | tenancy.occupant.manage | End occupant relationship without deleting history |
| GET | /organizations/{organizationId}/tenancies/{tenancyId}/history | tenancy.read | Read state/occupancy history |

## 8.3 Agreements

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/tenancies/{tenancyId}/agreements | agreement.read | List agreement records and versions |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/agreements | agreement.create | Create draft agreement |
| GET | /organizations/{organizationId}/agreements/{agreementId} | agreement.read | Read agreement metadata |
| POST | /organizations/{organizationId}/agreements/{agreementId}/versions | agreement.version.create | Add new immutable version |
| POST | /organizations/{organizationId}/agreements/{agreementId}/issue | agreement.issue | Issue version for signature |
| POST | /organizations/{organizationId}/agreements/{agreementId}/record-signature | agreement.signature.record | Record approved signing evidence/provider reference |
| POST | /organizations/{organizationId}/agreements/{agreementId}/execute | agreement.execute | Execute only when required signatures/evidence pass |
| POST | /organizations/{organizationId}/agreements/{agreementId}/void | agreement.void | Void only when allowed, with reason |
| GET | /organizations/{organizationId}/agreements/{agreementId}/versions/{versionId}/download | agreement.read | Signed URL after authorization |

Executed versions are immutable. Uploading a file is not equivalent to execution.

---

# 9. Rent schedules, invoices, and credit notes

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/tenancies/{tenancyId}/rent-schedules | rent_schedule.read | List schedules and effective versions |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/rent-schedules | rent_schedule.create | Create draft schedule |
| GET | /organizations/{organizationId}/rent-schedules/{scheduleId} | rent_schedule.read | Read schedule |
| PATCH | /organizations/{organizationId}/rent-schedules/{scheduleId} | rent_schedule.update | Edit draft only |
| POST | /organizations/{organizationId}/rent-schedules/{scheduleId}/versions | rent_schedule.version.create | Create effective-dated version |
| POST | /organizations/{organizationId}/rent-schedules/{scheduleId}/activate | rent_schedule.activate | Activate version after overlap/effective-date validation |
| POST | /organizations/{organizationId}/rent-schedules/{scheduleId}/end | rent_schedule.end | End schedule under tenancy/billing policy |
| GET | /organizations/{organizationId}/invoices | invoice.read | List invoices, balances and filters |
| POST | /organizations/{organizationId}/invoices/drafts | invoice.create | Create permitted draft/manual invoice |
| GET | /organizations/{organizationId}/invoices/{invoiceId} | invoice.read | Read invoice and derived balance |
| PATCH | /organizations/{organizationId}/invoices/{invoiceId} | invoice.update | Edit draft only; issued invoice immutable |
| POST | /organizations/{organizationId}/invoices/{invoiceId}/issue | invoice.issue | Issue/freeze invoice with idempotency key |
| POST | /organizations/{organizationId}/invoices/{invoiceId}/void | invoice.void | Void under approved policy; never delete |
| POST | /organizations/{organizationId}/invoices/{invoiceId}/credit-notes | invoice.credit | Create credit note/adjustment against issued invoice |
| GET | /organizations/{organizationId}/credit-notes/{creditNoteId} | invoice.read | Read credit note |
| POST | /organizations/{organizationId}/credit-notes/{creditNoteId}/issue | invoice.credit | Issue approved credit note |
| GET | /organizations/{organizationId}/billing-runs | billing.run.read | Read recurring billing job history |
| POST | /organizations/{organizationId}/billing-runs/preview | billing.run.preview | Preview eligible tenancy periods; no mutation |
| POST | /organizations/{organizationId}/billing-runs | billing.run.execute | Restricted/manual billing run; idempotency and server-computed period |
| GET | /organizations/{organizationId}/invoices/{invoiceId}/download | invoice.read | Generate/return authorized PDF |
| POST | /organizations/{organizationId}/invoices/{invoiceId}/send | invoice.notify | Queue delivery; response indicates queued, not delivered |

Recurring invoice generation normally runs through the worker scheduler. Manual run endpoints must be tightly permissioned and idempotent; callers cannot choose arbitrary organization or tenancy scope.

Overdue and outstanding balance should be derived from due date and valid allocations/credits, or returned from a reconcilable projection.

---

# 10. Payments, allocations, refunds, and reconciliation

## 10.1 Online payment

| Method | Route | Principal/permission | Purpose / rules |
|---|---|---|---|
| POST | /tenant/me/invoices/{invoiceId}/payment-attempts | Tenant | Create payment attempt for own invoice; amount/currency recomputed by server |
| GET | /tenant/me/payment-attempts/{attemptId} | Tenant | Read own attempt status; unknown outcome must remain visible |
| POST | /tenant/me/payment-attempts/{attemptId}/refresh-status | Tenant with rate limit | Request safe provider status refresh; do not create another charge |
| POST | /organizations/{organizationId}/payments/payment-attempts | payment.initiate | Staff-initiated attempt only if product supports it |
| GET | /organizations/{organizationId}/payments | payment.read | Search payment records |
| GET | /organizations/{organizationId}/payments/{paymentId} | payment.read | Read payment, allocations and settlement state |
| GET | /organizations/{organizationId}/payment-attempts/{attemptId} | payment.read | Read provider attempt metadata, safe errors only |
| POST | /webhooks/razorpay | Provider signature | Verify raw body/signature, persist inbox, acknowledge safely; no user session |
| POST | /organizations/{organizationId}/payments/{paymentId}/allocations | payment.allocate | Allocate confirmed payment to eligible invoice(s); idempotency and concurrency protection |
| POST | /organizations/{organizationId}/payments/{paymentId}/allocations/{allocationId}/reverse | payment.allocate.reverse | Correct an allocation through reversal, never delete history |

The tenant cannot supply a successful status. The server creates the provider order, validates exact amount/currency/reference, verifies provider evidence and processes webhook/status data idempotently.

## 10.2 Offline payment submission

ADR-020 selects a separate pending submission aggregate. A pending record is not a `payments` row.

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| POST | /organizations/{organizationId}/offline-payment-submissions | payment.record_offline | Record owner-direct cash/bank/UPI submission; server derives submitter and scope |
| GET | /organizations/{organizationId}/offline-payment-submissions | payment.read | List submissions with property scope and status filters |
| GET | /organizations/{organizationId}/offline-payment-submissions/{submissionId} | payment.read | Read submission, verification and safe evidence metadata |
| POST | /organizations/{organizationId}/offline-payment-submissions/{submissionId}/confirm | payment.confirm | Verify policy/evidence and atomically create one confirmed payment and approved financial effects |
| POST | /organizations/{organizationId}/offline-payment-submissions/{submissionId}/reject | payment.confirm | Reject pending submission with reason; no payment/financial effect |
| GET | /organizations/{organizationId}/payments/{paymentId} | payment.read | Read canonical confirmed payment and linked submission provenance |
| POST | /organizations/{organizationId}/payments/{paymentId}/reverse | payment.reverse | Reverse confirmed payment with reason and balancing journal |

All mutations require idempotency. Submitter cannot self-confirm under default policy. Owner exception, thresholds, evidence and cash custody remain approved-policy gates. Client cannot supply actor, organization, status, confirmed flag, receipt or journal fields.

Manual bank/UPI records are owner-direct collection unless independent provider evidence proves a Nestora gateway capture. A payer screenshot or typed reference alone is not proof of receiving-account credit.

## 10.3 Refunds

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| POST | /organizations/{organizationId}/payments/{paymentId}/refunds | refund.request | Request full/partial refund; remaining refundable amount checked transactionally |
| GET | /organizations/{organizationId}/refunds | refund.read | List refunds |
| GET | /organizations/{organizationId}/refunds/{refundId} | refund.read | Read refund status |
| POST | /organizations/{organizationId}/refunds/{refundId}/approve | refund.approve | Approve within role/threshold policy |
| POST | /organizations/{organizationId}/refunds/{refundId}/reject | refund.approve | Reject with reason |
| POST | /organizations/{organizationId}/refunds/{refundId}/retry-status | refund.read | Reconcile same provider refund identity; not a blind second refund |
| POST | /organizations/{organizationId}/refunds/{refundId}/cancel | refund.cancel | Cancel only before provider submission when allowed |

Refund creation/submission must be idempotent. A timeout returns a pending/unknown outcome and triggers provider lookup/reconciliation. Never delete the original captured payment.

## 10.4 Settlements and reconciliation

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/gateway-settlements | reconciliation.read | List settlement batches/status |
| GET | /organizations/{organizationId}/gateway-settlements/{settlementId} | reconciliation.read | Read settlement and items |
| POST | /organizations/{organizationId}/reconciliations | reconciliation.create | Start/import approved reconciliation batch |
| GET | /organizations/{organizationId}/reconciliations/{batchId} | reconciliation.read | Read matches and exceptions |
| POST | /organizations/{organizationId}/reconciliations/{batchId}/resolve-items/{itemId} | reconciliation.resolve | Resolve an exception with reason/evidence |
| POST | /organizations/{organizationId}/reconciliations/{batchId}/close | reconciliation.close | Close only when required exceptions are resolved/accepted |

Do not expose raw provider secrets or full raw webhook payloads in normal organization endpoints. Finance roles see normalized references and safe diagnostics.

---

# 11. Security deposits

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/tenancies/{tenancyId}/security-deposits | deposit.read | List deposits for tenancy |
| POST | /organizations/{organizationId}/tenancies/{tenancyId}/security-deposits | deposit.manage | Create expected deposit obligation |
| GET | /organizations/{organizationId}/security-deposits/{depositId} | deposit.read | Read deposit position and transaction history |
| POST | /organizations/{organizationId}/security-deposits/{depositId}/receipts | deposit.receive | Record confirmed deposit receipt |
| POST | /organizations/{organizationId}/security-deposits/{depositId}/deductions | deposit.deduct | Request/approve deduction with reason/evidence |
| POST | /organizations/{organizationId}/security-deposits/{depositId}/refunds | deposit.refund | Record/initiate full or partial refund |
| GET | /organizations/{organizationId}/security-deposits/{depositId}/statement | deposit.read | Return receipts/deductions/refunds and held balance |

Deposit operations are separate from rent invoice payment allocation. Enforce held-balance limits transactionally.

---

# 12. Expenses and maintenance

## 12.1 Expenses

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/expense-categories | expense.read | List categories |
| POST | /organizations/{organizationId}/expense-categories | expense.category.manage | Create category |
| PATCH | /organizations/{organizationId}/expense-categories/{categoryId} | expense.category.manage | Update/disable category |
| GET | /organizations/{organizationId}/expenses | expense.read | List expenses with property/date/category filters |
| POST | /organizations/{organizationId}/expenses | expense.create | Create draft/submitted expense |
| GET | /organizations/{organizationId}/expenses/{expenseId} | expense.read | Read expense and attachments |
| PATCH | /organizations/{organizationId}/expenses/{expenseId} | expense.update | Edit allowed draft fields |
| POST | /organizations/{organizationId}/expenses/{expenseId}/submit | expense.submit | Submit for approval if policy requires |
| POST | /organizations/{organizationId}/expenses/{expenseId}/approve | expense.approve | Approve with role/threshold check |
| POST | /organizations/{organizationId}/expenses/{expenseId}/reject | expense.approve | Reject with reason |
| POST | /organizations/{organizationId}/expenses/{expenseId}/mark-paid | expense.mark_paid | Record payment event/reference |
| POST | /organizations/{organizationId}/expenses/{expenseId}/reverse | expense.reverse | Reverse posted expense with audit/accounting effect |

## 12.2 Maintenance

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/maintenance-requests | maintenance.read | List by property/unit/status/priority |
| GET | /organizations/{organizationId}/maintenance-requests/{requestId} | maintenance.read | Read request and permitted comments |
| POST | /organizations/{organizationId}/maintenance-requests | maintenance.create | Staff-created request |
| POST | /tenant/me/maintenance-requests | Tenant | Tenant request linked to own authorized tenancy/unit |
| PATCH | /organizations/{organizationId}/maintenance-requests/{requestId} | maintenance.update | Edit mutable fields only |
| POST | /organizations/{organizationId}/maintenance-requests/{requestId}/assign | maintenance.assign | Assign active staff with property access |
| POST | /organizations/{organizationId}/maintenance-requests/{requestId}/start | maintenance.update | Start work |
| POST | /organizations/{organizationId}/maintenance-requests/{requestId}/block | maintenance.update | Record blocker |
| POST | /organizations/{organizationId}/maintenance-requests/{requestId}/resolve | maintenance.resolve | Resolve work with notes/evidence |
| POST | /organizations/{organizationId}/maintenance-requests/{requestId}/close | maintenance.close | Close under policy |
| POST | /organizations/{organizationId}/maintenance-requests/{requestId}/reopen | maintenance.reopen | Reopen with reason/policy |
| POST | /organizations/{organizationId}/maintenance-requests/{requestId}/comments | maintenance.comment | Add comment with visibility rules |
| POST | /tenant/me/maintenance-requests/{requestId}/comments | Tenant | Add tenant-visible comment to own request |
| POST | /organizations/{organizationId}/maintenance-requests/{requestId}/attachments/upload-intents | maintenance.attachment.upload | Create private attachment upload intent |

Tenant DTOs must never include staff-only notes, internal cost commentary, or another tenant's details.

---

# 13. Tenant self-service routes

Every route derives tenant identity from the authenticated user and active verified tenant-profile relationship. The client does not choose a tenantProfileId or tenancyId to gain access.

| Method | Route | Purpose / rules |
|---|---|---|
| GET | /tenant/me/overview | Own current tenancy summaries, upcoming dues and notices |
| GET | /tenant/me/tenancies | Own current/historical tenancies allowed by retention policy |
| GET | /tenant/me/tenancies/{tenancyId} | Verify tenancy belongs to linked profile |
| GET | /tenant/me/agreements | Own authorized agreement list |
| GET | /tenant/me/agreements/{agreementId}/download | Authorized signed URL |
| GET | /tenant/me/invoices | Own invoices with derived balances |
| GET | /tenant/me/invoices/{invoiceId} | Own invoice detail |
| GET | /tenant/me/invoices/{invoiceId}/download | Authorized invoice PDF |
| GET | /tenant/me/payments | Own confirmed/pending payment history |
| GET | /tenant/me/payments/{paymentId} | Own payment detail and receipt |
| GET | /tenant/me/payments/{paymentId}/receipt | Generate/download receipt if available |
| GET | /tenant/me/security-deposits | Own disclosed deposit summary |
| GET | /tenant/me/security-deposits/{depositId}/statement | Own disclosed deposit statement |
| GET | /tenant/me/maintenance-requests | Own tenancy-linked requests |
| GET | /tenant/me/maintenance-requests/{requestId} | Own request detail; no staff-only notes |
| GET | /tenant/me/notifications | Own notifications |
| GET | /tenant/me/notifications/stream | Own notification SSE stream; session-derived recipient; emits invalidation signals only |
| POST | /tenant/me/notifications/{notificationId}/read | Mark own notification read |
| POST | /tenant/me/notifications/read-all | Mark own notifications read |
| GET | /tenant/me/profile | Own tenant-linked profile |
| PATCH | /tenant/me/profile | Update allowed fields; verified contact change uses auth workflow |

The server must verify every requested resource is connected to the authenticated tenant identity. A tenancy ID in the URL is a selector, not authority.

---

# 14. Notifications and document delivery

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/notifications | notification.read | Organization notifications for authorized user |
| GET | /organizations/{organizationId}/notifications/stream | notification.read | Authorized organization notification SSE stream; emits invalidation signals only |
| GET | /organizations/{organizationId}/notification-preferences | notification.preference.read | Read workspace/user notification preferences |
| PATCH | /organizations/{organizationId}/notification-preferences | notification.preference.update | Update allowed preferences |
| POST | /organizations/{organizationId}/notifications/{notificationId}/retry | notification.retry | Restricted operational retry; deduplication preserved |
| GET | /organizations/{organizationId}/documents/{documentId}/download | document.read | Resolve document ownership and issue short-lived signed URL |

Notification stream routes return `text/event-stream`, not the standard JSON response envelope. They use the authenticated same-origin session, derive the recipient server-side, and authorize the organization scope before opening the stream. Events carry generic invalidation signals only; clients fetch notification data through the normal scoped list/unread endpoints. The stream does not create or mutate notification state and must be treated as a GET-safe, bounded connection that reconnects and resynchronizes after disconnect.

Sensitive document downloads must use resource-specific authorization and audit. Do not create a general public download route.

---

# 15. Reporting and export routes

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/reports/overview | report.read | Dashboard aggregates with documented metric definitions |
| GET | /organizations/{organizationId}/reports/occupancy | report.occupancy.read | Occupancy by property/unit/date |
| GET | /organizations/{organizationId}/reports/collections | report.financial.read | Collections by received date/source/status |
| GET | /organizations/{organizationId}/reports/outstanding-invoices | report.financial.read | Outstanding/overdue by due date and balance |
| GET | /organizations/{organizationId}/reports/expenses | report.expense.read | Expense by incurred/paid date and category |
| GET | /organizations/{organizationId}/reports/maintenance | report.operations.read | Maintenance status/age/SLA |
| GET | /organizations/{organizationId}/reports/deposits | report.financial.read | Held, deducted, and refunded deposits |
| POST | /organizations/{organizationId}/exports | export.create | Create async export with explicit scope and format |
| GET | /organizations/{organizationId}/exports/{exportId} | export.read | Read export status |
| GET | /organizations/{organizationId}/exports/{exportId}/download | export.download | Short-lived authorized download URL |

Export jobs must use the caller's current authorization scope at execution time or persist a reviewed, minimal authorization snapshot. A later revoked user must not automatically retain broader download access.

Financial reports must label invoice issue date, due date, payment received date, and gateway settlement date distinctly.

---

# 16. Platform administration routes

All routes require active platform role grants and platform-specific permissions. High-risk commands require MFA/step-up authentication, reason, audit event, and sometimes second approval.

| Method | Route | Permission / role | Purpose / rules |
|---|---|---|---|
| GET | /platform/me | Active platform grant | Read own platform role/permissions |
| GET | /platform/organizations | platform.organization.read | Search organizations with minimized PII |
| GET | /platform/organizations/{organizationId} | platform.organization.read | Read platform-level organization status/metadata |
| POST | /platform/organizations/{organizationId}/suspend | platform.organization.suspend | Suspend with reason; preserve all financial/tenancy history |
| POST | /platform/organizations/{organizationId}/reinstate | platform.organization.reinstate | Reinstate after review |
| POST | /platform/organizations/{organizationId}/close | platform.organization.close | Controlled closure after blockers/retention checks |
| GET | /platform/users | platform.user.read | Search users with safe fields |
| GET | /platform/users/{userId} | platform.user.read | Read account/security status; sensitive data minimized |
| POST | /platform/users/{userId}/suspend | platform.user.suspend | Suspend account; revoke/deny sessions |
| POST | /platform/users/{userId}/reinstate | platform.user.reinstate | Reinstate with audit |
| GET | /platform/admin-grants | platform.admin_grant.read | List admin grants |
| POST | /platform/admin-grants | platform.admin_grant.create | Grant platform role under separation-of-duties policy |
| POST | /platform/admin-grants/{grantId}/suspend | platform.admin_grant.manage | Suspend privileged grant |
| POST | /platform/admin-grants/{grantId}/revoke | platform.admin_grant.manage | Revoke grant and invalidate privilege |
| GET | /platform/permissions | platform.permission.read | List platform permission catalogue |
| GET | /platform/listing-reports | platform.moderation.read | List reported listings |
| GET | /platform/listing-reports/{reportId} | platform.moderation.read | Read report and moderation context |
| POST | /platform/listings/{listingId}/moderation-actions | platform.moderation.act | Pause/hide/restrict listing with reason/scope/expiry |
| POST | /platform/moderation-actions/{actionId}/resolve | platform.moderation.resolve | Resolve moderation action |
| GET | /platform/support-tickets | platform.support.read | List assigned/authorized cases |
| GET | /platform/support-tickets/{ticketId} | platform.support.read | Read case and its customer-visible messages; internal notes are returned only in an explicitly staff-scoped projection |
| GET | /platform/support-tickets/{ticketId}/messages | platform.support.read | Read customer-visible conversation for an assigned/authorized case |
| POST | /platform/support-tickets/{ticketId}/messages | platform.support.reply | Send a customer-visible reply; assignment and case state are rechecked |
| POST | /platform/support-tickets/{ticketId}/internal-notes | platform.support.note | Add an internal-only note; never included in customer DTOs |
| POST | /platform/support-tickets/{ticketId}/resolve | platform.support.resolve | Resolve case with outcome and source-record references; does not close linked specialist workflows |
| POST | /platform/support-tickets/{ticketId}/reopen | platform.support.reopen | Reopen a resolved case under approved policy |
| POST | /platform/support-tickets/{ticketId}/assign | platform.support.assign | Assign case |
| POST | /platform/support-tickets/{ticketId}/access-requests | platform.support.access_request | Request narrow, time-bound support access if enabled |
| POST | /platform/support-access-grants/{grantId}/revoke | platform.support.access_revoke | Revoke support access |
| GET | /platform/audit-logs | platform.audit.read | Query platform audit trail |
| GET | /platform/subscription-plans | platform.subscription.read | List platform SaaS plans |
| POST | /platform/subscription-plans | platform.subscription.manage | Create plan/version |
| PATCH | /platform/subscription-plans/{planId} | platform.subscription.manage | Update future plan configuration; preserve subscribed historical price/terms |
| GET | /platform/subscriptions | platform.subscription.read | Search organization subscriptions |
| POST | /platform/subscriptions/{subscriptionId}/adjust | platform.subscription.adjust | Audited support/finance adjustment under policy |

### 16.1 Authenticated customer support self-service — separate /me security boundary

These routes do **not** require a platform grant or organization staff permission. They require an active authenticated user session and enforce requester ownership on every query. The case requester is derived from the session; a client-supplied requester/user ID is ignored/rejected.

| Method | Route | Permission / scope | Purpose / rules |
|---|---|---|---|
| GET | /me/support-cases | Authenticated user; requester-owned | List only cases where requester_user_id is the current user; stable pagination; no internal queue/assignee or statutory-only metadata |
| POST | /me/support-cases | Authenticated user; requester-owned | Create one support case; server derives requester, initial priority and status; Idempotency-Key required |
| GET | /me/support-cases/{caseId} | Authenticated user; requester-owned | Read own case summary and safe customer-visible fields |
| GET | /me/support-cases/{caseId}/messages | Authenticated user; requester-owned | Read only customer-visible messages; internal notes and staff-only evidence are never serialized |
| POST | /me/support-cases/{caseId}/messages | Authenticated user; requester-owned | Add a customer-visible reply; Idempotency-Key required; server controls status transition |
| POST | /me/support-cases/{caseId}/reopen | Authenticated user; requester-owned | Request reopen only from `resolved` and only within approved reopen policy; `closed` is terminal for customer actions |

Request context may include an organization/resource selector to help route the case. It is not authority: the server must verify current membership or verified tenant/applicant relationship and the exact referenced resource before persisting a link. A case remains visible only to its requester in this initial contract; organization-wide sharing, proxy/representative access and additional participants require an approved participant model (CS-DEC-014) and corresponding schema/API changes.

**Not included in this contract:** anonymous/public contact submission, email ingestion, phone/callback intake, guest applicant case access, public grievance registration, customer attachments, and customer access to linked business records. These remain disabled/unavailable until their channel-specific Product, Legal, Security and Operations decisions are approved and the relevant implementation gates pass. The support case/message/evidence persistence design is documented in `SUPPORT-DATA-MODEL-AND-DB-CONSTRAINTS.md`; AUD-004 remains open for design approval, actual Prisma/SQL migration, backfill, tests and release evidence. Do not add an unversioned public route or accept uploads directly to a case.

A Platform Admin cannot promote themselves to Super Admin. Support access is disabled by default until the separate governance specification approves the exact model. Do not expose a generic impersonate endpoint.

---

# 17. SaaS subscription routes for organization owners

| Method | Route | Permission | Purpose / rules |
|---|---|---|---|
| GET | /organizations/{organizationId}/subscription | subscription.read | Read current plan, entitlement and renewal state |
| GET | /organizations/{organizationId}/subscription/plans | subscription.read | List eligible plans |
| POST | /organizations/{organizationId}/subscription/checkout | subscription.manage | Start Nestora subscription checkout, separate from rent collection |
| POST | /organizations/{organizationId}/subscription/change-plan | subscription.manage | Schedule upgrade/downgrade under plan policy |
| POST | /organizations/{organizationId}/subscription/cancel | subscription.manage | Request cancellation; effective date explicit |
| POST | /organizations/{organizationId}/subscription/reactivate | subscription.manage | Reactivate if state/policy allows |
| GET | /organizations/{organizationId}/subscription/invoices | subscription.invoice.read | List Nestora subscription invoices |
| GET | /organizations/{organizationId}/subscription/invoices/{invoiceId} | subscription.invoice.read | Read subscription invoice |
| GET | /organizations/{organizationId}/subscription/payments | subscription.payment.read | Read subscription payment history |

Subscription payments must not use the tenant rent payment ledger or invoice identifiers.

---

# 18. Webhooks and internal operational endpoints

## 18.1 Provider webhooks

| Method | Route | Authentication | Rules |
|---|---|---|---|
| POST | /webhooks/razorpay | Razorpay signature verification | Read exact raw body; verify signature; persist event inbox; deduplicate; return provider-appropriate acknowledgement; process asynchronously/idempotently |

Webhook endpoint rules:
- No browser session required.
- No trust in caller-supplied organization ID.
- Verify signature using the provider's exact documented algorithm and secret.
- Persist event identity and payload hash before acknowledging successful receipt.
- Do not create financial state from invalid signatures.
- Repeated provider event returns safe acknowledgement without duplicate effects.
- Use provider status lookup and reconciliation when event ordering or delivery is uncertain.
- Do not perform long-running PDF/email work before acknowledging.
- Provider-specific response requirements must be confirmed from current official integration docs during implementation.

## 18.2 Internal endpoints

Examples only if infrastructure requires them:
- GET /internal/health
- GET /internal/ready
- GET /internal/worker/health

Do not expose internal operational endpoints publicly without network/service identity controls. Health checks must not disclose secrets, database credentials, provider configuration, or customer records.

---

# 19. Permission key catalogue referenced by routes

Permission keys are stable capabilities, not role names. Role-to-permission assignment is defined separately in ROLE-PERMISSIONS-MATRIX.md.

Initial organization permission families:
- organization.read, organization.settings.read, organization.settings.update, organization.owner.transfer
- member.read, member.invite, member.suspend, member.remove
- role.read, role.assign, role.manage
- property.read, property.create, property.update, property.archive, property.restore, property.assignment.read, property.assignment.manage
- unit.read, unit.create, unit.update, unit.archive, unit.restore, unit.availability.manage
- listing.read, listing.create, listing.update, listing.publish, listing.pause, listing.unpublish, listing.archive, listing.media.manage
- application.read, application.review, application.approve, application.note
- viewing.read, viewing.manage, viewing.confirm
- tenant.read, tenant.create, tenant.update, tenant.invite, tenant.archive, tenant.document.read, tenant.document.upload, tenant.document.verify
- tenancy.read, tenancy.create, tenancy.update, tenancy.submit, tenancy.approve, tenancy.activate, tenancy.move_in, tenancy.notice, tenancy.move_out, tenancy.terminate, tenancy.occupant.manage
- agreement.read, agreement.create, agreement.version.create, agreement.issue, agreement.signature.record, agreement.execute, agreement.void
- rent_schedule.read, rent_schedule.create, rent_schedule.update, rent_schedule.version.create, rent_schedule.activate, rent_schedule.end
- invoice.read, invoice.create, invoice.update, invoice.issue, invoice.void, invoice.credit, invoice.notify
- payment.read, payment.initiate, payment.record_offline, payment.confirm, payment.allocate, payment.allocate.reverse, payment.reverse
- refund.read, refund.request, refund.approve, refund.cancel
- reconciliation.read, reconciliation.create, reconciliation.resolve, reconciliation.close
- deposit.read, deposit.manage, deposit.receive, deposit.deduct, deposit.refund
- expense.read, expense.create, expense.update, expense.submit, expense.approve, expense.mark_paid, expense.reverse, expense.category.manage
- maintenance.read, maintenance.create, maintenance.update, maintenance.assign, maintenance.resolve, maintenance.close, maintenance.reopen, maintenance.comment
- notification.read, notification.retry, notification.preference.read, notification.preference.update
- report.read, report.occupancy.read, report.financial.read, report.expense.read, report.operations.read
- export.create, export.read, export.download
- subscription.read, subscription.manage, subscription.invoice.read, subscription.payment.read
- audit.read

Platform permission families:
- platform.organization.read, platform.organization.suspend, platform.organization.reinstate, platform.organization.close
- platform.user.read, platform.user.suspend, platform.user.reinstate
- platform.admin_grant.read, platform.admin_grant.create, platform.admin_grant.manage
- platform.permission.read
- platform.moderation.read, platform.moderation.act, platform.moderation.resolve
- platform.support.read, platform.support.assign, platform.support.reply, platform.support.note, platform.support.resolve, platform.support.reopen, platform.support.access_request, platform.support.access_revoke
- platform.audit.read
- platform.subscription.read, platform.subscription.manage, platform.subscription.adjust

Additional organization permissions required by the detailed route inventory:
- amenity.read, amenity.manage
- billing.run.read, billing.run.preview, billing.run.execute
- document.read
- maintenance.attachment.upload
- media.upload.complete, media.delete
- member.invitation.read, member.manage
- property.media.upload, unit.media.upload

These keys are organization-plane permissions and are defined with baseline role/scope policy in ROLE-PERMISSIONS-MATRIX.md. Upload completion is bound to an existing upload intent; it does not authorize creation of a new target or change of parent. Generic document.read does not supersede the tenant-document, agreement, or financial-evidence relationship checks.

Tenant permissions are relationship-based capabilities, not organization staff grants. Public visitors have only public marketplace capabilities.

---

# 20. Pagination, filtering, and sorting contract

Collections use a shared schema:
- cursor: opaque cursor token, optional.
- limit: integer, default documented, maximum enforced (recommended maximum 100).
- sort: allow-listed field and direction only.
- filters: endpoint-specific Zod schema.
- nextCursor: opaque server-generated token or null.
- hasMore: boolean.

Rules:
- Use cursor pagination for high-volume/changing collections: properties, units, listings, applications, tenancies, invoices, payments, expenses, maintenance, notifications, audit.
- Offset/page pagination is acceptable only for small bounded/reference lists.
- Stable ordering must include a unique tie-breaker such as id.
- Cursor must be bound to sort/filter shape to prevent ambiguous pagination.
- Never accept arbitrary SQL/order-by field strings.
- Report endpoints may use date-range constraints and async export for large result sets.

---

# 21. Standard response and error contract

Use the envelope defined in API-CONTRACTS.md.

Success:
- success: true
- data: endpoint DTO
- meta: requestId and pagination/operation metadata when relevant

Error:
- success: false
- error: code, safe message, optional field details
- meta: requestId

Recommended stable errors (canonical names; complete HTTP mapping is in ERROR-HANDLING.md):

**Transport, identity and authorization**
- MALFORMED_REQUEST
- AUTHENTICATION_REQUIRED
- SESSION_EXPIRED
- SESSION_REVOKED
- ACCOUNT_RESTRICTED
- PHONE_VERIFICATION_REQUIRED
- EMAIL_VERIFICATION_REQUIRED
- PERMISSION_DENIED
- STEP_UP_REQUIRED
- APPROVAL_REQUIRED
- APPROVAL_INVALID
- RESOURCE_NOT_FOUND

**Validation, lifecycle and concurrency**
- VALIDATION_ERROR
- INVALID_STATE_TRANSITION
- RESOURCE_CONFLICT
- DUPLICATE_OPERATION
- IDEMPOTENCY_KEY_REUSED
- OPERATION_IN_PROGRESS
- VERSION_CONFLICT
- PRECONDITION_REQUIRED
- RATE_LIMITED

**Verification and domain**
- OTP_EXPIRED
- OTP_INVALID
- OTP_ATTEMPTS_EXCEEDED
- PAYMENT_NOT_CONFIRMED
- PAYMENT_AMOUNT_MISMATCH
- PAYMENT_CURRENCY_MISMATCH
- PAYMENT_OUTCOME_UNKNOWN
- INVOICE_ALREADY_SETTLED
- PAYMENT_ALLOCATION_EXCEEDS_BALANCE
- REFUND_EXCEEDS_REFUNDABLE_AMOUNT
- REFUND_OUTCOME_UNKNOWN
- TENANCY_DATE_CONFLICT
- UNIT_NOT_AVAILABLE
- LISTING_NOT_PUBLISHED

**Files and dependencies**
- FILE_TYPE_NOT_ALLOWED
- FILE_TOO_LARGE
- DEPENDENCY_UNAVAILABLE
- UPSTREAM_TIMEOUT
- UPSTREAM_INVALID_RESPONSE
- INTERNAL_ERROR

Do not introduce aliases such as `UNAUTHENTICATED`, `FORBIDDEN`, `ORGANIZATION_ACCESS_DENIED`, `PROPERTY_ACCESS_DENIED`, `RESOURCE_VERSION_CONFLICT`, or `RESOURCE_ALREADY_EXISTS` as new canonical codes. Map them to the stable codes above and apply 404 concealment where the resource-disclosure policy requires it.

Do not reveal whether a protected resource exists where that would leak another organization's/tenant's data. Depending on endpoint policy, return 404 rather than 403 for inaccessible resource identifiers.

---

# 22. Rate limits and idempotency policy

Rate-limit at least:
- Registration, login, password reset.
- Phone/email OTP send and verify.
- Public search and location suggestions.
- Applications, viewing requests and listing reports.
- Upload-intent creation and document downloads.
- Payment attempt creation/status refresh.
- Refund commands.
- Webhook endpoint by provider-specific abuse/security policy (do not drop legitimate provider retries due to an overly narrow per-IP limit).

Require Idempotency-Key for:
- Workspace creation where retry ambiguity exists.
- Invitation acceptance if it can be retried.
- Ownership transfer request/completion.
- Listing publish/unpublish commands where external indexing is triggered.
- Application submission and conversion.
- Tenancy activation/move-in/move-out.
- Invoice issue and recurring invoice generation.
- Online payment attempt creation.
- Offline payment recording/confirmation.
- Payment allocations/reversals.
- Refund request/submission.
- Deposit receipts/deductions/refunds.
- Expense posting/reversal.
- Other commands whose duplicate execution changes money, ownership, occupancy, or legal history.

Store key scope, request hash, result reference, and retention. Same key with different payload returns conflict.

---

# 23. Route handler and application-layer responsibilities

Expected route handler flow:

1. Parse route params and query params.
2. Establish request ID.
3. Authenticate session or verify provider signature.
4. Resolve principal and security plane.
5. Resolve organization membership/resource scope where applicable.
6. Validate body/query/path with Zod.
7. Enforce rate limit and idempotency contract.
8. Call one application use case.
9. Map domain/application errors to stable HTTP error envelope.
10. Serialize an explicit DTO.
11. Emit safe structured log fields; never log secrets.

Route handler must not:
- Directly call Prisma queries for business resources.
- Accept client-set role or verification flags.
- Accept arbitrary state/status transitions.
- Calculate invoice/payment amounts using floating point.
- Mark a payment successful from browser callback.
- Trust client-supplied organization or tenant IDs.
- Call the gateway while a database transaction is open.
- Send blocking email/SMS/receipt work after commit without a durable outbox.

---

# 24. API implementation acceptance checklist

Before an endpoint is considered complete:
- [ ] Route is present in this inventory and grouped under the correct security plane.
- [ ] Permission key and resource scope are explicit.
- [ ] Request and response DTOs are defined separately from Prisma.
- [ ] Zod validates all untrusted input.
- [ ] State transition is allowed by STATE-MACHINES.md.
- [ ] Business rules are referenced by rule ID where relevant.
- [ ] Organization/property/tenant isolation is tested.
- [ ] Idempotency and concurrency behavior are defined for mutations.
- [ ] Error codes and HTTP status behavior are documented.
- [ ] Sensitive fields are redacted/allow-listed.
- [ ] Audit and outbox requirements are implemented.
- [ ] Unit/integration/contract/E2E tests are added.
- [ ] Mobile API compatibility is maintained.
- [ ] Documentation and OpenAPI source (when created) agree.

---

# 25. Decisions required before final API schema/OpenAPI generation

1. Guest application versus account-required application.
2. Whether email verification is mandatory in addition to phone OTP.
3. Exact OTP TTL, attempt limit, resend cooldown, and SMS provider.
4. Whether viewing requests require a registered account.
5. Tenancy activation prerequisites and date boundary semantics.
6. Agreement signing provider/evidence model.
7. Billing proration and invoice due-date rules.
8. Online payment enabled at initial launch or after manual collection MVP.
9. Offline payment confirmation policy and role thresholds.
10. Refund approval thresholds and partial refund rules.
11. Support access/impersonation policy; authenticated customer support intake and participant visibility; approved public/email/phone channels; reopen window; message retention and attachment/evidence enablement.
12. Exact platform and organization role-to-permission mapping.
13. Subscription plan and entitlement policy.
14. Retention periods for tenant documents, audit records, and exports.

Do not invent these policies during route implementation. Keep endpoint support disabled or constrained until the relevant decision is approved.

# 26. Related documents

- [Canonical Product Requirements](PRD.md)
- [Architecture Decision Record](ADR.md)
- [System Architecture](ARCHITECTURE.md)
- [Business Rules](BUSINESS-RULES.md)
- [State Machines](STATE-MACHINES.md)
- [Entity Relationship Diagram](ERD.md)
- [Database Schema](DATABASE-SCHEMA.md)
- [Database Constraints](DATABASE-CONSTRAINTS.md)
- [Database Migrations](DATABASE-MIGRATIONS.md)
- [API Contracts](API-CONTRACTS.md)
- [Authentication](AUTHENTICATION.md)
- [Authorization](AUTHORIZATION.md)
- [Payment Flows](PAYMENT-FLOWS.md)
- [Financial Domain](FINANCIAL-DOMAIN.md)
- [Implementation Roadmap](IMPLEMENTATION-ROADMAP.md)

**Next recommended document:** API-BUSINESS-LOGIC.md — define every application use case, domain service, repository interaction, transaction boundary, outbox event, and compensating action behind these routes.
