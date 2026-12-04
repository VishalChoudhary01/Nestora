# Nestora — Frontend State Management Specification

**Status:** Proposed implementation contract; final package versions and configuration must match the repository at implementation time.
**Web framework:** Next.js App Router
**Language:** TypeScript strict mode
**Server/cache state:** TanStack Query for client-managed server data where required
**Forms:** React Hook Form + Zod
**Local interaction state:** React state/reducer
**Shared client-only state:** React Context by default; Redux Toolkit only for justified complex cross-feature state
**Canonical server state:** PostgreSQL-backed application/API services
**Related documents:** `PRD.md`, `FRONTEND-ARCHITECTURE.md`, `UI-ROUTES-AND-NAVIGATION.md`, `API-CONTRACTS.md`, `API-ROUTES.md`, `API-BUSINESS-LOGIC.md`, `AUTHENTICATION.md`, `AUTHORIZATION.md`, `ROLE-PERMISSIONS-MATRIX.md`, `BUSINESS-RULES.md`, `STATE-MACHINES.md`, `PAYMENT-INTEGRATION.md`, `PAYMENT-RESILIENCE-AND-RECOVERY.md`, `WEBHOOKS-AND-IDEMPOTENCY.md`, `SECURITY.md`, `TESTING.md`

> This document defines intended frontend behavior. It does not claim the providers, query hooks, slices, cache policies or screens are already implemented. The backend remains authoritative for business, financial, identity and authorization state.

---

## 1. Purpose

Nestora has several distinct state categories: server-owned rental records, URL navigation state, form drafts, temporary interaction state, and a small amount of cross-feature client-only state. This document defines where each category belongs, how it changes, how it is invalidated, and how it is prevented from leaking between users, tenants, organizations or platform contexts.

It is an implementation guide for engineers and AI coding agents. It must be read with the Frontend Architecture and UI Routes documents. It does not redefine backend business rules or API contracts.

## 2. Non-negotiable principles

1. **The server owns business truth.** The browser never becomes the authority for rent due, invoice balances, payment success, deposits, tenancy lifecycle, ownership, permissions, subscriptions or accounting.
2. **Do not duplicate state without a reason.** Each value has one canonical owner. A cached copy is a read model, not a second source of truth.
3. **Use the simplest owner that fits.** URL for shareable navigation state, React Hook Form for form state, React state for local interaction, TanStack Query for client-managed server state, Context for narrow shared UI state, Redux Toolkit only when justified.
4. **Server Components are valid data owners.** Do not add TanStack Query to a page solely because the library exists. Use client query state when cache/refetch/mutation behavior is actually needed.
5. **Query keys include security context.** Cache identity must distinguish user, surface, organization/tenant context and resource scope.
6. **Private cache is disposable.** Logout, session change, user switch, workspace switch, tenant-context switch, role changes or revocation clear or isolate affected private data.
7. **Never persist sensitive server data by default.** No invoice, payment, tenancy, agreement, document metadata, tenant PII or admin evidence in localStorage or generic persisted Redux/query caches.
8. **Mutations are server-confirmed.** Treat mutation responses, not optimistic guesses, as the accepted result for protected data.
9. **Critical writes require idempotency.** UI locks and disabled buttons improve experience; server idempotency and database constraints protect against duplicates.
10. **Unknown is a real state.** A lost response does not prove a mutation failed. Resolve the same operation before offering a new one.
11. **Retries are classified.** Retry safe reads selectively; never blindly replay a payment, refund, invoice issue or other irreversible command.
12. **Derived UI state is computed.** Do not store values that can be safely derived from current query data, URL parameters or form values.
13. **Avoid stale cross-scope displays.** Do not keep showing previous workspace data under a newly selected workspace while the new scope loads.
14. **State transitions follow API contracts.** UI may request named commands but never invent status jumps.
15. **Test with real permission boundaries.** A mocked UI state does not prove tenant isolation or authorization.

## 3. State ownership model

| State category | Canonical owner | Frontend tool | Examples |
|---|---|---|---|
| Canonical business state | Backend/database | Server Component DTO / TanStack Query read cache | Property, tenant, tenancy, invoice, payment, deposit |
| Session identity | Server session | Server loader + minimal client context | Authenticated user/session status |
| Authorization | Server policy engine | Minimal capability DTO for display | Permission keys, allowed navigation |
| URL/navigation state | Browser URL | Next.js router/search params | Search, filters, sort, cursor, selected resource tab |
| Form state | Current form instance | React Hook Form | Property form, registration, application |
| Local interaction state | Component | useState/useReducer | Dialog open, expanded section, active menu |
| Shared transient UI state | Narrow provider | React Context or reducer | Toast queue, command palette, unsaved-changes dialog |
| Complex client-only workflow state | Client app | Redux Toolkit only if justified | Multi-step client draft spanning distant components |
| Derived presentation state | None; compute from source | Pure function/selector | Formatted amount, grouped rows, button visibility |

### 3.1 One owner per value

Examples:
- Invoice outstanding balance comes from the API; do not mirror it in Redux.
- Current search filter belongs in URL; do not separately persist the same filter in Context.
- A form's unsaved values belong in React Hook Form; do not copy each field to Redux.
- Whether a dialog is open belongs to local React state unless unrelated distant components must coordinate it.
- A payment attempt's status belongs to the server; client cache only reflects the latest authorized status response.

If a value needs to be copied between systems, document why, when it is synchronized, and what happens when synchronization fails.

## 4. Decision tree for choosing state

Use this order:

1. **Is it canonical business or identity state?** Load it from the server/API. Never make it client-authoritative.
2. **Should the state survive refresh, be bookmarkable or shareable?** Put non-sensitive state in path/search parameters.
3. **Does it represent user input before submission?** Use React Hook Form or component-local state.
4. **Is it temporary UI behavior?** Use React state/reducer.
5. **Is it server data needed by a client component with cache, refetch, polling or mutation behavior?** Use TanStack Query.
6. **Must several distant client-only features coordinate complex transient state?** Consider Context or Redux Toolkit after documenting why prop composition/local state/query cache is insufficient.

Do not introduce Redux Toolkit simply because the app has dashboards or multiple routes.

## 5. Server Components versus TanStack Query

### 5.1 Server Component data

Prefer Server Components when:
- Data is needed for initial page render.
- The page can render from one authorized server response.
- The data does not require frequent client polling/refetch.
- Client interaction is small or isolated.
- Search/filter state is already represented in URL parameters.

Server Component loaders:
- Resolve authenticated session and authorization on the server.
- Call an approved server-side application/API boundary.
- Pass minimal serializable DTOs to child components.
- Apply explicit private/public caching policy.
- Do not expose raw Prisma records, secrets or internal authorization context.

### 5.2 TanStack Query use cases

Use TanStack Query where client behavior materially benefits from:
- Client-side pagination/filtering/search interactions that fetch data.
- Refetch after a mutation.
- Background refresh, polling or stale-while-revalidate UX.
- Mutation lifecycle and cache invalidation.
- Shared server data used by multiple mounted components.
- Reusable query state across navigations in a client-managed feature.
- Client status tracking for asynchronous operations.

### 5.3 Do not maintain competing copies

A page may use a Server Component for the initial shell and hydrate a query for an interactive client region. Choose one deliberate ownership strategy per resource/view:
- **Server-owned initial view:** pass data into the client component and use it as presentation props; do not immediately create a competing query unless needed.
- **Hydrated query:** prefetch into a request-scoped server QueryClient, dehydrate the required data and hydrate the client query using exactly the same key.
- **Client-fetched view:** render a client query state when SEO/initial server content is not required.

Avoid fetching the same resource independently in a Server Component and a client query with different DTO/cache semantics.

## 6. QueryClient lifecycle and provider placement

### 6.1 Browser QueryClient

- Create one QueryClient per mounted browser application/provider instance.
- Keep provider placement as low as practical; public, auth, workspace, tenant and platform boundaries may need different cache-reset behavior.
- Configure defaults centrally and allow feature-specific overrides only with documented justification.
- Do not recreate the QueryClient on every render.
- Do not share a browser QueryClient between different authenticated identities.

### 6.2 Server QueryClient

**Create a new QueryClient for each server request/rendering context.** Never use a module-global server QueryClient or global in-memory cache for user-specific data.

A server-global query cache can accidentally expose one user's cached result to another request. Request-scoped creation is mandatory when query hydration is used for private data.

### 6.3 Provider rules

- Root provider should contain only truly app-wide client infrastructure.
- Do not initialize platform-admin or workspace-specific cache data in the public root shell.
- A context switch must reset or scope the relevant private cache.
- Keep server-only session resolution outside the client QueryClient.
- Never put the session token in QueryClient defaults, query keys, mutation keys, dehydrated state or Redux.

## 7. Query key architecture

Query keys are stable cache identities. Use typed key factories per feature, not handwritten string arrays scattered through components.

### 7.1 Key structure

Recommended conceptual order:

```text
[
  "nestora",
  "v1",
  surface,
  principal-scope,
  organization-or-tenant-context,
  feature,
  resource-or-list,
  parameters
]
```

Examples (illustrative only):

```ts
type WorkspaceCacheScope = {
  userId: string;
  sessionEpoch: string;
  organizationId: string;
};

export const workspaceKeys = {
  root: (scope: WorkspaceCacheScope) =>
    ["nestora", "v1", "workspace", scope.userId, scope.sessionEpoch, scope.organizationId] as const,

  properties: (scope: WorkspaceCacheScope) =>
    [...workspaceKeys.root(scope), "properties"] as const,

  propertyList: (scope: WorkspaceCacheScope, filters: PropertyFilters) =>
    [...workspaceKeys.properties(scope), "list", normalizePropertyFilters(filters)] as const,

  propertyDetail: (scope: WorkspaceCacheScope, propertyId: string) =>
    [...workspaceKeys.properties(scope), "detail", propertyId] as const,
};
```

Tenant and platform factories must use distinct surface/context scopes. Do not use the example type as permission evidence.

### 7.2 Required key properties

- Include API version or a stable version namespace.
- Include surface/context when the same resource type can be viewed under different principals.
- Include authenticated user identity or another server-issued, non-secret session/cache epoch to prevent cross-user reuse.
- Include organization ID for organization-scoped resources.
- Include tenant relationship/context for tenant-scoped data where required.
- Include every response-affecting filter, sort, cursor, locale or pagination input in a normalized serializable form.
- Do not include tokens, cookies, OTPs, passwords, full phone/email, sensitive PII or raw request bodies.
- Do not rely solely on organization slug; resolve to canonical organization ID.
- Avoid non-serializable objects, functions, Dates without normalization, class instances or unstable object references.

A session epoch is a non-secret cache-scope identifier that changes when the authenticated context materially changes. It must not be an authentication credential.

### 7.3 Stable parameter normalization

Normalize equivalent filters before constructing keys:
- Remove undefined optional values.
- Apply documented default sort/page size consistently.
- Normalize case only where API search semantics are case-insensitive.
- Sort set-like filter arrays.
- Convert date filters to a documented ISO/local-date format.
- Keep cursor and page size explicit.
- Do not normalize values in a way that changes backend meaning.

## 8. Cache scope isolation

Nestora has several security contexts that must not share cache accidentally.

| Context | Required cache scope |
|---|---|
| Public marketplace | Public surface + public API version + search/listing key |
| Authenticated account | User + session/cache epoch |
| Organization workspace | User/session epoch + canonical organization ID + feature/resource |
| Tenant portal | User/session epoch + verified tenant context + feature/resource |
| Platform administration | User/session epoch + platform grant/cache epoch + platform feature/resource |
| Anonymous/pending registration | Auth challenge context only; no private account DTOs |

### 8.1 Workspace switch

On switching from Organization A to Organization B:
1. Ask the server to validate membership and switch active context.
2. Wait for successful server response.
3. Clear or remove Organization A's private queries, or move to a new query scope that cannot reuse A's records.
4. Load Organization B's context, capabilities and authorized data.
5. Do not render A's stale data under B's header while loading.
6. Revalidate route/resource access server-side.
7. If the switch fails, keep the server-confirmed active context; do not switch optimistically.

If caches are retained for a deliberate fast-return UX, their key must include canonical organization and user/session scope, and the UI must never show them while another organization is active. Default policy is to remove the previous organization's private cache.

### 8.2 User/account switch

On logout, account switch or session invalidation:
- Cancel in-flight queries.
- Remove all private query cache.
- Clear transient identity/capability providers.
- Clear any user-specific Redux state.
- Remove user-specific form drafts only where policy requires; sensitive drafts should not have been persisted by default.
- Route to the new authenticated context only after server confirmation.

### 8.3 Role and permission changes

When membership, property assignment, platform grant or role changes:
- Server authorization is immediately authoritative.
- Refresh current session/capability context.
- Invalidate affected resource queries.
- Remove data the actor is no longer allowed to access.
- Re-check direct routes and mutation permissions at server.
- Do not assume a cached capability summary remains valid after a role update.

### 8.4 Tenant relationship changes

When tenant link, tenancy status or account relationship changes:
- Refresh tenant context.
- Remove queries for relationships no longer accessible.
- Revalidate historical read permission according to retention policy.
- Do not reuse workspace member cache as tenant data or vice versa.

## 9. Query defaults and freshness policy

Configure shared defaults centrally, then override by data category.

| Query category | Suggested behavior |
|---|---|
| Public curated/marketing data | Longer freshness; revalidate after content update |
| Public listing/search | Moderate freshness; availability rechecked by detail/application command |
| Workspace property/list summaries | Moderate freshness; invalidate after related mutations |
| Tenant invoice/payment/deposit data | Short freshness or explicit refetch after actions; never assume cached value is payable truth |
| Authorization/capability context | Refresh after session/workspace/role changes; fail closed when stale access is suspected |
| Reports/aggregates | Explicit refresh policy and generated-at timestamp |
| Async operation status | Poll at bounded interval only while pending/unknown and stop on terminal state |
| Static reference data | Longer freshness where changes are infrequent and public |

Do not select exact staleTime/gcTime values without considering:
- Product update frequency.
- Security sensitivity.
- User-visible staleness impact.
- API rate limits.
- Expected navigation behavior.
- Live invalidation support.
- Memory and mobile-device limits.

Cache freshness is a UX/performance policy, not authorization. Even a fresh query can be denied by the API.

## 10. Retry and refetch rules

### 10.1 Safe reads

- Retry transient network errors and selected 5xx responses with bounded backoff and jitter.
- Do not repeatedly retry 400/401/403/404/409/422 as though they were transient.
- Respect rate-limit response guidance.
- Use AbortSignal when the query becomes irrelevant or the component unmounts.
- Prevent overlapping polling requests unless the feature explicitly needs it.
- Avoid aggressive refetch-on-focus for high-cost or sensitive reports.

### 10.2 Mutations

- Do not configure global automatic retries for all mutations.
- For idempotent commands, retry only using the same idempotency key and matching payload.
- For non-idempotent commands, do not automatically retry after a network failure.
- For payment/refund/financial writes, treat lost response as outcome unknown and query the same operation/resource.
- For a 409 conflict, refresh current state and explain the conflict; do not blindly replay.
- For a 401/403, stop retries, clear/refresh auth context as appropriate and never show stale data as permission.
- Retry notification/background side effects through the backend worker, not by repeated client button clicks.

## 11. Mutation lifecycle and cache invalidation

Each feature mutation defines:
- Input schema.
- Idempotency requirements.
- API endpoint/use case.
- Pending UX.
- Success response DTO.
- Error classification.
- Queries invalidated or updated.
- Whether optimistic update is permitted.
- Recovery behavior if outcome is unknown.

### 11.1 General pattern

```ts
const mutation = useMutation({
  mutationFn: createProperty,
  onSuccess: async (created) => {
    await queryClient.invalidateQueries({
      queryKey: workspaceKeys.properties(scope),
    });

    // If the list response contract is stable, navigation can use
    // the authoritative created DTO without inventing new server state.
    router.push(propertyHref(created.id));
  },
});
```

This is illustrative. Adapt to the installed TanStack Query API and Nestora's typed API client.

### 11.2 Invalidation rules

Invalidate from the narrowest affected feature boundary, not the entire app by default.

| Mutation | Typical invalidation |
|---|---|
| Create/update/archive property | Property lists/detail; affected dashboard/occupancy summaries |
| Create/update unit | Unit list/detail; property summary; availability/listing eligibility view |
| Publish/pause listing | Organization listing list/detail; public listing queries/related search cache where invalidation is available |
| Approve application | Application list/detail; listing applicant count/availability; tenant/tenancy draft views if created |
| Activate/move-out tenancy | Tenancy detail/list; unit occupancy; listing eligibility; invoices/rent schedule; tenant summary |
| Update rent schedule | Schedule detail/list; future billing previews; affected invoice generation view |
| Issue/credit invoice | Invoice list/detail; outstanding report; tenant invoice list; payment eligibility summaries |
| Confirm offline payment | Payment list/detail; invoice balances; tenant payment/invoice views; collections report |
| Provider payment confirmed | Same payment/invoice/tenant/collection views; server event/revalidation may also notify clients |
| Refund confirmed | Refund list/detail; payment detail; allocation/invoice balances; reports |
| Deposit receipt/deduction/refund | Deposit statement/list; tenant disclosure view; relevant reports |
| Maintenance status/assignment | Queue/detail; dashboard counters; tenant-visible request if appropriate |
| Workspace membership/role change | Workspace context, member list, capability/navigation queries and impacted private resources |
| Subscription plan change | Subscription detail/entitlement views; do not invalidate rental invoices indiscriminately |

Server-provided mutation results may update a detail query when the response exactly matches its DTO and scope. Invalidate lists/aggregates that may be affected by sorting, filtering, totals or derived status.

### 11.3 Query cache is not a financial ledger

Never update cached invoice balance/payment status as a substitute for confirmed server financial processing. Use authoritative response DTOs and refetch after provider confirmation. Reconciliation and webhook processing happen on the backend; client cache may learn about changes through polling, refresh, or an approved notification channel.

## 12. Optimistic updates

Optimistic UI is appropriate only when the expected change is:
- Reversible and low-risk.
- Fully understood in the frontend.
- Not a financial/identity/authorization authority.
- Not likely to conflict with concurrent edits.
- Supported by reliable rollback and conflict handling.

Possible candidates after product review:
- Save/unsave a public listing.
- Toggle a local preference with simple server confirmation.
- Reorder a purely presentational list if the backend supports an idempotent ordering command.

Usually **not appropriate**:
- Invoice paid/outstanding balance.
- Payment/refund success.
- Security deposit balance.
- Rent schedule or generated invoice amount.
- Tenancy activation/move-out.
- Property occupancy/availability when derived from tenancy state.
- Membership role/permission.
- Organization suspension.
- Expense approval or ledger posting.
- Any provider checkout or payment attempt outcome.

### 12.1 Required optimistic rollback pattern

Where approved:
1. Cancel outgoing refetches for the affected key.
2. Snapshot current cache.
3. Apply a minimal optimistic presentation change.
4. On success, replace with authoritative server DTO or invalidate.
5. On failure, restore snapshot.
6. On conflict, refetch current resource and display the actual state.
7. Do not rollback unrelated cache records.
8. Ensure concurrent mutation ordering is safe; otherwise avoid optimistic update.

An optimistic label must never be mistaken for a committed financial/business state.

## 13. Payment and financial state handling

Financial screens require stricter rules than ordinary forms.

### 13.1 Payment attempt

The frontend tracks the existing server-issued attempt ID. It may display:
- Creating attempt.
- Redirecting/opening provider checkout.
- Awaiting provider confirmation.
- Verification pending/outcome unknown.
- Confirmed.
- Definitively failed/cancelled/expired according to server state.
- Review required / contact support where appropriate.

The client never sets payment status directly.

### 13.2 Unknown outcome

If browser callback, network request or redirect is interrupted:
1. Retain the same attempt identity in the current workflow.
2. Show neutral verification-pending language.
3. Read the same attempt from the status endpoint.
4. Allow safe status refresh under API rate limits.
5. Do not make a new attempt automatically.
6. If the server reports unresolved state, preserve it and guide the tenant not to pay again until resolved where duplicate-charge risk exists.

Do not clear an unknown attempt simply because the user refreshes, closes the tab or returns later. A server-side attempt list/history is the recovery source.

### 13.3 Idempotency key lifecycle

- Generate one key for one logical user command.
- Reuse the same key and identical payload after retry or lost response.
- Keep the key available for the lifetime of that pending command.
- Do not generate a new key on every React render or every network retry.
- A new key represents a new intentional command and must not be offered while the earlier command is still unresolved.
- The API is authoritative for idempotency; frontend key storage is an aid, not the correctness mechanism.

### 13.4 No optimistic finance

No optimistic changes to money, payment, invoice, refund, allocation, deposit or ledger state. Display a pending command state, then use authoritative server response/refetch.

## 14. Form state with React Hook Form and Zod

- React Hook Form owns the editable, unsaved form values.
- Zod provides runtime input validation and inferred TypeScript types.
- Server validates again and applies domain rules.
- Do not mirror each form field in Redux, Context and component state.
- Use `defaultValues` from a deliberate DTO-to-form mapping.
- Use `reset` only when the server-loaded record changes intentionally or after successful save.
- Avoid resetting while the user is editing merely because a background query refetched.
- Keep field errors, form-level errors and network errors separate.
- Map server errors by stable field/path codes where supported.
- Preserve input after recoverable errors unless security/policy requires clearing it.
- Clear secrets such as passwords/OTP after successful submission or when the challenge expires.
- Confirm before navigating away from important unsaved work if loss would be harmful.
- Do not persist sensitive form drafts to localStorage by default.

### 14.1 Edit form with background refresh

For an edit page:
1. Load authoritative record.
2. Initialize form once data is ready.
3. Track dirty fields with React Hook Form.
4. If query refresh returns a newer server version while form is dirty, do not overwrite silently.
5. Use version/ETag/expectedVersion on save if API supports it.
6. On 409 conflict, preserve user draft, load latest server record, and offer a conflict-resolution path.
7. After save succeeds, reset from authoritative response and updated version.

## 15. URL state

Store shareable, navigable, non-sensitive state in URL:
- Search query.
- Filter selections.
- Sort order.
- Cursor/page.
- Selected tab when direct linking is useful.
- Non-sensitive date/report range.
- Listing/property detail anchors where appropriate.

Rules:
- Parse and validate with Zod on server and/or at a typed routing boundary.
- Use allow-listed sort/filter options.
- Remove defaults or normalize consistently according to canonical URL policy.
- Debounce high-frequency text search before navigation/API requests.
- Reset pagination cursor when filters or sort change.
- Use replace for transient typing updates and push for deliberate navigable state changes as appropriate.
- Do not place PII, OTPs, tokens, payment identifiers that expose private operations, or sensitive financial filters in URLs.
- Browser Back/Forward must restore expected search/filter state.

Do not duplicate URL state in Redux or persistent local storage. Derive controls from validated search params and update the URL through the router.

## 16. Local component state and reducers

Use `useState` for simple local values:
- Dialog/drawer open.
- Selected accordion/tab not needing a shareable URL.
- Hover/focus state.
- Local dropdown selection.
- Temporary expansion/collapse.

Use `useReducer` when one component has a small state machine with related transitions, such as a multi-step presentation-only wizard. If the workflow must survive refresh or be shared across devices, persist through a documented server draft resource rather than only a reducer.

Do not lift state to the root merely to avoid prop drilling. Use composition, slots and narrow feature providers first.

## 17. Redux Toolkit policy

Redux Toolkit is optional, not mandatory.

### 17.1 Add Redux only when all are true

- State is client-owned, not canonical server data.
- Multiple distant components need coordinated updates.
- State transitions are complex enough to benefit from reducers/actions/selectors.
- Local state/context/composition would be significantly harder to maintain.
- Lifecycle/reset/persistence requirements are documented.
- There are tests for reducer transitions and scope cleanup.

Potential future candidates (not automatic requirements):
- Complex client-only multi-step draft that spans unrelated route components and has explicit loss/recovery semantics.
- Global command/workflow UI state used by many parts of the app.
- A sophisticated client-side builder with undo/redo or transient history.

### 17.2 Do not put these in Redux

- API response collections as a duplicate of TanStack Query.
- Session token or authentication secret.
- Authoritative role/permission grants.
- Payment/invoice/deposit/ledger status or totals.
- Provider checkout objects/secrets.
- Data that should be bookmarkable in URL.
- Individual React Hook Form field values.
- Private server records intended to be refreshed from the API.

### 17.3 If Redux Toolkit is approved

- Use typed store, dispatch and selector hooks.
- Keep slices feature-owned and serializable.
- Prefer RTK slices for client-owned state; do not add RTK Query if TanStack Query is already the approved server-state layer without an explicit ADR explaining the duplication.
- Reset user/workspace/tenant/platform scoped slices on context changes.
- Avoid persisting private state. Persist only allow-listed non-sensitive preferences if product needs it.
- Add reducer unit tests and integration tests for reset/isolation.
- Use selectors for derived values; do not store redundant derived state.

## 18. React Context policy

Use Context for small, relatively stable values needed by a subtree, for example:
- Current presentation theme.
- Workspace visual shell configuration.
- Narrow transient UI services such as a toast dispatcher.
- Non-sensitive capability summary for presentation, when loaded from the server and refreshed appropriately.

Do not put frequently changing large datasets or every form field in one context. Context re-renders consumers when its value changes; split providers by responsibility and keep provider values stable.

Do not treat a client context value as authoritative identity, session, permission or organization membership.

## 19. Cache persistence and browser storage

Default: do **not** persist TanStack Query cache or Redux state to localStorage/sessionStorage/IndexedDB.

Specifically prohibited by default:
- Session/access/refresh tokens.
- OTP and password values.
- Tenant PII or private contact details.
- Invoices, balances, payments, refunds, deposits or ledger records.
- Agreements and private document metadata.
- Support/admin case evidence.
- Permission grants or trusted organization identity.

Potentially safe persistence after privacy review:
- Theme preference.
- Non-sensitive UI density preference.
- A non-sensitive navigation preference.
- An explicit public saved-search draft without PII.

If persistence is approved:
- Define exact allow-listed fields and versioning.
- Set expiry and migration behavior.
- Clear on logout/account switch and where context changes.
- Treat restored values as untrusted input and validate them.
- Never use storage as proof of authorization or business state.
- Review shared-device risk and browser profile privacy.

## 20. Cross-tab and multi-window behavior

Multiple tabs share browser cookies and can have different mounted query caches.

- Server session remains authoritative in every tab.
- On logout/session revocation, broadcast a non-secret invalidation signal where the product requires immediate cross-tab UI cleanup; do not broadcast tokens or sensitive payloads.
- On workspace switch, tabs should detect that active workspace context changed (via a server-validated context version or safe notification) and clear/re-scope private caches.
- On role/membership revocation, API requests return current authorization result; stale capability UI must refresh/deny.
- Do not rely solely on localStorage events as a security boundary.
- If cross-tab synchronization is unavailable, the backend still rejects unauthorized access and UI must handle 401/403 safely.

## 21. Async operations, polling and background updates

For long-running operations:
- Model an operation/resource ID returned by the server.
- Poll only while in a non-terminal state.
- Use bounded intervals and backoff; stop when terminal, component unmounted, user navigates away or permission is revoked.
- Avoid polling for every row in a large table.
- Prefer server events/push or notification summaries when a documented mechanism exists.
- Status refresh is read-only; it must not create a second operation.
- Show last checked/updated information if stale state could mislead.

Examples: payment confirmation, document processing, bulk export, recurring billing run, reconciliation batch, upload completion and invitation delivery.

## 22. Concurrency and stale edits

- Use API-provided version, ETag or expectedVersion for resources with concurrent editors.
- A stale form must not silently overwrite newer server state.
- On 409, retain draft, fetch latest version and offer reload/compare/reapply as appropriate.
- Do not resolve conflict by "last write wins" for financial/identity/security-sensitive resources.
- Query cancellation can prevent stale responses overwriting newer views; it does not replace server concurrency controls.
- For concurrent actions on workflow states, refresh current state and render only valid next actions returned/derived from server authorization and lifecycle.

## 23. Error and mutation state representation

Use a typed error/result model so components do not parse raw strings.

Distinguish:
- Validation error (field/form).
- Authentication required/session expired.
- Forbidden.
- Not found.
- State/version conflict.
- Rate limited.
- Transient dependency/server error.
- Request cancelled/aborted.
- Outcome unknown.
- Permanent domain rejection.

Do not treat an aborted client request as proof the server did not process the command. A browser can stop waiting after the server commits. For critical commands, query by the original idempotency/operation reference.

## 24. Recommended feature file layout

Adapt to `FOLDER-STRUCTURE.md`; do not create all files until a feature exists.

```text
features/
  properties/
    api/
      properties.api.ts
    queries/
      properties.keys.ts
      properties.queries.ts
    mutations/
      create-property.mutation.ts
      update-property.mutation.ts
    forms/
      property-form.schema.ts
      property-form.tsx
    components/
    view-models/
    __tests__/
  payments/
    api/
    queries/
    mutations/
    components/
    state/
```

Conventions:
- `*.keys.ts`: query-key factory.
- `*.queries.ts`: query options/functions.
- `*.mutation.ts`: typed mutation options and invalidation.
- `*.schema.ts`: Zod schemas.
- `*.form.tsx`: feature form composition.
- `*.selectors.ts`: pure selectors for client/query data.
- `*.test.ts(x)`: unit/component tests.

Avoid generic hook files that contain unrelated features. Feature APIs use shared typed API client and DTO contracts.

## 25. Observability and privacy

- Include request/correlation IDs in safe error messages/log context.
- Do not log query cache contents, form data, payment payloads, tokens, OTPs or session cookies.
- Avoid including raw search query strings in analytics if they may contain PII.
- Record query error class and route/feature metadata with privacy-safe diagnostics.
- Clear sensitive in-memory state on logout/account/workspace/tenant/platform context changes.
- Client telemetry never becomes the audit record for financial or privileged operations.

## 26. Testing requirements

### Query/cache tests
- Query key changes across users/session epochs.
- Workspace A data cannot render in Workspace B.
- Tenant and workspace query namespaces remain isolated.
- Role/capability change removes or refreshes impacted data.
- Query invalidation is scoped and covers affected aggregates.
- Logout clears private query cache and cancels in-flight requests.
- Server QueryClient is isolated per request.
- Hydrated query keys exactly match client keys.

### Mutation tests
- Duplicate submit is disabled in UI and idempotency key remains stable through safe retry.
- Same key/same payload returns same operation.
- Same key/different payload produces conflict.
- Lost response transitions to outcome unknown and resolves original operation.
- Payment/refund mutations are never optimistically marked successful.
- Safe optimistic update restores cache on error.
- 409 conflict refreshes current data without destroying form draft.

### Form/URL/reducer tests
- Client Zod errors and server field errors map correctly.
- Background refresh does not overwrite dirty form.
- URL filters serialize/parse consistently and reset cursor on change.
- Browser Back/Forward restores list state.
- Redux slice reset works on user/workspace switch where Redux is approved.
- No sensitive form/query state is persisted to browser storage.

Use real API/authorization tests for permissions and PostgreSQL integration tests for financial idempotency. Frontend mocks alone cannot prove backend correctness.

## 27. Implementation sequence

1. Confirm the installed TanStack Query version and Next.js hydration APIs.
2. Establish typed QueryClient factories with request-scoped server and stable browser lifecycle.
3. Define shared error parsing and query/mutation defaults.
4. Implement typed auth/session/workspace context resolution without exposing credentials.
5. Create feature-owned query-key factories and API functions for one vertical slice.
6. Define cache isolation/reset behavior for logout, workspace switch, tenant switch and permission changes.
7. Implement mutation invalidation and conflict handling for that slice.
8. Add React Hook Form/Zod patterns and URL filter schemas.
9. Add payment/financial read-only query and unknown-outcome patterns; prohibit optimistic money state.
10. Add Redux Toolkit only after a concrete client-only use case is approved.
11. Add cross-scope/cache tests, mutation idempotency UX tests and production hydration checks.
12. Apply the pattern incrementally to remaining features.

Do not build a universal abstraction that hides query keys, error classification or invalidation from reviewers. Keep the behavior explicit and feature-owned.

## 28. Acceptance checklist

- [ ] Each state value has one documented canonical owner.
- [ ] Backend remains authoritative for business/financial/identity/authorization state.
- [ ] Server Components are used without unnecessary client cache duplication.
- [ ] Server QueryClient is request-scoped; browser QueryClient lifecycle is stable.
- [ ] Query keys include correct user/session/surface/organization/tenant scopes.
- [ ] Query keys contain no secrets or unnecessary PII.
- [ ] Logout/account/workspace/tenant/platform switches clear or isolate private caches.
- [ ] No sensitive server cache is persisted to browser storage by default.
- [ ] Query retries exclude permanent/auth/authorization/business conflicts.
- [ ] Mutations use idempotency where required and do not auto-retry blindly.
- [ ] Payments, refunds, invoices, deposits and ledger values are never optimistic.
- [ ] Cache invalidation is scoped to affected features and derived views.
- [ ] Forms use React Hook Form/Zod and preserve dirty input on conflicts.
- [ ] Shareable filter/sort/pagination state lives in validated URLs.
- [ ] Redux Toolkit remains optional and stores client-only state only.
- [ ] Async polling stops on terminal state and is bounded.
- [ ] Cache isolation and concurrency behavior are tested.

## 29. Decisions requiring approval

1. Exact TanStack Query major/minor version and hydration conventions at implementation.
2. QueryClient default staleTime/gcTime and retry settings by environment/data class.
3. Whether selected Server Component data is hydrated into TanStack Query or remains server-owned.
4. Session/cache epoch representation and how context changes propagate across tabs.
5. Which low-risk UI interactions qualify for optimistic updates.
6. Any approved Redux Toolkit use case; otherwise no Redux store is required for MVP.
7. Whether any non-sensitive client preferences require persistence.
8. Cross-tab logout/workspace-change notification mechanism.
9. Real-time updates mechanism (polling, SSE, WebSocket or provider) and scope.
10. Exact API error codes for outcome-unknown and conflict responses.
11. Query cache retention for public marketplace search versus private workspace data.
12. How server-side capability context is invalidated after membership/role updates.

Record accepted choices in ADRs and align the query/client implementation with API, authentication and authorization contracts. Do not silently turn optional Redux or persistence into a mandatory dependency.

---

## AI and developer implementation instructions

- Inspect installed package versions and current providers before writing hooks or hydration code.
- Use TypeScript strict mode and the installed TanStack Query API; do not copy version-specific examples blindly.
- Never use a module-global server QueryClient for private data.
- Include identity/scope in query keys and avoid secrets/PII in keys.
- Treat cache entries as disposable read models, never as business authority.
- Clear or re-scope private cache on logout, user switch, workspace switch, tenant-context change, platform-context change and permission changes.
- Do not persist sensitive query, Redux or form state in browser storage.
- Do not put server data into Redux to duplicate TanStack Query.
- Keep forms in React Hook Form and validate in both client and server with Zod/contracts.
- Do not optimistically mutate money, payments, invoices, refunds, deposits, tenancy lifecycle or permissions.
- Use stable idempotency keys for critical commands and resolve unknown outcomes through the same operation.
- Do not auto-retry non-idempotent writes or turn network timeouts into failure.
- Keep URL state validated and free of secrets/PII.
- Test real cache-scope isolation, stale form conflict and idempotency UX.
- Update FRONTEND-ARCHITECTURE.md, UI-ROUTES-AND-NAVIGATION.md, API contracts and related payment documents when state behavior changes.
- If a state owner or cache policy is unclear, document the trade-off and seek an ADR decision instead of adding another state library.

---

# Implementation contracts — expanded specification

The following sections make the preceding principles concrete enough to implement and review. They are normative defaults, not claims that the packages or providers are currently installed. Verify the repository's actual package versions before adopting version-specific APIs.

## 30. Query-key factory contract

All query keys must be created through feature-owned factories. Components must not hand-write ad hoc arrays for private resources.

A query key must encode every input that can change the returned representation, including:
- authenticated principal identifier;
- active organization identifier where applicable;
- active tenant or platform context where applicable;
- resource identifier;
- filters, sort order, cursor/page and relevant view options;
- a non-secret authorization/cache epoch when permission changes can alter the response.

Never place access tokens, session cookies, OTPs, raw identity documents, bank details or other secrets in query keys. Query keys may appear in devtools, logs and error reports.

Example TypeScript contract:

```ts
type CacheScope = {
  userId: string;
  organizationId: string | null;
  context: "public" | "organization" | "tenant" | "platform";
  scopeEpoch: number;
};

export const queryKeys = {
  public: {
    listings: (filters: Record<string, unknown>) =>
      ["public", "listings", filters] as const,
    listing: (listingId: string) =>
      ["public", "listing", listingId] as const,
  },
  private: {
    root: (scope: CacheScope) =>
      ["private", scope.userId, scope.organizationId,
       scope.context, scope.scopeEpoch] as const,
    properties: (scope: CacheScope) =>
      [...queryKeys.private.root(scope), "properties"] as const,
    property: (scope: CacheScope, propertyId: string) =>
      [...queryKeys.private.properties(scope), propertyId] as const,
    invoices: (scope: CacheScope, filters: Record<string, unknown>) =>
      [...queryKeys.private.root(scope), "invoices", filters] as const,
    invoice: (scope: CacheScope, invoiceId: string) =>
      [...queryKeys.private.root(scope), "invoice", invoiceId] as const,
  },
} as const;
```

Implementation requirements:
1. Normalize filter objects before using them in keys: omit undefined fields, use stable enum values, normalize dates and sort arrays where order is semantically irrelevant.
2. Do not use mutable objects as long-lived filter state. Derive a new immutable normalized value when filters change.
3. Distinguish list keys from detail keys and provide feature-level prefixes for invalidation.
4. Never reuse a private key for a public response or vice versa.
5. If an endpoint response changes based on locale, currency display mode, feature entitlement or API representation version, include the relevant non-secret dimension.
6. Keep key factories in the feature's query module or a shared cache-contract module; avoid one enormous global key file owned by unrelated features.
7. Add tests asserting that different users, organizations, contexts and epochs cannot collide.

The sample uses `Record<string, unknown>` only to illustrate key shape. Production filters must use feature-specific typed interfaces.

## 31. QueryClient lifecycle, defaults and SSR isolation

### 31.1 Browser lifecycle

The browser may own one QueryClient per active application runtime. It must not be created repeatedly on every render. A provider should use a stable lazy initializer or equivalent pattern supported by the installed TanStack Query version.

The client QueryClient is not a cross-user persistence mechanism. It must be cleared or replaced at security-context boundaries.

### 31.2 Server lifecycle

A server QueryClient must be request-scoped. Never create a module-global QueryClient for authenticated or organization-scoped data: concurrent requests could otherwise share cached data.

Server Components may fetch data directly through server-side application/API functions when that is the simplest ownership model. If data is dehydrated into a client query cache:
- create the QueryClient inside the request/render boundary;
- authorize before fetching;
- use the same canonical query-key factory as the browser;
- dehydrate only data the receiving principal is allowed to read;
- do not serialize secrets or internal-only fields;
- ensure the cache cannot be reused by another request;
- set freshness intentionally and avoid treating a hydration timestamp as proof that the underlying record is still valid.

### 31.3 Defaults are data-class-specific

Do not apply one aggressive retry/stale policy to every feature. Define reviewed defaults by data class and override them at the query.

| Data class | Freshness default | Retry behavior | Notes |
|---|---|---|---|
| Public listing/search | Short, configurable | Bounded for transient read failures | Public cache may be shared only when response is truly public |
| Property/profile reference data | Moderate | Bounded transient retry | Scope to active organization |
| Invoice/payment/refund detail | Conservative; revalidate after mutations | Read retry only for transient failures | Server remains authoritative |
| Permission/capability context | Very short or explicitly refreshed | No retry for denied access | Invalidate immediately after role changes |
| Session/security state | Explicit lifecycle | No blind retry on auth failure | Server validates every protected operation |
| Static dictionaries | Long | Normal read retry | Version or invalidate when changed |

Exact `staleTime`, `gcTime`, retry count, focus refetch and reconnect behavior are implementation decisions to validate against installed versions and API rate limits. Do not encode a guessed universal number in a shared provider.

### 31.4 Retry classifier

Retry only idempotent reads and only for plausibly transient failures, such as network interruption, rate limiting when a valid retry delay is provided, or selected server errors. Do not retry:
- validation errors;
- authentication or authorization failures;
- not-found responses;
- domain conflicts;
- expired or revoked sessions;
- malformed responses;
- payment or refund commands;
- any write whose outcome may already have been accepted.

Honor server-provided retry timing where present, cap retries, add jitter, and stop when the component/query is no longer active or the request is cancelled.

## 32. Server Component, route loader and query-cache ownership

Choose one primary owner for each server representation.

| Use case | Preferred owner | Hydrate into TanStack Query? |
|---|---|---|
| Public SEO listing detail | Server Component/server loader | Only if an interactive client subtree needs the same representation |
| Public search filters | URL + server result; client query for interactive refetch where useful | Optional |
| Initial owner dashboard summary | Server loader or query hydration, not both independently | Only when client mutations/refetch require it |
| Highly interactive table | TanStack Query in client feature | Usually yes for its own client lifecycle |
| Payment status after redirect | Server-confirmed status endpoint | Client may poll the authoritative endpoint |
| Tenant private documents | Authorized server response/download intent | Do not hydrate file bytes or signed secrets into broad page state |
| Permission-sensitive navigation | Server-derived capabilities | Client visibility is presentation only |

Avoid duplicate requests caused by independently fetching the same resource in a Server Component and a client query with unrelated keys. If the server owns the initial data, either keep it server-owned or dehydrate it using the exact same key and compatible freshness metadata.

A Client Component must not be made the only enforcement point for access. Route handlers and server application services independently authorize every request.

## 33. Security-context transitions and cache epoch

Define a security context as the tuple:

`(principal, context type, organization, tenant scope, platform scope, permission epoch)`

A context transition occurs on:
- login or logout;
- account switch;
- organization switch;
- tenant portal entry/exit or tenant identity change;
- platform administration entry/exit;
- membership removal or role/permission change;
- account suspension, session revocation or security incident;
- any server response indicating that the active context is no longer valid.

Required transition procedure:
1. Stop or cancel in-flight private queries for the old scope.
2. Prevent old-scope components from rendering as if they were still active.
3. Clear or replace private query cache and client-only stores.
4. Reset feature-local selections, drafts and cached capability data according to the UX policy.
5. Obtain the new context from a trusted server endpoint.
6. Render the new scope only after it is validated.
7. Refetch authorized data under the new scope.
8. Record the transition for security diagnostics without logging session secrets.

A cache epoch is a client cache-partitioning aid, not an authorization token. The backend must derive identity and scope from the authenticated session and enforce membership/permissions on every protected request.

### 33.1 Cross-tab coordination

If cross-tab synchronization is implemented, use a non-secret event such as `SESSION_INVALIDATED` or `ACTIVE_CONTEXT_CHANGED`. Broadcast only the minimum event type and a monotonic context version; never broadcast cookies, tokens, OTPs, document data or financial payloads.

Each tab must independently ask the server to validate its session/context. A broadcast is a prompt to revalidate, not proof of identity or authorization. Provide a safe fallback for browsers/environments without the selected messaging primitive.

## 34. Mutation contract and operation lifecycle

Every mutation must define:
- command name and feature owner;
- authenticated principal and server-authorized scope;
- request schema and response schema;
- whether the operation is idempotent;
- idempotency-key lifecycle if required;
- expected current state/version where concurrency matters;
- possible domain conflicts;
- unknown-outcome behavior;
- invalidation targets;
- user-visible pending, success, failure and unknown states.

A standard mutation lifecycle is:

```text
idle
  -> validating
  -> submitting
  -> confirmed
       -> invalidate/refetch authoritative reads
  -> rejected
       -> show safe domain/validation feedback
  -> outcome_unknown
       -> preserve operation identity
       -> query operation status or safely retry same command/key
       -> confirmed | rejected | manual_review
```

A network timeout does not prove that the server failed to commit. The UI must not turn `outcome_unknown` into a fresh operation with a new idempotency key.

### 34.1 Idempotency-key ownership

For a critical command, generate one key when the user intentionally starts the operation. Retain it across retries of that same logical operation. Do not generate a new key for each HTTP retry.

The key must be:
- unique enough for the server's documented scope;
- associated with a stable request fingerprint on the server;
- retained while the outcome is unknown;
- discarded only after a terminal result or an explicit user decision to start a genuinely new operation.

The server is responsible for deduplication, authorization, request-fingerprint comparison and durable result retrieval. A frontend key alone provides no safety.

For a user intentionally changing the command payload after a rejection, start a new logical operation with a new key. Do not reuse a key with a different payload.

## 35. Invalidation matrix

Invalidate narrowly but completely. The backend response is authoritative; invalidation is a synchronization instruction, not a financial calculation.

| Confirmed command | Invalidate/refetch |
|---|---|
| Property created/updated | Property list, property detail, relevant dashboard summaries |
| Unit occupancy/availability changed | Unit detail, availability, affected listing detail/search projections |
| Listing published/unpublished | Owner listing views, public listing detail/search, saved-listing availability where applicable |
| Application submitted/withdrawn | Applicant's application, owner application queue, listing application counts/status |
| Viewing scheduled/cancelled | Relevant application, viewing calendar, owner and tenant schedule views |
| Tenancy activated/ended | Tenancy detail/list, unit occupancy, availability/listings, rent schedule and dashboard summaries |
| Invoice generated/adjusted | Invoice list/detail, rent schedule and financial summaries |
| Payment confirmed/allocated | Payment detail, invoice balances, receipt, allocation history and financial summaries |
| Refund confirmed | Refund detail, payment/refund history, affected invoice/tenant balance and financial summaries |
| Deposit movement confirmed | Deposit ledger/detail and tenant/owner summaries |
| Role or membership changed | Capability context, navigation, scoped lists and all affected private cache |
| Organization switched | Entire previous organization-scoped cache; load new scope from server |
| Logout/session revoked | All private cache and client stores |

If a mutation affects multiple derived views, centralize the invalidation list in the feature mutation module and cover it with tests. Do not invalidate the entire cache for every ordinary edit unless the security context changed.

## 36. Optimistic update eligibility

An optimistic update is permitted only if all conditions are true:
1. The action is low risk and reversible.
2. The client can deterministically predict the resulting presentation.
3. The server exposes a clear conflict/version contract.
4. A rollback restores the previous representation without losing newer concurrent changes.
5. The feature has tests for concurrent edits, cancellation and rollback.
6. No money, legal status, identity, access control or inventory commitment is being asserted.

Potential candidates after review: dismissing a local informational banner, changing a personal UI preference, or reordering a private non-authoritative view.

Not eligible:
- invoice totals or paid/due status;
- payment, refund or settlement success;
- deposit balance or ledger entries;
- rent schedule or arrears;
- unit availability or tenancy activation;
- application acceptance/rejection;
- agreement execution/signature;
- membership role or permission;
- document verification or moderation outcome.

For non-eligible actions, show a pending state and then render the authoritative response. If the result is unknown, show that explicitly and provide a status-resolution path.

## 37. Payment and other critical-operation UI state

Payment screens must distinguish:
- `not_started`: no operation exists;
- `creating_order`: server is creating/retrieving the provider order;
- `awaiting_customer`: checkout or payment action is in progress;
- `verification_pending`: browser returned, but server confirmation is not yet available;
- `processing`: provider event received or server reconciliation is underway;
- `confirmed`: server has verified and persisted the payment;
- `failed`: server has authoritative failure evidence;
- `outcome_unknown`: connection/provider response does not establish the result;
- `manual_review`: automated resolution is exhausted or a discrepancy needs review.

Rules:
- Never show a success receipt from a browser redirect or client callback alone.
- Never infer payment failure from a closed checkout window or client timeout.
- Never start another charge while the prior operation is unknown.
- Poll only a server-owned operation/status endpoint, with bounded backoff and a maximum duration.
- Stop polling on a terminal state, component teardown, logout or scope change.
- On timeout, preserve the operation reference and offer a safe refresh/status check; do not instruct the tenant to pay again.
- Display receipt/paid balance only after server confirmation.
- Do not expose provider secrets, webhook payloads or internal reconciliation details to the browser.

The same pattern applies to refunds, agreement signing and other externally processed commands: browser completion is not equivalent to durable business confirmation.

## 38. Form draft and server-version conflict contract

Forms own unsaved user input; query cache owns the last fetched server representation. Do not continuously overwrite a dirty form when background refetches occur.

Each editable resource should expose a server version, revision or `updatedAt` value suitable for optimistic concurrency. On submit, include the expected version if the API contract supports it.

On conflict:
1. Preserve the user's current draft.
2. Fetch the latest authorized server representation.
3. Explain that the record changed elsewhere.
4. Show changed fields or a safe comparison when useful.
5. Let the user reload, merge or explicitly resubmit.
6. Never silently overwrite the other user's update.

On successful save, replace/reset the draft from the canonical server response. On validation failure, map field errors to the form and preserve other valid input. On session expiration, do not silently submit the same command after reauthentication; require a deliberate user confirmation when the operation's outcome is not known.

Forms containing sensitive tenant or financial data must not be persisted to localStorage/sessionStorage by default. Define an explicit, reviewed recovery policy before offering draft persistence.

## 39. URL state contract

The URL is the source of truth for shareable, navigable view state:
- search query;
- filters;
- sort key and direction;
- page/cursor;
- selected tab when it changes the represented resource;
- non-sensitive date range or view mode.

Rules:
1. Parse and validate URL parameters at the route boundary.
2. Reject or normalize unsupported enum values, malformed dates and invalid page sizes.
3. Use canonical serialization so equivalent filters do not produce unnecessary distinct cache entries.
4. Keep secrets, session state, OTPs, private document identifiers and sensitive personal data out of URLs.
5. Use cursor pagination for mutable, large result sets when the API supports it; do not assume page offsets are stable under concurrent inserts.
6. Reset cursor/page when a filter or sort change makes the current cursor invalid.
7. Use browser history intentionally: user-driven filter changes may push; high-frequency debounced text edits may replace until committed.

## 40. Redux Toolkit decision and boundary

Redux Toolkit is optional. It is not the default location for server data, form state, URL state or every shared boolean.

Approve a Redux slice only when:
- state is genuinely client-owned;
- it is shared across distant parts of the application;
- React Context/composition would be materially awkward;
- it has a clear reset and security-scope lifecycle;
- it does not duplicate TanStack Query data.

Possible future candidates include a complex multi-step local UI workflow or a cross-page non-sensitive workspace interaction draft. Each candidate requires a short ADR stating ownership, persistence, reset behavior and why simpler state is insufficient.

Prohibited uses:
- copying API entities into Redux as a second server cache;
- storing session tokens or credentials;
- storing authoritative payment/invoice/ledger values;
- using Redux as a substitute for URL filters;
- keeping old organization data after a workspace switch.

If no approved use case exists, do not install or configure Redux solely because it appears in a proposed stack.

## 41. Polling, realtime and stale-state policy

Use polling only when a user-visible workflow needs eventual status updates and no approved push mechanism exists. Every polling query must define:
- server endpoint and authorization scope;
- initial delay and bounded backoff;
- maximum polling duration;
- terminal states;
- behavior when the tab is hidden;
- cancellation on route change, logout or context switch;
- fallback action after timeout.

Polling must not become a substitute for webhook processing, reconciliation or durable jobs. The browser reads the server's current state; it does not process provider events.

If SSE/WebSocket is introduced later, messages are invalidation hints unless the API contract explicitly defines a safe versioned projection. Reconnect must reauthorize and recover missed events through a canonical fetch. Never assume a persistent socket survives a session or organization change.

## 42. Cache persistence and offline behavior

Default policy: do not persist private TanStack Query cache, Redux state or sensitive form drafts to browser storage.

If offline support is later approved:
- persist only explicitly allowlisted, non-sensitive data;
- partition by principal and organization;
- encrypt only with a threat model that explains key custody (client-side encryption does not protect data from a compromised active browser);
- expire and purge on logout, account switch, organization switch and revocation;
- never queue payment, refund, permission or tenancy lifecycle commands for blind background replay;
- show stale/offline status clearly;
- revalidate authorization and resource version before applying any queued low-risk command.

A service worker must not cache authenticated API responses or private documents by default.

## 43. Error and status representation

Map API errors to stable frontend categories rather than matching human-readable message strings.

| Category | UI behavior | Retry |
|---|---|---|
| Validation | Field/form feedback | After user correction |
| Unauthenticated/session expired | Revalidate or sign in | Never replay a critical command automatically |
| Forbidden | Access-denied state; refresh capabilities if appropriate | No automatic retry |
| Not found | Not-found state | No |
| Domain conflict/stale version | Preserve draft and offer conflict resolution | Only after user resolution |
| Rate limited | Explain wait; honor retry timing | Bounded for safe reads |
| Transient read failure | Retry or show recoverable error | Bounded |
| Mutation outcome unknown | Preserve operation identity and resolve status | Same key only where API supports it |
| Internal failure | Safe generic message and correlation reference | Only according to operation contract |

Do not expose stack traces, SQL details, provider secrets, internal authorization policy or other tenants' identifiers in user-facing messages.

## 44. Required state-management test matrix

At minimum, automate the following:
- Two users requesting the same resource ID never share private cache entries.
- Switching organizations cancels old requests and prevents old data from flashing in the new workspace.
- A role downgrade invalidates capability/navigation state and server requests still reject forbidden actions.
- A late response from an old context cannot repopulate the active private cache.
- Logout in one tab causes other tabs to revalidate and clear private state.
- A server render for one user cannot hydrate another user's private query data.
- Equivalent normalized filters produce equivalent keys.
- Filter changes reset an invalid cursor.
- A query retry classifier does not retry authorization, validation or domain-conflict errors.
- A payment timeout preserves the original operation key and does not create a second charge.
- A browser redirect cannot render payment success before server confirmation.
- Polling stops after terminal state, timeout, logout and unmount.
- A refund timeout remains outcome-unknown until authoritative status is obtained.
- A form background refetch does not overwrite dirty fields.
- A stale-version response preserves the user's draft.
- A failed eligible optimistic update rolls back without erasing a newer concurrent update.
- Private cache is not restored from browser persistence.
- No token, OTP, private document payload or sensitive personal data appears in query keys, URLs or telemetry.

## 45. Implementation sequence

1. Inspect actual package versions and existing root providers; record current state before changing dependencies.
2. Define typed API response/error contracts and the authenticated server context endpoint.
3. Implement a request-scoped server data-access pattern and stable browser QueryClient provider.
4. Add feature-owned query-key factories and typed query/mutation modules.
5. Implement session/context transition handling and private cache reset.
6. Add URL parsing/serialization for marketplace and workspace list screens.
7. Implement form version/conflict behavior.
8. Implement critical-operation state machines for payment/refund and other asynchronous commands.
9. Add scoped invalidation and polling policies.
10. Add the test matrix before enabling broad use across features.
11. Add Redux Toolkit only if an approved ADR identifies a client-only use case.
12. Verify alignment with API contracts, authentication, authorization, payments, worker and incident runbooks.

Do not perform a broad state-library migration as part of a documentation-only change. Implement incrementally behind feature boundaries and measure request volume, stale-data incidents and cache correctness.

## 46. Implementation review checklist

A pull request introducing or changing state behavior must answer:
- Who owns this state: server, URL, form, local component, context or Redux?
- What is the canonical source of truth?
- What exact scope is represented in the query key?
- What invalidates this value?
- Can an old request complete after a context switch?
- Is the operation idempotent, and who owns its key?
- What does the UI show when the result is unknown?
- Does this action alter money, legal status, identity, permissions or inventory?
- Can a dirty form be overwritten by a refetch?
- Does the behavior work across tabs, reloads and back/forward navigation?
- Which automated test proves isolation and recovery?

A change is not complete merely because the happy-path screen renders. It must preserve scope isolation, authoritative server state and safe recovery under retries, concurrency and uncertain network outcomes.
