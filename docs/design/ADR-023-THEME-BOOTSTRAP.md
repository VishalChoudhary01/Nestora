## ADR-023 — Apply browser theme preference before hydration without request-time server reads

**Status:** Proposed for design/security review  
**Date:** 1 December 2026  
**Scope:** Web visual theme initialization only  
**Related:** [Design System](DESIGN-SYSTEM.md) Sections 10.3–10.5; [Security](../SECURITY.md) Sections 7.5 and 24; [Deployment](../DEPLOYMENT.md) Section 14

### Context

Nestora uses Next.js App Router with `cacheComponents: true`. The design system persists one non-sensitive browser preference (`nestora_theme`) with values `system`, `light` or `dark`. The desired behavior is to apply an explicit saved preference before the first theme-dependent paint, while keeping server output and publicly cacheable HTML independent of this browser preference.

Next.js documents `cookies()` and `headers()` as asynchronous request-time Dynamic APIs. Under Cache Components, request-time access must be isolated behind a Suspense boundary to preserve the static shell, and runtime APIs cannot be called from a `use cache` scope. A request-time nonce for CSP can also make HTML response-specific. The project's final CSP nonce/hash strategy is not yet approved in SECURITY.md.

### Decision proposed

Use one small first-party, same-origin theme bootstrap in the root App Router layout, loaded with `next/script` using `strategy="beforeInteractive"`.

The bootstrap:
1. Reads only the exact `nestora_theme` cookie.
2. Accepts only `system`, `light` or `dark`; missing, malformed or unsupported values resolve to `system`.
3. Sets `data-theme="light"` or `data-theme="dark"` on `document.documentElement` for explicit preferences.
4. Removes the explicit theme attribute for `system`, allowing CSS `prefers-color-scheme` to select the palette.
5. Does not make a request, write storage, read authentication state, alter cache keys or execute business logic.

The server-rendered root layout must not call `cookies()` or `headers()` solely to determine visual theme. Server HTML remains identical across users' theme cookie values.

After hydration, one client theme controller owns preference changes. It updates the same cookie and root attribute together, and follows OS preference changes only when the selected mode is `system`. No localStorage mirror or second theme provider is permitted. Keep the selector markup hydration-stable; if the bootstrap's expected attribute mutation requires hydration-warning suppression, restrict it to the root `html` element.

The exact bootstrap delivery must be verified to run before first theme-dependent paint in the installed Next.js 16.4.6 build. Next.js documents `beforeInteractive` as executing before Next.js code and hydration; that alone is not accepted as proof of a flash-free first paint.

### CSP and security conditions

- The bootstrap is first-party executable application code and must be covered by SECURITY.md's approved `script-src` policy.
- Do not add `unsafe-inline` or `unsafe-eval` for convenience.
- Do not introduce a global request-specific nonce solely for the theme bootstrap. Security must decide how the bootstrap and normal Next.js hydration/streaming scripts are authorized together.
- Test CSP in report-only mode first; do not enforce until the theme bootstrap and Next.js runtime scripts are verified.
- If the final CSP blocks the bootstrap, do not move it to `afterInteractive` and claim no flash. Revisit CSP/boot architecture.

### Alternatives considered

| Alternative | Assessment |
|---|---|
| Read `cookies()` in root layout and set `html[data-theme]` on the server | Rejected as the default. It couples the root document to request-time data and may undermine the static shell; it needs a deliberate rendering/caching design and does not justify a visual preference alone. |
| Read the cookie in a client `useEffect` after hydration | Rejected as the primary path. The page can paint in system/default theme and visibly switch afterwards. |
| Read request data in a child Server Component under Suspense | Rejected for root theme selection. It can preserve a static shell, but a child boundary cannot set the root HTML attribute before paint; its fallback risks a late theme switch. |
| Add middleware/proxy to vary root output or inject a nonce solely for theme | Rejected. It adds request processing and may introduce response-specific CSP/rendering behavior for a browser-only preference. |
| Ignore persisted choice and always use OS preference | Rejected. It removes explicit saved light/dark preference behavior. |

### Consequences and guardrails

- Public server output can remain cacheable and independent of theme preference.
- The browser applies explicit theme before hydration if the bootstrap's first-paint timing is proven.
- The theme cookie remains readable to same-origin JavaScript, but holds only a validated display enum; it is never an authentication or authorization cookie.
- An absent/invalid cookie or unavailable bootstrap falls back to system theme and must not block content.
- The root theme mutation must not create broad hydration-warning suppression.
- The preference must not vary API responses, authorization, metadata, server data or cache keys.
- The final CSP strategy remains Security-owned; this proposal does not close SECURITY.md decision 5 or authorize any policy relaxation.

### Verification required before acceptance

1. Inspect installed Next.js 16.4.6 documentation and actual generated HTML/script order.
2. Verify explicit light while OS is dark and explicit dark while OS is light on cold production load, throttled network and warm cache; no wrong-theme frame before paint.
3. Verify system mode tracks OS preference and explicit mode remains stable.
4. Verify the same cacheable server HTML is independent of the cookie; no theme-driven Dynamic API or route-wide request rendering.
5. Verify CSP report-only and enforced modes authorize the bootstrap and all Next.js runtime/streaming scripts without broad unsafe directives.
6. Verify hydration produces no warning beyond a narrowly justified root attribute change; no mismatch in the theme selector.
7. Verify malformed/absent cookie and blocked/missing script fall back to system without a blank page.
8. Verify preference change, reload, new tab and logout preserve expected behavior.

### References

Official Next.js references checked 1 December 2026:
- Cache Components: https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents
- cookies() request-time API: https://nextjs.org/docs/app/api-reference/functions/cookies
- Cache Components migration and Suspense boundaries: https://nextjs.org/docs/app/guides/migrating-to-cache-components
- use cache runtime API constraints: https://nextjs.org/docs/app/api-reference/directives/use-cache
- Script component and beforeInteractive: https://nextjs.org/docs/app/api-reference/components/script
- Content Security Policy guidance: https://nextjs.org/docs/14/app/building-your-application/configuring/content-security-policy

Re-check the installed Next.js 16.4.6 documentation at implementation time; the installed package is authoritative for APIs and behavior.

This ADR remains proposed until Design, Security and Engineering approve the CSP/first-paint evidence. It does not authorize implementation during the documentation-only phase.
