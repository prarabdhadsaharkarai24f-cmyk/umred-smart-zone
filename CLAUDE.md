# Umred Model Smart Zone Command Center

## Project overview

Single-file (or minimal-file) static HTML/CSS/JS web app that acts as the command
center for a ~1 km² civic pilot zone in Umred (Nagpur District). Covers
Nagpur Road / Bypass and Balaji Town / Giradkar Layout. Targets ultra-low-budget
civic modules: smart streetlights, a public AQI display board, drain and
water-tank sensors, garbage van tracking, and WhatsApp-style citizen complaint
reporting.

Primary use cases:
- Laptop projector demos for municipal pitches.
- Mobile phone use by zone operators and citizens.

## Stack

- Frontend: plain HTML, CSS, JavaScript. No framework, no build step, no bundler.
- Optional backend: lightweight Python FastAPI + SQLite only when persistent
  citizen tickets are needed. Keep it optional — the frontend must run standalone
  against sample data.
- No heavy React/Node build pipeline. No paid services.
- Prefer zero-cost tools: static files, shell utilities, SQLite, standard library.

## Design principles

- High-contrast, clean civic command-center look.
- Must read well on both a laptop projector and a mobile phone.
- Mobile-first responsive CSS: viewport meta tag, flexible/stacking layouts,
  touch-friendly tap targets (min ~44px), no hard dependency on JS for core
  content.
- Dependency-free unless a library is clearly justified.

## Workflow

- Work in small, testable phases. Each phase should leave the app runnable.
- Keep sample data clearly separated in JSON/seed files so real Umred pilot data
  can be swapped in without code changes.
- Do not embed sample data inline in HTML/JS; load it from data files.
- Prefer incremental commits per phase.

## Data layout (planned)

- `data/` — seed/sample JSON (streetlights, sensors, AQI, garbage vans, tickets).
- `index.html` — main command center page.
- `assets/` — any local images/icons (prefer inline SVG).
- `backend/` — optional FastAPI + SQLite service (only if persistence needed).

## Coding standards

- Keep modules small and self-contained; no hidden state or global side effects.
- No magic values; name constants.
- Each file understandable on its own without undocumented cross-references.
- Mobile-friendly by default (see design principles).
- Explain destructive commands before running; wait for confirmation.
