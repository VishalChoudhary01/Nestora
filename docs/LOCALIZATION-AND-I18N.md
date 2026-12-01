# Nestora — Localization and Internationalization Specification

**Status:** Target cross-client localization contract; language rollout, legal translations and regional product policies require approval  
**Applies to:** Public marketplace, responsive web, organization workspace, tenant portal, future Expo/React Native client, API presentation, notifications, email, exports and generated documents  
**Initial market baseline:** India · INR default · Asia/Kolkata default organization timezone  
**Initial language proposal:** English (India) baseline; Hindi (India) candidate after translation review and product approval  
**Locale identifiers:** BCP 47 language tags (for example, \`en-IN\`, \`hi-IN\`)  
**Architecture:** Shared translation catalogue and domain glossary; native/web formatting adapters; server-authoritative business data

**Source-of-truth ownership**
- PRD.md owns initial geography, product language scope and market decisions.
- FINANCIAL-DOMAIN.md owns monetary storage, supported currency, precision, rounding and legal financial source facts.
- BUSINESS-RULES.md and STATE-MACHINES.md own business meaning and lifecycle states.
- DATABASE-SCHEMA.md and DATABASE-CONSTRAINTS.md own persisted preferences and data integrity.
- API-CONTRACTS.md owns machine-readable wire formats, date/money serialization, error codes and compatibility.
- FRONTEND-ARCHITECTURE.md owns web rendering and route behavior.
- design/DESIGN-SYSTEM.md owns visual typography tokens, font-family priority, type scale and component text geometry; this document owns locale/script selection, glyph coverage requirements, language expansion and localized text verification.
- MOBILE-APP-ARCHITECTURE.md owns native app locale detection, platform settings and native UI behavior.
- NOTIFICATIONS.md owns notification delivery and preference semantics.
- FILE-STORAGE.md owns stored/generated file lifecycle and secure document transfer.
- REPORTING-AND-ANALYTICS.md owns report metric meaning, date basis, currency and export semantics.
- SEARCH-AND-MARKETPLACE.md owns public listing/search behavior and SEO.
- PRODUCT-ANALYTICS-EVENTS.md owns product event schema and consent/purpose rules.
- DATA-LIFECYCLE.md owns retention, export, erasure and downstream propagation.
- SECURITY.md, TESTING.md, IMPLEMENTATION-ROADMAP.md and DEPLOYMENT.md own security, quality, sequencing and release evidence.

> This document is an implementation target, not evidence that translated catalogues, locale routing, user preferences, fonts, localized notifications, localized PDFs or language selection are implemented. It does not approve any legal/tax translation, currency conversion, date/calendar policy or country rollout. It is not legal advice, a legal opinion or a determination of statutory compliance. Localization changes presentation and communication; it never changes the authoritative meaning or value of a source-domain record.

---

## 1. Purpose

Nestora starts in India but must not hard-code English text, INR formatting, Indian address assumptions or one timezone throughout its codebase. The web client and future native client should present the same business facts in the language and regional conventions selected by the user, while preserving the exact data and rules used by the backend.

This specification defines:
1. Locale identifiers, supported language catalogues and fallback.
2. User, organization, request, device and recipient locale selection.
3. Translation authoring, review, versioning and completeness.
4. Pluralization, interpolation, date/number/currency/unit formatting.
5. Business timezone versus personal display timezone.
6. Phone, address, names, search and marketplace localization.
7. Localized web and native navigation, accessibility and right-to-left readiness.
8. Server-generated notification, email, export and document language.
9. Localization testing, release and decision gates.

## 2. Non-negotiable invariants

1. **Locale is presentation preference.** A locale never grants identity, organization membership, tenant relationship, permission or resource access.
2. **Never infer business currency from locale.** Currency comes from the authoritative organization, invoice, payment or ledger record.
3. **Never infer business timezone from locale.** Business dates use the owning organization's configured IANA timezone and the relevant domain policy.
4. **Never mutate source values for display.** Formatting does not alter persisted decimal strings, ISO timestamps, date-only values, identifiers or lifecycle states.
5. **No business logic in translation strings.** Translation keys and interpolation only present already-computed domain outcomes.
6. **Server error codes remain stable.** Clients act on machine-readable codes, not translated message text.
7. **No concatenated sentence fragments.** Each complete sentence/message is translated as a unit with named parameters and plural/context handling.
8. **No missing translation hidden as success.** Missing keys are visible in development/CI and critical paths fail the release completeness gate.
9. **Fallback must be explicit.** The fallback language and per-locale completeness must be known; the app never silently pretends fallback content is a completed translation.
10. **Critical legal/financial wording requires expert review.** Machine translation alone is not approval for contracts, payment notices, tax documents, consent or statutory disclosure.
11. **Same semantics across web and native.** Shared glossary, keys and formatting rules apply to both clients.
12. **Accessibility is part of localization.** Font fallback, text expansion, reading order, directionality, screen-reader labels and dynamic type must be tested.
13. **User preference is not organization policy.** A person's display language must not silently change the language or terms of an issued invoice/agreement.
14. **Original and translated evidence remain distinguishable.** An authoritative source document and a courtesy translation must never be confused.
15. **Do not claim country support from translation alone.** Country, tax, currency, phone, address, compliance and provider support are separate product decisions.

## 3. Localization dimensions — keep them separate

Nestora must not use one \`locale\` value as a shortcut for every regional setting.

| Dimension | Example | Authority / purpose |
|---|---|---|
| UI language/locale | \`en-IN\`, \`hi-IN\` | User preference and supported translation catalogue |
| Formatting locale | \`en-IN\`, \`hi-IN\` | Number/date/list presentation conventions |
| Business timezone | \`Asia/Kolkata\` | Organization billing, schedules and business-day calculations |
| Personal display timezone | A user-selected IANA zone, if supported | Personal event display only; not invoice due-date authority |
| Currency | \`INR\` | Source financial record or organization's approved currency |
| Numbering system | Latin digits or a supported locale numbering system | User locale/accessibility preference |
| Calendar | Gregorian initially; other display calendars only after approval | Presentation only unless a domain expressly defines another calendar |
| Measurement system | \`sq_ft\`, \`sq_m\`, etc. | Stored value/unit and explicitly approved display conversion |
| Country/market | \`IN\` | Product, regulatory, provider and address behavior; never inferred solely from language |
| Text direction | LTR or RTL | Derived from selected language/script and supported layout |
| Address format | Country-specific field order | Address country and structured components |

For example, a user may prefer Hindi interface text while an organization uses INR and Asia/Kolkata. A user working for an overseas organization may prefer English (India) formatting while the organization has a different supported business timezone and currency. These dimensions must coexist without rewriting records.

## 4. Initial market and language scope

### 4.1 Existing product baseline

PRD.md currently defines India as the initial geography, INR as the initial currency default, Asia/Kolkata as the initial organization timezone default, E.164 phone storage and UTC storage for instants. Rental billing dates remain calendar/business dates and must not shift through UTC conversion.

### 4.2 Proposed rollout

- Keep English (India), \`en-IN\`, as the initial product baseline and source language proposal.
- Evaluate Hindi (India), \`hi-IN\`, as the first additional translation catalogue.
- Add further Indian languages only after support demand, translation capacity, font/device coverage, legal review and customer-support readiness are established.
- Keep locale tags and schema extensible; do not hard-code a two-language limit.
- Do not assume that all users in India prefer Hindi or that every Hindi speaker prefers the same regional convention.
- Do not automatically translate names, property names, addresses, user-authored descriptions, legal identifiers or free-text messages.

The English baseline and Hindi candidate are implementation proposals. Product must approve the launch languages and translation completeness gate before showing a language picker or advertising language support.

### 4.3 Locale tag conventions

Use valid BCP 47 language tags and canonical casing. Prefer language + region where regional formatting/word choice matters, for example:
- \`en-IN\` — English as used in India.
- \`hi-IN\` — Hindi as used in India.

A language fallback such as \`hi\` may be used only as a deliberate catalogue resolution rule. Do not invent non-standard abbreviations, use display names as identifiers, or store values such as \`Hindi\`, \`English India\` or \`INR- Hindi\` as locale IDs.

Validate requested/stored tags against the application's supported-locale allow-list. A syntactically valid BCP 47 tag is not automatically a supported Nestora locale.

## 5. Locale negotiation and precedence

### 5.1 Public web request

Proposed resolution order:
1. Explicit supported locale in a localized URL, where URL-based locale routing is enabled.
2. Previously saved explicit visitor preference, if the consent/privacy and cookie policy allows it.
3. Best supported match from the request's \`Accept-Language\` header.
4. Product default locale (\`en-IN\` proposal).

An unsupported or malformed header value must not break the request. Ignore unsupported preferences and fall back safely.

### 5.2 Authenticated account

Proposed resolution order:
1. Explicit locale in a currently allow-listed URL route for that page/request, when supported.
2. Authenticated user's saved \`preferredLocale\`.
3. Explicit locale selection in the current app session, if a save has not yet completed.
4. Supported browser/device locale.
5. Product default.

A user preference belongs to the user, not to an organization membership. Changing workspaces must not unexpectedly change their UI language. It may change organization-derived business date/time/currency display metadata.

### 5.3 Native app

1. Use a valid explicit in-app language preference when saved.
2. Otherwise use the operating-system per-app locale if supported.
3. If not configured, use supported device language preferences in order.
4. Fall back to the product default.

The app must re-check native locale when the platform can change language settings while the app is backgrounded. A device locale is a hint, not a command to overwrite an explicit in-app choice.

### 5.4 Server-generated communications

For recipient-facing notifications/email:
1. Recipient's verified/saved communication-language preference, when available and appropriate.
2. Approved organization communication locale for that message class.
3. Product default locale.

The message category and recipient's preferences still follow NOTIFICATIONS.md. Security-critical notices cannot be disabled merely because the preferred translation is unavailable; use an approved safe fallback and retain the required delivery behavior.

### 5.5 Locale negotiation is not authorization

Never accept a locale, language, country, timezone or currency header as an organization selector, actor identity or permission claim. Validate the value independently from authorization context.

## 6. Persisted preferences and data ownership

### 6.1 User preference

A user-level preferred locale controls interface language and ordinary user-facing communication where policy permits. It should be selected explicitly or derived from a supported device/browser locale and then confirmed before it overwrites a saved preference.

Potential preference fields:
- \`preferred_locale\`;
- optional \`preferred_numbering_system\`, only if the product supports a separate choice;
- optional \`preferred_display_timezone\`, only if personal timezone preference becomes a supported feature.

Do not add fields solely because a device exposes them. The schema owner must decide whether these belong directly on \`users\` or in a dedicated user-preferences record. No schema migration is implied by this document.

### 6.2 Organization preferences

An organization may eventually need a \`default_communication_locale\` for organization-generated notices/documents where there is no recipient preference or where the organization controls a legal/document template choice under policy.

This is distinct from:
- organization's financial currency;
- organization's business timezone;
- any member's UI language;
- tenant's own communication preference.

Do not add an organization locale column until Product has confirmed what it controls and whether recipients may override it.

### 6.3 Change behavior

Changing a preference:
- affects future presentation and communications after the change is effective;
- does not rewrite existing invoice/agreement/document snapshots;
- does not change currency, business timezone, due dates, stored amounts or historical timestamps;
- invalidates only locale-dependent client cache/content;
- records the preference update through the approved account/profile audit policy where required.

## 7. Translation catalogue architecture

### 7.1 Source catalogue

Maintain a version-controlled source-language catalogue with stable semantic keys. Use namespaces or feature/domain groupings such as:
- common/navigation;
- authentication/verification;
- marketplace/search/listing;
- organization/workspace/properties;
- tenant/tenancy/agreements;
- invoices/payments/deposits;
- maintenance/operations;
- notifications/email;
- platform administration;
- validation/errors;
- accessibility/help;
- legal/consent.

The namespace names are organizational examples, not an instruction to create every file before a feature exists.

### 7.2 Key design

Good keys identify meaning, not the English sentence:
- \`common.action.save\`
- \`invoice.balance.outstanding\`
- \`payment.status.outcomeUnknown\`
- \`maintenance.request.status.blocked\`
- \`tenant.statement.emptyState.title\`

Avoid sentence-as-key conventions if they make copy changes difficult to manage. Never reuse one key for different concepts just because the current English wording happens to match.

### 7.3 Message catalogue rules

- Translation values may include named parameters.
- Pluralizable messages use the message format supported by the selected library and locale rules.
- Context-sensitive copy uses an explicit context parameter; do not infer sensitive demographic or identity attributes.
- Do not build sentences by concatenating translated fragments.
- Do not interpolate untrusted HTML. Render text as text; rich text requires a reviewed component/markup model.
- Keep API codes, enum values, route IDs and permission keys untranslated.
- Do not send a raw translation key to the customer as a successful message.

### 7.4 Namespace loading

Load only the required catalogues for the active route/feature where practical. Common navigation and critical error copy may be available in the initial bundle. Lazy-loaded namespaces must show a stable loading/fallback state; they must not flash raw keys or the wrong locale.

## 8. Glossary and domain terminology

Maintain a reviewed multilingual glossary for terms with legal, financial or workflow significance.

It must define:
- source-language term and intended Nestora meaning;
- approved translations per locale;
- prohibited or ambiguous alternatives;
- context and examples;
- owner/reviewer;
- effective glossary version;
- whether use is allowed in legal/financial communication.

Terms such as rent, rent due, overdue, invoice, receipt, payment attempt, confirmed payment, allocation, refund, settlement, deposit/security deposit, deduction, tenancy, lease/agreement, applicant, owner, Manager, Accountant, maintenance request, listing, subscription, plan, feature entitlement and cancellation must remain semantically consistent.

A translation may not collapse separate domain states. For example, an unknown payment result must not be translated as a definitive failure or success. A refund request must not be worded as a completed refund.

## 9. Translation workflow, review and versioning

1. Product/design author source copy with context and intended behavior.
2. Engineering assigns stable keys and named parameter schemas.
3. Translator receives source text, screenshot/context, glossary, character constraints and product notes.
4. Qualified reviewer checks linguistic meaning and regional appropriateness.
5. Finance/Legal reviews regulated or legally significant language when relevant.
6. Translation is committed with its source catalogue version and reviewer metadata.
7. CI checks key parity, parameter parity, invalid message syntax and missing strings.
8. Visual QA checks layouts on web and native device sizes.
9. Release notes identify catalogue changes affecting customer journeys.

For every translated message retain enough metadata to identify:
- key and namespace;
- source catalogue version;
- target locale;
- translator/reviewer or approved vendor reference;
- review status and timestamp;
- message-format schema;
- last changed source version.

Do not silently overwrite legal/financial text that was already issued. A new template version applies to future messages/documents after approval.

## 10. Pluralization, interpolation and grammar

- Use a translation/message system with locale-aware plural categories, named interpolation and context handling.
- Do not assume English has only \`one\` and \`other\` plural forms for all languages.
- Do not use \`count === 1 ? singular : plural\` logic in UI components.
- Pass numeric values as parameters, not pre-concatenated strings.
- Use distinct messages when grammar changes based on status or object type.
- Avoid gendered grammatical assumptions about a person when the product does not have an explicit, legitimate source for that information.
- Keep dynamic content escaped and bounded.
- Include sample values and parameter types in translation review tooling.

Examples of message intent (illustrative, not translations):
- count of properties;
- count of unpaid invoices;
- days remaining until an agreement expires;
- amount and currency due;
- number of maintenance requests assigned to a staff member.

## 11. Locale-aware number and decimal formatting

- Use locale-aware formatting for counts, percentages, measurements and decimal values.
- Keep the underlying value in canonical numeric/decimal form or source DTO; do not parse a formatted localized string back into domain data.
- Use a single formatting service/helper per client rather than scattered \`toLocaleString()\` calls with inconsistent options.
- Specify the active formatting locale explicitly; do not rely on whichever locale happens to be the runtime default.
- Keep identifiers, OTPs, phone numbers, invoice numbers, bank references, property IDs and provider IDs in their canonical identity representation. Do not group, round or localize digits in a way that changes copy/paste identity.
- If localized digits are supported, normalize input to a canonical representation before server validation and preserve the original display value only where needed for safe UX.
- Do not round a value merely because the UI has fewer visible decimal places. The display policy must be documented separately from the stored value.

Percentages must state the denominator/context when used for important business decisions. A locale-aware percentage formatter is not a definition of occupancy or conversion.

## 12. Currency and monetary display

### 12.1 Currency source

The currency comes from the authoritative source record:
- organization/property policy where relevant;
- invoice currency;
- payment/receipt currency;
- deposit movement currency;
- expense currency;
- subscription invoice/payment currency.

Do not infer currency from:
- browser/device locale;
- phone country code;
- preferred language;
- IP geolocation;
- display symbol preference.

### 12.2 Display rules

- Format currency amount using the record's ISO currency code and the user's supported formatting locale.
- Display an unambiguous currency code where a symbol may be ambiguous, especially in multi-currency views.
- Follow FINANCIAL-DOMAIN.md for precision, minor-unit scale and rounding.
- Do not change the stored precision or invoice total to match visual formatting.
- Do not use a UI formatter for provider amount conversion, ledger posting, balance comparison or payment calculation.
- Keep source currency and amount visible when an approved FX-converted presentation is shown.
- FX conversion requires the source/rate/time/method metadata and must follow FINANCIAL-DOMAIN.md and REPORTING-AND-ANALYTICS.md.

For the initial India market, INR is the default source currency; locale formatting may use Indian digit grouping, but the source currency remains INR regardless of whether UI language is English or Hindi.

### 12.3 Money implementation boundary

The canonical financial amount is a decimal string/decimal value under the API/financial contract. Do not convert arbitrary precision monetary values to JavaScript binary floating point as an intermediate calculation. If the formatting runtime only accepts a narrower numeric type, use a reviewed decimal-safe formatting adapter and test large values, negative values, supported scale and rounding. Display formatting must never be used as the money calculator.

## 13. Date, time, calendar and timezone formatting

### 13.1 Stored facts

- Instants remain UTC timestamps.
- Business dates remain date-only values where the domain schema defines them (invoice issue/due date, billing period dates, tenancy date, expense incurred date).
- API formats remain canonical ISO representations from API-CONTRACTS.md.
- A date-only value must not be constructed as UTC midnight and then rendered in a timezone that shifts the displayed calendar day.
- A timestamp represents a real instant; format it using the relevant display timezone and locale.

### 13.2 Timezone selection

For business-critical records:
- Rent/billing due dates and billing periods use the organization's business timezone/date policy.
- Scheduled organization operations use their explicitly documented organization timezone.
- Provider event timestamps and received instants remain absolute instants.
- Personal activity timestamps may use a user's preferred display timezone if product supports it; show timezone context where ambiguity matters.
- Do not replace an organization's timezone with the current user's device timezone for billing, tenancy or financial decisions.

### 13.3 Calendar and display

- Gregorian calendar is the initial business-calendar proposal.
- Alternate calendar display may be added as a presentation preference only after Product/Legal confirms where it is safe.
- Calendar conversion must not rewrite the canonical ISO business date or alter due-date computation.
- Use locale-aware date/time formatters; do not hand-build month names or date ordering.
- Clearly distinguish a date-only legal deadline from a timestamped event.
- Display 12/24-hour time according to preference/locale where this does not obscure a required exact time.
- Tests cover organization timezone boundaries, user timezone display, month/year transition and daylight-saving transitions for supported zones.

## 14. Phone number, postal address and identity formatting

### 14.1 Phone numbers

- Persist and exchange phone numbers in canonical E.164 representation.
- Use country calling code and region metadata for display/input assistance, not as proof of residence or identity.
- Preserve the exact normalized destination used for OTP challenge binding.
- Never translate or reformat an already-issued phone challenge destination in a way that changes the actual number.
- Use locale-aware visual grouping only in the input/display adapter; server performs canonical normalization and validation.

### 14.2 Addresses

- Persist structured address components and country code; do not use one localized display string as the source of truth.
- Choose labels and field order by address country/region configuration.
- Keep address lines and locality free text unchanged unless the user edits them.
- Do not assume every country uses Indian state/city/locality/PIN fields.
- Initial India UI may provide state, city, locality and PIN conveniences while retaining an extensible international model.
- Do not translate proper names, street names, property names or manually entered address content automatically.

### 14.3 Names and personal data

- Preserve user-entered spelling and script.
- Avoid assumptions about first/last name decomposition. Use the existing account name model and separate display name policy.
- Support Unicode input, appropriate normalization and validation without rejecting legitimate scripts.
- Do not transliterate or modify a person's name for analytics, identity matching or authorization.
- Keep IDs and verification values canonical, not localized.

## 15. Units and property measurements

- Store measurement value and unit separately, as defined by the property/unit schema.
- Convert only for display when the user selects a supported unit preference.
- Never overwrite the source value or unit during display conversion.
- Preserve precision and identify approximate conversions as approximate.
- Do not assume an area value without its unit.
- Keep unit conversion rules centralized and tested; use exact decimal handling where applicable.
- Any rent-per-area calculation must use the approved financial/measurement calculation, not a formatted display value.

## 16. Web locale routing and SEO

- Public localized marketplace pages may use locale-prefixed routes or an approved domain strategy.
- Route locale must be allow-listed and independent of organization/tenant path parameters.
- Authenticated workspace route resolution must preserve the correct security context when locale changes.
- Locale switching preserves the current safe page/filter context where possible; if a localized route is not available, use a canonical fallback.
- Never include sensitive query parameters or private search terms in localized canonical URLs.
- Generate canonical and alternate-language links only for real, complete, indexable translations of public content.
- Do not duplicate private workspace routes into public sitemaps.
- Do not redirect repeatedly between locale prefix, cookie and Accept-Language negotiation.
- Validate external return destinations and do not create an open redirect through locale switching.
- Keep structured data, metadata and page titles localized consistently with visible public page content.

SEO behavior is owned jointly with SEARCH-AND-MARKETPLACE.md. Translation alone does not make private or unpublished listing content indexable.

## 17. Web client localization architecture

- Resolve locale at the route/request boundary before rendering localized server content.
- Pass the validated locale through server rendering and client providers; avoid server/client locale mismatch and hydration differences.
- Never read browser-only locale state during server rendering without an explicit serialized request locale.
- Keep translation messages and types shared/portable where possible.
- Use locale-aware date/number/currency formatting helpers.
- Mark document language in rendered HTML and use correct text direction.
- Avoid hard-coded user-facing text in route metadata, validation, empty states, dialogs and server-generated errors.
- Use logical CSS properties (start/end, inline/block) rather than left/right assumptions where appropriate.
- Keep formatting code separate from financial/domain calculations.
- Avoid importing server-only localization/provider modules into client bundles.

## 18. Native mobile localization architecture

- Use the same language tags, translation keys, glossary and message parameters as web where the tooling permits.
- Read device/app language through the approved platform localization adapter.
- Respect explicit in-app language preference over later device locale changes.
- Declare supported native locales to the OS only after the corresponding catalogue is complete and reviewed.
- Re-resolve device locale when app returns to foreground on platforms where user settings can change while running.
- Ensure language changes update navigation labels, screen-reader labels, system-facing locale metadata and navigation direction.
- Rebuild native binaries when a locale/plugin/native configuration change requires it.
- Test language change with app background/resume and deep links.
- Do not persist private server data as part of a translation cache.

## 19. Text direction, typography and accessibility

- Initial English/Hindi release is LTR, but components should avoid hard-coded left/right assumptions.
- Build with logical layout properties and isolate any locale-specific layout adaptation.
- If an RTL language is added, support layout direction, navigation gestures, icons that imply direction, mixed-script strings, text alignment and form flow.
- Use Unicode bidi isolation for embedded email addresses, phone numbers, invoice IDs and other opposite-direction tokens where needed.
- Never reverse numeric IDs, amounts, dates or punctuation manually to simulate RTL.
- Provide fonts with licensed glyph coverage for every supported script, including bold/regular/italic weights as required.
- Test line-height, wrapping, truncation, long translated strings and numeric alignment.
- Respect browser zoom, native dynamic type/font scaling, screen readers, high contrast and reduced motion.
- Labels, validation messages, status announcements and accessibility hints must be translated too.
- Do not use an icon or color alone when language-specific text is required to identify meaning.
- Use a polite accessible announcement when locale changes and focus remains valid.

### 19.1 Typography ownership and script verification

design/DESIGN-SYSTEM.md is the sole visual source for the Manrope primary family, Noto Sans Devanagari fallback, approved weights, typography scale and text-color tokens. Both selected families are listed as SIL OFL 1.1 variable fonts in the official Google Fonts catalogue; Manrope provides a 200–800 weight axis and Noto Sans Devanagari provides a 100–900 weight axis plus an optional width axis. This document must not introduce alternate brand fonts or duplicate those token values.

Font fallback is per glyph, not a replacement for locale selection. Localized content still requires correct language metadata. The typography owner must test Devanagari shaping and mixed-script fallback on actual supported browser/device combinations; a font's catalogue language metadata is not evidence that a translation catalogue is ready.

For each supported UI language/script, verify:
- Latin-only, Devanagari-only and mixed Latin/Devanagari samples in the same heading, form, table and notification contexts.
- All approved weights (400, 500, 600 and 700) render with real supported font weights; no synthetic bold or missing-glyph tofu.
- Devanagari conjuncts, matras, vowel signs, punctuation and diacritics do not clip, overlap, detach or collide with line-height boundaries.
- Long translated labels, pluralized messages, property names and user-entered names wrap without stretching buttons or breaking table geometry.
- Numbers, dates, INR values and identifiers remain aligned and unambiguous when script/numbering preferences change.
- Font fallback and font loading do not cause unacceptable layout shift or hide content during loading.
- Screen-reader pronunciation and language metadata match the rendered text language, not merely the user's preferred locale.

RTL readiness uses logical layout properties and a separate validation pass when an RTL language is approved. The existence of logical-property guidance does not mean an RTL locale is currently supported or released.

## 20. Search, sorting and input normalization

- Search input accepts supported Unicode scripts.
- Preserve original user-entered text; create separate normalized/indexed forms if search requires normalization.
- Use Unicode normalization and locale-aware case/diacritic behavior only as an index/query strategy; never mutate authoritative names or addresses.
- Do not silently transliterate a search query and treat it as exact identity.
- Search relevance, transliteration and cross-script matching are product/search decisions.
- Sort user-facing text using locale-aware collation where the client/server runtime supports a consistent policy.
- If pagination depends on server sorting, the API must own deterministic collation and tie-breaker behavior; do not sort one page locally with a different collation.
- Normalize localized numeric input into canonical decimal input before validation and never infer an amount from formatted currency symbols alone.
- Keep E.164 phone, PIN/postal code, invoice reference and other identifiers out of generic numeric parsing.

## 21. Validation, errors and status messages

- API error codes, validation paths, enum values and permission keys remain stable machine identifiers.
- Clients map codes to localized copy using a catalogue owned by the corresponding feature.
- If the API returns a human-readable message, treat it as fallback/display text only; do not branch logic based on it.
- Validation errors should identify the field and action in the active locale without exposing internal schema names.
- Keep one error meaning per code; do not translate a conflict as a generic network failure.
- Translate state labels for display, but preserve canonical status values in payloads and analytics.
- Unknown/new server status values must render a safe generic label and diagnostic event, not crash the app.
- Security responses must not reveal whether an account, phone, tenant, invoice or organization exists when the source policy conceals it.

## 22. Notifications, email and OTP messages

- Message templates are versioned by channel, category, locale and template version.
- Use recipient language preference under NOTIFICATIONS.md rules.
- Keep OTP content and security links outside analytics and logs; use the approved sensitive-template and delivery policy.
- SMS segments/encoding may vary by language; estimate and monitor provider segment/cost behavior before enabling long translations.
- Keep messages concise where channel length/segment limits matter.
- Push lock-screen content remains privacy-minimized even when the selected locale is supported.
- Do not send different legal/payment meaning merely because translation copy differs.
- Do not use machine translation to generate new tax/legal statements without qualified review.
- Record the template version/locale necessary to investigate a delivery where retention policy allows.
- Missing locale template uses a reviewed safe fallback; it must not silently fall back to an unreviewed machine translation.

## 23. PDFs, exports, invoices and agreements

### 23.1 Operational exports

- CSV/spreadsheet headings and PDF report labels may be localized.
- Data values remain canonical and formatted according to the export's declared locale/timezone/currency.
- Every export records locale, formatting timezone, currency group, as-of timestamp, report metric version and template version.
- Keep IDs, references and machine-readable columns stable for reconciliation and import.
- A spreadsheet export must retain formula-injection protections from REPORTING-AND-ANALYTICS.md.

### 23.2 Legal/financial documents

- An issued invoice/agreement is an immutable document snapshot.
- Store or reference the language/template version used at issuance if language affects the document text.
- A courtesy translation must be clearly marked and must not replace the legally authoritative version unless Legal explicitly approves that language as authoritative.
- Changing a user's language does not regenerate, edit or reissue a past document.
- Corrections use the document's normal credit/reissue/version process, not a localization change.
- Legal names, registered addresses, tax IDs and statutory fields follow the approved source values and field formatting rules.
- Tax/legal terminology, disclosures, contract translations, cancellation wording and consent text require professional review and approval.

## 24. Content, user-generated text and moderation

- User/property/listing/tenant/staff-authored free text remains in its source language unless translation is an explicit user-requested feature.
- If translated content is added, preserve original text and label the translation as machine-generated or human-reviewed as applicable.
- A translated description must not be treated as the owner's original legal representation.
- Moderation decisions use original content and approved moderation evidence; translated renderings are supplementary.
- Do not translate identity documents, private messages or legal evidence automatically.
- Avoid sending private tenant/applicant content to external translation APIs without data-processing, purpose, transfer, retention and security review.
- Translation providers must not be given credentials, hidden resource IDs or unrelated customer context.

## 25. Runtime libraries and implementation choices

### 25.1 Shared translation catalogue

A cross-client translation system should support web, Node/server rendering and React Native. i18next with React bindings is one candidate because the same translation resources can be consumed across web and React Native. A message-format/catalogue architecture using ICU MessageFormat is another option. The final choice requires an ADR based on SSR isolation, type-safe keys, message syntax, code splitting, plural rules, tooling, translator workflow and native compatibility.

Do not create separate unrelated web/native translations for the same key set.

### 25.2 Platform locale detection

For Expo/React Native, \`expo-localization\` is a candidate platform adapter for device language, calendar/timezone and text-direction metadata. It does not replace the translation catalogue or user preference service.

### 25.3 Web integration

For Next.js App Router, \`next-intl\` is a candidate Next-specific integration for localized rendering, formatting and routing. If selected, it must still consume the approved shared source catalogue/glossary or use a controlled export pipeline. Do not let web-specific routing semantics become API contract or business authority.

### 25.4 Formatting

Use standard \`Intl\` APIs for locale-sensitive number/date/list formatting where runtime support and decimal-safe value boundaries are verified. A shared formatting adapter must produce equivalent results on server, browser and Hermes/native runtime for supported cases.

Do not assume identical ICU data/version across every deployment runtime and mobile OS. Add test vectors for supported locales and pin/upgrade runtime dependencies deliberately.

### 25.5 Version policy

Do not copy package versions into this document as permanent pins. At implementation time:
- choose current supported versions compatible with actual Next.js, React, Expo and React Native versions;
- use the Expo-compatible installer for Expo native modules;
- verify SSR and hydration behavior;
- verify pluralization APIs/polyfills on Hermes if required;
- test ICU formatter outputs on target Node/browser/device runtimes;
- pin versions and lockfile in the implementation PR;
- document upgrade and catalogue migration procedure.

## 26. Testing contract

### 26.1 Translation catalogue tests

- Every referenced key exists in the source catalogue.
- Every enabled locale meets the approved completeness threshold.
- Critical authentication, payment, refund, invoice, tenancy, consent and account-closure flows have complete reviewed translations.
- Interpolation parameter names/types match across source and translated messages.
- Plural categories resolve correctly for supported languages.
- No raw key, unresolved placeholder or fallback warning appears in production UI.
- Deleted/renamed keys are reported and migrated rather than left stale.
- Glossary terms and legal copy use approved forms.

### 26.2 Formatting tests

- \`en-IN\` and \`hi-IN\` number/currency/date output for accepted examples.
- Indian grouping for large amounts and counts.
- Supported currency precision, negative/zero values and large decimal values.
- Decimal-safe formatting without authoritative binary floating-point arithmetic.
- Date-only values display the same calendar day in all tested client timezones.
- Instants display in the relevant business/personal timezone with offset/ambiguity handled.
- DST transitions for supported non-India timezones.
- 12/24-hour preferences, month/year boundaries and locale calendar presentation.
- Unicode digits, phone input, postal codes and identifier copy/paste.
- Unit conversions preserve source value/unit.

### 26.3 UI and accessibility tests

- Text expansion does not clip buttons, tables, cards, forms, dialogs or onboarding.
- Font fallback covers every supported script and weight.
- Screen readers pronounce translated labels and values correctly.
- Language switch preserves safe navigation and form state without submitting a mutation.
- Server/client rendering has no locale hydration mismatch.
- RTL layout is tested before enabling an RTL language.
- Dynamic type/browser zoom and reduced motion remain usable.
- Native system locale change and app-resume behavior is tested on Android and iOS.

### 26.4 Document and communication tests

- Email, push, SMS, OTP and in-app templates use the intended recipient locale.
- SMS Unicode segment behavior and fallback are tested with provider sandbox evidence.
- PDF font embedding/glyph coverage is correct.
- Export metadata records locale/timezone/metric version.
- Issued invoice/agreement snapshots remain unchanged after a user/org language preference change.
- Legal translation approval/version can be traced.
- Sensitive user-generated content is not sent to an external translator without approval.

## 27. Operational completeness and observability

Track:
- missing translation keys by locale/namespace;
- fallback rate and unresolved key count;
- translation catalogue version loaded by web/mobile;
- unsupported-locale negotiation count;
- locale switch failures;
- server/client formatter mismatch tests;
- SMS segment count and delivery failure by locale/channel (without message content);
- PDF font/glyph rendering failures;
- locale-specific UI error/crash rates;
- untranslated critical-flow copy discovered in QA.

Never place full translated message body, OTP, tenant name, phone number, invoice amount or private user input in metrics or logs. Use low-cardinality locale and template identifiers.

## 28. Privacy, security and retention

- Locale and language preference are personal preference data; collect only what is needed.
- Do not infer ethnicity, religion, nationality or protected attributes from language, script, name or locale.
- A locale tag does not prove citizenship, residence, tax jurisdiction or legal service location.
- Accept-Language and device locale are client-supplied signals; validate and use only for presentation.
- Translation vendors are processors where applicable; assess data location, retention, training, subprocessors, access controls and deletion terms before sending customer text.
- Do not send private tenant/applicant/identity/financial text to external translation APIs by default.
- Keep translation request logs content-free or tightly redacted.
- Preferences and translation artifacts follow DATA-LIFECYCLE.md retention/access/deletion policy.
- Translation catalogues in source control must not contain real tenant data, secrets or example personal identifiers.

## 29. Decisions required before rollout

Record decisions in PRD/ADR and update the owning documents.

| ID | Decision | Owner(s) | Blocks |
|---|---|---|---|
| I18N-DEC-001 | Initial supported language list and default language | Product | Locale picker and release |
| I18N-DEC-002 | Whether Hindi is included in first localized release | Product/Operations | Hindi launch |
| I18N-DEC-003 | User preference persistence location and migration shape | Product/Engineering | Saved locale |
| I18N-DEC-004 | Whether organizations have a default communication locale | Product/Finance/Legal | Organization messages/documents |
| I18N-DEC-005 | Locale negotiation precedence for URL, profile, cookie, Accept-Language and device | Product/Engineering | Locale resolution |
| I18N-DEC-006 | Shared translation library/message format and SSR/native integration | Engineering | Catalogue implementation |
| I18N-DEC-007 | Source-language owner, translator vendor and review workflow | Product/Operations | Translation operations |
| I18N-DEC-008 | Translation completeness threshold per feature/locale | Product/QA | Locale release gate |
| I18N-DEC-009 | Glossary owners and approval process for finance/rental terms | Product/Finance/Legal | Regulated terminology |
| I18N-DEC-010 | Which legal/financial documents may be issued in translated language | Legal/Finance | Legal document localization |
| I18N-DEC-011 | Authoritative language and handling of courtesy translations | Legal/Product | Agreement/invoice template |
| I18N-DEC-012 | Personal display timezone preference and precedence | Product/Engineering | Personal activity display |
| I18N-DEC-013 | Alternate calendar and numbering-system preferences | Product/Engineering | Calendar/digit controls |
| I18N-DEC-014 | Unit preference and area conversion policy | Product/Operations | Property measurements |
| I18N-DEC-015 | Localized marketplace URLs, canonical and hreflang strategy | Product/SEO | Public SEO |
| I18N-DEC-016 | Search transliteration/cross-script behavior | Product/Search | Multilingual discovery |
| I18N-DEC-017 | SMS/email provider Unicode segment support and cost policy | Operations/Finance | Localized messaging |
| I18N-DEC-018 | Translation provider/vendor data-transfer and processor review | Privacy/Security/Legal | External translation |
| I18N-DEC-019 | Font families, licensing, script coverage and native bundling | Design/Engineering | Visual release |
| I18N-DEC-020 | RTL language roadmap and acceptance bar | Product/Engineering | RTL enablement |
| I18N-DEC-021 | Locale/timezone fields in report/export metadata | Finance/Product | Reproducible reporting |
| I18N-DEC-022 | Locale-aware support and dispute response coverage | Operations | Customer support |

Do not mark a language supported merely because a few translated strings exist. Do not enable a translated legal/financial document before the corresponding professional approval.

## 30. Implementation sequence

1. Inventory all hard-coded user-facing strings, date/number/currency formatters, server-generated messages, PDFs, exports and web metadata.
2. Approve I18N-DEC-001..009 for the first catalogue rollout.
3. Define locale-tag allow-list, fallback graph and request/user/device preference precedence.
4. Select a shared translation library/message format through an ADR; verify actual Next/Expo compatibility.
5. Create source catalogue, stable key/namespace conventions, glossary and parameter schemas.
6. Add extraction/lint/completeness checks to CI before translating all screens.
7. Implement shared money/date/number/phone/measurement formatting adapters with deterministic test vectors.
8. Localize one vertical slice end-to-end: registration/verification, tenant invoice view, or another Product-approved flow.
9. Add locale preference persistence and safe locale-switch behavior without affecting source records.
10. Add web routing/SEO and native app locale settings only after the relevant client architecture is ready.
11. Add notifications, email, PDF and export localization after template review and provider/font tests.
12. Run accessibility, text-expansion, font, server/client consistency and cross-device tests.
13. Add further languages only after translation review, customer-support readiness and completeness evidence.
14. Release locale-by-locale/feature-by-feature using measured fallback/error rates and a rollback path.

## 31. Definition of Ready and Done

### Definition of Ready
- Supported locale and fallback are approved.
- Source strings have context and glossary definitions.
- Translation library/message syntax and parameter types are selected.
- Date, timezone, currency, numbering and unit dimensions are separate.
- Formatting adapters have test vectors.
- Legal/financial translation review requirements are defined.
- Locale preference ownership and persistence are decided.
- Font/script coverage and accessibility requirements are known.
- Translation completeness threshold and CI gate are defined.

### Definition of Done
- No hard-coded user-facing copy remains in the implemented feature scope without an explicit exception.
- All enabled locale catalogue keys and parameters validate.
- Critical flows meet the approved translation completeness/review gate.
- Web and native clients resolve locale consistently.
- Locale changes never alter business timezone, currency or source financial values.
- Date-only values and timestamps format with correct domain/display timezone semantics.
- Money displays using source currency and canonical financial precision.
- Names, phone numbers, identifiers and user-entered addresses remain intact.
- Notifications/email/export/PDF use approved templates and fonts.
- Accessibility, text expansion, RTL readiness and supported-device checks pass.
- Locale fallback/missing-key metrics are monitored without logging sensitive content.
- Data lifecycle and external translation vendor controls are approved.
- Release evidence and rollback procedure are recorded.

### Release prohibition

Do not market or enable a locale as supported while its critical catalogue entries are incomplete, number/date formatting is unverified, fonts lack glyph coverage, server and client disagree, or required legal/financial translations lack approval. Do not change source business values to make localization tests pass.

## 32. Related documents and implementation references

Nestora source documents:
- PRD.md — India-first product defaults and language scope.
- BUSINESS-RULES.md and STATE-MACHINES.md — meaning of domain values/states.
- FINANCIAL-DOMAIN.md — money, currency scale and rounding.
- API-CONTRACTS.md — canonical date/money and error serialization.
- DATABASE-SCHEMA.md — user/organization preference persistence.
- FRONTEND-ARCHITECTURE.md and FRONTEND-STATE-MANAGEMENT.md — web locale context and rendering.
- MOBILE-APP-ARCHITECTURE.md — Expo/native locale and device behavior.
- SEARCH-AND-MARKETPLACE.md — public localized content and search.
- NOTIFICATIONS.md — recipient preference, template and channel behavior.
- FILE-STORAGE.md — private files and generated documents.
- REPORTING-AND-ANALYTICS.md — report date/currency/as-of and export metadata.
- PRODUCT-ANALYTICS-EVENTS.md — privacy-safe event localization metadata.
- DATA-LIFECYCLE.md and SECURITY.md — retention and processor controls.
- TESTING.md and IMPLEMENTATION-ROADMAP.md — localization quality gates.

Official implementation references to re-check when selecting versions:
- Expo localization guide: https://docs.expo.dev/guides/localization/
- Expo Localization API: https://docs.expo.dev/versions/latest/sdk/localization/
- i18next introduction and cross-framework catalogue model: https://www.i18next.com/introduction
- i18next fallback: https://www.i18next.com/principles/fallback
- i18next namespaces: https://www.i18next.com/principles/namespaces
- next-intl App Router guide: https://next-intl.dev/docs/getting-started
- next-intl routing configuration: https://next-intl.dev/docs/routing/configuration
- JavaScript Intl number formatting: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat
- JavaScript Intl date/time formatting: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat

The library choices and platform capabilities above are implementation references, not dependency decisions. Re-check official documentation and compatibility with the exact Next.js/Expo/React Native/Node/Hermes versions before adding dependencies.

Any new supported language, locale preference, timezone behavior, currency presentation, translated legal text, message template, search normalization rule or external translation provider must be reconciled with its owning source document, schema/API, privacy review and tests. Localization must not create a parallel source of business truth.
