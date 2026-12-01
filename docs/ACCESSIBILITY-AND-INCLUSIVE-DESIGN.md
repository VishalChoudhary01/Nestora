# Nestora — Accessibility and Inclusive Design Specification

**Status:** Target engineering and quality contract; legal applicability and formal conformance claims require qualified review  
**Applies to:** Public marketplace, authenticated web workspace, tenant portal, platform administration, generated documents, notifications and future Expo/React Native app  
**Engineering baseline:** WCAG 2.2 Level AA for web content; apply WCAG2ICT guidance and Indian ICT accessibility standards to native software/documents as applicable  
**India reference:** Rights of Persons with Disabilities Act, 2016; Rights of Persons with Disabilities Rules, 2017 as amended; BIS IS 17802 (Part 1):2021 and Part 2:2022; GIGW 3.0 where its government-site scope is relevant  
**Product principle:** Accessibility is a release requirement and product quality attribute, not a visual polish phase

**Source-of-truth ownership**
- PRD.md owns product scope, actor workflows and customer outcomes.
- FRONTEND-ARCHITECTURE.md owns web component and rendering boundaries.
- UI-ROUTES-AND-NAVIGATION.md owns route and navigation behavior.
- FRONTEND-STATE-MANAGEMENT.md owns loading, pending, error, conflict and cache states.
- MOBILE-APP-ARCHITECTURE.md owns native platform behavior and device support.
- LOCALIZATION-AND-I18N.md owns language, script, translation and RTL semantics.
- Design tokens and approved component specifications own visual tokens; this document owns accessibility requirements for them.
- API-CONTRACTS.md and ERROR-HANDLING.md own server validation and machine-readable errors.
- FILE-STORAGE.md and REPORTING-AND-ANALYTICS.md own private documents, data tables and export semantics.
- TESTING.md owns test tooling and execution tiers.
- LEGAL-AND-COMPLIANCE-CHECKLIST.md owns legal applicability, current standards review and legal sign-off.
- IMPLEMENTATION-ROADMAP.md owns delivery sequence and acceptance evidence.

> This is a target engineering specification. It does not claim that Nestora currently conforms to WCAG, BIS IS 17802, GIGW or any legal accessibility obligation; no audit, certification, accessibility statement or assistive-technology test is implied. A selected engineering target does not itself establish legal compliance. Qualified counsel must assess the scope of the RPwD Act/Rules and applicable standards for each entity, product surface and service.

---

## 1. Purpose

Nestora is a rental property operating and discovery platform used by property owners, staff, tenants, applicants, rental seekers and platform operators. Users may access the product with different visual, auditory, motor, speech, cognitive, learning or neurological needs; with temporary or situational impairments; and through varied devices, languages and assistive technologies.

The product must allow users to discover properties, manage tenancies, understand invoices, pay rent, request maintenance, upload documents and obtain support without relying on one sense, input method, device orientation, motor capability or speed of interaction.

This specification establishes:
1. A standards and legal-review framework without unsupported compliance claims.
2. Design-system and component requirements for web and native clients.
3. Keyboard, focus, screen-reader, contrast, typography, motion and responsive behavior.
4. Accessible forms, validation, status feedback, financial information, charts, maps and documents.
5. Web and React Native implementation patterns.
6. Automated, manual, assistive-technology and user testing requirements.
7. Defect severity, release gates, ownership and evidence.

## 2. Non-negotiable principles

1. **Accessibility starts in design.** Do not wait for final QA to discover inaccessible interaction patterns.
2. **Semantic controls first.** Use native HTML controls/elements and platform-native accessibility APIs before building custom widgets.
3. **Every function has multiple usable paths.** Do not require only pointer, drag, color perception, sound, speech, biometrics or precise timing.
4. **Visible and programmatic meaning agree.** Labels, roles, values, state, focus and accessible names must describe the same thing.
5. **Status is not color alone.** Error, overdue, paid, pending, unknown and permission states need text or another perceivable signal.
6. **No keyboard traps.** Every interaction can be entered, understood, operated and exited.
7. **Focus is deliberate.** Opening, closing, navigating and submitting must leave focus in a predictable and useful location.
8. **Zoom and text scaling are first-class.** Content remains usable at increased text sizes and narrow viewports without clipping or loss.
9. **Motion respects user preferences.** Reduced-motion preferences are honored; motion never hides state or delays an essential task.
10. **Errors are recoverable.** Explain what happened, identify the affected field/action and give a safe next step.
11. **Time limits are adjustable or avoidable.** Do not silently expire forms or workflows while a user is reading or using assistive technology.
12. **Financial truth remains explicit.** A screen reader user must distinguish amount due, payment pending, payment outcome unknown, confirmed receipt and completed refund.
13. **Privacy and accessibility coexist.** Do not expose tenant or financial data through accessibility labels, notifications or public accessibility trees when the user is not authorized.
14. **Localization is part of accessibility.** Translate labels/help/errors, support script/font coverage and avoid language-specific layout assumptions.
15. **Automated checks are not enough.** Critical journeys require manual keyboard and assistive-technology testing.
16. **No false certification.** A passing axe scan or chosen WCAG target does not justify a public conformance claim.

## 3. Standards, Indian legal context and applicability

### 3.1 WCAG 2.2 Level AA — engineering target

Use WCAG 2.2 Level AA as the default engineering target for Nestora web content and interactive web applications. This includes all applicable Level A and Level AA success criteria, not just a contrast scan or a selected subset.

WCAG 2.2 is a W3C Recommendation. It adds criteria including Focus Not Obscured, Focus Appearance (AAA), Dragging Movements (AA), Target Size (Minimum) (AA), Consistent Help, Redundant Entry and Accessible Authentication (Minimum). A project may adopt additional AAA outcomes where useful, but must not call a partial AAA subset “AAA conformance”.

The chosen target is a product quality baseline. Legal counsel must determine whether a different or additional standard is required for a particular business, user group, document, service or jurisdiction.

### 3.2 India — RPwD Act and Rules

Section 42 of the Rights of Persons with Disabilities Act, 2016 addresses access to information and communication technology and accessible formats. Rule 15 of the Rights of Persons with Disabilities Rules, 2017 was amended by G.S.R. 359(E), dated 10 May 2023. The amendment inserts requirements referring websites, apps, ICT-based public facilities/services and other specified ICT products/services to Indian Standards **IS 17802 (Part 1):2021** and **IS 17802 (Part 2):2022**, as amended.

Nestora must not make an unsupported blanket statement that a provision either applies or does not apply to this private SaaS. Legal counsel must assess:
- the exact product/service categories and legal entity in scope;
- the meaning and reach of amended Rule 15 for Nestora's public marketplace, workspace, tenant portal, native app, documents and support channels;
- applicable standards, conformity process, exceptions, enforcement and any later amendment;
- whether any sector-specific or State/contractual requirement adds obligations.

The BIS standards are not interchangeable with a WCAG checklist. Obtain and review the applicable standard text and its conformity-determination method; do not claim that passing WCAG 2.2 AA automatically proves IS 17802 conformity.

### 3.3 GIGW 3.0

GIGW 3.0 is the Government of India guideline for government websites and apps. Its accessibility chapter adopts WCAG 2.1 Level AA-oriented criteria. Nestora is a private product, so GIGW must not be described as automatically binding solely because Nestora operates in India. Use it as a useful local reference where appropriate; counsel must confirm any direct contractual, government-client or statutory reason it applies.

If Nestora later supplies a government department or government-controlled website/app, the applicable procurement, contract, GIGW and STQC Website Quality Certification requirements must be reviewed separately. Do not imply STQC certification has been obtained.

### 3.4 Native apps and non-web documents

W3C's WCAG2ICT Group Note explains how WCAG 2.0/2.1/2.2 criteria can be interpreted for non-web software and documents. It is informative guidance, not a normative standard or certification. Use it alongside:
- applicable IS 17802 requirements;
- iOS accessibility APIs and VoiceOver behavior;
- Android accessibility APIs and TalkBack behavior;
- React Native accessibility documentation;
- platform-specific accessibility guidance;
- PDF/document accessibility requirements approved for the document class.

### 3.5 Standards change control

The Legal/Compliance owner records current instrument versions, effective dates and applicability decisions. Engineering updates the mapping and test plan when a standard changes. Do not silently replace a legally applicable Indian standard with a newer WCAG version or assume that “latest” is automatically the legally required version.

## 4. Accessibility outcomes and user needs

Design and test for users who may:
- use a screen reader or braille display;
- use screen magnification, zoom or large text;
- have low vision, color-vision differences or photosensitivity;
- be deaf or hard of hearing;
- use voice control, speech input or switch access;
- navigate only by keyboard, external keyboard, switch or alternative pointer;
- have limited reach, dexterity, tremor, fatigue or motor control;
- need more time to read, understand or complete a process;
- use cognitive/learning support, plain language or predictable interaction;
- use a small screen, low bandwidth, old device or one-hand operation;
- use Hindi or another supported script, mixed-direction text or non-Latin digits.

Do not infer a user's disability or collect disability information merely to personalize the UI. Provide system compatibility and user-controlled preferences where practical.

## 5. Accessibility ownership and design-system requirements

### 5.1 Ownership

- Product defines user tasks, required information and unacceptable barriers.
- Design defines hierarchy, focus, contrast, error, motion and responsive behavior.
- Engineering implements semantic structures, accessible interactions and state announcements.
- QA verifies automation, keyboard paths, screen readers, magnification and device behavior.
- Security/Privacy checks that accessible names, notifications and alternate views do not disclose protected data.
- Legal/Compliance determines standards and statutory applicability.
- Product/Engineering assign an accessibility owner who can block release for critical barriers.

### 5.2 Shared tokens

`DESIGN-SYSTEM.md` owns exact brand primitives, semantic token values and visual component pairings. `DESIGN-SYSTEM-IMPLEMENTATION-GUIDE.md` describes how those values are translated into the existing Tailwind CSS v4/global stylesheet during a later authorized implementation phase. This document owns accessibility requirements and validation evidence, not a duplicate palette.

The design system should define semantic tokens for:
- text primary/secondary/disabled and inverse text;
- surface/canvas/overlay and borders;
- focus indicator and focus-visible outline;
- success, warning, error, info and selected states;
- high-contrast and forced-colors behavior;
- motion duration/easing and reduced-motion alternatives;
- typography scale, line height and minimum text behavior;
- target size and inter-control spacing.

Do not rely on brand colors alone for semantic status. If a brand token cannot meet required contrast, use an accessible foreground/background pairing rather than weakening the requirement.

### 5.3 Component contract

Every reusable interactive component documents:
- semantic role and accessible name;
- keyboard and platform interaction model;
- state exposure (expanded, selected, checked, disabled, busy, invalid);
- focus entry/exit and restoration;
- error/help/status announcement behavior;
- high zoom and text scaling behavior;
- reduced-motion behavior;
- test cases and known platform exceptions.

A component is not “accessible” solely because it has an ARIA label or React Native accessible property.

## 6. Semantic structure and reading order — web

- Use semantic landmarks: header, nav, main, complementary and footer as appropriate.
- Provide one clear page-level heading and a logical heading hierarchy; do not choose heading levels for visual size.
- Use native button for actions and anchor/link for navigation. Do not make a generic div act as a button when a native control exists.
- Use lists for lists, tables for tabular relationships, and labels for form controls.
- Associate visible text with the control it describes.
- Keep DOM order aligned with visual and task order; avoid CSS positioning that causes an illogical reading sequence.
- Use meaningful page titles and update them on client-side route changes.
- Ensure landmark names distinguish multiple navigation areas.
- Hide purely decorative content from assistive technology; never hide meaningful content merely to simplify the accessibility tree.
- Provide a skip link to main content and ensure it becomes visible on focus.
- Do not use heading, list or table semantics for visual decoration.

## 7. Keyboard and alternative input operation

All web functionality must be operable without a mouse.

Required behavior:
- Tab/Shift+Tab follow a predictable logical sequence.
- Enter activates links and buttons; Space activates buttons and appropriate controls.
- Arrow keys operate composite widgets according to their established pattern.
- Escape closes dismissible dialogs/menus where appropriate and returns focus safely.
- No keyboard trap, hidden focus target, focus-only unavailable action or time-sensitive key sequence.
- Shortcuts do not hijack browser/assistive-technology keys; provide a way to disable/remap applicable shortcuts.
- Dragging has a single-pointer alternative such as move up/down buttons, numeric fields or menu actions.
- Hover-only information is also available by focus and touch; tooltip content is not the only place for essential instructions.
- Multi-step gestures have an accessible alternative.

Test keyboard-only use from page load through authentication, search, application, tenancy, payment, maintenance, reporting and logout.

## 8. Focus visibility, order and management

- Keep focus visibly distinguishable in every theme and supported browser.
- Do not remove browser outlines without supplying an equivalent indicator.
- Focus indicators must not be obscured by sticky headers, drawers, banners, dialogs or floating controls.
- When a modal opens, move focus to an appropriate element inside it and contain it while open.
- When a modal closes, restore focus to the invoking control unless that control no longer exists.
- On route change, announce/update the page title and move focus to the main heading or main region according to the documented navigation pattern.
- After form errors, focus an error summary or the first invalid field; do not unexpectedly move focus during every keystroke.
- When an item is deleted or a row disappears, move focus to a sensible surviving control and announce the result.
- Keep focus visible during sticky/table scroll and responsive layout changes.
- Never visually hide keyboard focus to preserve a minimalist design.

The WCAG 2.2 Focus Not Obscured AA criterion applies to focus not being entirely hidden by author-created content; Nestora's design system should go further and avoid partial obstruction on critical controls.

## 9. Screen readers and accessibility semantics

Every actionable control must expose:
- role/type;
- accessible name;
- current value where relevant;
- state (selected, checked, expanded, invalid, disabled, busy);
- relationship to help text, error text and groups.

Implementation rules:
- Prefer visible labels; use visually hidden text only when no visible label is appropriate.
- Icon-only controls require a contextual accessible name, not a generic “button”.
- Decorative icons are hidden from the accessibility tree.
- Do not announce both icon label and visible text twice.
- AnimateIcons motion is supplementary to the control's accessible name, focus and state. Verify its reduced-motion behavior in the composed component; do not rely on package defaults without testing.
- Use fieldset/legend or equivalent grouping for related controls.
- Use live regions/status announcements sparingly for asynchronous updates; avoid repeating entire page sections.
- Use assertive announcements only for urgent, time-critical information; routine updates use polite announcements.
- Announce meaningful loading completion, result count, save success, payment state and validation errors.
- Do not announce every timer tick, keystroke or background poll.
- Ensure charts, tables, menus and custom controls expose the actual data/interaction, not just a visual canvas.

Never place sensitive information in an accessible label if the user is not authorized to view that information. Accessibility is not an exception to data scope.

## 10. Color, contrast and non-color information

For the WCAG 2.2 AA web target:
- Normal text contrast: at least 4.5:1 against its background.
- Large text contrast: at least 3:1 (large-scale text is generally at least 18 pt regular or 14 pt bold).
- Essential non-text UI components and graphical objects: at least 3:1 against adjacent colors where the criterion applies.
- Use a visible focus indicator with sufficient contrast; verify the complete focus treatment.
- Do not use color as the only way to communicate status, chart series, validation, selection or required input.
- Pair color with text, icon/shape, pattern, line style or another visible cue.
- Do not place text over complex images unless contrast remains sufficient for every relevant state.
- Test disabled/inactive elements against applicable WCAG exceptions, but do not make low-contrast disabled text unreadable in critical workflows.
- Verify contrast in light, dark, hover, focus, selected, error and high-contrast/forced-colors modes.

Contrast values are not a substitute for readability, typography, spacing or user testing. Use actual rendered foreground/background pairs, including transparency and overlays.

## 11. Typography, zoom, reflow and responsive layout

- Support browser zoom to 200% without loss of content/functionality.
- Support WCAG 2.2 reflow at 320 CSS px width for vertically scrolling content without unnecessary two-dimensional scrolling.
- Allow text resizing and user text-spacing overrides without clipping, overlap or loss of controls.
- Use flexible heights, wrapping and logical spacing; avoid fixed-height cards/forms that cut off translated or enlarged text.
- Do not truncate critical financial, legal, property, status or error information without a way to reveal the full value.
- Tables may require two-dimensional scrolling where their tabular meaning requires it, but provide a useful responsive alternative or prioritized row/card presentation where possible.
- Support browser text-spacing adjustments: line height, paragraph spacing, letter spacing and word spacing.
- Do not lock orientation unless essential to the task; provide a usable landscape and portrait experience.
- Ensure dialogs fit within zoomed viewports and can scroll internally without trapping focus.
- Provide accessible names and labels that do not disappear when the visual field is filled.
- Avoid using text embedded in images for essential content.

Mobile layouts should reflow around user content, not only a fixed design viewport.

## 12. Pointer, touch and target size

- WCAG 2.2 AA Target Size (Minimum) generally requires pointer targets to be at least 24 by 24 CSS pixels unless a stated exception applies, including spacing or equivalent control.
- Nestora's preferred touch design target is larger—typically at least 44 by 44 CSS pixels for web and platform-appropriate points/dp for native controls—where space allows. This is a product recommendation, not a claim that WCAG requires 44 px.
- Keep adequate spacing between adjacent destructive or high-risk targets.
- Do not require path-dependent dragging; provide buttons, fields or menus as alternatives.
- Support pointer cancellation and avoid firing a destructive action on pointer-down alone.
- Make small icons part of a larger interactive target.
- Keep floating controls away from content, focus indicators and screen-reader interaction.
- Test one-handed mobile use without hiding important context.

## 13. Forms, inputs and validation

Every form must:
- have a clear title and purpose;
- provide a visible, programmatically associated label;
- identify required/optional fields in text and semantics;
- explain expected format and input purpose before error occurs;
- preserve valid input after recoverable errors;
- avoid placeholders as the only labels;
- use appropriate input types, autocomplete and input purpose;
- group related fields and provide logical field order;
- expose validation errors next to the field and in an error summary for complex forms;
- associate error/help text programmatically;
- identify errors in text, not only by border color;
- state how to fix each error;
- not clear all user-entered values after a server failure;
- avoid asking users to re-enter information already safely available.

High-risk forms (payments, refunds, role changes, agreement execution, beneficiary changes):
- show a concise review/confirmation step with clear amount, recipient, property and operation;
- label irreversible or externally effective actions;
- make status and consequences available in text;
- prevent accidental double submission;
- preserve the original operation identity after timeout;
- do not announce “success” before the server confirms the authoritative state.

## 14. Rental and financial data accessibility

Financial information must be readable and unambiguous in visual and screen-reader formats.

- Label currency and amount explicitly; do not rely on symbol alone in multi-currency views.
- Distinguish invoice total, amount paid, amount allocated, amount outstanding, deposit liability, refund requested and refund completed.
- State the relevant date basis and period (issue date, due date, received date, settlement date).
- Tables expose header relationships and row/column context.
- Avoid color-only “paid/overdue/pending” badges.
- Do not communicate a payment failure where the provider outcome is unknown.
- Do not visually hide fees, deductions, tax or currency details in collapsed content without a clear route to the full details.
- Provide an accessible text statement for complex payment/ledger breakdowns.
- Confirm dialogs restate the action and amount in a predictable reading order.
- For charts, provide equivalent data summaries and tables.
- Ensure invoice/payment export and generated PDFs have accessible structure and selectable text.

A screen reader user must receive the same authoritative financial facts and safeguards as a sighted user.

## 15. Tables, data grids and dense workspace screens

- Use semantic HTML tables for read-only tabular data, with captions, column headers and row headers where appropriate.
- Associate complex multi-level headers correctly; do not rely on visual position alone.
- Keep row actions discoverable with contextual accessible names (for example, “Open invoice INV-…”).
- Provide clear sorting state and announce updated sort order.
- Provide accessible pagination, result count and current page/cursor context.
- Do not move focus unexpectedly after data refresh.
- Prefer native table navigation for read-only datasets; a full ARIA grid pattern is justified only where spreadsheet-like cell navigation is a real requirement.
- If using a grid, implement the complete keyboard model, row/column semantics, selection, editing and focus management.
- For small screens, provide a deliberate row summary/card or detail view; do not simply hide key columns.
- Keep filters and bulk actions separately labeled and scoped.
- Do not use color or position alone to indicate selected rows.
- Ensure sticky columns/headers do not obscure focus or screen-reader context.

## 16. Charts, maps, floor plans and visual-only data

A visual should never be the only way to obtain an important fact or perform an essential task.

Charts:
- provide a descriptive title and short textual takeaway;
- expose the key values and categories in an accessible table/list;
- explain axes, units, period, currency and data source;
- provide text for thresholds, trends and anomalies;
- use patterns/shapes/labels in addition to color;
- avoid hover-only values; support keyboard/touch discovery where interaction exists;
- announce selected data point or series changes where meaningful.

Maps:
- provide a synchronized address/list view of every relevant result;
- allow search/filter and selection without map-only dragging;
- expose result labels and status in text;
- do not require color/marker position alone to distinguish a listing;
- offer keyboard-accessible zoom/selection where map controls exist;
- ensure map controls have accessible names and are not keyboard traps.

Floor plans/images:
- provide informative descriptions for meaningful spatial features;
- offer a text description or list for room/feature information needed to make a decision;
- label decorative images appropriately;
- do not claim a floor plan is accessible solely because the image has generic alt text.

## 17. Images, audio, video and rich media

- Informative images use concise alternatives conveying purpose and relevant content.
- Decorative images use empty alternative text or are hidden from assistive technology as appropriate.
- Functional images describe the action/destination, not their visual appearance alone.
- Complex diagrams, charts and floor plans provide a longer text equivalent or structured data alternative.
- Captions are provided for prerecorded synchronized media with speech and relevant sounds.
- Live captions and other time-based alternatives are evaluated where live media is introduced.
- Prerecorded audio has a transcript; prerecorded video has a transcript or equivalent audio description when visual information is not otherwise conveyed.
- Avoid autoplay audio and provide pause/stop controls for moving, blinking or scrolling content.
- Avoid flashing content that can trigger seizures; meet the applicable WCAG flash thresholds.
- Video players are keyboard accessible, labeled and compatible with screen readers.
- Do not use an inaccessible third-party video player for critical owner/tenant instructions.

## 18. Motion, animation and visual effects

- Respect the prefers-reduced-motion preference on web and the corresponding platform accessibility setting in native apps. AnimateIcons' built-in reduced-motion behavior must be verified alongside any surrounding component or application-level animation.
- Reduce, remove or replace parallax, scroll-linked motion, auto-rotation, large transforms and decorative looping animation when reduced motion is enabled.
- Essential transitions may use subtle, brief feedback only when it does not create vestibular discomfort or delay access to content.
- Never use motion as the only indication of state change.
- Do not auto-scroll a user away from their current focus or reading position.
- Do not make the user wait for an animation before they can activate a control.
- Provide pause/stop controls for qualifying auto-updating or moving content.
- Avoid flashing more than three times per second unless the strict WCAG exceptions are met.
- Keep animated numbers/charts from being repeatedly announced as new values.
- Test actual animated pages with reduced-motion enabled, not only static screenshots.

## 19. Cognitive accessibility and understandable interaction

- Use concise, plain language and explain unfamiliar rental/financial terms.
- Use consistent labels and navigation patterns across public, owner, staff and tenant surfaces.
- Avoid unnecessary memory burden; show context, progress and next steps.
- Break long workflows into clear steps and allow safe review before submission.
- Avoid unexpected context changes when a field receives focus or a value changes.
- Provide clear timeouts, save/resume behavior and warnings when a session or draft is at risk.
- Do not rely on puzzles, memory tests or complex cognitive function tests as the only authentication method.
- Give users enough time to read legal/financial information before they must act.
- Provide help in a consistent, reachable location.
- Explain why a sensitive field is needed; do not ask users to solve an unexplained validation rule.
- Keep cancellation, back and undo options clear where business rules permit them.
- Distinguish a warning from an error and tell users what will happen next.

## 20. Authentication, CAPTCHA, verification and security challenges

Security controls must be usable without excluding people who use assistive technology.

- Use standard text inputs with correct labels and input purpose for email, phone, OTP and password.
- Support password managers, paste and appropriate autofill; do not block assistive paste or impose arbitrary password composition rules.
- Do not rely only on visual CAPTCHA, audio CAPTCHA or rapid interaction.
- Prefer risk-based server-side abuse controls, rate limits and accessible alternative verification paths.
- Provide accessible alternatives for any challenge that requires perception, dexterity or memory.
- Do not require users to solve a cognitive function test as the sole login/checkout path.
- Ensure OTP expiry/resend feedback is available as text and does not rely on a rapidly changing visual timer.
- Keep focus stable on invalid/expired OTP and explain how to request a new challenge.
- Provide step-up authentication alternatives where a biometric method is unavailable or unsuitable, consistent with security policy.
- Do not treat device biometrics as the only accessible authentication path.
- Ensure authentication errors do not reveal whether an account exists contrary to the security non-disclosure policy.
- Preserve server rate limits and anti-abuse requirements; accessibility alternatives must not bypass authentication security.

## 21. Loading, pending, unknown, empty and error states

Every interactive page/feature defines accessible states, not just a spinner.

- **Loading:** communicate what is loading when it materially affects task understanding; do not repeatedly announce spinner changes.
- **Empty:** explain why there is no data and offer an authorized next action.
- **Success:** announce the result and preserve context.
- **Validation error:** identify field and correction.
- **Conflict/stale data:** explain that the record changed and offer refresh/review rather than silently overwriting.
- **Permission denial:** explain safe next steps without revealing protected resource existence.
- **Offline/unavailable:** identify loss of connection or service in text.
- **Payment pending/unknown:** explicitly say the result is not yet confirmed and direct the user to check the existing operation; do not encourage a second charge.
- **Upload/scan state:** expose progress, failure, retry and quarantine status.
- **Long-running export:** expose queued/running/completed/failed status and notification availability.

Use semantic status/live-region patterns for meaningful updates. Ensure the visual and assistive-technology message are consistent.

## 22. Web implementation contract — Next.js and React

The current web architecture uses Next.js App Router, React, TypeScript strict mode and Tailwind CSS v4.

Implementation requirements:
- Use semantic HTML elements and native controls by default.
- Add ARIA only to fill a genuine semantic gap; invalid/contradictory ARIA can make native elements less accessible.
- Use labels and described-by relationships for help/error text.
- Use invalid state semantics for invalid fields where appropriate.
- Use button/link semantics according to action/navigation behavior.
- Use expanded, controls, current, pressed, selected and other state attributes only according to their documented widget pattern.
- Use dialog semantics, modal behavior and focus management for dialogs.
- Implement accessible menu, listbox and combobox patterns completely or prefer native/select controls.
- Keep server-rendered HTML accessible before client hydration; do not depend on client-only JavaScript to add labels or essential content.
- Avoid hydration mismatch in accessible names, locale and status.
- Use Next.js route announcements/metadata behavior deliberately for App Router navigation.
- Use Tailwind focus-visible and reduced-motion variants or semantic component classes; never remove focus outlines globally.
- Keep CSS logical properties and forced-colors-compatible borders/indicators.
- Do not make a control accessible only via a tooltip.

Illustrative form pattern:

~~~tsx
<label htmlFor="rentAmount">Monthly rent amount</label>
<p id="rentAmountHelp">Enter the amount in the invoice currency.</p>
<input
  id="rentAmount"
  name="rentAmount"
  inputMode="decimal"
  aria-describedby="rentAmountHelp rentAmountError"
  aria-invalid={Boolean(error)}
/>
{error ? <p id="rentAmountError">{error}</p> : null}
~~~

Adapt the example to the approved form library and translated catalogue. Do not duplicate IDs across repeated rows/components.

## 23. Native implementation contract — Expo and React Native

Native accessibility must be tested on both iOS and Android because VoiceOver and TalkBack behavior differs.

Implementation requirements:
- Give interactive elements meaningful accessibility role, label, hint and state/value where needed.
- Use native controls where they provide correct semantics and interaction.
- Group related content with the platform's accessible grouping model; avoid nesting accessible elements in ways that collapse expected focus targets.
- Use accessibility state for disabled, selected, checked, busy or expanded states where supported.
- Use live-region or platform announcements sparingly for asynchronous state updates.
- Set accessibility focus deliberately after navigation, dialog open/close and validation errors.
- Respect Dynamic Type/font scaling and Android font-size settings; avoid fixed-height controls that clip.
- Support platform font scaling, bold text, high contrast/increased contrast and reduce motion where exposed.
- Ensure bottom sheets, drawers and modals do not trap or lose accessibility focus.
- Do not hide functional controls from assistive technology to simplify visual UI.
- Avoid combining a whole form or card into one accessibility element when users need to reach inner actions.
- Test physical keyboard, switch access and voice control where supported/appropriate.
- Keep loading, pending, offline, upload and payment outcomes programmatically exposed.

Illustrative React Native pattern (adapt to the selected Expo SDK and tested RN version):

~~~tsx
<Pressable
  accessibilityRole="button"
  accessibilityLabel="Open invoice INV-2048"
  accessibilityHint="Shows invoice details and payment status"
  accessibilityState={{ disabled: isLoading }}
  disabled={isLoading}
  onPress={openInvoice}
>
  <Text>View invoice</Text>
</Pressable>
~~~

A React Native accessibility prop does not guarantee correct behavior on both platforms. Verify the native accessibility tree and actual screen-reader output on supported OS versions.

## 24. Localization, languages and directionality

Follow LOCALIZATION-AND-I18N.md:
- translate visible text, accessible names, hints, labels, validation, status announcements and help;
- set the correct document/app language metadata;
- preserve user-entered names, addresses and property names;
- ensure fonts contain glyphs for each enabled script;
- test text expansion and dynamic type in each supported locale;
- isolate embedded IDs, phone numbers, emails, currency values and mixed-direction text;
- use logical CSS properties and avoid left/right assumptions;
- do not enable RTL locales until route flow, focus, gestures, icons, maps and bidirectional numbers are tested;
- never use machine translation for critical legal/financial instructions without professional review;
- ensure translated copy preserves distinctions such as paid vs pending vs unknown.

Locale preference must not alter currency, due-date semantics or permission scope.

## 25. Documents, PDFs, invoices and exported reports

Every document generated by Nestora must be considered a user interface.

- Use real selectable text, correct reading order, headings, lists and table structure where the format supports them.
- Embed fonts with required script/glyph coverage.
- Provide document language metadata and a descriptive title.
- Tag PDF content and table headers; define document title, language, bookmarks and reading order where supported.
- Do not generate image-only invoices or statements as the sole version.
- Provide an accessible HTML view or structured data alternative for documents whose PDF generator cannot meet the required standard.
- Keep meaningful links descriptive; avoid “click here”.
- Ensure form fields, signatures and annotations in interactive PDFs are keyboard and screen-reader accessible if offered.
- Localize labels according to LOCALIZATION-AND-I18N.md, but preserve legal source facts and original signed snapshots.
- Test generated documents with a screen reader and PDF accessibility inspection tool; visual inspection alone is insufficient.
- Make downloadable CSV/spreadsheets usable with headers, labels and safe content; never rely on cell color alone.

## 26. Third-party widgets, maps, charts and external content

- Inventory third-party components and their accessibility version/support posture.
- Test each integration in Nestora's actual visual theme, zoom, keyboard and screen-reader contexts.
- Do not allow an inaccessible vendor widget to block a critical task without an accessible alternative.
- Wrap or replace inaccessible components only where the wrapper can preserve correct semantics and interaction; a wrapper cannot fix an inaccessible internal widget automatically.
- Obtain vendor roadmap/issue references for known barriers.
- Provide list/table alternatives for map results and visual charts.
- Captcha, payment SDK, identity verification, support chat, date picker and file picker require separate compatibility review.
- Re-test after vendor version upgrades because accessibility behavior can regress.

## 27. Accessibility testing strategy

Accessibility verification has complementary layers:

1. Static review of design requirements and component semantics.
2. Automated DOM/accessibility-tree checks.
3. Keyboard-only testing.
4. Screen-reader and magnification testing.
5. Zoom, reflow, text-spacing, contrast and forced-colors testing.
6. Native VoiceOver/TalkBack testing on real or representative devices.
7. Document/PDF and media testing.
8. Usability evaluation with people with disabilities where feasible and appropriately compensated.
9. Independent expert audit before a formal conformance statement or high-impact launch.

Automated tools catch only a subset of barriers. They cannot prove that reading order, instructions, labels, workflow, chart alternative, focus behavior or business meaning is usable.

## 28. Required test matrix

### 28.1 Web

- Keyboard-only: public search, filters, listing detail, auth, application, workspace navigation, property forms, invoice/payment, maintenance, report filters, export and support.
- Screen readers: NVDA with a supported Windows browser; VoiceOver with Safari on macOS/iOS; at least one additional supported combination if customer evidence warrants.
- Magnification: browser zoom 200% and 400%, screen magnifier and high-contrast/forced-colors mode.
- Reflow: 320 CSS px and narrow landscape viewport.
- Color/contrast: all semantic tokens and component states.
- Motion: reduced-motion preference.
- Forms: required, invalid, async validation, server conflict, network error and successful submission.
- Tables/charts/maps: header associations, sort/filter, text summaries and alternatives.

### 28.2 Native

- iOS VoiceOver and Android TalkBack on supported OS/device matrix.
- Dynamic Type / large text and Android display/font scaling.
- Voice Control/Switch Control or representative alternative input where supported.
- Portrait/landscape and safe area behavior.
- Focus/announcement after navigation, modal, upload, notification and payment status.
- Permission denied and settings changed while app is backgrounded.
- Native date pickers, document pickers, camera/gallery and provider checkout.
- App background/resume and screen-reader focus retention.

### 28.3 Representative user tasks

| Task | Accessibility proof |
|---|---|
| Search rental listings | Search/filter/sort/results usable without map, drag or color-only signals |
| View property details | Images have meaningful alternatives; address/price/availability are text |
| Submit application | Field labels, errors, group order, review and status are announced |
| Review tenancy/agreement | Document language/title/reading order; source and courtesy translations distinguished |
| Pay an invoice | Amount/currency/due date/merchant/action are clear; unknown state is not announced as success |
| Submit maintenance request | Category, urgency and attachments can be selected with keyboard/assistive tech |
| Manage property/unit | Dense tables remain navigable; row actions have contextual names |
| Review reports | Charts have text/table equivalents; filters and export are accessible |
| Resolve support/grievance | Status, response, next step and privacy scope are understandable |
| Manage workspace | Active organization/property context is explicit and announced |

## 29. Automated tools and quality gates

Select compatible tooling during implementation; no specific accessibility test package is assumed installed.

Potential web tools:
- axe-core / axe integrations for automated rule checks;
- browser accessibility tree and accessibility inspectors;
- Lighthouse accessibility audit as a smoke signal, not a conformance report;
- HTML validators and design-token contrast checks;
- automated keyboard/focus tests for shared components.

Potential native tools:
- iOS Accessibility Inspector and VoiceOver;
- Android Accessibility Scanner, Layout Inspector/accessibility checks and TalkBack;
- React Native component tests for accessible props and state;
- device E2E checks for critical native navigation/form flows.

CI gates:
- fail on newly introduced critical automated accessibility violations in changed scope;
- keep a baseline of known violations with owner and expiry; do not continually reset the baseline to hide regressions;
- run focused component checks on shared primitives;
- run a route-level smoke scan on critical public/auth/workspace/tenant pages;
- require manual evidence for high-risk journeys and all custom composite widgets;
- attach test report and unresolved exceptions to the PR.

A Lighthouse or axe score is not a legal compliance certificate or proof of WCAG conformance.

## 30. Defect severity and exception handling

| Severity | Example | Release treatment |
|---|---|---|
| A0 — Critical blocker | User cannot complete a core task; keyboard trap; payment action misrepresented; inaccessible auth lockout | Block release for affected feature; fix before GO |
| A1 — High | Major information/action inaccessible to a meaningful user group; screen reader cannot identify control; focus lost during critical workflow | Block affected release/route unless formal risk owner approves temporary exception with equivalent accessible path |
| A2 — Moderate | Significant friction, workaround exists, non-critical context missing | Track with owner and dated fix; do not permit indefinite carry-forward |
| A3 — Minor | Cosmetic or low-impact barrier without loss of meaning/function | Prioritize within normal quality backlog |

Exceptions must include affected users/tasks, exact criterion/standard, reproduction, risk, accessible alternative, owner, approver, expiry date and re-test. A security or business owner cannot silently waive a legal requirement. No exception may create an inaccessible-only path to payment, agreement execution, account recovery or grievance.

## 31. Accessibility statement and public claims

Do not publish “WCAG compliant”, “fully accessible”, “certified” or a conformance logo merely because:
- a component library claims accessibility;
- a scanner passes;
- the site has alt text;
- a vendor provides an accessibility VPAT/statement;
- the team selected WCAG 2.2 AA as a target.

Before publishing an accessibility statement or conformance claim:
- define the exact product surfaces, versions and pages assessed;
- select and document the governing standard and version;
- define conformance level and applicable success criteria;
- complete an expert audit using representative pages and processes;
- disclose known limitations, third-party exceptions and remediation plans honestly;
- identify a reachable accessibility feedback/contact channel;
- assign review cadence and maintain evidence;
- obtain Legal approval for any certification or statutory claim.

An accessibility contact channel should support accessible form, email or equivalent alternatives. Do not require a phone call as the only route.

## 32. Decisions required before implementation and formal assessment

| ID | Decision | Owner(s) | Blocks |
|---|---|---|---|
| A11Y-DEC-001 | Legal applicability of RPwD Act/Rules and IS 17802 to each Nestora entity/surface | Legal | Formal compliance scope |
| A11Y-DEC-002 | WCAG 2.2 AA as the product web baseline and documented exceptions | Product/Engineering/Legal | Web release gate |
| A11Y-DEC-003 | IS 17802 Part 1/Part 2 mapping and conformity assessment method | Legal/Accessibility expert | India ICT assessment |
| A11Y-DEC-004 | GIGW scope for any government customer/contract | Legal/Sales | Government deployment |
| A11Y-DEC-005 | Independent accessibility auditor and evaluation cadence | Product/Legal | Formal conformance claim |
| A11Y-DEC-006 | Supported browser, OS, screen reader and device matrix | Product/Engineering/QA | Test coverage |
| A11Y-DEC-007 | Design-system focus, contrast, target-size and typography tokens | Design/Engineering | Shared UI primitives |
| A11Y-DEC-008 | Accessible component library policy and custom widget approval | Engineering | Component architecture |
| A11Y-DEC-009 | Chart/map accessible alternative contract | Product/Data/Engineering | Report/marketplace UI |
| A11Y-DEC-010 | PDF engine, tagging capability and accessible HTML alternatives | Engineering/Product/Legal | Generated documents |
| A11Y-DEC-011 | Captions, transcripts and media description ownership | Product/Content | Media/help content |
| A11Y-DEC-012 | Native VoiceOver/TalkBack platform/device test matrix | Mobile/QA | M11 release |
| A11Y-DEC-013 | Reduced-motion implementation and animation exceptions | Design/Engineering | Motion features |
| A11Y-DEC-014 | CAPTCHA/authentication alternative and security approval | Security/Product | Identity workflows |
| A11Y-DEC-015 | External widget/vendor accessibility acceptance and fallback policy | Product/Engineering/Legal | Third-party integration |
| A11Y-DEC-016 | Accessibility support/feedback contact, triage and response ownership | Operations/Product | Public support readiness |
| A11Y-DEC-017 | User testing with people with disabilities and participant safeguards | Product/Research/Legal | Usability evaluation |
| A11Y-DEC-018 | Locale/script/font and RTL accessibility matrix | Localization/Design/Engineering | Additional languages |
| A11Y-DEC-019 | Accessibility defect severity, exception approval and expiry process | Engineering/Product/Legal | Release governance |
| A11Y-DEC-020 | Public accessibility statement and permitted conformance claims | Legal/Product | External claims |

No decision is closed by a code change alone. Record the ADR, applicable evidence, approving owner and effective date.

## 33. Implementation sequence

1. Legal/Compliance determines RPwD/Rule 15/IS 17802 applicability and the surfaces requiring formal assessment.
2. Product/Engineering approves WCAG 2.2 AA as the web product baseline and maps applicable criteria to critical Nestora journeys.
3. Audit existing public, auth, workspace, tenant and platform routes to establish a baseline by severity and user task.
4. Define focus, contrast, typography, target-size, reduced-motion and status tokens.
5. Build and test semantic primitives: buttons, links, inputs, checkbox/radio, select, dialog, drawer, table, tooltip, toast/live region and navigation.
6. Fix global navigation, authentication, workspace context and common forms before feature-specific polish.
7. Implement accessible loading/error/conflict/pending/unknown states in the shared data and feedback components.
8. Add accessible alternatives for report charts, marketplace maps, floor plans and dense data tables.
9. Audit invoice/agreement PDFs, exports, OTP, payment SDK and third-party components.
10. Add axe/automation checks, keyboard test helpers and route-level accessibility smoke tests to CI.
11. Test critical web journeys with keyboard, screen readers, zoom, reflow and high-contrast/forced-colors modes.
12. Before M11, apply native requirements and test VoiceOver/TalkBack, Dynamic Type, switch/voice access and platform controls on devices.
13. Include translated catalogues/scripts in the accessibility matrix before enabling each locale.
14. Commission an independent audit for high-impact launch/formal claims and close or disclose findings.
15. Publish an accessibility statement only after the exact assessed scope and legal claims are approved.

## 34. Definition of Ready and Done

### Definition of Ready
- user task and information hierarchy are documented;
- applicable standard/scope is known or explicitly marked pending;
- semantic control type and keyboard/platform interaction are selected;
- accessible name, labels, help, states and errors are defined;
- focus order and modal/navigation behavior are designed;
- contrast and text/reflow behavior are checked;
- reduced-motion behavior is defined;
- chart/map/document alternatives are specified where relevant;
- screen-reader and device test cases are listed;
- high-risk payment, agreement, authentication and privacy consequences are understood.

### Definition of Done
- all controls use appropriate semantic/native roles;
- keyboard and alternative input paths work;
- visible focus is clear and not obscured;
- focus order and restoration are predictable;
- screen readers announce names, roles, values, state, errors and important updates correctly;
- contrast, text scaling, zoom and reflow pass the agreed matrix;
- color is not the only status signal;
- reduced motion is respected and flashing/time limits are controlled;
- forms preserve input and explain correction;
- tables, charts, maps, floor plans and documents have equivalent accessible information;
- locale, language, script and RTL behavior pass enabled-locale tests;
- VoiceOver/TalkBack and native settings pass for M11-enabled surfaces;
- third-party components have an accessible alternative or approved risk record;
- automated and manual evidence is attached to the PR/release;
- no A0/A1 defect remains in release scope;
- exceptions are documented, approved, time-bound and have an accessible alternative;
- public claims match the independently assessed product/version/scope.

### Release prohibition

Do not release a core workflow that requires a user to:
- operate only by mouse, drag or precise touch;
- perceive information only by color, position, animation or sound;
- read text that cannot be enlarged or reflowed without losing the action;
- pass an inaccessible CAPTCHA or biometric-only challenge;
- complete an unexplained or time-limited form without an alternative;
- rely on a chart/map/image-only document to obtain essential rental/financial information;
- accept a payment or agreement state announced inaccurately by assistive technology.

## 35. Related documents and official references

Nestora source documents:
- PRD.md — actors, product journeys and acceptance outcomes.
- FRONTEND-ARCHITECTURE.md — semantic UI and web implementation boundary.
- UI-ROUTES-AND-NAVIGATION.md — keyboard-aware route/navigation patterns.
- FRONTEND-STATE-MANAGEMENT.md — accessible pending/error/unknown state behavior.
- MOBILE-APP-ARCHITECTURE.md — native UI and platform accessibility.
- LOCALIZATION-AND-I18N.md — translated labels, scripts, fonts and RTL.
- TESTING.md — automated/manual and native test ownership.
- ENGINEERING-STANDARDS.md — component, form and styling rules.
- REPORTING-AND-ANALYTICS.md — accessible dashboards, tables and exports.
- FILE-STORAGE.md — generated and private document handling.
- LEGAL-AND-COMPLIANCE-CHECKLIST.md — statutory applicability and formal claims.
- IMPLEMENTATION-ROADMAP.md — sequencing and release evidence.

Official standards and guidance:
- W3C WCAG 2.2 Recommendation: https://www.w3.org/TR/WCAG22/
- W3C Understanding WCAG 2.2: https://www.w3.org/WAI/WCAG22/Understanding/
- W3C WCAG2ICT (non-web software/documents guidance): https://www.w3.org/TR/wcag2ict/
- W3C WCAG2ICT overview and scope: https://www.w3.org/WAI/standards-guidelines/wcag/non-web-ict/
- Rights of Persons with Disabilities Act, 2016 — India Code: https://www.indiacode.nic.in/handle/123456789/2155?locale=en
- Rights of Persons with Disabilities Rules and amendments — DEPwD: https://depwd.gov.in/en/document-category/acts/
- G.S.R. 359(E), Rights of Persons with Disabilities (Amendment) Rules, 2023: https://divyangjan.depwd.gov.in/upload/uploadfiles/files/RPwD%20%28Amendment%29%20Rules%2C%202023%20-%20Accessibility%20standards%20on%20ICT%20products%20and%20Services_compressed.pdf
- Guidelines for Indian Government Websites and apps (GIGW): https://guidelines.india.gov.in/
- STQC Website Quality Certification: https://stqc.gov.in/en/website-quality-certification-0
- React Native Accessibility: https://reactnative.dev/docs/accessibility
- Apple Accessibility: https://developer.apple.com/accessibility/
- Android Accessibility: https://developer.android.com/guide/topics/ui/accessibility
- WAI-ARIA Authoring Practices Guide: https://www.w3.org/WAI/ARIA/apg/

The official standards and regulator pages may update. Recheck current versions, corrigenda and applicable standards before implementation and before making any legal or public conformance statement. A WCAG audit alone does not prove conformity with IS 17802 or every obligation under Indian law.
