import { useEffect, useState } from "react";
import { Building2, ClipboardList, Cpu, Map, Plane, Radio, Truck, Users, Wind } from "lucide-react";
import { corpusCount, getTenant, layerGroups, statusLabel, type LayerId, type StackId } from "@/data/keel";
import { useKeel } from "@/lib/keel-store";

function stackIcon(id: StackId) {
  if (id === "ground") return Map;
  if (id === "signals") return Radio;
  return ClipboardList;
}

function layerIcon(id: LayerId, tenantId: string) {
  if (id === "sites") return Building2;
  if (id === "movement" && tenantId === "ridgeline") return Truck;
  if (id === "movement") return Plane;
  if (id === "wind") return Wind;
  if (id === "hardware") return Cpu;
  if (id === "people") return Users;
  return ClipboardList;
}

export function LayerToggles({ onDone }: { onDone?: () => void }) {
  const tenantId = useKeel((state) => state.tenantId);
  const layers = useKeel((state) => state.layers);
  const toggleLayer = useKeel((state) => state.toggleLayer);
  const tenant = getTenant(tenantId);
  const groups = layerGroups(tenant);

  return (
    <div>
      {groups.map((group) => {
        const StackIcon = stackIcon(group.id);
        return (
          <section key={group.id} className="mt-3 first:mt-0">
            <h3 className="text-brass inline-flex items-center gap-2 font-mono text-xs tracking-wide">
              <StackIcon className="size-3.5" aria-hidden />
              {group.label}
            </h3>
            <ul>
              {group.items.map((item) => {
                const Icon = layerIcon(item.id, tenant.id);
                const on = layers[item.id];
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => toggleLayer(item.id)}
                      aria-pressed={on}
                      className="flex min-h-11 w-full items-center justify-between gap-2 text-sm"
                    >
                      <span className="text-ink inline-flex items-center gap-2">
                        <Icon className="text-muted size-4" aria-hidden />
                        {item.label}
                      </span>
                      <span className={on ? "text-brass" : "text-muted"}>{on ? "On" : "Off"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {onDone && (
        <button type="button" onClick={onDone} className="text-muted min-h-11 text-xs">
          Close
        </button>
      )}
    </div>
  );
}

export function LeftRail() {
  const tenantId = useKeel((state) => state.tenantId);
  const selectedId = useKeel((state) => state.selectedId);
  const select = useKeel((state) => state.select);
  const tenant = getTenant(tenantId);
  const others = ["AeroPlate", "Harborline", "Ridgeline"].filter((name) => name !== tenant.name);
  const issues = tenant.entities.filter((entity) => entity.status !== "ok");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setTick(0);
    const id = window.setInterval(() => setTick((value) => value + 1), 4200);
    return () => window.clearInterval(id);
  }, [tenantId]);

  const live = tenant.feed.length ? tick % tenant.feed.length : 0;

  return (
    <aside className="border-line bg-surface relative z-30 hidden w-72 shrink-0 flex-col border-r md:flex">
      <div className="border-line border-b px-4 py-4">
        <p className="text-brass font-mono text-xs tracking-wide">{tenant.trade}</p>
        <p className="text-ink mt-2 text-sm text-pretty">{tenant.pitch}</p>
        <p className="text-muted mt-2 text-xs text-pretty">{tenant.layout}</p>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <section className="border-line border-b px-4 py-3">
          <h2 className="text-muted font-mono text-xs tracking-wide">Layers</h2>
          <LayerToggles />
        </section>
        <section className="border-line border-b px-4 py-3">
          <h2 className="text-muted font-mono text-xs tracking-wide">Open issues</h2>
          <ul className="mt-2 flex flex-col gap-1">
            {issues.map((entity) => {
              const on = entity.id === selectedId;
              return (
                <li key={entity.id}>
                  <button
                    type="button"
                    onClick={() => select(entity.id)}
                    className={`flex min-h-11 w-full items-start gap-2 border px-2 py-2 text-left ${on ? "border-brass" : "border-transparent"}`}
                  >
                    <span
                      className={`mt-1 size-2 shrink-0 rounded-full ${entity.status === "alert" ? "bg-alert" : "bg-brass"}`}
                    />
                    <span>
                      <span className="text-ink block text-sm">{entity.short}</span>
                      <span className="text-muted block text-xs">{statusLabel(entity.status)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-muted font-mono text-xs tracking-wide">Sample tape</h2>
            <span className="keel-live text-alert font-mono text-xs">Live demo</span>
          </div>
          <p className="text-muted mt-1 text-xs">Not a vendor feed. A real key drops in later.</p>
          <ul className="mt-2 flex flex-col gap-2">
            {tenant.feed.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => select(item.entityId)}
                  className={`w-full border px-2 py-2 text-left ${index === live ? "border-brass" : "border-transparent"}`}
                >
                  <span className="text-brass font-mono text-xs">{item.source}</span>
                  <span className="text-ink mt-1 block text-sm">{item.title}</span>
                  <span className="text-muted mt-1 block text-xs text-pretty">{item.detail}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="border-line border-t px-4 py-3">
        <p className="text-muted font-mono text-xs">This vault · {corpusCount(tenant)} objects</p>
        <ul className="text-muted mt-2 flex flex-col gap-1 text-xs">
          <li>Files stay here. Weights stay rented.</li>
          <li>Sealed from {others.join(" and ")}.</li>
        </ul>
      </div>
    </aside>
  );
}