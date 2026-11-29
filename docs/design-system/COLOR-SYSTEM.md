# Nestora — Operational color system

## Contrast policy
Target WCAG 2.2 AA: at least 4.5:1 for normal text and 3:1 for large text. Important non-text controls and visual state indicators should reach 3:1 against adjacent colors where the WCAG criterion applies. Color is never the only way to communicate status.

Contrast values below are calculated from the sRGB relative-luminance formula for the listed solid colors. They are token-pair checks, not a substitute for testing every final component state, opacity, image, overlay, or browser rendering.

## Primitive palette

| Token | HEX | Purpose |
|---|---|---|
| Botanical 950 | #10241D | Deepest brand ink |
| Botanical 900 | #142D26 | Dark theme surface / strong brand ink |
| Botanical 800 | #173F33 | Deep brand support |
| Botanical 700 | #145B48 | Pressed brand state |
| Botanical 600 | #176B55 | Primary brand |
| Botanical 500 | #27866B | Brand support |
| Botanical 300 | #9EDFC4 | Dark-theme primary action |
| Botanical 200 | #B7E2D0 | Dark-theme success |
| Mineral 50 | #F7F7F2 | Warm page background |
| Mineral 100 | #EEF2EC | Muted surface |
| Mineral 200 | #E2E9E2 | Soft divider |
| Mineral 300 | #CAD6CE | Decorative border only |
| Mineral 500 | #7F9187 | Strong control boundary candidate |
| Mineral 700 | #4B5E55 | Secondary text |
| Mineral 800 | #34483F | Strong secondary ink |
| Mineral 950 | #17251F | Primary text |
| Brass 700 | #8A5B16 | Accessible light-theme brass text |
| Brass 300 | #F0D49A | Dark-theme brass text / decorative accent |

## Semantic theme tokens

| Role | Light theme | Dark theme |
|---|---|---|
| Background | #F7F7F2 | #101D19 |
| Surface | #FFFFFF | #172A23 |
| Surface muted | #EEF2EC | #20372E |
| Text primary | #17251F | #F7F7F2 |
| Text secondary | #4B5E55 | #C5D4CC |
| Text muted | #5E7067 | #A9BCB2 |
| Brand action | #176B55 | #9EDFC4 |
| Brand action hover | #125844 | #B5EAD2 |
| Brand action text | #FFFFFF | #10241D |
| Accent text | #8A5B16 | #F0D49A |
| Border | #CAD6CE | #365046 |
| Strong border | #7F9187 | #82988D |
| Focus ring | #176B55 | #9EDFC4 |

## Operational status families

| State | Light text / background | Dark text / background |
|---|---|---|
| Success | #1D6542 / #E7F3EA | #B7E2C7 / #18372B |
| Warning | #754600 / #FFF1D3 | #F5D58D / #423319 |
| Danger | #A53F3A / #FCEBE9 | #FFB4AB / #452321 |
| Information | #205C91 / #E8F1FB | #A9CFFF / #1B334C |

## Rental-status mapping
- Property: occupied = success; vacant = information; maintenance = warning; inactive = neutral.
- Lease: draft = neutral; active = success; expiring soon = warning; expired = danger; terminated = neutral.
- Payment: paid = success; pending = warning; overdue = danger; partially paid = information; failed = danger; refunded = neutral/information.
- Maintenance: open = information; assigned = neutral; in progress = warning; resolved = success; cancelled = neutral.
- Financial types: income = botanical; expense = slate/neutral; deposit = brass; refund = information. Do not imply that a deposit is income.

Status pills must include a readable label. Charts should include legends and, where practical, labels or patterns rather than relying on color alone.

## Chart series
Use botanical, muted slate, brass, and accessible blue as primary series. Differentiate series with line styles/markers or labels. Use the state palette only where the data meaning corresponds to that state.

## Contrast verification
Calculated sRGB contrast ratios for core pairs:

| Pair | Ratio | Result |
|---|---:|---|
| Light primary text #17251F on #F7F7F2 | 14.79:1 | AAA |
| Light secondary text #4B5E55 on #F7F7F2 | 6.45:1 | AA |
| Light muted text #5E7067 on #F7F7F2 | 4.90:1 | AA |
| Light brand #176B55 on white | 6.42:1 | AA |
| Light brass text #8A5B16 on ivory | 5.45:1 | AA |
| Dark primary text #F7F7F2 on #101D19 | 16.13:1 | AAA |
| Dark secondary text #C5D4CC on #101D19 | 11.28:1 | AAA |
| Dark muted text #A9BCB2 on #101D19 | 8.68:1 | AAA |
| Dark brand #9EDFC4 on #172A23 | 9.92:1 | AAA |
| Dark brass text #F0D49A on #101D19 | 12.04:1 | AAA |
| Light success #1D6542 on #E7F3EA | 6.15:1 | AA |
| Light warning #754600 on #FFF1D3 | 7.13:1 | AA |
| Light danger #A53F3A on #FCEBE9 | 5.40:1 | AA |
| Light information #205C91 on #E8F1FB | 6.13:1 | AA |
| Dark success #B7E2C7 on #18372B | 9.08:1 | AAA |
| Dark warning #F5D58D on #423319 | 8.60:1 | AAA |
| Dark danger #FFB4AB on #452321 | 8.16:1 | AAA |
| Dark information #A9CFFF on #1B334C | 8.04:1 | AAA |

## Usage cautions
- Brass is not a large-area background and must not be used as small text on ivory unless the documented dark brass text is used.
- The light theme's botanical 600 is suitable for white or ivory button text; use white button text.
- The dark theme uses botanical 300 as the button surface and botanical 950 as button text.
- Do not lower text opacity to create muted text. Use the semantic muted token.
- Focus rings must remain visible on both surface and brand-colored components.
- Re-run contrast checks whenever token values change.
