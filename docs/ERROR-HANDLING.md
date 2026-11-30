# Nestora — Error Handling & Failure Semantics

**Status:** Proposed implementation contract; this document describes target behavior, not proof that the handlers, error classes, telemetry or UI boundaries are already implemented.  
**API base:** /api/v1  
**Language:** TypeScript strict mode  
**Runtime validation:** Zod  
**Backend:** Next.js Route Handlers over a modular monolith  
**Database:** PostgreSQL + Prisma  
**Authentication:** Custom server-managed sessions  
**Canonical response envelope:** API-CONTRACTS.md  
**Related specifications:** PRD.md, API-CONTRACTS.md, API-ROUTES.md, API-BUSINESS-LOGIC.md, BUSINESS-RULES.md, STATE-MACHINES.md, AUTHENTICATION.md, VERIFICATION-FLOWS.md, ROLE-PERMISSIONS-MATRIX.md, PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, WEBHOOKS-AND-IDEMPOTENCY.md, BACKGROUND-JOBS.md, FRONTEND-ARCHITECTURE.md, FRONTEND-STATE-MANAGEMENT.md, OBSERVABILITY.md, AUDIT-LOGGING.md, INCIDENT-RUNBOOKS.md and TESTING.md.

> The API contract owns the JSON envelope. This document owns error taxonomy, mapping, retry semantics, failure behavior, logging and recovery. Do not create a second incompatible envelope.

---

## 1. Purpose

Nestora spans public marketplace pages, authenticated workspaces, tenant portals, platform administration, payment integrations, background workers and private document storage. Failures can occur at any of these boundaries. A consistent error model is required so that:

- callers can distinguish invalid input, missing authentication, denied access, domain conflicts, rate limits, transient infrastructure problems and uncertain external outcomes;
- users receive safe, actionable messages without internal details or another person's data;
- the frontend does not mistake a timeout for a failed financial operation;
- workers retry only failures that are safe and plausibly transient;
- engineers can correlate one user-visible error with the responsible request, use case, database operation, provider request or job;
- support and platform operators can investigate without exposing unrestricted tenant or financial information;
- an error in one feature does not silently become a success or empty result in another.

This is an implementation contract for developers and coding agents. It does not claim that a global error handler, typed error library, Sentry project, OpenTelemetry exporter or frontend error boundary is already configured.

## 2. Non-negotiable principles

1. **One canonical envelope.** All JSON API errors use the envelope in API-CONTRACTS.md.
2. **Stable machine code; safe human message.** Clients branch on code, never on message text.
3. **No internal detail leakage.** Do not return stack traces, SQL, Prisma messages, provider payloads, secrets, file paths or internal authorization decisions.
4. **Authorization is not a UI concern.** Every protected request is authorized server-side. A hidden button is not access control.
5. **Unknown is not failed.** A timeout or lost connection does not prove that a command, payment, refund or external request was not accepted.
6. **Retry safety is explicit.** Classify reads, idempotent commands and non-idempotent commands separately.
7. **Do not swallow errors.** Never replace a failed protected read with an empty list, zero balance, default role or fabricated success.
8. **Do not leak resource existence.** Where policy requires concealment, return the same public result for nonexistent and inaccessible resources.
9. **Preserve durable evidence.** Mandatory audit, ledger, inbox/outbox and idempotency records follow their own atomicity rules.
10. **Map at boundaries.** Domain and application layers do not depend on HTTP, Next.js, Prisma error strings or provider SDK exception classes.
11. **Cancellation is not necessarily failure.** A browser abort, client navigation or worker shutdown can occur after the server has committed.
12. **Every operational failure is observable.** Emit safe structured context and metrics; never log raw credentials or sensitive request bodies.

## 3. Error ownership by layer

| Layer | Responsibility | Must not do |
|---|---|---|
| Browser UI | Render loading/error/empty/unknown states; allow safe recovery | Decide authorization or infer financial outcome |
| Frontend API client | Parse the shared envelope, preserve request ID, map stable codes | Convert every error to null/empty data |
| Next.js transport/Route Handler | Validate transport input, establish request context, map application outcomes to HTTP | Implement domain rules or expose infrastructure exceptions |
| Application use case | Orchestrate operation, authorize, manage transaction/idempotency and return typed outcome | Depend on HTTP status or browser behavior |
| Domain | Enforce invariants and raise semantic domain errors | Import Prisma, Next.js, Redis, Razorpay or Sentry |
| Repository/infrastructure adapter | Translate known persistence/provider/storage failures into internal typed failures | Leak raw provider/ORM exception to callers |
| Worker adapter | Classify attempt result and apply durable retry/dead-letter policy | Retry every exception forever |
| Global process boundary | Capture unexpected fatal/unhandled errors and shut down safely | Continue serving after an unsafe corrupted process state |

### 3.1 Dependency direction

Domain errors are semantic facts such as invoice already settled, tenancy overlap or invalid state transition. The domain layer does not know whether the caller is an HTTP request, a worker or a future mobile API.

The application layer may return a typed result or throw a documented application error. The selected approach must be consistent within a module and translated at the transport/worker boundary.

Infrastructure adapters translate only recognized vendor/database conditions. An unknown exception remains an unexpected internal error; do not guess its meaning from a fragile substring.

## 4. Canonical API error envelope

API-CONTRACTS.md currently establishes this shape:

~~~json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be validated.",
    "details": []
  },
  "meta": {
    "requestId": "req_example"
  }
}
~~~

This remains the canonical JSON error envelope for /api/v1.

### 4.1 Field requirements

| Field | Requirement |
|---|---|
| success | Always false for an error response |
| error.code | Required stable uppercase machine-readable code |
| error.message | Required safe, user-appropriate summary |
| error.details | Required array; empty when field-level details are not appropriate |
| meta.requestId | Required server-generated request identifier |
| error.retryable | Optional transport hint only where it is useful and safe; not a substitute for documented operation semantics |
| error.operationId | Optional opaque reference to a durable operation whose outcome can be queried; never a credential |
| error.outcome | Optional classification such as known_failed or unknown; use only for operations where the API contract defines it |

The optional fields may be added to the envelope only through a compatible API contract update. They must not contain raw provider objects, internal exception messages, secret values, private identifiers from another organization or authorization policy details.

### 4.2 Error detail shape

Validation and conflict details may use a documented allow-listed shape such as:

~~~json
{
  "field": "phoneNumber",
  "code": "INVALID_FORMAT",
  "message": "Enter a valid mobile number."
}
~~~

Rules:
- field is a public DTO field/path, not a database column or internal object path;
- code is stable within the relevant validation/error family;
- message is safe and does not echo the submitted value;
- do not include secrets, raw invalid values, OTPs, passwords, tokens, identity document content or full provider payloads;
- details are omitted or empty when including them would disclose resource existence or sensitive validation policy;
- clients must tolerate an empty details array.

Nested fields use the API's documented path notation consistently. Choose either JSON Pointer or a documented dotted path and do not mix formats across endpoints. The default recommendation is a public DTO dotted path such as items.0.quantity, with escaping rules specified if arbitrary property names are allowed.

### 4.3 Headers

- Return Content-Type: application/json for JSON envelopes.
- Include X-Request-Id with the same request identifier as meta.requestId.
- Return Retry-After when a rate limit or retry delay is explicitly known.
- Return WWW-Authenticate only when required by the authentication scheme and safe to disclose.
- Use Location or an operation-resource link only when a durable asynchronous operation is part of the endpoint contract.
- Do not reflect arbitrary client-supplied headers into responses.

The server may accept a client correlation value, but it must validate length/character set and must not let a caller choose a value that impersonates another trusted trace. The server remains responsible for its own request ID.

## 5. HTTP status mapping

HTTP status communicates transport semantics; the stable error code communicates the Nestora-specific meaning. Use the same mapping across routes.

| HTTP | Meaning | Typical Nestora use |
|---|---|---|
| 400 | Malformed request syntax | Invalid JSON, malformed query encoding, invalid path syntax |
| 401 | Authentication required or session invalid | Missing, expired, revoked or invalid session |
| 403 | Authenticated but not authorized | Known action denied when resource-existence disclosure is permitted |
| 404 | Resource/route unavailable or deliberately concealed | Missing resource, or inaccessible resource where existence must not be revealed |
| 405 | Method not supported | Method not defined for this route |
| 409 | Current state or idempotency conflict | Duplicate command, state transition conflict, uniqueness conflict |
| 412 | Request precondition failed | If-Match/ETag version mismatch |
| 413 | Request body too large | Upload or JSON payload exceeds configured limit |
| 415 | Unsupported media type | Wrong content type for an endpoint |
| 422 | Syntactically valid request fails validation/business input policy | Zod field validation or semantic input failure |
| 423 | Resource temporarily locked | Only where an explicit lock contract is defined; do not use casually |
| 428 | Required precondition missing | Endpoint requires If-Match or expectedVersion and it was omitted |
| 429 | Caller exceeded a rate limit | Authentication, OTP, search, application or payment abuse controls |
| 500 | Unexpected internal error | Unclassified application defect or unexpected failure |
| 502 | Invalid/unusable upstream response | Provider returned an invalid response while acting as a gateway dependency |
| 503 | Service temporarily unavailable | Local service/dependency unavailable or capacity protection |
| 504 | Upstream timeout | Provider/network deadline elapsed; outcome may be unknown |

Rules:
1. Do not use 200 with success:false.
2. Do not use 400 for every failure.
3. Do not return 500 for expected domain conflicts or field validation.
4. Do not use 404 as a universal authorization response; follow the resource's disclosure policy.
5. 502/503/504 do not, by themselves, mean a write was rolled back.
6. 202 Accepted is a success response for a durably accepted asynchronous operation, not an error. Return a safe operation reference and define how status is read.
7. Status mapping is reviewed together with API-ROUTES.md and API-CONTRACTS.md whenever a route contract changes.

## 6. Stable error-code taxonomy

Error codes are public API compatibility identifiers. Once used by a released client, do not silently change their meaning.

### 6.1 Naming rules

- Uppercase snake case.
- Describe a semantic condition, not an implementation class.
- Do not encode a human sentence into a code.
- Do not expose library/provider names unless the code is specifically an external integration contract and is approved for public use.
- A code has one canonical HTTP status and recovery interpretation, except where a documented concealment policy intentionally changes the outward status while preserving a safe internal category.
- Do not reuse a code for unrelated modules merely because the status is the same.

### 6.2 Baseline code catalogue

The following catalogue is a proposed minimum. Feature-specific codes may be added through review and documented here or in the owning API contract.

| Code | Default HTTP | Meaning |
|---|---:|---|
| MALFORMED_REQUEST | 400 | Request syntax cannot be parsed |
| AUTHENTICATION_REQUIRED | 401 | No valid authenticated session |
| SESSION_EXPIRED | 401 | Session expired |
| SESSION_REVOKED | 401 | Session revoked |
| ACCOUNT_RESTRICTED | 403 | Account is not eligible for the requested operation |
| PERMISSION_DENIED | 403 | Principal lacks required permission where disclosure is safe |
| ACCOUNT_RESTRICTED | 403 | Account is not eligible for the requested operation |
| STEP_UP_REQUIRED | 403 | Action-bound additional authentication is required or stale |
| RESOURCE_NOT_FOUND | 404 | Resource is missing or intentionally concealed from this caller |
| METHOD_NOT_ALLOWED | 405 | Route does not support the method |
| VALIDATION_ERROR | 422 | Input failed declared validation |
| INVALID_STATE_TRANSITION | 409 | Requested transition is not allowed from current state |
| RESOURCE_CONFLICT | 409 | Resource conflicts with current durable state |
| DUPLICATE_OPERATION | 409 | Same logical operation already exists or has completed |
| IDEMPOTENCY_KEY_REUSED | 409 | Same key supplied with a different request fingerprint |
| OPERATION_IN_PROGRESS | 409 | Matching operation is still being processed; return status reference where defined |
| APPROVAL_REQUIRED | 409 | Independent approval is required before the protected command may execute |
| APPROVAL_INVALID | 409 | Approval expired, rejected, revoked, consumed, or does not match the command payload |
| VERSION_CONFLICT | 412 | Expected resource version is stale |
| PRECONDITION_REQUIRED | 428 | Required version/conditional header is missing |
| RATE_LIMITED | 429 | Request throttled |
| PAYLOAD_TOO_LARGE | 413 | Request exceeds configured size |
| UNSUPPORTED_MEDIA_TYPE | 415 | Endpoint does not accept supplied media type |
| DEPENDENCY_UNAVAILABLE | 503 | A required dependency is not currently available |
| UPSTREAM_TIMEOUT | 504 | Upstream deadline elapsed |
| UPSTREAM_INVALID_RESPONSE | 502 | Upstream response could not be safely accepted |
| PAYMENT_OUTCOME_UNKNOWN | 504 | Payment command outcome cannot yet be established |
| REFUND_OUTCOME_UNKNOWN | 504 | Refund command outcome cannot yet be established |
| INTERNAL_ERROR | 500 | Unexpected failure; caller should use request ID for support |

A payment/refund endpoint may return 202 or a documented 409 operation-in-progress representation instead of 504 if its command is durably accepted and status can be polled. The endpoint contract must select one consistent behavior. It must never claim known failure merely because a network deadline elapsed.

### 6.3 Domain-specific families

Add domain codes for expected business conditions, for example:
- listing is not publishable;
- unit is not available;
- tenancy dates overlap;
- invoice is already settled;
- payment allocation exceeds available unapplied funds;
- refund exceeds refundable amount;
- deposit settlement requires approval;
- application is already in a terminal state;
- member does not have a property assignment;
- agreement cannot be executed in its current state.

The exact code and status must follow BUSINESS-RULES.md and STATE-MACHINES.md. Do not invent a generic code that hides a materially different recovery action.

#### 6.3.1 Route-inventory domain code baseline

The following route-referenced codes use these proposed default mappings. A resource-concealment policy may map an internal domain condition to `RESOURCE_NOT_FOUND` at a public boundary; it must not expose a second organization's or tenant's existence.

| Code | Default HTTP | Meaning |
|---|---:|---|
| PHONE_VERIFICATION_REQUIRED | 403 | Account has not completed required phone verification |
| EMAIL_VERIFICATION_REQUIRED | 403 | Account has not completed an email-verification gate enabled by policy |
| OTP_EXPIRED | 422 | Challenge has expired |
| OTP_INVALID | 422 | Challenge proof is invalid or does not match the bound purpose/destination |
| OTP_ATTEMPTS_EXCEEDED | 429 | Challenge/account/source exceeded verification attempt limits |
| PAYMENT_NOT_CONFIRMED | 409 | No authoritative evidence confirms collection |
| PAYMENT_AMOUNT_MISMATCH | 409 | Provider evidence amount differs from the persisted attempt |
| PAYMENT_CURRENCY_MISMATCH | 409 | Provider evidence currency differs from the persisted attempt |
| INVOICE_ALREADY_SETTLED | 409 | Invoice has no collectible outstanding balance |
| PAYMENT_ALLOCATION_EXCEEDS_BALANCE | 409 | Proposed allocation exceeds payment or invoice availability |
| REFUND_EXCEEDS_REFUNDABLE_AMOUNT | 409 | Requested refund exceeds refundable value after reservations |
| TENANCY_DATE_CONFLICT | 409 | Proposed occupancy interval conflicts with protected inventory |
| UNIT_NOT_AVAILABLE | 409 | Unit fails the current availability/eligibility guard |
| LISTING_NOT_PUBLISHED | 409 | Command requires a published listing but current lifecycle state does not satisfy it |
| FILE_TYPE_NOT_ALLOWED | 415 | File media type/category is not accepted by the upload policy |
| FILE_TOO_LARGE | 413 | File exceeds the endpoint/category size limit |

These codes are public semantic identifiers, not raw database/provider errors. Use a generic response for OTP/account-enumeration-sensitive endpoints. A provider amount/currency mismatch is a security/reconciliation event: do not finalize payment, do not silently amend the attempt amount, and preserve evidence for investigation.



## 7. Request processing and error-mapping pipeline

Every Route Handler should follow a predictable boundary sequence:

1. Generate/validate request ID and establish request-scoped logging/trace context.
2. Apply origin/CSRF and content-type/size controls as appropriate.
3. Authenticate the session where required.
4. Resolve trusted principal and active tenant/organization/platform context from server-side records.
5. Apply rate limiting and abuse controls at the correct boundary.
6. Parse path, query and body through the endpoint's Zod schemas.
7. Load protected resources under server-derived tenant/organization scope.
8. Authorize action and property/resource scope.
9. Validate idempotency/version preconditions for mutations.
10. Invoke one application use case.
11. Commit state, mandatory audit and outbox/idempotency records atomically where required.
12. Map the typed application/domain result to the canonical HTTP envelope.
13. Emit safe metrics/logs and finish the request trace.

The exact ordering of syntax validation, authentication and rate limiting may vary where needed to prevent abuse or avoid identity/resource enumeration. Protected resource existence must not be leaked to unauthorized callers.

### 7.1 Route Handler rule

Route Handlers should not each implement their own try/catch/message/status logic. Use a shared transport adapter or helper that:
- knows the request ID;
- understands the stable error catalogue;
- serializes the canonical envelope;
- maps only recognized safe errors;
- records unexpected exceptions once;
- avoids duplicate logging at every layer.

A route must not catch an error and return a fake empty object, zero monetary value or generic successful response.

## 8. Typed application error model

A shared error type should be small, safe and transport-independent.

Example contract:

~~~ts
export type ErrorDetail = {
  field?: string;
  code: string;
  message: string;
};

export type ErrorCategory =
  | "validation"
  | "authentication"
  | "authorization"
  | "not_found"
  | "conflict"
  | "rate_limit"
  | "dependency"
  | "outcome_unknown"
  | "internal";

export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "AUTHENTICATION_REQUIRED"
  | "SESSION_EXPIRED"
  | "SESSION_REVOKED"
  | "ACCOUNT_RESTRICTED"
  | "PERMISSION_DENIED"
  | "STEP_UP_REQUIRED"
  | "RESOURCE_NOT_FOUND"
  | "INVALID_STATE_TRANSITION"
  | "RESOURCE_CONFLICT"
  | "DUPLICATE_OPERATION"
  | "IDEMPOTENCY_KEY_REUSED"
  | "OPERATION_IN_PROGRESS"
  | "APPROVAL_REQUIRED"
  | "APPROVAL_INVALID"
  | "VERSION_CONFLICT"
  | "PRECONDITION_REQUIRED"
  | "RATE_LIMITED"
  | "DEPENDENCY_UNAVAILABLE"
  | "UPSTREAM_TIMEOUT"
  | "PAYMENT_OUTCOME_UNKNOWN"
  | "REFUND_OUTCOME_UNKNOWN"
  | "INTERNAL_ERROR";

export type AppError = {
  code: AppErrorCode | (string & {});
  category: ErrorCategory;
  safeMessage: string;
  details: ErrorDetail[];
  cause?: unknown; // server-only; never serialize
  retry: "never" | "safe_read_only" | "same_idempotency_key" | "status_check";
  operationId?: string;
  outcome?: "known_failed" | "unknown";
};
~~~

Implementation notes:
- The public error DTO and internal error object are different types.
- Internal cause, stack, metadata and provider response are server-only.
- A public serializer constructs an explicit allow-listed DTO. Never JSON.stringify an exception.
- Error constructors should not accept arbitrary user-provided text as a safe message.
- Do not create one class per error if a typed discriminated result is clearer; consistency matters more than class count.
- Avoid throwing for routine validation branching when a result type makes control flow clearer.
- TypeScript type annotations do not replace runtime validation.

## 9. Validation failures and Zod mapping

All untrusted external input is runtime validated. A Zod issue is mapped to VALIDATION_ERROR with safe field details.

Rules:
1. Validate request params, query, headers and body with explicit schemas.
2. Normalize values (phone number, currency, dates, identifiers) only according to documented domain rules.
3. Do not echo the raw invalid input in the response.
4. Do not include Zod internal issue objects verbatim.
5. Avoid disclosing whether private values such as a phone number or email belong to an account.
6. Do not turn database constraints into a replacement for user-facing validation; constraints remain final race-safe enforcement.
7. A database uniqueness race after validation maps to the same safe semantic conflict where appropriate.
8. Server validation is authoritative even when the frontend uses the same Zod schema.

Example public response:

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
  "meta": { "requestId": "req_example" }
}
~~~

Do not expose whether a submitted phone number or email is already registered on registration/recovery paths. Use the authentication-specific generic response policy.

## 10. Authentication and authorization failures

### 10.1 Authentication

Use 401 for missing, invalid, expired or revoked authentication. Do not distinguish account existence or credential correctness in public login/recovery messages.

A 401 response should trigger the frontend's session revalidation/sign-in flow, not an automatic replay of a critical mutation. The user must be told when an operation's outcome is unknown and revalidated before deciding whether to submit again.

### 10.2 Authorization

Use 403 where the caller is authenticated but not permitted and disclosure is safe. Use 404 concealment where revealing resource existence would expose private tenant/property/document information.

The response must not reveal:
- which permission key was missing;
- whether a different organization owns the resource;
- whether a tenant record exists for another user;
- names or identifiers of users assigned to a resource;
- internal support grants, moderation signals or privileged access policy.

Internal security telemetry may record the denied policy/result with restricted access. The public API only returns the safe outcome.

### 10.3 Revocation and stale UI

A frontend permission cache can be stale. A server 403/404 takes precedence over cached navigation visibility. Revalidate capabilities where appropriate, clear affected scoped caches after membership/role changes, and never keep rendering data returned under a revoked context.

### 10.4 Step-up, approval and concealed resource outcomes

- Use `STEP_UP_REQUIRED` (403) when a permission is present but the action requires fresh, action-bound authentication assurance. This is not a missing-role error and must not disclose the required factor or internal risk policy.
- Use `APPROVAL_REQUIRED` (409) when an authorized requester may initiate an action but an independent approval is still required before execution.
- Use `APPROVAL_INVALID` (409) when an approval is expired, rejected, revoked, consumed, or bound to a different resource/payload/policy version.
- Use `PERMISSION_DENIED` (403) only when authorization denial can safely be disclosed.
- Use `RESOURCE_NOT_FOUND` (404) for missing or concealed resources. For a protected resource class, nonexistent and out-of-scope IDs must have equivalent public response semantics.
- Keep internal reasons such as wrong organization, unassigned property, tenant relationship mismatch, expired support grant and wrong security plane out of public details.
- A 401 is reserved for missing, invalid, expired or revoked authentication. Do not use it for a permission, property assignment, step-up or approval failure.

The detailed wire examples, client recovery behavior and resource-family concealment rules are in `API-CONTRACTS.md` Sections 30–39. This file remains the owner of the shared code/status taxonomy.

## 11. Domain errors and conflict semantics

Domain failures are expected business outcomes, not internal server errors. They include:
- invalid state transition;
- overlapping tenancy or unavailable unit;
- listing not publishable;
- invoice already paid/voided;
- allocation amount exceeding unapplied funds;
- refund outside refundable amount;
- approval required or maker-checker separation violated;
- stale expected version;
- organization/membership state does not permit action.

Use 409 for current-state conflicts, 412 for failed version preconditions, and 422 for invalid input that cannot be applied independent of a concurrent version change.

A conflict response should explain the safe next step. For example:
- "This invoice has already been settled. Refresh the invoice before continuing."
- "This record changed while you were editing it. Review the latest version before saving."
- "This unit is no longer available for the selected dates."

Do not return the full conflicting record unless the caller is separately authorized to read it.

## 12. Persistence, Prisma and database failures

Prisma/PostgreSQL errors must be translated in repository/infrastructure adapters. Do not expose Prisma codes, constraint names, SQL, connection strings, table names or query parameters.

### 12.1 Known failure classes

| Persistence condition | Internal classification | Public behavior |
|---|---|---|
| Expected unique constraint race | Domain conflict after safe re-read | 409 or 422 per rule |
| Foreign-key/reference no longer valid | Domain conflict or not found | 409/404 per disclosure policy |
| Version/optimistic concurrency miss | Version conflict | 412 |
| Check/exclusion constraint rejects invariant | Domain invariant conflict; investigate if unexpected | Safe 409 or internal failure according to rule |
| Connection unavailable before transaction begins | Dependency unavailable | 503 where safe |
| Query deadline elapsed | Dependency timeout | 503/504; write outcome may be unknown |
| Transaction serialization/deadlock | Retry internally only if entire use case is safe | Bounded server retry; otherwise conflict/retry guidance |
| Unexpected schema/client mismatch | Internal error and alert | 500 |

### 12.2 Transaction outcome uncertainty

A connection can drop after the database commits but before the application receives confirmation. Treat a write with uncertain commit result as unknown until resolved using a stable operation/idempotency record or a canonical resource read.

Never blindly execute the same non-idempotent write again. For a financial write, reconcile the operation identity, ledger and durable idempotency record.

### 12.3 Preserve atomicity

Where mandatory audit or outbox persistence is part of the same business transaction, failure to persist it must roll back the protected mutation. Do not catch an audit/outbox insert failure and continue as if the primary write succeeded.

Do not call Razorpay, SMS/email, storage or any other external network dependency while holding an open database transaction. External effects require durable intent and compensation/reconciliation semantics.

## 13. Payments and external-provider errors

Payment errors receive stricter treatment than ordinary form/API errors.

### 13.1 State distinctions

| Condition | What Nestora knows | Required response |
|---|---|---|
| Local validation rejected before provider call | No provider payment initiated | Known validation failure |
| Provider explicitly rejects order/payment request | Known rejection only if provider semantics establish it | Safe provider/domain failure |
| Network timeout after request may have reached provider | Outcome unknown | Preserve operation ID and idempotency identity; resolve status |
| Browser checkout closes | No authoritative outcome | Query server operation status |
| Redirect says success | Unverified client observation | Keep verification pending |
| Verified webhook persisted and finalization committed | Confirmed business outcome | Show success/receipt |
| Refund request times out | Refund may have been accepted | Refund outcome unknown; reconcile same refund |
| Provider reports success but local DB commit uncertain | External success known, local durability uncertain | Recover original provider transaction; do not charge again |

### 13.2 Mandatory behavior

- The client redirect/callback is never proof of payment.
- A timeout is not proof of failure.
- A payment attempt retains its stable identity across safe retries.
- A new charge must not be initiated while the previous attempt is unresolved.
- Webhook signature verification and durable inbox persistence follow PAYMENT-INTEGRATION.md and WEBHOOKS-AND-IDEMPOTENCY.md.
- Provider failures are mapped from documented provider status/code categories, not raw message substring matching.
- Provider secrets, customer payment payloads and signatures are never returned to the browser or ordinary logs.
- If the provider is unavailable, show a recoverable pending/unknown state rather than zero payment or false failure.
- Refund, allocation and ledger correction are separate operations with their own idempotency and audit semantics.
- Reconciliation resolves discrepancies; it does not overwrite immutable financial history.

### 13.3 Suggested public error

For an uncertain payment command, the public message should say that the payment status is being checked and the user should not start another payment. Include a request ID and, where the API contract provides one, an opaque operation ID/status URL. Do not say "payment failed" until authoritative evidence supports that conclusion.

## 14. External dependency and provider failure mapping

| Dependency | Failure | Typical classification | Recovery |
|---|---|---|---|
| Razorpay | Timeout/ambiguous response | Outcome unknown | Provider status lookup/webhook/reconciliation |
| Razorpay | Explicit validation/rejection | Domain/provider rejection | Correct request or show safe failure |
| SMS/Email provider | Timeout after submission | Delivery outcome unknown | Provider callback/reconciliation or idempotent resend policy |
| Object storage | Upload/download timeout | Storage operation uncertain | Verify object/version before retry |
| Malware scanner | Temporarily unavailable | Dependency unavailable | Keep file quarantined; retry scan |
| Redis | Queue unavailable | Dependency unavailable | Durable PostgreSQL outbox remains source for recovery |
| Search index | Indexing failure | Projection stale | Retry outbox/indexing; PostgreSQL remains authoritative |
| Maps/geocoding | Provider unavailable | Optional feature degraded | Preserve manual location input if policy allows |
| Sentry/telemetry exporter | Export failure | Observability degradation | Do not fail business operation solely because telemetry vendor is down |

A dependency outage should not corrupt the primary business record. Define a degraded mode only where product requirements explicitly permit it.

## 15. Retry classification

Retryability is a property of the operation and failure pair, not just of an HTTP status or exception class.

| Failure | Browser read retry | Browser write retry | Worker retry |
|---|---|---|---|
| Zod validation | No | Only after user correction | No |
| 401/403 | No blind retry | Re-auth/permission flow; do not replay critical write | No unless credentials/context are explicitly repaired |
| 404 | No | No | Usually terminal; reconcile only if eventual consistency is documented |
| Domain 409 | No blind retry | After refreshed state/user decision | Usually terminal or explicit business retry schedule |
| 412 version conflict | Refetch | User resolve/submit | Only if worker contract defines safe reload/re-evaluation |
| 429 | Respect Retry-After | Only if command is idempotent and API says safe | Bounded with provider/rate-aware backoff |
| Network interruption | Bounded read retry | Resolve operation outcome first | Retry only with durable operation identity/idempotency |
| 500 unexpected | Bounded for safe reads | Do not blindly retry writes | Retry only when classified safe; alert |
| 502/503/504 | Bounded read retry | Outcome may be unknown | Follow operation-specific classification |
| Process shutdown | Request can be restarted | Server may already have committed | Lease expiry/redelivery with idempotent handler |

### 15.1 Retry algorithm

For safe retryable reads/worker tasks:
- exponential backoff with jitter;
- maximum attempts or maximum elapsed retry window;
- honor Retry-After/provider quota instructions;
- cap delay and avoid synchronized retry storms;
- cancel when the caller/job is no longer eligible;
- record attempt count and next-attempt time durably for business-critical work.

Do not retry indefinitely. Exhausted work transitions to a visible dead-letter/manual-review state under BACKGROUND-JOBS.md.

### 15.2 Never infer retryability from status alone

A 504 after a payment write may be outcome-unknown. A 503 before a read may be safely retried. The endpoint and operation contract determines the correct behavior. Frontend generic retry middleware must not automatically replay mutation requests.

## 16. Idempotency and duplicate-command behavior

For commands requiring idempotency:
1. Client generates one key for one logical user intent.
2. Server binds key to principal/scope, operation name and canonical request fingerprint.
3. Reuse with the same fingerprint returns/continues the same operation according to contract.
4. Reuse with a different fingerprint returns IDEMPOTENCY_KEY_REUSED.
5. An in-progress operation returns a documented in-progress representation and operation reference.
6. A completed operation returns the stored canonical outcome or resource reference.
7. A failed operation is not silently changed into success by a repeated request.
8. Retention duration and expiry behavior are documented per operation class.

Never scope a key globally without principal/tenant/command constraints. Authorization must be re-evaluated on status retrieval. Possession of an idempotency key is not authorization.

## 17. Worker and background-job error handling

Workers use the same semantic error taxonomy but do not return HTTP envelopes to queues.

Every worker outcome must be classified into one of:
- succeeded;
- retryable_failure;
- terminal_failure;
- outcome_unknown;
- dead_letter/manual_review;
- cancelled because the operation is no longer eligible.

Required behavior:
- validate job payload version/schema before execution;
- load current authoritative records and authorization/system context;
- check durable idempotency/operation state;
- distinguish transient infrastructure failure from permanent invalid business input;
- persist attempt/error classification and next retry where required;
- preserve original job/event/operation identity on replay;
- ensure retries do not duplicate ledger entries, notifications, refunds or provider actions;
- do not log raw job payloads containing sensitive information;
- surface poison messages and repeated invariant failures for operator review.

A worker must not mark a financial job failed-terminal solely because a network response was lost. Resolve the external outcome or route to reconciliation/manual review.

## 18. Frontend error handling

### 18.1 Shared API client

The frontend API client must:
- parse the canonical envelope;
- validate the basic response shape where appropriate;
- expose code, status, safe message, field details and request ID through a typed error object;
- preserve AbortSignal semantics;
- distinguish network errors from API envelopes;
- handle malformed/non-JSON server responses with a safe generic error;
- never assume every 2xx response contains the same shape;
- never expose server-only cause/stack/provider response.

### 18.2 User-visible states

| State | UI behavior |
|---|---|
| Loading | Show pending/skeleton state appropriate to the route |
| Empty | Show a true empty result only after a successful read |
| Validation | Map safe field details and preserve other input |
| Unauthorized | Revalidate session/sign-in; clear private cache when invalid |
| Forbidden | Show access-denied state; do not pretend resource is empty |
| Not found | Show route/resource not-found state |
| Conflict | Preserve draft; explain refresh/review action |
| Rate limited | Show wait/retry guidance; respect Retry-After |
| Temporary read failure | Show recoverable error with safe retry |
| Mutation outcome unknown | Preserve operation reference; provide status resolution |
| Unexpected error | Show a generic support message and request ID |

An error must not be rendered as an empty collection, default dashboard metric, zero balance or "no records" state.

### 18.3 React/Next.js boundaries

- Use route-level error boundaries for unexpected render/runtime failures.
- Use feature-level error UI for recoverable query/mutation failures.
- Use a not-found boundary for missing/hidden resources.
- Use a global fallback only for unexpected failures; do not make it the only error UX.
- Server Component/loader errors must be mapped without serializing internal exception details.
- A client error boundary does not catch every server/async/transport failure; data and mutation paths need explicit handling.
- Reset/retry must have a defined effect and must not blindly replay a critical mutation.

### 18.4 Form errors

Preserve user input after validation or safe server failure. Clear only fields that the user explicitly changes or after a confirmed successful save. On 409/412, preserve the draft and follow FRONTEND-STATE-MANAGEMENT.md's version conflict flow.

## 19. Request IDs, correlation and observability

Every request receives a server-controlled request ID. It should be:
- opaque and non-secret;
- bounded in length;
- safe for logs/headers;
- propagated through the current request's application/use-case spans;
- included in the error envelope and X-Request-Id response header.

For asynchronous work, propagate appropriate correlation, causation, job, outbox/inbox, provider and operation identifiers. Do not treat a request ID as a durable business-operation ID.

### 19.1 Safe structured log fields

Allow-listed fields may include:
- timestamp, service, environment and component;
- request_id, trace_id, span_id and correlation_id;
- route template and HTTP method;
- stable error code/category and response status;
- operation/job/event ID where safe;
- dependency name and normalized provider error category;
- retry attempt, duration and terminal/retryable classification;
- tenant/organization opaque reference only where approved and access-controlled.

Do not log:
- passwords, OTPs, access/session/refresh tokens or cookies;
- payment card/bank credentials, gateway secrets or webhook signatures;
- full identity documents or private document contents;
- raw request/response bodies by default;
- raw SQL or Prisma query parameters;
- unredacted phone/email/address or unnecessary tenant data;
- arbitrary exception messages from untrusted upstream payloads.

### 19.2 Metrics

Use bounded labels such as service, route template, method, status class, stable error code, provider category and job type. Never use user IDs, emails, phone numbers, property IDs, raw request IDs or free-form message text as metric labels.

Alert on error rate/latency, payment unknown-state age, job backlog/retry exhaustion, dead-letter growth, failed mandatory audit writes and authorization anomaly patterns. Refer to OBSERVABILITY.md for dashboard and alert ownership.

## 20. Security and privacy requirements

- Public messages must not disclose tenant/property existence or account enumeration signals.
- Error details must not echo submitted passwords, OTPs, tokens, document values or payment details.
- Never return raw stack traces, SQL, Prisma errors, provider payloads or internal paths in production.
- Error-reporting vendors receive only approved redacted metadata.
- Restrict access to traces and logs because correlation IDs may be linkable to users/organizations.
- Support users receive only the information permitted by ADMIN-GOVERNANCE.md and case scope.
- Error exports and incident evidence follow DATA-LIFECYCLE.md and AUDIT-LOGGING.md.
- Rate-limit repeated malformed/auth/payment requests without exposing internal thresholds where that would enable abuse.
- Do not store sensitive error payloads in localStorage, analytics, query keys or URLs.

## 21. Special cases and edge conditions

### 21.1 Client abort after server commit

Browser navigation or AbortController cancellation does not guarantee the server stopped processing. For critical commands, the client must resolve the operation using the same operation/idempotency reference before starting another command.

### 21.2 Malformed success response

If the server returns a 2xx response with invalid JSON or an invalid DTO, the frontend must treat it as a protocol/response error. For a mutation, do not conclude that the server failed to commit; query the operation/resource status.

### 21.3 Partial batch failure

Batch APIs must define per-item success/failure results and overall HTTP semantics. Do not return an undifferentiated success if some critical items failed. Include stable item references that the caller is authorized to see. Financial batches must define whether all-or-nothing transaction semantics apply or whether each item is independently committed.

### 21.4 Multi-step workflow

If a workflow can durably complete some steps before a later step fails, represent progress and compensation explicitly. Do not return a generic failure that encourages the client to restart the entire workflow. Use operation status, saga/compensation and reconciliation where specified by the owning module.

### 21.5 Optional dependency degradation

If search indexing, analytics or telemetry fails, preserve core property/financial writes where the architecture permits and recover the projection asynchronously. If a dependency is essential for safe authorization, file scanning or payment verification, fail closed rather than bypassing the control.

### 21.6 Shutdown and deployment

A process may receive shutdown while a request or worker is executing. Stop accepting new work, allow bounded completion or release leases safely, persist operation state and reconcile ambiguous writes. Do not convert an interrupted request into an assumed rollback.

## 22. Error ownership and source-of-truth matrix

| Concern | Canonical document |
|---|---|
| JSON success/error envelope and DTO contracts | API-CONTRACTS.md |
| Route HTTP status expectations | API-ROUTES.md |
| Application use-case/domain error mapping | API-BUSINESS-LOGIC.md and this document |
| Business meaning and permitted transitions | BUSINESS-RULES.md, STATE-MACHINES.md |
| Authentication/session failure | AUTHENTICATION.md, VERIFICATION-FLOWS.md |
| Permission and scope denial | ROLE-PERMISSIONS-MATRIX.md, ADMIN-GOVERNANCE.md |
| Payment/provider outcome | PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md |
| Idempotency, inbox/outbox and event failures | WEBHOOKS-AND-IDEMPOTENCY.md, BACKGROUND-JOBS.md |
| Frontend error state and cache recovery | FRONTEND-ARCHITECTURE.md, FRONTEND-STATE-MANAGEMENT.md |
| Logs, traces, metrics and alerting | OBSERVABILITY.md |
| Incident actions | INCIDENT-RUNBOOKS.md |
| Data preservation/deletion | DATA-LIFECYCLE.md, BACKUP-AND-DISASTER-RECOVERY.md |

When two documents disagree, do not let an implementation agent choose arbitrarily. Record the conflict, update the owning canonical document and link the resolution from the affected documents.

## 23. Required test matrix

### 23.1 Transport and envelope tests

- Every API error serializes the canonical envelope.
- success is false and stable code is present.
- meta.requestId is present and matches X-Request-Id.
- No production response contains stack traces, SQL, Prisma codes, provider payloads or secrets.
- 400, 401, 403, 404, 409, 412, 413, 415, 422, 428, 429, 500, 502, 503 and 504 mappings are tested where applicable.
- Unknown/malformed error responses are handled safely by the client.
- 2xx responses are validated against their success DTO.

### 23.2 Validation and security tests

- Zod errors map to safe public field paths.
- Raw submitted values are never echoed for sensitive fields.
- Registration/login/recovery resist account enumeration.
- Inaccessible cross-organization resources follow concealment policy.
- Session revocation and role downgrade prevent further protected access.
- Rate-limit responses include appropriate safe retry metadata.
- Error telemetry redacts secrets and sensitive personal data.

### 23.3 Domain and persistence tests

- Domain conflicts map to stable codes and status.
- Concurrent unique inserts map safely after database constraint enforcement.
- Version mismatch maps to 412 without overwriting another user's change.
- Deadlock/serialization retries are bounded and operation-safe.
- An uncertain DB commit resolves by operation identity rather than blind command replay.
- Mandatory audit/outbox failure rolls back the protected transaction where required.
- Unknown Prisma/database errors map to INTERNAL_ERROR and create restricted diagnostics.

### 23.4 Payment and idempotency tests

- Gateway timeout after possible acceptance remains outcome-unknown.
- Browser redirect cannot produce confirmed payment UI without server verification.
- Same idempotency key/fingerprint does not create a second charge.
- Same key with different fingerprint returns conflict.
- A duplicate webhook does not duplicate payment, allocation, ledger or receipt.
- Refund timeout does not create a second refund.
- Unknown status remains visible until reconciliation/manual resolution.
- A failed receipt notification does not change confirmed payment state.
- Recovery after DB/network interruption preserves original provider references and ledger integrity.

### 23.5 Worker and frontend tests

- Retryable worker errors use bounded backoff.
- Permanent validation/invariant failures do not retry forever.
- Dead-letter replay preserves original logical identity.
- Worker shutdown does not lose durable work.
- Frontend never converts failed reads into empty states.
- Unauthorized/forbidden/not-found states remain distinct where disclosure permits.
- Form drafts survive validation and conflict errors.
- Payment/refund unknown states preserve operation identity.
- Polling stops on terminal state, unmount, logout and timeout.
- Error boundaries provide recovery without replaying critical writes.

Use real PostgreSQL for transaction/constraint/idempotency tests and deterministic fake provider adapters for failure injection. Use provider sandbox tests for adapter contract verification, not as a substitute for deterministic local tests.

## 24. Operational response and escalation

Every error class requiring action must have:
- an owning service/team role;
- severity criteria;
- a dashboard/alert where operationally important;
- a first safe diagnostic action;
- a containment/recovery procedure;
- a rule for customer/support communication;
- a post-incident evidence and review process.

Examples:
- Payment outcome-unknown spike: pause unsafe retries, inspect provider health, reconcile attempts and follow payment runbook.
- Database connection exhaustion: protect capacity, inspect pool/slow queries and avoid uncontrolled retry storms.
- Cross-organization authorization anomaly: contain access, preserve evidence, escalate as a security incident.
- Worker dead-letter growth: identify job type and error class, do not mass replay before correcting root cause.
- Audit write failure: stop the affected mandatory-audit mutation path; do not bypass audit persistence.

Follow INCIDENT-RUNBOOKS.md and ADMIN-GOVERNANCE.md. Never ask support staff to resolve a financial discrepancy by directly editing or deleting immutable records.

## 25. Implementation sequence

1. Confirm API-CONTRACTS.md envelope and details schema.
2. Review HTTP status mapping against API-ROUTES.md.
3. Define shared internal error code/category types in the approved contracts/domain location.
4. Implement explicit adapters for Zod, session/auth, authorization, domain, Prisma and provider failures.
5. Implement one shared Route Handler error serializer with request ID propagation.
6. Implement typed frontend API errors and feature-specific recovery states.
7. Implement worker failure classification and durable retry/dead-letter behavior.
8. Add payment/refund unknown-outcome handling against provider operation resources.
9. Add structured logging/metrics/traces with redaction.
10. Add the transport/domain/payment/worker/frontend test matrix.
11. Verify runbook links, alert owners and support messaging.
12. Update API contracts and related docs when a new error code or status is introduced.

Do not introduce a large third-party error framework until a concrete need exists. Small typed contracts and explicit mapping functions are sufficient for the modular monolith.

## 26. Decisions requiring approval

1. Whether the API error detail field uses dotted paths or JSON Pointer; default in this document is dotted public DTO paths.
2. Whether retryable/outcome/operationId are included directly in the canonical envelope or conveyed through endpoint-specific headers/body data.
3. The canonical operation-status resource pattern for long-running or outcome-unknown commands.
4. Final domain-specific error code catalogue for invoice, tenancy, application, deposit, moderation and organization operations.
5. Which resource classes use 404 concealment instead of 403.
6. Retry-After policy and maximum client-visible retry windows.
7. Which database transient failures may be retried internally for a specific use case.
8. Error telemetry provider, retention, redaction and access-control settings.
9. Support-facing diagnostic views and case permissions.
10. Batch operation semantics and partial result envelope, if batch APIs are introduced.

Record decisions in ADR.md and update API-CONTRACTS.md/API-ROUTES.md. Until approved, implement only the stable existing envelope and documented route semantics; do not invent undocumented client-visible fields.

## 27. AI and developer implementation instructions

- Read API-CONTRACTS.md before changing any error response.
- Read API-ROUTES.md before mapping an endpoint's HTTP status.
- Read BUSINESS-RULES.md and STATE-MACHINES.md before inventing a domain error.
- Keep domain/application errors transport-independent.
- Never return raw exception objects or serialize Prisma/provider errors.
- Never log passwords, OTPs, sessions, payment secrets, private documents or unnecessary PII.
- Never convert a failed request into an empty list, zero amount or default permission.
- Never assume a timeout means a write rolled back.
- Never automatically retry a non-idempotent mutation.
- Preserve idempotency/operation identity for unknown outcomes.
- Do not weaken tenant isolation to make error messages more specific.
- Use a generic public message for identity enumeration-sensitive endpoints.
- Add tests for each new error code, HTTP mapping, retry rule and recovery state.
- Do not claim the proposed infrastructure exists until it is implemented and verified.

The quality bar is not simply that an error is caught. The quality bar is that Nestora tells the caller only what is safe and useful, preserves the true business outcome, makes the failure diagnosable, and provides a recovery path that cannot duplicate or corrupt a durable operation.
