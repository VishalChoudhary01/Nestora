# Nestora — Design System Implementation Guide

**Status:** Future implementation blueprint; documentation-only  
**Version:** 1.2  
**Applies to:** Existing root-level Next.js App Router application  
**Canonical visual authority:** `DESIGN-SYSTEM.md`  
**Technical architecture authority:** `../FRONTEND-ARCHITECTURE.md` and `../FOLDER-STRUCTURE.md`  
**Accessibility authority:** `ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md`  
**Implementation authorization:** Not granted by this document

> This document specifies how a later, explicitly authorized implementation should proceed. It does not authorize source-code changes now. During the current documentation-only phase, edit Markdown documents only. Do not modify CSS, TypeScript/JavaScript, package files, lockfiles, configuration, assets, migrations or infrastructure.

---

## 1. Purpose and document boundaries

`DESIGN-SYSTEM.md` defines what Nestora should look and feel like. This guide defines where and in what order the future implementation belongs, how existing repository conventions are preserved, and what evidence is required before the design system may be called implemented.

Use this guide with:
- `DESIGN-SYSTEM.md` — exact visual tokens and visual rules.
- `DESIGN-SYSTEM-IMPLEMENTATION-AUDIT.md` — observed repository baseline and gaps.
- `../FRONTEND-ARCHITECTURE.md` — Server/Client Component and feature ownership.
- `../FOLDER-STRUCTURE.md` — current root-level structure and staged target structure.
- `ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md` — WCAG, interaction, keyboard, screen reader and verification requirements.
- `../LOCALIZATION-AND-I18N.md` — script support and locale formatting.
- `../UI-ROUTES-AND-NAVIGATION.md` — route and shell ownership.
- `../IMPLEMENTATION-ROADMAP.md` — milestone sequencing and evidence.

No document in this group authorizes implementation while the user has explicitly kept the project in documentation-only mode.

---

## 2. Repository baseline and non-negotiable constraints

The repository audit observed:
- Root-level Next.js App Router app; no monorepo or workspace.
- Next.js 16.4.6 and React/React DOM 19.3.0 in the inspected manifest.
- Tailwind CSS 4.3.3 with CSS-first integration.
- Existing `app/globals.css`, `app/layout.tsx` and starter `app/page.tsx`.
- Existing `next.config.ts` includes `cacheComponents: true` and the current Tailwind Turbopack CSS loader.
- `tsconfig.json` is strict but has `allowJs: true`; this guide does not change it.
- Geist and Geist Mono are loaded from the existing root layout.
- No theme provider, reusable Nestora UI components, icon package, motion package, Manrope asset or test-runner dependency was observed.
- The current public directory contains default starter assets only.

### 2.1 Preserve the actual repository

- Keep the root-level `app/` architecture for this design-system work.
- Do not move the app to `apps/web`, add `src/`, introduce a workspace or migrate package managers.
- Do not add a second global stylesheet.
- Do not create a second theme provider.
- Do not replace the Next.js App Router or root layout architecture.
- Do not duplicate a component, font, token or provider that already exists when future implementation begins; re-audit first.
- Do not install dependencies or create asset files during documentation work.
- Do not alter backend, API, database, payment, authorization or domain logic.
- Preserve the Next.js-specific instruction in `AGENTS.md`: before future code changes, inspect the installed-version documentation under `node_modules/next/dist/docs/`.

### 2.2 Current path versus future path

The implementation path below assumes the repository remains as audited. If a separately approved workspace migration later moves the app, update this guide and `../FOLDER-STRUCTURE.md` first. Do not pre-create the target monorepo layout to implement design tokens.

---

## 3. File-by-file ownership plan

The paths below identify future owners. Paths marked “create later” do not currently exist and must not be created during this documentation phase.

| Path | Current state | Future responsibility | Change boundary |
|---|---|---|---|
| `app/globals.css` | Exists | Single source for CSS primitive/semantic variables, Tailwind v4 theme registration, theme selectors, base defaults, focus and reduced-motion rules | Update in place; never create a second global stylesheet |
| `app/layout.tsx` | Exists | Root document metadata/language, global font variables, single theme bootstrap/provider composition | Update only after cookie/rendering strategy is verified |
| `app/page.tsx` | Default starter page | Later page composition for an approved screen | Do not redesign as part of token foundation without a separate screen scope |
| `app/fonts.ts` | Does not exist | Central definitions for approved font loaders/variables if this clarifies ownership | Create only after font source, license and weights are approved |
| `providers/theme-provider.tsx` | Does not exist | One client-side preference controller/context for `system`, `light`, `dark` | Create only if the selected bootstrap/provider design requires it |
| `components/ui/` | Created for the initial status slice | `StatusBadge`, `StatusAlert`, `StatusToast` and shared decorative status icon; later generic primitives only when their scope is approved | Keep presentation-only; no feature/business imports |
| `components/layouts/` | Does not exist | Structural workspace, public and tenant shells once route/security topology is ready | Do not build every shell during token foundation |
| `components/shared/` | Does not exist | Stable cross-feature UI patterns that are not domain-specific | Promote only after reuse and stable contracts are demonstrated |
| `features/` | Does not exist | Feature-owned pages, forms, query/mutation hooks and view models, following FRONTEND-ARCHITECTURE.md | Not created as part of the initial design-token foundation |
| `public/fonts/` | No approved font assets observed | Licensed local Manrope/Devanagari files, only if local asset delivery is chosen | No font files without source/license review |
| `public/brand/` | No Nestora brand asset set observed | Approved logo, mark, favicon or illustration assets | Do not invent or generate logo assets under this guide |
| `docs/` | Exists | Design specifications, decision records and implementation evidence | Markdown-only in this phase |

### 3.1 Folder ownership rules

- `components/ui/` must not depend on `features/`.
- `components/layouts/` may compose shared UI and approved navigation primitives; business data is supplied through authorized page/layout composition.
- `components/shared/` must represent stable cross-feature behavior, not become a catch-all.
- Feature-specific components, forms and view models remain inside their owning feature.
- App Router pages compose features; they do not own generic design primitives.
- `providers/` contains only genuinely app-wide providers with one explicit owner.
- CSS token source remains `app/globals.css`; do not scatter global theme variables into component styles.
- Do not create files merely to match a diagram. Each file needs an actual consumer and clear owner.

---

## 4. Phase 0 — Implementation readiness gate

Before the first source-code change in a future authorized phase, confirm all of the following.

### 4.1 Branch and repository check

- Confirm branch, base branch, latest commit and working-tree status.
- Confirm user-requested scope and whether implementation has been explicitly authorized.
- Re-read `AGENTS.md`.
- Re-fetch `package.json`, lockfile, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, existing CSS, root layout and all relevant components.
- Confirm installed package versions and current Next.js documentation; do not rely only on versions recorded in the audit.
- Search for any design token, icon, theme or motion implementation added since the last audit.

### 4.2 Design decisions required before styling implementation

| Gate | Required evidence | Owner |
|---|---|---|
| DS-001 / DS-009: Dark status colors | Approved success/warning/danger/info/neutral foreground, background and border values; static and rendered contrast report | Product/Design + Accessibility |
| DS-002: Font assets | Approved source, license, weights, subsets and Devanagari coverage | Product/Design + Legal/Engineering |
| DS-005 / DS-010: Theme bootstrap | Selected cookie and system behavior; verified interaction with Next.js Cache Components, server rendering, CSP and hydration | Frontend Architecture + Security |
| DS-006: Contrast | Foreground/background and focus/border/icon checks for all component states in both themes | Accessibility + QA |
| DS-007: Charts | Library or native SVG/CSS approach, keyboard/accessible data alternative | Frontend Architecture + Product |
| DS-008: Brand assets | Approved logo/mark, favicon and third-party asset license/ownership | Brand/Product |
| DS-011: Semantic status borders | Exact border values and distinct foreground/background utility names | Design + Accessibility |

An unresolved blocking gate must not be silently filled with a convenient color or package choice. Record the selected option and alternatives in the owning document or ADR.

### 4.3 Readiness decision

If one gate blocks safe implementation:
1. Stop at that boundary.
2. Record the issue and evidence required.
3. Continue only with independent, approved documentation or non-blocked work.
4. Do not mark the entire design foundation complete.

---

## 5. Phase 1 — Global CSS and Tailwind v4 foundation

The only global stylesheet remains `app/globals.css`. Its future section order should be predictable and documented.

### 5.1 Recommended responsibility order

1. Existing Tailwind CSS v4 import and approved build integration.
2. Font variable source references.
3. Primitive navy, brass and neutral custom properties.
4. Light semantic color variables.
5. Dark semantic color variables.
6. Theme selection selectors and system preference handling.
7. Gradient variables.
8. Spacing, radius, border and shadow variables.
9. Motion duration/easing variables.
10. Tailwind `@theme inline` mapping.
11. Minimal global base styles.
12. Focus-visible rules and reduced-motion alternatives.
13. Forced-colors-safe treatment where needed.

Do not move page-specific styles, feature styles, reusable component variants or complex layout logic into this file.

### 5.2 Primitive and semantic CSS ownership

- Primitive tokens retain exact values from `DESIGN-SYSTEM.md`.
- Semantic variables reference primitives instead of retyping HEX values.
- Light and dark values use the same semantic variable names; only theme selection changes their resolved values.
- Components consume semantic variables or Tailwind semantic utilities, not palette primitives except for a documented brand treatment.
- Never derive a financial/business state from theme or presentation state.
- Do not define the same semantic variable in multiple unrelated stylesheets.

### 5.3 Tailwind v4 namespace mapping

Tailwind CSS v4 maps utilities by theme-variable namespaces. The same color variable powers background, text and border utilities. Do not expect `bg-success` and `text-success` to have different values if both resolve through one `--color-success`.

Use distinct names for distinct roles. The runtime status token mapping is implemented in app/globals.css; this excerpt records the source-to-utility contract:

~~~~css
@theme inline {
  /* Surfaces and typography colors */
  --color-canvas: var(--ds-color-canvas);
  --color-surface: var(--ds-color-surface);
  --color-surface-muted: var(--ds-color-surface-muted);
  --color-surface-selected: var(--ds-color-surface-selected);

  --color-primary: var(--ds-color-text-primary);
  --color-secondary: var(--ds-color-text-secondary);
  --color-muted: var(--ds-color-text-muted);

  /* Actions and accents */
  --color-action-primary: var(--ds-color-action-primary);
  --color-on-primary: var(--ds-color-action-on-primary);
  --color-accent: var(--ds-color-accent);
  --color-accent-foreground: var(--ds-color-accent-text);

  /* Border utility names */
  --color-default: var(--ds-color-border);
  --color-strong: var(--ds-color-border-strong);

  /* Status foreground, background and border remain separate */
  --color-success: var(--ds-color-success);
  --color-success-bg: var(--ds-color-success-bg);
  --color-success-border: var(--ds-color-success-border);
  --color-warning: var(--ds-color-warning);
  --color-warning-bg: var(--ds-color-warning-bg);
  --color-warning-border: var(--ds-color-warning-border);
  --color-danger: var(--ds-color-danger);
  --color-danger-bg: var(--ds-color-danger-bg);
  --color-danger-border: var(--ds-color-danger-border);
  --color-info: var(--ds-color-info);
  --color-info-bg: var(--ds-color-info-bg);
  --color-info-border: var(--ds-color-info-border);
  --color-neutral: var(--ds-color-neutral);
  --color-neutral-bg: var(--ds-color-neutral-bg);
  --color-neutral-border: var(--ds-color-neutral-border);

  /* Font family and weights */
  --font-sans: var(--ds-font-sans);
  --font-weight-regular: 400;
  --font-weight-medium: 500;
  --font-weight-semibold: 600;
  --font-weight-bold: 700;

  /* Typography: pair size with line-height and weight */
  --text-display: 40px;
  --text-display--line-height: 48px;
  --text-display--font-weight: 700;
  --text-h1: 32px;
  --text-h1--line-height: 40px;
  --text-h1--font-weight: 700;
  --text-body: 15px;
  --text-body--line-height: 24px;
  --text-body--font-weight: 400;

  /* Geometry */
  --ds-radius-control: 8px;
  --ds-radius-card: 12px;
  --ds-radius-dialog: 16px;
}
~~~~

The implementation must extend the full typography/spacing/radius/shadow/breakpoint/easing mappings from `DESIGN-SYSTEM.md` and verify generated utility names against the installed Tailwind version.

### 5.4 Status component class composition

A status component composes three distinct utility roles:

- Success: `text-success` + `bg-success-bg` + `border-success-border`.
- Warning: `text-warning` + `bg-warning-bg` + `border-warning-border`.
- Danger: `text-danger` + `bg-danger-bg` + `border-danger-border`.
- Information: `text-info` + `bg-info-bg` + `border-info-border`.
- Neutral: `text-neutral` + `bg-neutral-bg` + `border-neutral-border`.

The authored source variables are `--ds-color-{status}`, `--ds-color-{status}-bg` and `--ds-color-{status}-border`; the Tailwind v4 bridge must expose separate `--color-{status}`, `--color-{status}-bg` and `--color-{status}-border` names. Do not map foreground, background and border roles onto one shared color variable.

The active light and dark status values are implemented in app/globals.css. The single typed state-to-semantic mapping is implemented in lib/status.ts; use resolveStatusSemantic(domain, state) or getStatusToneClasses(domain, state) rather than copying mappings into components. Unknown or missing values resolve to Neutral. Payment-attempt, payment, offline-submission, refund and settlement domains remain separate. The supplied dark borders are decorative only (below 3:1); labels and appropriate icons carry state meaning. Generated-utility and rendered-component verification remains a release check.

### 5.5 Spacing and typography namespace rules

- Preserve the 4px base spacing scale.
- Use Tailwind's spacing theme namespace deliberately so utilities such as `p-4`, `gap-3` and `mt-8` resolve to the approved scale.
- Keep named design-token values available as CSS custom properties for non-Tailwind consumers when required.
- Register typography tokens using the Tailwind text-size namespace and paired line-height/font-weight metadata.
- Do not map every heading to `text-base` and compensate with one-off inline styles.
- Verify that `text-display`, `text-h1`, `text-body`, `font-semibold`, `rounded-card` and semantic color utilities are generated and resolve to expected values.

---

## 6. Phase 2 — Theme bootstrap and preference handling

`DESIGN-SYSTEM.md` selects the preference vocabulary and cookie name. It does not authorize blindly reading a cookie in the root layout.

### 6.1 Preference contract

- Allowed preference values: `system`, `light`, `dark`.
- Default: `system`.
- Cookie: `nestora_theme`.
- Cookie is a browser presentation preference, not authentication or authorization.
- Cookie must contain no sensitive information.
- Production cookie uses Secure; apply documented Path and SameSite settings.
- Logout does not clear the preference.
- Cross-device account synchronization is out of scope.

### 6.2 Root attribute and pre-hydration behavior

Use the proposed theme bootstrap decision in DESIGN-SYSTEM.md and ADR-023.

- Explicit `light`: the early bootstrap sets root `data-theme="light"`.
- Explicit `dark`: the early bootstrap sets root `data-theme="dark"`.
- `system`, missing or invalid cookie: the bootstrap removes the explicit theme attribute; CSS `prefers-color-scheme` decides the palette.
- The single bootstrap runs from the root layout through `next/script` with `strategy="beforeInteractive"`. Its exact delivery must be verified against installed Next.js 16.4.6 behavior.
- The bootstrap reads only the exact `nestora_theme` preference, validates the allowed values and performs no request, persistence write or other side effect.
- A single client theme controller owns user changes. It updates the cookie and root attribute together; the system media preference is followed only while the selected value is `system`.
- No localStorage mirror, second provider, theme-specific server cache key or request-header propagation is introduced.
- Keep the theme selector's server markup deterministic. Read the selected value for the interactive control after hydration. If needed, use `suppressHydrationWarning` only on the root html element for the expected root theme-attribute mutation.

### 6.3 Cache Components and rendering decision

The repository's `next.config.ts` enables `cacheComponents: true`. Next.js defines `cookies()` and `headers()` as request-time Dynamic APIs. With Cache Components, request-time components must be isolated behind Suspense for a static shell; a `use cache` scope cannot directly read those APIs.

For this browser-only visual preference:
1. Do not call `cookies()` or `headers()` from the root layout or public page tree.
2. Do not use a request-time Server Component/Suspense boundary only to set the root html theme. A child boundary cannot set the root attribute before paint without a fallback/late theme change.
3. Do not mark the whole route `force-dynamic`, disable Cache Components/PPR, or add middleware/proxy request variation just for the preference.
4. Keep server HTML and its cache output identical across theme cookie values; apply appearance in the browser.
5. For genuinely request-specific server features unrelated to theme, keep their request APIs isolated and do not move them into a cached scope.

### 6.4 Content Security Policy gate

The bootstrap is executable first-party code. `../SECURITY.md` owns the CSP strategy and approval. The final policy must authorize the exact bootstrap and normal Next.js runtime scripts without `unsafe-inline`/`unsafe-eval` shortcuts.

- Do not introduce request-specific CSP nonces across all routes solely to authorize the theme bootstrap; nonce-based CSP may make otherwise cacheable HTML request-specific.
- Verify the selected static hash, same-origin asset or approved nonce strategy with CSP in report-only mode, then enforce it only after Next.js hydration/streaming scripts and the theme bootstrap are confirmed to work.
- If CSP blocks the early bootstrap, do not move it to `afterInteractive` and claim a no-flash experience. Revisit the CSP/boot design before implementation.

### 6.5 Required references and implementation gate

Read the installed Next.js 16.4.6 documentation under `node_modules/next/dist/docs/`, following AGENTS.md. Also consult the official Cache Components, cookies, use-cache, Script and CSP references listed in DESIGN-SYSTEM.md. Current public docs explain the principles, but installed-version behavior is authoritative.

Do not set `force-dynamic` on the whole application simply to make a theme toggle work. Do not disable Cache Components or PPR as a shortcut. Stop if the bootstrap cannot be proven to run before the first theme-dependent paint under the approved CSP.

### 6.6 Theme verification

Verify:
- Cold production first paint with explicit `light` while OS is dark and explicit `dark` while OS is light; no wrong-theme frame before paint.
- Confirm bootstrap executes before React hydration and before first theme-dependent paint on cold/warm cache and throttled network.
- Confirm the same cacheable server HTML is served regardless of the preference cookie; no theme-driven route-wide Dynamic API.
- Confirm CSP report-only and enforced policy authorize the bootstrap and all required Next.js runtime/streaming scripts without adding `unsafe-inline` or `unsafe-eval`.
- First paint with `system` + OS light.
- First paint with `system` + OS dark.
- Explicit light while OS is dark.
- Explicit dark while OS is light.
- Preference change without reload.
- System preference change while `system` is selected.
- Reload and new-tab persistence.
- Cookie absence, malformed value and unsupported-value fallback.
- Logout/account switch does not leak private state or clear the browser theme.
- No hydration warnings beyond the narrowly documented root attribute mutation, no flash, stale cached theme or route-wide rendering regression.
- Bootstrap missing/blocked/invalid-cookie behavior falls back to the OS system theme while content remains usable.

---

## 7. Phase 3 — Typography and asset foundation

### 7.1 Verified sources, license and font ranges

The Google Fonts catalogue metadata checked on 1 December 2026 records:
- **Manrope:** SIL Open Font License 1.1; variable weight axis 200–800; Latin and Latin-ext subsets.
- **Noto Sans Devanagari:** SIL Open Font License 1.1; variable weight axis 100–900; optional width axis 62.5–100; Devanagari, Latin and Latin-ext subsets.
- The approved Nestora weights (400, 500, 600 and 700) are available within both variable weight ranges.
- The Noto Sans Devanagari family metadata lists Hindi (hi_Deva) and Bhojpuri (bho_Deva) among its supported script-language entries. That is font coverage metadata, not approval of those UI languages.

Official upstream records:
- Manrope metadata: https://github.com/google/fonts/blob/main/ofl/manrope/METADATA.pb
- Manrope OFL: https://github.com/google/fonts/blob/main/ofl/manrope/OFL.txt
- Noto Sans Devanagari metadata: https://github.com/google/fonts/blob/main/ofl/notosansdevanagari/METADATA.pb
- Noto Sans Devanagari OFL: https://github.com/google/fonts/blob/main/ofl/notosansdevanagari/OFL.txt

Both are OFL 1.1 font software and may be bundled with software under the license conditions. Include the required copyright/license notice with redistributed font assets; do not sell the font software by itself. Respect reserved-font-name requirements if any modified asset is ever proposed. Keep the original family names and notices. No font binary or license file was added by this documentation change.

### 7.2 Recommended delivery

Prefer the installed Next.js `next/font/google` loader for both families:
- Manrope variable weights 200–800, with Latin and Latin-ext.
- Noto Sans Devanagari variable weights 100–900, with Devanagari and required Latin fallback.
- Use `display: "swap"` and verify fallback metrics/layout shift on representative English, Hindi and mixed-script pages.
- Preload the primary Latin font for the English baseline. Do not unconditionally high-priority preload the Devanagari font on English-only visits where the installed loader allows it; verify Hindi routes fetch it promptly.
- Next.js acquires font files at build time and serves generated assets from the app origin. The visitor browser should not request Google Fonts at runtime. Cold CI builds must have an approved route to obtain the font source.
- Include OFL notices in the source repository or third-party notices.

**Fallback when build-time acquisition is not acceptable:** use `next/font/local` with original font files from a pinned upstream revision. Record the exact upstream commit, filenames, SHA-256 checksums, OFL notices and source URL in the asset inventory. Do not both import a family through Google loader and bundle a duplicate local copy.

Read the installed Next.js 16.4.6 font guide before implementation, following AGENTS.md. Verify actual exports/options, supported subsets, variable-axis behavior, preloading and generated assets rather than assuming current online documentation exactly matches the installed release.

### 7.3 Font integration and root ownership

- Define both font loaders once in `app/fonts.ts` if that remains the clearest ownership boundary.
- Reference their CSS variables only from the root layout.
- Compose the family stack in the single `--ds-font-sans` token. Do not apply a competing family inside individual pages.
- The fallback order remains Manrope, Noto Sans Devanagari, then the platform sans-serif stack; fallback occurs per glyph and is not a locale-selection mechanism.
- Keep a platform monospace stack for technical syntax only. Do not add a separate monospace font asset for product UI.
- Avoid runtime Google Fonts CSS imports, remote stylesheet links and third-party font CDNs.
- If Next.js build policy cannot obtain the family in CI, stop and approve the local-font fallback instead of allowing silent external runtime requests.

### 7.4 Font verification

- Verify all four design weights (400, 500, 600, 700) using actual variable font axes.
- Verify Latin, Latin-ext, Devanagari and mixed-script fallback.
- Test Hindi matras, conjuncts, vowel signs, punctuation and numerals for clipping/overlap.
- Test line wrapping and layout shift in headings, navigation, buttons, forms, tables, cards and notifications.
- Inspect font requests: app-origin font assets only, no runtime Google Fonts request.
- Verify cold build, cached build, Preview and Production output.
- Check network failure/fallback and unavailable font behavior without hiding text.
- Confirm notices and asset checksums are included in release evidence.

### 7.5 Optional local font ownership

If separate font declarations are justified:
- Define the font loader once in `app/fonts.ts`.
- Reference its CSS variable from the root layout.
- Keep actual local files under an approved location such as `public/fonts/` only after licensing and integrity checks.
- Do not load competing font loaders inside individual pages.
- Keep Devanagari fallback in the system stack and test mixed-script text.

### 7.6 Brand assets

No Nestora logo/mark or final favicon was observed in the repository audit. Do not use a generic house emoji, generated placeholder or text treatment as an approved logo. Add assets only after a separate brand asset is supplied/approved and usage rights are known.

---

## 8. Phase 4 — Theme-aware reusable component foundation

Create shared primitives incrementally. The first implementation batch should establish a small base, not every possible component.

### 8.1 First batch — foundations

| Component | Primary responsibility | Required states |
|---|---|---|
| Button | Action control variants and sizing | Default, hover, focus, active, disabled, loading |
| IconButton | Icon-only action with accessible name | Default, hover, focus, active, disabled, loading |
| Text/Input | Text-like entry | Default, focus, invalid, disabled, read-only |
| FormField | Label/help/error composition | Required, optional, invalid, disabled |
| Badge/Status | Compact status label | Neutral, success, warning, danger, info |
| Card | Neutral content surface | Default, selected, interactive, disabled |
| Avatar | Identity representation and initials fallback | Image, initials, unavailable |
| Spinner/Skeleton | Loading feedback | Loading only; never imply success |

### 8.2 Second batch — interaction primitives

- Select/combobox.
- Search input and removable filter chip.
- Switch and segmented control.
- Textarea.
- Single date picker and date-range picker.
- Phone input and currency/amount input.
- Checkbox.
- Radio.
- Tabs.
- Tooltip.
- Dropdown/popover.
- Dialog.
- Drawer.
- Toast and inline Alert (the presentational status variants are implemented early under the scoped status-system slice).

### 8.3 Third batch — data-dense primitives

- Table.
- Pagination.
- Filter/search control.
- Empty state.
- Error/retry state.
- Confirmation/destructive action dialog.
- File upload/dropzone with server-accepted state.
- Breadcrumbs and stepper/progress indicators.
- Financial amount and status presentation helpers.
- Table toolbar, row selection, bulk actions and pagination.
- Property listing card and image gallery.

### 8.4 Component ownership

Generic UI components must not:
- Import feature modules.
- Fetch business data.
- Access Prisma/database or provider code.
- Decide whether the current user is authorized.
- Calculate financial balances or payment status.
- Change business lifecycle state.
- Invent status labels that contradict STATE-MACHINES.md.

A generic Status component renders a supplied semantic variant and label. The owning feature maps authoritative domain status into that presentation model, using BUSINESS-RULES.md and STATE-MACHINES.md. Server authorization remains authoritative.

#### 8.4.1 Implemented status presentation slice

The initial app-local shared UI slice contains:

| File | Export | Contract |
|---|---|---|
| `components/ui/status-icon.tsx` | `StatusIcon` | Small inline SVG; decorative and always hidden from assistive technology |
| `components/ui/status-badge.tsx` | `StatusBadge` | Requires `domain`, `state` and visible `label`; optional size, icon and decorative border |
| `components/ui/alert.tsx` | `StatusAlert` | Requires variant, title and explanation; optional action content |
| `components/ui/toast.tsx` | `StatusToast` | Requires variant and title; optional description/action; caller controls its lifetime and placement |

Implementation rules:
- Use `lib/status.ts` for domain-state-to-semantic mapping; never duplicate the table in a component.
- Do not import business modules, fetch, mutate domain state, authorize actions or calculate finance.
- No icon package, animation dependency, client state, provider, portal or timer is introduced in this slice.
- Danger alert/toast uses `role="alert"` and assertive announcement; other categories use `role="status"` and polite announcement.
- A visible title/label is always required. Icons are decorative supplements.
- Toast dismissal and stacking belong to a future owner/provider integration; the item itself does not auto-dismiss.
- Status accent stripes use the status foreground token so the visible edge remains discernible. The low-contrast dark status border tokens are not used as essential boundaries.

### 8.5 Component API and behavior

Every reusable component must document:
- Purpose and appropriate semantic element.
- Variant and size contract.
- Default and alternate theme appearance.
- Interaction state and state transition.
- Keyboard model.
- Accessible name/state/value.
- Focus behavior and restoration.
- Loading/disabled semantics.
- Responsive behavior.
- Reduced-motion behavior.
- Consumer ownership and prohibited dependencies.

Do not expose an unbounded `className` escape hatch as the main styling API when it can bypass design tokens or break component geometry. Provide a deliberate extension point for layout composition without making core states replaceable by arbitrary colors.

---

## 9. Phase 5 — Layout and product surfaces

Do not build all product routes merely to prove the design tokens.

After the primitive foundation is verified, apply the system to representative screens in this order:
1. A neutral typography/surface/token verification screen used only for internal review.
2. A representative owner workspace shell, once route and authorization context is approved.
3. A tenant portal shell, preserving the simpler task-oriented hierarchy.
4. A public marketplace page, using the more editorial treatment only on public discovery surfaces.
5. Staff workspace variants within the same permission-aware organization shell where FRONTEND-ARCHITECTURE.md specifies shared workspace topology.
6. Platform administration shell with explicit security context and privileged-action hierarchy.
7. Marketplace search/results and property detail/gallery patterns, following DESIGN-SYSTEM.md Sections 24.5 and 25.2–25.3.

The same design tokens apply across these surfaces. Navigation, content density and feature components vary by context. Do not treat the public marketplace as permission to invent a second brand palette.

### 9.1 Operational patterns

Add patterns only where their owning feature and API contracts are defined:
- Dashboard metric cards.
- Financial summary and payment status.
- Invoice/receipt tables.
- Property/unit tables.
- Maintenance queue and task list.
- Form section and action bar.
- Empty/loading/error/unknown states.
- Notification list and toast feedback.
- Marketplace listing cards, image gallery and responsive search/filter panel.
- Table toolbar, selection/bulk-action scope and pagination.
- Chart grammar, accessible data alternative and partial/stale/error states.

Do not render a payment success state before server/provider confirmation. An unknown payment outcome must never be represented as successful or definitively failed.

---

## 10. Phase 6 — Icons and motion

### 10.1 Icons

DESIGN-SYSTEM.md selects AnimateIcons as the single packaged icon system. The reviewed package is `@animateicons/react@0.13.0`; it is not installed yet.

When implementation is authorized:
- Recheck the published package version and its React/React DOM peer range; pin the exact reviewed version rather than using a floating range.
- Add only `@animateicons/react` through a reviewed dependency change. Do not add Lucide React, Hugeicons, React Icons or another icon package.
- Use the `lucide` collection as the standard product UI family. Use `huge` selectively only with a design reason.
- In Next.js App Router, use individual ESM imports such as `@animateicons/react/lucide/bell-ring-icon`; do not use the collection barrels in route/component files because they can include the whole collection in the client bundle.
- Plain icon props may render in Server Components. Ref-driven animation, event handlers and `useIconHover` belong in small Client Components.
- Centralize size usage (16/18/20/24px) and use `currentColor` with semantic tokens. Do not assume a `strokeWidth` prop exists.
- Remember `duration` is a speed multiplier, not seconds. Keep default timing unless a reviewed context requires a change.
- Disable automatic hover animation for dense/repeated icons and static financial/status/form/table indicators. Motion is supplementary; it never replaces normal interaction feedback.
- AnimateIcons bundles its icon motion runtime. Do not add a separate Motion dependency solely for icon animation. If application-level Motion APIs are used for layout/gesture orchestration, review that dependency separately and inspect for duplicate runtime weight.
- Use official brand assets for third-party marks where required.
- Supply accessible names on the interactive parent; hide decorative icon artwork from assistive technology where adjacent text already names the control.
- Verify package reduced-motion behavior in Nestora's composed controls and preserve `LICENSE` and `THIRD_PARTY_NOTICES.md`.

Do not introduce a second icon system for isolated features.

### 10.2 Motion

- Prefer CSS for simple hover/focus/color/opacity transitions.
- Use Motion for React (`motion/react`) only for purposeful orchestration, gesture or exit/layout behavior that cannot be maintained cleanly with CSS.
- Confirm exact Motion package version and React/Next compatibility at implementation time.
- Keep client boundaries small; do not convert entire routes to Client Components for one transition.
- Respect `prefers-reduced-motion`.
- Never animate a critical financial amount/state in a way that delays or obscures meaning.
- Do not add GSAP or another animation framework without a separate accepted ADR.

---

## 11. Phase 7 — Responsive behavior and interaction fit

Validate at:
- 320px and 360px mobile widths.
- 390px and 430px common mobile widths.
- 640px and 768px tablet boundaries.
- 1024px and 1280px desktop transitions.
- 1440px and 1536px wide desktop.

Required checks:
- No horizontal page overflow.
- Buttons remain intended intrinsic width unless full-width behavior is explicitly specified.
- Long labels and Hindi text wrap without distorting controls.
- Currency and transaction identifiers remain readable.
- Tables use an intentional mobile strategy.
- Dialogs and drawers stay within the viewport.
- Focus indicators are not clipped by overflow containers or sticky headers.
- Content remains usable at browser zoom and text scaling.
- Touch targets meet the product target, while WCAG exceptions are assessed correctly.

---

## 12. Phase 8 — Accessibility and visual verification

Use `ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md` as the verification source. Token checks alone do not establish WCAG conformance.

### 12.1 Visual matrix

For every shared primitive inspect:
- Light and dark theme.
- Default, hover, active and focus.
- Disabled and read-only where relevant.
- Invalid and error.
- Loading/busy.
- Selected/expanded.
- Long content and translated labels.
- Reduced motion.
- Forced colors/high contrast where applicable.

### 12.2 Accessibility matrix

- Keyboard-only operation.
- Logical tab and focus order.
- Focus visible and not obscured.
- Screen-reader names, roles, states and live updates.
- Dialog focus trap and restoration.
- Label/help/error descriptions.
- 200% zoom and reflow at 320 CSS px.
- Touch target and spacing.
- Semantic status with non-color information.
- Reduced motion enabled.
- Hindi/Devanagari script fallback.
- Financial amounts and tables read in meaningful order.

### 12.3 Contrast matrix

Measure actual rendered foreground/background combinations for:
- All body and heading text.
- Action labels and focus indicators.
- Semantic badges and alerts.
- Selected/hover/active rows.
- Input border and invalid state.
- Table separators and icons where non-text contrast applies.
- Gradient and overlaid-content regions.
- Dark semantic status tokens once approved.

Do not rely only on static color-pair calculations. Inspect opacity, stacking, overlays and browser rendering.

### 12.4 Evidence packet

Every implementation PR should contain:
- Before/after screenshots for changed component states.
- Both theme captures.
- Mobile/tablet/desktop captures.
- Contrast report for changed pairings.
- Keyboard/assistive-technology test evidence.
- Reduced-motion evidence.
- Lint/type/build/test outputs.
- Known exceptions and approved owner.

---

## 13. Phase 9 — Change and pull-request sequence

Keep future implementation in small, reviewable changes.

| Change | Scope | Must not include |
|---|---|---|
| DS-PR-01 | Primitive/semantic tokens and Tailwind CSS v4 mappings in existing global stylesheet | Feature UI, backend, package-manager migration |
| DS-PR-02 | Font loading and root typography | Theme provider or component library changes |
| DS-PR-03 | One theme bootstrap/provider and preference control | Unrelated auth/session cookie changes |
| DS-PR-04 | First shared primitive batch | Feature business logic or page redesign |
| DS-PR-05 | Remaining interaction primitives | Feature-specific data operations |
| DS-PR-06 | Responsive shells and representative operational patterns | New API/backend behavior |
| DS-PR-07 | Accessibility, visual regression and quality evidence | Unverified conformance claims |

A prerequisite gate that fails must stop the dependent PR, not be hidden inside a larger change.

---

## 14. Testing and acceptance checklist

### Repository and architecture
- [ ] Root-level App Router structure preserved.
- [ ] No monorepo or package-manager migration.
- [ ] One global stylesheet.
- [ ] One theme owner.
- [ ] Shared UI has no feature/business dependency.
- [ ] Existing Next.js agent instructions followed.
- [ ] No package added without version and compatibility review.

### Tokens and theme
- [ ] Primitive values match DESIGN-SYSTEM.md exactly.
- [ ] Semantic tokens map correctly in light/dark.
- [ ] Tailwind v4 generated utility names are tested.
- [ ] Foreground, background and border utility tokens are distinct for all five semantic categories.
- [ ] Operational, application, occupancy, agreement, maintenance and financial states use lib/status.ts; component-local copies are absent.
- [ ] Unknown/missing financial outcomes resolve to Neutral; reconciliation-required outcomes resolve to Warning.
- [ ] Payment success is shown only after server-authoritative confirmation/finalization.
- [ ] Dark status labels pass AA contrast; the supplied low-contrast borders are never used as essential boundaries.
- [ ] No arbitrary HEX colors scattered across feature components.
- [ ] System/light/dark preference is deterministic.
- [ ] Theme bootstrap does not cause unintended route-wide dynamic rendering.
- [ ] No first-paint flash or hydration warnings.

### Status components
- [ ] StatusBadge requires and renders a visible text label for every semantic category.
- [ ] StatusBadge uses lib/status.ts and unknown values fall back to Neutral.
- [ ] Optional status borders are decorative and never used as focus/essential boundaries.
- [ ] StatusAlert and StatusToast expose the correct role, aria-live and atomic announcement behavior.
- [ ] Danger announcements are assertive; other status announcements are polite.
- [ ] Icons are hidden from assistive technology and never replace visible text.
- [ ] Toast item does not own timers, stacking, positioning or dismissal; caller controls its lifecycle.
- [ ] Payment success feedback is rendered only after an authoritative server result.

### Typography and assets
- [ ] AnimateIcons package version/React peers/export paths verified before install.
- [ ] Next App Router uses per-icon ESM imports; no collection barrel imports.
- [ ] Lucide-style collection is the default; Huge collection use is intentional.
- [ ] Icon-only controls have accessible parent labels and decorative icons are hidden when appropriate.
- [ ] Reduced-motion behavior is verified for AnimateIcons and app-level transitions.
- [ ] MIT and third-party notices are retained.
- [ ] Manrope source/license/weights verified.
- [ ] Noto Sans Devanagari coverage verified.
- [ ] Font loading is centralized.
- [ ] No duplicate competing font loader.
- [ ] Logo/brand assets are approved and licensed.

### Components and product surfaces
- [ ] Component contracts and visual states are documented.
- [ ] Buttons do not unexpectedly stretch.
- [ ] Inputs/fields have stable error/help/focus behavior.
- [ ] Search, filters, date/amount/phone controls and uploads preserve documented pending/error/server-accepted states.
- [ ] Listing cards and galleries preserve image ratios, accessible alternatives and failed-media layouts.
- [ ] Dialog/drawer placement, safe-area and viewport behavior work.
- [ ] Tables have a documented per-table mobile strategy, selected-column mapping and keyboard/touch-accessible row actions.
- [ ] Search, filters, date/amount/phone controls and uploads preserve their documented loading/error/accepted states.
- [ ] Listing cards and galleries preserve image ratios, accessible alternatives and failed-media layouts.
- [ ] Table selection, bulk-action scope, sort state and pagination are explicit.
- [ ] Charts have a text/data alternative, stable series mapping, labelled units and distinct empty/partial/stale/error states.
- [ ] Focus-ring contrast passes on all supported surfaces and selected states.
- [ ] Four product shells retain distinct information hierarchy and responsive behavior.
- [ ] Payment pending/unknown/confirmed states remain distinct.
- [ ] Owner, staff, tenant, marketplace and platform-admin surfaces use the same design tokens while preserving distinct shell contracts.

### Accessibility and verification
- [ ] Keyboard-only operation passes for changed controls.
- [ ] Screen-reader names, roles and state announcements are verified.
- [ ] Contrast is measured for every changed pairing in both themes.
- [ ] Zoom/reflow at 320 CSS px is checked.
- [ ] Reduced-motion behavior is checked.
- [ ] Forced-colors support is inspected.
- [ ] Responsive overflow and focus visibility are checked.
- [ ] Typecheck, lint, build and approved tests pass.
- [ ] Evidence is attached to the PR.
- [ ] Implementation docs distinguish implemented from merely specified.

---

## 15. Stop conditions

Stop and document the blocker if:
- The branch/repository differs from the expected baseline.
- The user has not explicitly authorized implementation.
- A required font asset is unavailable or its license is unclear.
- Dark semantic status or border colors cannot pass contrast.
- Theme bootstrap causes a material cache/rendering regression.
- A new library is proposed without a clear need and compatibility review.
- A component needs a business rule not defined by its domain owner.
- The UI would imply a financial or authorization outcome the server has not confirmed.
- Accessibility-critical interaction behavior is not understood.
- Required verification cannot be run or evidence cannot be collected.

Never mark the design system “implemented” because a global stylesheet or one page has been updated. Use the status vocabulary in DESIGN-SYSTEM.md and evidence gates in IMPLEMENTATION-ROADMAP.md.

---

## 16. Official technical references

Use documentation matching installed versions at implementation time. Official references consulted while authoring this guide:

- Tailwind CSS theme variables and CSS-first configuration: https://tailwindcss.com/docs/theme
- Next.js App Router font optimization: https://nextjs.org/docs/app/getting-started/fonts
- Next.js cookies API and Dynamic API behavior: https://nextjs.org/docs/app/api-reference/functions/cookies
- Next.js Cache Components: https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents
- Next.js Cache Components migration/usage: https://nextjs.org/docs/app/guides/migrating-to-cache-components
- Motion for React installation and App Router usage: https://motion.dev/docs/react-installation

The installed Next.js 16.4.6 and Tailwind CSS 4.3.3 documentation remains the final implementation reference. Re-check current version behavior rather than assuming examples remain unchanged.

---

## 17. Final implementation boundary

This guide is not permission to edit application files. Until the user explicitly ends the documentation-only phase:
- Only Markdown documents may change.
- Do not change `app/globals.css`, `app/layout.tsx`, `app/page.tsx` or any TypeScript/JavaScript.
- Do not create font, icon, logo or other binary assets.
- Do not install or update dependencies.
- Do not alter `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts` or ESLint configuration.
- Do not generate Prisma schema or migrations.
- Do not provision or modify infrastructure.
- Do not claim a component, theme, font or accessibility result has been implemented.

**Blueprint principle:** decide the system and prove its contracts in documentation first; implement only after explicit authorization, in small changes with verifiable evidence.
