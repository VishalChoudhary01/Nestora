# Nestora — Mobile App Architecture Specification

**Status:** Target client architecture and release contract; product, mobile authentication and privacy decisions remain approval-gated  
**Milestone:** M11 — Native mobile (deferred until M10 production gates)  
**Client:** Expo + React Native + TypeScript (proposed)  
**Navigation:** Expo Router (preferred proposal; confirm by ADR before scaffolding)  
**API:** Existing versioned Nestora API under /api/v1  
**Initial platforms:** Android and iOS; minimum OS/device matrix to be approved at implementation  
**Backend:** Existing modular monolith, PostgreSQL/Prisma, shared application use cases and provider adapters  
**Delivery:** Development builds, signed store builds, controlled beta and staged production rollout

**Accessibility source of truth:** `design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md` owns cross-client accessibility principles, WCAG2ICT guidance, native VoiceOver/TalkBack requirements, Dynamic Type, focus/announcement behavior, document accessibility and test/release evidence. This document owns native implementation and platform/device specifics; legal applicability of IS 17802 and RPwD Rules is decided in `LEGAL-AND-COMPLIANCE-CHECKLIST.md`.

**Source-of-truth ownership**
- PRD.md and IMPLEMENTATION-ROADMAP.md own product scope and M11 sequencing.
- API-CONTRACTS.md owns versioned wire formats, transport conventions, errors, idempotency and compatibility.
- API-ROUTES.md owns endpoint/method/permission inventory.
- API-BUSINESS-LOGIC.md owns server application use cases and transaction boundaries.
- AUTHENTICATION.md owns identity, session lifecycle, recovery and revocation.
- VERIFICATION-FLOWS.md owns OTP and verification challenge semantics.
- AUTHORIZATION.md and ROLE-PERMISSIONS-MATRIX.md own security planes, actor types, permissions and resource scope.
- FRONTEND-ARCHITECTURE.md and FRONTEND-STATE-MANAGEMENT.md own the web client boundaries; this document owns native-specific UX and platform behavior.
- NOTIFICATIONS.md owns notification intent, preference, consent, delivery and callback behavior.
- FILE-STORAGE.md owns file lifecycle, private storage, scanning and signed transfer policy.
- PAYMENT-INTEGRATION.md, PAYMENT-FLOWS.md and PAYMENT-RESILIENCE-AND-RECOVERY.md own financial operations and unknown-outcome recovery.
- DATA-LIFECYCLE.md, SECURITY.md, PRODUCT-ANALYTICS-EVENTS.md and OBSERVABILITY.md own privacy, security, analytics and telemetry.
- LOCALIZATION-AND-I18N.md owns language tags, shared translation keys, locale preference precedence, date/number/currency formatting, accessibility and web/native parity.
- TESTING.md, DEPLOYMENT.md and PRODUCTION-READINESS-CHECKLIST.md own engineering verification and release gates.

> This is a target architecture, not evidence that an Expo application, mobile API authentication transport, push credentials, app-store accounts, build pipeline or mobile release has been provisioned. The mobile client must not invent new business rules, privileged permissions or financial state transitions. Do not start M11 implementation until M10 has passed its production gates and the mobile-specific decisions below are approved.

---

## 1. Purpose

Nestora's mobile application is a native client for selected owner, staff, tenant and applicant journeys. It consumes the same server-authoritative API and application use cases as the web client.

The mobile application must provide:
1. A reliable, accessible experience on supported Android and iOS devices.
2. Secure login, session lifecycle, workspace/tenant context and account recovery.
3. Public marketplace discovery and applicant journeys where included in approved launch scope.
4. Tenant self-service for invoices, receipts, agreements, maintenance and permitted account actions.
5. Owner/staff workflows selected for mobile use, without cloning the entire desktop workspace blindly.
6. Push notification handling that opens an authorized resource, not a privileged command.
7. Safe document upload/download and camera/library integration.
8. Explicit behavior under weak networks, backgrounding, process termination, session expiry and app upgrades.
9. Reproducible builds, signed releases, controlled rollout and supported API compatibility.

The native client is a presentation and interaction layer. It is not a second backend, an offline authority or a trusted source of payment/tenancy state.

## 2. Non-negotiable architecture principles

1. **Same backend rules.** Mobile and web invoke the same server application use cases, validation, authorization, state transitions and accounting rules.
2. **API first.** Mobile consumes versioned API contracts. It must not depend on Next.js Server Actions, server-only modules, direct database access or internal web routes.
3. **Server authority.** User ID, organization, tenant relationship, permissions, resource scope, price, invoice balance, payment status and lifecycle transitions are resolved by the server.
4. **Native authentication is a separate transport decision.** Do not assume browser HttpOnly cookies are automatically available to Expo/React Native. Do not introduce a bearer-token mechanism ad hoc.
5. **Secure credential storage.** Authentication secrets must not be stored in AsyncStorage, ordinary preferences, Redux persistence, local databases, logs, analytics, clipboard, screenshots or URLs.
6. **Offline is not authorization.** Cached data can support display or drafts; it cannot authorize mutations or prove a user still has access.
7. **No blind replay.** Never queue a payment, refund, tenancy activation, role change, agreement execution or approval for automatic offline replay.
8. **Explicit unknown outcomes.** A network timeout after a write does not prove that the write failed. Resolve the original operation using its operation identity/status contract.
9. **Deep links are untrusted input.** Every incoming route is parsed, allow-listed and authorized again by the server.
10. **Push is a hint.** Notification delivery/opening does not prove receipt, reading or action and cannot grant access to a resource.
11. **Least native permission.** Request camera, photo, location, contacts, notification and biometric capabilities only when the active user action needs them.
12. **Privacy by default.** Do not put tenant identity, invoice amounts, document titles, OTPs, bank details or other sensitive data into lock-screen notification content or analytics.
13. **One metric/state definition.** UI, cached query, dashboard and export must not each calculate a different business value.
14. **Version compatibility.** Released clients may remain installed after a backend deployment; preserve compatible API behavior or use an explicit minimum-supported-version gate.
15. **Release evidence matters.** A simulator happy path is not sufficient proof for store distribution, push, deep links, session revocation, offline behavior or financial workflows.

## 3. Scope and rollout strategy

### 3.1 Candidate launch sequence

1. Shared mobile foundation, build pipeline, API client and auth transport.
2. Tenant self-service: own tenancy summary, invoices, receipts, agreements and maintenance requests.
3. Public marketplace browsing and applicant account journeys, if included in product scope.
4. Owner/Manager quick actions for selected high-frequency operational tasks.
5. Push notification routing and preferences.
6. Secure media upload/document viewing.
7. Additional owner finance/reporting journeys only after scoped report APIs and mobile security review.

This is a prioritization proposal, not an approved commitment. Product must select target personas and workflows from usage evidence. Do not automatically port every web screen to mobile.

### 3.2 Explicit non-goals for initial mobile release

- Replacing the web application or desktop finance workspace.
- Implementing a second API or mobile-specific backend.
- Direct database access, cross-tenant sync or privileged data replication.
- Offline financial/tenancy/admin mutations.
- Full offline marketplace search or listing synchronization.
- Storing complete tenant documents or agreements in an app-managed public directory.
- Background GPS tracking or continuous location collection.
- Storing card data, UPI PIN, OTPs or provider secrets.
- Introducing wallet, escrow, stored-value or payment custody features.
- Building a native subscription/paywall flow before M9 billing and platform accounting are approved.
- Adding new business status values only to simplify mobile UI.

## 4. Recommended technology and version policy

### 4.1 Proposed stack

| Concern | Proposed choice | Constraint |
|---|---|---|
| Native runtime | Expo + React Native | Use a stable, supported Expo SDK at implementation time |
| Language | TypeScript strict | Shared contracts must compile without importing web-only modules |
| Navigation | Expo Router | File-based navigation is a proposal pending ADR |
| Server state | TanStack Query | Same ownership principle as web; do not persist sensitive queries by default |
| Forms | React Hook Form + Zod | Client validation improves UX; server validates again |
| Local interaction state | React state/reducer | Keep ephemeral UI local |
| Shared client state | Context or Redux Toolkit only where justified | Never store canonical permission/payment/tenancy truth |
| Secure local secrets | Expo SecureStore or approved native Keychain/Keystore adapter | Not for general cache or large files |
| Local non-secret preferences | Small typed settings store | No access tokens, session secrets or financial authority |
| Push | Expo Notifications or approved native provider adapter | Provider and credential choice requires approval |
| Device/build tooling | Expo development builds and approved CI/EAS-equivalent | Production signing secrets are restricted |
| API | Existing /api/v1 | No mobile-only business endpoint unless documented and approved |
| Tests | React Native component tests plus API contract and device E2E | Exact harness selected in implementation PR |

Avoid pinning versions in this architecture document. At M11 implementation, select the current stable Expo SDK and use the matching React Native/React/native-module compatibility matrix. Pin exact package versions and lockfile in the mobile repository and run Expo compatibility/dependency checks before building.

As reviewed on 30 November 2026, Expo's latest SDK reference lists SDK 58 with React Native 0.88 and React 19.3.0; this is a point-in-time reference, not a permanent baseline. Re-check the official SDK and native OS requirements before scaffolding or store submission.

### 4.2 Expo Go versus development builds

Use Expo Go only for early UI experiments where its native runtime supports the feature. Use development builds for application integration and realistic device testing.

Remote push notifications and associated Universal Links/App Links require app-specific native configuration and should be tested in development builds, not assumed to work correctly in Expo Go. Native credentials, app identifiers, entitlements, plugins and associated domains must be verified in a built application.

### 4.3 Version selection guardrails

- Do not upgrade React Native independently of the selected Expo SDK unless Expo compatibility policy supports it.
- Use Expo's compatible package installer/version guidance for Expo native modules.
- Keep pre-release/canary SDKs out of production unless a documented ADR accepts the risk.
- Record Node, Java/JDK, Gradle, Xcode, Android SDK and minimum OS requirements for the chosen release.
- Verify App Store and Google Play submission requirements close to release; these can change independently of Expo.
- Rebuild native binaries after native dependency/plugin/configuration changes; a JavaScript-only reload cannot install a new native module.

## 5. Mobile application topology and package boundaries

The mobile app should live in a separately buildable client application, not inside Next.js app route folders.

Proposed target only:

~~~text
apps/
  mobile/
    app/                         # Expo Router route entry points/layouts
      _layout.tsx
      (public)/
      (auth)/
      (app)/
      (tenant)/
      (organization)/
      (platform)/                # Only if explicitly approved for mobile
      +not-found.tsx
    src/
      bootstrap/
      config/
      navigation/
      features/
        auth/
        account/
        workspace/
        marketplace/
        applicant/
        tenant/
        properties/
        maintenance/
        invoices/
        payments/
        notifications/
        documents/
      shared/
        api/
        contracts/
        query/
        forms/
        components/
        theme/
        accessibility/
        permissions/
        deep-links/
        analytics/
        storage/
        platform/
      services/
        push/
        secure-session/
        file-transfer/
        biometrics/
      state/
      types/
    assets/
    plugins/
    tests/
    app.config.ts
    eas.json                    # Only if EAS is selected
    package.json
    tsconfig.json
packages/
  contracts/                     # API DTO/schema contracts portable to web/native
  api-client/                    # Portable HTTP transport, if approved
  domain-shared/                 # Pure shared value objects only; no server repositories
  design-tokens/                 # Platform-neutral tokens where useful
~~~

This tree is a target. The inspected repository is currently a root-level Next.js app and does not yet contain the mobile workspace. Do not move the web app, add a workspace manager or create empty folders merely to match this example. Adopt the layout only through a reviewed repository-structure change.

### 5.1 Dependency direction

- Route files compose screens and navigation; they do not own business calculations.
- Feature modules own screen-level state, view models, hooks and feature-specific components.
- Shared API client owns network transport, request IDs, error parsing and safe retry primitives.
- Shared contracts contain portable DTOs/Zod schemas; never import Prisma models or Node-only server packages.
- Domain rules remain in backend application/domain modules.
- Native adapters own SecureStore, notification registration, document picker, camera, file transfer and platform APIs.
- A feature may import public exports from shared modules, not private files from another feature.
- Web-only packages (Next.js, Server Components, Server Actions, browser-only components) must not enter the native dependency graph.

## 6. Native navigation and route topology

### 6.1 Security surfaces

Mirror existing security contexts without making route names an authorization system:

- Public: marketplace landing, search and public listing details.
- Auth: registration, phone verification, login, recovery and session re-authentication.
- Applicant: own saved listings, applications and viewing activity, if enabled.
- Tenant: own tenancy, invoices, receipts, agreements and maintenance.
- Organization: active workspace and authorized property/operational tasks.
- Platform: excluded from initial mobile scope unless a separate privileged-client threat review approves it.

A person may have several relationships. The app must make the active context visible and must not merge tenant and organization capabilities just because they belong to the same user account.

### 6.2 Expo Router rules

- Use route groups/layouts for navigation composition only.
- Resolve auth and active context from the session/bootstrap API.
- Treat layout redirects as UX; each API call independently enforces authorization.
- Keep path parameters opaque and non-sensitive.
- Never put email, phone, OTP, tenant name, amount, provider reference or private document key in route/query parameters.
- Use typed route parameters and a central route allow-list for external URLs.
- Provide a safe not-found/unauthorized destination without leaking resource existence.
- Preserve return destinations only after validating the destination against the app route allow-list.

### 6.3 Workspace switching

1. Load the user's accessible organization, tenant, applicant and platform contexts from an authenticated API.
2. User selects an accessible context explicitly when multiple exist.
3. Server validates context membership/relationship and returns the active context summary.
4. Clear prior-context query cache and local context-derived state.
5. Fetch new context data under keys that include the new security-context version.
6. Reject stale mutations created under the previous context.

The client must not set an arbitrary organization ID in a header and assume it is trusted. A selector is a request; the server derives and validates the effective actor context.

## 7. Authentication transport decision

### 7.1 Current web model

AUTHENTICATION.md defines an opaque server-managed session token stored as a hash/keyed hash on the server and delivered to the web browser in an HttpOnly Secure cookie. Browser JavaScript must not read or store that cookie.

A native app is not a browser cookie client. API-CONTRACTS.md explicitly says not to assume browser cookies are available in Expo/React Native and not to invent a mobile bearer-token flow in a feature endpoint.

### 7.2 Required mobile authentication ADR

Before native login is implemented, approve one dedicated mobile transport. Evaluate at least:

- A native-app-specific opaque session credential with server-side session record, rotation, device/session metadata, revocation and bounded expiry.
- A standards-based authorization-code flow with PKCE only if the chosen identity architecture/provider supports it and the API team approves the integration.

Do not implement a long-lived JWT copied from a web response as a shortcut. Do not treat a custom header supplied by the client as a trusted actor identity.

The selected transport must specify:
- login, verification, step-up and logout endpoints;
- access credential and renewal credential types, lifetimes and storage;
- rotation and reuse detection;
- server-side revoke/logout-all/device-session behavior;
- device registration and lost-device handling;
- account suspension and role/membership revocation behavior;
- recovery after app data restore or device transfer;
- multi-account/workspace switching;
- concurrent refresh race handling;
- CSRF/CORS implications for web transport versus native transport;
- API gateway, rate-limit, audit and support evidence;
- key compromise and global credential revocation behavior.

### 7.3 Secure storage requirements

For a native credential:
- Store only minimum secret material in iOS Keychain/Android Keystore-backed secure storage (for example, an approved SecureStore adapter).
- Never store credentials in AsyncStorage, Redux persistence, ordinary SQLite tables, app logs, crash reports, analytics, clipboard, screenshots or URLs.
- Use the platform's strongest feasible access class and backup/device migration policy.
- Decide whether device passcode/biometric presence gates local secret access; biometric unlock is a local convenience/security control, not proof of server authorization.
- On logout, account switch, session revocation or detected compromise, remove local secrets and clear private caches.
- If secure storage returns an error or is unavailable, fail closed for authenticated operations; do not fall back to plaintext storage.
- Do not store OTP values beyond the minimum in-memory verification interaction.

Secure storage is not a guarantee against a compromised/rooted/jailbroken device. Threat model and support policy must state this limitation.

### 7.4 App startup and token lifecycle

1. Read the minimal native credential from secure storage.
2. Ask the server to validate/renew the session under the approved transport.
3. Resolve account status, verification state and security-context version.
4. Fetch allowed contexts and capability summary.
5. Initialize private query cache only after authenticated context is established.
6. If invalid/revoked/expired, clear secret and private state and show the correct login/recovery flow.
7. If the network is unavailable, show a limited offline shell with only approved cached content; do not claim the session remains valid or permit protected writes.

Refresh/rotation must be single-flight per credential family. Two concurrent requests must not independently rotate the same renewal secret. Reuse detection or an unknown refresh result must follow the server's defined session recovery behavior rather than generating infinite retries.

## 8. Registration, phone verification and recovery

- Registration fields, normalization, OTP purpose, attempt limits, expiry and resend behavior follow AUTHENTICATION.md and VERIFICATION-FLOWS.md.
- Required mobile verification remains mandatory before approved workspace/owner actions.
- OTP must be entered through a secure form with autofill support where the platform permits; do not log it or send it to analytics.
- SMS autofill hints are UX only; server verification remains authoritative.
- Deep-linked verification must use an allow-listed URI and safe confirmation flow; link preview/scanner behavior must not consume a one-time token accidentally.
- Password reset and account recovery must use verified channels and server-side one-time challenges.
- The native app must not offer a weaker recovery route than the web application.
- Account closure, identity merge, suspension, contact change and session revocation follow the same backend policies.
- Never allow device ownership or biometric unlock to substitute for proof of account ownership.

## 9. API client and transport

### 9.1 API base and DTOs

- Use the canonical /api/v1 API base and shared API contracts.
- Keep base URL environment-specific and server-configured in the build profile.
- Never embed privileged API keys, database URLs, provider credentials or signing secrets in the binary.
- DTOs are explicit, versioned, runtime validated and separate from ORM models.
- The mobile client does not call internal worker/provider endpoints.

### 9.2 Common request behavior

Every API request should use:
- HTTPS with normal platform certificate validation;
- bounded connection and request timeout;
- request correlation ID;
- JSON content/accept headers where applicable;
- approved native authentication transport;
- idempotency key for documented retryable/financial commands;
- If-Match/version precondition where the API contract requires it;
- bounded response body parsing and schema validation.

Do not disable certificate validation or add permissive trust-all network code. Certificate pinning, if considered, needs a rotation/failure recovery plan and a security ADR; incorrect pinning can take the app offline.

### 9.3 Error mapping

Map API errors to user-visible states using API-CONTRACTS.md and ERROR-HANDLING.md:
- 401: validate/renew under approved session policy, then require login if still invalid.
- 403/404: show safe denial/not-found behavior without disclosing another person's resource.
- 409: show domain/idempotency conflict and refresh authoritative state.
- 412/428: resolve stale/missing version precondition; do not silently overwrite.
- 413/415/422: show actionable validation/file error.
- 429: respect server Retry-After and avoid client-side retry storms.
- 502/503/504: distinguish dependency failure from unknown write outcome.
- Network loss after mutation: query original operation/resource state before offering a new command.

### 9.4 Retry rules

- Safe GET can retry with bounded backoff and cancellation.
- Mutations retry only when the operation explicitly supports idempotency and the same logical idempotency key/payload is reused.
- Never generate a new idempotency key automatically after a timeout.
- Do not retry permission, validation or state conflicts without correcting the cause.
- Pause background retries when session/context is expired or authorization cannot be checked.
- Do not let retries continue indefinitely after app background/termination without a durable, server-owned operation model.

## 10. Data fetching and client-side state

### 10.1 Server state

TanStack Query is the proposed server-state owner:
- query keys include security plane, active context and resource scope;
- query functions call the shared API client and validate DTOs;
- invalidation follows source mutation and server response;
- query cancellation is used when switching contexts or leaving sensitive workflows;
- polling is limited to operations with an explicit status endpoint;
- unknown payment/refund states use canonical domain status and safe polling limits.

### 10.2 Local state

Use local React state/reducers for dialogs, tabs, selection, stepper state and unsaved transient interaction. Use React Hook Form and Zod for forms. Use Redux Toolkit only where cross-feature client-only coordination is demonstrably required.

Do not put canonical invoice balances, payment status, permissions, tenancy states, session tokens or authoritative usage limits in Redux/local storage.

### 10.3 Persistence

Persist only the minimum non-sensitive preferences needed for UX, such as theme, language or an approved last-selected context hint. A stored context hint is not authorization; revalidate it at startup.

Authenticated query-cache persistence is disabled by default. Any proposal to persist private server data needs category-level privacy review, OS backup/exclusion rules, encryption, expiry, logout/role-revocation purge and deletion propagation. Financial, tenant-document and platform-admin data should not be persisted offline by default.

## 11. Offline, poor-network and app-resume behavior

### 11.1 Allowed offline behavior

Subject to product/privacy approval:
- display explicitly cached low-risk public marketplace content;
- show non-sensitive UI shell and saved display preferences;
- retain a local draft form that contains no prohibited sensitive material;
- display a clear offline banner and last-synced timestamp;
- allow the user to retry safe read requests when connectivity returns.

### 11.2 Forbidden offline authority

Do not allow offline creation/replay of:
- provider order/payment/refund commands;
- offline payment confirmation or reversal;
- rent schedule, invoice, allocation or ledger mutation;
- tenancy activation, move-in/out, agreement execution or signature;
- role/grant/ownership/suspension/approval actions;
- sensitive document share/download outside a currently authorized transfer flow;
- any mutation whose current permission, balance, state or external result cannot be revalidated.

A local draft may be restored only as editable input. On reconnect, fetch current resource/version, rerun validation and ask the user to resolve conflicts. Do not replay a stale form as a blind overwrite.

### 11.3 Lifecycle and network change

- Handle app active/background/inactive transitions without assuming background timers will run reliably.
- Revalidate session/context when app resumes after a risk/expiry threshold.
- Cancel stale requests on account/context switch.
- Show stale-data label and last-synced time when cached information is shown.
- Treat airplane mode, captive portal, DNS failure, TLS failure and server 5xx as distinct diagnostics internally; user messaging may be simpler.
- Do not depend on background fetch for payment finalization, tenancy transitions or notification receipt. Backend jobs remain authoritative.

## 12. Push notifications and device registration

### 12.1 Registration flow

1. Explain notification purpose and request OS permission at a contextually appropriate point.
2. Receive a device push token only after permission/registration flow.
3. Send token, platform, app identifier and minimal device metadata to an authenticated API.
4. Server binds registration to the current user/device/session context and stores provider-specific token metadata securely.
5. On account switch/logout, unregister or detach the device token according to policy.
6. Rotate/update token when the OS/provider returns a new value.
7. Revoke invalid or stale tokens from provider feedback.
8. Support per-user and per-channel preferences using NOTIFICATIONS.md.

Do not trust a client-supplied user ID to bind the token. The server identifies the owner from the current authenticated actor.

### 12.2 Payload minimization

Push payloads should contain an opaque notification/reference ID and a safe route hint only. Avoid:
- tenant names or phone/email;
- property/unit address where sensitive;
- invoice amount or outstanding balance;
- payment/refund result details;
- agreement title/document URL;
- bank/provider references;
- OTP, reset token, session credential or private signed URL.

Display sensitive content only after the app opens, authenticates and fetches the authorized notification/resource.

### 12.3 Opening a notification

- Parse notification data through the same deep-link allow-list.
- Fetch the notification/resource via API.
- Re-check user session, organization/tenant relationship, permission and resource state.
- If context changed or access was revoked, show safe not-found/denial.
- Never perform a payment/refund/approval/state transition just because a notification was tapped.
- Delivery, tap and server-side action are different events.

Remote push must be tested with app-specific development and release builds, signing credentials and real device states (foreground, background, terminated, permission denied).

## 13. Deep links, Universal Links and Android App Links

### 13.1 Link types

Support only approved link patterns:
- verified public listing links;
- login/recovery/verification links;
- organization workspace/resource links;
- tenant invoice/agreement/maintenance links;
- notification routing links;
- payment return links when required by an approved provider integration.

### 13.2 Association and validation

- Use HTTPS Universal Links (iOS) and Android App Links with domain association files.
- Configure app bundle/application identifiers, associated domains and intent filters in the native build.
- Maintain a canonical web fallback for users without the app.
- Validate scheme, host, path, parameter allow-list and resource ID format.
- Disallow arbitrary external redirect targets and untrusted nested URLs.
- Do not place secrets or personal/financial data in URLs.
- Never let a deep link choose the security plane or set active organization without server validation.
- After login, resume the requested route only after server-side authorization.
- Handle expired/consumed links, app not installed, unsupported app version and duplicate link delivery safely.
- Link preview bots must not consume one-time verification tokens.

A link is a navigation request, not a capability grant. Do not use opaque IDs as a substitute for authorization.

## 14. Payments and financial UX

Payment flows reuse PAYMENT-FLOWS.md, PAYMENT-INTEGRATION.md, FINANCIAL-DOMAIN.md and PAYMENT-RESILIENCE-AND-RECOVERY.md.

- A mobile checkout screen displays server-calculated amount/currency and a verified invoice reference.
- Never calculate the payable amount from local property/rent values.
- Use only the provider's approved native SDK/web checkout integration for the selected platform and supported SDK version.
- Do not store card details, UPI PIN, CVV, provider secrets or payment credentials.
- Browser/SDK callback or app return deep link is only a signal to refresh status.
- Confirm payment only after backend verification through the provider's authoritative webhook/server lookup.
- Show processing/unknown state when outcome is ambiguous.
- Never show a generic retry action that creates a second order/charge.
- Retain operation ID and query the existing attempt/status endpoint after network recovery.
- Receipt appears only after the server confirms the financial result.
- Refund is a separate lifecycle; an app tap is a refund request, not proof of provider completion.
- Do not route subscription payments into rent invoice allocation.
- Payment screens and notification previews must not expose sensitive amount/account details on lock screen unless separately approved.

For any provider-native integration, obtain provider documentation, SDK platform support, app-store compliance requirements and test credentials at implementation time. Keep provider SDK calls behind a native adapter and server-authenticated operation model.

## 15. File upload, camera and document viewing

- Use OS document picker/photo picker/camera APIs only when required by the current user action.
- Request the narrowest system permission; prefer selected-photo access over full-library access where supported.
- Upload through FILE-STORAGE.md upload-intent/finalization and scan workflows.
- The client cannot declare a file CLEAN/READY or publish listing media.
- Do not persist private signed URLs in navigation state, analytics, push, clipboard or logs.
- Request a fresh authorized download URL through the API when needed.
- Respect file category and parent-resource scope; tenant identity/agreement/expense files are never public listing media.
- Use protected viewer behavior and safe MIME/content disposition; do not render untrusted HTML/SVG.
- Clear temporary local files after transfer or expiry according to OS/app lifecycle.
- Do not back up sensitive document cache to consumer cloud backup by default.
- Re-check download permission after context switch, logout or access revocation.

## 16. Platform permissions and device capabilities

| Capability | Request condition | Security/privacy rule |
|---|---|---|
| Camera | User starts capture/scan | No background camera access; verify file before upload |
| Photo library | User selects existing photo | Prefer selected media scope; avoid bulk library copy |
| Notifications | User opts into push | Permission denial must not block core app |
| Location | A feature genuinely needs location and user understands why | No continuous tracking by default; marketplace search can use manual location |
| Contacts | Only if a reviewed invite/import feature requires it | Do not upload entire address book; explicit purpose and minimization |
| Biometrics | Optional local unlock/step-up convenience | Does not replace server authentication or privileged step-up |
| Files/document picker | User chooses a file | Validate MIME/content/size server-side |
| Clipboard | Avoid by default | Never copy OTP/session/payment secrets automatically |

Permission prompts should be contextual, explain the feature benefit and degrade gracefully when denied. Do not repeatedly prompt after a user has denied permission; provide system-settings guidance where appropriate.

## 17. Organization, tenant and platform context

- Organization context is server-derived from the authenticated user and selected accessible workspace.
- Property scope is returned by trusted API capability/resource responses, not stored as permanent client authority.
- Tenant context is based on verified tenant-profile/account linkage; do not infer tenant relationship from phone number alone.
- Applicant context is bound to the user's authorized application records.
- Platform administration uses a separate grant, privileged session and step-up policy.
- A native build should not include platform-admin navigation or capabilities by default.
- If platform admin mobile access is ever proposed, require separate device threat model, MFA/step-up UX, role/permission review, device policy, audit and break-glass decision.
- On role/membership/property assignment revocation, clear or invalidate affected query state and require server revalidation.

## 18. Localization and display

Apply `LOCALIZATION-AND-I18N.md` as the cross-client source of truth for supported language tags, catalogue keys, glossary, user preference, locale fallback and formatting. Device locale is only a fallback hint when no explicit in-app preference exists. Do not let a language change alter currency, organization timezone, due dates or source amounts.

- Use shared localization keys and translation workflow; do not hard-code user-facing text in feature logic.
- Default locale may be English for initial release; Hindi/other languages require product and translation approval.
- Format dates/times in organization's or user's configured timezone according to field meaning.
- Use ISO currency in API data; format display with currency-aware libraries and Indian grouping for INR where applicable.
- Never use JavaScript floating-point arithmetic for money.
- Support E.164 international phone input even if +91 is the initial registration default.
- Test long names, addresses, large amounts, translated labels, font scaling and right-to-left behavior if a supported locale requires it.
- Dates that represent legal/financial deadlines must remain unambiguous and include local context where needed.

## 19. Accessibility and native interaction quality

- Support screen readers with meaningful accessible labels, roles and state announcements.
- Provide minimum touch target sizes according to current platform guidance.
- Respect system font scaling and dynamic type; avoid clipped forms and dialogs.
- Ensure text/background contrast in light/dark themes.
- Do not use color alone for payment, error, overdue or permission states.
- Manage focus for route changes, dialogs and validation errors.
- Support keyboard/switch access where platform permits.
- Provide reduced-motion behavior and avoid motion that obscures status or task completion.
- Test TalkBack and VoiceOver on critical journeys.
- Ensure loading/empty/error/unknown/offline states are announced, not only visually shown.

## 20. App configuration, environments and secrets

- Separate Development, QA/Preview, Staging and Production application identifiers/bundle IDs, app links, push credentials, API URLs and analytics destinations.
- Use public build-time values only for non-secret app configuration (API base, public feature labels, app version).
- Do not bundle database, Redis, S3, Razorpay secret, SMS/email, webhook, session-signing or backend credentials.
- Store signing certificates, provisioning profiles, push keys, EAS credentials and store API keys only in approved CI secret storage with restricted access and rotation.
- Test builds must use non-production provider accounts and data.
- Production release must be tied to a specific commit, lockfile and signed artifact.
- Feature flags are server-owned or securely delivered; a client flag does not authorize a protected operation.
- Emergency kill switches can disable a feature UX, but backend APIs must independently enforce the same operational restriction.

## 21. Build, signing and release pipeline

### 21.1 Build types

- Local development build for device debugging.
- Internal QA build with non-production environment and synthetic data.
- Staging/release-candidate build against staging APIs/provider accounts.
- Store-signed production build for approved release.

Use Expo Application Services or another reviewed CI/build service only after platform, secrets, cost and supply-chain decisions are recorded.

### 21.2 Release steps

1. Freeze scope and identify supported minimum app version.
2. Verify Expo/RN/React/native module compatibility.
3. Run typecheck, lint, unit/component, API contract and E2E suites.
4. Build Android and iOS from the same reviewed source commit and dependency lock.
5. Verify signing identity, application ID, permissions, app links and push configuration.
6. Run real-device smoke tests on supported OS matrix.
7. Verify auth/session revocation, push, deep links, upload/download and network failure.
8. Verify backend API compatibility and feature flags.
9. Complete privacy disclosures, permission-purpose declarations, store metadata and reviewer test account preparation.
10. Release to internal/beta cohort, observe crashes and critical workflow completion.
11. Obtain product, engineering, security/privacy and operations sign-off.
12. Promote staged rollout and monitor supported API/app-version cohorts.

### 21.3 App version and minimum supported version

- Every release has semantic app version and platform build number.
- API compatibility is independent from app version.
- Backend must tolerate older supported clients within approved support window.
- A minimum-version gate must be server-configurable and return a dedicated safe upgrade response, not a generic 401/500.
- Avoid forcing upgrades during a critical payment/tenancy operation without a recovery route.
- Maintain a support matrix for OS, app version, API version and native SDK.

## 22. Release rollback and incident handling

Mobile store releases cannot be rolled back as quickly as a web deployment; users may remain on an older binary.

- Use server-side capability flags to disable a broken non-critical feature.
- Preserve API compatibility for older clients during the fix window.
- Revoke compromised sessions and push tokens server-side.
- For unsafe financial behavior, disable new submissions server-side while retaining safe status/reconciliation endpoints.
- Do not rely on app uninstall to revoke server sessions or provider credentials.
- If a certificate/signing/push key is compromised, rotate through the platform procedure and verify already-installed app behavior.
- For a critical privacy/security issue, follow INCIDENT-RUNBOOKS.md and DATA-LIFECYCLE.md; preserve evidence and affected-version inventory.
- Publish a fixed build through the store/managed distribution and communicate safe workaround without exposing personal data.

## 23. App lifecycle, crash handling and local cleanup

- Handle cold start, warm start, process kill, background/foreground, OS memory pressure and interrupted upload.
- Persist only recoverable, non-sensitive user drafts.
- Resume an upload using server file-upload session/part state; do not assume the app retained an in-memory URI.
- Reconcile pending financial operation status on resume using original operation ID.
- Do not run unbounded background loops or rely on exact timer execution.
- Clear sensitive in-memory state on logout, user switch, session revocation and app security event.
- Remove expired temporary files and cached signed URL data.
- Crash reports must exclude tokens, OTP, private document content, raw API bodies and payment/provider payloads.
- A crash after a write must be resolved by re-querying server state, not repeating the mutation blindly.

## 24. Analytics and telemetry

- Product analytics follows PRODUCT-ANALYTICS-EVENTS.md; consent/purpose policy applies equally to native app events.
- Operational logs, metrics, traces, audit events and product analytics remain separate.
- Do not include tenant IDs, contact data, property addresses, invoice amounts, provider IDs, file paths or free text in event properties unless explicitly approved and minimized.
- Do not emit events for sensitive screen content or private document views without a reviewed purpose.
- App crash telemetry uses redaction before leaving the process.
- Use low-cardinality app version, OS version, platform and feature identifiers in metrics.
- Device identifiers, advertising identifiers and IP/precise location require separate purpose/privacy review.
- Analytics failure must not block app operation or backend transactions.
- Event delivery and identity stitching follow event taxonomy; local anonymous identity must not silently link across accounts or shared devices.

## 25. Security hardening and threat model

Threats include lost/stolen device, rooted/jailbroken device, malicious deep link, token theft, insecure backup, screenshot/notification leakage, app repackaging, network interception, stale cache after role revocation, clipboard exposure, file URI leakage, push-token takeover and outdated client/API behavior.

Required controls:
- secure native session storage and server-side revocation;
- transport TLS with no trust-all certificate handling;
- runtime input validation and response DTO validation;
- no embedded secrets or privileged keys;
- screen privacy/OS screenshot protections only for specifically sensitive flows where justified and platform-compatible;
- sensitive push payload minimization;
- deep-link allow-list and server-side authorization;
- private file authorization and short-lived signed transfer;
- dependency/native plugin inventory and signed build provenance;
- debug/development menu disabled or protected in production;
- no verbose production logs or sensitive crash context;
- account/device session management and supportable lost-device revocation;
- regular dependency/SDK/security patch review;
- secure data deletion/cache cleanup and no sensitive backup by default.

Biometrics do not replace backend MFA, platform-admin step-up or proof of identity. Jailbreak/root detection, certificate pinning and device attestation are risk-based controls that need threat assessment, false-positive/recovery strategy and an explicit ADR; do not add them as decorative security claims.

## 26. Data model and server-side additions

Do not add mobile-specific domain tables unless the approved capability requires them.

Potential server records:
- device/session metadata under the selected mobile authentication model;
- push token registration/revocation referencing the authenticated user;
- upload resume metadata only if not already represented by FILE-STORAGE.md;
- optional device label/last-seen metadata with privacy-controlled precision.

NOTIFICATIONS.md already proposes a future PushSubscription concept. Reconcile with that entity rather than creating duplicate device-token tables.

Any migration must define:
- user/device ownership and composite access constraints;
- token uniqueness and rotation behavior;
- last-seen/device metadata minimization;
- revocation and account-closure behavior;
- retention/deletion and backup handling;
- indexes and provider-token uniqueness scope;
- authorization and concurrency tests.

A device record does not become a new user identity, organization membership or tenant relationship.

## 27. Testing strategy

### 27.1 Unit and component tests

- schema validation, API error mapping and deep-link parser allow-list;
- auth bootstrap, context switching and cache clearing;
- query-key isolation and mutation idempotency behavior;
- permission-aware UI and accessibility labels;
- offline/stale/unknown/pending/empty/error state rendering;
- notification payload handling with malicious/untrusted values;
- upload state and cancellation handling.

### 27.2 API and contract tests

- every mobile-consumed DTO is validated against API-CONTRACTS;
- older supported app client receives compatible responses;
- 401/revocation/403/404/409/412/422/429/503/504 handling;
- active organization/tenant context is server-derived;
- cross-organization and cross-tenant IDs are denied;
- idempotency/If-Match behavior is preserved;
- no mobile endpoint bypasses canonical permission or business rules.

### 27.3 Device E2E matrix

Test real Android and iOS devices or representative cloud-device infrastructure for:
- registration, OTP verification, login/logout, session expiry and logout-all;
- app kill/restart while credentials are stored;
- role/property assignment revocation and account suspension;
- deep link when app installed/not installed, logged out, wrong account or stale;
- notification foreground/background/terminated and permission denied;
- camera/photo/document picker allowed/denied;
- upload interruption/resume and private download authorization;
- airplane mode, captive portal, slow network, DNS/TLS error and API outage;
- payment callback/timeout/unknown outcome and status recovery;
- keyboard, safe areas, dynamic text, TalkBack and VoiceOver;
- app update from previous supported release with retained server session;
- device clock skew and timezone boundaries;
- low storage, process death, biometric unavailable and secure storage failure.

### 27.4 Security and privacy tests

- credentials never appear in AsyncStorage, logs, analytics, crash reports or backup;
- revoked mobile session cannot call protected API;
- refresh/rotation race cannot create parallel valid sessions beyond policy;
- deep links cannot select another organization or tenant;
- push payload contains no prohibited personal/financial content;
- notification tap re-authorizes target resource;
- private file signed URL is not persisted or exposed;
- app account switch clears previous user's query cache and drafts;
- clipboard, screenshots and system share sheet follow sensitive-data policy;
- analytics consent withdrawal suppresses optional collection and queued events.

### 27.5 Release acceptance evidence

Record exact commit, lockfile hash, Expo SDK/RN/React versions, build profile, native dependency list, signing/app identifiers, supported OS/device matrix, test report, SBOM/dependency scan, store review state, crash/ANR results, API compatibility matrix, session/push/deep-link verification and release approvers.

## 28. Open decisions before M11

Record selected decisions in PRD/ADR and update AUTHENTICATION, API-CONTRACTS, NOTIFICATIONS, DATA-LIFECYCLE, SECURITY and the roadmap.

| ID | Decision | Owner(s) | Blocks |
|---|---|---|---|
| MOB-DEC-001 | Final M11 scope and launch personas/order | Product | Feature roadmap |
| MOB-DEC-002 | Expo SDK/React Native version and upgrade policy | Engineering | Native scaffold |
| MOB-DEC-003 | Expo Router vs React Navigation | Engineering/Product | Navigation scaffold |
| MOB-DEC-004 | Mobile authentication transport and token/session design | Security/Backend | Native login |
| MOB-DEC-005 | Session TTL, refresh rotation, device/session cap and revocation | Security/Product | Persistent login |
| MOB-DEC-006 | Biometric local unlock/step-up UX | Security/Product | Biometric feature |
| MOB-DEC-007 | Minimum Android/iOS versions and device matrix | Product/Engineering | Store support |
| MOB-DEC-008 | App identifiers, domains and Universal/App Link ownership | Engineering/Operations | Deep links |
| MOB-DEC-009 | Push provider, credentials, device registration and token cleanup | Engineering/Privacy | Remote push |
| MOB-DEC-010 | Notification consent, categories, quiet hours and lock-screen disclosure | Product/Privacy/Legal | Push content |
| MOB-DEC-011 | Tenant vs owner/staff launch workflow priority | Product | Navigation/features |
| MOB-DEC-012 | Native payment SDK/checkout approach and provider approval | Finance/Engineering/Provider | Mobile checkout |
| MOB-DEC-013 | Local cache categories, encryption, backup and retention | Security/Privacy | Offline storage |
| MOB-DEC-014 | Offline draft scope and data conflict policy | Product/Engineering | Offline forms |
| MOB-DEC-015 | Camera/photo/location/contact permission purposes | Product/Privacy | Native capability |
| MOB-DEC-016 | App analytics destination, identifier policy and consent integration | Product/Privacy | Analytics |
| MOB-DEC-017 | Build/signing service, CI runners and release approvers | Engineering/Operations | Distribution |
| MOB-DEC-018 | Store listing, privacy labels, reviewer account and support policy | Product/Legal/Operations | Public release |
| MOB-DEC-019 | Minimum supported app version and forced-upgrade criteria | Product/Engineering | API compatibility |
| MOB-DEC-020 | Mobile-specific support, lost-device and incident response | Support/Security | Production operations |
| MOB-DEC-021 | Platform-admin mobile access (default: excluded) | Security/Product | Any platform surface |
| MOB-DEC-022 | Native document viewer, local file cache and screenshot policy | Security/Privacy/Product | Sensitive documents |

No plan name, token lifetime, quota, supported OS, build provider, push vendor, SDK version or permission purpose is approved merely because it appears as an example in this document.

## 29. Implementation sequence

1. Complete M10 production gates; do not start native release work against an unstable API/security baseline.
2. Approve MOB-DEC-001..008 and write the mobile authentication ADR before implementing login.
3. Create a separate Expo app using the current stable compatible SDK and strict TypeScript configuration.
4. Add CI, development builds, environment profiles, signing-secret isolation and a smoke-test device.
5. Implement portable API client, DTO validation, error normalization, request correlation and idempotency.
6. Implement secure native session transport, startup bootstrap, logout/revocation and account/context switching.
7. Implement the first approved tenant journey end-to-end using existing API use cases.
8. Add accessible navigation, forms, loading/error/unknown/offline states and scoped query caching.
9. Add deep links and push only after association, consent, token lifecycle and notification security are approved.
10. Add document upload/download using existing private file lifecycle.
11. Add owner/staff features based on product usage and exact permission scope.
12. Add native payment integration only after provider, finance, unknown-outcome and app-store reviews.
13. Run cross-device, API compatibility, privacy/security, accessibility, performance and E2E tests.
14. Complete staged beta, support/runbook rehearsal and signed release evidence before app-store rollout.

## 30. Definition of Ready and Done

### Definition of Ready
- M10 production and API security gates are accepted.
- Mobile user journeys and launch personas are selected.
- API routes/DTOs/permissions for each feature are stable.
- Mobile authentication transport, session rotation and device revocation are approved.
- Supported OS/device matrix and Expo SDK compatibility are verified.
- Deep-link domain/app identifiers and push provider decisions are recorded.
- Local storage, privacy, permission, analytics and retention decisions are approved.
- CI build/signing ownership and store account access are ready.

### Definition of Done
- Mobile app builds reproducibly from a locked dependency set.
- Same backend permission and business-rule enforcement is used as web.
- Secure session transport, rotation, revocation and lost-device flow pass tests.
- Deep links validate input and re-authorize resources.
- Push tokens are bound to authenticated users and revocable.
- Offline behavior never blindly replays sensitive mutations.
- Payment outcomes are server-verified and unknown states safely recover.
- Private files use server-authorized short-lived transfers.
- Accessibility, device compatibility and lifecycle behavior pass the supported matrix.
- Telemetry and analytics are privacy-minimized and consent/purpose governed.
- API compatibility and minimum supported client behavior are tested.
- Store signing, metadata, privacy disclosures, support and incident runbooks are approved.
- Exact release commit/artifacts and GO approval are recorded.

### Release prohibition

Do not publish a production native app while any of these remain unproven:
- dedicated native auth transport and secure token lifecycle;
- server-side organization/tenant/platform authorization;
- deep-link and push payload security;
- API compatibility for supported app versions;
- payment unknown-outcome handling if payment is enabled;
- private document access and data-retention behavior;
- credential exclusion from logs, analytics, backups and ordinary storage;
- real-device release build, signing, accessibility and crash testing;
- lost-device/session revocation and incident ownership.

## 31. Related documents and official references

Nestora source documents:
- PRD.md and IMPLEMENTATION-ROADMAP.md — M11 scope and sequencing.
- API-CONTRACTS.md, API-ROUTES.md and API-BUSINESS-LOGIC.md — API boundary.
- AUTHENTICATION.md and VERIFICATION-FLOWS.md — identity, session and OTP.
- AUTHORIZATION.md and ROLE-PERMISSIONS-MATRIX.md — access scope.
- FRONTEND-ARCHITECTURE.md and FRONTEND-STATE-MANAGEMENT.md — shared client principles.
- UI-ROUTES-AND-NAVIGATION.md — web route taxonomy and deep-link principles.
- NOTIFICATIONS.md — notification/push lifecycle.
- FILE-STORAGE.md — private document upload/download.
- PAYMENT-INTEGRATION.md, PAYMENT-FLOWS.md and PAYMENT-RESILIENCE-AND-RECOVERY.md — financial safety.
- SECURITY.md, DATA-LIFECYCLE.md and PRODUCT-ANALYTICS-EVENTS.md — privacy and security.
- TESTING.md, DEPLOYMENT.md and PRODUCTION-READINESS-CHECKLIST.md — verification/release.

Official platform references to re-check at implementation time:
- Expo SDK compatibility and supported native versions: https://docs.expo.dev/versions/latest/
- Expo authentication guidance: https://docs.expo.dev/guides/authentication/
- Expo development builds: https://docs.expo.dev/develop/development-builds/introduction/
- Expo push notifications: https://docs.expo.dev/push-notifications/overview/
- React Native platform-specific code: https://reactnative.dev/docs/platform-specific-code

The current SDK version and native platform requirements are time-sensitive. Re-verify the official compatibility matrix, store submission requirements and package documentation before choosing versions or making a release.

Any new native authentication endpoint, mobile-only permission, device table, push payload, deep-link pattern, payment state, offline mutation or analytics event must be reflected in the canonical backend/API/security/data-lifecycle documents and tested. Do not let the mobile app become a parallel business system.
