# DESIGN.md — KROMA BOOTH Visual System

## Brand Seed & Color Strategy
- Seed: `oklch(0.578 0.130 241.7)` (Optical Cobalt — pre-dawn precision instrument)
- Accent: `oklch(0.60 0.21 25)` (Shutter Vermilion — analog camera shutter trigger)
- Strategy: **Restrained** studio shell so colored portraits, filters, and paper strips command 100% attention.
- Darkroom Default: Pure neutral obsidian `oklch(0.09 0 0)` (zero warm/cool mud), surface `oklch(0.145 0 0)`, ink `oklch(0.965 0 0)`.
- Lightbox Mode: Pure archival paper white `oklch(1 0 0)`, surface `oklch(0.955 0.004 242)`, ink `oklch(0.14 0.01 242)`.
- Text-on-color rule: Pure white text on cobalt & vermilion fills (perceptual contrast).

## Typography (Zero AI-Slop Reflex Fonts)
- Display / Brand: `Bricolage Grotesque` (tight grotesque display, full Vietnamese diacritics, floor letter-spacing -0.03em)
- Product UI / Body: `Be Vietnam Pro` (precision geometric sans engineered for Vietnamese & Latin)
- Camera Telemetry / Timers: `JetBrains Mono` (`font-variant-numeric: tabular-nums` so countdowns never jitter)

## Radii & Surfaces
- Studio panels: `12px`–`16px` crisp optical radii (no bloated 32px+ cards)
- Primary triggers & shutter pills: `9999px`
- Never pair `1px solid` border with wide soft drop-shadow (`ghost-card` ban).
- Interactive controls always define 7 states: default, hover, focus-visible, active, disabled, loading, error.
- Motion: exponential ease-out (`cubic-bezier(0.22, 1, 0.36, 1)`), 150–250ms, strictly GPU (`transform`, `opacity`), full `prefers-reduced-motion` support.
