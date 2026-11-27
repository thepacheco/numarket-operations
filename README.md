# numarket Operations

Private operating map. One sealed vault per company. This is the hardware layer for numarket: a world map, an inside-the-company control center, a bounded ask, and tasks you can assign without leaving the floor.

This folder is the Grok preview app. It is not the portal at `app.numarket.us`.

## What a company click does

- The company buttons open **Inside**. That is three ontology layers: Ground, Work, and Signals. Each department is a colored particle cloud on its layer. Outside law, tomorrow, and news sit above Signals, and particles stream down into the company. That stream is sample data, not a live feed.
- **Zoom in**, scroll, or click a department. That layer opens into the particle network: the records and the links between them. Click a record and the right rail is the station. Assign stays on that record.
- **Three layers** pulls back to the three discs. **Map** returns to the geographic map and fits the company.
- **Globe** is the world. Pins hide once you pull back, so the planet is not a field of dots.
- Pins are clipped to the map. They must not paint over the side panels.
- There are no hardware icons on the inside view. Planes, trucks, and cranes stay on the map.

## The three demo companies

| Button | Trade | Portal cousin | What the floor shows |
| --- | --- | --- | --- |
| AeroPlate | Inflight catering | AeroGalley Partners | Flights are the only things that move. Trucks, gates, and people stay put. |
| Ridgeline | Construction | Summit Builders | Crews are a headcount at the site, not people walking. Equipment stays put. |
| Harborline | Recruiting desk | Brightline Partners is the portal's professional-services sample. This desk stands in until that repo is shared. | Client sites and candidate stages. No flights. Nobody walks. |

Brightline's actual service work is not in this repo. Do not invent it.

## Demo vs later

- The tape on the map is **Sample**. No Exa key, no flight feed, no weather vendor.
- Ask uses the rented model on a retrieved packet from this vault only. Training off. Other companies are filtered out.
- Tasks live in the session. No database. No sign-in.
- Email, hardware plugs, tomorrow's weather, and a news tape come later. See `docs/CLAUDE.md`.

## Brand

numarket Glow, from the marketing site:

- Ink `#0B1F2E`
- Teal `#38A3A5` (the accent; the code token is still `brass`)
- Glow `#80ED99` on the selected node
- Alert `#E07A5F` (issue, not a harsh red)
- Paper `#F4FBF8`

## Where this lives

This is its own repo: [thepacheco/numarket-operations](https://github.com/thepacheco/numarket-operations). It is not inside `numarket-website` and it is not the portal at `app.numarket.us`.

`thepacheco/numarket-website` stays the marketing site. `thepacheco/numarket-platform` was not visible from this login. Copy `src/components/keel`, `src/data/keel.ts`, `src/lib/keel-store.ts`, `src/lib/keel-ask.ts`, and the Glow tokens in `src/styles.css` into the portal when that repo is shared. Handoff notes are in `docs/CLAUDE.md`.
