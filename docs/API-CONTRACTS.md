# Nestora — API Contracts

**Status:** Proposed implementation contract; this document defines the API boundary and shared wire formats. It does not claim that the routes, DTOs, schemas, middleware or client SDK are already implemented.  
**API base path:** \`/api/v1\`  
**Backend:** Next.js App Router Route Handlers over a modular monolith  
**Language:** TypeScript strict mode  
**Runtime validation:** Zod  
**Database:** PostgreSQL + Prisma  
**Authentication:** Custom server-managed sessions  
**Primary client:** Responsive Next.js web application  
**Future client:** Expo / React Native using the same versioned public API  
**Initial market:** India · **Default display currency:** INR · **Default business timezone:** Asia/Kolkata

**Related specifications:** \`PRD.md\`, \`ARCHITECTURE.md\`, \`API-ROUTES.md\`, \`API-BUSINESS-LOGIC.md\`, \`ERROR-HANDLING.md\`, \`AUTHENTICATION.md\`, \`VERIFICATION-FLOWS.md\`, \`AUTHORIZATION.md\`, \`ROLE-PERMISSIONS-MATRIX.md\`, \`DATABASE-SCHEMA.md\`, \`BUSINESS-RULES.md\`, \`STATE-MACHINES.md\`, \`WEBHOOKS-AND-IDEMPOTENCY.md\`, \`PAYMENT-INTEGRATION.md\`, \`FILE-STORAGE.md\`, \`FRONTEND-ARCHITECTURE.md\` and \`FRONTEND-STATE-MANAGEMENT.md\`.

> **Ownership:** This document defines shared wire-level conventions, reusable DTO patterns, headers, serialization and compatibility. \`API-ROUTES.md\` is the canonical endpoint/method/permission inventory. \`API-BUSINESS-LOGIC.md\` owns use-case behavior and transaction boundaries. Do not copy the entire route inventory into this file or let the documents silently diverge.

---

## 1. Purpose and API design goals

Nestora exposes a stable server-authoritative API to its web client and, later, a mobile client. The API is the boundary between presentation and the modular monolith's application use cases.

The API must:
1. expose explicit, versioned resources and named commands;
2. define request/response DTOs independently from Prisma models and domain entities;
3. validate every untrusted input at runtime;
4. derive identity and authorization scope from the server-managed session, platform grant or verified provider/service identity;
5. prevent a caller from selecting another tenant's organization, tenancy, invoice, payment or document by changing an identifier;
6. serialize money, dates, identifiers and enums consistently;
7. make retries, idempotency, concurrency and unknown outcomes explicit;
8. provide safe, stable error responses and request correlation;
9. support accessible web UX without binding contracts to browser-only behavior;
10. remain usable by a future Expo/React Native application without duplicating business logic.

### 1.1 Non-negotiable rules

- The server is authoritative for rent, fees, invoice balances, allocations, payment status, refunds, deposit balances, tenancy state, unit availability and permissions.
- Never accept client-supplied actor ID, role, permission, payment success, ledger values, ownership, tenant relationship or verified-provider identity as authoritative.
- Never expose Prisma model objects directly as API responses.
- Never use JavaScript floating-point numbers for money.
- Never treat a browser redirect or checkout callback as confirmation of payment.
- Never retry an ambiguous non-idempotent write as a new operation.
- Never return a successful empty object/list/zero amount when the operation actually failed.
- Never put secrets, OTPs, session tokens or sensitive personal data in URLs, query keys or telemetry.
- Never hold a database transaction open while calling Razorpay, SMS/email, object storage or another network service.
- A route handler is a transport adapter; business rules belong in application/domain use cases.

## 2. API versioning and compatibility

### 2.1 Base path

All public application APIs are versioned under \`/api/v1\`.

Examples of namespaces are:
- \`/api/v1/auth\` — registration, verification, login and recovery;
- \`/api/v1/me\` — current account and own session resources;
- \`/api/v1/marketplace\` — public listing discovery and applicant actions;
- \`/api/v1/organizations/{organizationId}\` — organization owner/staff workspace;
- \`/api/v1/tenant/me\` — tenant self-service;
- \`/api/v1/platform\` — platform administration and governance;
- \`/api/v1/webhooks\` — provider callbacks authenticated by provider signature.

The exact endpoint, method, actor and permission for each action are maintained in \`API-ROUTES.md\`. Do not infer that every representative namespace above is already implemented.

### 2.2 What is backward-compatible?

Normally additive changes within \`/api/v1\` include:
- adding an optional response field;
- adding a new endpoint;
- adding a new documented enum value only where clients are required to handle unknown values safely;
- adding an optional request field with a server default;
- adding a new error code without changing the meaning of existing codes.

Potentially breaking changes include:
- renaming/removing fields or endpoints;
- changing field type, nullability or meaning;
- changing default sorting, filtering or authorization semantics;
- making an optional request field mandatory;
- changing a response envelope or pagination meaning;
- changing an error code's status/recovery semantics;
- changing a command from synchronous completion to asynchronous acceptance without an explicit contract.

A breaking change requires an approved versioning decision and migration plan. Do not create \`/api/v2\` merely to avoid documenting a compatibility issue.

### 2.3 Deprecation

A deprecated endpoint/field must have:
- a replacement;
- a reason and owner;
- a published migration window/target date;
- usage telemetry that does not record sensitive payloads;
- a removal approval and client migration checklist.

No endpoint is removed while a supported web/mobile client still depends on it without an approved rollout plan.

## 3. HTTP and transport conventions

### 3.1 Methods

| Method | Meaning in Nestora |
|---|---|
| GET | Read only. Must not perform a business mutation or trigger an externally visible side effect. |
| POST | Create a resource or execute a named command/state transition. |
| PATCH | Edit explicitly mutable fields only. Never permit arbitrary lifecycle/status changes. |
| PUT | Replace a complete representation only where replacement semantics are explicitly defined. |
| DELETE | Reserved for safe deletions such as an unsent draft or saved-list relation. Historical/business records normally use archive, revoke, cancel or reverse commands. |

A GET request must be safe to retry and must not create invoices, send notifications, charge a payment method or mutate durable business state.

### 3.2 Status codes

Use HTTP status to express transport semantics and a stable \`error.code\` for application-specific meaning.

| Status | Contract |
|---:|---|
| 200 | Successful read or completed command with response body |
| 201 | Resource successfully created; include canonical resource representation and/or Location where appropriate |
| 202 | Command durably accepted for asynchronous processing, not yet complete |
| 204 | Successful operation with no response body; do not also return JSON |
| 400 | Malformed request syntax or invalid transport representation |
| 401 | Missing, invalid, expired or revoked authentication |
| 403 | Authenticated caller lacks permission where denial can be disclosed |
| 404 | Resource unavailable or intentionally concealed under privacy policy |
| 405 | Method not supported for route |
| 409 | Domain/current-state/idempotency conflict |
| 412 | If-Match/version precondition failed |
| 413 | Request body or upload exceeds configured limit |
| 415 | Unsupported media type |
| 422 | Syntactically valid input fails validation or domain input policy |
| 428 | Required version precondition was omitted |
| 429 | Rate limit reached; use Retry-After where appropriate |
| 500 | Unexpected internal failure |
| 502 | Upstream provider returned an invalid/unusable response |
| 503 | Service/dependency temporarily unavailable |
| 504 | Upstream deadline elapsed; a write outcome may be unknown |

Full error mapping and recovery semantics live in \`ERROR-HANDLING.md\`. A 502/503/504 after a write does not prove that the write rolled back.

### 3.3 Content types

- JSON requests use \`Content-Type: application/json\`.
- JSON responses use \`Content-Type: application/json; charset=utf-8\`.
- Binary uploads use the upload contract's approved media type/multipart mechanism.
- Binary downloads may return the actual media type, \`Content-Disposition\` and safe cache headers; they do not use the JSON envelope.
- Webhook requests use the exact provider-required content type and raw body handling.
- Reject unsupported or unexpected media types rather than guessing how to parse them.

### 3.4 Request size and parsing

Set route-specific maximum body sizes. Apply limits before expensive parsing or provider work. Reject malformed JSON with a stable malformed-request code. Validate array lengths, string lengths, nesting depth and file metadata according to endpoint purpose. Do not allow arbitrary large JSON or nested payloads to consume unbounded memory.

## 4. Request headers

| Header | Direction | Contract |
|---|---|---|
| \`Accept\` | Client → server | Prefer \`application/json\` for JSON routes; binary endpoints document their response type |
| \`Content-Type\` | Client → server | Must match the endpoint's declared representation |
| \`Cookie\` | Browser → server | Carries the server-managed session cookie; cookie is HttpOnly and not accessible to JavaScript |
| \`X-Request-Id\` | Client → server, optional | Optional correlation hint only; validate it and create a server-controlled request ID. Never trust it as identity or authorization |
| \`X-Request-Id\` | Server → client | Server-generated identifier echoed in response and JSON \`meta.requestId\` |
| \`Idempotency-Key\` | Client → server | Required for documented retryable/financial commands; opaque key for one logical operation |
| \`If-Match\` | Client → server | Version/ETag precondition for endpoints that require conditional mutation |
| \`Retry-After\` | Server → client | Minimum wait in seconds or HTTP date when a retry delay is explicitly known |
| \`Location\` | Server → client | Canonical URL of a newly created resource or documented operation-status resource |

Header names are case-insensitive. Header values must have strict length and format limits.

### 4.1 Headers the server must not trust as authority

Do not accept these from callers as proof of identity/access:
- \`X-User-Id\`, \`X-Role\`, \`X-Permissions\`;
- \`X-Organization-Id\`, \`X-Tenant-Id\`, property assignment claims;
- \`X-Payment-Status\`, \`X-Provider-Id\`, payment/settlement confirmation claims;
- arbitrary forwarded/internal headers from an untrusted proxy.

Trusted reverse-proxy headers may be consumed only when configured and overwritten/validated at the infrastructure boundary. Application code must not blindly forward all inbound headers to downstream providers.

## 5. Authentication transport

### 5.1 Web session

The web client uses the custom server-managed session described in \`AUTHENTICATION.md\`:
- session token is opaque and cryptographically random;
- only a token hash/keyed hash and session metadata are stored server-side;
- browser cookie is HttpOnly, Secure in production and uses the approved SameSite/path/domain attributes;
- raw session token is never included in JSON;
- logout/revocation is enforced server-side;
- each protected request resolves the principal from the session and current account state.

The exact cookie name, TTL, rotation and deployment attributes are configured in authentication implementation and must not be guessed by feature endpoints.

### 5.2 CSRF and browser origins

For cookie-authenticated state-changing browser requests:
- enforce the CSRF/origin protection strategy in \`AUTHENTICATION.md\`;
- validate allowed origins;
- use appropriate SameSite settings;
- do not rely on CORS as CSRF protection;
- never enable wildcard credentialed CORS;
- apply the same checks to any adopted Server Actions.

Read-only GET endpoints must not cause a mutation.

### 5.3 Future mobile client

The API DTOs and authorization rules must remain platform-neutral. Do not assume browser cookies are available to Expo/React Native, and do not invent a mobile bearer-token flow inside a feature endpoint.

Before a native client is released, approve a dedicated mobile authentication transport, secure token storage/rotation, device/session revocation, deep-link and callback behavior in an ADR and update \`AUTHENTICATION.md\`. Mobile must use the same application use cases, permissions and API semantics; it must not receive a second set of business rules.

## 6. Principal, actor and scope contract

Every protected request has a server-resolved actor context. Typical principal classes are:

| Principal | Meaning | Scope source |
|---|---|---|
| Public visitor | Unauthenticated marketplace user | Public allow-listed resources only |
| Authenticated user | Account/session identity | Server session and account state |
| Organization member | Owner or staff with active membership | Membership, role/permission and property assignments |
| Tenant | Person linked to a tenant profile/active or historical tenancy | Verified account-to-tenant relationship and permitted tenancy scope |
| Platform operator | Super Admin/Admin/Support/Finance/Trust & Safety grant | Platform authorization grant, case/approval scope and audit controls |
| Provider webhook | External integration callback | Verified provider signature and event identity |
| Internal service/worker | Trusted server-side process | Explicit service identity and narrowly scoped capability |

Rules:
1. A tenant is not automatically an organization employee or staff member.
2. Platform roles and organization roles are separate authorization systems.
3. One user may own or participate in multiple organizations.
4. An organization route ID selects a requested context; it does not establish membership.
5. The server validates active membership, permission and property/resource scope on each protected operation.
6. Resource lookup must be scoped before returning private data.
7. Do not trust role/permission arrays cached or supplied by the browser.
8. Super Admin status does not silently grant unrestricted owner financial or tenant-document access.
9. Platform support access follows its case/time/reason/audit restrictions.
10. Every command rechecks authorization at execution time, not just when the page loaded.

The detailed permission keys and property scope matrix live in \`ROLE-PERMISSIONS-MATRIX.md\`.

## 7. Standard JSON response envelopes

### 7.1 Success envelope

All JSON success responses use:

~~~json
{
  "success": true,
  "data": {},
  "meta": {
    "requestId": "req_example"
  }
}
~~~

- \`data\` contains the endpoint's explicit response DTO.
- \`meta.requestId\` is required and matches \`X-Request-Id\`.
- Collection responses may add \`meta.pagination\` according to Section 11.
- Asynchronous commands may add the documented operation metadata/Location; do not add arbitrary diagnostic internals.

### 7.2 Error envelope

All JSON API errors use:

~~~json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Review the highlighted fields and try again.",
    "details": [
      {
        "field": "phoneNumber",
        "code": "INVALID_FORMAT",
        "message": "Enter a valid mobile number."
      }
    ]
  },
  "meta": {
    "requestId": "req_example"
  }
}
~~~

Rules:
- See \`ERROR-HANDLING.md\` for the stable code catalogue, status map and retry behavior.
- Clients branch on \`error.code\`, never on localized message text.
- Details is an array and may be empty.
- Field paths refer to public DTO fields, never Prisma/database columns.
- Do not echo raw sensitive inputs.
- Never serialize exceptions, stack traces, SQL, Prisma errors, provider objects, signatures or secrets.
- Do not add a second envelope for individual feature areas.

### 7.3 TypeScript envelope types

A proposed shared type shape:

~~~ts
export type ApiMeta = {
  requestId: string;
  pagination?: {
    limit: number;
    nextCursor: string | null;
    hasMore: boolean;
  };
};

export type ApiSuccess<TData> = {
  success: true;
  data: TData;
  meta: ApiMeta;
};

export type ApiErrorDetail = {
  field?: string;
  code: string;
  message: string;
};

export type ApiFailure = {
  success: false;
  error: {
    code: string;
    message: string;
    details: ApiErrorDetail[];
  };
  meta: {
    requestId: string;
  };
};

export type ApiResponse<TData> = ApiSuccess<TData> | ApiFailure;
~~~

This is a wire-format type, not permission to expose arbitrary \`string\` codes without registry review. Use \`unknown\` for untrusted parsed JSON and validate the envelope at runtime. Avoid \`any\`.

## 8. DTO and schema ownership

### 8.1 DTO rules

Every endpoint defines:
- path parameter schema;
- query parameter schema;
- request body schema, if any;
- response DTO/schema;
- expected status codes;
- authentication principal;
- permission and scope policy;
- idempotency/version requirements;
- error codes and recovery semantics.

DTOs are distinct from:
- Prisma-generated types;
- database rows;
- internal domain aggregates;
- provider SDK objects;
- worker job payloads unless a separately versioned event contract intentionally shares a field shape.

Never return Prisma records by spreading them into a response. Build an explicit allow-listed serializer.

### 8.2 Zod at trust boundaries

Use Zod (or the approved runtime validation layer) for:
- route params;
- query parameters;
- JSON request body;
- webhook payload after raw-body signature verification;
- provider response validation;
- relevant environment/configuration parsing;
- data read from untrusted queues or external storage metadata.

TypeScript types disappear at runtime. A typed function parameter is not validation.

### 8.3 Example schema pattern

~~~ts
import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const paginationQuerySchema = z.object({
  cursor: z.string().min(1).max(2048).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const createPropertyRequestSchema = z.object({
  name: z.string().trim().min(1).max(160),
  propertyType: z.enum(["residential", "commercial", "mixed"]),
  // Address fields are examples; the feature contract defines exact fields.
}).strict();

export type CreatePropertyRequest = z.infer<
  typeof createPropertyRequestSchema
>;
~~~

This illustrates the pattern only. The property domain's complete field-level schema belongs in the property feature contract/endpoint specification and must match its approved PRD/data model. Do not copy this incomplete example into production as the final request schema.

### 8.4 Unknown keys and mass assignment

Reject or explicitly strip unknown request fields. For privileged/domain mutations, prefer strict schemas so an attacker cannot submit unexpected fields such as:
- \`organizationId\`, \`ownerUserId\`, \`tenantId\`;
- \`role\`, \`permissions\`, \`isSuperAdmin\`;
- \`status\`, \`paymentStatus\`, \`verifiedAt\`;
- \`balance\`, \`paidAmount\`, \`ledgerEntries\`;
- provider identifiers or trusted webhook fields.

A route must map permitted input properties into an application command explicitly. Never pass an untrusted request object directly into Prisma \`create\`/\`update\`.

## 9. Serialization conventions

### 9.1 Identifiers

- Public API resource identifiers use UUID strings where the underlying model uses UUID.
- Do not expose sequential database primary keys.
- Opaque operation/cursor/upload tokens are not interchangeable with resource IDs.
- Provider references may be returned only when the endpoint explicitly requires them and the caller is authorized.

### 9.2 Money and currency

Database money is stored using PostgreSQL NUMERIC/Prisma Decimal according to \`DATABASE-SCHEMA.md\`; the final storage scale remains subject to that document's decision.

API rules:
- Serialize monetary amounts as decimal strings, never JavaScript floating-point numbers.
- Include the ISO 4217 currency code wherever an amount is returned.
- Do not assume every future amount is INR merely because INR is the initial default.
- Do not silently convert currencies in a read response.
- Do not infer currency from locale, symbol or browser settings.
- Do not use formatted display strings such as \`₹1,200.00\` as machine values.
- Validate allowed scale/precision under the currency and domain policy.
- Provider APIs may require integer minor units (for example, paise for INR); perform conversion through the centralized money module and validate exact round-trip/rounding rules.
- Never calculate a payable balance in the browser.

Example:

~~~json
{
  "amount": "12500.00",
  "currency": "INR"
}
~~~

Do not use \`amount: 12500.0\` or \`amount: "₹12,500"\` as the canonical machine representation.

### 9.3 Dates and times

| Meaning | Wire format | Example |
|---|---|---|
| Instant/timestamp | RFC 3339 / ISO 8601 with timezone, normalized to UTC | \`2026-11-29T17:45:00.000Z\` |
| Rental/billing calendar date | Date-only \`YYYY-MM-DD\`, no timezone conversion | \`2026-12-01\` |
| Local scheduled time | Local date + local time + IANA timezone, or a clearly defined instant with display timezone | \`2026-12-01T10:30:00\`, \`Asia/Kolkata\` |

Rules:
- Use timestamps for events that happened at a moment.
- Use date-only values for lease start/end, due dates and other calendar concepts as the domain defines them.
- Do not parse a date-only value as midnight UTC and then shift it into a local date.
- Use the business timezone policy in \`PRD.md\`/domain documents; Asia/Kolkata is the initial default, not a reason to omit timezone context for future locations.
- Validate impossible dates and daylight-saving ambiguity where other timezones are enabled.
- Serialize dates as strings, not JavaScript Date objects.

### 9.4 Phone and email

- Phone values are normalized E.164 strings.
- The UI may format phone values for display, but APIs exchange normalized values.
- Email normalization and uniqueness follow \`AUTHENTICATION.md\`; do not silently change case/identity semantics in individual endpoints.
- Mask sensitive destinations in responses where full disclosure is not required.

### 9.5 Enums and unknown values

Use stable documented string enums. Avoid relying on numeric enum ordinals. Clients should have a safe unknown/fallback display path for additive enum values, but must not invent business behavior for an unknown status. Mutations with unknown status/state values are rejected.

### 9.6 Null, omitted and empty

- In PATCH, omitted means "leave unchanged".
- Explicit null means "clear" only when the field is nullable and the endpoint contract permits clearing.
- Empty string, empty array and null are not interchangeable.
- In create requests, required fields must be present and non-empty as defined by the schema.
- Responses should return a consistent documented nullability shape; do not randomly omit nullable response properties.

## 10. Resource representation and command semantics

### 10.1 Read model versus mutation

A response DTO is a read representation, not permission to submit the same object back as a command. Separate command schemas from response schemas.

### 10.2 Named commands

Lifecycle changes use explicit commands with a documented actor, preconditions, state transition, side effects and idempotency policy. Examples include:
- publish/unpublish listing;
- approve/reject/withdraw application;
- schedule/cancel viewing;
- activate/end tenancy;
- issue/void invoice where permitted;
- record offline payment;
- create payment attempt;
- request/approve/process refund;
- verify document;
- invite/revoke member;
- suspend/reinstate organization.

Do not accept arbitrary \`PATCH { status: ... }\` for lifecycle records. Refer to \`STATE-MACHINES.md\` and \`API-ROUTES.md\` for command routes and guards.

### 10.3 PATCH behavior

- PATCH body contains only fields explicitly editable by that operation.
- The server validates the resulting state, not just individual fields.
- Immutable or computed fields are rejected.
- If an edit would violate a domain invariant, return a stable conflict/validation error.
- If another actor changed the record, use the concurrency contract in Section 12.

## 11. Pagination, filtering and sorting

### 11.1 Collection query shape

Collections use the shared conceptual shape:

| Parameter | Meaning |
|---|---|
| \`cursor\` | Opaque continuation token, optional |
| \`limit\` | Requested page size; positive integer, endpoint default documented, hard maximum 100 |
| \`sort\` | Allow-listed field and direction only |
| endpoint filters | Feature-specific query fields validated through a strict schema |

The route's exact filter and sort allow-list must be documented with that endpoint. Do not infer arbitrary filter names.

### 11.2 Collection response

A paginated JSON response uses the normal success envelope:

~~~json
{
  "success": true,
  "data": [
    { "id": "2d79c31d-11fb-4a6d-a12f-fc20ad14743f" }
  ],
  "meta": {
    "requestId": "req_example",
    "pagination": {
      "limit": 20,
      "nextCursor": "opaque-continuation-token",
      "hasMore": true
    }
  }
}
~~~

This is the standard proposed shape for new collection endpoints. Any existing endpoint with an accepted different pagination shape must be migrated deliberately, not changed silently.

Rules:
1. Use cursor pagination for large or frequently changing collections: properties, units, listings, applications, tenancies, invoices, payments, expenses, maintenance, notifications and audit records.
2. Offset/page pagination is allowed only for small bounded/reference data or reports where stable snapshot semantics are defined.
3. Stable ordering includes a unique tie-breaker, normally the resource ID.
4. Cursor tokens are opaque, signed or otherwise tamper-resistant, size-limited and validated server-side.
5. Cursor is bound to the sort/filter shape and any required scope; it cannot be reused to read another organization.
6. A cursor is not an authorization capability. Every page request reauthorizes.
7. Reject unsupported sort fields/directions and unknown filters.
8. Enforce a maximum page size (100 maximum; endpoints may choose a lower limit).
9. Avoid returning an exact total count for expensive/private collections unless needed and approved.
10. When filters/sort change, the frontend resets the cursor.

### 11.3 Sorting syntax

One consistent syntax should be used by all collection endpoints, proposed as \`sort=createdAt:desc\`. The field and direction are allow-listed per endpoint. Multiple sort clauses, if needed, must be explicitly documented. Never pass a client field directly into SQL/Prisma orderBy.

### 11.4 Search and filters

- Use endpoint-specific Zod schemas.
- Normalize whitespace, enums and dates according to feature rules.
- Bound free-text length and query complexity.
- Rate-limit public search and protect expensive geo/filter combinations.
- Do not permit filters to reveal private information (for example, tenant identity or owner financial values).
- Search index results are projections; the server must recheck authoritative availability/permission before application or payment commands.

## 12. Concurrency and conditional mutations

### 12.1 Versioned resources

For endpoints that require lost-update protection, prefer HTTP \`ETag\` + \`If-Match\`:
- successful representation may include an ETag based on a server-controlled revision/version;
- client sends \`If-Match\` on edit;
- server compares with the current durable version inside the use case/transaction;
- mismatch returns 412 with \`VERSION_CONFLICT\`;
- missing required precondition returns 428 with \`PRECONDITION_REQUIRED\`.

An endpoint may use \`expectedVersion\` in the request body only when its route contract explicitly chooses that form. Do not require both forms for one operation unless documented.

ETags must not reveal internal database structure or sensitive details. Weak ETags are not sufficient for write concurrency protection. The server still enforces uniqueness/exclusion/check constraints because ETags cannot prevent every race.

### 12.2 Conflict response

Return a safe conflict envelope with a stable code and user-actionable message. Do not return the entire newer resource unless the caller is independently authorized to read it. The frontend preserves dirty form fields and performs a controlled refresh/merge flow.

### 12.3 Financial and tenancy concurrency

Invoice issue, allocation, payment confirmation, refund, deposit movement, tenancy activation and unit availability must be serialized or guarded using the domain/database mechanisms in the relevant documents. Client-side disabled buttons are not concurrency controls.

## 13. Idempotency contract

### 13.1 Header

For commands marked idempotent in \`API-ROUTES.md\`, clients send:

~~~http
Idempotency-Key: 7e42e9b2-opaque-client-operation-key
~~~

The value is an opaque high-entropy key, not a session token or business resource ID. The header name is case-insensitive.

### 13.2 Server behavior

1. Authenticate and authorize before disclosing a stored result.
2. Scope the key by principal, organization/context, operation name/version and other required business scope.
3. Validate and normalize the request first.
4. Calculate a canonical request fingerprint on the server.
5. Atomically reserve the idempotency record and associate it with the logical operation.
6. Same key + same fingerprint + completed operation returns the same semantically equivalent result/reference.
7. Same key + same fingerprint + in-progress operation returns the documented in-progress/status representation.
8. Same key + different fingerprint returns 409 \`IDEMPOTENCY_KEY_REUSED\`.
9. Unknown operation outcome remains associated with the same key and operation.
10. Persist terminal outcome/resource reference before reporting completion.
11. Re-authorize every status/result retrieval; possession of a key grants no access.
12. Retention, expiry and cleanup follow \`WEBHOOKS-AND-IDEMPOTENCY.md\` and the operation's financial/legal requirements.

### 13.3 Client behavior

- Generate one key per logical user intent.
- Reuse that exact key when safely retrying or resolving an unknown result.
- Do not generate a new key for each network retry.
- Start a new key only when the user intentionally starts a genuinely new command.
- Never automatically retry payment/refund/financial writes from a generic API client interceptor.
- Keep the key out of URLs and ordinary logs.

Not every POST is automatically idempotent. The endpoint catalogue must explicitly label which commands require the header and what happens on replay.

## 14. Asynchronous commands and operation resources

Use 202 Accepted only when the server has durably accepted the operation and can safely continue it independently of the request connection.

An asynchronous command contract defines:
- operation/resource ID;
- operation type and permitted owner;
- initial state (for example, accepted/queued);
- status endpoint or approved retrieval route;
- terminal states and result reference;
- retry/manual-review semantics;
- polling interval/backoff and expiry behavior;
- idempotency behavior;
- cancellation policy, if supported.

Illustrative response:

~~~json
{
  "success": true,
  "data": {
    "operationId": "6d6bc8d2-1346-4e1c-8f72-92d657b27a55",
    "status": "accepted"
  },
  "meta": {
    "requestId": "req_example"
  }
}
~~~

Do not return 202 for work that exists only in process memory or an unawaited promise. Persist operation/outbox intent first. A request timeout after durable acceptance does not cancel the logical operation.

## 15. Authentication and authorization by resource family

Exact permissions and routes live in \`API-ROUTES.md\` and \`ROLE-PERMISSIONS-MATRIX.md\`.

| API family | Authentication | Required scope |
|---|---|---|
| Registration/login/recovery | Public plus challenge/rate controls as applicable | Challenge purpose and destination |
| Public marketplace | Public for published allow-listed data | Public listing/search visibility |
| Applicant actions | Public or authenticated according to the approved flow | Listing eligibility and applicant ownership |
| Organization workspace | Authenticated user | Active organization membership, permission and property assignment |
| Tenant self-service | Authenticated linked tenant | Own tenant profile and permitted current/historical tenancy |
| Platform governance | Authenticated platform operator | Specific platform grant, approval/case scope and audit controls |
| Provider webhook | No user session | Valid provider signature, event identity and replay controls |
| Internal operational route | Private service identity/network policy | Narrow service capability |

A resource ID is never sufficient proof of access. Every list/detail/mutation query is scoped and authorized server-side.

## 16. Domain-specific contract rules

### 16.1 Authentication and verification

- Registration requires mobile number, normalized to E.164, and fields defined by \`AUTHENTICATION.md\`.
- OTP/challenge requests are purpose-bound, destination-bound, single-use, expiring and rate-limited.
- Public login, registration and recovery responses must resist account enumeration.
- Raw OTP, password, reset token or session token is never returned in JSON.
- Session identity responses are minimal and do not include internal credential/session hashes.
- Verification routes use challenge-specific DTOs and cannot be used to set verification flags directly.

### 16.2 Organization and role management

- Client may request an organization context by route ID, but server validates membership.
- Membership/role/permission assignment uses explicit commands and approval/audit rules.
- Platform roles are not organization roles.
- Tenant identities are not created by assigning an employee role.
- Permission changes take effect server-side immediately according to authorization policy; stale frontend cache is not accepted as authority.

### 16.3 Marketplace, applications and viewings

- Public listing DTOs contain only fields intentionally published.
- Never include owner private phone/email, private address precision, tenant names, application documents or internal moderation notes in public listing DTOs.
- Application submission rechecks listing availability, application eligibility and duplicate policy in the application use case.
- Search index data is not authoritative for availability.
- Viewing request and schedule commands validate current listing/application state and time constraints.

### 16.4 Tenancy and agreements

- Tenancy create/activate/move-in/move-out/end use explicit state commands.
- Date-only fields remain date-only.
- The server enforces overlap/exclusivity, unit/property scope, actor permission and effective-date rules.
- Agreement/document URLs are issued only after authorization and are short-lived.
- Clients cannot PATCH tenancy state or mark an agreement executed without the approved workflow/evidence.

### 16.5 Invoices and financial records

- Invoice amounts and balances are server-calculated and serialized as decimal strings plus currency.
- Issued financial records are immutable except through documented void/reversal/adjustment workflows.
- Client cannot set paid amount, outstanding balance, ledger account, allocation or settlement state directly.
- Partial allocation and overpayment behavior follow \`BUSINESS-RULES.md\`, \`FINANCIAL-DOMAIN.md\` and payment specifications.
- Financial mutations require idempotency and transaction/concurrency controls where specified.
- Financial DTOs expose only fields the caller's permission allows.

### 16.6 Online and offline payments

- Payment order creation is a server command; server recalculates eligible amount/currency.
- Client cannot supply authoritative provider order/payment IDs, status, fee, settlement result or confirmation.
- Provider checkout values returned to browser are explicitly allow-listed public configuration only.
- Browser callbacks are hints; confirmation requires verified webhook or approved server-to-server provider verification/reconciliation.
- Offline cash/bank/owner-collected UPI is a separately permissioned record/verification workflow.
- Payment, allocation, refund, settlement and ledger concepts remain separate.
- Unknown payment/refund results are represented explicitly; generic retries must not create a second charge/refund.
- See \`PAYMENT-INTEGRATION.md\` and \`PAYMENT-RESILIENCE-AND-RECOVERY.md\`.

### 16.7 Webhooks

- Provider callbacks use dedicated routes separate from cookie-authenticated user commands.
- Read exact raw request body before parsing or transformation when signature verification requires it.
- Verify signature and provider account/secret configuration before trusting payload fields.
- Validate body size/content type and schema after signature verification.
- Persist provider/event identity durably with a unique deduplication constraint before acknowledging successful intake.
- Duplicate valid events are acknowledged safely without repeating business effects.
- If durable inbox persistence is unavailable, return a provider-retryable response under provider policy.
- Never use browser/session authentication as a substitute for webhook signature verification.

### 16.8 File storage

File bytes transfer through the storage contract, not through ordinary JSON DTOs unless the endpoint explicitly defines multipart. The API controls:
- upload intent creation and purpose/category;
- parent resource and organization/tenant scope;
- file size/type policy and quota;
- short-lived signed upload/download capability issuance;
- completion/finalization and verification;
- scan/quarantine state;
- publication of approved listing media;
- access audit and lifecycle state.

A storage key is never an authorization grant. Never expose private object keys or signed URLs in logs, analytics, URLs that persist longer than intended, or broad DTOs. See \`FILE-STORAGE.md\`.

## 17. Upload and download wire patterns

### 17.1 Upload intent

A typical upload is a multi-step workflow:
1. Client asks Nestora to create an upload intent with the intended parent resource, category, filename metadata, content type and declared size.
2. Server authenticates/authorizes, validates quota/purpose, stores an upload intent and issues short-lived signed transfer instructions.
3. Client transfers bytes directly to private object storage or uses the exact approved transfer mechanism.
4. Client calls finalize/complete with the opaque intent reference.
5. Server verifies object existence, size/checksum/metadata and moves the record into quarantine/scanning or a policy-approved state.
6. Worker scans/transforms and updates file state.
7. Publication/download is separately authorized.

The server must not trust file extension or browser MIME alone. Finalization is idempotent and cannot be used to attach an upload to an unrelated resource.

### 17.2 Download

For private objects:
- authorize the caller and relationship scope before issuing access;
- issue short-lived signed GET URL or stream through an authorized service;
- use safe Content-Disposition/filename handling;
- avoid public caching;
- do not expose internal storage key;
- audit sensitive document access where policy requires it.

Public listing media is explicitly published and uses a separate public derivative/path policy.

## 18. Webhook response contract

Webhook response is provider-specific and is not required to use the application JSON envelope if the provider expects a simple acknowledgement.

General behavior:
- invalid signature: reject according to provider requirements and record a restricted security signal;
- malformed payload after valid signature: reject/quarantine according to integration contract; do not execute partial business logic;
- valid new event durably stored: acknowledge according to provider contract;
- valid duplicate event: acknowledge safely after deduplication check;
- database/inbox unavailable: return a retryable non-success response so provider can redeliver;
- processing failure after durable inbox storage: acknowledge intake and retry through the internal durable processor rather than relying on provider to resend indefinitely.

Never perform full ledger/payment processing synchronously in the webhook HTTP handler. The durable inbox/worker owns processing.

## 19. Caching and conditional GET

- Public published marketplace responses may be cacheable with explicit freshness/revalidation policy.
- Authenticated organization, tenant, financial, identity, permission and private document responses must not enter shared public caches.
- Use \`Cache-Control: private, no-store\` for sensitive identity/financial responses unless a reviewed narrower policy exists.
- Do not cache a protected API response only because its URL is stable.
- Any cache key for private data must be scoped to authenticated principal/context; the safest default is no shared intermediary caching.
- ETag/If-None-Match may be used for safe reads; ETag/If-Match for mutation concurrency must be strong and server-controlled.
- Cache invalidation and frontend ownership follow \`FRONTEND-STATE-MANAGEMENT.md\`.
- Redis/search caches are projections, never authorities for money, permission or tenancy availability.

## 20. Rate limiting and abuse protection

Apply limits by endpoint risk and identity dimensions, such as IP, session, account, phone destination, organization or provider account, while avoiding a single shared bucket that permits cross-tenant denial of service.

High-risk areas include:
- registration, login and account recovery;
- phone/email OTP send and verify;
- public listing search and location lookups;
- applications and viewing requests;
- file upload-intent creation and signed URL issuance;
- payment order/refund commands;
- platform admin and support operations;
- webhooks, which require provider-aware controls and replay/deduplication rather than ordinary user login throttles.

Rules:
- return 429 with safe error code and Retry-After where possible;
- do not reveal exact abuse thresholds if it enables circumvention;
- use durable business idempotency in addition to rate limits;
- rate limiting is not a substitute for authorization;
- apply body size and concurrency limits;
- alert on suspicious repeated denials, OTP abuse, enumeration patterns and payment attempts.

## 21. Cross-cutting security requirements

1. Validate all external input at runtime.
2. Use strict per-endpoint schemas and explicit DTO serializers.
3. Enforce authorization on every request and every operation-status retrieval.
4. Resolve organization/tenant context from trusted server-side records.
5. Use CSRF/origin controls for cookie-authenticated state-changing browser calls.
6. Do not enable wildcard credentialed CORS.
7. Keep secrets server-side; never include secrets in NEXT_PUBLIC variables.
8. Do not log tokens, OTPs, payment instrument data, document content or raw sensitive payloads.
9. Do not expose private storage keys or provider internals.
10. Restrict webhook endpoints to provider-signature verification and replay-safe processing.
11. Use explicit timeouts and abort signals for upstream calls; classify timeout outcomes by operation semantics.
12. Treat forwarded headers as untrusted unless overwritten by a trusted ingress.
13. Use safe redirect allow-lists for callback/return destinations.
14. Ensure error responses do not disclose another organization's resources.
15. Keep the API compatible with future native clients without relaxing the server's security contract.

## 22. TypeScript client contract pattern

The web and future mobile clients should use feature-owned typed API functions over a shared transport helper.

~~~ts
export type ApiMeta = {
  requestId: string;
  pagination?: {
    limit: number;
    nextCursor: string | null;
    hasMore: boolean;
  };
};

export type ApiSuccess<TData> = {
  success: true;
  data: TData;
  meta: ApiMeta;
};

export type ApiErrorDetail = {
  field?: string;
  code: string;
  message: string;
};

export type ApiFailure = {
  success: false;
  error: {
    code: string;
    message: string;
    details: ApiErrorDetail[];
  };
  meta: { requestId: string };
};

export type ApiResponse<TData> =
  | ApiSuccess<TData>
  | ApiFailure;

export type MoneyDto = {
  amount: string;
  currency: string;
};

export type PageDto<TItem> = {
  items: TItem[];
};
~~~

Example feature service:

~~~ts
type PropertySummaryDto = {
  id: string;
  name: string;
  propertyType: "residential" | "commercial" | "mixed";
  createdAt: string;
};

type ListPropertiesQuery = {
  cursor?: string;
  limit?: number;
};

export async function listProperties(
  query: ListPropertiesQuery,
  signal?: AbortSignal
): Promise<ApiSuccess<PageDto<PropertySummaryDto>>> {
  // Use the shared transport client. It attaches credentials as required,
  // validates the response, maps ApiFailure to a typed client error,
  // preserves requestId, and forwards the AbortSignal.
  return apiClient.get("/organizations/current/properties", {
    query,
    signal,
  });
}
~~~

The example route is illustrative only; use the exact route and organization context defined in \`API-ROUTES.md\`. The browser must not invent an authority-bearing "current organization" header. The shared client must not return an unvalidated \`unknown\` object as a typed DTO.

Client requirements:
- one shared transport implementation for JSON serialization, response parsing, request ID handling, abort, cookies/credentials and typed API errors;
- feature-owned services, DTOs and schemas;
- no raw fetch assumptions scattered through components;
- no automatic mutation retry interceptor;
- no secrets in client-visible configuration;
- no imports of Prisma/server-only modules into browser code.

## 23. Error compatibility

Error envelope shape, stable codes and mapping are canonical in \`ERROR-HANDLING.md\`.

- New codes are additive only if old clients can safely display a generic fallback.
- Existing codes keep their meaning.
- Clients switch on known codes but include a generic fallback for unknown future codes.
- Human-readable messages may be localized or refined and are not machine identifiers.
- Validation details are optional in meaning but always represented by an array.
- A new retry/operation metadata field requires a documented contract and client-safe semantics.
- Never expose raw domain class names or implementation error codes as the public API.

## 24. API documentation and contract testing

For every endpoint listed in \`API-ROUTES.md\`, implementation must have a contract test asserting:
- method/path and authentication expectation;
- permission and scope enforcement;
- request parameter/body schema;
- success status and response DTO;
- stable error codes/statuses;
- idempotency/concurrency requirements;
- request ID behavior;
- cache/security headers where applicable;
- pagination behavior for collection routes;
- no sensitive fields in public or unauthorized responses.

Where possible, generate or maintain an OpenAPI 3.1 description from reviewed DTO/schema definitions. OpenAPI is a documentation/contract artifact, not the runtime authorization source. It must not be hand-maintained in conflict with Zod schemas and route behavior.

Contract changes require:
1. update endpoint/schema definition;
2. update \`API-ROUTES.md\` and affected domain docs where behavior changes;
3. update frontend/mobile DTOs and error mappings;
4. add request/response contract tests;
5. record breaking changes/deprecation;
6. verify docs and implementation match.

## 25. Required acceptance tests

### Request and DTO validation
- Malformed JSON returns the canonical 400 error envelope.
- Unknown keys on strict privileged DTOs are rejected.
- Invalid UUID, enum, date, cursor, sort and limit are rejected safely.
- DTO schema accepts valid null/omission semantics and rejects prohibited values.
- TypeScript types are not treated as runtime validation.

### Security and scope
- Caller cannot select another organization by altering body/query/header.
- Cross-organization resource lookup does not leak existence.
- Tenant cannot read another tenant's invoice/document/tenancy.
- Organization role does not imply platform role.
- Platform operator cannot bypass restricted owner/tenant access rules.
- Operation status retrieval repeats authorization.
- CSRF/origin checks apply to cookie-authenticated mutation routes.
- No token/OTP/private document/secret is returned or logged.

### Serialization
- Money round-trips as decimal string and currency; no floating-point values.
- Timestamps include timezone and are normalized consistently.
- Rental calendar dates remain date-only.
- Null, omitted and empty values follow the field contract.
- Prisma objects are not serialized directly.

### Pagination and concurrency
- Cursor is stable under tie values and bound to filters/sort/scope.
- Invalid/tampered/foreign-scope cursor is rejected.
- Page size cannot exceed endpoint maximum.
- Unknown sort fields are rejected.
- Stale If-Match returns 412 without overwriting.
- Missing required precondition returns 428.

### Idempotency and external work
- Same key/fingerprint returns same logical result.
- Same key/different fingerprint returns conflict.
- In-progress request does not create a duplicate operation.
- Lost response after commit can be resolved by operation identity.
- Payment timeout never produces a second charge through client retry.
- Duplicate webhook never duplicates payment/ledger effects.
- Refund timeout remains unknown until verified.
- Durable asynchronous command returns 202 only after accepted intent is persisted.

### Frontend compatibility
- Client handles success, error, empty and malformed response shapes.
- Unknown future error code displays safe generic fallback.
- Client does not retry critical mutation automatically.
- Request ID is surfaced for safe support diagnostics.
- Server-only secrets are absent from serialized props and browser bundles.

Use real PostgreSQL for constraint, transaction and idempotency tests. Use deterministic fake providers for failure cases and sandbox tests to verify provider adapter compatibility.

## 26. Endpoint inventory and source-of-truth boundary

The canonical list of endpoint paths, methods, actors and permission keys is maintained in \`API-ROUTES.md\`. This file intentionally does not duplicate that large table.

Endpoint families include:
- authentication, verification, recovery and current-user sessions;
- public marketplace search, listing details, applications and viewings;
- organization/workspace, invitation, membership and property assignment;
- properties, rental units, media and listing management;
- tenant profiles and tenant self-service;
- tenancy, move-in/move-out and agreement workflows;
- rent schedules, invoice issuance, adjustments and reporting;
- online payment attempts, offline payments, allocations, refunds and reconciliation;
- expenses, maintenance and notifications;
- platform governance, support, finance and Trust & Safety operations;
- private storage upload/download workflows;
- signed provider webhook intake and internal operational probes where approved.

Do not assume every family is implemented or that example names above are route paths. Read \`API-ROUTES.md\` before implementing an endpoint.

## 27. Open decisions requiring approval

1. Final API DTO/schema organization and whether a generated shared contracts package is justified in the current root-level repository.
2. Final OpenAPI generation/validation workflow.
3. Exact pagination default per endpoint (maximum 100; route-specific defaults must be documented).
4. Whether any existing accepted endpoint requires a legacy pagination shape during migration.
5. Which mutable resources require ETag/If-Match versus documented expectedVersion body fields.
6. Idempotency key length/character constraints, hashing, retention and per-operation expiry.
7. Canonical operation-status resource paths and polling windows for payment/refund and other long-running commands.
8. Mobile authentication transport, token/session lifecycle and deep-link verification.
9. Exact cookie name/attributes and CSRF token/header strategy (owned by AUTHENTICATION.md).
10. API date/time behavior for properties in non-India timezones.
11. Final money storage precision/currency policy in DATABASE-SCHEMA.md; API amount remains a decimal string.
12. Whether OpenAPI is generated from Zod or a separately verified schema representation.
13. Deprecation policy and support window for future mobile clients.

Record accepted technical choices in \`ADR.md\` and update this contract plus the canonical route/domain docs. Do not let implementation agents silently choose a conflicting wire format.

## 28. Implementation sequence

1. Reconcile this contract with \`API-ROUTES.md\`, \`API-BUSINESS-LOGIC.md\` and \`ERROR-HANDLING.md\`.
2. Establish shared envelope and primitive DTO schemas.
3. Establish money, date, phone, identifier and pagination serializers/parsers.
4. Establish server actor/scope context and reusable authorization adapters.
5. Establish typed idempotency and conditional-mutation infrastructure.
6. Implement a shared JSON Route Handler transport/error adapter.
7. Implement feature-owned Zod request/response schemas and service boundaries.
8. Implement payment, webhook and file-transfer DTOs from their specialist specifications.
9. Implement the typed frontend API client and safe error mapping.
10. Add API contract/security/idempotency/concurrency tests.
11. Add OpenAPI generation/validation only after schemas and runtime behavior are aligned.
12. Add a separately approved mobile authentication transport before native application rollout.

Do not migrate the repository to a monorepo or install a contracts package solely to satisfy a proposed diagram. Start with the existing repository structure, preserve module boundaries and perform any structural migration as a separately reviewed implementation milestone.

## 29. AI and developer implementation instructions

- Read this file, \`API-ROUTES.md\`, \`API-BUSINESS-LOGIC.md\` and \`ERROR-HANDLING.md\` before creating or changing an API endpoint.
- Use TypeScript strict mode and runtime Zod validation.
- Keep request/response DTOs separate from Prisma records and domain aggregates.
- Use explicit serializers; never spread database/provider records into public responses.
- Resolve principal and organization/tenant/platform scope on the server.
- Enforce permission and resource scope on every request and operation-status lookup.
- Use decimal strings for money and explicit ISO date/time formats.
- Preserve PATCH omission/null semantics.
- Use cursor pagination and allow-listed sorting for high-volume collections.
- Use idempotency for commands identified by the route contract; preserve the same key during unknown outcomes.
- Use If-Match/ETag or the endpoint's documented concurrency mechanism for versioned edits.
- Do not infer payment, refund, tenancy or document-verification success from browser/client claims.
- Do not implement arbitrary status PATCH endpoints.
- Keep provider webhooks on a raw-body signature verification path with durable inbox deduplication.
- Keep private files outside ordinary JSON transfer; authorize before issuing signed URLs.
- Do not let generic retry middleware replay non-idempotent writes.
- Add contract tests for status, envelope, schema, scope, idempotency and concurrency.
- Update this file and related docs when wire behavior changes; do not claim proposed contracts are implemented until code and tests prove it.

**Definition of done:** Each route has a documented actor/scope, request schema, response DTO, HTTP status, stable error codes, retry/idempotency semantics, concurrency behavior where relevant and automated contract tests. The response preserves the actual business outcome and never grants authority merely because a client supplied an identifier or status.
