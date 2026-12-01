# Nestora — Frontend Architecture Specification

**Status:** Proposed implementation architecture; reconcile with accepted ADRs and the actual starter configuration before implementation.
**Web platform:** Next.js App Router
**Language:** TypeScript strict mode
**Styling:** Tailwind CSS v4
**Delivery:** Responsive web/PWA first; Expo/React Native may consume the versioned API later
**Authentication:** Custom server-managed sessions using secure HttpOnly cookies
**Server state:** TanStack Query where client-side caching and interaction are needed
**Forms:** React Hook Form + Zod
**Client state:** React state/context by default; Redux Toolkit only for justified cross-feature client state
**Related documents:** PRD.md, ADR.md, ARCHITECTURE.md, FOLDER-STRUCTURE.md, UI-ROUTES-AND-NAVIGATION.md, FRONTEND-STATE-MANAGEMENT.md, SEARCH-AND-MARKETPLACE.md, API-CONTRACTS.md, API-ROUTES.md, API-BUSINESS-LOGIC.md, AUTHENTICATION.md, AUTHORIZATION.md, ROLE-PERMISSIONS-MATRIX.md, ADMIN-GOVERNANCE.md, BUSINESS-RULES.md, STATE-MACHINES.md, PAYMENT-INTEGRATION.md, PAYMENT-RESILIENCE-AND-RECOVERY.md, FILE-STORAGE.md, NOTIFICATIONS.md, AUDIT-LOGGING.md, DATA-LIFECYCLE.md, PERFORMANCE-AND-SCALING.md, OBSERVABILITY.md, TESTING.md, DEPLOYMENT.md, LOCALIZATION-AND-I18N.md, design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md

---

## 1.1 Current repository baseline versus target stack

The architecture below describes the intended frontend. It must not be read as proof that every library/provider is installed.

The root `package.json` inspected on **29 November 2026** currently declares Next.js 16.4.6, React/React DOM 19.3.0, Tailwind CSS 4.3.3, TypeScript 5.x and ESLint 9.x. Its scripts are currently `dev`, `build`, `start` and `lint`.

The inspected package manifest does **not yet declare** TanStack Query, React Hook Form, Zod, Redux Toolkit, Vitest, React Testing Library or Playwright. These remain target choices in the architecture/testing documents; add them through reviewed implementation changes and compatible version checks. Do not import a proposed library before it is installed and configured.

The repository is currently a root-level Next.js app using npm. FOLDER-STRUCTURE.md describes a possible long-term feature/workspace organization; do not migrate to a monorepo solely to match a diagram. Keep the existing root app deployable while adopting boundaries incrementally.

## 1. Purpose

This document defines how the Nestora web frontend is organized, how it communicates with the backend, how authentication and authorization affect rendering, how state is owned, and how the application remains accessible, responsive, secure, and maintainable.

It is intended for human engineers and AI coding agents. It defines architectural boundaries rather than a visual design system or a complete page-by-page product specification. Exact screen requirements and URL inventory belong in UI-ROUTES-AND-NAVIGATION.md; state ownership and cache rules are expanded in FRONTEND-STATE-MANAGEMENT.md.

This is a target architecture. It does not claim that all listed folders, packages, providers, components, or screens are already implemented.

## 2. Frontend architecture principles

1. **Server-first rendering.** Prefer React Server Components for data-backed pages, layouts, and static content. Add Client Components only where browser interaction or client-only APIs are needed.
2. **Feature ownership.** Business-facing UI, query hooks, forms, schemas, and view models belong to feature modules instead of one global components folder.
3. **API is the frontend boundary.** Browser code never imports Prisma, database clients, backend repositories, secrets, or server-only domain infrastructure.
4. **No business authority in the browser.** Price, rent due, permission, tenancy status, payment success, invoice balance, and financial calculations are always validated by the server.
5. **Permission-aware composition, not permission trust.** Hiding a button improves UX; the API remains responsible for authorization on every request.
6. **Explicit state ownership.** Server data, URL state, form state, local interaction state, and global client state must not be duplicated without a reason.
7. **Private by default.** Authenticated workspace and tenant data must not enter public caches, static generation, or shared CDN caches.
8. **Accessible by default.** Keyboard navigation, visible focus, semantic HTML, readable contrast, form labels, reduced-motion support, and screen-reader feedback are acceptance criteria.
9. **Responsive by design.** Owner/staff workflows may be dashboard-oriented; tenant and public marketplace experiences must work on mobile widths first.
10. **Stable contracts.** Frontend DTOs and runtime validation align with versioned API contracts, not Prisma schema objects.
11. **Recoverable interactions.** Mutations expose pending/success/failure/unknown states and safe retry behavior.
12. **Measure before optimizing.** Use real performance measurements and bundle analysis; do not add complexity or libraries without a demonstrated need.

## 3. Application topology

The web app is the primary responsive experience and the first delivery target. It may contain:
- Public marketing and marketplace pages.
- Account registration, login, verification, and recovery.
- Organization onboarding and workspace selection.
- Owner and staff property-management tools.
- Tenant portal for rent, invoices, payments, agreements, requests, and notices.
- Platform administration surfaces with stricter access and audit requirements.

Use Next.js App Router for route composition, Server Components, layouts, loading/error boundaries, metadata, and Route Handlers where the architecture assigns the web app a backend-for-frontend responsibility.

The web app must be deployable independently from the background worker. Shared types/contracts/domain packages may be imported only through approved package public entry points.

## 4. Route groups and layouts

Canonical App Router grouping (aligned with FOLDER-STRUCTURE.md and UI-ROUTES-AND-NAVIGATION.md):

- **`(public)`:** marketing, public marketplace search/detail, public location suggestions, about, legal and public content.
- **`(auth)`:** registration, login, phone/email verification, password recovery/reset and account-security flows.
- **`(workspace)`:** one shared organization workspace for the Primary Owner, Manager, Accountant and Operations Staff. It contains the property, unit, listing, application, tenant, tenancy, agreement, billing, payment, deposit, expense, maintenance, reports and organization settings surfaces that the current principal is allowed to use.
- **`(tenant)`:** tenant self-service for the verified tenant relationship: tenancy, agreements, invoices, payments/receipts, deposits where disclosed, maintenance and profile.
- **`(platform)`:** privileged platform administration, governance, Trust & Safety moderation, support cases, platform finance operations and platform audit.
- **`api/v1`:** versioned Route Handlers for the documented public API/BFF boundary, consumed by the web app and future mobile client where applicable.

**Do not create separate `(owner)` and `(manager)` route trees for the same organization resources.** Organization roles share the workspace URL/layout structure; server-resolved permission keys, property assignments and resource scope determine which navigation items, data and actions are available. Their UX may differ through capability-aware composition, not duplicated security namespaces.

The group name in parentheses is a filesystem/layout organization and does not itself become a URL segment. The URL contract remains defined by UI-ROUTES-AND-NAVIGATION.md.

Route groups are not authorization. A page, Server Action, Route Handler and application use case must independently enforce authentication, active membership, organization state, permission and resource relationship.

### 4.1 Layout boundaries

- **Root layout:** document language, global styles, font setup, metadata defaults, and minimal stable providers only.
- **Public layout:** public navigation/footer, marketplace shell and SEO metadata. Do not load workspace financial data.
- **Auth layout:** focused authentication shell with no private workspace navigation.
- **Workspace layout:** resolve session and active organization on the server, then render the authorized workspace shell and navigation.
- **Tenant layout:** resolve tenant identity and current tenancy relationship; never assume the user is an organization member.
- **Platform admin layout:** require active platform grant and required step-up/MFA state; use separate navigation and stricter data access.
- **Feature/page layout:** add only feature-specific shared UI. Avoid deeply nested providers without ownership justification.

A layout may improve user experience but is not the only access-control boundary. Every page data loader, Server Action if adopted, Route Handler, and API use case must independently authorize sensitive data and mutations.

## 5. Server Components and Client Components

### 5.1 Default rule

Start with a Server Component. Convert only the smallest interactive island to a Client Component.

Good Server Component responsibilities:
- Load initial page data through an authorized server-side API/service boundary.
- Render dashboards, tables, details, summaries, listing content, metadata and navigation.
- Check authentication state and redirect before rendering protected content.
- Pass minimal serializable props to client islands.

Good Client Component responsibilities:
- Open/close dialogs, dropdowns, menus, tabs and interactive filters.
- Manage local input interaction and browser-only behavior.
- Run React Hook Form interactions.
- Use TanStack Query for client-driven refetching, polling, mutation state and interactive cache updates.
- Use browser APIs such as media queries, file selection, clipboard and service worker registration.

Avoid marking an entire route tree as client-rendered to support one modal or dropdown. Place the client boundary around the interactive component.

### 5.2 Server-only boundaries

- Mark modules that read session secrets, service credentials or privileged backend data as server-only using the installed framework's supported mechanism.
- Never import a server-only module into a Client Component.
- Never serialize session tokens, access credentials, provider secrets or internal authorization details into client props.
- Server Components must not expose data merely because the current UI does not display it.
- Pass explicit DTOs with allow-listed fields, not entire database records.
- Avoid passing non-serializable objects across the server/client boundary.

### 5.3 Server Actions

Server Actions are optional transport helpers, not a second business-logic layer. Adopt them only when they materially improve a same-origin form/action flow and their behavior is documented.

Every Server Action must:
- Authenticate the current session.
- Validate untrusted input with Zod.
- Re-check permission and resource scope.
- Call the application/API boundary; never implement financial domain logic directly in the action.
- Return a safe typed result.
- Protect against CSRF/origin misuse according to the framework and deployment configuration.
- Avoid trusting client-supplied organization, actor, permission, amount or state fields.

For a consistent API consumed by the future mobile app, prefer versioned API contracts for core business operations. Do not make native clients depend on Server Actions.

## 6. Data access and API integration

### 6.1 One approved API client

Create a small typed API client layer under the web app (or a shared API-client package when multiple clients need it). It should centralize:
- Base URL and environment configuration.
- Credentials/session behavior.
- Request ID/correlation headers.
- JSON serialization and response parsing.
- Zod validation of untrusted responses where needed.
- Standard success/error envelope parsing.
- AbortSignal support.
- Safe timeout policy where appropriate.
- Idempotency-Key support for eligible mutations.
- Typed domain error mapping.

Do not scatter raw fetch calls with hand-written response assumptions across components. Feature service functions should use the shared client.

### 6.2 Server-side fetch

**Preferred request path:** Route/page composition → authenticated server loader → application use case → repository/provider port → explicit DTO. API Route Handlers call the same application use cases. This avoids a needless HTTP request from a Server Component to its own Route Handler while preserving one business-logic boundary.

Do not create a second set of server-only business rules just for rendering. Server loaders must construct a trusted actor context from the server-managed session and resolve active organization/tenant/platform context from authoritative membership/grant data. They must not accept actor or permission claims from the component props.


- Server Components may call internal application/API services through an approved server-side transport.
- Avoid a needless server-to-self HTTP round trip when the architecture exposes a clean server-only application service boundary. Do not bypass authorization or module boundaries to optimize this.
- If using HTTP to call the API, use a trusted internal base URL and forward only the required session context securely.
- Never forward all inbound headers or all cookies to arbitrary downstream URLs.
- Validate and serialize output as explicit frontend DTOs.
- Set cache behavior intentionally for each data class.

### 6.3 Browser-side fetch

- Browser components call same-origin versioned API endpoints by default.
- Do not expose internal service URLs or private environment variables in client bundles.
- Use credentials only as required for the same-origin session cookie.
- Handle 401, 403, 404, 409, 422, 429, 5xx, network errors and abort separately.
- Never convert every error into an empty array or success state.
- Use stable request identifiers for support diagnostics without exposing sensitive values.

### 6.4 Cache policy

| Data category | Default policy |
|---|---|
| Public published listing/detail | Cacheable with explicit revalidation policy |
| Public marketing/legal content | Static or cached where safe |
| Authenticated workspace dashboard | Dynamic/private; no shared public cache |
| Tenant rent/invoices/payments | Dynamic/private; short client freshness window where useful |
| Admin/support/finance operations | Dynamic/private and narrowly scoped |
| User profile/preferences | Private; explicit invalidation after mutation |
| Permissions and active organization | Resolve from trusted server session/membership; refresh after membership/role changes |

Never use a shared CDN cache key that omits tenant/user/organization authorization context. Never statically generate pages containing a user's invoices, personal information or private workspace data.

For private API responses, set secure no-store/private cache headers according to deployment needs. Do not assume that using a Server Component automatically makes data private or uncached; configure the installed Next.js version's cache behavior explicitly and verify it in production builds.

## 7. Feature-based code organization

The web app should follow the repository's FOLDER-STRUCTURE.md. Illustrative shape:

- **app/** — route groups, layouts, pages, loading/error boundaries and API Route Handlers.
- **components/ui/** — accessible design-system primitives with no business ownership.
- **components/layouts/** — shared shells and structural layout patterns.
- **components/shared/** — small cross-feature components that have stable shared semantics.
- **features/authentication/** — auth screens, form schemas and auth-specific services.
- **features/properties/** — property/unit UI, queries, forms and view models.
- **features/marketplace/** — public listing search/detail and applicant interactions.
- **features/tenants/** and **features/tenancy/** — tenant relationship and lifecycle UI.
- **features/billing/** and **features/payments/** — invoice and payment presentation/interaction.
- **features/maintenance/**, **features/reports/** and **features/workspace/** — their respective feature-owned experiences.
- **hooks/** — only genuinely cross-feature hooks.
- **lib/api/**, **lib/auth/**, **lib/errors/** and **lib/formatting/** — narrow infrastructure utilities.
- **providers/** — root or workspace providers with explicit ownership.
- **store/** — Redux Toolkit only when an approved client-state use case exists.

Every feature may own components, API service functions, query/mutation hooks, Zod input schemas, form types, view models, formatters and tests.

Avoid copying business rules into feature utilities. A displayed amount is formatted by the frontend; the authoritative amount and eligibility are calculated by the backend.

### 7.1 Import direction

- App Router pages compose feature components and call authorized server-side loaders.
- Feature components may depend on their own feature service/hooks and shared UI.
- Shared UI must not import feature-specific modules.
- Features must not import another feature's private files; expose an explicit public index for intentionally shared functionality.
- Browser modules must not import backend domain/infrastructure packages that contain server-only code.
- Domain packages must not depend on React or Next.js.
- Avoid circular dependencies and broad catch-all utility modules.

## 7.2 Accessibility ownership

`design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md` is the cross-client source of truth for semantic controls, keyboard/focus, screen-reader output, contrast, zoom/reflow, reduced motion, forms, charts/maps, documents and accessibility test evidence. This architecture owns the component boundaries and server/client rendering constraints; it does not redefine the conformance target. Every shared UI primitive must satisfy the component contract and have keyboard/assistive-technology tests. A visually hidden label or automated scan alone is not sufficient evidence.

## 8. Shared design system and UI primitives

`design/DESIGN-SYSTEM.md` is the canonical visual source for brand values, primitive/semantic tokens, typography, theme appearance, component states, responsive presentation, icon and motion policy. `design/DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md` owns the future file-by-file execution order and verification plan. This architecture remains authoritative for App Router composition, Server/Client boundaries, feature ownership and data flow; do not duplicate visual token values here.

Use a small, consistent design system rather than implementing every control independently.

Shared UI should include, as required:
- Button and link action variants with consistent pending/disabled states.
- Text, phone and password inputs; select, checkbox, radio, date and currency/amount fields.
- Dialog, drawer, popover, dropdown, tooltip and command/search patterns.
- Table/data-grid primitives with responsive alternatives.
- Cards, badges, tabs, breadcrumbs and pagination.
- Skeleton, spinner, empty state, error state and retry affordance.
- Toast/live-region feedback with accessible announcements.
- Form field/error/help-text composition.
- Confirm/destructive action dialog.
- Accessible navigation, mobile menu and workspace switcher.

Use Tailwind CSS v4 in line with existing project configuration and tokens from `design/DESIGN-SYSTEM.md`. Follow `design/DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md` for the future CSS-first mapping and staged file plan. Keep color, typography, spacing, focus and semantic state tokens centralized. Do not scatter hardcoded colors across features.

Design guidance:
- Prefer semantic HTML and clear hierarchy over decorative wrappers.
- Avoid unnecessary nesting, excessive rounded corners, heavy shadows and visual clutter.
- Make dense owner/admin data readable, with an intentional mobile layout instead of simply shrinking desktop tables.
- Preserve a consistent touch target and spacing system.
- Use icons consistently and provide accessible names for icon-only controls.

Detailed tokens and visual direction should live in a design-system specification if/when one is approved, not in business-domain documents.

## 9. Forms and validation

Use React Hook Form for interactive forms and Zod for runtime validation.

- Define schemas close to the owning feature.
- Infer TypeScript input types from Zod where practical.
- Validate user input in the browser for fast feedback.
- Revalidate on the server/API; client validation is never a security boundary.
- Map server field errors to the relevant fields where safe.
- Keep field-level, form-level and network errors distinct.
- Disable duplicate submission while a mutation is pending, but still require backend idempotency for critical operations.
- Preserve entered values after recoverable network errors where safe.
- Confirm destructive, irreversible or financially sensitive actions.
- Display currency, date, phone and address formats consistently with locale and domain rules.
- Do not rely only on placeholder text for labels.
- Use input modes and autocomplete attributes appropriately for mobile and accessibility.

For multi-step flows, define explicit step state, back/forward semantics, server persistence boundaries and recovery after refresh. Do not assume that a browser session is a durable draft store.

## 10. State ownership overview

| State kind | Preferred owner | Examples |
|---|---|---|
| Canonical business state | Backend/database | Rent balance, payment status, tenancy status, permissions |
| Server/query state | TanStack Query or Server Component payload | Properties, invoices, reports, listings |
| URL/navigation state | Search params/path | Page, filters, sort, search query, selected tab when shareable |
| Form state | React Hook Form | Registration, property form, payment request, maintenance form |
| Local interaction state | React state/reducer | Dialog open, menu expanded, selected row |
| Shared client-only state | Context or Redux Toolkit when justified | Complex workspace UI state, transient multi-step client workflows |
| Derived presentation state | Pure selectors/view models | Formatted rent label, table grouping, display status text |

Do not keep a second authoritative copy of invoice totals, payment state, role permissions or tenancy lifecycle in Redux or local storage. See FRONTEND-STATE-MANAGEMENT.md for cache keys, invalidation, optimistic updates and Redux criteria.

## 11. Authentication, session and route protection

- Session identity comes from the server-managed session cookie described in AUTHENTICATION.md.
- Session cookies must be HttpOnly, Secure in production and use the approved SameSite/path/domain policy.
- Client code must never read or store the session token.
- Protected route layouts may resolve session and redirect unauthenticated visitors, but API/use-case authorization remains mandatory.
- Resolve the active organization from authenticated membership/session context; do not trust query/body values.
- A user with multiple organizations must explicitly select/switch an accessible workspace.
- Tenant access is relationship-based and separate from organization staff membership.
- Platform-admin access uses platform grants, step-up/MFA requirements and separate route/data boundaries.
- Handle expired/revoked sessions by clearing private client cache and redirecting through the correct flow.
- On logout or account switch, clear user-specific query/cache state and any persisted client-only state that could expose the prior user.

Do not use client-only route guards as the security mechanism. A hidden navigation item does not protect the underlying API.

## 12. Authorization-aware UI

The frontend authorization model has three responsibilities:
1. **Server enforcement:** authenticate, resolve security plane, active principal, organization/tenant/platform context, permission and resource scope for each protected operation.
2. **Capability projection:** return a minimal, safe capability summary for navigation and affordances.
3. **Presentation:** show/hide/disable controls based on that summary while treating every API response as authoritative.

The capability summary is a UX projection, not a credential or proof of permission. It must not be persisted as a long-lived authorization cache. Permission revocation, account suspension, organization suspension and support-grant expiry must take effect on the server immediately; the UI should refresh/clear affected state after receiving the updated session/context.


The frontend may consume a server-provided capability/permission summary to:
- Show or hide navigation entries.
- Disable unavailable actions with an understandable explanation.
- Choose the correct workspace shell.
- Avoid presenting controls that the user cannot use.

It must not:
- Trust a role name from local storage or a request body.
- Infer high-risk permissions from a generic admin boolean.
- Treat UI visibility as authorization.
- Show organization financial data to platform support roles by default.
- Mix tenant and staff capabilities.

Use permission keys and scope semantics from ROLE-PERMISSIONS-MATRIX.md and AUTHORIZATION.md. APIs must check the current permission and resource relationship at request time. After membership changes or suspension, stale UI permission data must not authorize an operation.

## 13. Loading, error, empty and unknown states

Every data-backed feature must design the full state set:

| State | UI behavior |
|---|---|
| Initial loading | Page/section skeleton that preserves layout; avoid false zero values |
| Empty | Explain what is empty and offer an authorized next action |
| Loaded | Render data with last-updated context where useful |
| Refreshing | Keep stable content and show subtle refresh status |
| Validation error | Associate message with field/form |
| Unauthorized | Redirect or show access-denied state without leaking resource existence |
| Not found | Render not-found behavior based on safe API result |
| Conflict | Explain stale/duplicate/state conflict and provide safe refresh/recovery |
| Rate limited | Explain delay and respect retry hints |
| Network/server failure | Preserve safe user input; offer retry when operation is known safe |
| Outcome unknown | Show verification pending; do not claim failure/success |
| Partial result | Make incomplete data explicit; never render missing data as zero |
| Mutation pending | Prevent accidental duplicate interaction and announce progress |
| Mutation success | Show confirmation only after server reports committed outcome |

For payment flows, use the precise unknown/outcome-pending state defined in payment documents. Do not expose a generic Try again button that silently creates a second provider order or charge.

## 14. Navigation and workspace experience

The organization workspace has one route/layout family for all organization roles. A user can belong to several organizations and may have different roles/property assignments in each. Resolve the active organization on the server, then build navigation from the current capability summary and resource scope.

- Primary Owner may see full organization administration subject to platform/product policy.
- Manager sees only permitted resources and assigned property scope.
- Accountant sees configured financial/reporting capabilities, not unrelated tenant documents or team governance.
- Operations Staff sees assigned operational work and cannot perform finance/admin actions without explicit grants.
- Custom roles use permission keys, not hard-coded role-name branches.

Do not infer that a person is an owner because they visited an owner-looking URL. Do not copy the full workspace record or permission set into local storage.


- Public, auth, shared organization workspace, tenant and platform navigation have distinct route maps. Owner/Manager/Accountant/Operations Staff are permission contexts inside the shared organization workspace, not duplicated route trees.
- Build navigation from a server-derived capability summary where appropriate.
- Resolve active workspace consistently and display its identity.
- Clearly distinguish the selected organization and property scope.
- Preserve safe search/filter/sort state in URL query parameters.
- On mobile, use navigation patterns that preserve context and provide accessible focus management.
- Do not show inaccessible links merely because a route is present in a static navigation array.
- Handle direct deep links with authorization and a safe redirect/return policy.
- Avoid redirect loops between login, workspace selection and role-specific landing pages.

See UI-ROUTES-AND-NAVIGATION.md for canonical path inventory, layouts, redirect rules and navigation permissions.

## 15. Responsive behavior

Supported surfaces:
- Small mobile devices.
- Large phones.
- Tablets in portrait and landscape.
- Laptop and desktop.
- Wide admin/finance screens.

Requirements:
- Design the public marketplace and tenant portal mobile-first.
- Use responsive dashboard composition for the shared owner/staff workspace; adapt navigation and actions from server-derived capabilities and property scope.
- Replace wide tables with deliberate mobile card/row detail patterns or controlled horizontal scrolling with clear affordances.
- Keep high-priority actions reachable without hiding critical information.
- Avoid fixed viewport heights that clip content when mobile keyboards open.
- Use responsive dialog/drawer behavior with focus trapping and scroll locking.
- Test long Indian names, addresses, phone numbers, monetary amounts and translated labels.
- Support touch, keyboard, pointer and assistive technology input.

Do not define breakpoints independently inside each feature; use a shared responsive system/tokens.

## 16. Accessibility and motion

Target WCAG 2.2 AA as the accessibility baseline unless an accepted compliance review defines a more specific target.

- Semantic landmarks, headings, lists, tables and buttons.
- Keyboard access for all interactive elements.
- Visible focus indicators and logical focus order.
- Correct labels, descriptions, error associations and autocomplete.
- Accessible modal/dialog focus management.
- Announcements for asynchronous validation, status changes and toasts.
- Sufficient text and UI contrast.
- Do not rely on color alone for status or validation.
- Provide meaningful alt text for informative imagery; decorative imagery uses empty alt.
- Respect the prefers-reduced-motion setting; avoid motion that blocks task completion.
- Avoid focus traps outside intentional modal interactions.
- Use an accessibility review for critical payment, identity and admin workflows.

Motion is progressive enhancement. It must not delay navigation, obscure critical financial information or interfere with keyboard/screen-reader usage.

## 17. SEO and public content

Only public, published, allow-listed marketplace and marketing content should be indexed.

- Define metadata and canonical URLs on public routes.
- Use server-rendered content for public listing pages and crawlable marketing content.
- Avoid indexing private tenant, owner, workspace, application or admin pages.
- Apply robots/noindex and access controls appropriately; noindex is not authorization.
- Do not expose private listing fields or tenant identity through metadata, JSON-LD, sitemap or Open Graph.
- Use stable public slugs/IDs with authorization-safe detail loading.
- Revalidate public listing pages after publish/unpublish/moderation changes according to the agreed cache policy.

## 18. Frontend security

- Keep secrets and private environment variables server-only.
- Do not store session tokens in localStorage, sessionStorage or JavaScript-readable cookies.
- Use server authorization and CSRF defenses for cookie-authenticated mutations.
- Avoid unsafe HTML injection; sanitize user-generated rich content according to an approved policy.
- Validate upload type/size and authorization on the server; browser MIME checks are only UX.
- Use Content Security Policy and secure headers appropriate to Next.js deployment.
- Avoid leaking PII, rent details, payment references or admin evidence in client logs and analytics.
- Do not send sensitive financial or identity form data to general analytics.
- Treat URL parameters, browser storage, postMessage and client state as untrusted.
- Handle open redirects by allow-listing internal destinations.
- Do not embed provider secrets or private API base URLs in client bundles.
- Use dependency scanning and lockfile review in CI.

Security requirements in SECURITY.md and AUTHENTICATION.md remain authoritative.

## 19. Performance and bundle strategy

- Keep Server Components as the default to reduce client JavaScript.
- Dynamically load large, rarely used interactive modules only when justified.
- Avoid importing whole icon/utility libraries where tree-shaking is ineffective.
- Use optimized image delivery and explicit image dimensions/sizes.
- Lazy-load below-the-fold media and non-critical client widgets.
- Avoid serial waterfalls between page data requests; use parallel loading when dependencies allow.
- Cache only public or correctly scoped data.
- Avoid over-fetching full records when a page needs a summary.
- Use pagination/virtualization for genuinely large data sets.
- Keep charts and report visualizations isolated from high-priority route bundles where possible.
- Measure route-level Web Vitals, hydration and bundle size.
- Use production build output and browser performance profiles before claiming an optimization.

Do not move sensitive data to client components merely to make it interactive. Do not add a global state library or animation framework without a defined use case.

## 20. Internationalization and display conventions

Initial market defaults:
- Locale: English (India) initially; design for additional Indian languages later.
- Resolve locale from an allow-listed route/user preference/device fallback; keep user language distinct from organization timezone and record currency.
- Use the shared translation catalogue, glossary, locale negotiation and formatting rules in LOCALIZATION-AND-I18N.md. Do not infer currency from language or device region.
- Currency: INR for the initial product market.
- Timezone: Asia/Kolkata for organization-local date/time defaults unless the organization model later supports another timezone.
- Phone: display and accept India-friendly input while storing normalized E.164.
- Dates: present unambiguous local dates; store/transport timestamps in agreed ISO format and convert at the presentation boundary.
- Money: use decimal-safe values from API contracts; format for display only in the frontend.
- Address: support Indian address shape and long locality/state/postal fields.

Never calculate canonical rent, taxes, penalties, payment allocation or ledger values in the frontend. Formatting is presentation; financial computation is server/domain responsibility.

## 21. Error boundaries and telemetry

- Add an application-level error boundary and route/feature boundaries for isolated failures.
- Keep not-found and unauthorized handling distinct from unexpected server errors.
- Provide a safe recovery action and correlation/request ID where useful.
- Send sanitized errors to the approved error-monitoring service.
- Avoid including tokens, session cookies, OTPs, payment data, form secrets or raw provider payloads in telemetry.
- Capture route, feature, release version, request ID and safe error class.
- Use frontend error monitoring alongside server logs and traces; never rely on client telemetry as the financial audit record.

## 22. Testing strategy

### Component tests
- Accessible controls, dialogs, navigation, tables, form fields, error and empty states.
- Interaction behavior and keyboard/focus management.
- Responsive state variations where practical.

### Feature tests
- Zod validation and server field-error mapping.
- Query loading/refetch/error states.
- Mutation pending/conflict/retry behavior.
- Permission-aware rendering with forbidden actions hidden/disabled.
- Workspace switching and user/session cache cleanup.
- Payment unknown state and safe refresh behavior.

### End-to-end tests
- Registration, mobile verification, login/logout and session expiry.
- Organization creation and workspace switching.
- Role-specific navigation and direct-link authorization.
- Property/unit creation and listing publish lifecycle.
- Tenant application and tenancy access.
- Invoice list/detail and payment initiation/status verification.
- Payment outcome unknown without duplicate order creation.
- Admin/support route restrictions and audited sensitive action flow.
- Mobile viewport navigation, keyboard access and critical form paths.

### Quality gates
- TypeScript strict type check.
- ESLint.
- Unit/component tests.
- API contract tests where applicable.
- Playwright end-to-end smoke and critical flows.
- Accessibility checks for critical screens.
- Production build.
- Bundle/performance checks on agreed routes.

Use real backend authorization tests in addition to frontend mocks. A frontend test that hides a button is not proof of access control.

## 23. Environment and deployment configuration

- Validate environment variables at server startup using a typed schema.
- Prefix client-exposed variables only when the value is intentionally public.
- Use separate local, preview/staging and production values.
- Never use production payment credentials in preview or automated tests.
- Keep API origins, public asset URLs and feature flags explicit.
- Verify preview deployments do not share private cache/session state with production.
- Ensure cookie domain, Secure, SameSite and trusted-origin settings match each environment.
- Ensure public cache invalidation works on publish/unpublish/moderation changes.

## 24. Implementation sequence

1. Inspect starter repository, Next.js version, package manager, TypeScript config, Tailwind v4 setup, lint/test tools and existing routes.
2. Reconcile FOLDER-STRUCTURE.md with the actual app and create only approved directories.
3. Establish server/client module boundaries and server-only protections.
4. Implement typed environment configuration and the shared API client.
5. Implement session-aware server loaders and protected layout composition.
6. Implement public/auth/workspace/tenant/admin route shells.
7. Establish shared UI primitives, semantic tokens, form field patterns and accessible states.
8. Add feature modules incrementally against API contracts.
9. Configure TanStack Query only where client cache/refetch/mutation behavior is needed.
10. Add permission-aware navigation and route experience, backed by server authorization.
11. Add responsive and accessibility testing for critical workflows.
12. Add telemetry, performance measurement, CI quality gates and deployment verification.

Do not build the entire shell or all routes before verifying authentication, organization context, permission checks and API contracts.

## 25. Acceptance checklist

- [ ] Server Components are the default; client boundaries are intentional and small.
- [ ] Client code has no Prisma/database/secrets imports.
- [ ] Feature modules own feature-specific UI and API services.
- [ ] API contracts and response envelopes are consumed consistently.
- [ ] Private data cannot enter shared/public caches or static output.
- [ ] Authentication and authorization are enforced server-side.
- [ ] Owner/staff, tenant, public visitor and platform admin remain separate access contexts.
- [ ] Loading, empty, error, conflict, pending and unknown states are designed.
- [ ] Forms use React Hook Form/Zod with server validation.
- [ ] TanStack Query and Redux Toolkit have explicit, non-overlapping responsibilities.
- [ ] UI is responsive and accessible by keyboard and assistive technology.
- [ ] Critical payment flows avoid false success/failure and unsafe retries.
- [ ] Session expiry/logout clears private client cache.
- [ ] SEO is limited to public allow-listed routes.
- [ ] Telemetry is sanitized and excludes sensitive data.
- [ ] Typecheck, lint, tests, production build and critical E2E flows pass.

## 26. Decisions requiring approval

1. Exact Next.js version and runtime behavior at implementation start.
2. Whether the web app uses same-origin Route Handlers as a BFF or calls a separate API host; avoid two competing business API layers.
3. Exact session refresh/expiry UX and server-side session lookup caching, if any.
4. TanStack Query version and provider/hydration conventions.
5. Which client state cases justify Redux Toolkit.
6. Whether Server Actions are used for selected same-origin actions.
7. Design-system tokens, component library policy and icon policy.
8. Motion/animation library and reduced-motion standard.
9. PWA/offline scope and service-worker caching boundaries; sensitive authenticated data must not be cached offline by default.
10. Supported locales and accessibility compliance review scope.
11. Analytics/error-monitoring providers and data redaction policy.
12. Exact performance budgets and CI thresholds.

Record accepted choices in ADRs and update the related frontend/API documents. Do not silently turn an optional technology into a required dependency.

---

## 27. Canonical screen composition by security surface

### 27.1 Public marketplace

Public pages should be server-rendered where useful for SEO and first content:
- listing search page consumes only public search DTOs and approved filters;
- listing detail uses public projection and current publication/visibility checks;
- public location suggestions return catalogue/public values only;
- application/viewing actions cross into authenticated or approved guest workflows;
- saved-listing state is user-specific and must not be embedded in shared CDN responses.

Public listing components must never receive an entire property, rental-unit, organization or tenant Prisma record. Location precision, owner contact disclosure, published media and availability wording follow SEARCH-AND-MARKETPLACE.md.

### 27.2 Authentication and account

- Registration and verification use purpose-bound forms and explicit challenge states.
- OTP values never appear in URLs, analytics, persistent browser storage or generic error telemetry.
- Authenticated redirects accept only validated same-origin/internal destinations.
- Account security pages do not become a second source of session truth; server session endpoints remain authoritative.

### 27.3 Organization workspace

- Resolve user, active organization, active membership and capability summary on the server.
- Render one shared workspace shell and select navigation/actions from permissions and property assignments.
- Resource pages load a scoped DTO; changing an ID in the URL must not expose a different organization/property.
- Workspace switch is a server-confirmed transition. Do not render stale Organization A data under Organization B's header while the new context is loading.
- Financial screens show canonical server state and clearly distinguish pending, unknown, failed, reversed and completed operations.

### 27.4 Tenant portal

Tenant access is resolved through a verified tenant identity and permitted tenancy relationship, not through organization staff membership. A shared unit or household relationship does not automatically reveal another occupant's private identity documents, notes or financial records.

### 27.5 Platform administration

- Use a separate platform route/layout and server-side active platform grant checks.
- Require step-up/MFA state for privileged actions where ADMIN-GOVERNANCE.md says so.
- Support data access must display its case/grant scope and expiry; the UI must not provide generic unrestricted impersonation.
- Platform finance, Trust & Safety and Support views have distinct capability sets.
- Privileged changes and sensitive data reads must follow audit requirements; a client-side confirmation dialog is not an approval workflow.

## 28. Canonical server-to-browser data flow

For each page/feature, define the boundary explicitly:

```text
Browser navigation
      |
      v
Next.js page / Server Component
      |
      +--> trusted session + security-context resolution
      |
      +--> server loader / application query
                    |
                    v
             repository / provider ports
                    |
                    v
             canonical database/provider
                    |
                    v
             allow-listed response DTO
                    |
          +---------+----------+
          |                    |
          v                    v
    Server-rendered UI    small Client Component
                               |
                               v
                     same-origin /api/v1 client
                               |
                               v
                     authenticated Route Handler
                               |
                               v
                     same application use case
```

The diagram represents a logical flow, not a requirement to HTTP-call the same application from every Server Component. Server page loaders and Route Handlers must converge on the same application use cases and authorization policies.

Data ownership rules:
- page composition owns layout and orchestration only;
- feature module owns feature UI, DTO mapping/view models and client service functions;
- API client owns transport/error-envelope behavior;
- application use case owns action orchestration and authorization context;
- domain owns invariants and lifecycle transitions;
- database/provider adapters own persistence and external protocol mapping.

## 29. Mutation contract and user-visible outcomes

Every mutation must define:
- the command and permission required;
- resource/organization/tenant scope;
- Zod request contract;
- idempotency and optimistic-concurrency requirements;
- pending state and duplicate-submit behavior;
- expected success result;
- validation, forbidden, not-found, conflict, rate-limit and server failure behavior;
- safe retry rule;
- query invalidation and navigation after success;
- audit/notification/outbox side effects owned by backend.

Frontend rules:
- local disabled/pending state improves UX but is not duplicate protection;
- commands with server idempotency reuse the same key and identical payload when retrying;
- after a network loss, display unknown/pending where the server outcome is not known;
- never automatically create a new payment order, refund or application because a response was lost;
- never display a payment as successful because the checkout window closed or redirected;
- only show committed success after server-authoritative confirmation;
- preserve safe form drafts across recoverable errors, but do not persist identity documents, passwords, OTPs or sensitive financial inputs by default.

## 30. Next.js cache, hydration and streaming guardrails

- Explicitly choose cache behavior for each fetch/query under the installed Next.js version; framework defaults are not an authorization policy.
- Public listing and marketing cache may be shared only for allow-listed published data with invalidation on publish/unpublish/moderation/deletion.
- Workspace, tenant, applicant-private and platform responses use private/no-store behavior unless a reviewed user/scope-aware cache is designed.
- Server-to-client hydration must contain only the DTO fields needed by the client island.
- Never hydrate the complete user, tenant, payment, agreement or organization object.
- TanStack Query hydration is optional; use it only where client-side cache/refetch/mutation behavior is needed.
- A server prefetch and client query must use the same stable query-key factory and security context.
- Do not cache a permission allow decision and reuse it after membership/grant revocation.
- Suspense/streaming may separate independent non-sensitive sections but must not stream protected content before authorization.
- A skeleton must not imply a zero balance, zero result count or successful payment.

## 31. Feature module public contracts

A feature may expose a small public entry point for other features/app composition. Typical exports:
- feature route/page composition components where intentionally shared;
- public DTO/view-model types;
- capability-aware navigation metadata where owned by the feature;
- explicit feature service functions only when cross-feature use is justified.

Keep private:
- internal component structure;
- feature-specific hooks and local state;
- form implementation details;
- server-only loaders/adapters;
- query keys that are not part of a cross-feature contract.

Avoid circular feature imports. If two features need shared domain behavior, move the neutral contract to an appropriate shared/domain boundary rather than importing private files from each other.

## 32. Frontend-specific release verification

For every route surface, verify:
- anonymous access behavior and validated return destination;
- current session and organization/tenant/platform context;
- direct URL access as an unauthorized actor;
- data returned is the correct surface-specific DTO;
- cache headers and revalidation are correct;
- no sensitive data is serialized into HTML, RSC payload, client bundle, URL or telemetry;
- loading/empty/error/conflict/unknown states are accessible;
- user/workspace switch clears or isolates private cache;
- mobile keyboard, viewport and navigation behavior;
- keyboard and screen-reader behavior for changed controls;
- production build and direct deep-link navigation.

For marketplace routes also verify public location precision, media derivative, stale availability messaging, unpublish/cache purge and application-time revalidation. For tenant routes verify tenant relationship and per-occupant privacy. For platform routes verify grant, step-up and support-scope behavior.

## AI and developer implementation instructions

- Inspect the actual repository before editing; the documented structure is a target, not proof that every path exists.
- Use TypeScript strict mode and Tailwind CSS v4 conventions.
- Follow App Router patterns for the installed Next.js version.
- Prefer Server Components and small Client Component islands.
- Do not import Prisma, database clients, backend repositories or secrets into browser code.
- Do not trust client role labels, organization IDs, amounts, payment states or local storage.
- Do not duplicate business rules or financial calculations in React components.
- Use shared API contracts, Zod runtime validation and feature-owned service functions. Keep public marketplace DTOs separate from private workspace/property DTOs.
- Keep private data uncached/shared only according to explicit user/organization scoping.
- Use React Hook Form for complex forms and Zod for validation.
- Use TanStack Query for server cache interactions; do not mirror the same server data in Redux.
- Add all loading/error/empty/conflict/pending/unknown states.
- Ensure frontend permission-aware UI is backed by API authorization.
- Test with keyboard, mobile viewports, real API permission behavior and production builds.
- Update UI-ROUTES-AND-NAVIGATION.md and FRONTEND-STATE-MANAGEMENT.md when route or state ownership changes.
- If an architecture decision is unresolved, record the trade-off and request an ADR rather than inventing a permanent standard.
