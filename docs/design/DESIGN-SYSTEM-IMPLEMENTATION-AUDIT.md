# Nestora — Design System Repository Audit and Pre-Implementation Plan

**Status:** Repository audit plus scoped semantic status foundation; broader design-system implementation remains gated  
**Audit date:** 30 November 2026  
**Branch inspected:** `docs/architecture-baseline`  
**Design direction supplied:** Architectural Ink & Brass, Version 1.0  
**Implementation status:** Semantic status CSS tokens, Tailwind role mappings, shared status-to-semantic mapping, Badge, inline Alert and Toast presentation primitives implemented; product screens and toast lifecycle manager remain absent

> This audit records the repository as inspected. It does not claim that the supplied brand design has been implemented, that the application is production-ready, or that accessibility conformance has been tested. The approved visual values in the supplied design prompt are inputs to the next design-specification phase; this report does not modify them.

---

## 1. Audit outcome

The repository remains a minimal root-level Next.js App Router starter, not an implemented Nestora frontend. The scoped status foundation now exists in app/globals.css and lib/status.ts, with app-local StatusBadge, StatusAlert and StatusToast primitives under components/ui/. There is still no product screen, table/chart/form component system, toast lifecycle manager, complete brand-token implementation, explicit theme preference mechanism, Manrope font setup or packaged icon/motion library.

The repository already has substantial frontend architecture, navigation, localization and accessibility documentation. Those documents define technical ownership and quality expectations, but none is currently the canonical visual brand/design-token specification.

**Completed documentation approach:** `design/DESIGN-SYSTEM.md` is now the one canonical visual specification. `design/DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md` translates it into a future file-by-file execution plan. `FRONTEND-ARCHITECTURE.md` remains the technical component/rendering authority and `design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md` remains the accessibility authority.

---

## 2. Repository and framework baseline observed

| Area | Observed state | Audit implication |
|---|---|---|
| Application structure | Root-level `app/`; no `src/`, `apps/web/` or workspace directory | Preserve the current root app. Do not reorganize it for design-system work. |
| App Router files | `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `app/favicon.ico` | These are the existing root layout, starter page and single global stylesheet. |
| Next.js | `16.4.6` | Read the installed-version guidance in `AGENTS.md` before future code work. |
| React | `19.3.0` / `react-dom 19.3.0` | Keep component implementation compatible with the installed version. |
| Styling | Tailwind CSS `4.3.3` | The supplied CSS-first Tailwind v4 direction is compatible with the current major version. |
| Tailwind integration | `app/globals.css` imports `tailwindcss`; uses `@theme inline`; `next.config.ts` configures the existing `@tailwindcss/turbopack` CSS loader | Preserve the installed integration; validate it before any styling configuration change. |
| Tailwind config files | No root `tailwind.config.*` or `postcss.config.*` appeared in the inspected root listing | Do not introduce a second/incompatible configuration method. |
| TypeScript | `strict: true`, but `allowJs: true`; root alias `@/* -> ./*` | Strict checking is enabled; the JavaScript allowance differs from the target TypeScript-only convention and should be handled separately, not silently changed by this design task. |
| Lint/build scripts | `lint`, `build`, `dev`, `start`; no test script in the inspected manifest | Use existing checks only when implementation is later authorized; test tooling is a separate decision. |
| Package manager | npm with `package-lock.json` | Do not migrate package managers or introduce a workspace for this task. |

The inspected `package.json` declares only Next.js, React and React DOM as runtime dependencies. Tailwind, its existing Turbopack integration, TypeScript, ESLint and type packages are development dependencies.

---

## 3. Current styling, typography and theme

### 3.1 Global stylesheet

The current `app/globals.css` contains:
- `@import "tailwindcss";`
- two root variables: `--background` and `--foreground`;
- an `@theme inline` block exposing background/foreground and Geist font variables;
- one `prefers-color-scheme: dark` media query;
- a body rule that explicitly sets Arial/Helvetica rather than the configured Geist variable.

The scoped status categories are now present. The stylesheet still does not implement the broader Architectural Navy, Antique Brass, neutral surface, gradient, spacing, radius, elevation, responsive or motion token set.

### 3.2 Fonts

The current root layout loads `Geist` and `Geist_Mono` through `next/font/google`. The body rule in the global stylesheet currently uses Arial/Helvetica. The public directory contains no supplied Manrope or Noto Sans Devanagari font assets.

The supplied design direction requires Manrope with Devanagari fallback. Before implementation, decide whether the approved font files will be self-hosted or loaded through the supported Next.js font mechanism. Verify font licensing, weights, subsets and Devanagari glyph coverage. Do not claim Manrope is configured today.

### 3.3 Theme behavior

The only observed theme behavior is CSS adaptation to the operating system's `prefers-color-scheme`. The inspected app has:
- no theme provider in the root layout;
- no explicit light/dark/system selection UI;
- no `class` or `data-theme` preference contract;
- no documented preference-persistence mechanism;
- no theme initialization strategy to prevent a flash or hydration mismatch.

The supplied design requires both light and dark themes plus explicit user selection. One theme-selection source of truth and its persistence/bootstrap strategy must therefore be specified before implementation. Do not add a second provider or dependency by assumption.

---

## 4. Existing frontend structure and reusable components

The inspected `app/` directory contains only the four starter files listed above. No shared `components/`, `providers/`, `features/`, `hooks/` or `lib/` directory exists in the current root listing. The starter `page.tsx` is still the default Create Next App page and uses starter-specific zinc/black colors, a Next.js logo and Vercel links.

The `public/` directory contains the default Next.js/Vercel SVG assets and no Nestora brand assets or local fonts.

No icon or animation library is declared. The package manifest also does not declare the proposed frontend form, schema, server-query or state libraries described by the target architecture documents. This audit does not authorize adding any of them.

The existing `AGENTS.md` specifically instructs contributors to read the installed Next.js documentation under `node_modules/next/dist/docs/` before writing code because the installed Next.js release may contain breaking changes. Preserve and follow that instruction during any later implementation phase.

---

## 5. Existing documentation and ownership

| Existing document | Current responsibility | Required design-system relationship |
|---|---|---|
| `FRONTEND-ARCHITECTURE.md` | App Router, rendering, component boundaries, feature ownership, styling centralization and responsive behavior | Link to `design/DESIGN-SYSTEM.md` for visual tokens and component appearance; keep rendering/architecture rules here. |
| `design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md` | WCAG 2.2 AA engineering target, keyboard/focus, contrast, motion, forms and tests | Link to the canonical tokens/components; keep accessibility criteria here. It already states that visual tokens belong to design-token specifications. |
| `LOCALIZATION-AND-I18N.md` | Locale selection, language catalogues, typography/script coverage and localized presentation | Cross-reference Manrope/Devanagari font coverage and typography rules without owning the brand palette. |
| `UI-ROUTES-AND-NAVIGATION.md` | Public, workspace, tenant and platform route/screen map and responsive navigation | Consume shell/navigation visual patterns from the design system; retain route and capability ownership here. |
| `FRONTEND-STATE-MANAGEMENT.md` | Server/cache, URL, form and client state ownership | Reference the selected theme preference state only after that decision is documented. |
| `FOLDER-STRUCTURE.md` | Current root app versus staged target structure and component ownership | Use its existing component-boundary rules; do not create folders just to match a target tree. |
| `IMPLEMENTATION-ROADMAP.md` | Milestones and acceptance | Add a design-system foundation task and acceptance evidence when the canonical spec is ready. |
| `README.md` | Repository documentation index | Add the audit now; add the canonical design-system link after its specification exists. |

No separate brand, color, typography, spacing, component-design, motion or design-governance document currently appears in the inspected `docs/` index.

---

## 6. Supplied visual direction to preserve

The design prompt supplies the following approved values and constraints for the canonical design specification. This audit records them; it does not reselect or alter them.

- Brand direction: **Architectural Ink & Brass**.
- Primary navy: `#263B52`; navy scale from `#F1F5F9` through `#101B29`.
- Brass accent: `#DAB878`; brass scale from `#FBF6EC` through `#39240B`.
- Light and dark neutral surfaces and text values are specified in the supplied prompt.
- Semantic success uses blue/cyan `#075B70`, not green; warning, danger, information and neutral values are also specified.
- Prohibited brand colors: green, purple, violet and pink. The success semantic color is the explicitly approved blue/cyan exception to conventional green status styling.
- Approved gradients: brand navy, brass, ambient navy radial and warm brass radial; no arbitrary multicolor gradients.
- Typography: Manrope, with Noto Sans Devanagari fallback.
- Base spacing: 4px.
- Radius, shadows, borders, motion durations/easing and chart series are specified in the supplied prompt.
- Both themes are mandatory. Dark theme is a designed token set, not a simple inversion.
- Responsive breakpoints and owner/staff, tenant and marketplace presentation priorities are specified.
- WCAG 2.2 AA is the engineering target; validate real foreground/background pairs in both themes and every relevant state.

Do not copy these values into source files until the canonical design specification is reviewed and the implementation phase is explicitly authorized. Any contrast concern must be tested and resolved without silently changing the supplied brand values.

---

## 7. Baseline gaps and current disposition

The original gaps below were recorded before the design-system expansion. Their current state is:

| Baseline gap | Current disposition | Evidence / remaining gate |
|---|---|---|
| Canonical token naming and Tailwind bridge | **Documented** | DESIGN-SYSTEM.md Sections 3 and 11 establish authored `--ds-*` source tokens and preserve Tailwind `--color-*` / `--font-*` bridge names. Confirm generated utilities during implementation. |
| Theme preference and Cache Components | **Static-shell-safe strategy proposed; CSP/first-paint gate remains open** | ADR-023 and DESIGN-SYSTEM.md propose a browser-only beforeInteractive bootstrap and prohibit root server cookie reads. DS-010 still requires installed Next.js verification, first-paint evidence and Security approval of CSP script authorization. |
| Manrope and Noto Sans Devanagari delivery | **Sources/licenses checked; integration gate remains open** | Official Google Fonts metadata records OFL 1.1, Manrope wght 200–800 and Noto Sans Devanagari wght 100–900 with required subsets. Preferred Next.js build-time self-hosting and pinned local fallback are documented. DS-002 still requires installed-loader behavior, notice inclusion, preload/fallback and glyph verification. |
| Semantic status tokens | **Implemented; static contrast audited** | Exact light and approved dark values are in app/globals.css; Tailwind v4 exposes separate foreground/background/border utilities. Dark foreground/background text contrast is 7.79:1–8.39:1 and foreground against all approved dark foundations is at least 6.46:1. Supplied dark borders are only 1.40:1–1.55:1 at their weakest against base surfaces and are decorative only. Actual rendered component checks remain open. |
| Icon and motion policy | **AnimateIcons selected; dependency gate remains open** | `@animateicons/react@0.13.0` reviewed under MIT; Lucide-style collection is default, Huge selective, and Next.js App Router per-icon imports are required. Reduced-motion behavior and third-party notices are documented. Package is not installed; peer/build/export and bundle verification remain pending. Motion for app-level orchestration is a separate dependency decision. |
| Component contracts | **Specified; first status primitives implemented** | StatusBadge, StatusAlert and StatusToast plus their decorative icon are implemented in components/ui/. Other button/input/form/table/chart/overlay/product components remain documented only. |
| Operational and marketplace patterns | **Expanded** | Dashboard, financial/date/identity presentation, marketplace discovery, responsive table and chart patterns are specified. Detailed specialized controls, table density/mobile choices, overlay placement and chart grammar are now explicit in Sections 15.5–15.6, 18.1–18.2, 19.1 and 22.3. |
| Product shells | **Expanded** | Owner/staff, tenant, marketplace and platform-admin shell contracts are documented in DESIGN-SYSTEM.md Section 24.5. |
| Responsive behavior | **Expanded** | Page gutters, grid, content width, shell breakpoint, safe-area and RTL-ready logical layout rules are documented in DESIGN-SYSTEM.md Section 13.6. |
| Verification and evidence | **Static source review only** | Component semantics and token wiring were reviewed from source. Runtime rendering, generated CSS, visual contrast, keyboard/assistive-technology and responsive checks remain unexecuted. |

Do not treat “documented” or “expanded” as “implemented” or “verified.” Open technical gates must be closed by the named owner with evidence before the related source change.

## 8. Files to update and files to create

### Created or implemented in this design-system sequence

| File | Status and purpose |
|---|---|
| `docs/design/DESIGN-SYSTEM.md` | Canonical visual source of truth. |
| `docs/design/DESIGN-SYSTEM-IMPLEMENTATION-AUDIT.md` | Repository audit and implementation evidence ledger. |
| `docs/design/DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md` | File-by-file implementation plan and acceptance gates. |
| `components/ui/status-icon.tsx` | Decorative shared status glyph. |
| `components/ui/status-badge.tsx` | Shared status badge using lib/status.ts. |
| `components/ui/alert.tsx` | Shared inline status alert. |
| `components/ui/toast.tsx` | Presentational toast item with accessible live announcement. |

Do not create ten separate color/typography/spacing/component documents unless a later maintenance need proves that a split is beneficial. One source of truth prevents token drift.

### Documentation reconciliation status

- `README.md`: links to the consolidated `docs/design/README.md` index.
- `FRONTEND-ARCHITECTURE.md`: links visual token ownership and the implementation guide while retaining component/rendering boundaries.
- `design/ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md`: points to the canonical visual token owner; accessibility criteria remain here.
- `IMPLEMENTATION-ROADMAP.md`: records the future design-system foundation and acceptance gate under M0.
- `LOCALIZATION-AND-I18N.md`: typography/font ownership and script-coverage verification now cross-reference the canonical design system.
- `UI-ROUTES-AND-NAVIGATION.md`: visual shell ownership and responsive shell contracts now cross-reference the canonical design system.

### Source files implemented in the scoped status slice

- `app/globals.css`: light/dark status variables and Tailwind CSS v4 semantic role mappings.
- `lib/status.ts`: shared domain-to-semantic mapping and tone-class resolution.

### Source files reserved for later implementation

- `app/globals.css`: remaining brand/neutral/typography/spacing/theme tokens may be added in place; do not create a second global stylesheet.
- `app/layout.tsx`: root font loading, document language/metadata and the single approved theme bootstrap/provider integration.
- `app/page.tsx`: replace the Create Next App starter only when an actual screen/design scope is approved.
- `public/` or the approved asset location: only licensed/approved brand and font assets, if a local-asset strategy is selected.
- Shared UI/provider/component files: create only after the design specification and existing folder-ownership rules have been reconciled.

The scoped status slice adds only the four shared presentation primitives listed above. No theme provider, font asset, dependency, product UI page or unrelated component was created.

---

## 9. Recommended sequence

| Phase | Deliverable | Gate |
|---|---|---|
| 1 — Repository audit | This report | Complete |
| 2 — Canonical design specification | `design/DESIGN-SYSTEM.md` using the supplied exact brand values and documented open decisions | Review design tokens, theme, fonts and accessibility pairings |
| 3 — Documentation reconciliation | Update frontend/accessibility/localization/roadmap/README references | Cross-document consistency review |
| 4 — Styling foundation | Global CSS, Tailwind v4 token mapping, theme bootstrap and font loading | Requires explicit implementation authorization |
| 5 — Shared components | Accessible primitives and component states | Requires approved component contracts and tests |
| 6 — Operational patterns | Dashboard, forms, financial states, notifications, tables and responsive shells | Feature-level design/acceptance review |
| 7 — Quality verification | Build, lint, visual, accessibility, responsive and reduced-motion evidence | No completion claim without actual results |

---

## 10. Audit conclusion

The supplied visual direction is a coherent input for a reusable design system and is compatible with the repository's existing Next.js App Router and Tailwind CSS v4 baseline. The current app is still the default starter, so there are no existing Nestora status components to integrate. The scoped change preserves the root layout, the existing prefers-color-scheme selector, and the installed Tailwind CSS v4 setup.

The visual specification expansion and cross-document reconciliation remain the canonical source of truth. The scoped dark semantic status values, Tailwind role mappings and typed status-to-semantic mapping are implemented. No reusable status components exist, so badge/alert/toast/table/form/chart rendering could not be exercised. The supplied dark borders remain decorative because they do not meet 3:1 non-text contrast. Remaining gates include actual rendered contrast checks, package versions, brand assets, chart-library choice and the theme bootstrap interaction with Next.js Cache Components. Font metadata and OFL terms are checked, but source revision/checksum capture and runtime integration verification remain outstanding until the font assets are acquired. The file-by-file plan is `design/DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md`.

**Implementation remains on hold.** Do not change `app/`, `public/`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, dependencies, migrations or infrastructure until the user explicitly ends the documentation-only phase.
