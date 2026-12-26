# Umred Model Smart Zone Command Center

A zero-cost, mobile-friendly civic command center for a ~1 km² pilot zone in Umred (Nagpur District) covering Nagpur Road / Bypass, Balaji Town, and Giradkar Layout. Built on plain HTML/CSS/JS with no build step or paid services, it unifies ultra-low-budget civic modules — smart streetlights, public AQI display, drain/water-tank sensors, garbage van tracking, and WhatsApp-style citizen complaint reporting — into a single dashboard readable on both laptop projectors and mobile phones.

**Live Demo:** https://prarabdhadsaharkarai24f-cmyk.github.io/umred-smart-zone/

## Four Core Modules

- **Live Pilot Corridor Map & Node Controls** — Interactive SVG schematic of the ~1 km² zone with color-coded pins (green/red/amber) synced to node state; streetlight dimming, fault simulation, sensor spike testing, garbage van GPS tracking, and public AQI board telemetry.
- **Citizen WhatsApp-Style Complaint Portal** — Mobile-friendly intake form that auto-routes issues to the right department (Electrical, Sanitation, Water/Drainage, Roads), generates a Ticket ID (`UMR-2026-XXXX`), and lets citizens track resolution status.
- **Executive Analytics & SLA Alerts** — Zone health score, open vs. resolved ticket breakdown, department-wise SLA performance, SLA breach flags, and live search/filter across grievances.
- **One-Click Printable Municipal Report** — Clean print/PDF summary view with Umred Municipal Council header, date, executive metrics, active faults table, and open grievances table — designed for presenting to municipal decision-makers.

## Local Setup

No build step or backend required. Run a simple static server:

```bash
python -m http.server 8080
```

Then open: http://localhost:8080

Sample data lives in `data/pilot-seed.json`. All submitted tickets and toggled node states persist via `localStorage`; click **Reset Demo Data** to restore the seed state.

## Tech Stack

- Frontend: Plain HTML, CSS, JavaScript (no framework, no bundler)
- Optional backend: Lightweight Python FastAPI + SQLite (`backend/`) for persistent citizen tickets
- Deployment: Static hosting (GitHub Pages, Netlify, Vercel) — zero cost

## License

Open civic tech — free to use and adapt for municipal deployments.
