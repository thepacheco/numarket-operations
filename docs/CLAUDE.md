# Claude handoff — numarket Operations

Pick up from this app. Do not start a second map. Do not rename the three demo companies unless Brandon asks.

## Stack

TanStack Start, React 19, Tailwind v4 tokens in `src/styles.css`, Zustand in `src/lib/keel-store.ts`, MapLibre GL in `src/components/keel/map-stage.tsx`. Ontology, retrieval, and the three companies live in `src/data/keel.ts`. Ask is the server function `src/lib/keel-ask.ts`. Auth and database stay off.

Dev server is `npm run dev` on `0.0.0.0:8080`. `startup.sh` is the revive contract. Do not bind another port.

## Ontology rules

A company is a sealed vault: entities, relations, vault docs, feed, tasks. The model never receives the whole graph. `retrieve()` scores the question, always pulls non-ok nodes on a problem question, expands one hop, and caps the packet. Automations in Build compile to node ids with no model in the loop.

Status words are Issue, Watch, Clear. Do not bring back "Break".

Layers are a stack, not a second map:

- Ground — sites (client sites on Harborline)
- Work — people, hardware, movement, tasks
- Signals — wind, and later weather / news

Company layout is not one template:

- Catering may show flights and a live signal.
- Construction must not show people walking. Crews are a count at the site. Equipment stays put.
- Recruiting is not flights. Client sites and candidate stages only.

`tenant.layout` is the one line that says this. Keep it on the floor.

## What a click shows

Clicking a company opens `SiteStage` (`stage: "inside"`). That is a three-layer particle ontology, not icons and not a floor of squares.

- Ground, Work, and Signals are separate discs. Departments are colored particle clouds on their layer. Labels sit with the layer, not on top of the rails.
- Outside law, tomorrow, and news sit above Signals. Particles travel down into the company. That is the sample pull. Do not pretend it is live Exa, weather, or news.
- Zoom in, scroll, or click a department. The other layers leave and that department opens into the network: records, links, and particles moving on the links. Open tasks are small moving dots, not squares.
- Click a record. The right rail is the station. Assign stays on that record.
- **Three layers** returns to the discs. **Map** returns to the geographic map.
- Do not draw planes, trucks, cranes, or people on this canvas. Those belong on the map only.

Map pins are DOM markers. They must stay inside `.keel-map` (`overflow: hidden`, `isolation: isolate`). Rails and the header are `z-30`. On globe zoom (`< 9`) pins and routes hide. Blinking issue dots must not sit on top of the panels.

Map pins are DOM markers. They must stay inside `.keel-map` (`overflow: hidden`, `isolation: isolate`). Rails and the header are `z-30`. On globe zoom (`< 9`) pins and routes hide. Blinking issue dots must not sit on top of the panels.

## Brand

Use the Glow palette in `src/styles.css`. Teal is the accent (`brass` token). Glow is the selected-node ring. Do not go back to the warm brass/cream theme or to dark mode.

## What is sample

`tenant.feed` is a labeled sample tape. Do not call a flight API, Exa, or a weather vendor for the demo. A real key can replace the tape later; keep the Sample label until it is real.

## Portal

Marketing repo `thepacheco/numarket-website` is readable. Portal repo `thepacheco/numarket-platform` 404s on this login. Live samples on `app.numarket.us` are Summit Builders (construction), AeroGalley Partners (flight catering), Brightline Partners (professional services). This app's Ridgeline / AeroPlate / Harborline are the operating stories for those three. Do not invent Brightline's service line.

Do not push this app into the marketing repo.

## Next, in this order

1. Weather for tomorrow and a short news line, still labeled sample until a key exists. Same tape slot. Do not cover the panels.
2. Exa (or the same kind of public web feed) as a per-company signal, not a shared dump. A construction company does not get flight tracks.
3. Hardware plugs: a reading arrives, the matching node updates, an open task can spawn. Crane anemometer is the pattern.
4. Email stays sealed in the vault. An automation may draft; it does not send itself.
5. When `numarket-platform` is shared, this floor is the operations surface. Do not rebuild the portal's dashboards here.

## Do not

- Add sign-in or a database unless Brandon asks for accounts.
- Train on a company's rows, or let one vault read another.
- Plot every entity on the globe.
- Show construction crews as moving dots.
- Ship a vendor integration that is still sample data.
