# Nestora — Design System

**Version:** 1.2  
**Status:** Canonical visual design specification; shell and component contracts expanded; implementation not started  
**Brand direction:** Architectural Ink & Brass  
**Applies to:** Public rental marketplace, owner workspace, staff workspace, tenant portal and future native client  
**Web baseline:** Next.js App Router · TypeScript strict target · Tailwind CSS v4  
**Primary font:** Manrope  
**Accessibility target:** WCAG 2.2 Level AA engineering baseline  
**Related source of truth:** [PRD](../PRD.md), [Frontend architecture](../FRONTEND-ARCHITECTURE.md), [Frontend state](../FRONTEND-STATE-MANAGEMENT.md), [UI routes](../UI-ROUTES-AND-NAVIGATION.md), [Localization](../LOCALIZATION-AND-I18N.md), [Accessibility](ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md), [Folder structure](../FOLDER-STRUCTURE.md), [Implementation roadmap](../IMPLEMENTATION-ROADMAP.md), [Theme bootstrap ADR-023](ADR-023-THEME-BOOTSTRAP.md)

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
13. Product-shell visual contracts for all four web experiences.
14. Detailed interaction, data-entry, marketplace, table and chart patterns.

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
--ds-color-success: #075B70;
--ds-color-success-bg: #E6F3F6;

--ds-color-warning: #8B570A;
--ds-color-warning-bg: #FFF2D9;

--ds-color-danger: #B42318;
--ds-color-danger-bg: #FEECEB;

--ds-color-info: #245B8E;
--ds-color-info-bg: #EAF2FA;

--ds-color-neutral: #475569;
--ds-color-neutral-bg: #EEF1F4;
~~~~

Every semantic state needs a foreground color, background color, border treatment, dark-theme equivalent, optional icon treatment and clear written label.

Never communicate a state through color alone.

Light-theme status border tokens

The light border value for each status uses the same hue/value as its established semantic foreground, but remains a separate token for composition and future tuning.

~~~~css
--ds-color-success-border: #075B70;
--ds-color-warning-border: #8B570A;
--ds-color-danger-border: #B42318;
--ds-color-info-border: #245B8E;
--ds-color-neutral-border: #475569;
~~~~

These pairings have static border/background contrast from 5.47:1 to 6.76:1 and border/approved-light-surface contrast from 5.22:1 to 7.67:1. Keep a separate border token even where its value matches the foreground.

### 4.6 Semantic status colors — dark theme

The following dark-theme status palette is approved for this implementation. It changes only semantic status foreground, background and border roles. It does not alter the approved navy, brass, or neutral brand palettes.

| Status | Foreground | Background | Border | Foreground/background | Minimum foreground/dark surface | Minimum border/dark surface | Minimum fill/dark surface |
|---|---|---|---|---:|---:|---:|---:|
| Success | #8BD5C5 | #15352F | #28594E | 7.85:1 | 6.96:1 | 1.47:1 | 1.04:1 |
| Warning | #F0C77E | #3A2D1A | #68502B | 8.39:1 | 7.39:1 | 1.55:1 | 1.03:1 |
| Danger | #FFAAA3 | #3D2426 | #704044 | 7.80:1 | 6.46:1 | 1.40:1 | 1.03:1 |
| Info | #AFC8E8 | #1D3045 | #365675 | 7.85:1 | 6.87:1 | 1.54:1 | 1.03:1 |
| Neutral | #C5CCD5 | #293442 | #465466 | 7.79:1 | 7.27:1 | 1.52:1 | 1.07:1 |

The foreground/background column checks normal status text on its semantic fill. Minimum foreground/dark surface checks the foreground directly against the four established dark foundations: canvas #111923, surface #182332, elevated surface #202E3D and selected surface #29394C. The border and fill columns report the lowest contrast against those same foundations. Ratios are static calculations using opaque HEX values.

**Accessibility limitation of the supplied border and fill values:** dark status borders do not reach 3:1 against their status fill or any of the four base surfaces (the minimum base-surface ratio is 1.40:1). The fills are also intentionally subtle against those surfaces. Preserve these supplied values, but treat the border as decorative and optional, never as the only meaningful component boundary. Do not make state recognition depend on the fill or border. The visible text label is mandatory; a foreground-colored icon may supplement it. Where a component boundary is required to understand an interactive control, use the independently accessible control/focus boundary rather than relying on the status border.

All five foreground/background pairings exceed WCAG 2.2 AA normal-text contrast (4.5:1), and every status foreground exceeds 4.5:1 against each approved dark foundation. These are static values; actual font weight/size, opacity, overlays, forced-colors mode, focus, and rendered composition still require verification.

Use status fills as compact, restrained treatments rather than large page surfaces. Do not add glow, gradients or neon effects. The danger coral is a semantic state color, not a new brand color. Brass remains the brand accent and is not a substitute for warning status.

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

Semantic status tokens are owned by Sections 4.5–4.6. The light values preserve the existing design specification; the dark values are now implemented from the approved palette in Section 4.6. The CSS source of truth is app/globals.css, with role-specific Tailwind v4 mappings.

### 4.8 Shared business-state presentation mapping

Semantic categories describe UI meaning, not a new domain lifecycle. Persisted and derived states remain owned by DATABASE-SCHEMA.md, STATE-MACHINES.md and the relevant domain contract. The shared frontend mapping lives in lib/status.ts; components must not copy state-to-color decisions into local variant objects.

| Common business state | Semantic category | Presentation note |
|---|---|---|
| Active, completed, approved, available | Success | Communicate a positive, authoritative state |
| Inactive, cancelled, draft, unknown | Neutral | No active positive outcome is implied |
| Pending, awaiting approval, under maintenance | Warning | Requires waiting, review or attention |
| Processing | Info | Work is in progress; it is not completion |
| Failed, rejected, overdue | Danger | A negative outcome or overdue obligation |
| Published, occupied, partially occupied | Info | Informational availability/publication state |
| Expired | Neutral by default | A resource-specific map may use warning when an expired signature or deadline requires action |

Domain-specific mapping takes precedence over the generic mapping:

| Domain | State | Semantic category |
|---|---|---|
| Application | submitted | Info |
| Application | under_review, more_information_requested | Warning |
| Application | approved, converted | Success |
| Application | rejected | Danger |
| Application | withdrawn, expired | Neutral |
| Occupancy | vacant, available | Success |
| Occupancy | occupied, future_occupied, partially_occupied | Info |
| Occupancy | unknown | Neutral |
| Occupancy | conflict, unknown_conflict | Warning |
| Listing | draft, unpublished, expired, archived | Neutral |
| Listing | published | Info |
| Listing | paused | Warning |
| Tenancy | draft, ended, cancelled | Neutral |
| Tenancy | pending_approval, notice_period, suspended | Warning |
| Tenancy | active | Success |
| Tenancy | rejected | Danger |
| Agreement aggregate | draft, terminated, voided | Neutral |
| Agreement aggregate | active | Success |
| Agreement version | pending_signature, partially_signed | Warning |
| Agreement version | executed | Success |
| Agreement version | draft, superseded, voided | Neutral |
| Signer | pending, expired | Warning |
| Signer | signed | Success |
| Signer | declined | Danger |
| Signer | revoked | Neutral |
| Maintenance | open, assigned | Info |
| Maintenance | in_progress, reopened | Warning |
| Maintenance | blocked | Danger |
| Maintenance | resolved | Success |
| Maintenance | closed, cancelled | Neutral |

An expired listing and an expired signature intentionally differ. Do not infer an expired agreement, payment link or other resource's meaning from the word expired alone. Add a domain-owned state and an explicit mapping only after the corresponding business owner documents its meaning.

### 4.9 Payment and financial presentation mapping

Payment-related dimensions remain independent. A payment attempt is not a confirmed payment; a refund is not a successful collection; provider settlement is not customer payment confirmation.

| Financial domain | State | Semantic category | Required display meaning |
|---|---|---|---|
| Payment attempt | created | Warning | Initiated; not confirmed |
| Payment attempt | order_requested, order_created | Info | Provider order preparation |
| Payment attempt | checkout_pending | Warning | Awaiting checkout/provider outcome |
| Payment attempt | provider_order_outcome_unknown, payment_outcome_unknown, awaiting_reconciliation, review_required | Warning | Outcome unresolved; reconcile the same identity |
| Payment attempt | succeeded | Success | Server-verified collection and local finalization committed |
| Payment attempt | failed | Danger | Authoritative failure |
| Payment attempt | cancelled, expired | Neutral | No confirmed collection implied; late evidence still requires reconciliation |
| Confirmed payment | confirmed | Success | Canonical confirmed collection |
| Confirmed payment | reversed | Neutral | Reversed collection; explicit text required |
| Confirmed payment | disputed | Warning | Dispute/investigation state |
| Offline submission | pending_confirmation | Warning | Claim awaiting authorized confirmation; not a payment |
| Offline submission | confirmed | Success | Confirmation command committed and canonical payment exists |
| Offline submission | rejected | Danger | Submission rejected; no canonical payment created |
| Offline submission | cancelled | Neutral | Submission cancelled |
| Refund | requested, pending_approval | Warning | Requested or awaiting approval |
| Refund | provider_submission_pending, submitted | Info | Submitted/processing; funds are not yet confirmed returned |
| Refund | outcome_unknown, review_required | Warning | Reconciliation or review required |
| Refund | succeeded | Info | Refund completed; do not show as a successful payment |
| Refund | failed, rejected | Danger | Refund did not complete |
| Settlement | pending, partially_settled | Warning | Gateway settlement outstanding or partial |
| Settlement | settled | Success | Settlement evidence recorded |
| Settlement | settlement_exception | Warning | Reconciliation exception |
| Deposit | expected, settlement_pending | Warning | Expected or awaiting settlement |
| Deposit | partially_received, held, partially_refunded | Info | Partial or held financial position |
| Deposit | refunded | Neutral | Refund outcome; explicit text required |
| Deposit | partially_deducted, disputed | Warning | Requires explanation/review |
| Deposit | closed | Neutral | Closed position |

A generic payment state of unknown always maps to Neutral, never Success. Requires-reconciliation and domain-specific unresolved provider outcomes map to Warning. Do not collapse unknown, pending, processing and failed into one category. The shared mapping also includes the exact persisted names documented in DATABASE-SCHEMA.md; it does not add or persist new enum values.

**Authority rule:** a success badge, success toast, receipt, or paid label may only render from a server-authoritative state after verified evidence and required local database finalization. A client click, redirect, optimistic mutation, provider order creation, provider acceptance, or ambiguous timeout is not payment confirmation. Never infer a final financial result in the presentation layer.

### 4.10 Component usage

- **Badges:** use compact padding and a consistent control height. Apply foreground and background utilities; the border is optional and decorative in dark mode. Always show a concise text label. Add a static, decorative icon only when it improves recognition; it must not replace the label. The first shared implementation is `components/ui/status-badge.tsx` (`StatusBadge`), backed by `lib/status.ts`.
- **Inline alerts:** use a semantic heading and explanation, with a matching icon and an action only when an actual next step exists. Keep message content readable and do not use a status fill as the only separation from the parent surface. The presentational implementation is `components/ui/alert.tsx` (`StatusAlert`); Danger is assertive, other variants are polite.
- **Toasts:** use the same semantic tokens and clear message text. A payment-success toast is only emitted after the authoritative server result. Provider acceptance or a browser return is not sufficient. `components/ui/toast.tsx` (`StatusToast`) provides the live-announcement item only; the caller owns its lifetime, stacking, positioning and dismissal. It does not introduce a timer, provider, portal or business logic.
- **Tables:** use the same shared semantic mapping for every row and screen. Keep badges compact, preserve readable numbers, and retain a text label. Do not color an entire row solely to communicate status.
- **Forms:** validation failures use Danger with a written explanation; cautions use Warning; successful validation uses Success only after the relevant validation has completed. Do not use a colored border without associated text.
- **Charts and dashboards:** use status tokens only when a series represents that exact state. Include a legend, textual value/label and accessible summary. Keep unrelated numeric series on the documented chart palette rather than assigning semantic status colors by decoration.

**Shared status primitive contracts**
- `StatusBadge` requires a domain, state and visible label. Optional icon and border are presentation-only.
- `StatusAlert` requires a semantic variant, heading and explanation. Optional action content is supplied by the owning feature.
- `StatusToast` requires a semantic variant and title; description/action are optional. It is a presentational item, not a toast manager. Its caller controls when it is mounted/unmounted.
- All three primitives remain framework-neutral React components under `components/ui/`, defaulting to Server Component-compatible rendering. No `use client` boundary is added until a component actually needs browser state or event handlers.
- The shared inline SVG in `components/ui/status-icon.tsx` is decorative (`aria-hidden`); visible text remains mandatory.

### 4.11 Accessibility and future status governance

- Status meaning must never rely on color alone. Labels are mandatory; icons are supplementary.
- Normal status text must meet 4.5:1 contrast against its immediate background. Large text may use the applicable WCAG threshold only when its rendered size qualifies.
- The supplied dark border values are not 3:1 component boundaries. Do not use them as the sole visual boundary of an interactive control or as the sole distinction between adjacent content.
- Focus indicators are independent control affordances and must be tested against the actual adjacent surface. Do not use the optional status border as a focus indicator.
- Verify forced-colors, reduced-motion, disabled, selected, hover and focus states in the rendered component. Avoid opacity that lowers text contrast.
- Keep Success teal, Warning warm gold, Danger coral, Info blue and Neutral slate. Do not add green, violet, purple or pink status palettes; brass remains a brand accent, not an all-purpose warning state.
- Unknown or unmapped values fall back to Neutral and must remain visible as explicit text. Add new semantic categories only when the five existing meanings cannot accurately represent the documented business meaning; record owner, contrast pairings, dark/light values and migration plan here before adding a token.

---

## 5. Gradient system

Gradients are part of the approved brand identity but must be intentional and controlled. They are not replacements for semantic colors or neutral content surfaces.

### 5.1 Primary brand gradient

~~~~css
--ds-gradient-brand:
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
--ds-gradient-brass:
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
--ds-gradient-ambient:
  radial-gradient(
    ellipse at 80% 0%,
    rgba(86, 116, 147, .30),
    transparent 55%
  );
~~~~

Use for marketing hero backgrounds, login and onboarding atmosphere, and large empty-state backgrounds. Treat as decorative background treatment. It must not reduce text or control contrast.

### 5.4 Warm radial gradient

~~~~css
--ds-gradient-warm-glow:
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
--ds-font-sans:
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

### 6.2 Verified font sources and licensing

The upstream Google Fonts catalogue was checked on 1 December 2026. Both selected families are identified as SIL Open Font License (OFL) fonts. The metadata records the following variable-font coverage:

| Family | Upstream catalogue metadata | Variable axes | Available subsets | Design-system use |
|---|---|---|---|---|
| Manrope | Google Fonts ofl/manrope; OFL 1.1 | wght 200–800 | Latin, Latin-ext, Cyrillic, Greek, Vietnamese and menu | Primary Latin sans-serif |
| Noto Sans Devanagari | Google Fonts ofl/notosansdevanagari; OFL 1.1 | wght 100–900; wdth 62.5–100 | Devanagari, Latin, Latin-ext and menu | Script fallback for Devanagari content |

The approved design weights (400, 500, 600 and 700) fall inside both variable-font weight ranges. Use the weight axis only; retain Noto Sans Devanagari's default width unless a future typography review explicitly approves width variation. Do not expose arbitrary weight/width values through page-level styling.

The Noto Sans Devanagari catalogue lists Hindi (hi_Deva) and Bhojpuri (bho_Deva), among other languages, as supported script-language metadata. Font coverage does not mean those languages' translation catalogues or product support have been approved.

**OFL handling**
- Both families are published under SIL Open Font License 1.1.
- The license permits font software to be bundled and distributed with software, subject to its conditions; the font software must not be sold by itself.
- Every redistributed copy must carry the required copyright notice and OFL license, either as a readable license file or compliant embedded metadata.
- A modified font must comply with the reserved-font-name restrictions and remain under the OFL. Do not rename, subset, convert or otherwise alter upstream font files without a deliberate licensing/asset review.
- Keep the upstream copyright and original family identity. Do not imply that Nestora designed either typeface.

The license files and upstream catalogue metadata are not copied into the application by this documentation change. They must accompany any future vendored font assets or be included in the application's third-party notices where the selected delivery path requires it.

**Reviewed upstream records**
- Manrope metadata: https://github.com/google/fonts/blob/main/ofl/manrope/METADATA.pb
- Manrope license: https://github.com/google/fonts/blob/main/ofl/manrope/OFL.txt
- Noto Sans Devanagari metadata: https://github.com/google/fonts/blob/main/ofl/notosansdevanagari/METADATA.pb
- Noto Sans Devanagari license: https://github.com/google/fonts/blob/main/ofl/notosansdevanagari/OFL.txt

Record the exact upstream revision/asset checksum when font files are acquired. Do not treat a moving main branch URL as a reproducible asset pin.

### 6.3 Font loading and runtime delivery

**Preferred web delivery:** use the installed Next.js next/font/google loader for Manrope and Noto Sans Devanagari, after verifying the exact font exports and options against the installed Next.js 16.4.6 documentation.

Next.js downloads Google font files during the build and serves generated font assets from the application's own origin. A visitor's browser should not make a runtime request to Google Fonts. The build environment must have access to the font source when the build cache does not already contain the assets.

Future loader configuration must:
- Load Manrope as a variable font over the supported 200–800 weight range, with required Latin and Latin-ext coverage.
- Load Noto Sans Devanagari as a variable font over 100–900, with Devanagari and required Latin fallback coverage.
- Use display: swap and stable fallback metrics; verify layout shift with actual English, Hindi and mixed-script content.
- Keep the Devanagari font out of unconditional high-priority preloads for English-only traffic where the installed loader permits it. Validate that Hindi routes fetch the required font when its glyphs are rendered and do not produce prolonged fallback text.
- Expose each font through one CSS variable and compose the family stack in one global token. Do not apply competing font-family classes to nested pages.
- Avoid a runtime Google Fonts CSS @import, remote stylesheet link, or third-party font CDN.
- Include the required OFL notices in the source repository/third-party notices, even though the font binaries are emitted as build assets.

**Offline/reproducible-build fallback:** if CI/build policy does not permit a build-time font fetch, use next/font/local with original or properly licensed font files acquired from a pinned upstream revision. Store the exact source revision, file checksum, license and any required copyright notice with the asset inventory. Do not use both delivery methods for the same family.

Do not add a second font loader or a new runtime font service. Read the installed Next.js font documentation required by AGENTS.md before implementing; the design specification does not override version-specific loader behavior.

### 6.4 Root typography

~~~~css
font-family: var(--ds-font-sans);
font-weight: 400;
font-synthesis: none;
~~~~

### 6.5 Approved weights

~~~~css
--ds-font-weight-regular: 400;
--ds-font-weight-medium: 500;
--ds-font-weight-semibold: 600;
--ds-font-weight-bold: 700;
~~~~

Do not use arbitrary weights or synthetic bolding. The font assets must actually provide the approved weights or a documented variable-font range.

### 6.6 Typography scale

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

### 6.7 Typography behavior

Use tabular numerals for currency, invoice numbers, transaction identifiers, dates, financial tables and statistical dashboard values.

Use appropriate Hindi/Devanagari fallback support. Test long translated labels, Hindi text, mixed Latin/Devanagari content, property names and large financial values. Do not assume the Latin font's metrics will produce a suitable Devanagari layout.

---

### 6.8 Monospace role

Use the platform monospace stack only for code samples, inline technical syntax and developer-facing snippets:

~~~~css
--ds-font-mono:
  ui-monospace,
  SFMono-Regular,
  Menlo,
  Monaco,
  Consolas,
  monospace;
~~~~

Do not add a separate monospace font asset for the product UI baseline. Financial values, invoice numbers, dates and transaction identifiers use tabular numerals in the primary sans-serif family; they do not need a monospace face.

## 7. Spacing system

Use a consistent 4px base spacing system.

~~~~css
--ds-space-1: 4px;
--ds-space-2: 8px;
--ds-space-3: 12px;
--ds-space-4: 16px;
--ds-space-5: 20px;
--ds-space-6: 24px;
--ds-space-8: 32px;
--ds-space-10: 40px;
--ds-space-12: 48px;
--ds-space-16: 64px;
--ds-space-20: 80px;
--ds-space-24: 96px;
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
--ds-radius-sm: 4px;
--ds-radius-control: 8px;
--ds-radius-card: 12px;
--ds-radius-lg: 16px;
--ds-radius-pill: 999px;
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
--ds-shadow-none: none;

--ds-shadow-sm:
  0 1px 2px rgba(23, 38, 56, .06);

--ds-shadow-md:
  0 8px 24px rgba(23, 38, 56, .10);

--ds-shadow-lg:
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
--ds-color-canvas: #F7F5F0;
--ds-color-surface: #FFFFFF;
--ds-color-surface-muted: #F0EEE8;
--ds-color-surface-selected: #EAF0F5;

--ds-color-text-primary: #252A31;
--ds-color-text-secondary: #56616E;
--ds-color-text-muted: #66717D;

--ds-color-action-primary: #263B52;
--ds-color-action-primary-hover: #1E3044;
--ds-color-action-primary-active: #172638;
--ds-color-action-on-primary: #FFFFFF;

--ds-color-accent: #DAB878;
--ds-color-accent-text: #80531B;

--ds-color-border: #D7DDE3;
--ds-color-border-strong: #727D88;
--ds-color-focus-ring: #245B8E;
~~~~

### 10.2 Dark theme tokens

~~~~css
--ds-color-canvas: #111923;
--ds-color-surface: #182332;
--ds-color-surface-muted: #202E3D;
--ds-color-surface-selected: #29394C;

--ds-color-text-primary: #F2F0EA;
--ds-color-text-secondary: #C5CCD5;
--ds-color-text-muted: #9FAAB8;

--ds-color-action-primary: #D7E2ED;
--ds-color-action-primary-hover: #E2EAF2;
--ds-color-action-primary-active: #C7D5E3;
--ds-color-action-on-primary: #172638;

--ds-color-accent: #DAB878;
--ds-color-accent-text: #DAB878;

--ds-color-border: #334355;
--ds-color-border-strong: #718094;
--ds-color-focus-ring: #AFC8FF;
~~~~

Dark semantic status values are implemented from the approved palette in Section 4.6. The active runtime selector remains the existing prefers-color-scheme media query; no theme controller or new selector is introduced by this scoped task.

~~~~css
--ds-color-success: #8BD5C5;
--ds-color-success-bg: #15352F;
--ds-color-success-border: #28594E;

--ds-color-warning: #F0C77E;
--ds-color-warning-bg: #3A2D1A;
--ds-color-warning-border: #68502B;

--ds-color-danger: #FFAAA3;
--ds-color-danger-bg: #3D2426;
--ds-color-danger-border: #704044;

--ds-color-info: #AFC8E8;
--ds-color-info-bg: #1D3045;
--ds-color-info-border: #365675;

--ds-color-neutral: #C5CCD5;
--ds-color-neutral-bg: #293442;
--ds-color-neutral-border: #465466;
~~~~

The foreground, background and border tokens are separate. The Tailwind v4 bridge exposes text-success/bg-success-bg/border-success-border and corresponding warning, danger, info and neutral utilities. Dark border values are decorative only because their measured contrast is below 3:1 against the status fill and approved dark surfaces. The status label remains mandatory.

### 10.3 Theme selection decision

The repository audit found no existing theme provider, explicit theme selector or persisted preference. The initial design-system baseline is therefore:

- One theme controller at the application root; never add a second theme provider.
- Three preference values: `system`, `light`, `dark`; default preference is `system`.
- Store the browser preference in one same-origin cookie named `nestora_theme`, with values limited to those three values. The cookie is a non-sensitive UI preference, not authentication state.
- For explicit `light` or `dark`, the root HTML element uses the matching `data-theme` attribute. For `system`, leave an explicit theme override unset so CSS can resolve `prefers-color-scheme` before client hydration.
- The root layout's server-rendered HTML remains independent of the preference cookie. Do not call `cookies()` or `headers()` in the root layout solely to choose the visual theme.
- Apply explicit light/dark preference through the proposed static-shell-safe pre-hydration bootstrap below. The bootstrap decision and its CSP/rendering constraints are recorded in ADR-023 and the implementation guide.
- The root theme controller updates the attribute immediately when the user changes the preference and persists the preference cookie. Do not store a second divergent theme value in local component state.
- Use a one-year persistence period, `Path=/`, `SameSite=Lax` and `Secure` in production. The cookie is not HttpOnly because the user-facing theme control must update it; it must contain no sensitive data.
- Logout does not clear the visual preference. It is browser-level presentation preference, not private account data.
- Cross-device account-level theme synchronization is not included in this baseline. Adding an account preference requires a separate product/data decision and must not create competing browser and server sources of truth.

This is a documented design decision, not a claim that the cookie or controller exists. If implementation later selects a third-party theme provider, it must replace the single root controller rather than operate alongside it and must be reconciled through an ADR.

### 10.4 Proposed theme bootstrap decision — static-shell-safe preference application

The browser preference remains the single persisted source of truth. Apply it with one small first-party bootstrap before React hydration rather than reading it in a root Server Component.

**Selected direction**
1. Keep the root layout's HTML output independent of the theme cookie. Do not call Next.js `cookies()`, `headers()` or another request-time API in the root layout solely to determine visual theme.
2. Keep the non-sensitive `nestora_theme` cookie readable by same-origin JavaScript. Valid values remain `system`, `light` and `dark`; absence, malformed values and unsupported values resolve to `system`.
3. Load one small same-origin theme bootstrap through the App Router root layout using `next/script` with `strategy="beforeInteractive"`. The bootstrap reads only `nestora_theme`, validates the exact allow-list and sets or removes `data-theme` on `document.documentElement` before hydration. It does not inspect auth/session cookies, make a network request, fetch user data, write to localStorage or change any server/cache key.
4. Explicit light/dark sets `data-theme` to that value. System removes the attribute so CSS `prefers-color-scheme` controls the initial palette. CSS must define a safe system-mode baseline and matching `color-scheme` behavior.
5. A single client theme controller owns preference changes after hydration. It writes the same cookie and updates the root attribute immediately. It listens to OS preference changes only while system is selected. Do not add a second persistence store.
6. Keep server-rendered theme-selector markup hydration-stable. Read the saved preference for interactive selector state after hydration; do not render request-specific selection text from a cookie read during server rendering. If the pre-hydration attribute mutation triggers an expected root-attribute hydration warning, narrowly suppress it on the root html element only; never suppress warnings on the application subtree.
7. The bootstrap must be proven to execute before the first theme-dependent paint in the installed Next.js 16.4.6 production build. `beforeInteractive` guarantees execution before Next.js code and hydration; it is not accepted as proof of no first-paint flash without browser verification.

**Cache and rendering boundary**
- Do not read `nestora_theme` through `cookies()` in the root layout or public page tree.
- Keep public HTML/cache output independent of the preference cookie. A user's browser applies the appearance locally after receiving the same cacheable document.
- Do not wrap the entire application in a request-time theme component/Suspense boundary merely to set the root attribute. A small boundary inside body cannot set the root attribute before paint without a fallback/late theme change.
- Do not mark routes or the whole application `force-dynamic`, disable Cache Components/PPR, add middleware/proxy request variation or pass theme preference through a cache key solely for visual theme.
- Do not read cookies/headers from a `use cache` scope. Runtime APIs must be read outside cached scopes and passed as explicit inputs where a genuinely request-specific server feature requires them.

**CSP boundary**
- The bootstrap is executable first-party application code and must be included in the approved `script-src` policy.
- Prefer authorizing only the exact same-origin bootstrap asset/script through the Security-owned CSP strategy. Do not add `unsafe-inline` or `unsafe-eval` for convenience.
- The application's CSP nonce/hash strategy is still a Security decision. A request-specific nonce can require request-time rendering; do not add a global per-request nonce only to support theme initialization. Security must approve how the bootstrap and normal Next.js runtime scripts are authorized together, including report-only results, before enforcement.
- If the final CSP blocks the bootstrap, do not silently move it to `afterInteractive` and claim flash-free behavior. Revisit the CSP/boot strategy while preserving the static-shell requirement.

**Failure behavior**
- If the cookie is absent/invalid or the script is unavailable/blocked, render the OS system theme. The application remains usable; explicit saved preference may not apply until the bootstrap is available.
- Never expose a blank screen, flash a hard-coded light theme or delay content while waiting for theme code.
- The preference is presentation state only and never participates in authentication, authorization, financial logic or tenant isolation.

**Status:** Proposed implementation decision for architecture review. The exact script delivery and CSP authorization require implementation verification; no source code or CSP policy is approved by this proposal.

### 10.5 Theme implementation requirements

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
  --color-focus-ring: var(--ds-color-focus-ring);

  --font-sans: var(--ds-font-sans);
  --font-mono: var(--ds-font-mono);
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
- `bg-success-bg`, `text-success` and `border-success-border`.
- `bg-warning-bg`, `text-warning` and `border-warning-border`.
- `bg-danger-bg`, `text-danger` and `border-danger-border`.
- `bg-info-bg`, `text-info` and `border-info-border`.
- `bg-neutral-bg`, `text-neutral` and `border-neutral-border`.

Authored source variables use three distinct roles: `--ds-color-{status}`, `--ds-color-{status}-bg` and `--ds-color-{status}-border`. Tailwind exposes matching `--color-{status}`, `--color-{status}-bg` and `--color-{status}-border` bridge names. The same utility names resolve through the active theme; dark values remain approval-gated.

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

### 13.6 Responsive layout contract

Use these defaults unless a feature-specific content constraint is documented and reviewed. These are layout contracts, not a requirement that every page fill every grid track.

| Viewport | Page gutter | Grid | Default gap | Default content behavior |
|---|---:|---:|---:|---|
| Below 640px | 16px | 4 columns | 16px | One-column content; full available width |
| 640–767px | 20px | 4 columns | 16px | One-column forms; compact metric pairs only when labels remain readable |
| 768–1023px | 24px | 8 columns | 20px | Two-column content where useful; no permanent desktop-width sidebar |
| 1024–1279px | 28px | 12 columns | 24px | Desktop workspace shell; reduce widget spans before reducing type size |
| 1280px and above | 32px | 12 columns | 24px | Full desktop shell; preserve readable content measure |

- Default maximum reading/content width is 1440px, centered within the available main area. Data tables, schedules and operational workspaces may use the full available main area when column width and scanability justify it.
- The shell itself may occupy the viewport width; the content maximum does not include the sidebar.
- At 1536px and above, do not keep expanding text lines or card widths. Add whitespace around content rather than stretching every child.
- Workspace sidebar behavior changes at the shell breakpoint, not merely because a text label wraps. Below 1024px, use an overlay drawer rather than forcing the 248px desktop sidebar into the content area.
- Use CSS logical properties for inline/block spacing, borders and positioning. Avoid hard-coded left/right assumptions so future RTL layouts can be supported.
- Account for safe-area insets on fixed mobile navigation, drawers and bottom action surfaces. Safe-area padding must not reduce the actual control hit area.
- Sticky headers, toolbars and action bars must not obscure focused controls, validation messages, anchor targets or content at 200% zoom.
- Set stable aspect ratios for media and reserve dimensions for async content to prevent layout shifts. A failed image must not collapse a card or gallery.
- Never solve narrow layouts by shrinking financial text below the approved body scale, truncating amounts, or hiding an essential action.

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

### 15.5 Specialized controls

| Control | Visual and sizing contract | States and behavior |
|---|---|---|
| Search input | Search icon inside the control; clear action separated from text; full-width only when it is the primary page control | Empty, typed, focused, submitting/loading, no-results and disabled; Enter submits where appropriate; clearing restores the unfiltered state |
| Filter chip | Compact neutral outline/surface; selected chip uses the selected surface and a clear selected indicator | Default, selected, removable, disabled; a removable chip exposes a labelled remove action; never use color alone |
| Switch | Approximately 40px visual track with a clearly visible thumb; label is not styled as a separate button | On, off, focused, disabled, pending; use for a binary preference that takes effect directly, not for choosing among several alternatives |
| Segmented control | Shared 36–40px control height; segments have equal width only when options genuinely represent peers | Selected, unselected, focus, disabled; use for a small mutually exclusive choice, not as a replacement for long navigation |
| Single date picker | 44px standard input; calendar surface uses the overlay system | Empty, selected, focused, invalid, disabled, read-only, loading; calendar date is explicit and must not shift through timezone conversion |
| Date-range picker | Two clearly named endpoints or one visibly delimited range field; presets are secondary controls | Empty, partial, complete, invalid, disabled; show the selected range and its date basis (for example due date or created date) |
| Currency/amount input | 44px standard height; currency code/symbol is visually distinct from editable digits; amounts use tabular numerals in review/display states | Empty, editing, invalid, disabled, read-only, submitting; preserve source currency and precision; do not infer currency or perform business arithmetic in the control |
| Phone input | Country calling-code selector is separate from the local number field; flag imagery is optional and never the only country label | Empty, editing, invalid, disabled, verification-pending, verified; display formatting never changes the canonical E.164 destination |
| File upload/dropzone | Clear drop target, selected file list, per-file metadata and progress; provide a button alternative to drag/drop | Idle, drag-over, validating, uploading, uploaded, failed, rejected, cancelled; show allowed formats and size limits before selection; browser selection is not server acceptance |
| Avatar | Circular or rounded-square portrait container using one documented geometry per context; initials fallback uses neutral surfaces | Image, initials, unavailable; expose a useful accessible name when identity is meaningful and use decorative treatment when adjacent text already names the person |
| Breadcrumb | Compact text hierarchy with one current-page item; separators are decorative | Default, hover, focus, current; current page is not a dead link; omit unauthorized resource names rather than leaking them |
| Pagination | Compact previous/next and page/limit context; page-size control is separate where available | First, middle, last, loading, disabled; preserve safe filters and sorting; cursor pagination must not invent total pages |
| Stepper/progress | Numbered or labelled steps with current/completed/upcoming distinction; progress text accompanies the visual | Current, completed, upcoming, blocked; progress follows authoritative workflow state and never allows a skipped step to appear complete |
| Progress indicator | Use determinate progress only when a real measurable total exists; otherwise use an indeterminate loading treatment | Determinate, indeterminate, paused, failed, complete; show a label or percentage where useful and never invent completion percentages |

Specialized controls remain presentation primitives. Their owner feature supplies validated values, currency/timezone context, upload policies, verification state and authoritative workflow progress. A control must not decide permission or mutate business state by styling alone.

### 15.6 Validation and submission feedback

- Validation messages belong directly to the field or field group they describe. Use a stable message region where repeated validation would otherwise cause substantial layout jump.
- A form-level summary may appear for long forms, multi-step forms or multiple errors, but it must link or move focus to the relevant field through the accessibility contract.
- Required, optional and conditionally required fields must be distinguishable without relying on color.
- Pending submission locks only the action(s) needed to prevent duplicate submission; do not disable unrelated navigation or erase entered values.
- On a server validation error, preserve user input unless the owning security/data contract explicitly requires clearing a sensitive field.
- Upload progress describes transfer/processing only. A document is usable only after the server reports the relevant accepted/scanned state.
- Unknown outcomes remain neutral/informational and provide the defined re-check/retry path. Never style an uncertain financial action as success or definitive failure.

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
| Icon-only | 36px visual control only when the hit area expands to at least 44px; otherwise 44px control and hit area |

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

### 16.4 Icon buttons, hit areas and focus treatment

- Icon glyph size is normally 16px, 18px, 20px or 24px. Glyph size is not the hit-area size.
- Preferred interactive target is at least 44 × 44 CSS px. A visually compact 36px icon control may be used only when its actual interactive hit area expands to at least 44 × 44 CSS px without overlapping adjacent targets.
- Every icon button has a programmatic accessible name. A tooltip may reinforce the name but cannot replace it.
- Use the canonical focus-ring token in both themes: 2px ring with 2px separation from the control where the surface permits. Do not remove the ring for pointer interaction if keyboard focus would become unclear.
- Button labels remain intrinsic-width by default. When a button is intentionally full-width on mobile, that is an action-group layout decision, not a global button default.
- Loading indicators must not cause label width or button geometry to jump. Keep the action label available to assistive technology and expose the pending state.
- Destructive, financial and irreversible actions use explicit verbs and consequence-aware confirmation; color is secondary to the text label.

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

### 18.1 Table layout and density contract

| Pattern | Contract |
|---|---|
| Header | 44px target row; concise labels; sortable headers show direction and current sort state |
| Compact data row | 44px minimum; use only for dense operational registers after readability review |
| Standard data row | 52px baseline; align cells consistently and avoid decorative row padding |
| Selected row | Selected surface plus a non-color indicator such as checkbox/state; visible in both themes |
| Hover/focus row | Subtle surface feedback; keyboard focus is visible on the interactive row/action, not simulated by hover alone |
| Numeric/financial column | Right aligned; tabular numerals; stable currency/precision; avoid wrapping amounts into ambiguous fragments |
| Row actions | Consistent action column or contextual menu; never depend on hover-only visibility |
| Bulk actions | Appear only when selection exists; selected count and action scope remain visible |
| Sticky header | Allowed inside a bounded scrolling table region; account for stacking, focus and mobile viewport |
| Loading | Row/column-shaped skeletons match expected content density; do not display stale values as current unless marked stale |
| Empty/error | Distinguish no records, no matches, no access, failed load and not-yet-configured states |
| Pagination | Keep page context and page-size choice visible; cursor-based APIs must not invent total pages |

Use at most one primary table density per product surface. A feature may offer compact mode for high-volume work, but density preference must not break the preferred 44px touch target for interactive controls.

### 18.2 Responsive table decision

For each table, record one deliberate mobile treatment:
1. **Horizontal table region** when comparing multiple columns is essential. Provide an explicit scroll container and keep row identity/primary field discoverable.
2. **Prioritized columns** when secondary data can be removed from the first view without hiding required financial, legal or status facts; expose omitted details through an accessible detail route/expansion.
3. **Dedicated row/detail composition** when the task is better understood as a compact record summary. Keep field order and meaning consistent with desktop; do not turn records into unrelated cards.

Do not switch patterns based only on CSS convenience. The feature owner records the selected pattern and field-visibility mapping.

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

### 19.1 Overlay visual and placement behavior

- Dialogs use the 16px container radius, a surface token and a restrained backdrop. Do not stack decorative borders and shadows without a hierarchy reason.
- Popovers and dropdown menus anchor to their trigger and flip/shift when viewport space is insufficient. Never render essential menu content outside the visible viewport.
- Menus use a compact item rhythm; destructive actions are visually separated from routine navigation and labelled with their consequence.
- A drawer retains the originating page context in the background, but backdrop and focus containment make the active layer unmistakable.
- Mobile bottom sheets respect safe-area insets and leave a visible drag/close affordance only where dragging is supported; always provide an explicit close action.
- Toasts do not cover primary page actions, form errors or persistent notification content. Repeated identical events must not create an unreadable stack.
- Overlay size is content-led with a viewport cap. Long forms/tables scroll inside the overlay body while the title/action region remains available when useful.
- Accessibility owns focus trapping, keyboard operation and announcements; this document owns visual layering and spatial treatment.

---

## 20. Icon system

**Selected icon system:** AnimateIcons — https://animateicons.in/  
**React package:** `@animateicons/react`  
**Reviewed package version:** `0.13.0` (latest observed release on 1 December 2026; recheck before installation).

AnimateIcons is the single approved packaged icon system for Nestora. The reviewed release publishes 1,500 icons across two visual collections: 999 Lucide-style icons and 501 Huge icons. This is a catalogue snapshot, not a promise that future catalogue counts remain fixed.

### 20.1 Collection hierarchy

- **Default:** use the `lucide` collection for product UI. Its quieter outline language fits the operational dashboard, forms, property navigation, tables and tenant portal.
- **Selective:** use the `huge` collection only when its bolder, more expressive visual weight is deliberately useful and reviewed in context. Do not mix it randomly with default icons or switch an entire screen to a second visual language.
- Use approved official brand assets for third-party logos where required. A similarly named icon is not automatically an approved trademark asset.
- Do not add Lucide React, Hugeicons, React Icons, Font Awesome or another packaged icon set alongside AnimateIcons.

### 20.2 React and Next.js integration contract

The reviewed `@animateicons/react@0.13.0` package:
- Publishes under the MIT license and has React/React DOM peer support for React 18 and 19.
- Includes its icon animation runtime; its changelog records bundled Motion 14.3.0. Do not add a separate Motion dependency solely to make AnimateIcons icons animate.
- Provides typed React components and imperative animation handles.
- Supports rendering with plain props in React Server Components; refs, event handlers and client hooks belong in Client Components.
- Has per-icon ESM subpath exports. For Next.js App Router, import each icon from its own file so only used icons enter the page bundle. Do not import the whole `lucide` or `huge` barrel in an App Router screen.

Illustrative import:

```tsx
import { BellRingIcon } from "@animateicons/react/lucide/bell-ring-icon";
```

The individual-file deep imports are ESM-only. This is appropriate for the Nestora Next.js ESM build. Recheck the package's export map and exact install version before the dependency change. Do not install the package during this documentation phase.

### 20.3 Supported icon API and token usage

The documented component props are:
- `size`: numeric pixel size; default 24.
- `color`: icon color; default `currentColor`.
- `className`: styling hook for the icon wrapper.
- `duration`: motion speed multiplier; default 1. A larger value plays more slowly; it is not a duration in seconds.
- `isAnimated`: enables/disables the default hover animation; default true.

Use the existing standard sizes: 16px, 18px, 20px and 24px. Use 16px only where the shape remains clear; navigation and primary action icons normally use 18–20px, and prominent actions may use 24px.

Use `currentColor` and approved text/semantic tokens. Do not hardcode arbitrary HEX values in individual icon instances. The published API does not document a `strokeWidth` prop; the icon artwork owns its stroke geometry. Remove any assumption that every icon can be normalized with a runtime stroke-width prop or broad CSS selector.

### 20.4 Animation policy

AnimateIcons animates on hover by default. Its documented motion is designed to play and return to rest, and the package respects the user's reduced-motion preference. That behavior supplements Nestora's own motion rules; it does not replace them.

- Motion must be purposeful and attached to the icon's action or meaning. Do not animate every icon just because the package can.
- Use `isAnimated={false}` for repeated/dense icons, static status indicators, financial/payment/legal states, table cells, form adornments and places where movement would distract from scanning.
- Allow a restrained hover animation for selected actionable icons when it reinforces affordance without delaying activation.
- Touch has no hover state. Do not require a click animation for an action to feel responsive; the action's normal pressed/selected/loading feedback remains authoritative.
- The default hover behavior is not a keyboard-focus behavior. Where an icon animation is deliberately tied to keyboard focus or click, use the documented imperative handle or the `useIconHover` hook for its supported hover/click triggers inside a Client Component. The hook's documented trigger values are `hover`, `click` and `both`; do not assume it provides a focus trigger.
- Focus rings, accessible names, pressed/selected state and server-confirmed status must work without animation.
- Do not use icon animation as the only indication of payment, legal, authorization or workflow state.
- Keep the default library motion at its reviewed speed. Adjust `duration` only for a documented icon/context reason; do not create per-instance timing inconsistency.

### 20.5 Accessibility, reduced motion and licensing

- Every icon-only button/link receives its accessible name from the interactive control. The icon artwork alone is not the control's name.
- Hide decorative icons from the accessibility tree when adjacent text already supplies the meaning. Verify the rendered SVG/wrapper semantics; do not assume an icon component automatically has the correct ARIA behavior.
- Pair status icons with approved text/shape cues; color and movement alone never communicate meaning.
- AnimateIcons includes reduced-motion behavior. Still verify the composed Nestora control with `prefers-reduced-motion: reduce`; app-level animation around the icon must also respect the preference.
- The package is MIT-licensed. Its published third-party notices identify Lucide shapes under ISC, Feather-derived shapes under MIT and Hugeicons shapes under MIT. Preserve the package's `LICENSE` and `THIRD_PARTY_NOTICES.md` in the dependency/license inventory and any copied-source distribution.
- If an individual icon is copied through the AnimateIcons CLI or shadcn registry instead of using the package, preserve the relevant license/attribution and track the copied source. Do not silently fork or edit icon path/motion data.

Exact dependency version, export paths, peer compatibility, build output and license inventory are checked again during implementation. No icon dependency is installed by this document.

---

## 21. Motion and animation system

Motion supports understanding and feedback. It is never decorative without purpose.

### 21.1 Durations

~~~~css
--ds-duration-fast: 120ms;
--ds-duration-normal: 180ms;
--ds-duration-slow: 240ms;
--ds-duration-emphasis: 320ms;
~~~~

### 21.2 Easing

~~~~css
--ds-ease-standard: cubic-bezier(.2, 0, 0, 1);
--ds-ease-enter: cubic-bezier(0, 0, .2, 1);
--ds-ease-exit: cubic-bezier(.4, 0, 1, 1);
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
--ds-chart-1: #263B52;
--ds-chart-2: #8A5A18;
--ds-chart-3: #075B70;
--ds-chart-4: #245B8E;
--ds-chart-5: #A45138;
~~~~

### 22.2 Dark chart series

~~~~css
--ds-chart-1: #C7D5E3;
--ds-chart-2: #DAB878;
--ds-chart-3: #8BD5E7;
--ds-chart-4: #AFC8FF;
--ds-chart-5: #FFAAA3;
~~~~

Use consistent chart semantics. Every chart must support responsive rendering, dark mode, accessible labels, tooltips, legends, empty states, loading states, appropriate numeric formatting, clear units and non-color differentiation where necessary.

Do not assign random colors to the same metric across different pages. Chart colors are not permission to use prohibited brand colors elsewhere or to label a semantic success state green. The dark-theme warm-coral chart-5 value is a chart-only data-series exception; it is not a brand color or a semantic status color (see Section 22.3).

### 22.3 Chart grammar and presentation

- Choose chart type by the question: line for change over time, bar for category comparison, stacked bar only for meaningful part-to-whole comparisons, and donut only for a small number of mutually exclusive parts with a visible total.
- Use the same metric-to-series mapping across routes and periods. Do not change series colors to make one chart more decorative.
- Axis labels, units, date basis, aggregation period and comparison baseline must be visible in the chart title/subtitle or adjacent explanatory text.
- Grid lines are low-emphasis and subordinate to data. Avoid unnecessary 3D, gradients, heavy outlines and chart-area decoration.
- Tooltips show exact formatted value, series name and relevant date/category. They must be keyboard/touch accessible and must not be the only way to read a data point.
- Legends use clear labels and are interactive only when filtering behavior is discoverable and keyboard-operable.
- Each chart has a concise text summary or accessible data table/list alternative for values and trend. Color alone never distinguishes series.
- Empty, loading, partial, stale and failed states are distinct. Partial/stale charts communicate scope and freshness; a failed request must not be drawn as a zero-value chart.
- Responsive charts may reduce tick frequency and reflow legends but must not remove units, required data labels or accessible alternatives.
- Respect reduced motion: render final data immediately or use a non-motion state change when motion is reduced.

The dark palette's `--ds-chart-5: #FFAAA3` is a chart-only warm-coral series color paired with the light palette's `--ds-chart-5: #A45138`. It is not a brand accent, status color or CTA color and does not permit pink elsewhere. Verify contrast and distinguishability in rendered charts before release.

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
| Proposed dark success #8BD5E7 | Proposed success bg #18313A | 8.30:1 | Passes normal-text threshold (proposal) |
| Proposed dark warning #F2C879 | Proposed warning bg #352A18 | 8.90:1 | Passes normal-text threshold (proposal) |
| Proposed dark danger #F18A83 | Proposed danger bg #382126 | 6.16:1 | Passes normal-text threshold (proposal) |
| Proposed dark info #AFC8FF | Proposed info bg #1D2D43 | 8.30:1 | Passes normal-text threshold (proposal) |
| Proposed dark neutral #C5CCD5 | Proposed neutral bg #25313F | 8.16:1 | Passes normal-text threshold (proposal) |
| Proposed success border #4F9AAA | Dark selected surface #29394C | 3.66:1 | Exceeds 3:1 non-text target (proposal) |
| Proposed warning border #B1843F | Dark selected surface #29394C | 3.50:1 | Exceeds 3:1 non-text target (proposal) |
| Proposed danger border #CE7771 | Dark selected surface #29394C | 3.64:1 | Exceeds 3:1 non-text target (proposal) |
| Proposed info border #6E8FC4 | Dark selected surface #29394C | 3.58:1 | Exceeds 3:1 non-text target (proposal) |
| Proposed neutral border #8291A1 | Dark selected surface #29394C | 3.65:1 | Exceeds 3:1 non-text target (proposal) |
| Light focus ring `#245B8E` | Light canvas `#F7F5F0` | 6.51:1 | Exceeds 3:1 non-text contrast target |
| Light focus ring `#245B8E` | Light selected surface `#EAF0F5` | 6.17:1 | Exceeds 3:1 non-text contrast target |
| Dark focus ring `#AFC8FF` | Dark canvas `#111923` | 10.55:1 | Exceeds 3:1 non-text contrast target |
| Dark focus ring `#AFC8FF` | Dark selected surface `#29394C` | 7.02:1 | Exceeds 3:1 non-text contrast target |

### 23.3 Contrast caveats and required validation

- The light muted-text/canvas pair has limited margin above 4.5:1; do not reduce its contrast through opacity or overlays.
- The brass gradient cannot use one text color across its full range. Keep text on a solid surface or a validated overlay.
- The ambient and warm radial gradients are translucent; validate actual composited backgrounds.
- Proposed dark semantic status values pass the static pair checks shown above, but remain pending owner approval and rendered verification before implementation.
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

### 24.5 Product-shell visual contracts

These shells share one token/component system but do not share one navigation layout. Exact route ownership, navigation groups and permissions remain in UI-ROUTES-AND-NAVIGATION.md.

#### Organization workspace — owner and staff

**Desktop (1024px and above)**
- Use one shared organization workspace shell for owners, managers, accountants and operations staff. Role labels do not create separate brands or layouts.
- Persistent sidebar width is 248px; optional collapsed rail is 76px. The 64px header spans the content region and stays visually distinct from the page canvas.
- Sidebar top region contains the Nestora identity and current workspace selector. Navigation uses grouped labels, compact icons and one clear active treatment.
- Header contains page/context title or breadcrumb, contextual property selector only where the route needs it, notification entry, approved help entry and account menu.
- Content uses the responsive grid and gutter contract in Section 13.6. Page title and primary action align to one baseline where the task permits it.
- The main surface remains neutral. Use cards for coherent groups; tables and work areas may sit directly on the page canvas.

**Tablet and mobile (below 1024px)**
- Replace the permanent sidebar with an overlay navigation drawer. Do not squeeze the 248px sidebar into the content grid.
- Use a 56px compact top bar on mobile; keep page title/context and one high-priority action visible where space allows.
- Drawers show the same capability-filtered navigation groups as desktop. The drawer closes after navigation and restores context on dismissal.
- Do not introduce a second bottom navigation for the organization workspace by default; its information architecture is broader and permission-dependent.

**Owner/staff variation**
- Owner and staff use the same shell geometry. Server-derived navigation capabilities determine which destinations/actions are present.
- Owner dashboards may emphasize portfolio, occupancy and financial oversight. Staff landing pages may emphasize assigned properties/tasks and operational queues.
- A permission-denied state is not a disabled-looking substitute for authorization. Do not render a protected action as available and then merely hide its result.

#### Tenant portal

**Desktop and tablet**
- Use a simpler portal shell with a compact top header and restrained horizontal or compact secondary navigation. Do not copy the organization workspace sidebar density.
- Keep a centered content measure (normally up to 960px) for tenancy, invoices, payment history and maintenance tasks. Detail documents may use a wider reading surface when necessary.
- Tenant home prioritizes current tenancy, amount due/next due date when valid, outstanding actions, recent payment/receipt and maintenance status.
- Keep agreement, deposit, notice and notification access discoverable without presenting every item as a separate top-level destination.

**Mobile**
- Use a compact 56px header and a five-destination bottom navigation aligned to the route document: Home, Rent/Invoices, Payments, Maintenance and Account.
- Secondary destinations remain reachable from the relevant page/context menu. Do not hide a required payment or maintenance action behind hover.
- Bottom navigation respects safe areas and never covers the page's final action or focused control.
- Financial summaries use a clear amount, currency and due/status label. Never use color alone or a green success metaphor.

#### Public rental marketplace

**Shared header**
- Public pages use a compact 64px desktop header and 56px mobile header. It contains the approved brand mark/wordmark, rental discovery entry, approved informational links and sign-in/account action.
- Public navigation must not resemble a privileged administration toolbar. Keep account state and owner workspace entry clearly separated.
- Avoid an oversized marketing header on search/result/detail routes; discovery controls and content take precedence.

**Search and results**
- Search controls form one coherent region: location/query, property type or key filters, and a clear submit action. Advanced filters live in an anchored panel or responsive sheet.
- Desktop results may use a filter column and results area; tablet uses a compact filter row/drawer; mobile uses a filter-sheet trigger and horizontally scrollable removable filter chips.
- Default result grid: three columns at wide desktop, two columns at tablet/medium desktop, one column on narrow mobile. A map/list split is a feature decision and must preserve the result list and accessible location information.
- Results show listing freshness/availability only from an authoritative published state. Do not imply live availability from stale cached text.
- Listing cards use the dedicated contract in Section 25.2.

**Property detail**
- Use a dominant image gallery with clear photo count/navigation and a distinct information column on wide screens. On mobile, place title, location, price and primary inquiry/visit action before long descriptive content.
- Keep monthly rent, deposit, maintenance charges and other fees distinct. Never compress different charge types into one unlabeled price.
- Owner identity/contact details follow public marketplace and privacy rules; visual prominence does not authorize exposing private fields.
- Application and visit-request actions use explicit labels and show pending/confirmed/failed outcomes without optimistic success.

#### Platform administration

**Desktop**
- Use a distinct administration shell with a 248px navigation sidebar and 64px header. It may share geometry with the organization workspace but must not reuse its organization/property context selector.
- Show the current platform security context and environment clearly. Privileged actions, step-up state and approval-required actions use explicit text and consistent warning/destructive hierarchy.
- Separate platform subscriptions/finance, support, moderation, grants and audit areas through navigation grouping and page headings; do not merge them into customer rental ledgers.
- Dense operational tables may use compact rows only when keyboard/touch targets remain usable.

**Tablet and mobile**
- Use the overlay navigation drawer rule below 1024px. High-risk actions remain explicit and do not rely on hidden hover menus.
- Keep security context, selected organization (where an approved support workflow permits it) and step-up expiry visible at the point of action.
- Do not create an alternate color palette for admin. Distinction comes from shell structure, labels, permissions and information hierarchy.

#### Shared shell rules

- The same semantic tokens and focus system apply to all shells. No shell defines private HEX colors or a competing radius/spacing scale.
- Active route, selected property/context, unread notifications and pending tasks use different visual patterns so they are not confused.
- Sidebar collapse state is a presentation preference only; it never controls permission or resource scope.
- Shell loading uses stable structural placeholders; do not render a successful dashboard layout with fabricated metrics.
- Every shell has a deliberately designed empty, loading, error, no-access and session-expired state. Keep global navigation stable where the route/security model permits it, while clearly communicating the page state.
- Header actions keep stable intrinsic sizing. On narrow viewports, move secondary actions into a labelled menu rather than shrinking, wrapping or stretching every button.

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

### 25.1 Shared primitive composition

The generic component catalogue above is the minimum set, not a limit on the product. Add a shared primitive only when its appearance/interaction contract is stable across at least two feature contexts. A similar-looking feature control may remain feature-owned when its semantics differ.

All shared controls inherit these rules:
- Use semantic design tokens; component-specific tokens require a documented repeated need.
- Default to intrinsic sizing. A parent layout decides when a control becomes full-width.
- Use visible hover, pressed, focus-visible, selected, disabled, read-only, invalid and loading states where those states apply.
- Disabled styling must preserve legibility and must not be the sole explanation for why an action is unavailable.
- Do not use opacity as the only disabled/selected/error distinction.
- Preserve control dimensions when icons, validation or loading indicators appear.
- Check every variant in light and dark themes, narrow layouts and 200% zoom.
- Accessible semantics, keyboard behavior, names and announcements remain governed by ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md.

### 25.2 Property listing card and image gallery

**Property listing card**
- Default image ratio is 4:3 with a stable media frame and cover cropping. The source crop must not cut off important property evidence; never stretch imagery.
- The media region occupies the top of the card. The content region presents listing title, locality, key property facts, rent with a clear billing basis (for example, per month), then a restrained secondary action.
- Rent is the strongest financial value. Deposit, maintenance charges, furnishing, bedrooms and area remain separate labelled facts when present.
- Show only the most useful two or three attributes on the card. Additional amenities belong on the detail page.
- Availability/published status is displayed only from the authoritative marketplace state. A badge must never claim that a unit is available merely because a photo/listing is present.
- Use a neutral surface and subtle border. Hover may strengthen the border or surface slightly; do not add a large shadow, continuous animation or gradient overlay by default.
- Entire-card navigation is acceptable only when nested actions remain independently operable and the accessible name describes the listing. Do not create nested interactive controls.
- Missing images use a designed neutral placeholder with meaningful alternative text when the image conveys information; never show a broken-image icon or collapse the card.

**Property image gallery**
- Desktop uses one dominant image and a small, consistent set of previews/count controls; align the image area with the listing information column.
- Mobile prioritizes the primary image and a visible photo count with explicit previous/next controls. Swipe may supplement but never replace buttons.
- Opening an image viewer uses the dialog/overlay contract, shows current index/total, supports close and previous/next, and preserves focus on close.
- Informative images require appropriate alternative text from approved listing content or a documented neutral fallback. Decorative duplicates are hidden from assistive technology.
- Loading, failed and unavailable media retain gallery dimensions. Do not expose private originals, upload paths or unapproved metadata.

### 25.3 Search, filters and property discovery

- Search includes a visible label or accessible name, a clear input affordance and an explicit submit path. Do not rely exclusively on placeholder text.
- Selected filters are reflected as labelled removable chips and in the filter control's selected count where useful.
- Mobile advanced filters open in a viewport-safe sheet with Apply and Clear actions. Show whether changes are draft or already applied.
- Sorting is a separate control from filtering and communicates its current choice.
- Result count is not an availability guarantee. Empty results, failed search, loading and no matches after filters use different messages.
- Map/list layouts keep textual address/location context available; a map pin alone is not the only representation.

### 25.4 Financial, date and identity presentation

- Currency/amount display pairs the amount with its source currency or an unambiguous currency symbol/context. Currency, precision and source semantics come from the financial/domain owner.
- Monetary values use tabular numerals and consistent alignment. Never clip the last digit, currency marker or sign. For narrow layouts, wrap the supporting label before truncating the amount.
- Date-only values are displayed as dates, not converted instants. Timestamped activity shows relevant timezone context when ambiguity matters.
- Payment status, invoice settlement, refund progress, deposit liability and reconciliation state use domain-approved labels from the owning state/business documents. Never reduce an unknown outcome to Failed or Paid.
- Person identity rows use avatar/initial fallback, display name, optional role/context label and only those contact details the current viewer may access.
- Property, tenant and organization names may wrap at word boundaries; identifiers and long email/phone strings use a deliberate break/truncate strategy with a way to inspect the full value.

### 25.5 Table toolbar, selection and pagination

- A table toolbar groups search, filters, sorting, column options and create/export actions by task. The primary action is visually singular.
- Bulk actions are hidden or disabled until there is a selection; show the selected count and action scope.
- Select-all must state whether it selects the current page or every matching result. Never imply cross-page selection when only visible rows are selected.
- Preserve safe query state when a record is opened and the user returns to the list.
- Pagination and page-size controls remain reachable on mobile; do not place them beyond a wide table's horizontal scroll area.
- Export actions communicate selected date range/scope and any permission restrictions before generation.

### 25.6 Images and non-logo assets

- Property photography is content, not decoration: retain aspect ratio, predictable crop, responsive source sizing and appropriate alternative text.
- Use approved brand illustration only for onboarding, marketing or empty states where it adds meaning. It must not replace an action label or error explanation.
- Do not use emoji as property imagery, company logos, status icons or substitute UI controls.
- Avatar fallback, empty-state illustration and property-image placeholder share the token system but use distinct semantics.
- Remote or uploaded media is untrusted content; scanning, transformation, access and security rules remain in FILE-STORAGE.md and SECURITY.md.
- No logo, photography pack, illustration set or font asset is approved merely because this document describes its visual treatment.

### 25.7 Empty, loading, stale and error patterns

- **Empty:** explains why no records exist and, when permitted, provides one relevant next action.
- **No results:** explains that the query/filter combination returned nothing and offers a clear reset/edit path.
- **Loading:** uses content-shaped skeletons only where expected structure is known. Use a spinner for a bounded action, not as a replacement for a page layout.
- **Partial:** indicates which content is unavailable while preserving usable data that has loaded.
- **Stale:** labels last-updated context when data freshness matters; do not present stale financial/availability values as current.
- **Error:** explains the failed task and a safe retry/recovery path. Do not display raw stack traces, provider payloads or internal IDs.
- **No access:** distinguishes permission denial from empty data without revealing the existence or details of a concealed resource.
- **Session expired:** preserves a safe return path without showing private page data beneath a misleading success state.

These patterns are visually distinct but remain within the same neutral/status token rules. The owning feature provides the authoritative reason and next action.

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
| DS-001 | Dark semantic status foreground/background/border tokens | Proposed five-state foreground/background/border set with measured static contrast; pending design and accessibility owner approval | Theme token implementation |
| DS-002 | Manrope and Noto Sans Devanagari delivery and asset compliance | Official Google Fonts metadata confirms OFL 1.1, variable weight axes and required subsets; preferred next/font/google build-time self-host path documented. Exact loader exports, preload behavior, license-notice inclusion and runtime glyph/fallback checks remain pending | Font integration and release verification |
| DS-003 | AnimateIcons React package and icon collection policy | `@animateicons/react@0.13.0` reviewed; Lucide-style collection is the default and Huge is selective. MIT package with Lucide/Feather/Hugeicons third-party notices; per-icon ESM imports required for Next App Router. Package remains uninstalled; exact peer/build/license verification is an implementation gate | Component implementation and release inventory |
| DS-004 | App-level Motion for React package and runtime strategy | AnimateIcons bundles its own icon-motion runtime; no separate Motion package is required for icons. App-level orchestration may use Motion for React only if a concrete layout/gesture/exit need justifies it; package version, duplicate-runtime/bundle impact and React/Next compatibility remain unverified | Animated layout/interaction implementation |
| DS-005 | Theme preference persistence | Single `nestora_theme` browser cookie selected; account-level sync excluded | Theme controller implementation |
| DS-006 | Contrast validation of all interactive, disabled, focus and gradient combinations | Static subset measured; rendered checks pending | Accessibility release review |
| DS-007 | Chart-library choice and data-accessible fallbacks | Design tokens specified; library not selected here | Analytics UI implementation |
| DS-008 | Brand logo/mark and favicon assets | Not supplied in repository audit | Brand asset implementation |
| DS-009 | Dark semantic status contrast evidence | Static proposed text/background and border/surface ratios documented; rendered checks across component states remain open | Dark status component implementation and accessibility review |
| DS-010 | Root theme bootstrap versus Next.js Cache Components and CSP | Proposed one same-origin beforeInteractive bootstrap; root server rendering must not read the theme cookie. Verify first-paint timing on Next.js 16.4.6 and obtain Security approval for script-src authorization without broadening policy or forcing request-time rendering | Theme bootstrap implementation and CSP release review |
| DS-011 | Semantic status border tokens and Tailwind class composition | Separate light and proposed dark border variables plus distinct Tailwind foreground/background/border utility names are documented; pending owner approval and generated-utility verification | Status component implementation |

A gate may be closed only by recording a decision and evidence in the relevant owning document. A planned package or design value is not installed or implemented merely because it appears in this table.

---

## 28. Implementation sequence

Implementation remains outside the current documentation-only phase. When explicitly authorized, follow this sequence:

1. Reconfirm repository branch, working tree, package manifest and installed framework versions.
2. Re-read AGENTS.md and the installed Next.js documentation relevant to the planned changes.
3. Resolve DS-001 and DS-006; confirm DS-002's installed loader behavior, generated font assets, OFL notice inclusion and script rendering before font integration.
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

### Product shells and patterns
- Owner/staff share one capability-driven organization shell; tenant, marketplace and platform administration have distinct shell contracts.
- Desktop, tablet and mobile shell behavior matches Section 24.5.
- Marketplace listing cards, image galleries, filters and property detail layouts follow Section 25.2–25.3.
- Specialized inputs, uploads, identity rows, table toolbars and pagination follow their component contracts.
- Tables, charts, empty, loading, stale and error states follow their detailed patterns.
- Focus-ring contrast passes on all supported surfaces and selected states.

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
