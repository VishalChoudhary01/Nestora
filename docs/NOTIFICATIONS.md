# Nestora — Notifications Architecture

**Status:** Target architecture and implementation specification  
**Applies to:** Web application, API, background workers, tenant portal, organization workspace, and platform operations  
**Primary market:** India; INR; Asia/Kolkata  
**Related specifications:** PRD, AUTHENTICATION, VERIFICATION-FLOWS, AUTHORIZATION, ROLE-PERMISSIONS-MATRIX, API-BUSINESS-LOGIC, BACKGROUND-JOBS, WEBHOOKS-AND-IDEMPOTENCY, FILE-STORAGE, PAYMENT-INTEGRATION, PAYMENT-RESILIENCE-AND-RECOVERY, SECURITY, DATABASE-SCHEMA, TESTING, DEPLOYMENT, MOBILE-APP-ARCHITECTURE, LOCALIZATION-AND-I18N

> This document specifies the intended notification system. It does not claim that providers, templates, queues, or delivery infrastructure are already implemented. Where a policy requires a product decision, it is marked **OPEN DECISION** rather than silently assumed.

---

## 1. Purpose

Nestora needs reliable, secure, observable communication for account verification, rental operations, payments, maintenance, marketplace activity, and platform governance.

Recipient language and template fallback follow `LOCALIZATION-AND-I18N.md`: use the approved recipient communication preference where available, retain template/version evidence, and never alter the legal or financial meaning of a message to fit a translation.

The notification system must:
- deliver the right message to the right verified destination;
- distinguish security-critical messages from optional product updates;
- preserve tenant and organization isolation;
- avoid duplicate or misleading financial notifications;
- tolerate provider timeouts, outages, throttling, delayed callbacks, and worker restarts;
- record what Nestora attempted and what the provider reported without claiming that provider acceptance guarantees human receipt;
- respect user preferences and legally required communication rules;
- prevent sensitive data from leaking through email, SMS, push payloads, logs, or shared devices.

Notifications are a communication side effect. They are not the source of truth for invoices, payments, tenancy, access, or workflow state.

## 2. Scope

### In scope
- In-app notification centre and unread counts.
- Transactional email.
- SMS, including OTP and security messages.
- Future web push and mobile push behind provider adapters.
- Templates, localization, preferences, consent, suppression and quiet hours.
- Durable enqueueing, retries, deduplication, delivery callbacks and reconciliation.
- Auditability, retention, observability, abuse prevention and operations.

### Out of scope
- Marketing campaign automation and bulk promotional messaging in the first release.
- Chat, WhatsApp or voice calls unless separately approved.
- Treating email/SMS as a substitute for in-app authorization or legally required document service.
- Provider-specific behavior leaking into domain business logic.

## 3. Core design principles

1. **Persist domain truth first.** Commit the business transaction before dispatching a notification.
2. **Transactional enqueue.** Use a database outbox or equivalent durable intent so a committed domain event cannot be lost between database commit and queue publish.
3. **At-least-once processing.** Workers and providers can receive repeated attempts. Deduplication and idempotent state transitions are mandatory.
4. **No exactly-once delivery claim.** Network ambiguity makes exactly-once human delivery impossible to guarantee.
5. **Provider acceptance is not delivery.** Persist the canonical `delivery_status` vocabulary: `queued`, `processing`, `sent`, `delivery_unknown`, `delivered`, `failed_retryable`, `failed_terminal`, `cancelled`. Provider-specific outcomes are normalized into this vocabulary and attempt evidence.
6. **Channel-aware policy.** OTP, receipts, reminders, alerts and promotional content have different consent, urgency and retry rules.
7. **Minimum necessary content.** Sensitive details belong behind an authenticated Nestora link, not in a push preview or SMS.
8. **Authorization at read time.** A notification does not grant access to the referenced resource.
9. **Tenant isolation.** Every organization-scoped notification and delivery is scoped and authorized server-side.
10. **Observable failure.** Exhausted, suppressed and ambiguous deliveries must be measurable and recoverable.

## 4. Notification taxonomy and priority

Every notification must declare a stable event/type key, category, priority, allowed channels, template version, recipient-resolution policy, deduplication key, and expiry policy.

| Category | Examples | Priority | Default channel policy |
|---|---|---|---|
| Authentication/security | OTP, new sign-in alert, password reset, contact change | Critical | SMS/email as defined by verification policy; never optional marketing |
| Financial transaction | Payment receipt, refund update, invoice issued | High | In-app plus eligible transactional email/SMS |
| Rental operations | Rent due/overdue, agreement action, maintenance update | High/normal | In-app plus user-configured eligible channel |
| Marketplace | Application/viewing status, listing update | Normal | In-app; optional transactional email |
| Organization collaboration | Invitation, role change, task assignment | Normal | In-app plus invitation email where needed |
| Platform trust/safety | Moderation action, account restriction, appeal update | High | In-app plus approved transactional channel |
| Product education/marketing | Product tips, announcements, offers | Low | Out of initial transactional scope; requires separate consent and suppression |

Priority is an operational scheduling hint, not permission to bypass verification, consent, legal restrictions or authorization.

## 5. Recipient identity and address resolution

### 5.1 Recipient types
- User account recipient: a verified account identity.
- Organization recipient: resolve to currently active members with a specific permission or responsibility.
- Tenant/contact recipient: resolve through the tenancy/contact relationship and approved communication destination.
- Platform operator recipient: resolve only through platform role and on-call policy.
- Public visitor: no private notification destination unless they explicitly submit and verify one for a defined flow.

### 5.2 Resolve at dispatch time
For delayed notifications, recipient eligibility can change after the event:
- membership may be revoked;
- a user may leave an organization;
- tenant association may end;
- phone/email may be changed or unverified;
- a notification preference may be updated;
- an account may be suspended or deleted.

Store a stable recipient identity and event context, then re-check current eligibility and destination policy before dispatch. Do not blindly send to an old address copied into a long-lived job payload.

### 5.3 Address snapshots
For audit and provider callback correlation, a delivery record may store a masked destination snapshot and a protected encrypted destination snapshot only where operationally necessary. Do not expose raw addresses in ordinary logs or analytics. Define encryption key access, retention and deletion policy.

### 5.4 No destination guessing
Never infer a tenant's phone/email from a property owner, another household member, a public listing, or a prior unrelated application. Shared contact destinations require explicit association and authorization.

## 6. Channel architecture

Use a channel-neutral notification orchestration layer with channel adapters.

```text
Domain use case
   |
   | database transaction
   +--> domain records / audit records
   +--> notification intent (outbox)
                 |
          outbox dispatcher
                 |
          durable job queue
                 |
       notification orchestrator
          /       |       \
       in-app    email     SMS
          |        |        |
       database  provider  provider
                 callbacks / status polling
```

The orchestration layer owns policy, rendering, deduplication, expiry, retry classification and delivery state. Adapters own provider-specific request/response mapping, authentication, rate-limit handling and callback verification.

### 6.1 Initial channel priority
- In-app notifications are first-party and persisted in PostgreSQL.
- Email and SMS use provider adapters; provider selection is configuration, not domain code.
- Push is a future adapter and must not block the initial release.
- A channel failure must not roll back a committed rent invoice, payment or maintenance update.

### 6.2 Provider abstraction
Define narrow TypeScript contracts. Avoid a lowest-common-denominator abstraction that removes provider capabilities needed for reliable delivery.

```ts
type NotificationChannel = "in_app" | "email" | "sms" | "web_push" | "mobile_push";

type ProviderSendResult =
  | { outcome: "accepted"; providerMessageId: string; acceptedAt: Date }
  | { outcome: "rejected"; code: string; retryable: boolean; safeMessage: string }
  | { outcome: "unknown"; code: string; safeMessage: string };

interface NotificationChannelAdapter {
  send(input: {
    deliveryId: string;
    destination: string;
    rendered: RenderedNotification;
    idempotencyKey?: string;
  }): Promise<ProviderSendResult>;
}
```

An adapter must never return accepted if it only queued a local request without receiving provider acceptance. If the provider response is ambiguous, return unknown and let reconciliation determine whether another attempt is safe.

## 7. Canonical notification event contract

Domain modules must publish semantic events, not pre-rendered provider messages.

Example:

```ts
type NotificationEvent<TPayload> = {
  eventId: string;
  eventType: string;
  eventVersion: number;
  occurredAt: string; // ISO-8601 UTC
  tenantScope?: { organizationId: string };
  subject: { type: string; id: string };
  actor?: { userId: string; actorType: "user" | "system" };
  correlationId: string;
  causationId?: string;
  payload: TPayload;
};
```

Requirements:
- Use an immutable event ID and explicit version.
- Payload contains the minimum fields required to resolve recipients and render a message.
- Never include passwords, OTP values, session tokens, payment credentials, full identity documents or signed storage URLs in generic event payloads.
- Validate payloads at the worker boundary with versioned Zod schemas.
- Unknown event versions go to a quarantined/dead-letter state; do not guess how to interpret them.
- Event payloads must not be treated as authorization proof.

## 8. Notification lifecycle and delivery state

Separate the logical notification from each channel delivery. One notification may have multiple recipients or channels, each with its own lifecycle.

### 8.1 Logical notification
- `created`: durable notification intent recorded.
- `eligible`: recipient and policy evaluation completed.
- `suppressed`: intentionally not sent (preference, consent, invalid destination, policy).
- `expired`: event is no longer useful.
- `completed`: all required channel outcomes are terminal.

### 8.2 Persisted delivery lifecycle

The exact PostgreSQL enum is `delivery_status` from `DATABASE-SCHEMA.md` Section 4:

- `queued`: durable delivery record is waiting for dispatch (the conceptual “pending” state).
- `processing`: a worker currently holds the delivery lease.
- `sent`: the provider accepted the send request. It is not proof of delivery to a device/person (the conceptual “accepted” outcome).
- `delivered`: the provider supplied authenticated delivery evidence, where supported.
- `delivery_unknown`: the provider may have accepted the request, but the result is ambiguous (the conceptual “unknown” outcome).
- `failed_retryable`: a transient failure remains eligible for policy-bounded retry.
- `failed_terminal`: a permanent failure or exhausted retry policy; a provider bounce is normalized here with a safe provider reason code.
- `cancelled`: the channel was intentionally suppressed or expired before dispatch, with a safe reason code such as `suppressed_preference`, `suppressed_consent`, `suppressed_policy` or `expired_before_dispatch` and no provider attempt where none occurred.

The words `pending`, `accepted`, `bounced`, `unknown`, `suppressed` and `expired` are conceptual/provider outcomes, not additional persisted enum values. A provider bounce is preserved in the authenticated callback inbox and safe attempt/delivery evidence; it does not require a separate `bounced` enum.

Do not collapse `sent` and `delivered`. Some providers do not supply delivery receipts; in that case `sent` may be the strongest available evidence. Logical notification outcomes (`created`, `eligible`, `suppressed`, `expired`, `completed`) are orchestration decisions, not values in `delivery_status`.

### 8.3 State transition rules
- Only a worker holding a valid lease may transition pending to processing.
- Callback events may advance accepted to delivered/bounced, but must be authenticated and correlated to a known provider message.
- A late callback must not regress a terminal state.
- A retry creates a new `notification_delivery_attempts` row with the next attempt number; it does not erase prior attempt history. See DATABASE-SCHEMA.md §12.10 and DATABASE-CONSTRAINTS.md §21.13.
- A provider timeout after request transmission produces unknown unless the adapter can prove no request was accepted.
- Retry unknown only when provider idempotency or a status lookup makes duplicate delivery acceptably safe. Otherwise reconcile or require manual policy.

## 9. Template system

Templates are versioned, typed and channel-specific.

Each template definition includes:
- stable key and version;
- locale and fallback locale;
- category and priority;
- allowed channel(s);
- subject/body or push title/body;
- typed variable schema;
- text and HTML variants for email;
- plain-text SMS variant;
- deep-link route key (not arbitrary URL);
- sensitivity classification;
- expiry and preference policy;
- owner and review status.

### 9.1 Rendering rules
- Validate variables before rendering.
- HTML-escape untrusted values; use safe template rendering with no arbitrary code evaluation.
- Sanitize rich content if any is supported.
- Do not interpolate user-provided HTML.
- Do not put secrets, full account identifiers, complete bank details or sensitive tenant data in subject lines or push previews.
- SMS must be concise and must not contain credentials or a long-lived access link.
- Use absolute, allowlisted application URLs generated by the server. Reject untrusted redirect targets.
- Store template version and locale used on each delivery for reproducibility.

### 9.2 Template governance
Production template edits require review and tests. Security and financial templates require domain-owner approval. Maintain change history and rollback to a prior version. Do not edit historical delivery content when a template changes.

## 10. Localization, timezone and formatting

- Default locale may be English (India), with localization architecture from the first release.
- **OPEN DECISION:** confirm supported launch languages and whether Hindi is launch-critical.
- Store timestamps in UTC; render local time using the recipient's configured timezone, falling back to Asia/Kolkata.
- Format money using currency-aware integer minor units/decimal-safe arithmetic; never JavaScript floating-point calculations.
- INR display uses Indian grouping where appropriate (for example ₹1,25,000), but machine payloads retain ISO currency and integer minor units.
- Dates must be explicit and unambiguous; include timezone or local context for deadlines.
- Never assume all users are in the same timezone merely because the first market is India.

## 11. Preferences, consent and mandatory messages

Preferences are channel- and category-specific, not one global on/off switch.

Potential preference dimensions:
- channel: in-app, email, SMS, web push, mobile push;
- category: security, financial, rental operations, marketplace, collaboration, product updates;
- quiet hours and timezone;
- language;
- device-level push permission.

### 11.1 Mandatory vs optional
The system must distinguish:
- security/verification messages necessary to complete an explicitly requested account action;
- transactional notices necessary to operate a service or communicate a financial/rental event;
- optional product updates and promotional messages.

A user preference must not suppress a message where applicable law or a necessary security flow requires it. Conversely, calling a message transactional does not automatically make it legally exempt from consent rules. Legal review is required before enabling promotional communications.

### 11.2 Consent record
Where consent is required, record:
- user/recipient;
- purpose and channel;
- consent status;
- policy/version shown;
- timestamp;
- source and capture context;
- withdrawal timestamp and method.

Do not infer consent from account creation, a preselected checkbox, or a business relationship unless legal review confirms the basis.

### 11.3 Quiet hours
- Quiet hours apply to eligible non-urgent notifications.
- OTP and security flows follow the verification policy and applicable law/provider rules.
- Criticality must not be user-configurable to bypass quiet hours.
- Queue delayed notifications until the next permitted window; re-check expiry before sending.
- **OPEN DECISION:** choose default quiet-hour window and user timezone setting behavior.

## 12. In-app notification centre

In-app notifications are durable application records, not transient toast messages.

Minimum behavior:
- list newest first with cursor pagination;
- unread count;
- mark one read;
- mark all read;
- archive/dismiss where product policy permits;
- filter by category;
- safe deep link to the related resource;
- empty, loading, error and stale states;
- accessible keyboard and screen-reader behavior.

### Security
- Query only notifications belonging to the authenticated recipient.
- Verify resource authorization again when opening a deep link.
- Do not expose another organization member's private notifications to an owner merely because both share an organization.
- Organization-wide announcements must be explicitly modeled with audience membership and visibility policy.
- Never rely on opaque IDs as authorization controls.

### Read state
Read state is per recipient. A notification sent to five organization members must not become read for all when one member opens it.

### 12.1 Live in-app updates — Server-Sent Events

**Selected protocol:** Server-Sent Events (SSE) over the authenticated, same-origin Next.js Route Handler. Use the browser `EventSource` API. The initial launch does not need WebSockets because notification updates flow from server to browser only.

**Canonical stream routes** (the `/api/v1` prefix is applied by the versioned API mount):
- `GET /tenant/me/notifications/stream` — tenant self-service stream; recipient identity is derived from the authenticated session and tenant-profile relationship.
- `GET /organizations/{organizationId}/notifications/stream` — workspace stream; requires the same active organization membership and `notification.read` permission as the corresponding list endpoint.

**Event contract**

The stream is an invalidation channel, not a second notification API. It may emit:
- `ready` — stream is authenticated and subscribed;
- `notification.changed` — a notification may have been created or changed;
- `sync.required` — client should refresh list and unread count;
- periodic SSE comment heartbeats, which are not application events.

Application event payloads are intentionally generic (for example, `{"kind":"sync_required"}`). Do not send title/body, resource details, payment amounts, tenant identifiers, phone/email, notification preference values or signed URLs over the stream. The client refreshes the existing authenticated, recipient-scoped list and unread-count endpoints after an event.

**Server flow**

1. Authenticate the secure same-origin session and derive the recipient ID server-side. Never accept a recipient ID, tenant profile ID, organization membership ID or Redis channel name from query parameters.
2. For workspace streams, authorize current organization membership and `notification.read` before opening the stream.
3. Derive an environment-prefixed per-recipient channel using an HMAC of the internal user ID, not a raw ID or contact value.
4. Register the local SSE subscriber with Redis Pub/Sub before emitting the initial `ready` and `sync.required` events. This ordering closes the subscribe-versus-initial-fetch race.
5. When a durable notification record commits, its post-commit publisher emits a small invalidation signal to the recipient channel. Failed Pub/Sub publication does not roll back the notification or primary business transaction.
6. Send heartbeat comments at a bounded interval, clean up local listeners/subscriptions on disconnect/abort, and revalidate session validity during long-lived connections.
7. Close the stream on session revocation, authorization loss, deployment shutdown or the platform function-duration boundary.

**Delivery and recovery semantics**

Redis Pub/Sub is at-most-once and messages can be lost while a subscriber or publisher is disconnected. It is only a wake-up hint:
- on initial stream open and every reconnect, the client fetches the current notification list and unread count from PostgreSQL-backed APIs;
- on every `notification.changed` or `sync.required` event, the client coalesces refresh requests and reads authoritative state from those APIs;
- on browser tab visibility/focus restoration, refresh unread state;
- run a bounded low-frequency reconciliation fetch even while SSE appears connected, so a missed Pub/Sub publish cannot leave the badge stale indefinitely;
- while SSE is disconnected, use bounded polling with jitter until the stream is healthy again;
- do not promise durable replay from Pub/Sub or treat `Last-Event-ID` as proof that no events were missed.

**Browser behavior**

Use one EventSource per active authenticated notification scope, not one per component. Share the connection at the application shell/provider boundary. Native EventSource reconnects after a stream drop; use the server's `retry` hint and client-side backoff/jitter for custom fallback polling. On reconnect, re-authenticate and refresh the initial snapshot. Coalesce bursts so a burst of events triggers one refresh rather than one HTTP request per message.

**Runtime and security**

- The browser connects to a same-origin API route using secure session cookies; no bearer token or session secret goes in the URL.
- The Route Handler sends `Content-Type: text/event-stream`, disables intermediary buffering/caching where supported, and uses `Cache-Control: no-cache, no-transform`.
- A Vercel Function stream ends at the configured platform maximum duration. Treat this as normal; EventSource reconnect and database resynchronization are mandatory, not optional. Configure a route-level duration supported by the selected Vercel plan and test it in the deployed environment.
- Use a process-local subscriber hub to multiplex recipient subscriptions onto dedicated Redis subscriber connections per function instance. Do not create an unbounded Redis connection per notification or per React component. Instance-local memory is an optimization only; every instance receives the relevant Redis signal and reconnect resynchronizes from PostgreSQL.
- Redis channels are environment-prefixed and HMAC-derived. Publisher/subscriber credentials use least-privilege ACLs. Pub/Sub messages contain only generic invalidation metadata.
- Enforce connection admission/rate limits, session revalidation, organization scope checks, safe origin policy, heartbeat cleanup and metrics without high-cardinality user labels.

The selected architecture provides near-real-time UI refresh, not a guarantee that a particular event is delivered to a browser. The durable notification record and the authorized list/unread APIs remain the correctness boundary.

## 13. Notification preferences API and user experience

Expose authenticated endpoints through the existing `/api/v1` contract conventions. Exact paths must be reconciled with API-ROUTES.md before implementation.

Candidate operations:
- retrieve current user's notification preferences;
- update allowed preference fields;
- list in-app notifications;
- open the appropriate authenticated SSE notification stream for live invalidation updates;
- retrieve unread count;
- mark a notification read;
- mark all notifications read;
- register/revoke a push subscription/device token (future scope).

Validation:
- reject unknown preference keys;
- enforce category/channel allowlists;
- validate quiet-hour timezone and ranges;
- do not let a user edit another user's preferences;
- platform operators cannot silently change a user's consent preference through ordinary support access;
- record consent changes in audit history where required.

## 14. OTP and verification messages

OTP is a security credential and is governed primarily by AUTHENTICATION.md and VERIFICATION-FLOWS.md.

Rules:
- Generate OTP using a cryptographically secure random generator.
- Store only a keyed hash or appropriately protected verifier, never plaintext OTP.
- Keep short expiry, attempt limits, resend throttling and abuse controls.
- Do not place OTP in generic notification records, outbox payloads, analytics or logs.
- The verification service may pass the OTP to a narrowly scoped SMS/email adapter in memory; do not persist it in a general-purpose job payload unless an approved encrypted secret-delivery design explicitly requires it.
- If asynchronous delivery is required, use a purpose-built encrypted, short-lived secret envelope with strict access, expiry and deletion. Prefer an architecture that avoids durable plaintext secrets.
- Do not invalidate a potentially delivered OTP solely because the provider request timed out; reconcile delivery ambiguity according to VERIFICATION-FLOWS.md.
- Resend behavior must not create multiple simultaneously valid codes unless explicitly specified.
- OTP delivery failure must not disclose whether a phone number or email is registered.
- Mask destination in UI and logs.

**Critical:** A notification saying “Your phone is verified” must only be generated after the verification state transition commits.

## 15. Financial and rental notification rules

### 15.1 Payment receipt
- Generate only after the server has accepted verified provider evidence or an authorized offline-payment confirmation.
- A browser return URL is not proof of payment.
- Include amount, currency, reference and a secure route to the receipt.
- Do not send a successful-payment message for pending, unknown, initiated or merely authorized states.
- If payment is later reversed/refunded, send a separate correction/refund event; never rewrite history.

### 15.2 Invoice and rent reminders
- Generate from persisted invoice and due-date state.
- Re-check invoice balance and status at dispatch time.
- Suppress reminders if invoice is voided, fully paid, disputed under a policy that pauses reminders, or otherwise ineligible.
- Avoid exposing other occupants' balances or private details.
- Apply configurable reminder schedule and deduplication window.
- A reminder must not itself alter invoice due date, fees or payment state.

### 15.3 Refunds and deposits
- Notify only on authoritative refund/deposit state transitions.
- Distinguish refund requested, processing, succeeded, failed and unknown.
- Do not claim funds have reached a bank account solely because a refund request was accepted by the gateway.
- Include expected timing only when supported by provider policy and clearly framed as an estimate.

### 15.4 Maintenance and agreement events
- Resolve recipients using current tenancy, property assignment and organization permission scope.
- Do not disclose maintenance photos or agreement contents through public notification links.
- Use authenticated deep links and re-check access when opened.

## 16. Deduplication and idempotency

Every logical notification must have a deterministic idempotency key based on the semantic event and intended recipient, for example:

`eventId + recipientId + notificationType + channel`

Requirements:
- enforce uniqueness in PostgreSQL;
- do not rely on in-memory locks;
- use provider idempotency where supported;
- retain attempt history;
- prevent duplicate notification creation when outbox events are replayed;
- distinguish legitimate repeat reminders from duplicate processing by including a schedule occurrence/window identifier;
- do not deduplicate distinct payment/refund state transitions merely because they refer to the same invoice.

Example database uniqueness:
`UNIQUE(event_id, recipient_id, notification_type, channel)`

A notification retry must reuse the same logical delivery ID and safe provider idempotency key when provider semantics permit. A deliberate new reminder is a new event/occurrence.

## 17. Retry, rate limit and dead-letter policy

Classify failures:
- transient network error, provider 5xx, temporary rate limit: retry with exponential backoff and jitter;
- provider 429: honor Retry-After within bounded policy;
- invalid destination, malformed request, unsupported template: terminal failure or suppression;
- authentication/secret error: pause affected provider and alert operators; do not hammer retries;
- ambiguous timeout: mark unknown and reconcile before resending if duplicate delivery matters;
- expired notification: expire rather than send stale content.

Policy requirements:
- bounded attempts and maximum elapsed time by category;
- per-provider and per-destination rate limits;
- priority queues or fair scheduling to prevent OTP backlog from being blocked by bulk work;
- circuit breaker for unhealthy providers;
- dead-letter queue with reason, safe payload reference and replay controls;
- replay must preserve original idempotency identity and re-check recipient eligibility/preferences;
- never log full provider request bodies when they contain PII.

Numerical retry intervals and attempt limits belong in provider/category configuration and must be validated in load tests before production. Do not invent one global retry schedule for OTP, rent reminders and marketing.

## 18. Provider callbacks and delivery receipts

For providers that support callbacks:
1. Receive callback on a dedicated versioned endpoint.
2. Verify signature using raw request bytes and the correct secret.
3. Validate timestamp/replay window where supported.
4. Persist callback in a durable inbox with unique provider event ID.
5. Acknowledge only after durable acceptance.
6. Process asynchronously and correlate provider message ID to one known delivery.
7. Enforce monotonic state transitions and idempotent callback handling.

Unknown provider message IDs, invalid signatures and duplicate callbacks must be safely handled and monitored. Do not let a callback change recipient, content, or organization scope.

Provider callback is evidence about provider delivery state, not proof that the intended human read or acted on the message.

## 19. Data model guidance

Final table/column design belongs in DATABASE-SCHEMA.md. The conceptual model should include:

| Entity | Responsibility |
|---|---|
| Notification | Logical message for a recipient; category, type, subject reference, safe metadata, read/archive state |
| NotificationDelivery | Per-channel delivery lifecycle and current state |
| NotificationAttempt | `notification_delivery_attempts`; one row per provider request, with unique delivery/attempt number and immutable finalized outcome |
| NotificationPreference | Per-user category/channel preference and quiet-hour settings |
| NotificationConsent | Purpose-specific consent and withdrawal evidence where required |
| NotificationTemplate | Stable template key, locale, channel, version and review status |
| NotificationOutboxEvent | Durable intent to create/process notifications |
| ProviderCallbackInbox | Deduplicated durable callback receipt |
| PushSubscription | Future browser/native device endpoint, authenticated owner binding, provider token metadata, last-seen/expiry and revocation state |

Data constraints:
- stable IDs and UTC timestamps;
- tenant-scoped composite relationships where organization data is involved;
- recipient-scoped indexes for unread pagination;
- unique deduplication keys;
- provider message IDs unique within provider/account scope where guaranteed;
- no plaintext OTP, session token, API secret or signed URL;
- avoid copying entire invoice, tenant or agreement records into notification JSON.

Suggested indexes (validate with query plans):
- `(recipient_user_id, created_at DESC, id DESC)`;
- unique `(notification_delivery_id, attempt_number)` on `notification_delivery_attempts`;
- `(recipient_user_id, read_at, created_at DESC)`;
- `(status, next_attempt_at)` for due deliveries;
- unique `(event_id, recipient_id, notification_type, channel)`;
- unique `(provider, provider_account_id, provider_event_id)` for callback inbox.

## 20. Security and privacy

Threats include account enumeration, SMS bombing, phishing, malicious deep links, template injection, provider credential compromise, callback forgery, notification IDOR, tenant data leakage, push token theft and PII exposure in logs.

Controls:
- enforce authentication and authorization for preference and notification APIs;
- use CSRF protections for cookie-authenticated mutations;
- rate-limit OTP and destination sends by account, IP, device and destination with privacy-preserving counters;
- verify provider callback signatures;
- use secrets manager/environment secret facilities and rotate credentials;
- restrict provider API keys to minimum scopes;
- encrypt sensitive destination data at rest where retained;
- mask destinations and redact payloads in logs;
- allowlist deep-link origins and route keys;
- HTML-escape template variables;
- never include session tokens or bearer credentials in links;
- protect push subscriptions as credentials and revoke on logout/device removal;
- audit privileged template, provider and suppression changes;
- define data retention and deletion with privacy/legal review.

## 21. Observability and service objectives

Track metrics by provider, channel, category and environment without high-cardinality PII labels:
- notification intents created;
- deliveries pending/processing/accepted/delivered/failed/unknown/suppressed;
- queue age and oldest pending item;
- provider latency and error rate;
- retry count and dead-letter count;
- callback verification failures and unmatched callbacks;
- OTP request, delivery and verification conversion rates (aggregated);
- bounce and complaint rates where available;
- notification read rate for in-app messages, where product analytics permits.

Structured logs should include notification ID, delivery ID, attempt ID, event ID, provider, category, correlation ID and safe error code. Never include OTP values, raw destinations, full message body or sensitive tenant/financial data.

Define service objectives after provider selection and traffic assumptions. Do not promise a delivery SLA that depends on external telecom/email networks.

Alert on:
- sustained queue backlog or oldest-message age;
- provider authentication failures;
- sudden bounce/complaint spikes;
- OTP delivery/verification anomaly;
- callback signature failures;
- dead-letter growth;
- unexpected increase in unknown delivery outcomes.

## 22. Operations and recovery runbooks

### Provider outage
1. Confirm provider health and scope.
2. Open/adjust circuit breaker for affected provider.
3. Keep durable intents; do not drop notifications.
4. Route to an approved alternate provider only if destination, consent, security and duplicate-send policy permit.
5. Prioritize OTP/security and critical transactional traffic.
6. Reconcile unknown attempts before resending.
7. Resume gradually and monitor backlog drain.

### Queue outage
1. Preserve outbox rows in PostgreSQL.
2. Restore Redis/queue service.
3. Resume dispatcher with bounded batch size.
4. Verify idempotency before replay.
5. Monitor queue age and database pressure.

### Credential compromise
1. Disable/rotate provider credential.
2. Revoke affected callback secrets and rotate safely.
3. inspect provider logs for unauthorized sends.
4. Assess PII exposure and regulatory notification obligations.
5. Resume after controlled test send and audit approval.

### Incorrect notification sent
1. Stop affected template/event dispatch.
2. Identify recipients and content/version.
3. Preserve audit evidence.
4. Assess sensitive-data exposure and notify security/privacy owner.
5. Send correction only after approval; do not delete delivery history.
6. Add regression tests and template review control.

### Dead-letter replay
- Require operator permission and reason.
- Show masked destination, category, event age and safe failure code.
- Re-check current recipient, consent, preferences, resource status and expiry.
- Preserve original idempotency identity.
- Require additional approval for security/financial bulk replay.
- Record operator, timestamp, reason and replay result.

## 23. Testing requirements

### Unit tests
- event schema and version validation;
- recipient resolution and current eligibility;
- preference, consent and quiet-hour policy;
- template variable validation and HTML escaping;
- channel adapter result classification;
- deduplication key generation;
- state transition monotonicity;
- retry and expiry calculation.

### Integration tests
- outbox commit and dispatcher recovery;
- repeated event delivery creates one logical notification;
- multiple recipients have independent read state;
- provider acceptance and callback update the correct delivery;
- duplicate/out-of-order callbacks are harmless;
- provider timeout becomes unknown where appropriate;
- dead-letter replay re-checks current policy;
- organization membership revocation blocks future sends;
- user/workspace isolation prevents notification leakage;
- no OTP or secret appears in logs or durable generic payloads.

### End-to-end tests
- request OTP and verify without exposing the code in application logs;
- invoice issued and eligible reminder sent;
- invoice paid before scheduled reminder suppresses stale reminder;
- payment receipt only after authoritative confirmation;
- tenant opens an in-app maintenance update and is re-authorized on the destination;
- user changes notification preferences and future optional sends respect them;
- account logout/revocation removes future push delivery eligibility.

### Failure injection
- Redis unavailable after domain commit;
- worker crash after provider acceptance but before local state update;
- provider timeout with eventual provider acceptance;
- callback duplicated or delivered out of order;
- provider 429/5xx and credential rejection;
- database unavailable during callback persistence;
- destination becomes invalid between enqueue and dispatch;
- user loses organization membership while a notification is queued.

## 24. Implementation sequence

**N0 — Contracts and policy**
- Define event catalogue, recipient types, notification taxonomy and policy matrix.
- Reconcile data model and API paths with canonical documents.
- Select launch languages, providers and legal basis/consent requirements.

**N1 — Durable in-app foundation**
- Add schema, outbox integration, notification creation worker and authenticated list/read APIs.
- Implement recipient isolation, unread counts and UI states.

**N2 — Transactional email**
- Add provider adapter, reviewed templates, callbacks/bounce handling, retry and suppression.

**N3 — SMS and OTP integration**
- Integrate with verification flow using purpose-specific secret handling.
- Add abuse controls, provider ambiguity recovery and delivery observability.

**N4 — Domain notifications**
- Add invoice, payment, refund, tenancy, maintenance, invitation and marketplace event handlers.
- Ensure every handler is idempotent and reads authoritative state.

**N5 — Preferences and operations**
- Add preferences/consent UI, quiet hours where approved, provider dashboards, runbooks and alerting.

**N6 — Push (later)**
- Add web/mobile push adapters, device subscription lifecycle, revocation and privacy review.

## 25. Release gates

Do not launch transactional notifications until:
- outbox and worker recovery are tested;
- duplicate events cannot create duplicate logical deliveries;
- provider callbacks are authenticated and deduplicated;
- ambiguous sends do not trigger unsafe blind retries;
- OTP is not stored in plaintext or leaked to logs;
- destination and recipient authorization are rechecked at dispatch;
- in-app reads enforce recipient ownership;
- stale rent reminders are suppressed after payment;
- payment receipts require authoritative payment confirmation;
- templates are reviewed, versioned and escaped;
- provider outage, queue outage and dead-letter runbooks are exercised;
- retention, consent and privacy policies are reviewed for applicable Indian law and provider terms.

## 26. Open decisions

| ID | Decision | Owner / required input |
|---|---|---|
| NOTIF-OD-01 | Launch email provider and sending domain | Product/engineering; deliverability and cost |
| NOTIF-OD-02 | Launch SMS provider(s), DLT entity/template registration and sender IDs | Operations/legal; India telecom compliance |
| NOTIF-OD-03 | Launch languages and fallback behavior | Product |
| NOTIF-OD-04 | Default quiet hours and timezone preference | Product/legal |
| NOTIF-OD-05 | Exact transactional vs optional category policy | Product/legal |
| NOTIF-OD-06 | Consent capture and retention requirements by channel | Legal/privacy |
| NOTIF-OD-07 | OTP secret delivery mechanism compatible with durable workers | Security/engineering |
| NOTIF-OD-08 | Provider callback availability and delivery receipt semantics | Provider selection |
| NOTIF-OD-09 | Retention periods for notification content and provider metadata | Legal/privacy |
| NOTIF-OD-10 | Whether push is required for initial PWA launch | Product |
| NOTIF-OD-11 | Organization-level digest and escalation rules | Product |
| NOTIF-OD-12 | Provider failover rules and duplicate-send tolerance | Engineering/operations |
| NOTIF-OD-13 | Per-user/per-IP SSE connection limits, heartbeat/reconciliation cadence and fallback polling interval after load testing | Product/engineering/operations |

Do not mark these decisions complete based on assumptions. Record approved outcomes in ADRs and update this document and implementation contracts.

## 27. Cross-document consistency rules

- PRD defines user-facing notification requirements and scope.
- AUTHENTICATION.md and VERIFICATION-FLOWS.md own OTP/security verification semantics.
- AUTHORIZATION.md and ROLE-PERMISSIONS-MATRIX.md own who may view or administer notification data.
- BUSINESS-RULES.md and STATE-MACHINES.md own domain state transitions that may emit events.
- BACKGROUND-JOBS.md and WEBHOOKS-AND-IDEMPOTENCY.md own durable processing, retry and deduplication infrastructure. ADR-021 selects BullMQ 6.x + ioredis for the queue adapter.
- ADR-022 and this section own the initial SSE protocol and Redis Pub/Sub invalidation semantics; Redis Pub/Sub is best-effort and PostgreSQL APIs provide resynchronization.
- DATABASE-SCHEMA.md owns final persistence fields, keys and indexes.
- API-ROUTES.md owns exact route paths and authorization mapping.
- SECURITY.md owns platform-wide security controls.
- PAYMENT-INTEGRATION.md and PAYMENT-RESILIENCE-AND-RECOVERY.md own authoritative financial event semantics.

If this document conflicts with a canonical domain or security specification, do not silently choose one. Resolve the conflict, update the relevant ADR/source of truth, and add regression tests.

---

**Implementation rule:** A notification is a durable, policy-governed communication attempt about an authoritative Nestora event. It must never become the authority for the event itself.
