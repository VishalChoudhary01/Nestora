# Nestora — Design and Inclusive Design Documentation

**Folder:** `docs/design/`  
**Status:** Canonical documentation grouping; implementation remains unauthorized  
**Product direction:** Architectural Ink & Brass

This folder contains the design-owned source-of-truth documents for visual identity, UI appearance, inclusive interaction, design implementation planning and the theme-bootstrap decision. Moving a specification here changes documentation organization only; it does not create source-code folders or imply that the described UI exists.

## Document map

| Document | Ownership |
|---|---|
| [Design System](DESIGN-SYSTEM.md) | Canonical brand identity, color and semantic tokens, typography, themes, responsive rules, product shells, components, AnimateIcons policy, motion, charts and visual accessibility pairings. |
| [Accessibility and Inclusive Design](ACCESSIBILITY-AND-INCLUSIVE-DESIGN.md) | Cross-client accessibility requirements, keyboard/focus, assistive technology, forms, financial data, reduced motion, native accessibility, testing and release evidence. |
| [Implementation Guide](DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md) | Future file-by-file implementation order, source ownership, CSS/Tailwind mapping, dependency rules and acceptance checks. |
| [Repository Audit](DESIGN-SYSTEM-IMPLEMENTATION-AUDIT.md) | Observed repository baseline, design-document ownership, gaps, open gates and implementation boundary. |
| [ADR-023 — Theme Bootstrap](ADR-023-THEME-BOOTSTRAP.md) | Detailed proposed browser theme initialization decision, static-shell/cache constraints, CSP conditions and acceptance evidence. |

The global [ADR register](../ADR.md) retains the ADR-023 catalogue entry and links to its detailed record here.

## Source-of-truth boundaries

The following documents intentionally remain in the parent `docs/` folder because their primary ownership is broader than visual design:

- [Frontend Architecture](../FRONTEND-ARCHITECTURE.md) owns App Router composition, Server/Client boundaries, data flow and feature ownership.
- [UI Routes and Navigation](../UI-ROUTES-AND-NAVIGATION.md) owns route hierarchy, screen ownership, capability-driven navigation and direct-link rules. This folder's Design System owns only visual shell treatment.
- [Localization and Internationalization](../LOCALIZATION-AND-I18N.md) owns locale negotiation, translation catalogues, script selection and localized formatting. The Design System owns font and visual typography tokens.
- [Folder Structure](../FOLDER-STRUCTURE.md) owns repository and source-code folder architecture.
- [Testing](../TESTING.md) owns test tooling and execution strategy; this folder specifies visual/accessibility acceptance evidence.
- [Implementation Roadmap](../IMPLEMENTATION-ROADMAP.md) owns project milestones and release sequencing.
- [Security](../SECURITY.md) and [Deployment](../DEPLOYMENT.md) own CSP policy and release enforcement. ADR-023 does not override them.

## Remaining design and implementation gates

These are remaining approval or verification requirements after the scoped semantic status-token implementation. The status CSS foundation and shared mapping are implemented; rendered product components do not yet exist.

| Gate | Current state | Required to close |
|---|---|---|
| DS-001 / DS-009 / DS-011 — dark semantic status values and borders | Approved five-state values and role-specific Tailwind mappings are implemented in app/globals.css. | Verify generated utilities and rendered use. Supplied dark borders are below 3:1 and must remain decorative; status labels/icons must convey meaning. |
| DS-002 — fonts | Manrope and Noto Sans Devanagari sources, OFL 1.1 terms, variable ranges and preferred delivery are documented. | Verify installed Next.js loader behavior, acquire pinned assets, retain required license notices and test glyph/fallback/preload behavior. |
| DS-003 — AnimateIcons | `@animateicons/react@0.13.0` is reviewed; Lucide-style is default and Huge is selective. | Install only after authorization; verify peer compatibility, ESM imports, production tree-shaking/bundle output and third-party notices. |
| DS-004 — app-level motion | AnimateIcons includes its own icon-motion runtime. | Decide whether wider Motion for React orchestration is actually needed; verify version, client-boundary impact and duplicate-runtime cost before adding it. |
| DS-005 — theme preference | `nestora_theme` browser preference contract is documented. | Implement one controller only after the theme-bootstrap and CSP gate is accepted. |
| DS-006 — complete visual contrast | A static subset and proposed focus/status pairings are documented. | Test all interactive, disabled, focus, selected, gradient, semantic and both-theme combinations in rendered components. |
| DS-007 — charts | Chart grammar and accessible alternatives are specified; no library is selected. | Select a library only after the product's data/accessibility needs and bundle impact are reviewed. |
| DS-008 — brand assets | No approved Nestora logo/mark/final favicon was present in the repository audit. | Obtain approved assets and usage rights; do not substitute generated placeholders. |
| DS-010 — theme bootstrap | ADR-023 proposes a same-origin `beforeInteractive` bootstrap while keeping server output independent of the preference cookie. | Verify first-paint, Cache Components, hydration and blocked-script fallback behavior on installed Next.js 16.4.6; obtain Security approval of CSP script authorization. |
| Visual and accessibility release evidence | Contracts and test matrices are documented, not executed. | Validate all four product shells, responsive widths, keyboard/screen-reader behavior, reduced motion, zoom/reflow and contrast on actual rendered screens. |

## Scoped implementation boundary

The current authorization covers only the semantic status-token foundation and the shared presentation mapping in app/globals.css and lib/status.ts. It does not authorize dashboard/product screens, new status components, theme preference/bootstrap, font/icon/motion integration, dependencies, lockfiles, configuration, migrations or infrastructure. A token implementation does not prove that a rendered UI component has passed visual or accessibility verification.

All later work remains gated until separately authorized. Update the owning documents with actual test/build evidence and do not mark rendered checks complete merely because static token calculations pass.
