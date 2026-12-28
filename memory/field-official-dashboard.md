---
name: field-official-dashboard
description: Field Official Dashboard requirements and design notes
metadata:
  type: project
---

## Field Official Dashboard (map-view)

Transform `map-view` into a field operations dashboard:
- KPI strip: Assigned, In Progress, SLA Due Soon, Resolved Today — 2x2 mobile / 4-across desktop, `tabular-nums`
- Filter pills: All | Pending | In Progress | Resolved — horizontal scroll-snap on mobile
- Task cards: priority/SLA badges, sector tag, action buttons (Start Work, Mark Resolved, Add Field Note / Photo)
- Modals/drawers must use `closeAllOverlays()` so touch never freezes on iOS

## Commissioner Dashboard (analytics-view)

Transform `analytics-view` into commissioner oversight dashboard:
- Exec KPI cards: Total Tickets, Resolution Rate, Avg Response Time, Active Field Staff — gold/teal accent borders
- Department/sector breakdown cards
- Escalation/SLA watch list
- Print / Export Municipal Report button with clean @media print output

## Status: COMPLETE & PUSHED
- Commit `2287745` pushed to origin main (5 files changed, +511/-16)
- `?v=officials-glass1` cache-bust applied to all CSS/JS refs in index.html

## Constraints (do NOT alter)
- Splash animation, 4-role login screen, Citizen Dashboard (`citizen-mode`), header layout / heritage SVG
- EN/HI/MR translations (i18n.js), localStorage persistence, STORAGE_VERSION
