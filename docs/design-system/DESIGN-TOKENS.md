# Nestora — Design tokens

## Typography
- Font family: Geist Sans for interface and marketing copy; Geist Mono for tabular diagnostics and technical metadata only.
- Display: clamp(3rem, 6.6vw, 6.5rem), weight 500–600, tight leading, modest negative tracking.
- H1: clamp(2.8rem, 5.6vw, 5.8rem).
- H2: clamp(2.15rem, 4vw, 4rem).
- H3: clamp(1.25rem, 2vw, 1.75rem).
- Body large: 1.125rem / 1.7.
- Body: 1rem / 1.65.
- Small: 0.875rem / 1.5.
- Eyebrow: 0.7rem, uppercase, letter-spacing .13em.
- Keep paragraph measure around 60–68 characters for comfortable reading.

## Spacing
Use a 4px base scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 120, 144.
Large section spacing is responsive and should reduce on compact screens. Avoid arbitrary one-off spacing values when a scale value works.

## Layout
- Main content maximum width: 1200px.
- Wide hero/product composition: up to 1360px.
- Reading measure: 650px.
- Desktop grid: 12 columns with 24px gutters.
- Tablet: 8 columns with 20px gutters.
- Mobile: 4 columns with 16px gutters.
- Responsive page gutters: clamp(20px, 5vw, 72px).

## Radius
- Small: 8px.
- Medium: 12px.
- Large: 18px.
- XL: 24px.
- Pill: 999px.
Use larger radii for larger structural surfaces, not every control.

## Elevation
- Soft: 0 8px 24px rgba(20,45,38,.06).
- Floating: 0 20px 60px rgba(20,45,38,.12).
- Avoid stacking multiple shadows or using strong shadows as a substitute for hierarchy.

## Component guidance
- Buttons: 48–54px height, strong contrast, visible focus ring.
- Inputs: minimum 44px interaction height, explicit labels, error/help text in flow.
- Cards: use surface and spacing first; borders are subtle and purposeful.
- Status badges: readable text plus semantic color; never color-only.
- Charts: visible legend and readable values.

## Responsive breakpoints
- Compact: up to 640px.
- Tablet: 641–900px.
- Desktop: 901–1199px.
- Wide: 1200px and above.
Prefer content-driven breakpoints where layout pressure requires it.
