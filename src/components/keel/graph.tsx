import { getTenant, statusLabel } from "@/data/keel";
import { useKeel } from "@/lib/keel-store";

export function OntologyGraph() {
  const tenantId = useKeel((state) => state.tenantId);
  const mode = useKeel((state) => state.graph);
  const setGraph = useKeel((state) => state.setGraph);
  const selectedId = useKeel((state) => state.selectedId);
  const select = useKeel((state) => state.select);
  const tenant = getTenant(tenantId);
  const nodes = tenant.entities.filter((entity) => mode === "all" || entity.story);
  const ids = new Set(nodes.map((node) => node.id));
  const relations = tenant.relations.filter((relation) => ids.has(relation.from) && ids.has(relation.to));
  const height = Math.max(420, ...nodes.map((node) => node.gy)) + 48;
  const byId = new Map(nodes.map((node) => [node.id, node]));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <p className="text-muted text-sm text-pretty">
          Open issues is the story that is actually wrong. All links is the whole company. The model never receives this
          drawing.
        </p>
      </div>
      <div className="flex gap-2 px-4 pt-3">
        <button
          type="button"
          onClick={() => setGraph("story")}
          className={`min-h-11 border px-3 text-sm ${mode === "story" ? "border-brass text-brass" : "border-line text-muted"}`}
        >
          Open issues
        </button>
        <button
          type="button"
          onClick={() => setGraph("all")}
          className={`min-h-11 border px-3 text-sm ${mode === "all" ? "border-brass text-brass" : "border-line text-muted"}`}
        >
          All links
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-2 py-3">
        <svg viewBox={`0 0 320 ${height}`} className="text-muted w-full" role="img" aria-label={`${tenant.name} ontology`}>
          {relations.map((relation) => {
            const from = byId.get(relation.from);
            const to = byId.get(relation.to);
            if (!from || !to) return null;
            return (
              <line
                key={`${relation.from}-${relation.label}-${relation.to}`}
                x1={from.gx}
                y1={from.gy}
                x2={to.gx}
                y2={to.gy}
                className="stroke-muted"
                strokeWidth={1}
                strokeOpacity={0.55}
              />
            );
          })}
          {nodes.map((node) => {
            const on = node.id === selectedId;
            const stroke = node.status === "alert" ? "stroke-alert" : node.status === "watch" ? "stroke-brass" : "stroke-line";
            return (
              <g key={node.id} onClick={() => select(node.id)} className="cursor-pointer">
                <circle
                  cx={node.gx}
                  cy={node.gy}
                  r={on ? 16 : 13}
                  className={`fill-surface ${stroke}`}
                  strokeWidth={on ? 2.4 : 1.4}
                />
                <text x={node.gx} y={node.gy + 26} textAnchor="middle" className="fill-ink" fontSize={9}>
                  {node.short}
                </text>
                <title>{`${node.name} · ${statusLabel(node.status)}`}</title>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
