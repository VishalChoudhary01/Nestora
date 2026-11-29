# Nestora — Motion system

## Principles
Motion clarifies hierarchy, continuity, and interaction. It is not decoration for its own sake. The page must remain understandable and usable with motion disabled.

## Engine
Motion for React (motion/react) is the designated React motion engine.

## Tokens
- Micro feedback: 120–180ms.
- Standard interaction: 180–280ms.
- Component transitions: 250–400ms.
- Section reveal: 400–700ms.
- Primary ease: cubic-bezier(0.22, 1, 0.36, 1).
- Use spring transitions for direct manipulation, not every content reveal.

## Allowed patterns
- Small opacity/translate section reveals.
- Hero composition entrance.
- Mobile navigation height/opacity transition.
- Scroll progress indicator.
- Product preview chart entrance.
- Subtle floating notification previews.

## Avoid
- Scroll hijacking.
- Long pinned sequences without strong narrative value.
- Large animated blur or shadows.
- Animating layout-heavy properties where transform/opacity works.
- Constant decorative motion that competes with reading.
- Hover-only information on touch devices.

## Accessibility and performance
- Respect prefers-reduced-motion.
- Use non-animated initial states for reduced-motion users.
- Prefer transform and opacity.
- Keep animation counts modest.
- Ensure animations never block clicks or keyboard navigation.
- Verify on mobile hardware and with reduced motion enabled.
