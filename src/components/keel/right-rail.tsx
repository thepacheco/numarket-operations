import { useState } from "react";
import { assignable, compileBuild, entityById, getTenant, statusLabel, type Spec, type Tenant, type VaultDoc, type WorkItem } from "@/data/keel";
import { askKeel } from "@/lib/keel-ask";
import { useKeel, type Tab, type Turn } from "@/lib/keel-store";
import { OntologyGraph } from "@/components/keel/graph";
import { TaskList } from "@/components/keel/tasks";

const TABS: { id: Tab; label: string }[] = [
  { id: "brief", label: "Station" },
  { id: "graph", label: "Links" },
  { id: "tasks", label: "Tasks" },
  { id: "vault", label: "Vault" },
  { id: "ask", label: "Ask" },
  { id: "build", label: "Build" },
];

const NO_TURNS: Turn[] = [];
const NO_SPECS: Spec[] = [];
const NO_TASKS: WorkItem[] = [];

export function RightRail() {
  const tab = useKeel((state) => state.tab);
  const setTab = useKeel((state) => state.setTab);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div role="tablist" aria-label="Company" className="border-line flex border-b">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-11 flex-1 px-1 text-xs whitespace-nowrap ${tab === item.id ? "text-brass border-brass border-b-2" : "text-muted"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        {tab === "brief" && <Brief />}
        {tab === "graph" && <OntologyGraph />}
        {tab === "tasks" && <TaskList />}
        {tab === "vault" && <Vault />}
        {tab === "ask" && <Ask />}
        {tab === "build" && <Build />}
      </div>
    </div>
  );
}

function Brief() {
  const tenantId = useKeel((state) => state.tenantId);
  const selectedId = useKeel((state) => state.selectedId);
  const select = useKeel((state) => state.select);
  const openComposer = useKeel((state) => state.openComposer);
  const setTab = useKeel((state) => state.setTab);
  const tasks = useKeel((state) => state.tasks[tenantId] ?? NO_TASKS);
  const tenant = getTenant(tenantId);
  const entity = selectedId ? entityById(tenant, selectedId) : undefined;
  const links = entity
    ? tenant.relations.filter((relation) => relation.from === entity.id || relation.to === entity.id)
    : [];
  const openTasks = entity ? tasks.filter((task) => task.entityId === entity.id && task.status === "open") : [];
  const people = assignable(tenant);

  return (
    <div className="h-full overflow-auto px-4 py-4">
      {entity ? (
        <>
          <p className="text-brass font-mono text-xs">
            {kindLabel(entity.kind)} · {statusLabel(entity.status)}
          </p>
          <h2 className="text-ink mt-1 text-xl text-balance">{entity.name}</h2>
          <dl className="mt-4 grid grid-cols-2 gap-3">
            {entity.meta.map((item) => (
              <div key={item.label} className="border-line bg-raised border px-2 py-2">
                <dt className="text-muted font-mono text-xs">{item.label}</dt>
                <dd className="text-ink mt-1 text-sm">{item.value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => openComposer(entity.id)} className="bg-brass text-paper min-h-11 px-3 text-sm">
              Assign task
            </button>
            <button type="button" onClick={() => setTab("tasks")} className="border-line text-ink min-h-11 border px-3 text-sm">
              Task list
            </button>
          </div>
          {openTasks.length > 0 && (
            <div className="mt-4">
              <h3 className="text-muted font-mono text-xs">Open on this asset</h3>
              <ul className="mt-2 flex flex-col gap-2">
                {openTasks.map((task) => (
                  <li key={task.id} className="border-line border px-2 py-2">
                    <p className="text-ink text-sm">{task.title}</p>
                    <p className="text-muted mt-1 text-xs">
                      {task.assigneeIds.map((id) => people.find((person) => person.id === id)?.short ?? id).join(", ") ||
                        "Unassigned"}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {links.length > 0 && (
            <div className="mt-5">
              <h3 className="text-muted font-mono text-xs">On this station</h3>
              <ul className="mt-2 flex flex-col gap-1">
                {links.map((relation) => {
                  const otherId = relation.from === entity.id ? relation.to : relation.from;
                  const other = entityById(tenant, otherId);
                  if (!other) return null;
                  return (
                    <li key={`${relation.from}-${relation.label}-${relation.to}`}>
                      <button
                        type="button"
                        onClick={() => select(other.id)}
                        className="text-ink min-h-11 text-left text-sm"
                      >
                        <span className="text-muted">{relation.label}</span> {other.short}
                        <span className="text-muted"> · {statusLabel(other.status)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <p className="text-muted mt-4 text-sm text-pretty">{entity.summary}</p>
          <button type="button" onClick={() => select(null)} className="text-muted mt-4 min-h-11 text-sm">
            Back to the company
          </button>
        </>
      ) : (
        <>
          <p className="text-brass font-mono text-xs">{tenant.name}</p>
          <h2 className="text-ink mt-1 text-xl text-balance">What is actually going on</h2>
          <p className="text-ink mt-3 text-sm text-pretty">{tenant.brief}</p>
          <p className="text-muted mt-3 text-sm text-pretty">{tenant.layout}</p>
          <button type="button" onClick={() => openComposer(null)} className="bg-brass text-paper mt-4 min-h-11 px-3 text-sm">
            Assign a task
          </button>
        </>
      )}
    </div>
  );
}

function kindLabel(kind: string): string {
  if (kind === "crew") return "Crew";
  if (kind === "candidate") return "Candidate";
  if (kind === "requisition") return "Req";
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

function Vault() {
  const tenantId = useKeel((state) => state.tenantId);
  const select = useKeel((state) => state.select);
  const tenant = getTenant(tenantId);
  const others = ["AeroPlate", "Harborline", "Ridgeline"].filter((name) => name !== tenant.name);
  return (
    <div className="h-full overflow-auto px-4 py-4">
      <p className="text-muted text-sm text-pretty">
        Files, mail, and scans for {tenant.name} only. They are not copied into model weights, and {others.join(" / ")}{" "}
        cannot read them.
      </p>
      <ul className="mt-4 flex flex-col gap-3">
        {tenant.vault.map((doc) => (
          <li key={doc.id} className="border-line bg-raised border p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-brass font-mono text-xs">{vaultKind(doc.kind)}</span>
              <span className="text-muted font-mono text-xs">Sealed</span>
            </div>
            <h3 className="text-ink mt-2 text-sm">{doc.title}</h3>
            <p className="text-muted mt-1 text-sm text-pretty">{doc.excerpt}</p>
            <button type="button" onClick={() => select(doc.entityId)} className="text-brass mt-2 min-h-11 text-sm">
              Open the node
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function vaultKind(kind: VaultDoc["kind"]): string {
  if (kind === "email") return "Mail";
  if (kind === "sop") return "Rule";
  if (kind === "scan") return "Hardware log";
  return "File";
}

function Ask() {
  const tenantId = useKeel((state) => state.tenantId);
  const turns = useKeel((state) => state.turns[tenantId] ?? NO_TURNS);
  const pushTurn = useKeel((state) => state.pushTurn);
  const patchTurn = useKeel((state) => state.patchTurn);
  const tenant = getTenant(tenantId);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || busy) return;
    const id = `${Date.now()}`;
    pushTurn(tenantId, { id, question: trimmed, status: "loading" });
    setDraft("");
    setBusy(true);
    try {
      const result = await askKeel({ data: { tenantId, question: trimmed } });
      const tokens = Math.max(1, Math.round(result.packet.packedChars / 4));
      patchTurn(tenantId, id, {
        status: result.ok ? "done" : "error",
        text: result.text,
        error: result.ok ? undefined : result.error,
        filtered: result.filtered,
        source: result.source,
        packedNodes: result.packet.entities.length,
        corpus: result.packet.corpus,
        tokens,
        nodeNames: result.packet.entities.map((entity) => entity.name),
      });
    } catch (error) {
      patchTurn(tenantId, id, {
        status: "error",
        error: error instanceof Error ? error.message : "The ask did not complete.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-auto px-4 py-4">
        {turns.length === 0 && (
          <p className="text-muted text-sm text-pretty">
            Ask about {tenant.name}. The ontology is walked first, and the model only sees the nodes that question touched.
            The rest of the vault stays put, which is how the window does not fill up.
          </p>
        )}
        <ul className="flex flex-col gap-4">
          {turns.map((turn) => (
            <li key={turn.id} className="border-line border-t pt-3">
              <p className="text-brass font-mono text-xs">{turn.question}</p>
              {turn.status === "loading" && <p className="text-muted mt-2 text-sm">Walking the graph…</p>}
              {turn.error && <p className="text-alert mt-2 text-sm text-pretty">{turn.error}</p>}
              {turn.text && <p className="text-ink mt-2 text-sm text-pretty whitespace-pre-wrap">{turn.text}</p>}
              {turn.packedNodes != null && turn.corpus != null && turn.tokens != null && (
                <p className="text-muted mt-2 font-mono text-xs">
                  Packed {turn.packedNodes} of {turn.corpus} · ~{turn.tokens} tokens · training off
                  {turn.filtered ? " · egress filter redacted a sealed name" : " · egress filter clear"}
                  {turn.source === "model" ? " · rented model" : " · ontology only"}
                </p>
              )}
              {turn.nodeNames && turn.nodeNames.length > 0 && (
                <p className="text-muted mt-1 text-xs text-pretty">{turn.nodeNames.join(" · ")}</p>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="border-line border-t px-4 py-3">
        <div className="flex flex-col gap-2">
          {tenant.prompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={busy}
              onClick={() => void submit(prompt)}
              className="border-line text-ink min-h-11 border px-3 text-left text-sm disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(draft);
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={`Ask ${tenant.name}`}
            aria-label={`Ask ${tenant.name}`}
            className="border-line bg-paper text-ink placeholder:text-muted min-h-11 min-w-0 flex-1 border px-3 text-sm"
          />
          <button
            type="submit"
            disabled={busy || !draft.trim()}
            className="bg-brass text-paper min-h-11 px-4 text-sm font-medium disabled:opacity-50"
          >
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}

function Build() {
  const tenantId = useKeel((state) => state.tenantId);
  const armed = useKeel((state) => state.armed[tenantId] ?? NO_SPECS);
  const toggleArm = useKeel((state) => state.toggleArm);
  const tenant = getTenant(tenantId);
  const [custom, setCustom] = useState("");
  const [shown, setShown] = useState<Spec | null>(null);
  const spec = resolveSpec(tenant, shown);

  return (
    <div className="h-full overflow-auto px-4 py-4">
      <p className="text-muted text-sm text-pretty">
        Automations compile off the ontology. They bind to node ids. The model is not in this loop, so a long vault
        never becomes a long prompt.
      </p>
      <div className="mt-3 flex flex-col gap-2">
        {tenant.presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => setShown(preset)}
            className={`min-h-11 border px-3 text-left text-sm ${spec?.id === preset.id ? "border-brass text-brass" : "border-line text-ink"}`}
          >
            {preset.title}
          </button>
        ))}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!custom.trim()) return;
          setShown(compileBuild(tenant, custom));
          setCustom("");
        }}
      >
        <input
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          placeholder="Or describe the automation"
          aria-label="Describe an automation"
          className="border-line bg-paper text-ink placeholder:text-muted min-h-11 min-w-0 flex-1 border px-3 text-sm"
        />
        <button type="submit" className="border-line text-ink min-h-11 border px-3 text-sm">
          Compile
        </button>
      </form>
      {spec && (
        <SpecCard
          spec={spec}
          armed={armed.some((item) => item.id === spec.id)}
          onArm={() => toggleArm(tenantId, spec)}
        />
      )}
    </div>
  );
}

function resolveSpec(tenant: Tenant, shown: Spec | null): Spec | null {
  if (shown && tenant.presets.some((preset) => preset.id === shown.id)) {
    return tenant.presets.find((preset) => preset.id === shown.id) ?? null;
  }
  if (
    shown?.id.startsWith("custom-") &&
    shown.reads.every((id) => tenant.entities.some((entity) => entity.id === id))
  ) {
    return shown;
  }
  return tenant.presets[0] ?? null;
}

function SpecCard({ spec, armed, onArm }: { spec: Spec; armed: boolean; onArm: () => void }) {
  const tenant = getTenant(useKeel((state) => state.tenantId));
  return (
    <article className="border-line bg-raised mt-4 border p-3">
      <h3 className="text-ink text-base">{spec.title}</h3>
      <dl className="mt-3 flex flex-col gap-3 text-sm">
        <div>
          <dt className="text-muted font-mono text-xs">Trigger</dt>
          <dd className="text-ink mt-1 text-pretty">{spec.trigger}</dd>
        </div>
        <div>
          <dt className="text-muted font-mono text-xs">Reads</dt>
          <dd className="text-ink mt-1">{spec.reads.map((id) => entityById(tenant, id)?.short ?? id).join(" · ")}</dd>
        </div>
        <div>
          <dt className="text-muted font-mono text-xs">Note</dt>
          <dd className="text-ink mt-1 font-mono text-xs whitespace-pre-wrap">{spec.note}</dd>
        </div>
        <div>
          <dt className="text-muted font-mono text-xs">Stays behind</dt>
          <dd className="text-muted mt-1 text-pretty">{spec.keeps}</dd>
        </div>
      </dl>
      <button
        type="button"
        onClick={onArm}
        className={`mt-4 min-h-11 px-4 text-sm font-medium ${armed ? "border-brass text-brass border" : "bg-brass text-paper"}`}
      >
        {armed ? "Armed" : "Arm it"}
      </button>
    </article>
  );
}
