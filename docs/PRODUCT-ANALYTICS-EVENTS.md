# Nestora — Product Analytics Events Specification

**Status:** Target product-analytics instrumentation and governance contract; purposes, consent, vendors, retention and launch scope require approval  
**Product:** Nestora — India-first rental property management SaaS with an integrated rental marketplace  
**Architecture:** Modular monolith · server-validated event contracts · durable outbox · privacy-governed analytics destination  
**Scope:** Product usage, onboarding, marketplace discovery and funnel measurement, feature adoption and product experiments  
**Explicit separation:** Product analytics is not audit logging, security telemetry, operational observability, financial reporting or the authoritative business record.

**Source-of-truth ownership**
- PRD.md owns product outcomes, personas and approved feature scope.
- BUSINESS-RULES.md and STATE-MACHINES.md own business invariants and lifecycle transitions.
- SEARCH-AND-MARKETPLACE.md owns marketplace domain behavior and applicant privacy.
- REPORTING-AND-ANALYTICS.md owns operational/report metric definitions and dashboard/report calculations.
- DATA-LIFECYCLE.md owns purpose, legal basis/consent review, data inventory, retention, rights requests, deletion and downstream propagation.
- NOTIFICATIONS.md owns channel-specific notification consent and preferences; analytics consent is a separate purpose.
- SECURITY.md and AUTHORIZATION.md own security boundaries and access control.
- BACKGROUND-JOBS.md and WEBHOOKS-AND-IDEMPOTENCY.md own durable asynchronous delivery, event envelopes, deduplication and replay.
- OBSERVABILITY.md owns logs, metrics, traces, telemetry redaction and telemetry access.
- API-BUSINESS-LOGIC.md owns application use cases and transactional event production boundaries.
- This document owns the product analytics event taxonomy, schema, collection controls, identity handling, quality, governance, analysis and release requirements.

> This is a target specification. It does not claim an analytics SDK, event pipeline, warehouse, consent manager, product dashboard, experiment platform or third-party analytics provider is installed or configured. Do not select a vendor or enable tracking until Product, Privacy/Legal and Security approve purposes, notices/consent, region, processors, retention and access.

---

## 1. Purpose

Product analytics helps Nestora understand whether people can discover properties, complete onboarding, adopt useful workspace capabilities and navigate product workflows successfully. It informs product decisions; it does not decide whether a payment, tenancy, agreement, invoice, refund or occupancy fact exists.

The system should answer bounded product questions:

1. Which product journeys are started, completed, abandoned or blocked?
2. Which marketplace search and discovery experiences help users find relevant listings?
3. Where do owners and delegated staff encounter friction during workspace setup?
4. Which non-sensitive product capabilities are adopted by the intended audience?
5. Do changes to navigation, forms or onboarding improve task completion?
6. Are failures or latency preventing a user from completing a product journey?
7. Can analysis be performed with aggregated or pseudonymous data rather than tenant/applicant identity?

Every event must have a named question, purpose, owner, allowed attributes, audience, retention class and quality checks. "Track everything for future use" is not an acceptable purpose.

## 2. Non-negotiable boundaries

1. Product analytics events are not domain events, audit events, security events, logs, metrics, traces or financial records.
2. Analytics never establishes business truth. A client event named "payment completed" cannot mark an invoice paid.
3. Do not send raw domain-event payloads to an analytics provider. Produce a separately allow-listed, privacy-minimized analytics event.
4. Do not collect applicant, tenant, landlord or staff personal information merely because it is available in application state.
5. Do not collect rent amount, outstanding balance, deposit amount, bank data, provider payment identifiers, identity-document content or free-text notes in general product analytics.
6. Do not infer sensitive traits, financial vulnerability, household composition, protected characteristics or eligibility from behavior.
7. Do not use cross-site tracking, device fingerprinting, covert tracking or hidden session replay.
8. Do not treat account creation, a rental relationship, a preselected checkbox or continued use as analytics consent where consent is required.
9. Do not let analytics delivery block a critical domain transaction. A pipeline outage must not break tenancy, invoice, payment, agreement or maintenance operations.
10. Do not send an event before its required purpose/consent and suppression checks pass.
11. Do not expose individual applicant/tenant journeys in owner dashboards; use permitted, aggregated funnel measures.
12. Do not make automated credit, rent eligibility, screening, moderation or access decisions from product analytics.
13. Do not include personal IDs or unbounded attributes in metric labels.
14. Do not silently change an event's meaning or property type under the same schema version.
15. Events and downstream derived data must follow DATA-LIFECYCLE.md for access, retention, correction, export and deletion.

## 3. Event-system taxonomy

Keep these record types in separate systems and access policies.

| Record | Question answered | Example | Authority |
|---|---|---|---|
| Product analytics event | How was a product experience used? | A user submitted a marketplace search | Purpose-governed analytics store |
| Domain event | What business transition committed? | A tenancy was activated | Domain source record and transactional outbox |
| Audit event | Who performed a consequential action under which authority? | An Accountant approved an expense | Append-only audit journal |
| Security event | Was suspicious or policy-relevant behavior observed? | Repeated OTP abuse or denied privileged access | Security pipeline |
| Application log | What did a component report? | Validation failed or worker crashed | Restricted log platform |
| Metric | How often/how much/how long? | API duration, queue age | Metrics backend |
| Trace | Where was time spent? | API to database to worker | Trace backend |
| Financial record | What money/document/accounting state exists? | Confirmed payment, invoice, journal | Financial domain and provider evidence |

A domain event may be the internal trigger for creating an analytics event, but the raw event is not forwarded. The analytics producer must read the minimum approved source fields and construct a separate schema.

## 4. Product analytics purposes

Each event belongs to one registered purpose. Suggested purpose families:

| Purpose key | Intended question | Candidate events | Approval status |
|---|---|---|---|
| product.onboarding | Where do users have difficulty starting a workspace? | Onboarding step viewed/completed, workspace setup flow finished | Product + Privacy review |
| marketplace.discovery | Can visitors discover relevant available listings? | Search submitted, result set shown, listing detail viewed, filters changed | Product + Privacy review |
| marketplace.engagement | Which marketplace actions are useful at an aggregate level? | Listing saved, viewing flow started/submitted | Product + Privacy review; applicant identity minimization required |
| workspace.adoption | Are intended workspace capabilities discoverable and used? | Property form started/completed, team invite flow completed, maintenance flow opened | Product + Privacy review |
| product.quality | Where does the product experience fail? | Client-visible recoverable journey error, feature-specific fallback used | Engineering + Privacy review |
| experiment.measurement | Does an approved product change improve an outcome? | Experiment exposure and predeclared outcome events | Product + Privacy + Legal review |

Purpose keys are registry identifiers, not blanket permission to collect every event in the family. Each event requires an individual catalogue entry and approved purpose.

## 5. Event producers and trust boundaries

### 5.1 Browser/client producer

The browser may propose low-risk interaction events such as search submitted, filter changed, onboarding step viewed or form flow started.

Client events are untrusted input:
- validate event name/schema/version against a server-owned allow-list;
- validate all attributes and reject unknown fields;
- derive authenticated identity from the server session, never from a client-supplied user ID;
- do not trust client organization/property/tenant IDs as authorization or identity;
- apply consent and privacy suppression server-side;
- cap request size, event count, rate and attribute length;
- discard malformed, unsupported or out-of-policy events safely;
- never use a client event to create a business record or transition a domain state.

A browser event is not proof that a user saw, read, understood or completed a business action.

### 5.2 Server-side producer

Server-side application use cases should emit analytics only for meaningful, approved milestones after validating the actual source state. Examples:
- workspace setup flow completed after the organization and owner membership commit;
- listing published after canonical listing publication succeeds;
- application submitted after the application record commits;
- viewing request submitted after the viewing record commits;
- maintenance request created after the request commits.

The server producer must not emit a successful milestone from an attempted command, optimistic UI update or failed transaction.

### 5.3 Worker producer

A worker may emit a permitted event after reading the committed source state and verifying the job's version and idempotency. Worker events must use workload identity and stable source identity. Do not trust an arbitrary user ID or organization ID copied into an untrusted job payload.

### 5.4 No analytics SDK access to secrets or domain payloads

Analytics code must not receive session cookies, authorization headers, OTPs, payment credentials, provider secret keys, full raw request bodies, database bind values, private document URLs or unrestricted ORM records.

## 6. Event naming and versioning

Use stable lowercase dotted names with a domain/action structure:

- marketplace.search_submitted
- marketplace.results_viewed
- marketplace.listing_detail_viewed
- marketplace.filter_changed
- marketplace.listing_saved
- marketplace.application_flow_started
- marketplace.application_submitted
- marketplace.viewing_flow_started
- marketplace.viewing_request_submitted
- onboarding.step_viewed
- onboarding.step_completed
- onboarding.workspace_setup_completed
- workspace.property_create_flow_started
- workspace.property_created
- workspace.team_invite_flow_completed
- workspace.maintenance_flow_opened
- workspace.maintenance_request_created
- product.navigation_destination_opened
- product.feature_help_opened
- product.experiment_exposed
- product.recoverable_error_shown

These names are candidate taxonomy entries, not an instruction to instrument every item. Approve each event, its producer and properties before adding code.

Naming rules:
- event names are immutable once released;
- use past-tense names for completed facts and explicit started/viewed/submitted names for interactions;
- do not use vague names such as click, action, success or event;
- do not encode user IDs, organization IDs, listing IDs, dates or other dynamic data in the event name;
- use a new event name for a materially different semantic question;
- increment schema version for compatible structural changes only; create a new event or major version for a semantic change;
- maintain a changelog and deprecation window for consumers.

## 7. Canonical event envelope

Every accepted event has a common envelope. Exact storage representation may differ by destination, but the logical contract must remain stable.

~~~ts
type ProductAnalyticsEvent<TProperties> = {
  eventId: string;
  eventName: string;
  schemaVersion: number;
  occurredAt: string;
  receivedAt: string;
  producer: "web" | "server" | "worker";
  environment: "development" | "test" | "staging" | "production";
  purposeKey: string;
  consent: {
    decision: "allowed" | "not_required_after_review";
    policyVersion: string;
    decidedAt: string;
  };
  identity: {
    actorType: "anonymous" | "authenticated";
    analyticsActorId: string;
    sessionId?: string;
  };
  context: {
    appVersion?: string;
    locale?: string;
    timezone?: string;
    routeKey?: string;
    platform?: "web" | "ios" | "android";
    experimentAssignments?: string[];
  };
  properties: TProperties;
  source: {
    sourceType: "client_interaction" | "committed_use_case";
    sourceEventId?: string;
    idempotencyKey: string;
  };
};
~~~

This is an illustrative TypeScript contract. Use a strict Zod schema at the ingestion boundary and the canonical shared contract package when implemented. Never accept arbitrary JSON properties.

### 7.1 Envelope rules

- eventId is a server-generated opaque ID for accepted ingestion; a client may supply a bounded interaction ID as a deduplication hint, not as trusted authority.
- eventName and schemaVersion must resolve to a registered event definition.
- occurredAt is a client timestamp only for approved client interactions and is bounded against unreasonable clock skew; server milestones use server time.
- receivedAt is always server assigned.
- environment is server derived; production analytics must not receive development/test traffic unless an isolated approved test destination is used.
- purposeKey is registry resolved, never selected freely by the browser.
- consent decision and policy version are server resolved.
- analyticsActorId is a pseudonymous analytics identifier, not a raw account or tenant ID.
- sessionId is short-lived and pseudonymous; it is not an authentication session token.
- routeKey is a logical route name, never a full URL or query string.
- sourceEventId and idempotencyKey are opaque references with restricted linkage and retention.
- context and properties are allow-listed per event definition.

## 8. Event-specific property schemas

An event schema defines required/optional properties and rejects everything else. Example candidate definitions:

### 8.1 Marketplace search submitted

Allowed properties may include:
- search mode: keyword / location / combined;
- count of active filters;
- approved property-type category;
- result count band, not a list of listing IDs;
- coarse region key only where approved and sufficiently aggregated;
- sort category;
- whether the result set was empty.

Never include raw search text, precise user location, exact home address, applicant name/contact, free-text query or a list of listing identifiers.

### 8.2 Marketplace results viewed

Allowed properties may include:
- result count band;
- result layout variant;
- page/scroll-depth band;
- sort category;
- result source category.

Do not emit an event per rendered listing card if one result-set event can answer the question. Do not upload listing IDs or user-visible content by default.

### 8.3 Listing detail viewed

Allowed properties may include:
- approved listing category;
- coarse region bucket;
- source category (search, saved, shared link);
- referrer route key.

Per-listing analytics is a separately approved capability. If per-listing performance is essential, use an organization-scoped aggregation service with small-cohort suppression and no applicant identity exposure; do not expose raw visitor-level trails to owners.

### 8.4 Onboarding step

Allowed properties may include:
- stable step key from a closed catalogue;
- step index;
- flow version;
- outcome category (viewed, completed, skipped, validation_blocked);
- error code from a safe allow-list.

Do not include form field values, uploaded document names, email/phone, password or free-text validation messages.

### 8.5 Workspace feature interaction

Allowed properties may include:
- feature key from a closed catalogue;
- action category;
- flow version;
- result category;
- permission-denied category only if privacy/security approves.

Do not emit sensitive property addresses, rent values, tenant identities, staff names or invoice/payment details.

### 8.6 Application/viewing funnel

Allowed properties may include aggregate funnel stage and non-identifying listing category. Applicant identity, answers, documents, contact information, internal review notes and screening outcomes are forbidden in product analytics.

Submitted/approved/withdrawn/converted counts must be based on canonical source records or privacy-reviewed aggregate signals, not browser claims. An application approval is not a tenancy activation.

### 8.7 Error and recovery events

Only stable, allow-listed product-facing error categories may be emitted. Do not include exception messages, stack traces, provider payloads, database text, form values or security detection details.

## 9. Explicitly prohibited event attributes

The following are prohibited in general product analytics unless a separate approved data-purpose design establishes a lawful, necessary and tightly controlled exception:

- name, email, phone, postal address, exact coordinates or precise device location;
- tenant profile ID, applicant ID, occupant ID, staff ID or raw user ID;
- government identity/tax identifiers or document contents;
- password, OTP, session token, access token, cookie, API key or payment instrument data;
- invoice number, rent amount, overdue balance, deposit amount, payment ID, refund ID, UTR, bank account, provider order/payment/refund ID;
- private agreement text, signatures, identity documents, maintenance free text or support conversation content;
- raw search text, arbitrary form values, uploaded filenames or document metadata that reveals identity;
- inferred sensitive attributes or risk scores;
- full URL, query string or referrer that may contain personal data or tokens;
- full IP address, persistent device fingerprint or raw user-agent string;
- cross-organization joins or visitor-level traces exposed to organization users.

Pseudonymous IDs can remain personal data when linkable. Apply the same access, purpose and retention controls unless a documented privacy review concludes otherwise.

## 10. Identity and anonymous-to-authenticated linking

### 10.1 Anonymous identity

If anonymous analytics is approved:
- generate a random first-party identifier with sufficient entropy;
- store it only in an approved first-party storage mechanism and only for an approved duration;
- do not derive it from IP, device fingerprint or stable hardware/browser attributes;
- allow reset/withdrawal behavior under the approved privacy design;
- do not share the identifier with unrelated sites or vendors.

### 10.2 Authenticated analytics identity

Use a separate pseudonymous analytics actor ID generated server-side. Do not send raw internal user IDs, tenant profile IDs or email hashes as a shortcut. Hashing an email is not automatically anonymous; low-entropy identifiers can be reversed or joined.

### 10.3 Identity stitching

Anonymous-to-authenticated linking is disabled by default until Product/Privacy/Legal approve:
- purpose and notice;
- whether consent is required;
- linkage window and scope;
- whether pre-login browsing can be joined to a later account;
- deletion and withdrawal behavior;
- whether historical events are relinked or only future events use authenticated identity.

Do not merge two anonymous profiles based on IP, shared device, similar behavior or household/address. Shared devices are common in rental contexts.

### 10.4 Organization and tenant boundaries

Do not use an organization ID, property ID or tenant ID as the visitor identity. Any organization-scoped analysis uses aggregated, authorized outputs with access checks and suppression. A user changing organizations does not create permission to see another organization's analytics history.

## 11. Consent, notice, purpose and preference

Consent and lawful basis must be reviewed per purpose, data category, user role, destination and jurisdiction by qualified Privacy/Legal. This document does not declare a lawful basis or legal exemption.

Before production collection:
1. Inventory every proposed event and attribute.
2. Record purpose, necessity, source, actor category, data subjects and destination.
3. Determine whether notice, consent or another reviewed basis is required.
4. Present clear, purpose-specific controls where required.
5. Store consent/withdrawal evidence with policy version, timestamp, source and channel.
6. Do not preselect optional analytics consent.
7. Do not condition essential rental service or access to legal/financial records on optional analytics consent.
8. Re-check current consent/suppression at collection and processing boundaries.
9. Handle withdrawal prospectively and propagate required deletion/stop-processing actions to downstream stores.
10. Keep analytics consent separate from marketing email/SMS consent, notification preferences, contractual acknowledgements and security telemetry.

### 11.1 Consent policy service

A server-owned policy decision should resolve:
- event name and purpose;
- user/anonymous category;
- jurisdiction and notice version where available/approved;
- current consent or reviewed basis;
- destination and processor;
- suppression, withdrawal and legal hold state;
- policy effective date.

If policy cannot be evaluated for a purpose that requires it, drop or quarantine the analytics event. Do not fail the product action.

### 11.2 Required vs optional collection

Security telemetry, fraud/security detection and operational diagnostics may have different purposes and governance from product analytics. Do not silently relabel product analytics as "security" to bypass an analytics consent decision. Likewise, a necessary service event does not automatically authorize an analytics event.

## 12. Collection lifecycle

### 12.1 Client event lifecycle

1. User performs an approved interaction.
2. Client checks local analytics setting to avoid needless transmission, but server policy remains authoritative.
3. Client emits only a registered event and allow-listed properties.
4. Client batches under strict size/count/time limits.
5. Server authenticates where applicable and validates event schema.
6. Server derives actor, environment, purpose, consent and allowed context.
7. Server rejects duplicate, malformed, revoked, test or out-of-policy events.
8. Server assigns accepted event identity and durable processing intent.
9. A worker sends the minimized event to the approved destination.
10. Destination result is recorded without retaining sensitive provider response bodies.

### 12.2 Server event lifecycle

1. Application use case validates domain command.
2. Business state and required audit/domain outbox commit atomically.
3. A separate analytics-safe projection/consumer selects an explicitly allow-listed fact after commit.
4. Consent/purpose and event registry are evaluated.
5. Analytics event is inserted into its own durable delivery intent or emitted through a separate bounded pipeline.
6. Worker applies deduplication and sends to approved destination.
7. Processing result and minimal failure category are recorded.

Do not insert an analytics event in place of a required domain outbox or audit event. Do not pass the full domain outbox row to an analytics SDK.

### 12.3 No critical transaction dependency

Analytics provider availability must not determine whether a domain transaction commits. A payment, tenancy activation or agreement execution must succeed/fail according to its own transaction and mandatory audit/outbox rules, not analytics network health.

## 13. Event delivery, batching and reliability

- Delivery is best-effort for low-risk client interactions unless the approved purpose requires a durable delivery guarantee.
- Server-confirmed milestones may use a durable, minimal analytics outbox to reduce loss, but that outbox is not the authoritative domain event store.
- Use stable idempotency identity based on source fact + event name + schema version or another documented key.
- At-least-once delivery is expected; destinations/consumers must deduplicate.
- Retry transient timeouts/5xx with bounded exponential backoff and jitter.
- Do not retry permanent schema/auth/policy rejections.
- Dead-letter only minimal, redacted event references; do not retain a raw sensitive payload indefinitely.
- Bound batch size, event size, request rate, retries, queue age and destination concurrency.
- Apply backpressure and drop low-priority events under configured safety limits rather than starving payment, notification or core domain queues.
- Do not send analytics events to a marketing destination unless it is separately approved for the event purpose and consent state.
- Destination acceptance is not proof that an individual user saw or acted on the product.

## 14. Deduplication, event ordering and replay

Each event requires:
- immutable eventId;
- eventName and schemaVersion;
- source identity or interaction deduplication hint;
- received timestamp;
- producer and environment;
- purpose and policy decision reference.

Rules:
- Duplicate client retries with the same accepted interaction identity count once under the documented deduplication window.
- Domain-derived milestones deduplicate by source record/transition version, not only by user/time.
- Two distinct legitimate interactions remain separate even when they occur close together.
- Out-of-order events are accepted with occurredAt and receivedAt preserved; reporting decides whether order matters.
- Late delivery does not rewrite a committed business record.
- Replays use the original accepted event identity and cannot create duplicate destination effects.
- Schema migrations must support historical event versions or perform an explicit, documented transformation.

Do not deduplicate solely by actor + event name + minute; this can erase valid repeat searches or interactions.

## 15. Bot, automation, employee and test traffic

Filtering must be documented, explainable and applied consistently. Candidate signals include:
- known crawler/bot classifications from an approved provider or maintained rule set;
- rate/behavior thresholds for automated abuse;
- explicit synthetic test environment markers;
- authorized internal staff/test-account marker in the event context where the user is acting as tester;
- known automated monitoring/synthetic journey identity.

Controls:
- Do not use invasive fingerprinting to classify bots.
- Do not assume every fast or repeated user is a bot; shared networks and assistive technologies exist.
- Keep raw security evidence in the security system, not in product analytics.
- Mark internal QA/test traffic using explicit environment/account configuration.
- Exclude test/staging destinations from production reports.
- Maintain a versioned bot/filter policy so historical metric changes can be explained.
- Provide an appeal/review mechanism before using analytics classification for consequential account action; preferably do not use product analytics for such enforcement.

## 16. Product event catalogue

The first release should instrument only a small set of high-value questions. Candidate catalogue:

| Event name | Producer | Purpose | Allowed properties / guard |
|---|---|---|---|
| onboarding.step_viewed | Client | product.onboarding | stepKey, stepIndex, flowVersion |
| onboarding.step_completed | Server/client interaction after validated completion | product.onboarding | stepKey, flowVersion, outcome; no form values |
| onboarding.workspace_setup_completed | Server after commit | product.onboarding | setupVersion, elapsedTimeBand; no organization ID |
| marketplace.search_submitted | Client | marketplace.discovery | searchMode, filterCount, resultCountBand, sortKey |
| marketplace.results_viewed | Client | marketplace.discovery | resultCountBand, layoutKey, pageDepthBand |
| marketplace.filter_changed | Client | marketplace.discovery | filterKey from allow-list, filterCount; no raw value |
| marketplace.listing_detail_viewed | Client/server-mediated | marketplace.discovery | category, coarseRegion, sourceKey; per-listing identity off by default |
| marketplace.listing_saved | Server after commit | marketplace.engagement | sourceKey, category; no listing/user ID |
| marketplace.application_flow_started | Client | marketplace.engagement | entryPoint, flowVersion; no applicant ID |
| marketplace.application_submitted | Server after commit | marketplace.engagement | applicationType/category only after privacy approval; never applicant attributes |
| marketplace.viewing_flow_started | Client | marketplace.engagement | entryPoint, flowVersion |
| marketplace.viewing_request_submitted | Server after commit | marketplace.engagement | requestType/category only; no date/address/contact |
| workspace.property_create_flow_started | Client | workspace.adoption | flowVersion |
| workspace.property_created | Server after commit | workspace.adoption | propertyType category only; no address/rent/unit ID |
| workspace.team_invite_flow_completed | Server after commit | workspace.adoption | inviteRole category only; no invitee identity |
| workspace.maintenance_flow_opened | Client | workspace.adoption | entryPoint |
| workspace.maintenance_request_created | Server after commit | workspace.adoption | category/priority bucket only if approved; no description |
| product.feature_help_opened | Client | product.quality | featureKey, helpType |
| product.recoverable_error_shown | Client/server | product.quality | safe errorCode, featureKey; no message/stack |
| product.experiment_exposed | Approved experiment SDK/server | experiment.measurement | experimentKey, variantKey, assignmentVersion |

This catalogue is a candidate. Do not instrument a row until its event definition, privacy review, consent policy, owner, properties, tests and destination are approved. Events about application/viewing submission must not disclose or imply screening outcomes.

## 17. Funnel definitions and analysis guardrails

A funnel is a versioned sequence of event or canonical aggregate facts with a defined eligible cohort, identity scope, conversion window and denominator.

Candidate marketplace discovery funnel:
1. eligible search submitted;
2. results shown;
3. listing detail viewed (aggregate/non-identifying);
4. application flow started;
5. application submitted (server-confirmed).

Candidate onboarding funnel:
1. onboarding started;
2. approved step viewed;
3. step completed;
4. workspace setup completed (server-confirmed).

Rules:
- Define whether the funnel is event-based, user-based, session-based or organization-based.
- Define identity stitching and deduplication before calculating unique conversion.
- Use a conversion window and timezone/cutoff.
- A missing later event is not proof of abandonment; event loss, consent suppression, offline use or navigation may explain it.
- Distinguish started, submitted, accepted, approved, activated and completed domain outcomes.
- Do not use product analytics events to count confirmed payments, activated tenancies or occupied units.
- Suppress small cohorts and low-volume property/listing views that could identify an individual.
- Report event coverage, consent suppression, bot filtering and late-arrival rates alongside conversion where meaningful.
- Do not compare funnel versions with different event definitions as if directly comparable.

## 18. Experiments and feature flags

Experiments are optional and require a separate decision before use.

Every experiment defines:
- objective and falsifiable hypothesis;
- eligible population and exclusions;
- assignment unit (user, organization, session or another approved scope);
- randomization method and stable assignment window;
- control/treatment variants and feature flag owner;
- exposure event emitted only when the variant actually renders/affects the experience;
- primary metric and guardrail metrics selected before launch;
- duration, sample-size/methodology review and stopping rule;
- privacy, consent and retention decision;
- rollback and user-support plan.

Do not randomize financial amounts, legal terms, security settings, tenant screening, authorization, payment retries or critical rental lifecycle outcomes without a separate high-risk review. Do not infer causal effect from a simple before/after graph without accounting for seasonality, selection and event loss.

## 19. Server-side outcome confirmation

Where a product metric concerns a committed domain outcome, emit an approved minimal server-side event after the transaction succeeds.

Examples:
- workspace_setup_completed: after organization + owner membership commit;
- listing_published: after canonical listing state commits;
- application_submitted: after the application record and required state history commit;
- viewing_request_submitted: after the viewing request commits;
- maintenance_request_created: after the request commits.

Do not create generic analytics events for payment amount, invoice settlement, deposit or rent receipt. If a product-quality question needs to know whether checkout was started or a payment journey was abandoned, use an approved non-financial journey event that carries no invoice/payment identity or amount. Financial outcome analytics belongs in the governed financial reporting domain, not a third-party product event stream.

## 20. API and event contract governance

The public analytics ingestion endpoint, if enabled, must be documented in API-ROUTES.md and API-CONTRACTS.md before deployment.

It must:
- accept only registered event names and schema versions;
- authenticate/rate-limit and apply origin/CSRF rules as appropriate;
- derive actor and environment server-side;
- enforce consent/purpose policy;
- reject unknown or forbidden attributes;
- use strict Zod validation and size/rate limits;
- return a safe accepted/rejected result without echoing sensitive values;
- never authorize domain commands or expose arbitrary analytics query access.

Server-side producers should call a typed analytics port from application/infrastructure composition. Domain modules must not import a vendor SDK.

An event catalogue change requires:
1. Product owner and purpose;
2. Privacy/Legal determination;
3. Security/data classification review;
4. schema and TypeScript/Zod update;
5. producer and destination mapping;
6. tests for allowed and forbidden properties;
7. dashboard/funnel owner and metric definition;
8. data inventory/retention update;
9. rollout and deletion/deprecation plan.

## 21. Storage, destination and vendor governance

Vendor selection is intentionally open. Compare candidates only after:
- required processing purposes and data minimization are defined;
- data region and cross-border processing are reviewed;
- data processing terms, subprocessor list and deletion capabilities are assessed;
- retention, export, access logging and user-rights support are verified;
- event schema allow-list and redaction are testable;
- opt-out/consent enforcement and server-side collection can be implemented;
- destination outage and data export/migration path are documented.

Store minimal event records in a controlled analytics destination separate from the operational transactional database where appropriate. If PostgreSQL is used as a temporary event buffer, impose strict access, size, retention, deletion and workload controls. Do not build a general-purpose tracking history table with unlimited retention.

No vendor is selected by this specification.

## 22. Data model and lifecycle

Candidate logical data structures, only if needed:
- product_analytics_event_registry: event name, schema version, purpose, owner, status and property allow-list;
- analytics_consent_records: subject reference, purpose, policy version, decision, source and timestamp where required;
- analytics_delivery_outbox: accepted minimal event reference, destination, idempotency key, attempt/expiry state;
- analytics_suppression_records: pseudonymous subject/purpose suppression state where required;
- analytics_deletion_tombstones: approved downstream deletion/rebuild instruction where required.

Do not automatically add all of these as Nestora business tables. The selected vendor may provide consent management or event storage; choose one authoritative consent record and one clear deletion workflow. Avoid duplicating DATA-LIFECYCLE or NOTIFICATIONS consent records.

### 22.1 Retention

Retention is purpose-specific and requires Privacy/Legal approval. Define separately:
- raw accepted events;
- pseudonymous identity mapping;
- session/anonymous identifiers;
- derived aggregates and cohort tables;
- experiment assignment/exposure records;
- failed/quarantined event references;
- deletion/suppression tombstones;
- exports and dashboard snapshots.

Do not retain rejected raw payloads indefinitely. Expire short-lived identity linkages and delivery retries according to the approved schedule. Derived aggregates must be assessed for re-identification risk.

### 22.2 Rights requests and deletion

When a valid request/withdrawal requires action:
1. Resolve the relevant subject and purposes under the approved identity model.
2. Create a scoped lifecycle request and check legal holds.
3. Stop future collection/processing where required.
4. Delete or anonymize raw identifiable/pseudonymous events as required by policy.
5. Remove identity linkages and destination copies where applicable.
6. Rebuild or suppress derived aggregates if they remain identifiable.
7. Process downstream vendor/warehouse/cache/export copies.
8. Preserve only minimal lawful evidence of the request, action and verification.
9. Verify completion and record exceptions/owners.

Do not promise that a downloaded/exported third-party copy can be recalled. Follow DATA-LIFECYCLE.md and describe recall limitations accurately.

## 23. Security and privacy controls

- Use server-generated pseudonymous actor IDs and scoped, short-lived session IDs.
- Encrypt traffic and protect credentials/configuration in approved secret storage.
- Use explicit event/property allow-lists and schema validation.
- Restrict event search/export to approved Product Analytics, Privacy and Engineering roles based on need.
- Do not allow organization users to query raw visitor-level events.
- Do not send raw personal data to vendor SDKs, logs or support tickets.
- Prevent cross-organization identity stitching and inferential joins.
- Rate-limit ingestion and protect against event flooding/replay.
- Keep analytics and production security environments separate.
- Redact data before it leaves the application; destination-side scrubbing is only a backup.
- Audit access to raw events, identity mappings, consent evidence and bulk exports.
- Rotate destination keys and remove unused provider credentials.
- Run periodic schema/privacy reviews and remove events whose purposes have expired.

## 24. Observability and event quality

Product analytics pipeline health is measured separately from product usage.

Monitor:
- accepted/rejected event counts by event name/schema/environment and safe reason;
- consent suppression/drop counts by purpose;
- schema validation failures;
- duplicate rate and destination deduplication results;
- queue age, delivery latency, retry and dead-letter counts;
- destination availability/quota/rate-limit errors;
- event lag (occurredAt to receivedAt and receivedAt to deliveredAt);
- bot/internal/test exclusion counts;
- missing required properties and unknown schema versions;
- deletion/withdrawal propagation backlog;
- small-cohort suppression and metric coverage.

Do not include user IDs, organization IDs, listing IDs, contact information or free text in metric labels. Operational metrics do not become product analytics events.

### 24.1 Data quality checks

- event count by producer and version is plausible relative to product traffic;
- no forbidden property appears in sampled destination records;
- client/server event duplication remains within documented tolerance;
- server-confirmed milestones reconcile to the source transition counts without exposing row identities;
- test/staging traffic is excluded from production metrics;
- late-arrival and consent-suppression rates are reported where they affect interpretation;
- event schema registry, producer code and dashboard metric versions agree.

## 25. Failure and recovery behavior

| Failure | Required behavior |
|---|---|
| Analytics provider unavailable | Core product transaction continues; durable approved event may retry or low-risk client event may be dropped under policy |
| Client offline | Queue only approved, bounded, short-lived interactions if consent remains valid; otherwise drop |
| Consent withdrawn before delivery | Suppress/delete pending event according to approved policy |
| Invalid schema | Reject/quarantine minimal metadata; do not retry permanent schema error |
| Duplicate client batch | Deduplicate using event/interaction identity within defined window |
| Out-of-order server event | Preserve source and received timestamps; consumers process idempotently |
| Worker crashes after destination acceptance | Replay same idempotency identity; destination or consumer deduplicates |
| User identity cannot be resolved | Keep anonymous if allowed; otherwise drop |
| Forbidden property detected | Reject event and emit safe schema/security telemetry |
| Test event reaches production | Exclude/quarantine and investigate environment routing |
| Deletion request arrives | Stop future processing and execute approved downstream propagation |
| Queue backlog threatens critical workers | Isolate/drop low-priority analytics work; preserve payment and rental queues |
| Vendor contract or region changes | Pause collection until privacy/security review is complete |

No event pipeline outage should change invoice, payment, tenancy, agreement or authorization state.

## 26. Testing requirements

### 26.1 Schema tests

- Every registered event passes its exact Zod schema.
- Unknown event names and schema versions are rejected.
- Unknown properties are rejected.
- Forbidden fields and high-risk free text cannot pass.
- Oversized batches, long strings and invalid timestamps are rejected safely.
- Envelope identity, purpose and environment are server resolved.

### 26.2 Consent and privacy tests

- Optional analytics event is dropped when required consent is absent/withdrawn.
- Consent policy version and decision are captured where required.
- Notification marketing consent cannot be reused as analytics consent.
- Registration or workspace creation does not silently opt a user into optional analytics.
- Identity stitching is disabled unless the approved policy and test enable it.
- Tenant/applicant personal fields never appear in owner/marketplace analytics.
- Data deletion propagates to raw events, derived cohorts, exports and downstream destinations as required.
- Event samples and logs pass automated privacy/secret scanning.

### 26.3 Reliability tests

- Duplicate event delivery increments metrics once.
- Duplicate server source event creates one analytics event.
- Out-of-order/late events preserve timestamps.
- Retry after destination acceptance does not double-count.
- Analytics provider outage does not roll back business transaction.
- Queue backlog is isolated from payment/notification critical lanes.
- Invalid event is quarantined without raw personal payload retention.
- Worker restart and replay are safe.

### 26.4 Product metric tests

- Funnel denominators and conversion windows are defined and stable.
- Search event does not include raw query/location.
- Listing detail event does not disclose visitor/listing identity by default.
- Application submitted counts only server-confirmed submissions.
- Workspace setup counts only committed workspace creation.
- Bot/internal/test filters are deterministic and versioned.
- Small cohorts are suppressed at configured privacy threshold.
- Event counts never feed rental financial, occupancy or tenancy state.

## 27. Governance, roles and change approval

| Role | Responsibility | Restriction |
|---|---|---|
| Product owner | Defines question, event utility and metric interpretation | Cannot override privacy or security controls |
| Privacy/Legal reviewer | Reviews purpose, notice/consent, processing basis, retention and data-subject rights | Must be involved before new personal data purpose |
| Security reviewer | Reviews identity, destination, ingestion, access and threat surface | Can block unsafe collection |
| Engineering owner | Maintains schema, producers, pipeline and tests | Must not send arbitrary payloads |
| Analytics analyst | Uses approved aggregate data for product questions | No raw tenant/applicant data by default |
| Data/platform administrator | Operates vendor, region, retention and deletion configuration | Access is audited and least-privilege |
| Organization owner/staff | Sees only approved, aggregated organization reports | No raw visitor/applicant event access |

Required review artifacts:
- event registry entry and owner;
- purpose and necessity statement;
- data inventory entry;
- privacy/legal/security approvals;
- consent/notice version;
- schema and example payload with synthetic data;
- property allow-list and forbidden-field tests;
- destination/region and processor review;
- retention/deletion behavior;
- dashboard/funnel definition;
- release and rollback plan.

## 28. Open decisions

Record decisions in PRD/ADR/DATA-LIFECYCLE privacy register and update affected contracts.

| ID | Decision | Owner(s) | Blocks |
|---|---|---|---|
| PA-DEC-001 | Which product questions and event catalogue are needed for MVP | Product | First instrumentation |
| PA-DEC-002 | Event-by-event purpose, necessity and approved processing basis | Product/Privacy/Legal | Production collection |
| PA-DEC-003 | Consent vs notice requirements per purpose/user category | Privacy/Legal | Consent gate |
| PA-DEC-004 | Anonymous tracking allowed, storage mechanism and duration | Privacy/Legal/Security | Anonymous events |
| PA-DEC-005 | Authenticated pseudonymous ID and identity mapping model | Privacy/Security | User-level analysis |
| PA-DEC-006 | Anonymous-to-authenticated linking policy | Privacy/Legal/Product | Identity stitching |
| PA-DEC-007 | Vendor, processor, region, subprocessors and cross-border assessment | Security/Legal/Procurement | Destination selection |
| PA-DEC-008 | Raw event, identity map, aggregate and experiment retention periods | Privacy/Legal | Production retention |
| PA-DEC-009 | Data subject withdrawal/deletion propagation SLA and evidence | Privacy/Engineering | Launch readiness |
| PA-DEC-010 | Bot/internal traffic filtering policy and versioning | Product/Engineering | Funnel accuracy |
| PA-DEC-011 | Small-cohort suppression threshold | Privacy/Product | Listing/property insights |
| PA-DEC-012 | Per-listing aggregate analytics allowed and minimum cohort | Product/Privacy | Listing owner analytics |
| PA-DEC-013 | Event delivery guarantees and allowed client-side buffering | Engineering/Product | Pipeline configuration |
| PA-DEC-014 | Event registry ownership, schema compatibility and deprecation | Engineering/Product | Contract governance |
| PA-DEC-015 | Experiments/feature flag assignment and guardrail policy | Product/Privacy | Experiment rollout |
| PA-DEC-016 | Internal staff/test account exclusion and employee privacy | Security/People/Product | Production metric quality |
| PA-DEC-017 | Analytics analyst/admin roles and raw event access approval | Security/Product | Access provisioning |
| PA-DEC-018 | Export/warehouse access, retention and downstream destination policy | Privacy/Security | Analytics export |
| PA-DEC-019 | Applicable legal commencement and role allocation review at launch | Legal/Privacy | Production collection |
| PA-DEC-020 | Analytics event handling for account closure, organization closure and shared devices | Privacy/Product/Engineering | Closure and identity lifecycle |

Do not invent consent requirements, retention days, cohort thresholds, event vendor, regional storage, trial/experiment behavior or statutory exemptions. An unresolved decision blocks only the affected event or destination; it does not block unrelated product functionality.

## 29. Implementation sequence

1. Inventory existing client telemetry, SDKs, cookies, tags, network calls and third-party scripts; record the actual baseline.
2. Approve the smallest MVP product questions and event catalogue.
3. Complete event-by-event purpose, necessity, privacy, notice/consent and processor review.
4. Decide anonymous identity, authenticated pseudonymous identity and linking policy.
5. Establish strict event registry and shared TypeScript/Zod envelope.
6. Implement allow-listed client event capture with no automatic DOM/form collection.
7. Implement server-derived identity, purpose/consent gate, rate limits and schema validation.
8. Add a separate bounded analytics delivery outbox/worker only if delivery need justifies it.
9. Select vendor/destination after region, DPA, deletion/export and access controls are reviewed.
10. Add one onboarding and one marketplace funnel with synthetic-data tests.
11. Add aggregate outputs only after small-cohort/privacy policy is approved.
12. Reconcile server-confirmed milestones to source records at aggregate level.
13. Test consent withdrawal, event deletion, vendor outage, replay, bot exclusion and privacy scanning.
14. Enable production collection only after Product, Privacy/Legal, Security and Engineering sign-off.

## 30. Definition of Ready and Done

### Definition of Ready
- Event answers a defined product question.
- Purpose, owner, audience and processing basis/consent review are recorded.
- Exact event name, version, producer and allowed properties are defined.
- Forbidden fields and identity/linkage rules are explicit.
- Data inventory, destination, region and processor assessment are complete.
- Retention, deletion, withdrawal and downstream handling are specified.
- Metric/funnel denominator, identity unit, time window and bot/test filters are defined.
- Access to raw and aggregate data is assigned.

### Definition of Done
- Strict schema and allow-list validation pass.
- Client and server trust boundaries are tested.
- Consent/purpose decision is enforced server-side.
- No secrets, payment data, tenant/applicant PII or free text leave the process.
- Duplicate/replay/late-delivery behavior is tested.
- Provider outage does not affect domain transaction success.
- Internal/test/bot traffic policy is applied and versioned.
- Deletion/withdrawal and destination retention are tested.
- Raw-event and dashboard access are restricted and audited.
- Event metrics are not used as financial, tenancy, occupancy or authorization truth.
- Dashboards display definitions, coverage, limitations and small-cohort suppression.
- Production release has a signed Product, Privacy/Legal, Security and Engineering decision.

### Release prohibition

Do not enable production product analytics if:
- purpose/necessity and consent/notice review are incomplete;
- vendor/region/processor terms are unresolved;
- event schema can accept arbitrary properties or raw form data;
- raw tenant/applicant/payment information can enter the pipeline;
- identity stitching is enabled without approval;
- deletion/withdrawal and retention cannot be enforced;
- organization users can access visitor-level raw events;
- an analytics outage can block or change a domain transaction.

## 31. Related documents and change control

- PRD.md — product goals, persona and MVP scope.
- BUSINESS-RULES.md and STATE-MACHINES.md — authoritative domain facts.
- SEARCH-AND-MARKETPLACE.md — marketplace analytics, applicant privacy and owner insights.
- REPORTING-AND-ANALYTICS.md — operational reports and approved aggregate metric outputs.
- DATA-LIFECYCLE.md — data inventory, purposes, legal holds, retention and deletion propagation.
- NOTIFICATIONS.md — notification consent/preferences, separate from analytics.
- SECURITY.md and AUTHORIZATION.md — ingestion security and access controls.
- BACKGROUND-JOBS.md and WEBHOOKS-AND-IDEMPOTENCY.md — event delivery, outbox, retry, deduplication and replay.
- OBSERVABILITY.md — logs, metrics, traces and telemetry privacy.
- API-ROUTES.md and API-CONTRACTS.md — any approved ingestion API.
- API-BUSINESS-LOGIC.md — server-side event production after committed use cases.
- IMPLEMENTATION-ROADMAP.md and TESTING.md — sequencing and proof.

Any event, property, identity link, destination, metric or experiment that changes purpose, semantics, scope, sensitivity or retention requires a reviewed catalogue change and corresponding data-inventory, consent, API, schema, tests and dashboard updates. Do not let vendor SDK defaults become Nestora's privacy or product policy.
