import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import { Building2, Globe, Layers } from "lucide-react";
import { getTenant, type Entity, type Status } from "@/data/keel";
import { useKeel } from "@/lib/keel-store";
import { LayerToggles } from "@/components/keel/left-rail";

const ALERT = "#e07a5f";
const BRASS = "#38a3a5";
const LINE = "#5c7380";

function geodesic(a: [number, number], b: [number, number], t: number): [number, number] {
  const rad = Math.PI / 180;
  const lat1 = a[1] * rad;
  const lon1 = a[0] * rad;
  const lat2 = b[1] * rad;
  const lon2 = b[0] * rad;
  const d = 2 * Math.asin(
    Math.sqrt(
      Math.sin((lat2 - lat1) / 2) ** 2 +
        Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2,
    ),
  );
  if (d === 0) return a;
  const A = Math.sin((1 - t) * d) / Math.sin(d);
  const B = Math.sin(t * d) / Math.sin(d);
  const x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
  const y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
  const z = A * Math.sin(lat1) + B * Math.sin(lat2);
  return [Math.atan2(y, x) / rad, Math.atan2(z, Math.sqrt(x * x + y * y)) / rad];
}

function screenAngle(map: MlMap, from: [number, number], to: [number, number]): number {
  const a = map.project(from);
  const b = map.project(to);
  return (Math.atan2(b.x - a.x, -(b.y - a.y)) * 180) / Math.PI;
}

function pinButton(entity: Entity): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "keel-pin";
  button.dataset.status = entity.status;
  button.dataset.kind = entity.kind;
  button.setAttribute("aria-label", entity.name);
  if (entity.kind === "signal" || entity.windFrom != null) {
    button.innerHTML =
      '<span class="keel-spin" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3v12M12 15l-4.5-4.5M12 15l4.5-4.5"/></svg></span><span class="keel-pin-label"></span>';
  } else {
    button.innerHTML = '<span class="keel-pin-dot"></span><span class="keel-pin-label"></span>';
  }
  const label = button.querySelector(".keel-pin-label");
  if (label) label.textContent = entity.short;
  return button;
}

function routeFeatures(entities: Entity[]) {
  return {
    type: "FeatureCollection" as const,
    features: entities
      .filter((entity) => entity.dest)
      .map((entity) => {
        const dest = entity.dest as [number, number];
        const coords = Array.from({ length: 28 }, (_, index) =>
          geodesic([entity.lng, entity.lat], dest, index / 27),
        );
        return {
          type: "Feature" as const,
          properties: { status: entity.status satisfies Status },
          geometry: { type: "LineString" as const, coordinates: coords },
        };
      }),
  };
}

function tryBuildings(map: MlMap) {
  if (map.getLayer("keel-buildings")) return;
  const style = map.getStyle();
  const layer = style.layers?.find(
    (item) => item.type === "fill" && "source-layer" in item && String(item["source-layer"]).includes("building"),
  );
  if (!layer || !("source" in layer) || typeof layer.source !== "string") return;
  const sourceLayer = "source-layer" in layer ? String(layer["source-layer"]) : "building";
  map.addLayer({
    id: "keel-buildings",
    type: "fill-extrusion",
    source: layer.source,
    "source-layer": sourceLayer,
    minzoom: 13,
    paint: {
      "fill-extrusion-color": "#d7e6e2",
      "fill-extrusion-height": ["coalesce", ["get", "render_height"], ["get", "height"], 14],
      "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
      "fill-extrusion-opacity": 0.72,
    },
  });
}

export function MapStage() {
  const host = useRef<HTMLDivElement>(null);
  const tenantId = useKeel((state) => state.tenantId);
  const requestCamera = useKeel((state) => state.requestCamera);
  const setStage = useKeel((state) => state.setStage);
  const [layersOpen, setLayersOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [far, setFar] = useState(false);
  const [tape, setTape] = useState(0);
  const tenant = getTenant(tenantId);
  const feed = tenant.feed.length ? tenant.feed[tape % tenant.feed.length] : undefined;

  useEffect(() => {
    setTape(0);
    const id = window.setInterval(() => setTape((value) => value + 1), 4200);
    return () => window.clearInterval(id);
  }, [tenantId]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let map: MlMap | null = null;
    let mlApi: typeof import("maplibre-gl") | null = null;
    let dead = false;
    const pins = new Map<string, { marker: Marker; entity: Entity; button: HTMLButtonElement }>();
    const progress = new Map<string, number>();
    let renderedTenant = "";
    let frame = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const positionOf = (entity: Entity): [number, number] => {
      if (!entity.airborne || !entity.dest) return [entity.lng, entity.lat];
      const t = progress.get(entity.id) ?? entity.progress ?? 0.2;
      return geodesic([entity.lng, entity.lat], entity.dest, t);
    };

    const syncRoutes = (entities: Entity[]) => {
      const source = map?.getSource("keel-routes") as GeoJSONSource | undefined;
      source?.setData(routeFeatures(entities));
      if (map?.getLayer("keel-routes")) {
        const show = useKeel.getState().layers.movement && (map.getZoom() ?? 12) >= 9;
        map.setLayoutProperty("keel-routes", "visibility", show ? "visible" : "none");
      }
    };

    const paintSelection = () => {
      const selected = useKeel.getState().selectedId;
      for (const [id, pin] of pins) {
        pin.button.classList.toggle("is-on", id === selected);
        pin.button.style.zIndex = id === selected ? "3" : "1";
      }
    };

    const ensurePins = (flyHome: boolean) => {
      if (!map || !mlApi) return;
      const state = useKeel.getState();
      const current = getTenant(state.tenantId);
      const want = current.entities.filter((entity) => entity.map && state.layers[entity.layer]);
      const wantIds = new Set(want.map((entity) => entity.id));
      if (renderedTenant !== current.id) {
        for (const pin of pins.values()) pin.marker.remove();
        pins.clear();
        progress.clear();
        renderedTenant = current.id;
        if (flyHome) {
          map.flyTo({
            center: current.camera.center,
            zoom: current.camera.zoom,
            pitch: current.camera.pitch,
            bearing: current.camera.bearing,
            duration: reduce ? 0 : 1400,
            essential: true,
          });
        }
      }
      for (const [id, pin] of pins) {
        if (!wantIds.has(id)) {
          pin.marker.remove();
          pins.delete(id);
        }
      }
      for (const entity of want) {
        if (pins.has(entity.id)) continue;
        const button = pinButton(entity);
        button.addEventListener("click", () => useKeel.getState().select(entity.id));
        const marker = new mlApi.Marker({ element: button, anchor: "center" })
          .setLngLat(positionOf(entity))
          .addTo(map);
        if (entity.airborne) progress.set(entity.id, entity.progress ?? 0.2);
        pins.set(entity.id, { marker, entity, button });
      }
      paintSelection();
      syncRoutes(current.entities.filter((entity) => entity.map));
    };

    const step = (now: number, last: number) => {
      if (!map || dead) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      const bearing = map.getBearing();
      for (const pin of pins.values()) {
        const entity = pin.entity;
        if (entity.airborne && entity.dest && !reduce) {
          const next = (progress.get(entity.id) ?? 0.2) + dt * 0.012;
          const wrapped = next > 0.9 ? 0.08 : next;
          progress.set(entity.id, wrapped);
          const at = geodesic([entity.lng, entity.lat], entity.dest, wrapped);
          const ahead = geodesic([entity.lng, entity.lat], entity.dest, Math.min(0.98, wrapped + 0.01));
          pin.marker.setLngLat(at);
          const dot = pin.button.querySelector(".keel-pin-dot") as HTMLElement | null;
          if (dot) dot.style.transform = `rotate(${screenAngle(map, at, ahead)}deg)`;
        }
        if (entity.windFrom != null) {
          const spin = pin.button.querySelector(".keel-spin") as HTMLElement | null;
          if (spin) spin.style.transform = `rotate(${entity.windFrom + 180 - bearing}deg)`;
        }
      }
      frame = requestAnimationFrame((t) => step(t, now));
    };

    const boot = async () => {
      const ml = await import("maplibre-gl");
      if (dead || !host.current) return;
      mlApi = ml;
      const opening = getTenant(useKeel.getState().tenantId);
      map = new ml.Map({
        container: host.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: opening.camera.center,
        zoom: opening.camera.zoom,
        pitch: opening.camera.pitch,
        bearing: opening.camera.bearing,
        attributionControl: { compact: true },
        maxPitch: 72,
      });
      map.addControl(new ml.NavigationControl({ visualizePitch: true }), "top-right");
      map.on("zoom", () => {
        const zoom = map?.getZoom() ?? 12;
        const farNow = zoom < 9;
        setFar(farNow);
        for (const pin of pins.values()) pin.marker.getElement().style.display = farNow ? "none" : "";
        if (map?.getLayer("keel-routes")) {
          map.setLayoutProperty("keel-routes", "visibility", farNow ? "none" : "visible");
        }
      });
      map.on("load", () => {
        if (!map || dead) return;
        try {
          map.setProjection({ type: "globe" });
        } catch {
          /* mercator still carries the company */
        }
        try {
          tryBuildings(map);
        } catch {
          /* buildings are optional */
        }
        map.addSource("keel-routes", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "keel-routes",
          type: "line",
          source: "keel-routes",
          paint: {
            "line-color": ["match", ["get", "status"], "alert", ALERT, "watch", BRASS, LINE],
            "line-width": 1.6,
            "line-dasharray": [1.4, 1.1],
            "line-opacity": 0.8,
          },
        });
        ensurePins(false);
        setReady(true);
        frame = requestAnimationFrame((t) => step(t, t));
      });
    };

    const unsub = useKeel.subscribe((state, prev) => {
      if (!map?.isStyleLoaded()) return;
      if (state.tenantId !== prev.tenantId || state.layers !== prev.layers) {
        ensurePins(state.tenantId !== prev.tenantId);
      }
      if (state.selectedId !== prev.selectedId) {
        paintSelection();
        const entity = getTenant(state.tenantId).entities.find((item) => item.id === state.selectedId);
        if (entity?.map) {
          map.flyTo({
            center: [entity.lng, entity.lat],
            zoom: Math.max(map.getZoom(), 12),
            pitch: Math.max(map.getPitch(), 50),
            duration: reduce ? 0 : 900,
            essential: true,
          });
        }
      }
      if (state.camera && state.camera !== prev.camera) {
        const current = getTenant(state.tenantId);
        if (state.camera === "globe") {
          map.flyTo({
            center: current.camera.center,
            zoom: 2.15,
            pitch: 0,
            bearing: 0,
            duration: reduce ? 0 : 1600,
            essential: true,
          });
        } else {
          map.flyTo({
            center: current.camera.center,
            zoom: current.camera.zoom,
            pitch: current.camera.pitch,
            bearing: current.camera.bearing,
            duration: reduce ? 0 : 1200,
            essential: true,
          });
        }
        useKeel.getState().clearCamera();
      }
    });

    const observer = new ResizeObserver(() => map?.resize());
    observer.observe(el);
    void boot();

    return () => {
      dead = true;
      unsub();
      observer.disconnect();
      cancelAnimationFrame(frame);
      map?.remove();
    };
  }, []);

  return (
    <div className="keel-map relative min-h-0 flex-1 bg-paper">
      <div ref={host} className={far ? "keel-map-far absolute inset-0" : "absolute inset-0"} />
      {!ready && (
        <div className="pointer-events-none absolute inset-0 flex items-end p-4">
          <p className="bg-surface text-muted font-mono text-xs">Drawing the base map</p>
        </div>
      )}
      <div className="absolute top-3 left-3 z-10 flex flex-col items-start gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-expanded={layersOpen}
            onClick={() => setLayersOpen((open) => !open)}
            className="border-line bg-surface text-ink inline-flex min-h-11 items-center gap-2 border px-3 text-sm md:hidden"
          >
            <Layers className="size-4" aria-hidden />
            Layers
          </button>
          <button
            type="button"
            onClick={() => requestCamera("globe")}
            className="border-line bg-surface text-ink inline-flex min-h-11 items-center gap-2 border px-3 text-sm"
          >
            <Globe className="size-4" aria-hidden />
            Globe
          </button>
          <button
            type="button"
            onClick={() => setStage("inside")}
            className="border-line bg-surface text-ink inline-flex min-h-11 items-center gap-2 border px-3 text-sm"
          >
            <Building2 className="size-4" aria-hidden />
            Inside
          </button>
        </div>
        {layersOpen && <MobileLayers onDone={() => setLayersOpen(false)} />}
      </div>
      <div className="border-line bg-surface absolute right-16 bottom-3 left-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 border px-3 py-2">
        <span className="bg-alert inline-block size-2 rounded-full" />
        <span className="text-muted font-mono text-xs">Issue</span>
        <span className="bg-brass inline-block size-2 rounded-full" />
        <span className="text-muted font-mono text-xs">Watch</span>
        <span className="bg-muted inline-block size-2 rounded-full" />
        <span className="text-muted font-mono text-xs">Clear</span>
        {feed && (
          <span className="text-ink min-w-0 truncate font-mono text-xs">
            <span className="keel-live text-alert">Sample</span>
            <span className="text-muted"> · </span>
            <span className="text-brass">{feed.source}</span>
            <span className="text-muted"> · </span>
            {feed.title}
          </span>
        )}
      </div>
    </div>
  );
}

function MobileLayers({ onDone }: { onDone: () => void }) {
  return (
    <div className="border-line bg-surface w-56 border p-3">
      <LayerToggles onDone={onDone} />
    </div>
  );
}
