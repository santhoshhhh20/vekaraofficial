# Vekara brand system

## Logo

The owner supplied the Vekara logo artwork as a raster reference. No source SVG was supplied, so the storefront uses the faithful seven-stripe vector emblem in `components/brand/brand-mark.tsx`, with the Vekara wordmark and “Creator of Fashion” descriptor in `components/brand/brand-lockup.tsx`. The favicon uses the emblem.

- Midnight Indigo: `#282B4A` — primary interface and emblem base.
- Burgundy: `#6D001A` — stripe accent, sale prices and urgency.
- Vanilla Cream: `#EEEBD4` — primary storefront background.
- White: `#FFFFFF` — mono mark and high-contrast surfaces.
- Black: `#000000` — supporting text and strong contrast.
- Keep the mark in its full-color, indigo-only or mono variants. The storefront uses a solid indigo panel for the white mark when it sits over the hero.
- The lockup keeps clear space around the mark and is rendered above the minimum width.

Palette values are taken from the supplied color reference. WhatsApp and Instagram retain their recognizable service colors on their respective social actions.

## Typography

The requested Noir Pro webfont file and license were not provided. Outfit is used as the self-hosted-at-build-time web font through `next/font/google`; do not ship Noir Pro until web-use rights are confirmed. The interface uses Outfit for both headings and body copy, with body copy at least 16px on mobile. Sentence case is used for controls; spaced uppercase is reserved for small labels.

## Motif and voice

The seven stripes are used as short section dividers, the animated fallback emblem and the footer edge, never as a background pattern. Vekara's values are Power, Practicality, Ambition, Success, Inspiration and Discipline. Storefront copy stays plain, confident and warm, without invented reviews, hours, social handles or statistics.

## Contact details requiring owner confirmation

The supplied WhatsApp number, email spelling and fallback hero headline are seeded and editable in Site Settings. Confirm these three values before launch. Hours and Instagram remain unset until the owner supplies them.
