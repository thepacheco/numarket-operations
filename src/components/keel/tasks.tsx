import { useState } from "react";
import { assignable, entityById, getTenant, type WorkItem } from "@/data/keel";
import { useKeel } from "@/lib/keel-store";

const NO_TASKS: WorkItem[] = [];

export function TaskList() {
  const tenantId = useKeel((state) => state.tenantId);
  const tasks = useKeel((state) => state.tasks[tenantId] ?? NO_TASKS);
  const toggleTask = useKeel((state) => state.toggleTask);
  const openComposer = useKeel((state) => state.openComposer);
  const select = useKeel((state) => state.select);
  const tenant = getTenant(tenantId);
  const open = tasks.filter((task) => task.status === "open");
  const done = tasks.filter((task) => task.status === "done");

  return (
    <div className="h-full overflow-auto px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted text-sm text-pretty">Assign work without leaving the map.</p>
        <button type="button" onClick={() => openComposer(null)} className="bg-brass text-paper min-h-11 shrink-0 px-3 text-sm">
          New task
        </button>
      </div>
      <TaskGroup label="Open" tasks={open} onToggle={(id) => toggleTask(tenantId, id)} onOpen={select} tenant={tenant} />
      <TaskGroup label="Done" tasks={done} onToggle={(id) => toggleTask(tenantId, id)} onOpen={select} tenant={tenant} />
    </div>
  );
}

function TaskGroup({
  label,
  tasks,
  onToggle,
  onOpen,
  tenant,
}: {
  label: string;
  tasks: WorkItem[];
  onToggle: (id: string) => void;
  onOpen: (id: string) => void;
  tenant: ReturnType<typeof getTenant>;
}) {
  if (tasks.length === 0) return null;
  return (
    <section className="mt-4">
      <h3 className="text-muted font-mono text-xs">{label}</h3>
      <ul className="mt-2 flex flex-col gap-2">
        {tasks.map((task) => {
          const asset = task.entityId ? entityById(tenant, task.entityId) : undefined;
          const people = task.assigneeIds
            .map((id) => entityById(tenant, id)?.short)
            .filter(Boolean)
            .join(", ");
          return (
            <li key={task.id} className="border-line bg-raised border p-3">
              <div className="flex items-start justify-between gap-2">
                <button type="button" onClick={() => asset && onOpen(asset.id)} className="text-ink min-h-11 text-left text-sm">
                  {task.title}
                </button>
                <button
                  type="button"
                  onClick={() => onToggle(task.id)}
                  className="border-line text-ink min-h-11 shrink-0 border px-3 text-xs"
                >
                  {task.status === "open" ? "Done" : "Reopen"}
                </button>
              </div>
              <p className="text-muted text-sm text-pretty">{task.detail}</p>
              <p className="text-muted mt-2 font-mono text-xs">
                {asset ? asset.short : "No asset"}
                {people ? ` · ${people}` : ""}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function TaskComposer() {
  const composer = useKeel((state) => state.composer);
  const tenantId = useKeel((state) => state.tenantId);
  const closeComposer = useKeel((state) => state.closeComposer);
  if (!composer) return null;
  return (
    <ComposerForm
      key={`${tenantId}-${composer.entityId ?? "company"}`}
      tenantId={tenantId}
      entityId={composer.entityId}
      onClose={closeComposer}
    />
  );
}

function ComposerForm({
  tenantId,
  entityId,
  onClose,
}: {
  tenantId: string;
  entityId: string | null;
  onClose: () => void;
}) {
  const addTask = useKeel((state) => state.addTask);
  const tenant = getTenant(tenantId);
  const people = assignable(tenant);
  const assets = tenant.entities.filter((entity) => entity.map || entity.kind === "document");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [assetId, setAssetId] = useState(entityId ?? "");
  const [assignees, setAssignees] = useState<string[]>([]);

  const togglePerson = (id: string) => {
    setAssignees((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  return (
    <div className="bg-ink/40 fixed inset-0 z-30 flex items-end justify-center p-3 sm:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-labelledby="task-dialog-title"
        className="border-line bg-surface max-h-dvh w-full max-w-md overflow-auto border p-4"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = title.trim();
          if (!trimmed) return;
          addTask(tenantId, {
            title: trimmed,
            detail: detail.trim() || "Assigned from the map.",
            entityId: assetId || null,
            assigneeIds: assignees,
          });
        }}
      >
        <h2 id="task-dialog-title" className="text-ink text-lg">
          New task
        </h2>
        <p className="text-muted mt-1 text-sm">Stays on this company. Assign more than one person if the work is shared.</p>
        <label className="mt-4 block">
          <span className="text-muted font-mono text-xs">What needs doing</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            className="border-line bg-paper text-ink placeholder:text-muted mt-1 min-h-11 w-full border px-3 text-sm"
            placeholder="Park the crane"
          />
        </label>
        <label className="mt-3 block">
          <span className="text-muted font-mono text-xs">Note</span>
          <textarea
            value={detail}
            onChange={(event) => setDetail(event.target.value)}
            rows={3}
            className="border-line bg-paper text-ink placeholder:text-muted mt-1 w-full border px-3 py-2 text-sm"
            placeholder="What the assignee should know"
          />
        </label>
        <label className="mt-3 block">
          <span className="text-muted font-mono text-xs">Tied to</span>
          <select
            value={assetId}
            onChange={(event) => setAssetId(event.target.value)}
            className="border-line bg-paper text-ink mt-1 min-h-11 w-full border px-3 text-sm"
          >
            <option value="">Company, not one asset</option>
            {assets.map((entity) => (
              <option key={entity.id} value={entity.id}>
                {entity.short}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="mt-3">
          <legend className="text-muted font-mono text-xs">Assign</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {people.map((person) => {
              const on = assignees.includes(person.id);
              return (
                <button
                  key={person.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => togglePerson(person.id)}
                  className={`min-h-11 border px-3 text-sm ${on ? "border-brass text-brass" : "border-line text-ink"}`}
                >
                  {person.short}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="mt-4 flex gap-2">
          <button type="submit" className="bg-brass text-paper min-h-11 flex-1 text-sm font-medium">
            Create
          </button>
          <button type="button" onClick={onClose} className="border-line text-ink min-h-11 border px-4 text-sm">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}