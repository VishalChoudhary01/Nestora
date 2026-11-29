# Nestora — Component guidelines

## Foundations
Use semantic HTML first. Components should encode a repeatable visual or behavioral pattern, not wrap every individual element.

## Brand lockup
Use the custom Nestora mark with the wordmark. The compact mark is suitable for dashboard sidebars and small utility placements. Ensure text contrast is inherited from the surrounding theme.

## Buttons
- Primary: botanical 600 with white text in light mode; botanical 300 with botanical 950 text in dark mode.
- Secondary: surface background and strong border with primary text.
- Tertiary: text action with clear hover and focus feedback.
- Icon-only controls need an accessible name.
- Use visible focus-visible indicators; never remove outlines without replacement.

## Cards
Cards should use spacing, hierarchy, and restrained surface contrast. Not every section needs a card. Avoid excessive corner rounding, shadows, and borders.

## Status
All operational status treatments must use the semantic status family and a readable text label. Provide icon or textual context where color perception may be limited.

## Forms
- Every input needs a programmatic label.
- Error messages should explain how to fix the issue.
- Use aria-describedby for help and error text.
- Do not convey invalidity by border color alone.
- Focus state must be visible.

## Navigation
- Use a semantic nav with a label.
- Mobile navigation must be keyboard-operable and expose expanded state.
- Ensure anchor targets are not obscured by the sticky header.

## Landing-page UI previews
All dashboard figures and sample records on the marketing page must be marked as illustrative. Never represent sample figures as actual customers, actual collection performance, or verified platform metrics.

## Accessibility
Target WCAG 2.2 AA for relevant text and interactive UI. Maintain logical heading order, visible focus, keyboard access, adequate target size, descriptive labels, and reduced-motion support.
