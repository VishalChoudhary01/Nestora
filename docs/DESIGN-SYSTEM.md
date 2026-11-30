# Nestora — Design System

**Version:** 1.0  
**Status:** Canonical visual design specification; implementation not started  
**Brand direction:** Architectural Ink & Brass  
**Applies to:** Public rental marketplace, owner workspace, staff workspace, tenant portal and future native client  
**Web baseline:** Next.js App Router · TypeScript strict target · Tailwind CSS v4  
**Primary font:** Manrope  
**Accessibility target:** WCAG 2.2 Level AA engineering baseline  
**Related source of truth:** PRD.md, FRONTEND-ARCHITECTURE.md, FRONTEND-STATE-MANAGEMENT.md, UI-ROUTES-AND-NAVIGATION.md, LOCALIZATION-AND-I18N.md, ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md, FOLDER-STRUCTURE.md, IMPLEMENTATION-ROADMAP.md

> This document is the canonical owner of Nestora's visual identity, design tokens, component appearance, interaction states and presentation rules. It is a specification, not evidence that the design has been implemented. It does not replace product/business rules, authorization, API contracts, data models or frontend architecture. Implementation remains gated until the documentation-only phase is explicitly closed.

---

## 1. Purpose and authority

Nestora must present one coherent product across its four primary web experiences. Components may vary by task and security context, but color, typography, geometry, interaction feedback and accessibility behavior must come from one governed system.

This document defines:
1. Brand identity and visual principles.
2. Primitive and semantic color tokens.
3. Approved gradients and their safe usage.
4. Typography and script fallback.
5. Spacing, layout, radius, borders and elevation.
6. Light, dark and system theme behavior.
7. Tailwind CSS v4 token integration.
8. Shared component appearance and states.
9. Forms, dashboards, tables and notification feedback.
10. Responsive behavior for desktop, tablet and mobile.
11. Motion, icon and accessibility policies.
12. Design governance and implementation acceptance.

### 1.1 Source-of-truth boundaries

| Concern | Canonical owner |
|---|---|
| Product intent, roles, workflows and feature scope | PRD.md |
| Business invariants and domain ownership | BUSINESS-RULES.md |
| State transitions and valid lifecycle states | STATE-MACHINES.md |
| API paths, permissions and request/response contracts | API-ROUTES.md, API-CONTRACTS.md, ROLE-PERMISSIONS-MATRIX.md |
| Component boundaries, rendering, data loading and server/client decisions | FRONTEND-ARCHITECTURE.md |
| Client/server/URL/form state ownership | FRONTEND-STATE-MANAGEMENT.md |
| URL, screen and navigation inventory | UI-ROUTES-AND-NAVIGATION.md |
| Brand values, design tokens, visual component rules and interaction appearance | **DESIGN-SYSTEM.md** |
| Keyboard, screen reader, focus, contrast, reflow and accessibility evidence | ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md |
| Locale selection, translations and localized formatting | LOCALIZATION-AND-I18N.md |
| Physical repository and folder ownership | FOLDER-STRUCTURE.md |
| Delivery sequence and milestone acceptance | IMPLEMENTATION-ROADMAP.md |

If a visual rule conflicts with a business, security or accessibility requirement, do not weaken the higher-order requirement. Record the exact conflict, affected token or component and reviewed resolution. Do not silently change approved brand values.

### 1.2 Status language

Use these terms accurately:
- **Specified:** a visual rule or token is documented here.
- **Proposed:** a value or behavior is awaiting review/approval.
- **Implemented:** actual application files contain the behavior.
- **Verified:** implementation has passed the required rendered, responsive and accessibility checks.
- **Not implemented:** documentation exists but no runtime behavior is present.

A token table, CSS example, mockup or passing static check does not prove that the application implements the design system.

---

## 2. Brand foundation

### 2.1 Brand name and direction

**Brand:** Nestora  
**Direction:** Architectural Ink & Brass

The name is a development name and may change. Avoid hardcoding the product name throughout reusable components; centralize brand-facing labels and metadata.

### 2.2 Brand personality

The interface should feel balanced and warm, premium without ornamentation, modern and professional, calm and trustworthy, operationally clear rather than promotional, and consistent across public and authenticated experiences.

### 2.3 Brand principles

1. **Trust through predictability:** controls behave consistently and communicate the real system state.
2. **Clarity through hierarchy:** visual weight reflects importance, not decoration.
3. **Connection:** properties, inventory, tenants and finances feel like related parts of one product.
4. **Control:** actions, permissions and consequences are understandable.
5. **Warmth:** brass and warm neutrals soften the interface without reducing professionalism.
6. **Consistency:** all routes and roles use the same tokens even when their layouts differ.

### 2.4 Color restrictions

Do not introduce green, purple, violet, pink or arbitrary trendy palettes as brand colors or decorative gradient stops.

The approved semantic success color is blue/cyan, not conventional green. This is an explicit semantic exception and must not be replaced with green.

---

## 3. Design token architecture

Use three distinct layers:

1. **Primitive tokens:** raw approved values such as `--navy-700` or `--brass-300`.
2. **Semantic tokens:** purpose-based values such as `--ds-color-canvas`, `--ds-color-text-primary` and `--ds-color-action-primary`.
3. **Component tokens:** only where a stable component-specific requirement cannot be expressed through semantic tokens, such as button height or dialog radius.

Do not make components depend directly on arbitrary palette values when a semantic token exists.

### 3.1 Naming conventions

- Primitive color: `--navy-700`, `--brass-300`.
- Semantic color: `--ds-color-canvas`, `--ds-color-text-primary`.
- Gradient: `--ds-gradient-brand`.
- Typography: `--ds-font-sans`, `--ds-font-weight-semibold`.
- Spacing: `--ds-space-4`.
- Geometry: `--ds-radius-card`.
- Elevation: `--ds-shadow-md`.
- Motion: `--ds-duration-normal`, `--ds-ease-standard`.

The `--ds-` prefix distinguishes Nestora design tokens from browser, framework and third-party variables.

### 3.2 Token governance

- The values in Sections 4–11 are the source of truth.
- Do not copy raw HEX values into individual feature components.
- A new token requires a named purpose and an approved use.
- Do not create near-duplicate tokens for one-off visual preferences.
- Do not change a primitive value to solve one component's contrast problem; use an accessible semantic pairing or component treatment.
- Keep component tokens limited and document their owner.

---

## 4. Approved brand color system

Preserve every value below exactly. These are approved brand primitives, not suggestions.

### 4.1 Architectural Navy — primary brand

~~~~css
--navy-50:  #F1F5F9;
--navy-100: #E2EAF2;
--navy-200: #C7D5E3;
--navy-300: #A4B9CE;
--navy-400: #7894B1;
--navy-500: #567493;
--navy-600: #3C5A78;
--navy-700: #263B52;
--navy-800: #1E3044;
--navy-900: #172638;
--navy-950: #101B29;
~~~~

**Primary brand value:** `#263B52`

Use navy for primary navigation and brand surfaces, primary actions, active navigation indicators, important headings and selected UI elements, and primary chart series.

Do not make every surface navy. Use neutral surfaces for the majority of operational content.

### 4.2 Antique Brass — secondary accent

~~~~css
--brass-50:  #FBF6EC;
--brass-100: #F2E7D1;
--brass-200: #E8D2A8;
--brass-300: #DAB878;
--brass-400: #C99C54;
--brass-500: #B27A35;
--brass-600: #8A5A18;
--brass-700: #6E4616;
--brass-800: #523411;
--brass-900: #39240B;
~~~~

**Principal accent:** `#DAB878`

Use brass for selected highlights and restrained brand details, special information and carefully chosen secondary actions, promotional emphasis that does not resemble a financial success state, and selected decorative details.

Brass must have a balanced presence. Do not turn every button, badge or card into a brass surface.

**Accessible text rules:**
- Do not put white text on `#DAB878`.
- Use `#80531B` for brass-accent text on light surfaces.
- Use `#172638` for text on a solid `#DAB878` button.
- Do not use `#DAB878` by itself as small text or a meaningful icon on white; use the approved darker brass text value.

### 4.3 Light neutral palette

~~~~css
--neutral-white: #FFFFFF;
--neutral-canvas: #F7F5F0;
--neutral-muted: #F0EEE8;
--neutral-selected: #EAF0F5;

--neutral-text: #252A31;
--neutral-secondary: #56616E;
--neutral-muted-text: #66717D;
~~~~

Usage:
- White is the primary raised content surface.
- Canvas is the application/page background.
- Muted is for low-emphasis sections and grouping.
- Selected is for selected rows, tabs and navigation surfaces.
- Primary, secondary and muted text values must be applied through their semantic roles, not chosen ad hoc per screen.

### 4.4 Dark neutral palette

~~~~css
--neutral-dark: #111923;
--neutral-dark-surface: #182332;
--neutral-dark-elevated: #202E3D;
--neutral-dark-selected: #29394C;

--neutral-dark-text: #F2F0EA;
--neutral-dark-secondary: #C5CCD5;
--neutral-dark-muted: #9FAAB8;
~~~~

Dark mode is a designed surface hierarchy, not a mechanical inversion. Use the darker canvas for the page, dark surface for primary content, elevated surface for overlays/raised content and selected surface for current navigation/selection.

### 4.5 Semantic status colors — light theme

~~~~css
--color-success: #075B70;
--color-success-bg: #E6F3F6;

--color-warning: #8B570A;
--color-warning-bg: #FFF2D9;

--color-danger: #B42318;
--color-danger-bg: #FEECEB;

--color-info: #245B8E;
--color-info-bg: #EAF2FA;

--color-neutral: #475569;
--color-neutral-bg: #EEF1F4;
~~~~

Every semantic state needs a foreground color, background color, border treatment, dark-theme equivalent, optional icon treatment and clear written label.

Never communicate a state through color alone.

### 4.6 Semantic status colors — dark theme

The supplied brand brief requires dark-mode equivalents but does not define exact dark status foreground, background and border values.

**Status: unresolved; do not invent or implement values yet.**

The design-system implementation review must propose and measure dark-mode pairs for success, warning, danger, information and neutral states against the approved dark surfaces. Preserve semantic meaning and prohibited-color restrictions. Record the foreground/background/border combination and contrast result before approving a value.

### 4.7 Semantic token mapping

| Semantic token | Light value | Dark value |
|---|---|---|
| Canvas | `#F7F5F0` | `#111923` |
| Surface | `#FFFFFF` | `#182332` |
| Surface muted | `#F0EEE8` | `#202E3D` |
| Surface selected | `#EAF0F5` | `#29394C` |
| Text primary | `#252A31` | `#F2F0EA` |
| Text secondary | `#56616E` | `#C5CCD5` |
| Text muted | `#66717D` | `#9FAAB8` |
| Action primary | `#263B52` | `#D7E2ED` |
| Action primary hover | `#1E3044` | `#E2EAF2` |
| Action primary active | `#172638` | `#C7D5E3` |
| Text on primary action | `#FFFFFF` | `#172638` |
| Accent | `#DAB878` | `#DAB878` |
| Accent text | `#80531B` | `#DAB878` |
| Border subtle | `#D7DDE3` | `#334355` |
| Border strong | `#727D88` | `#718094` |

Semantic status tokens are intentionally not listed in this table because their dark equivalents remain unresolved.

---

## 5. Gradient system

Gradients are part of the approved brand identity but must be intentional and controlled. They are not replacements for semantic colors or neutral content surfaces.

### 5.1 Primary brand gradient

~~~~css
--gradient-brand:
  linear-gradient(
    135deg,
    #101B29 0%,
    #263B52 55%,
    #3C5A78 100%
  );
~~~~

Use for marketing hero sections, brand banners, selected onboarding sections and important visual presentations.

White text may be used only after validating the full rendered gradient area and any overlays. The supplied navy stops are sufficiently dark for white text in the static stop comparison, but images, transparency and other overlays still require testing.

### 5.2 Brass gradient

~~~~css
--gradient-brass:
  linear-gradient(
    135deg,
    #8A5A18 0%,
    #B27A35 55%,
    #DAB878 100%
  );
~~~~

Use for special promotional highlights, brand illustrations and selected decorative treatments.

Do not place regular text directly on this gradient. Its stops do not provide one consistent high-contrast text color across the full gradient. Put text in a solid approved surface or a validated opaque overlay.

### 5.3 Ambient radial gradient

~~~~css
--gradient-ambient:
  radial-gradient(
    ellipse at 80% 0%,
    rgba(86, 116, 147, .30),
    transparent 55%
  );
~~~~

Use for marketing hero backgrounds, login and onboarding atmosphere, and large empty-state backgrounds. Treat as decorative background treatment. It must not reduce text or control contrast.

### 5.4 Warm radial gradient

~~~~css
--gradient-warm-glow:
  radial-gradient(
    circle at center,
    rgba(218, 184, 120, .22),
    transparent 65%
  );
~~~~

Use for decorative brand backgrounds, subtle atmospheric highlights and selected hero compositions. Do not use it as a status indicator or as the only distinction between information states.

### 5.5 Conic gradients

Conic gradients are reserved primarily for circular progress, occupancy visualization, donut analytics and brand illustrations. Do not use conic gradients as arbitrary page backgrounds.

### 5.6 Gradient governance

- Use only approved brand colors.
- No green, purple, violet or pink gradient stops.
- No random multicolor gradients.
- Do not apply gradients to every card.
- Do not make every button gradient-based.
- Avoid excessive blur, glow and glass effects.
- Validate contrast across the rendered region, not only at the first and last stop.
- Maintain gradients as separate tokens; do not replace solid semantic colors with gradients.

---

## 6. Typography system

### 6.1 Font family

**Primary font:** Manrope  
**Devanagari fallback:** Noto Sans Devanagari

~~~~css
--font-sans:
  "Manrope",
  "Noto Sans Devanagari",
  ui-sans-serif,
  system-ui,
  sans-serif;
~~~~

Use the existing Next.js font-loading architecture where sound. The current repository loads Geist/Geist Mono; Manrope is not yet configured. Before replacing the starter fonts:
- Verify font licensing and allowed distribution.
- Verify the selected files or source are suitable for production builds.
- Verify required weight files and subsets.
- Verify Devanagari glyph coverage and fallback behavior.
- Prefer self-hosted local assets when licensed files are available; otherwise document the approved Next.js font-loading approach.
- Avoid loading multiple competing sans-serif families.

### 6.2 Root typography

~~~~css
font-family: var(--font-sans);
font-weight: 400;
font-synthesis: none;
~~~~

### 6.3 Approved weights

~~~~css
--font-weight-regular: 400;
--font-weight-medium: 500;
--font-weight-semibold: 600;
--font-weight-bold: 700;
~~~~

Do not use arbitrary weights or synthetic bolding. The font assets must actually provide the approved weights or a documented variable-font range.

### 6.4 Typography scale

| Token | Size | Line height | Weight |
|---|---:|---:|---:|
| Display | 40px | 48px | 700 |
| H1 | 32px | 40px | 700 |
| H2 | 28px | 36px | 700 |
| H3 | 24px | 32px | 600 |
| H4 | 20px | 28px | 600 |
| H5 | 18px | 26px | 600 |
| Body large | 16px | 26px | 400 |
| Body | 15px | 24px | 400 |
| Body small | 14px | 20px | 400 |
| Label | 13px | 18px | 600 |
| Caption | 12px | 16px | 500 |

### 6.5 Typography behavior

Use tabular numerals for currency, invoice numbers, transaction identifiers, dates, financial tables and statistical dashboard values.

Use appropriate Hindi/Devanagari fallback support. Test long translated labels, Hindi text, mixed Latin/Devanagari content, property names and large financial values. Do not assume the Latin font's metrics will produce a suitable Devanagari layout.

---

## 7. Spacing system

Use a consistent 4px base spacing system.

~~~~css
--space-1: 4px;
--space-2: 8px;
--space-3: 12px;
--space-4: 16px;
--space-5: 20px;
--space-6: 24px;
--space-8: 32px;
--space-10: 40px;
--space-12: 48px;
--space-16: 64px;
--space-20: 80px;
--space-24: 96px;
~~~~

### 7.1 Usage guidance

| Context | Spacing |
|---|---:|
| Inline icon and text | 8px |
| Compact form groups | 12px |
| Standard form fields | 16px |
| Card content | 16–24px |
| Dashboard widget gaps | 16–24px |
| Major section separation | 32–48px |
| Marketing section separation | 64–96px |

Do not introduce arbitrary spacing without a documented reason. Use responsive spacing tokens/patterns rather than independently styling every screen.

---

## 8. Border radius and geometry

~~~~css
--radius-sm: 4px;
--radius-control: 8px;
--radius-card: 12px;
--radius-lg: 16px;
--radius-pill: 999px;
~~~~

Usage:
- Small indicators: 4px.
- Inputs and buttons: 8px.
- Cards: 12px.
- Dialogs and larger containers: 16px.
- Pills: fully rounded.

Avoid excessively rounded interfaces. Nestora should feel structured and professional, not playful. Do not introduce one-off radius values such as 13px for an isolated component.

---

## 9. Elevation and borders

### 9.1 Shadows

~~~~css
--shadow-none: none;

--shadow-sm:
  0 1px 2px rgba(23, 38, 56, .06);

--shadow-md:
  0 8px 24px rgba(23, 38, 56, .10);

--shadow-lg:
  0 20px 48px rgba(23, 38, 56, .16);
~~~~

### 9.2 Borders

~~~~css
--border-subtle-light: #D7DDE3;
--border-strong-light: #727D88;

--border-subtle-dark: #334355;
--border-strong-dark: #718094;
~~~~

Use borders and surface differences as the primary separation method. Apply shadows only when an element genuinely requires elevation. Do not put every component inside another bordered card.

---

## 10. Light and dark theme architecture

Both themes are mandatory. Dark mode must not be a simple color inversion.

### 10.1 Light theme tokens

~~~~css
--color-canvas: #F7F5F0;
--color-surface: #FFFFFF;
--color-surface-muted: #F0EEE8;
--color-surface-selected: #EAF0F5;

--color-text-primary: #252A31;
--color-text-secondary: #56616E;
--color-text-muted: #66717D;

--color-action-primary: #263B52;
--color-action-primary-hover: #1E3044;
--color-action-primary-active: #172638;
--color-action-on-primary: #FFFFFF;

--color-accent: #DAB878;
--color-accent-text: #80531B;

--color-border: #D7DDE3;
--color-border-strong: #727D88;
~~~~

### 10.2 Dark theme tokens

~~~~css
--color-canvas: #111923;
--color-surface: #182332;
--color-surface-muted: #202E3D;
--color-surface-selected: #29394C;

--color-text-primary: #F2F0EA;
--color-text-secondary: #C5CCD5;
--color-text-muted: #9FAAB8;

--color-action-primary: #D7E2ED;
--color-action-primary-hover: #E2EAF2;
--color-action-primary-active: #C7D5E3;
--color-action-on-primary: #172638;

--color-accent: #DAB878;
--color-accent-text: #DAB878;

--color-border: #334355;
--color-border-strong: #718094;
~~~~

Dark semantic status colors remain open as specified in Section 4.6.

### 10.3 Theme selection decision

The repository audit found no existing theme provider, explicit theme selector or persisted preference. The initial design-system baseline is therefore:

- One theme controller at the application root; never add a second theme provider.
- Three preference values: `system`, `light`, `dark`; default preference is `system`.
- Store the browser preference in one same-origin cookie named `nestora_theme`, with values limited to those three values. The cookie is a non-sensitive UI preference, not authentication state.
- For explicit `light` or `dark`, the root HTML element uses the matching `data-theme` attribute. For `system`, leave an explicit theme override unset so CSS can resolve `prefers-color-scheme` before client hydration.
- The preference value is known to the root theme controller at startup. The exact pre-paint bootstrap mechanism (server cookie read versus a narrowly scoped, CSP-compatible early bootstrap) must be validated against the repository's Next.js `cacheComponents: true` setup before implementation; do not blindly read the cookie in the root layout.
- The root theme controller updates the attribute immediately when the user changes the preference and persists the preference cookie. Do not store a second divergent theme value in local component state.
- Use a one-year persistence period, `Path=/`, `SameSite=Lax` and `Secure` in production. The cookie is not HttpOnly because the user-facing theme control must update it; it must contain no sensitive data.
- Logout does not clear the visual preference. It is browser-level presentation preference, not private account data.
- Cross-device account-level theme synchronization is not included in this baseline. Adding an account preference requires a separate product/data decision and must not create competing browser and server sources of truth.

This is a documented design decision, not a claim that the cookie or controller exists. If implementation later selects a third-party theme provider, it must replace the single root controller rather than operate alongside it and must be reconciled through an ADR.

### 10.4 Theme implementation requirements

1. Preserve the single root theme owner.
2. Prevent an initial incorrect-theme flash.
3. Avoid hydration mismatches.
4. Support system preference and explicit light/dark overrides.
5. Ensure charts, dropdowns, dialogs, tables, forms, notifications and focus indicators work in both themes.
6. Test system preference changes while the app is open.
7. Do not hardcode light-theme colors into reusable components.
8. Do not use a global CSS inversion filter.

---

## 11. Tailwind CSS v4 token architecture

Tailwind utility classes must consume the approved design tokens. CSS variables are the authoritative value source.

The repository already uses Tailwind CSS v4 and CSS-first integration. Keep that approach; do not add a legacy JavaScript configuration solely for theme colors.

### 11.1 Semantic token registration pattern

The future global stylesheet should define primitive/semantic CSS variables and expose semantic utility names through Tailwind v4's CSS-first theme registration. Use `@theme inline` where a Tailwind theme name should resolve to a runtime semantic variable.

Illustrative mapping:

~~~~css
@theme inline {
  --color-canvas: var(--ds-color-canvas);
  --color-surface: var(--ds-color-surface);
  --color-surface-muted: var(--ds-color-surface-muted);
  --color-surface-selected: var(--ds-color-surface-selected);

  --color-primary: var(--ds-color-text-primary);
  --color-secondary: var(--ds-color-text-secondary);
  --color-muted: var(--ds-color-text-muted);

  --color-action-primary: var(--ds-color-action-primary);
  --color-on-primary: var(--ds-color-action-on-primary);

  --color-accent: var(--ds-color-accent);
  --color-accent-text: var(--ds-color-accent-text);

  --color-border: var(--ds-color-border);
  --color-border-strong: var(--ds-color-border-strong);

  --font-sans: var(--ds-font-sans);
}
~~~~

This example describes the token mapping only. It is not a request to edit the stylesheet in this documentation phase. Avoid self-referential theme variable declarations: primitive/semantic source variables use the `--ds-` namespace and Tailwind exposes the public utility namespace.

### 11.2 Required semantic utility concepts

**Color and surface**
- `bg-canvas`
- `bg-surface`
- `bg-surface-muted`
- `bg-surface-selected`
- `text-primary`
- `text-secondary`
- `text-muted`
- `bg-action-primary`
- `text-on-primary`
- `bg-accent` for the brass accent surface; `text-accent-foreground` for readable accent text.
- `border-default`
- `border-strong`
- `bg-success-bg`, `text-success` and the approved success border token.
- `bg-warning-bg`, `text-warning` and the approved warning border token.
- `bg-danger-bg`, `text-danger` and the approved danger border token.
- `bg-info-bg`, `text-info` and the approved information border token.
- `bg-neutral-bg`, `text-neutral` and the approved neutral border token.

Tailwind's color utilities share one named color token across background, text and border variants. A foreground and pale status background must therefore use different token names (for example `text-success` plus `bg-success-bg`); do not map both to one `--color-success` and expect them to differ by utility.

**Typography**
- `font-sans`
- `font-regular`
- `font-medium`
- `font-semibold`
- `font-bold`
- `text-display`
- `text-h1`
- `text-h2`
- `text-h3`
- `text-body`
- `text-body-sm`
- `text-label`
- `text-caption`

**Geometry**
- `rounded-control`
- `rounded-card`
- `rounded-dialog`
- `rounded-pill`

Spacing utilities must reuse the approved 4px scale. Semantic class names should be stable and independent of whichever primitive palette is used in a theme.

### 11.3 Prohibited styling patterns

Do not scatter arbitrary values through JSX:

~~~~tsx
<div className="bg-[#263B52]" />
<div className="text-[#56616E]" />
<div className="rounded-[13px]" />
<div className="mt-[23px]" />
~~~~

Prefer semantic tokens. A justified one-off value requires documentation and review rather than silently bypassing the system.

---

## 12. Global CSS responsibilities

Maintain one authoritative global stylesheet at the existing path, `app/globals.css`, unless a future architecture decision explicitly changes the app entry structure.

The global stylesheet owns:
1. Tailwind import and existing framework integration.
2. Font variable integration.
3. Primitive design tokens.
4. Semantic light-theme tokens.
5. Semantic dark-theme tokens.
6. Gradient tokens.
7. Spacing and geometry tokens.
8. Elevation and border tokens.
9. Motion tokens.
10. Global box sizing.
11. Root font and body defaults.
12. Focus-visible behavior.
13. Reduced-motion support.
14. Minimal global element defaults.

Do not put page-specific or feature-specific styles in global CSS. Do not create a second global stylesheet. Do not use broad selectors that unexpectedly override component styles.

---

## 13. Responsive design system

Responsive behavior must be designed, not achieved by indiscriminately applying `flex-wrap`.

### 13.1 Breakpoints

~~~~css
--breakpoint-sm: 640px;
--breakpoint-md: 768px;
--breakpoint-lg: 1024px;
--breakpoint-xl: 1280px;
--breakpoint-2xl: 1536px;
~~~~

Use the existing framework conventions and validate actual content at boundary widths. Do not define competing breakpoint systems inside features.

### 13.2 Desktop baseline

- Persistent navigation where the workflow benefits from it.
- Sidebar width: 248px.
- Collapsed sidebar: 76px.
- Header: 64px.
- Main content gutter: 32px.
- Dashboard grid: 12 columns.
- Standard widget gap: 24px.
- Content should use a reasonable maximum width.
- Data-dense operational work must remain scannable.

### 13.3 Tablet baseline

- Adapt sidebar/navigation intentionally.
- Reduce dashboard columns.
- Preserve table readability.
- Do not force desktop-sized controls into narrow spaces.
- Reorganize complex forms into appropriate columns.
- Preserve visible page context and action hierarchy.

### 13.4 Mobile baseline

- One-column content by default.
- Compact navigation or an accessible mobile navigation drawer.
- Full-width primary actions only when the workflow calls for them.
- Keep secondary actions compact.
- Use horizontal scrolling for genuinely tabular content where appropriate.
- Preserve financial amount readability.
- Keep dialogs within viewport boundaries.
- Maintain accessible touch targets.

### 13.5 Prevent unintended button stretching

Do not blindly apply `w-full` to every button. A button wrapping onto another line must not unexpectedly stretch across its parent.

For intrinsic-width action groups, preserve button sizing with the equivalent of:
- `w-fit`
- `shrink-0`
- content-aware gaps
- `min-w-0` on text containers

For an action group that is deliberately full width on mobile, define that breakpoint behavior explicitly, then return to intrinsic sizing when appropriate. Avoid `flex-1` unless equal-width actions are intended.

Additional requirements:
- Use `minmax(0, 1fr)` in responsive grid tracks.
- Use `max-w-full` where content must not exceed its container.
- Use horizontal overflow for wide tables only where appropriate.
- Do not force navigation labels to wrap awkwardly.
- Do not solve every mobile issue with `flex-wrap`.
- Do not change button dimensions at each breakpoint without a reason.
- Test long labels, Hindi text, long property names and large currency values.

---

## 14. Operational dashboard design

Nestora is primarily a rental property operating platform. Authenticated dashboards must optimize information clarity and daily task completion; they are not marketing pages.

### 14.1 Recommended hierarchy

1. Page title and contextual description.
2. Relevant primary action.
3. Key operational metrics.
4. Relevant analytical visualizations.
5. Actionable data tables.
6. Pending tasks and notifications.
7. Recent activity.

Not every dashboard needs every section. Include content according to the current role, capability and task.

### 14.2 Dashboard card rules

Cards should:
- Use consistent geometry.
- Use neutral surfaces by default.
- Use semantic typography.
- Avoid unnecessary gradients.
- Use clear headings.
- Distinguish primary values from supporting information.
- Have predictable responsive behavior.

Financial summary cards must not use random colors to distinguish metrics. Use approved navy, brass and semantic colors according to their meaning.

### 14.3 Dashboard density

Maintain balanced density:
- Enough information to work efficiently.
- Enough whitespace to scan comfortably.
- Avoid excessive large empty cards.
- Avoid excessive padding around small data values.
- Do not make every table row unnecessarily tall.

---

## 15. Forms and input system

Forms support property creation, unit management, tenant onboarding, rental applications, agreements, invoice generation, payment recording, deposits, expenses, maintenance requests, invitations and organization settings.

Business validation must never live only in the browser. Visual validation communicates errors; server-side contracts and domain rules remain authoritative.

### 15.1 Control dimensions

- Standard input height: 44px.
- Compact control: 36px only where density and context justify it.
- Label, description, control, validation message and required indicator use consistent spacing and hierarchy.

### 15.2 Every field supports

1. Label.
2. Optional required indicator.
3. Input/control.
4. Supporting description.
5. Validation message.
6. Visible focus state.
7. Disabled and read-only distinction.
8. Loading state for asynchronous options.

Errors must not unexpectedly shift the entire form or create confusing layout changes. Reserve space where a stable layout is necessary; do not reserve large blank areas indiscriminately.

### 15.3 Form layout

- Single-column for straightforward workflows.
- Two-column layouts for related desktop fields.
- Single-column on mobile unless a small related field pair benefits from remaining together.
- Clearly grouped sections for long forms.
- Sticky action bars only where they improve the workflow.

### 15.4 Financial form requirements

Payment forms clearly distinguish amount, payment date, payment method, payment reference, collection source, related invoice, supporting notes and receipt details.

Cash, bank transfer, owner-collected UPI and online provider payments must retain their true source and supporting details. A financial action must not look successful before server confirmation. Unknown payment outcomes must have a distinct visual state.

---

## 16. Button system

### 16.1 Variants

- Primary.
- Secondary.
- Outline.
- Ghost.
- Accent.
- Destructive.
- Link.

### 16.2 Sizes

| Size | Height |
|---|---:|
| Small | 36px |
| Medium | 40px |
| Large | 44px |
| Icon-only | 36px or 44px interaction target |

### 16.3 Interaction states

Every button supports default, hover, focus-visible, active, disabled and loading states.

Rules:
- Consistent height within a size variant.
- Consistent horizontal padding.
- Consistent icon spacing.
- No unexpected stretching.
- No wrapping that changes intended control geometry.
- No arbitrary gradient buttons.
- No fake disabled states.
- Prevent duplicate submission where applicable.
- Icon-only actions require accessible names.
- Destructive actions require clear labels and confirmation appropriate to their impact.

---

## 17. Notification and feedback system

UI feedback and durable business notifications are different systems.

### 17.1 UI feedback surfaces

The visual system covers toast notifications, inline alerts, form validation, confirmation dialogs, notification center, payment status feedback, maintenance updates and background-operation feedback.

A durable notification must use the notification backend/API defined in NOTIFICATIONS.md. A toast is transient UI feedback and is not a substitute for durable business notification state.

### 17.2 Toast categories

**Success examples**
- Payment recorded after authoritative confirmation.
- Property created after the server response.
- Agreement saved after persistence succeeds.

**Warning examples**
- Payment pending.
- Agreement nearing expiry.
- Action requires attention.

**Error examples**
- Payment failed with verified outcome.
- Unable to save changes.
- Permission denied.

**Information examples**
- Invoice generated.
- New application received.
- Background operation started.

### 17.3 Notification content hierarchy

Every notification should have a semantic icon, clear title, useful description, appropriate status treatment, optional action and dismiss behavior where appropriate.

Do not show success before server confirmation. For asynchronous operations distinguish processing, confirmed, failed and unknown/unverified states. Do not visually represent an unknown payment state as success or definitive failure.

Do not use color alone to communicate feedback. Respect reduced motion and screen-reader announcements.

---

## 18. Tables and data-dense interfaces

Tables are central to property operations and finance.

Use clear column headings, consistent row heights, right-aligned numerical values, tabular numerals, clear status indicators with text labels, appropriate empty states, loading skeletons, pagination, filtering, sorting and responsive overflow handling.

Do not turn every desktop table into unrelated cards on mobile. Choose intentionally among horizontal scrolling, prioritized columns, compact rows or dedicated detail views. Never hide essential financial information without an alternative.

---

## 19. Modals, drawers and popovers

Use a consistent overlay system.

- Modal radius: 16px.
- Dropdown/popover radius: 8–12px.
- Appropriate backdrop.
- Proper focus trapping.
- Escape-key behavior where appropriate.
- Focus restoration.
- Scroll management.
- Viewport-aware positioning.
- Responsive width.
- Clear action hierarchy.

On mobile, dialogs must not overflow the viewport. Use full-screen or bottom-sheet patterns only when they genuinely improve the workflow. Focus entry, containment and return behavior are governed by ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md.

---

## 20. Icon system

**Design-level selection:** Lucide icons are the single default interface icon family.

The repository currently has no icon package installed. This is a future implementation choice, not a dependency change in this documentation phase.

Rules:
- Prefer consistent outline icons.
- Default stroke width: 1.75px; allow 2px where small-size clarity requires it.
- Standard sizes: 16px, 18px, 20px and 24px.
- Do not mix multiple icon libraries on the same interface.
- Use official brand assets for third-party logos rather than approximating company marks with generic icons.
- Icon-only controls require accessible names and appropriate interaction targets.
- Decorative icons are hidden from assistive technology when adjacent text already supplies the meaning.
- Do not use icons as the only indicator of payment, legal or workflow state.

Exact package version and asset policy are pinned during implementation; no icon dependency is added now.

---

## 21. Motion and animation system

Motion supports understanding and feedback. It is never decorative without purpose.

### 21.1 Durations

~~~~css
--duration-fast: 120ms;
--duration-normal: 180ms;
--duration-slow: 240ms;
--duration-emphasis: 320ms;
~~~~

### 21.2 Easing

~~~~css
--ease-standard: cubic-bezier(.2, 0, 0, 1);
--ease-enter: cubic-bezier(0, 0, .2, 1);
--ease-exit: cubic-bezier(.4, 0, 1, 1);
~~~~

### 21.3 Interaction timing

| Interaction | Duration |
|---|---:|
| Button feedback | 100–120ms |
| Hover transition | 120–150ms |
| Tooltip | 150ms |
| Dropdown | 160ms |
| Modal | 200ms |
| Drawer | 240ms |
| Tab indicator | 180ms |
| Chart reveal | 250–320ms |

### 21.4 Motion ownership decision

- Use CSS transitions for simple hover, focus, color, opacity and small transform feedback.
- Use the Motion for React library (`motion/react`) only for meaningful orchestrated UI transitions that cannot be expressed cleanly with CSS.
- Do not introduce GSAP or another animation framework without a separate accepted architectural decision.
- The repository currently does not declare a motion library. The Motion dependency is not installed by this document and must be version-pinned only in a later authorized implementation change.

### 21.5 Appropriate motion

Use motion for state transitions, dropdowns, dialogs, drawers, tabs, navigation transitions, loading indicators, chart appearance and meaningful feedback.

Avoid bouncing dashboard cards, continuous decorative animation, excessive parallax, unnecessary 3D transformations, long transitions on financial actions, animations that block user interaction, motion that obscures important state changes, and auto-rotation or movement that disrupts reading.

Respect `prefers-reduced-motion`. Reduced motion must remove, minimize or replace nonessential movement; it must never remove the state information itself.

---

## 22. Charts and data visualization

### 22.1 Light chart series

~~~~css
--chart-1: #263B52;
--chart-2: #8A5A18;
--chart-3: #075B70;
--chart-4: #245B8E;
--chart-5: #A45138;
~~~~

### 22.2 Dark chart series

~~~~css
--chart-1: #C7D5E3;
--chart-2: #DAB878;
--chart-3: #8BD5E7;
--chart-4: #AFC8FF;
--chart-5: #FFAAA3;
~~~~

Use consistent chart semantics. Every chart must support responsive rendering, dark mode, accessible labels, tooltips, legends, empty states, loading states, appropriate numeric formatting, clear units and non-color differentiation where necessary.

Do not assign random colors to the same metric across different pages. Chart colors are not permission to use prohibited brand colors elsewhere or to label a semantic success state green.

---

## 23. Accessibility and contrast

Accessibility is mandatory. ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md owns the full conformance target, legal applicability and verification method. This document owns the approved visual tokens and their intended pairings.

### 23.1 WCAG 2.2 AA targets

- Normal text contrast: at least 4.5:1.
- Large text contrast: at least 3:1.
- Essential non-text UI components and graphical objects: at least 3:1 against adjacent colors where the criterion applies.
- Visible keyboard focus.
- Semantic HTML and accessible controls.
- Keyboard-operable navigation.
- Screen-reader-friendly notifications.
- Reduced-motion support.
- Accessible modal behavior.
- Adequate touch targets.

Do not claim WCAG conformance from token values alone. Validate actual rendered combinations, including hover, active, selected, disabled, focus, transparency and overlays.

### 23.2 Static token-pair contrast check

The following ratios are calculated from the exact foreground/background values in this document. They are a static screening aid, not a substitute for browser/rendered validation.

| Foreground | Background | Contrast ratio | Static result |
|---|---|---:|---|
| Light primary text `#252A31` | Light canvas `#F7F5F0` | 13.25:1 | Passes normal-text threshold |
| Light secondary `#56616E` | Light canvas `#F7F5F0` | 5.79:1 | Passes normal-text threshold |
| Light muted `#66717D` | Light canvas `#F7F5F0` | 4.56:1 | Passes normal-text threshold; low margin |
| White `#FFFFFF` | Primary action `#263B52` | 11.48:1 | Passes normal-text threshold |
| White `#FFFFFF` | Primary hover `#1E3044` | 13.45:1 | Passes normal-text threshold |
| White `#FFFFFF` | Primary active `#172638` | 15.32:1 | Passes normal-text threshold |
| Brass text `#80531B` | Light canvas `#F7F5F0` | 6.08:1 | Passes normal-text threshold |
| Success `#075B70` | Success background `#E6F3F6` | 6.76:1 | Passes normal-text threshold |
| Warning `#8B570A` | Warning background `#FFF2D9` | 5.47:1 | Passes normal-text threshold |
| Danger `#B42318` | Danger background `#FEECEB` | 5.76:1 | Passes normal-text threshold |
| Information `#245B8E` | Information background `#EAF2FA` | 6.27:1 | Passes normal-text threshold |
| Neutral `#475569` | Neutral background `#EEF1F4` | 6.68:1 | Passes normal-text threshold |
| Dark primary `#F2F0EA` | Dark canvas `#111923` | 15.52:1 | Passes normal-text threshold |
| Dark secondary `#C5CCD5` | Dark canvas `#111923` | 10.93:1 | Passes normal-text threshold |
| Dark muted `#9FAAB8` | Dark canvas `#111923` | 7.51:1 | Passes normal-text threshold |
| Dark primary `#F2F0EA` | Dark surface `#182332` | 13.90:1 | Passes normal-text threshold |
| Dark secondary `#C5CCD5` | Dark surface `#182332` | 9.79:1 | Passes normal-text threshold |
| Dark muted `#9FAAB8` | Dark surface `#182332` | 6.73:1 | Passes normal-text threshold |
| Dark action text `#172638` | Dark primary action `#D7E2ED` | 11.67:1 | Passes normal-text threshold |

### 23.3 Contrast caveats and required validation

- The light muted-text/canvas pair has limited margin above 4.5:1; do not reduce its contrast through opacity or overlays.
- The brass gradient cannot use one text color across its full range. Keep text on a solid surface or a validated overlay.
- The ambient and warm radial gradients are translucent; validate actual composited backgrounds.
- Dark semantic status pairings remain unresolved and must be approved before implementation.
- Focus indicators, borders, icons, chart labels, disabled controls and interactive states require their own rendered checks.
- Test both themes, high-contrast/forced-colors behavior, zoom and reflow.
- Do not use color alone to communicate statuses.

### 23.4 Interaction accessibility

Every component must have visible focus styling, documented keyboard behavior, accessible name and role, clear state and value, predictable focus entry/exit/restoration and reduced-motion behavior. Include text in addition to color/icon where applicable.

The preferred touch target is typically at least 44 by 44 CSS pixels where space allows. WCAG 2.2 AA Target Size (Minimum) generally has a 24 by 24 CSS pixel minimum subject to its stated exceptions; do not misstate the 44px product target as the WCAG minimum.

---

## 24. Four distinct product experiences

The four experiences share one token/component system but have different task priorities and information density.

### 24.1 Owner workspace

Prioritize portfolio overview, properties and rental units, tenants and agreements, occupancy, rent schedules and invoices, payments and security deposits, expenses and maintenance, and reports.

Use an information-dense operational dashboard. Financial values and actionable tasks must be easy to scan.

### 24.2 Staff workspace

Prioritize assigned work, permission-appropriate property access, maintenance tasks, collection operations, applicant follow-ups and operational activity.

Do not visually expose actions that the current actor is not authorized to perform. Navigation visibility is not an authorization control.

### 24.3 Tenant portal

Prioritize own tenancy, agreement, invoices, payment history and receipts, maintenance requests and online rent payment where enabled.

Keep the interface simpler and task-oriented. Do not expose another tenant's, owner's or organization's private data.

### 24.4 Public rental marketplace

Prioritize property discovery, search and filtering, listing photography, rental prices, availability, property details, saved properties, applications and visit requests.

The marketplace can be more editorial and expressive than the authenticated dashboard, but must still use the same approved brand tokens.

---

## 25. Component contract catalogue

The following describes visual and interaction responsibilities. It does not claim any component exists today.

| Component | Required visual variants/states | Rules |
|---|---|---|
| Button | Primary, secondary, outline, ghost, accent, destructive, link; all sizes and interaction states | Intrinsic sizing by default; no accidental stretching; loading and disabled states are truthful |
| Input | Default, focus, invalid, disabled, read-only, loading | 44px standard height; label/help/error association |
| Select/combobox | Closed, open, selected, empty, loading, invalid, disabled | Keyboard navigation and visible selection |
| Textarea | Default, focus, invalid, disabled, read-only | Clear resize/height policy and validation placement |
| Checkbox/radio | Unselected, selected, focus, disabled, invalid | Native semantics and clear target |
| Badge | Neutral, success, warning, danger, info; compact and regular | Label always present; never rely on color only |
| Card | Default, selected, interactive, disabled | Neutral surface first; gradient only for deliberate brand presentation |
| Dialog | Default, destructive confirmation, form, information | Focus trap, escape policy, focus restoration, viewport-safe |
| Drawer | Start/end or bottom-sheet only where useful | Responsive; does not obscure essential context unexpectedly |
| Dropdown/popover | Closed, open, focused, selected, disabled | Anchored placement and keyboard semantics |
| Tabs | Selected, unselected, focused, disabled | Clear active indicator; state not communicated by color alone |
| Tooltip | Hidden, shown, keyboard-focused | Never the only source of essential information |
| Toast | Success, warning, danger, information | Server-truthful; timed dismissal must not hide critical information |
| Alert | Inline and page-level variants | Persistent when the user must act; semantic icon and label |
| Skeleton | Content-appropriate loading shape | Must not imply a successful result |
| Table | Loading, empty, populated, sorted, filtered, paginated, selected, error | Numeric alignment, tabular values, responsive strategy |
| Empty state | No data, no results, no permission, no configured item | Distinguish empty from failed and unauthorized |
| Status display | Payment, invoice, tenancy, maintenance and verification states | Uses domain labels and approved semantic mappings; never invents a simplified success/failure |
| Notification item | Unread, read, actionable, stale, loading | Read state is per recipient; resource link requires normal authorization |

Feature-specific forms and data-fetching logic remain with feature ownership in FRONTEND-ARCHITECTURE.md. Shared UI components must not contain business rules or database access.

---

## 26. Governance and change process

A design-system change must include:
1. The problem and workflow it solves.
2. The affected token/component and all known consumers.
3. The proposed visual change and light/dark behavior.
4. Contrast results and accessibility impact.
5. Responsive and localization impact.
6. Migration/compatibility needs for existing UI.
7. Documentation update and owner approval.
8. Verification evidence when implementation is authorized.

Do not change approved HEX values silently, add a new brand direction or color palette, create duplicate theme providers or global stylesheets, add dependencies as part of a token-only change, apply decorative effects without a task reason, move components to global ownership merely because they were reused once, or let visual preference override a backend/API state or permission rule.

### 26.1 Required design review record

Record change ID and date, requester/owner, motivation and user workflow, exact token/component changes, light/dark pairing and contrast results, responsive and language impact, accessibility impact, affected documentation and implementation files, approval and verification evidence.

---

## 27. Open decisions and implementation gates

These are intentionally visible rather than silently guessed.

| ID | Decision/gate | Current position | Required before |
|---|---|---|---|
| DS-001 | Dark semantic status foreground/background/border tokens | Open; prompt requires equivalents but provides no exact values | Theme token implementation |
| DS-002 | Manrope and Noto Sans Devanagari asset source, licensing, weights and subsets | Manrope selected; asset strategy unverified | Font integration |
| DS-003 | Icon package exact version and installed dependency | Lucide selected as the single icon family; package absent | Component implementation |
| DS-004 | Motion package exact version and installed dependency | CSS for simple motion; Motion for React for orchestration; package absent | Animated component implementation |
| DS-005 | Theme preference persistence | Single `nestora_theme` browser cookie selected; account-level sync excluded | Theme controller implementation |
| DS-006 | Contrast validation of all interactive, disabled, focus and gradient combinations | Static subset measured; rendered checks pending | Accessibility release review |
| DS-007 | Chart-library choice and data-accessible fallbacks | Design tokens specified; library not selected here | Analytics UI implementation |
| DS-008 | Brand logo/mark and favicon assets | Not supplied in repository audit | Brand asset implementation |
| DS-009 | Semantic status token dark-theme values | Pending DS-001 | Dark status component implementation |
| DS-010 | Root theme bootstrap versus Next.js Cache Components | Preference cookie is selected; root cookie-reading/early-bootstrap mechanism is not approved until dynamic-rendering, cache and CSP impact are verified | Theme bootstrap implementation |
| DS-011 | Semantic status border tokens and Tailwind class composition | Foreground/background values are specified separately; border values and utility names require explicit approved mapping | Status component implementation |

A gate may be closed only by recording a decision and evidence in the relevant owning document. A planned package or design value is not installed or implemented merely because it appears in this table.

---

## 28. Implementation sequence

Implementation remains outside the current documentation-only phase. When explicitly authorized, follow this sequence:

1. Reconfirm repository branch, working tree, package manifest and installed framework versions.
2. Re-read AGENTS.md and the installed Next.js documentation relevant to the planned changes.
3. Resolve DS-001, DS-002 and DS-006 before making visual tokens authoritative in source.
4. Update the existing `app/globals.css`; do not create a second global stylesheet.
5. Integrate semantic tokens with the installed Tailwind CSS v4 CSS-first setup.
6. Integrate Manrope and the approved Devanagari fallback through one root font mechanism.
7. Implement the single theme owner and cookie bootstrap without adding a parallel provider.
8. Implement/reuse shared primitives according to the existing feature/component boundaries.
9. Build role-appropriate shells and operational UI patterns.
10. Validate desktop, tablet, mobile, both themes, keyboard, screen reader, zoom/reflow and reduced motion.
11. Run existing type, lint, build and approved tests. Add new test tooling only through a reviewed implementation change.
12. Update this document to distinguish specified, implemented and verified behavior.

Do not migrate the repository to a monorepo to implement this design system. Do not change backend architecture or business logic. Do not introduce Prisma, database access, payment authority or financial business rules into browser components.

---

## 29. Acceptance criteria

### Brand and color
- Architectural Ink & Brass is consistently represented.
- Exact approved primitive values are preserved.
- No prohibited brand colors are introduced.
- Solid semantic colors and gradients have separate responsibilities.
- Dark semantic statuses are resolved and validated before use.

### Tokens and Tailwind
- Primitive and semantic tokens have one source of truth.
- Light and dark surfaces and text are defined.
- Tailwind CSS v4 utilities consume semantic tokens.
- Arbitrary HEX values are not scattered through feature components.
- No duplicate global stylesheet or theme provider exists.

### Typography
- Manrope is loaded from an approved source.
- Devanagari fallback renders correctly.
- Approved weights and typography scale are used.
- Financial and statistical values use tabular numerals.

### Components
- Shared components use consistent geometry.
- Buttons preserve intended widths and states.
- Inputs have clear labels, errors, focus and disabled states.
- Notification feedback distinguishes confirmed, pending, failed and unknown.
- Financial components preserve authoritative domain meaning.

### Responsive behavior
- No unintended horizontal page overflow.
- Buttons do not unexpectedly stretch.
- Tables have a deliberate mobile strategy.
- Dialogs fit mobile screens and zoomed viewports.
- Forms remain usable on small screens.
- Long labels, Hindi text, property names and large currency values are handled.

### Motion and accessibility
- Transitions are purposeful and non-blocking.
- Reduced motion is respected.
- Contrast combinations are validated in both themes.
- Keyboard navigation and visible focus work.
- Forms, dialogs, tables and notifications are accessible.
- No completion or conformance claim is made without actual verification.

### Documentation
- This document remains the canonical visual source of truth.
- Frontend architecture and accessibility documents link here rather than duplicating token values.
- Actual CSS, Tailwind utilities, theme behavior and component appearance match the approved specification.
- Changes follow the design review record and governance process.

---

## 30. Final principle

Do not approach Nestora as an opportunity to redesign the brand on every screen.

The visual direction is **Architectural Ink & Brass**. The responsibility of design and engineering is to translate it into a disciplined, maintainable system that supports property operations, tenants, owners and marketplace users with clarity and trust.

Do not silently change approved colors. Do not invent visual effects without purpose. Do not override business rules or technical architecture. When a missing decision prevents correct implementation, document the gap, identify the owner and resolve it before coding.

**Final principle: Nestora must look like one coherent product, regardless of the role, page, device or theme a user is viewing.**
