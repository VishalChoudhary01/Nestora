# Nestora — Search and Marketplace Architecture

**Status:** Target product and technical specification; unresolved policies require product approval  
**Product:** Nestora — India-first rental property management SaaS with integrated rental discovery marketplace  
**Application:** Next.js App Router · TypeScript strict · PostgreSQL / Prisma modular monolith  
**Search baseline:** Indexed PostgreSQL queries and bounded public listing DTOs; dedicated search engine only when justified by evidence  
**Async updates:** PostgreSQL transactional outbox/inbox · Redis-backed worker transport  
**Media:** Private source storage with separately approved public listing derivatives  
**Initial market:** India · INR · Asia/Kolkata  
**Related specifications:** PRD, BUSINESS-RULES, STATE-MACHINES, ERD, DATABASE-SCHEMA, DATABASE-CONSTRAINTS, API-ROUTES, API-BUSINESS-LOGIC, AUTHENTICATION, AUTHORIZATION, ROLE-PERMISSIONS-MATRIX, ADMIN-GOVERNANCE, FRONTEND-ARCHITECTURE, FRONTEND-STATE-MANAGEMENT, UI-ROUTES-AND-NAVIGATION, PERFORMANCE-AND-SCALING, BACKGROUND-JOBS, WEBHOOKS-AND-IDEMPOTENCY, FILE-STORAGE, NOTIFICATIONS, AUDIT-LOGGING, DATA-LIFECYCLE, OBSERVABILITY, TESTING, INCIDENT-RUNBOOKS, LOCALIZATION-AND-I18N

> This document defines the target marketplace and search behavior. It does not claim that search indexing, location providers, listing ranking, applications, viewings or moderation workflows are implemented. Product decisions are marked explicitly; engineering agents must not silently invent application fees, guest-account rules, contact disclosure, ranking weights or reservation semantics.

---

## 1. Purpose

Nestora's marketplace lets rental seekers discover properties and units that owners have deliberately published. It is connected to the same inventory and tenancy system owners use to operate their properties.

The marketplace must:
- expose only approved public listing information;
- help users search by location, rent, property/unit attributes and availability;
- keep search results useful, bounded and responsive on mobile and desktop;
- preserve accurate links from listing → rental unit → property → organization;
- prevent unpublished, suspended, occupied or otherwise ineligible inventory from appearing as available;
- support saved listings, applications, viewing requests and moderation reports;
- protect owner, staff, tenant, applicant and platform data through distinct permission boundaries;
- tolerate stale search projections without accepting invalid applications or viewings;
- prevent search abuse, scraping, spam and resource exhaustion;
- scale without making a search index a second source of rental truth.

Nestora is not a disconnected classifieds site. An accepted marketplace application is not a tenancy, and a published listing is not a reservation. The owner must explicitly complete the tenant and tenancy onboarding workflow.

## 2. Source-of-truth and entity boundaries

These concepts must remain separate:

| Concept | Meaning | Authority |
|---|---|---|
| Property | Physical location/container managed by an organization | Property domain |
| Rental unit | Independently rentable inventory item | Rental inventory domain |
| Listing | Public advertisement referencing one rental unit | Marketplace/listing domain |
| Listing projection/index document | Search-optimized representation of approved public listing fields | Rebuildable projection |
| Application | Rental seeker's request/interest in a listing | Application domain |
| Viewing | Requested/proposed/confirmed visit workflow | Viewing domain |
| Tenant profile | Organization-scoped tenant identity/relationship | Tenant domain |
| Tenancy | Contractual occupancy relationship with dates and terms | Tenancy domain |
| Rent schedule/invoice | Financial obligations under a tenancy | Billing domain |
| Saved listing | User preference/bookmark | User preference domain |
| Listing report | Abuse/inaccuracy report requiring review | Trust & Safety domain |

Non-negotiable rules:
- Every listing references an existing rental unit in the same organization.
- A unit can be managed without being listed.
- A property may contain multiple rental units; search is primarily at the listing/unit level.
- A listing is not a copy of the property's complete database record.
- A search index is never the source of truth for publication, availability, ownership or permissions.
- An application is not a tenant profile or tenancy.
- A viewing is not application approval.
- A saved listing is not a reservation, hold or promise of availability.
- An advertised rent is a quote; the final rent is agreed and persisted in the tenancy/rent schedule.

## 3. Product scope and actor experiences

### 3.1 Public visitor / rental seeker

Expected capabilities:
- browse published listings without an account;
- search by location and supported filters;
- sort results using approved options;
- view listing detail and approved public media;
- save listings if signed in;
- submit an application or viewing request under the product-approved guest/account policy;
- view their own application/viewing status after the required identity/authentication flow;
- report suspicious or inaccurate listings with abuse controls.

Public users must never receive organization membership, private inventory or owner workspace permissions.

### 3.2 Authenticated applicant

May:
- manage their own saved listings;
- submit, view or withdraw their own applications where state permits;
- request and cancel their own viewing where policy permits;
- update applicant contact details only after required verification;
- receive status notifications for their own workflow.

An authenticated account does not automatically prove ownership of every email/phone/profile field submitted in an application. Verification rules still apply.

### 3.3 Owner and organization staff

Access is through the organization workspace:
- create and edit draft listing content;
- preview public projection before publishing;
- publish, pause, unpublish, expire or archive according to permissions/state;
- see applications and viewings for resources in their authorized organization/property scope;
- review applicants and record reasons/status changes;
- coordinate viewings with staff/unit scheduling;
- convert an approved applicant to a tenant through explicit identity/profile linking and tenancy creation;
- see listing performance/lead metrics only where measurement and privacy policy permit.

Primary Owner, Manager, Accountant and Operations Staff do not have identical permissions. Marketplace actions are subject to permission plus resource/property scope.

### 3.4 Platform moderation

Platform Trust & Safety/authorized moderators can:
- review public listing reports;
- inspect only the data needed for an assigned moderation case;
- apply permitted temporary pause/removal restrictions;
- record reason, actor, scope and effective/expiry time;
- communicate outcomes and handle appeals according to governance policy.

Moderation does not make the platform moderator an organization member and must not alter owner financial, tenancy or ledger records.

## 4. Listing, unit and availability model

### 4.1 Separate status dimensions

Do not compress several independent concepts into one status field.

| Dimension | Examples | Owner |
|---|---|---|
| Property record lifecycle | active, archived | Property domain |
| Unit record lifecycle | active, archived | Inventory domain |
| Occupancy | vacant, occupied, future-occupied | Derived from valid tenancy interval |
| Operational availability | available, reserved/held, under maintenance, unavailable | Inventory/availability policy |
| Listing lifecycle | draft, published, paused, expired, archived/unpublished | Listing domain |
| Moderation restriction | clear, under review, temporarily restricted, removed | Platform moderation domain |
| Search projection | pending, indexed, stale, failed, removed | Search projection infrastructure |

A unit may be vacant but under maintenance. A unit can be occupied while its previous listing is unpublished. A draft listing must not appear publicly. A listing can be paused while the inventory remains active.

### 4.2 Publishing preconditions

A publish command must re-check authoritative records in a transaction/use case:
1. actor has `listing.publish` permission and valid organization/property scope;
2. organization and property are eligible for the action;
3. rental unit exists and belongs to the same organization/property;
4. property and unit are active, not archived;
5. listing content passes required field validation;
6. advertised rent is positive and currency is valid for the organization/product policy;
7. availability/occupancy/maintenance/hold conflicts are checked;
8. public media is approved, correctly associated and ready;
9. no conflicting active publication violates the approved one-listing-per-unit policy;
10. listing is not under a moderation restriction that blocks publication;
11. the publish transition and outbox event are committed atomically;
12. audit history records actor, reason/context and before/after publication state.

Draft creation never publishes. Preview must use an authenticated owner/staff path and must not create a publicly accessible URL that bypasses authorization.

### 4.3 Occupancy and availability revalidation

Availability is derived from current unit/tenancy/hold/maintenance facts and any approved temporary reservation model. The search projection may display a last-updated availability summary, but:
- public detail must re-check current listing/publication eligibility;
- application/viewing commands must re-check current availability and state;
- tenancy activation performs its own authoritative overlap checks;
- the search index cannot reserve a unit;
- a stale result must return a clear conflict, not create an invalid application or tenancy.

### 4.4 Automatic pause/unpublish

If a tenancy activates, a unit enters maintenance, a hold is placed, or moderation blocks publication:
- apply the documented state transition using the owning domain use case;
- update publication state according to approved policy;
- create audit/domain/outbox records in the same transaction;
- enqueue search projection removal/update;
- invalidate public CDN/cache as required;
- preserve applications, viewings and tenancy history according to their own lifecycle policies.

Do not delete the listing or unit to hide it from public search.

### 4.5 Multiple advertisements for one unit

**OPEN DECISION:** Whether one rental unit can have more than one active published listing across different campaigns/channels. The current database proposal suggests at most one active published listing per unit with a partial unique index if approved. Product must confirm this before the constraint is finalized.

## 5. Public listing contract and privacy

### 5.1 Explicit public DTO

Public APIs return a deliberately allow-listed projection. Do not serialize a Prisma model or reuse an owner workspace DTO.

Potential fields, subject to product approval:
- listing public ID/slug;
- title and public description;
- advertised rent and currency;
- displayed deposit/fee information only where explicitly approved;
- public location fields such as locality, city, state and PIN code at an approved precision;
- public property/unit type and selected attributes (bedrooms, bathrooms, area, furnishing, amenities);
- public availability date or availability band if approved;
- approved listing media derivative references;
- publication/last-verified indicator where useful;
- public contact/application action options.

Never expose by default:
- owner/staff phone, email or private profile;
- tenant/applicant names or contact information;
- internal notes, screening answers, documents or decision rationale;
- private property address/access instructions if the owner has not approved exact disclosure;
- identity documents, agreements, invoices or financial records;
- organization IDs, membership data or role assignments;
- unpublished/draft listing fields;
- storage keys, signed URLs or provider credentials;
- moderation investigation notes or reporter identity;
- hidden operational availability/maintenance details that create safety risks.

### 5.2 Public location precision

Location has privacy and physical-safety implications.

**OPEN DECISION:** Choose the public address precision per listing/location type: locality only, approximate map pin, street without unit number, or exact address after an approved contact/visit step.

Rules:
- store the full operational address in the private property record according to access policy;
- create a separate public location projection;
- never expose flat/unit number, door/access code, tenant occupancy details or private instructions in public results;
- do not reverse-engineer exact address from internal IDs or geospatial metadata;
- public coordinates, if supported, must be intentionally generalized/approved and not the exact entrance by default;
- apply consistent location precision across search result, detail, structured data, JSON-LD, image metadata and map links;
- remove GPS EXIF from public media where appropriate.

### 5.3 Contact privacy

Owner/staff contact details are not public by default. Use an approved contact/request workflow that:
- verifies the requester if required;
- prevents direct email/phone harvesting;
- rate-limits repeated enquiries;
- records consent/purpose as applicable;
- routes communication without exposing private destinations unless the owner explicitly chooses a supported disclosure policy;
- keeps internal notes and contact records private.

Do not place direct contact data in HTML metadata, JSON-LD, image EXIF, API errors or client-side hidden fields.

## 6. Search experience and query model

### 6.1 Search inputs

Support only approved, validated filters. Candidate filters:
- city/state/PIN/locality;
- property or unit type;
- minimum and maximum advertised rent;
- bedroom count;
- bathroom count;
- furnished/semi-furnished/unfurnished;
- area range and unit of measure;
- selected amenities;
- availability date or approved availability band;
- other future filters only after schema, UX and index plan are reviewed.

Do not launch every candidate filter merely because it is listed. Product should prioritize filters that materially help rental discovery.

### 6.2 Query validation

- use a Zod schema at API boundary;
- normalize whitespace and Unicode safely;
- cap free-text query length and filter count;
- validate integer/decimal/range bounds;
- reject min greater than max;
- allowlist sort modes and fields;
- validate city/state/PIN/locality through a maintained location catalogue where used;
- reject arbitrary SQL, JSON path, regex, wildcards or raw sort expressions;
- cap page size and requested result window;
- limit location radius/geometry bounds if geospatial search is enabled;
- use parameterized queries only.

A malformed or overly complex search must produce a safe validation response, not an unbounded table scan.

### 6.3 Default sort and sort policy

Candidate sort options:
- relevance/default;
- newest published;
- rent low to high;
- rent high to low;
- earliest approved availability (only if availability semantics are settled).

**OPEN DECISION:** Define launch sort options and what “relevance” means. A result's rank must not be determined by an undocumented hidden formula.

Rules:
- use stable tie-breakers (for example publication time and unique listing ID);
- do not expose an unsupported “verified” or “recommended” badge;
- do not imply sponsored placement unless a separate paid-placement product and disclosure policy are approved;
- avoid ranking discrimination or proxy variables that unfairly suppress protected groups;
- record ranking version/configuration for controlled experiments and incident review where needed.

### 6.4 Search results and pagination

- use cursor/keyset pagination where supported by sort order;
- use bounded page size and a modest default;
- avoid deep OFFSET pagination on large result sets;
- expose stable cursor metadata but no internal tenant/organization secrets;
- filters/sort/page belong in URL parameters when safe and shareable;
- preserve search context when opening a detail page and navigating back;
- clearly communicate result count only if count is accurate and affordable;
- avoid expensive exact count queries on every keystroke;
- show explicit no-results, partial/degraded search and retry states;
- keep result cards small and avoid loading large media unnecessarily.

Search cursor is not authorization. Every page is rebuilt from currently eligible public documents and every detail/action re-checks publication policy.

## 7. Location search architecture

### 7.1 Initial approach

Start with structured location fields and indexed PostgreSQL queries:
- country;
- state;
- city;
- PIN/postal code;
- locality/neighborhood;
- optional normalized aliases.

A canonical location catalogue may later provide autocomplete, spelling normalization and standard city/state/PIN relationships.

### 7.2 Autocomplete

- debounce text input at the client;
- impose a short minimum query length according to product testing;
- cap result count;
- rate-limit by appropriate request/risk dimensions;
- query only public location suggestions;
- cancel obsolete requests;
- avoid returning owner/property-specific private address suggestions;
- do not use raw user search strings as metric labels;
- support keyboard navigation and screen-reader announcement.

### 7.3 Geospatial extension

If radius/map search is approved:
- choose a geospatial representation and query strategy (PostGIS or other reviewed implementation);
- define coordinate reference system and precision;
- index geometry appropriately;
- use bounding-box/radius caps;
- avoid exact private entrance coordinate publication by default;
- separate private operational point from public approximate point;
- validate client coordinates and never trust them as proof of residence/current user location;
- consider location-provider cost, availability, usage terms and data-region/privacy implications.

Do not add a map/geospatial dependency until actual user requirements justify it.

## 8. Search implementation stages

### 8.1 Stage 1 — PostgreSQL source queries

For initial launch, use PostgreSQL with:
- organization-independent public listing projection/query;
- explicit published/eligible predicates;
- relevant B-tree indexes on listing status, location, rent, publication timestamp and filter dimensions;
- composite indexes matching real query patterns;
- partial index for published listings where appropriate;
- parameterized query and allow-listed sorting;
- bounded pagination and selected fields.

Validate actual query plans and index write cost with production-like distribution. Do not add every conceivable index in advance.

### 8.2 Stage 2 — Optional dedicated search index

Adopt a dedicated engine only when measured PostgreSQL search latency, relevance requirements, geo features, typo tolerance or scale cannot meet agreed objectives.

If introduced:
- PostgreSQL remains authoritative;
- the search index contains only approved public projection fields;
- one versioned index document per logical listing/projection identity;
- updates flow through transactional outbox;
- indexing is idempotent and out-of-order events cannot overwrite newer versions;
- deleted/unpublished/suspended listings are removed promptly;
- index can be fully rebuilt from PostgreSQL;
- failed/poison documents are observable and recoverable;
- user/organization/private metadata is excluded;
- listing action endpoints re-check current PostgreSQL state.

Search index failure must degrade discovery transparently; it must never authorize an application or change rental inventory.

## 9. Search projection and event synchronization

### 9.1 Projection lifecycle

Suggested projection states:
- not_required (PostgreSQL-only stage);
- pending;
- indexing;
- indexed;
- stale;
- failed;
- removal_pending;
- removed.

This is infrastructure state, not the listing's publication state.

### 9.2 Transactional update

When a listing is published/changed/paused/unpublished, the owning use case:
1. authenticates and authorizes actor;
2. validates current property/unit/organization eligibility;
3. changes authoritative listing/publication data;
4. writes audit/domain history;
5. writes outbox event with stable ID and listing version;
6. commits;
7. dispatcher queues projection update;
8. index worker reads current canonical record and allowed public projection;
9. worker applies an idempotent version-aware upsert/delete;
10. records indexed version/time or failure;
11. cache/CDN invalidation runs as a separate recoverable effect where needed.

### 9.3 Out-of-order protection

If listing version 8 is indexed before delayed version 7:
- the index worker must not overwrite version 8 with version 7;
- include monotonic source version/update sequence;
- compare current canonical version before applying;
- use conditional update or delete policy;
- record stale event skip as an expected outcome;
- allow full reindex/rebuild.

### 9.4 Index removal

Unpublish, moderation suspension/removal, archive, unit ineligibility or deletion policy must make the listing undiscoverable.
- public API must filter current authoritative state even during index lag;
- index delete is idempotent;
- public cache/CDN purge is queued and retried;
- removal age and failures are monitored;
- if public leakage risk is suspected, emergency deny/block at detail/API layer before waiting for index removal.

## 10. Listing detail and freshness

Public listing localization follows `LOCALIZATION-AND-I18N.md`. Preserve owner-authored source text; translated content, if introduced, must be labeled and must not become a new legal representation. Localized public URLs, canonical/alternate-language metadata and search normalization require an approved SEO/search policy. Locale preference never changes listing identity, rent currency, location or availability.

A listing detail request must:
- resolve public identifier/slug safely;
- load canonical listing/unit/property state or use a freshness-controlled public projection with a final eligibility check;
- ensure publication status is still public;
- ensure moderation restrictions permit visibility;
- expose only approved public DTO fields;
- return a safe not-found/unavailable result if listing is no longer public;
- avoid revealing whether a private/draft listing exists;
- record cache/version data as appropriate.

Availability display:
- state its freshness semantics (e.g., last checked time or “availability subject to confirmation”);
- do not promise that a unit remains available based on a stale search card;
- re-check at application/viewing submission;
- do not show occupied/tenant details as the reason for unavailability;
- do not treat saved status or search click as a hold.

## 11. Applications

### 11.1 Application boundaries

An application:
- belongs to a listing and its organization;
- is submitted by an applicant identity or allowed guest workflow;
- is not a tenant profile;
- does not activate a tenancy;
- does not reserve a unit indefinitely;
- retains history of submission and review;
- has applicant-facing status and separate staff-only notes;
- is protected by identity, permission and scope checks.

### 11.2 Submission workflow

1. Re-check listing is currently published and application-eligible.
2. Re-check unit/property/organization status and availability/hold conflicts.
3. Apply approved guest/account policy.
4. Validate required applicant identity/contact fields and verify contact as required.
5. Check duplicate submission policy using canonical identity/contact and listing scope.
6. Apply anti-spam, rate limits and abuse checks.
7. Validate required questions/documents only after product has approved necessity and retention.
8. Create application and initial status history transactionally.
9. Create audit/outbox events.
10. Send acknowledgement only after commit.
11. Return a safe tracking reference and clear next steps.

If availability changes between search and submission, return an explicit conflict/unavailable response. Do not accept a known-ineligible application to improve conversion metrics.

### 11.3 Duplicate applications

The system should detect repeated submissions without incorrectly merging people:
- authenticated identity + listing is the strongest deterministic duplicate candidate;
- verified phone/email can support duplicate detection under approved privacy policy;
- guest identity matching must avoid fuzzy auto-merge;
- repeated submit with same idempotency key/request fingerprint returns original result;
- same idempotency key with changed payload returns conflict;
- legitimate resubmission after rejection/withdrawal requires explicit policy.

**OPEN DECISION:** duplicate application time window, resubmission rules and whether an applicant may maintain multiple active applications for the same unit.

### 11.4 Application review

Owner/staff review requires:
- active organization membership;
- `application.review` or specific action permission;
- property assignment where applicable;
- valid listing/application relationship;
- legal state transition;
- reason when required;
- actor/reviewer and timestamp;
- audit/status history;
- applicant-facing status projection that excludes internal notes.

Actions may include request information, shortlist, accept/approve, reject or withdraw where defined by the canonical state machine. No unlisted generic status PATCH is allowed.

### 11.5 Applicant privacy

- Applicant reads only own application(s).
- Co-applicants/household members do not gain access automatically.
- Staff-only notes remain server-side and are excluded from applicant DTO.
- Uploaded applicant documents are private, scoped, audited and retention-controlled.
- Owner access is limited to authorized property/organization personnel.
- Platform support requires a valid case-scoped support grant.
- Search result, analytics and public listing DTO must never expose applications/applicant identity.

## 12. Viewings and scheduling

Viewing is separate from application approval and tenancy activation.

### 12.1 Lifecycle

Suggested states from STATE-MACHINES.md:
- requested;
- proposed;
- confirmed;
- completed;
- cancelled;
- declined;
- no_show;
- expired.

### 12.2 Workflow

1. Applicant requests a preferred slot or allowed availability window.
2. Server checks current listing eligibility and viewing policy.
3. Owner/staff with property scope reviews request.
4. Staff proposes or confirms a time according to the approved confirmation model.
5. System checks staff/unit/time conflict transaction-safely.
6. Applicant/owner receives status and any confirmation requirement.
7. Reminder is sent through notification policy.
8. Authorized actor records completion, cancellation or no-show.
9. History and reason are retained under policy.

### 12.3 Scheduling invariants

- A confirmed viewing must not conflict with staff/unit availability according to the approved rule.
- Parallel confirmation attempts must not both consume the same unavailable slot.
- Timezone must be explicit; store instants in UTC and render in recipient/organization timezone.
- No-show is recorded by an authorized actor, not inferred merely because a timer passed.
- Viewing completion does not approve the application.
- Viewing does not reserve the unit or guarantee tenancy.

**OPEN DECISION:** slot duration, who has final confirmation authority, calendar integration, cancellation cutoff, reminder timing, no-show policy and whether the unit or only assigned staff calendar is treated as exclusive.

## 13. Saved listings

- A saved listing is a personal preference belonging to an authenticated user.
- Unique (user_id, listing_id) prevents duplicate saves.
- Save/unsave is idempotent.
- Saving is not a booking, reservation, hold or application.
- A saved listing that becomes unpublished/suspended must be shown as unavailable/removed in the saved list without exposing private details.
- A user sees only their own saved records.
- Unauthenticated save requires sign-in or a separately approved local-only preference; do not silently persist sensitive account identifiers in browser storage.
- Deletion and account closure follow DATA-LIFECYCLE.md.

## 14. Listing reports, moderation and appeals

### 14.1 Report intake

Reports may include:
- inaccurate price or property details;
- duplicate/fake listing;
- suspected scam or impersonation;
- unsafe/misleading media;
- unavailable/occupied unit still advertised;
- prohibited content;
- privacy/safety concern;
- other approved reason category.

Controls:
- validate reason code and length-limit optional details;
- rate-limit by source/account/IP/device/risk dimensions;
- allow anonymous report only if approved;
- do not reveal reporter identity to listing owner by default;
- create a report record and moderation queue entry;
- report is an allegation, not proof of misconduct.

### 14.2 Moderation decisions

Authorized platform moderator actions may:
- dismiss report;
- request information;
- temporarily restrict publication;
- remove listing from public discovery;
- escalate account/listing for review;
- restore listing after review;
- record warning or other policy outcome when approved.

Each action requires:
- exact scope;
- reason code and supporting case reference;
- actor/platform grant;
- effective time and optional expiry;
- independent approval where governance requires;
- audit history;
- applicant/owner communication only when policy permits.

Moderation must not delete underlying owner inventory, tenancy, payment or ledger data.

### 14.3 Appeals

- listing owner can appeal a decision through authorized route;
- appeal has its own status and assigned reviewer;
- reviewer must not improperly self-approve the original action where independent review is required;
- original report and moderation action remain immutable evidence;
- reversal/restoration is a new action, not historical erasure;
- appeal metadata is not public.

## 15. API contracts and route boundaries

API-ROUTES.md owns exact canonical paths. Current proposed public routes include:

| Method/route | Principal | Core behavior |
|---|---|---|
| GET `/api/v1/marketplace/listings` | Public | Published listing search, allow-listed filters, cursor pagination, bounded page size |
| GET `/api/v1/marketplace/listings/{listingId}` | Public | Detail for currently public listing only |
| GET `/api/v1/marketplace/locations/suggestions` | Public | Validated and rate-limited location suggestions |
| GET `/api/v1/marketplace/filters` | Public | Supported public filter metadata |
| GET `/api/v1/marketplace/featured-listings` | Public | Curated/eligible listings under explicit ranking policy |
| POST `/api/v1/marketplace/listings/{listingId}/applications` | Public/authenticated per policy | Idempotent submission with current eligibility recheck |
| POST `/api/v1/marketplace/listings/{listingId}/viewings` | Public/authenticated per policy | Request viewing with policy/availability checks |
| POST `/api/v1/marketplace/listings/{listingId}/reports` | Public/authenticated with abuse controls | Submit moderation report |
| GET `/api/v1/me/saved-listings` | Authenticated | List caller's saved listings |
| POST `/api/v1/me/saved-listings` | Authenticated | Save own listing |
| DELETE `/api/v1/me/saved-listings/{listingId}` | Authenticated | Remove own saved listing |
| GET `/api/v1/me/applications` | Authenticated applicant | List own applications |
| GET `/api/v1/me/applications/{applicationId}` | Applicant | Read own application, no staff notes |
| POST `/api/v1/me/applications/{applicationId}/withdraw` | Applicant | Withdraw if state allows |
| GET `/api/v1/me/viewings` | Authenticated applicant | List own viewing requests |
| POST `/api/v1/me/viewings/{viewingId}/cancel` | Applicant | Cancel own viewing if policy permits |

Organization/owner routes for listing management, application review, viewing confirmation and media management must be scoped under the organization and use exact permission rules from API-ROUTES.md and ROLE-PERMISSIONS-MATRIX.md.

Every route:
- validates input using Zod;
- authorizes server-side;
- returns DTO projection, not Prisma record;
- uses stable error codes and request IDs;
- applies rate/body/query/page limits;
- uses idempotency for submissions/mutations susceptible to retry;
- does not expose staff-only/private fields to applicants;
- re-checks canonical state for consequential actions.

Do not create duplicate or conflicting API paths without updating the canonical route inventory first.

## 16. Search cache and public caching

Search pages may be cacheable only where they contain public published projections.

For every cache define:
- public/private classification;
- key and normalized filters;
- maximum age and invalidation triggers;
- stale behavior;
- purge strategy;
- response cache headers;
- data source/version;
- failure behavior.

Rules:
- no shared CDN caching of authenticated applicant, owner, tenant or admin responses;
- avoid caching per-user saved state inside shared listing results;
- public listing detail cache must be purged/invalidated on unpublish, moderation, archive, major public content change or deletion;
- search results may be briefly stale, but detail/application command must enforce current state;
- cache keys use normalized safe public search parameters;
- don't let arbitrary query params create unbounded cache cardinality;
- do not cache private address, owner contact or tenant data;
- if purge fails, server-side canonical eligibility checks must still prevent detail/action disclosure.

## 17. Ranking, recommendations and featured listings

Ranking affects user choice and business fairness. Begin with transparent deterministic rules.

Possible signals after product approval:
- text/location relevance;
- published freshness;
- match to explicit filters;
- completeness/quality of public listing content;
- availability freshness;
- curated featured status under an explicit policy.

Avoid:
- undocumented paid ranking;
- ranking based on sensitive or protected traits;
- exposing private conversion/application data;
- giving a higher rank to listings solely because owners pay unless clearly disclosed and legally reviewed;
- unstable ranking that causes duplicate/skipped pagination.

A relevance/ranking version should be testable and observable. For each ranking release, document inputs, weights/business rules, tie-breakers, exclusions and rollback plan.

**OPEN DECISION:** launch ranking formula, sponsored placement, verification badges, featured criteria, fairness review and experimentation policy.

## 18. Abuse prevention and marketplace integrity

Threats include scraping, spam applications, fake listings, phishing, price manipulation, location leakage, duplicate accounts, harassment and denial-of-service search queries.

Controls:
- route-level rate limits and burst controls;
- challenge/CAPTCHA-like mitigation only where risk requires and accessibility is preserved;
- idempotency for application/viewing/report submission;
- device/IP/destination abuse signals under privacy policy;
- input length and complexity limits;
- upload quarantine and malware scanning;
- content moderation and report/appeal workflows;
- no public direct contact details by default;
- generic account-enumeration-safe responses;
- listing owner verification/organization eligibility policy as product approves;
- abuse detection with human review for consequential actions.

Do not automatically suspend a property owner solely because one report is submitted. Use risk-based triage and proportional controls. Preserve reporter privacy and evidence.

## 19. SEO, structured data and discoverability

Public marketplace pages may be indexed by search engines only when the listing is actually public and eligible.

Rules:
- use canonical listing URLs and stable public slug/ID mapping;
- include only approved public fields in metadata/JSON-LD;
- keep application, saved listings, tenant, owner and platform routes noindex/private;
- use sitemap entries for currently eligible published listings only;
- remove unpublished/removed listings from sitemap and purge cached metadata;
- return appropriate not-found/gone behavior without exposing private existence;
- avoid exposing exact sensitive location via structured data or image metadata;
- prevent internal query/filter combinations from generating huge duplicate indexable pages;
- use robots directives as a discoverability control, not authorization.

**OPEN DECISION:** canonical slug rules, sitemap freshness, schema.org property types/fields and policy for expired listing URLs.

## 20. Marketplace analytics and owner insights

Measure only product-approved events and minimize personal data.

Potential aggregate metrics:
- listing impressions;
- search result impressions;
- listing detail views;
- save count;
- application starts/submissions;
- viewing requests;
- owner response time;
- listing publication duration;
- aggregate conversion by listing/time window.

Rules:
- do not expose applicant identities in analytics dashboards;
- distinguish unique users from requests and impressions;
- filter bots/internal staff/test traffic where possible;
- define metric windows and deduplication;
- never use analytics as source of application/payment/tenancy truth;
- owner sees only their authorized listing/property aggregates;
- small sample suppression or aggregation may be required to avoid identifying applicants;
- event names, schema/version, collection rules, purpose/consent, deduplication, bot/internal traffic filtering, retention and deletion follow PRODUCT-ANALYTICS-EVENTS.md and DATA-LIFECYCLE.md.

## 21. Database and index guidance

DATABASE-SCHEMA.md owns the exact physical schema. The current conceptual baseline includes:
- `listings` referencing `rental_units` with organization scope, advertised rent/currency, availability date, publication state and version;
- `listing_media` pointing to approved storage objects;
- `saved_listings` unique by user/listing;
- `rental_applications` referencing listing and applicant identity;
- `property_viewings` referencing listing/application and scheduling state;
- `listing_reports` and `moderation_actions`.

Potential query indexes (validate using EXPLAIN with representative data):
- published listings by location + publication time + ID;
- published listings by rent + stable tie-breaker;
- organization/listing status for owner management;
- unit/listing relationship;
- application organization + status + submitted time;
- applicant user + submitted time;
- viewing organization + status + scheduled start;
- unique saved listing by user/listing;
- report moderation queue by status/created time.

Use partial indexes for published rows where appropriate. Index combinations must reflect actual filter/sort patterns; adding every filter to one giant index can increase write overhead and reduce planner choices.

Search documents, if a dedicated index is introduced, must contain a projection version and source listing version/update sequence.

## 22. Error, empty, stale and degraded states

The UX must distinguish:
- no search results;
- filters too restrictive;
- location not recognized;
- location suggestion service unavailable;
- search provider/index unavailable;
- listing no longer available;
- listing temporarily hidden or expired;
- application submission conflict because availability changed;
- duplicate application;
- viewing slot conflict;
- report submitted/under review;
- application status not yet updated.

Rules:
- don't render missing price/availability as zero;
- don't show a stale card as guaranteed available;
- preserve user search criteria after recoverable failure;
- offer a retry that repeats only safe reads;
- critical submission uses idempotency and returns existing result on safe retry;
- do not leak private listing existence through distinct error messages;
- if search is degraded, explain the service state rather than silently returning an incomplete empty result.

## 23. Performance and capacity

PERFORMANCE-AND-SCALING.md owns platform-wide budgets. Marketplace-specific guardrails:
- bounded filter dimensions and page size;
- cursor/keyset pagination;
- query plans for location/rent/status combinations;
- limit autocomplete frequency and result count;
- responsive image derivatives and lazy loading;
- cache only public projections;
- outbox-based indexing and targeted purge;
- monitor index freshness and unpublish propagation lag;
- avoid high-cardinality analytics labels;
- cap report/application payload sizes;
- use asynchronous processing for heavy media or analytics work;
- run load tests with many small organizations and one unusually large listing owner;
- preserve DB connection capacity for payment, tenancy and security workflows.

Do not let public search consume all database connections or worker resources needed for financial operations.

## 24. Security and authorization test matrix

| Actor | Action/resource | Expected |
|---|---|---|
| Public visitor | Published listing public DTO | Allow approved fields only |
| Public visitor | Draft/unpublished/suspended listing | Deny/not-found policy without private leakage |
| Public visitor | Owner contact/private address/document | Deny |
| Applicant A | Own application | Allow approved applicant-facing fields |
| Applicant A | Applicant B application | Deny |
| Applicant A | Staff notes/review decision internals | Deny |
| Tenant A | Owner marketplace management route | Deny |
| Manager assigned Property A | Publish/manage listing for Property A with permission | Allow |
| Manager assigned Property A | Listing for unassigned Property B | Deny |
| Operations Staff without publish permission | Publish listing | Deny |
| Owner A | Organization B listing | Deny |
| Platform moderator with valid case scope | Review/report/restrict listing | Allow permitted platform action; audit |
| Support Agent without customer-access grant | Private listing/application data | Deny |
| Expired support/moderation grant | Previously allowed privileged action | Deny |
| Authenticated user | Own saved listings | Allow |
| Authenticated user | Another user's saved listings | Deny |

Every negative test must assert no sensitive data is returned and no unintended side effect occurs.

## 25. Test scenarios

### 25.1 Listing lifecycle
- draft is never publicly searchable;
- only authorized member can publish;
- invalid unit/property/organization relationship blocks publication;
- publishing rechecks current maintenance/occupancy/hold state;
- duplicate active listing policy enforced if approved;
- unpublish removes public discovery but preserves inventory/applications/viewings;
- moderation restriction hides listing without deleting property/tenancy;
- expiry job is idempotent;
- tenancy activation and listing pause/unpublish remain consistent;
- listing version/outbox ensures stale event cannot restore old public data.

### 25.2 Search behavior
- each approved filter combination returns only eligible published listings;
- min/max ranges and sort allowlists validated;
- cursor pagination is stable under concurrent publish/unpublish;
- location normalization and aliases deterministic;
- search query abuse/oversize limits enforced;
- public DTO contains no private fields;
- shared cache never includes per-user saved state;
- index outage/staleness does not authorize actions;
- unpublish purge failure still blocked by canonical detail check.

### 25.3 Application and viewing
- applicant submits only when listing currently eligible;
- duplicate request idempotent;
- same key/different payload conflicts;
- application not converted into tenant/tenancy automatically;
- staff review requires scope and permission;
- staff notes excluded from applicant response;
- concurrent applications/availability changes return explicit state/conflict;
- viewing confirmation rejects conflicting slot;
- viewing is not tenancy/reservation;
- guest/account policy tests once approved;
- contact and document requirements follow approved policy.

### 25.4 Moderation and abuse
- report submission rate limited;
- report does not automatically prove misconduct;
- moderator grant/scope/approval checked;
- moderation action audited and reversible only through a new explicit action;
- appeal reviewer separation enforced where required;
- reporter identity not exposed to listing owner without approved basis;
- platform roles never gain organization membership through moderation.

### 25.5 End-to-end
1. Owner creates property and unit.
2. Owner creates a draft listing and previews public view.
3. Authorized owner publishes after eligibility check.
4. Public user searches and opens listing.
5. Authenticated user saves listing.
6. Applicant submits application under approved account/guest policy.
7. Owner staff reviews and requests/proposes a viewing.
8. Viewing is confirmed without a calendar conflict.
9. Owner explicitly links/converts applicant to tenant profile and creates tenancy.
10. Tenancy activation triggers the approved listing availability transition.
11. Public detail/search/cache no longer misrepresents the unit as available.
12. Historical application/viewing/tenancy records remain connected.

## 26. Implementation sequence

**MKT0 — Product policy decisions**
- confirm guest vs account-required application;
- select public location precision and owner contact policy;
- confirm listing expiry and multiple-active-listing policy;
- approve application duplicate/resubmission and viewing policies;
- define sort/ranking/featured rules and public fields.

**MKT1 — Canonical listing foundation**
- confirm database constraints and listing state machine;
- implement listing draft/preview/publish/pause/unpublish;
- add explicit public DTO and eligibility query;
- add audit/outbox transaction.

**MKT2 — PostgreSQL search**
- implement allow-listed filters and stable cursor pagination;
- add measured indexes;
- implement location suggestions from approved catalogue;
- add public caching/SEO rules and invalidation.

**MKT3 — Applicant journeys**
- saved listings;
- application submit/read/withdraw/review;
- viewing request/proposal/confirmation/cancel/completion;
- duplicate detection and privacy boundaries.

**MKT4 — Moderation and abuse**
- reports, moderator queue, restrictions, appeals and access audit;
- rate limits and abuse monitoring.

**MKT5 — Search index only if required**
- define projection schema/version;
- outbox consumer, version-aware updates and delete;
- full reindex and freshness dashboard;
- staged rollout and parity checks against PostgreSQL.

**MKT6 — Analytics and optimization**
- approved aggregate funnel metrics;
- marketplace-specific load tests;
- ranking experiments only after fairness/privacy review.

## 27. Release gates

Do not launch public marketplace capabilities until:
- every public field has explicit approval and DTO allowlist;
- private owner/tenant/application/agreement data cannot be exposed;
- listing publication validates canonical unit/property/organization state;
- availability is rechecked on detail/action paths;
- application and viewing are not mistaken for tenancy/reservation;
- search has validated filters, bounded queries and cursor/page limits;
- public media is an approved derivative and private documents remain private;
- unpublish/moderation/cache invalidation behavior is tested;
- tenant/organization authorization matrix passes;
- duplicate application/idempotency rules are approved and tested;
- moderation/report and appeal controls have clear owners;
- performance/load and abuse controls are measured;
- all unresolved product policies required by the launched feature are approved.

## 28. Open product and architecture decisions

| ID | Decision | Required owner/input |
|---|---|---|
| MKT-OD-01 | Guest application vs account-required application | Product/security |
| MKT-OD-02 | Required applicant fields and contact verification | Product/privacy |
| MKT-OD-03 | Applicant document requirements and retention | Product/legal/privacy |
| MKT-OD-04 | Duplicate detection window and resubmission after rejection/withdrawal | Product |
| MKT-OD-05 | Whether application approval reserves a unit and for how long | Product/legal/operations |
| MKT-OD-06 | Public address precision and approximate map pin policy | Product/privacy/safety |
| MKT-OD-07 | Owner contact disclosure and lead-routing policy | Product/privacy |
| MKT-OD-08 | Listing expiry, renewal and owner reminder policy | Product |
| MKT-OD-09 | One or multiple active published listings per unit | Product |
| MKT-OD-10 | Viewing slot duration, confirmation, cancellation and no-show policy | Product/operations |
| MKT-OD-11 | Launch filter list and location catalogue source | Product/engineering |
| MKT-OD-12 | Default sort, relevance ranking and tie-breakers | Product |
| MKT-OD-13 | Featured/sponsored listing eligibility and disclosure | Product/legal |
| MKT-OD-14 | Owner/listing verification badge criteria | Trust & Safety/product |
| MKT-OD-15 | Dedicated search engine adoption threshold | Engineering/performance |
| MKT-OD-16 | Public cache TTL and emergency purge objective | Engineering/operations |
| MKT-OD-17 | Listing report anonymity and appeal reviewer separation | Trust & Safety/legal |
| MKT-OD-18 | Search analytics purposes, consent and small-sample suppression | Product/privacy |

No unresolved decision may be silently converted into a production rule by a developer or AI coding agent.

## 29. Cross-document consistency

- PRD defines marketplace product promise and launch scope.
- BUSINESS-RULES defines BR-MKT and BR-APP invariants.
- STATE-MACHINES defines listing, application, viewing and moderation transitions.
- DATABASE-SCHEMA and DATABASE-CONSTRAINTS define listing/application/viewing relationships and integrity.
- API-ROUTES defines exact public and owner endpoints.
- API-BUSINESS-LOGIC defines use-case orchestration and authorization.
- AUTHORIZATION and ROLE-PERMISSIONS-MATRIX define actor/property/tenant/platform scope.
- ADMIN-GOVERNANCE defines moderation and platform privilege approval.
- FILE-STORAGE defines media upload, public derivative and private document boundaries.
- BACKGROUND-JOBS and WEBHOOKS-AND-IDEMPOTENCY define projection events and reliable processing.
- NOTIFICATIONS defines applicant/owner status communication.
- AUDIT-LOGGING defines publish/review/moderation/access evidence.
- DATA-LIFECYCLE defines application/document retention and deletion.
- PERFORMANCE-AND-SCALING defines search latency, caching and load budgets.
- OBSERVABILITY defines freshness, queue and abuse signals.
- TESTING defines isolation, state, concurrency, E2E and load acceptance.

If this document conflicts with a canonical business rule or state machine, resolve the source document and update this specification. Do not let a search projection or UI status create a competing source of truth.

---

**Marketplace rule:** Search helps a person discover a published rental opportunity. Only the canonical listing, unit, organization, tenancy and authorization state can decide whether an action is valid.
