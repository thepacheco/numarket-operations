import { Lock } from "lucide-react";
import { getTenant, tenants } from "@/data/keel";
import { useKeel } from "@/lib/keel-store";
import { LeftRail } from "@/components/keel/left-rail";
import { MapStage } from "@/components/keel/map-stage";
import { RightRail } from "@/components/keel/right-rail";
import { SiteStage } from "@/components/keel/site-stage";
import { TaskComposer } from "@/components/keel/tasks";

export function KeelApp() {
  const tenantId = useKeel((state) => state.tenantId);
  const setTenant = useKeel((state) => state.setTenant);
  const stage = useKeel((state) => state.stage);
  const sheet = useKeel((state) => state.sheet);
  const setSheet = useKeel((state) => state.setSheet);
  const selectedId = useKeel((state) => state.selectedId);
  const tenant = getTenant(tenantId);
  const selected = tenant.entities.find((entity) => entity.id === selectedId);

  return (
    <main className="bg-paper text-ink flex h-dvh flex-col overflow-hidden">
      <header className="border-line bg-surface relative z-30 flex shrink-0 flex-col gap-2 border-b px-3 py-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-sm tracking-widest">numarket</p>
            <p className="text-muted text-xs">Operations</p>
          </div>
          <p className="text-muted inline-flex shrink-0 items-center gap-1 font-mono text-xs">
            <Lock className="size-3" aria-hidden />
            Sealed vault
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {tenants.map((item) => {
            const on = item.id === tenantId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTenant(item.id)}
                aria-pressed={on}
                className={`min-h-11 truncate border px-2 text-sm ${on ? "border-brass bg-raised text-brass" : "border-line text-ink"}`}
              >
                {item.name}
              </button>
            );
          })}
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <LeftRail />
        {stage === "inside" ? <SiteStage key={tenantId} /> : <MapStage />}
        <aside className="border-line bg-surface relative z-30 hidden w-96 shrink-0 flex-col border-l lg:flex">
          <RightRail />
        </aside>
      </div>
      <div className="border-line bg-surface relative z-30 shrink-0 border-t lg:hidden">
        <button
          type="button"
          onClick={() => setSheet(!sheet)}
          aria-expanded={sheet}
          className="flex min-h-16 w-full items-center justify-between gap-3 px-4 text-left"
        >
          <span className="min-w-0">
            <span className="text-ink block truncate text-sm">{selected?.name ?? tenant.name}</span>
            <span className="text-muted block truncate text-xs">{selected ? selected.summary : tenant.brief}</span>
          </span>
          <span className="text-brass shrink-0 font-mono text-xs">{sheet ? "Close" : "Open"}</span>
        </button>
        {sheet && (
          <div className="border-line h-96 border-t">
            <RightRail />
          </div>
        )}
      </div>
      <TaskComposer />
    </main>
  );
}