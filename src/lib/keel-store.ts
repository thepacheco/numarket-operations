import { create } from "zustand";
import { SEED_TASKS, type LayerId, type Spec, type WorkItem } from "@/data/keel";

export type Tab = "brief" | "graph" | "tasks" | "vault" | "ask" | "build";
export type Stage = "map" | "inside";

export interface Turn {
  id: string;
  question: string;
  status: "loading" | "done" | "error";
  text?: string;
  error?: string;
  filtered?: boolean;
  source?: "model" | "packet";
  packedNodes?: number;
  corpus?: number;
  tokens?: number;
  nodeNames?: string[];
}

interface KeelState {
  tenantId: string;
  tab: Tab;
  selectedId: string | null;
  layers: Record<LayerId, boolean>;
  sheet: boolean;
  graph: "story" | "all";
  camera: "fit" | "globe" | null;
  stage: Stage;
  turns: Record<string, Turn[]>;
  armed: Record<string, Spec[]>;
  tasks: Record<string, WorkItem[]>;
  composer: { entityId: string | null } | null;
  setTenant: (id: string) => void;
  setTab: (tab: Tab) => void;
  select: (id: string | null) => void;
  toggleLayer: (id: LayerId) => void;
  setSheet: (open: boolean) => void;
  setGraph: (graph: "story" | "all") => void;
  setStage: (stage: Stage) => void;
  requestCamera: (camera: "fit" | "globe") => void;
  clearCamera: () => void;
  pushTurn: (tenantId: string, turn: Turn) => void;
  patchTurn: (tenantId: string, id: string, patch: Partial<Turn>) => void;
  toggleArm: (tenantId: string, spec: Spec) => void;
  openComposer: (entityId: string | null) => void;
  closeComposer: () => void;
  addTask: (tenantId: string, task: Omit<WorkItem, "id" | "status">) => void;
  toggleTask: (tenantId: string, id: string) => void;
}

const layersOn = {
  sites: true,
  movement: true,
  wind: true,
  hardware: true,
  people: true,
  work: true,
};

export const useKeel = create<KeelState>((set) => ({
  tenantId: "aeroplate",
  tab: "brief",
  selectedId: null,
  layers: layersOn,
  sheet: false,
  graph: "story",
  camera: null,
  stage: "inside",
  turns: {},
  armed: {},
  tasks: {
    aeroplate: SEED_TASKS.aeroplate.map((task) => ({ ...task })),
    harborline: SEED_TASKS.harborline.map((task) => ({ ...task })),
    ridgeline: SEED_TASKS.ridgeline.map((task) => ({ ...task })),
  },
  composer: null,
  setTenant: (tenantId) => set({ tenantId, selectedId: null, sheet: false, tab: "brief", composer: null, stage: "inside" }),
  setTab: (tab) => set({ tab, sheet: true }),
  select: (selectedId) => set({ selectedId, tab: "brief", sheet: true }),
  toggleLayer: (id) => set((state) => ({ layers: { ...state.layers, [id]: !state.layers[id] } })),
  setSheet: (sheet) => set({ sheet }),
  setGraph: (graph) => set({ graph }),
  setStage: (stage) => set({ stage, sheet: stage === "inside" }),
  requestCamera: (camera) => set({ camera }),
  clearCamera: () => set({ camera: null }),
  pushTurn: (tenantId, turn) =>
    set((state) => ({
      turns: { ...state.turns, [tenantId]: [...(state.turns[tenantId] ?? []), turn] },
    })),
  patchTurn: (tenantId, id, patch) =>
    set((state) => ({
      turns: {
        ...state.turns,
        [tenantId]: (state.turns[tenantId] ?? []).map((turn) => (turn.id === id ? { ...turn, ...patch } : turn)),
      },
    })),
  toggleArm: (tenantId, spec) =>
    set((state) => {
      const current = state.armed[tenantId] ?? [];
      const next = current.some((item) => item.id === spec.id)
        ? current.filter((item) => item.id !== spec.id)
        : [...current, spec];
      return { armed: { ...state.armed, [tenantId]: next } };
    }),
  openComposer: (entityId) => set({ composer: { entityId }, sheet: true }),
  closeComposer: () => set({ composer: null }),
  addTask: (tenantId, task) =>
    set((state) => ({
      tasks: {
        ...state.tasks,
        [tenantId]: [
          { ...task, id: `task-${Date.now()}`, status: "open" },
          ...(state.tasks[tenantId] ?? []),
        ],
      },
      composer: null,
      tab: "tasks",
      sheet: true,
    })),
  toggleTask: (tenantId, id) =>
    set((state) => ({
      tasks: {
        ...state.tasks,
        [tenantId]: (state.tasks[tenantId] ?? []).map((task) =>
          task.id === id ? { ...task, status: task.status === "open" ? "done" : "open" } : task,
        ),
      },
    })),
}));