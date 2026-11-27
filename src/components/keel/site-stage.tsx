import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { departments, getTenant, outsideSpheres, type Entity, type Status } from "@/data/keel";
import { useKeel } from "@/lib/keel-store";

interface Cluster {
  id: string;
  label: string;
  line: string;
  color: string;
  plane: number;
  x: number;
  y: number;
  outside: boolean;
  hot: boolean;
}

interface Node {
  id: string;
  label: string;
  dept: string;
  status: Status;
  x: number;
  y: number;
}

interface Flow {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  bend: number;
  hot: boolean;
}

interface Dot {
  kind: "sheet" | "core" | "pulse" | "feed";
  bx: number;
  by: number;
  x: number;
  y: number;
  ang: number;
  rad: number;
  speed: number;
  home: number;
  edge: number;
  u: number;
  size: number;
  color: string;
}

interface Hit {
  kind: "node" | "cluster";
  id: string;
  x: number;
  y: number;
  dept?: string;
}

const EMPTY: { id: string; entityId: string | null; status: string }[] = [];
const RX = 400;
const RY = 62;
const PLANE_Y = [300, 0, -300];
const PLANE_NAME = ["Ground", "Work", "Signals"];
const OUT_Y = -470;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashId(id: string) {
  let seed = 2166136261;
  for (let i = 0; i < id.length; i += 1) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619);
  return seed >>> 0;
}

function planeOf(id: string) {
  if (id === "sites" || id === "clients") return 0;
  if (id === "signals" || id === "rules") return 2;
  return 1;
}

function toneColor(tone: string, teal: string, glow: string, paper: string, alert: string) {
  if (tone === "teal") return teal;
  if (tone === "glow") return glow;
  if (tone === "alert") return alert;
  return paper;
}

function bez(ax: number, ay: number, bx: number, by: number, u: number, bend: number) {
  const mx = (ax + bx) / 2 + bend;
  const my = (ay + by) / 2;
  const ia = 1 - u;
  return {
    x: ia * ia * ax + 2 * ia * u * mx + u * u * bx,
    y: ia * ia * ay + 2 * ia * u * my + u * u * by,
  };
}

function smooth(edge0: number, edge1: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0 || 1)));
  return t * t * (3 - 2 * t);
}

function ellipsePath(ctx: CanvasRenderingContext2D, points: { x: number; y: number }[]) {
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
}

export function SiteStage() {
  const tenantId = useKeel((state) => state.tenantId);
  const selectedId = useKeel((state) => state.selectedId);
  const select = useKeel((state) => state.select);
  const setStage = useKeel((state) => state.setStage);
  const requestCamera = useKeel((state) => state.requestCamera);
  const openComposer = useKeel((state) => state.openComposer);
  const tasks = useKeel((state) => state.tasks[tenantId] ?? EMPTY);
  const tenant = getTenant(tenantId);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef(selectedId);
  const tasksRef = useRef(tasks);
  const zoomRef = useRef<((dir: number) => void) | null>(null);
  const fitRef = useRef<(() => void) | null>(null);
  selectedRef.current = selectedId;
  tasksRef.current = tasks;
  const [caption, setCaption] = useState(`${tenant.name} · three layers`);
  const [depth, setDepth] = useState("Three layers");

  const back = () => {
    setStage("map");
    requestCamera("fit");
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const style = getComputedStyle(document.documentElement);
    const ink = style.getPropertyValue("--color-ink").trim() || "#0b1f2e";
    const teal = style.getPropertyValue("--color-brass").trim() || "#38a3a5";
    const glow = style.getPropertyValue("--color-glow").trim() || "#80ed99";
    const alert = style.getPropertyValue("--color-alert").trim() || "#e07a5f";
    const paper = style.getPropertyValue("--color-paper").trim() || "#f4fbf8";
    const muted = style.getPropertyValue("--color-muted").trim() || "#5c7380";
    const font = style.getPropertyValue("--font-sans").trim() || "IBM Plex Sans, sans-serif";
    const mono = style.getPropertyValue("--font-mono").trim() || "IBM Plex Mono, monospace";
    const planeTint = [teal, glow, paper];

    const rand = mulberry32(hashId(tenant.id));
    const depts = departments(tenant);
    const outside = outsideSpheres(tenant);
    const clusters: Cluster[] = [];

    for (let plane = 0; plane < 3; plane += 1) {
      const group = depts.filter((dept) => planeOf(dept.id) === plane);
      group.forEach((dept, index) => {
        const span = Math.max(group.length - 1, 1);
        clusters.push({
          id: dept.id,
          label: dept.label,
          line: dept.line,
          color: toneColor(dept.tone, teal, glow, paper, alert),
          plane,
          x: group.length === 1 ? 0 : -200 + (index / span) * 400,
          y: PLANE_Y[plane],
          outside: false,
          hot: false,
        });
      });
    }

    outside.forEach((dept, index) => {
      clusters.push({
        id: dept.id,
        label: dept.label,
        line: dept.line,
        color: toneColor(dept.tone, teal, glow, paper, alert),
        plane: -1,
        x: -230 + index * 230,
        y: OUT_Y,
        outside: true,
        hot: false,
      });
    });

    const byDept = new Map(clusters.filter((cluster) => !cluster.outside).map((cluster) => [cluster.id, cluster]));
    const deptIdFor = (entity: Entity) => {
      if (entity.kind === "org") return null;
      for (const dept of depts) if (dept.match(entity)) return dept.id;
      if (entity.kind === "signal") return depts.find((dept) => dept.id === "signals" || dept.id === "rules")?.id ?? null;
      return null;
    };

    const nodes: Node[] = [];
    depts.forEach((dept) => {
      const home = byDept.get(dept.id);
      if (!home) return;
      const entities = tenant.entities.filter((entity) => deptIdFor(entity) === dept.id);
      entities.forEach((entity, index) => {
        const ang = (index / Math.max(entities.length, 1)) * Math.PI * 2 - Math.PI / 2;
        const rad = 64 + (index % 4) * 18;
        nodes.push({
          id: entity.id,
          label: entity.short,
          dept: dept.id,
          status: entity.status,
          x: home.x + Math.cos(ang) * rad,
          y: home.y + Math.sin(ang) * rad * 0.72,
        });
        if (entity.status === "alert") home.hot = true;
      });
    });
    const nodeById = new Map(nodes.map((node) => [node.id, node]));

    const flows: Flow[] = [];
    const seen = new Set<string>();
    tenant.relations.forEach((relation) => {
      const from = nodeById.get(relation.from);
      const to = nodeById.get(relation.to);
      if (!from || !to || from.dept === to.dept) return;
      const key = from.dept < to.dept ? `${from.dept}|${to.dept}` : `${to.dept}|${from.dept}`;
      if (seen.has(key)) return;
      seen.add(key);
      const a = byDept.get(from.dept);
      const b = byDept.get(to.dept);
      if (!a || !b) return;
      flows.push({
        ax: a.x,
        ay: a.y,
        bx: b.x,
        by: b.y,
        bend: (rand() - 0.5) * 90,
        hot: from.status === "alert" || to.status === "alert",
      });
    });

    const entityFlows: Flow[] = tenant.relations
      .map((relation) => {
        const from = nodeById.get(relation.from);
        const to = nodeById.get(relation.to);
        if (!from || !to) return null;
        return {
          ax: from.x,
          ay: from.y,
          bx: to.x,
          by: to.y,
          bend: (rand() - 0.5) * 36,
          hot: from.status === "alert" || to.status === "alert",
        };
      })
      .filter((flow): flow is Flow => flow != null);

    const signalTargets = clusters.filter((cluster) => cluster.plane === 2);
    const dots: Dot[] = [];
    clusters.forEach((cluster, index) => {
      if (cluster.outside) {
        for (let i = 0; i < 28; i += 1) {
          const ang = rand() * Math.PI * 2;
          const rad = 6 + Math.pow(rand(), 0.6) * 36;
          dots.push({
            kind: "core",
            bx: cluster.x,
            by: cluster.y,
            x: cluster.x,
            y: cluster.y,
            ang,
            rad,
            speed: (0.006 + rand() * 0.01) * (rand() > 0.5 ? 1 : -1),
            home: index,
            edge: -1,
            u: rand(),
            size: 2.4,
            color: cluster.color,
          });
        }
        const sink = signalTargets[index % Math.max(signalTargets.length, 1)] ?? cluster;
        for (let i = 0; i < 14; i += 1) {
          dots.push({
            kind: "feed",
            bx: cluster.x,
            by: cluster.y,
            x: cluster.x,
            y: cluster.y,
            ang: 0,
            rad: (rand() - 0.5) * 50,
            speed: 0.0045 + rand() * 0.004,
            home: index,
            edge: clusters.indexOf(sink),
            u: rand(),
            size: 3.2,
            color: cluster.color,
          });
        }
        return;
      }
      for (let i = 0; i < 40; i += 1) {
        dots.push({
          kind: "core",
          bx: cluster.x,
          by: cluster.y,
          x: cluster.x,
          y: cluster.y,
          ang: rand() * Math.PI * 2,
          rad: 4 + Math.pow(rand(), 0.65) * 28,
          speed: (0.01 + rand() * 0.018) * (rand() > 0.5 ? 1 : -1),
          home: index,
          edge: -1,
          u: rand(),
          size: 3.1,
          color: cluster.color,
        });
      }
    });
    for (let plane = 0; plane < 3; plane += 1) {
      const group = clusters
        .map((cluster, index) => ({ cluster, index }))
        .filter((item) => item.cluster.plane === plane);
      if (!group.length) continue;
      for (let n = 0; n < 520; n += 1) {
        const ang = rand() * Math.PI * 2;
        const reach = Math.sqrt(rand());
        const x = Math.cos(ang) * reach * RX * 0.97;
        const y = PLANE_Y[plane] + Math.sin(ang) * reach * RY * 0.97;
        let best = group[0];
        let dist = Infinity;
        for (const item of group) {
          const gap = Math.abs(item.cluster.x - x);
          if (gap < dist) {
            dist = gap;
            best = item;
          }
        }
        dots.push({
          kind: "sheet",
          bx: x,
          by: y,
          x,
          y,
          ang: rand() * Math.PI * 2,
          rad: 1.2 + rand() * 2.4,
          speed: (0.003 + rand() * 0.006) * (rand() > 0.5 ? 1 : -1),
          home: best.index,
          edge: -1,
          u: rand(),
          size: 2.15 + rand() * 0.7,
          color: best.cluster.color,
        });
      }
    }
    flows.forEach((flow, index) => {
      for (let i = 0; i < 11; i += 1) {
        dots.push({
          kind: "pulse",
          bx: flow.ax,
          by: flow.ay,
          x: flow.ax,
          y: flow.ay,
          ang: 0,
          rad: 0,
          speed: 0.007 + rand() * 0.007,
          home: -1,
          edge: index,
          u: rand(),
          size: 3.6,
          color: flow.hot ? alert : glow,
        });
      }
    });

    const HOME = { x: 0, y: -30 };
    const cam = { x: HOME.x, y: HOME.y, s: 0.58 };
    const goal = { x: HOME.x, y: HOME.y, s: 0.58 };
    let base = 0.58;
    let fitted = false;
    let focused = "";
    let shown = "Three layers";
    const hits: Hit[] = [];
    let drag: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
    let frame = 0;
    let dead = false;

    const fitScale = (width: number, height: number) => {
      const sx = (width - 28) / (RX * 2 + 70);
      const sy = (height - 168) / 860;
      return Math.max(0.32, Math.min(sx, sy, 0.9));
    };

    const zoomBy = (dir: number) => {
      const next = Math.min(2.7, Math.max(base * 0.82, goal.s * (dir > 0 ? 1.55 : 1 / 1.55)));
      const cx = wrap.clientWidth / 2;
      const cy = wrap.clientHeight / 2;
      const wx = goal.x + (cx - cx) / goal.s;
      goal.s = next;
      goal.x = wx;
      if (dir < 0 && next < base * 1.15) {
        focused = "";
        goal.x = HOME.x;
        goal.y = HOME.y;
        setCaption(`${tenant.name} · three layers`);
        select(null);
      } else if (dir > 0) {
        setCaption(`${tenant.name} · particle network`);
      }
    };
    zoomRef.current = zoomBy;
    fitRef.current = () => {
      focused = "";
      goal.x = HOME.x;
      goal.y = HOME.y;
      goal.s = base;
      setCaption(`${tenant.name} · three layers`);
      setDepth("Three layers");
      shown = "Three layers";
      select(null);
    };

    const paint = (now: number) => {
      if (dead) return;
      const width = wrap.clientWidth;
      const height = wrap.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!fitted && width > 0 && height > 0) {
        fitted = true;
        base = fitScale(width, height);
        goal.s = base;
        cam.s = base;
      }
      if (!drag) {
        cam.x += (goal.x - cam.x) * 0.14;
        cam.y += (goal.y - cam.y) * 0.14;
        cam.s += (goal.s - cam.s) * 0.14;
      }
      const t = reduce ? 0 : now / 1000;
      const detail = smooth(base * 1.22, base * 1.7, cam.s);
      const overview = 1 - detail;
      const nextDepth = detail > 0.45 ? "Particle network" : "Three layers";
      if (nextDepth !== shown) {
        shown = nextDepth;
        setDepth(nextDepth);
      }

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      const wash = ctx.createRadialGradient(width / 2, height * 0.46, 20, width / 2, height * 0.5, Math.max(width, height) * 0.72);
      wash.addColorStop(0, "#143246");
      wash.addColorStop(1, ink);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, width, height);

      const toScreen = (x: number, y: number) => ({
        x: width / 2 + (x - cam.x) * cam.s,
        y: height / 2 + (y - cam.y) * cam.s,
      });

      ctx.fillStyle = muted;
      for (let i = 0; i < 48; i += 1) {
        const dust = toScreen((i * 97) % 900 - 450, ((i * 53) % 800) - 480);
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(dust.x, dust.y, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      const drawCurve = (flow: Flow, alpha: number, color: string, beads: number) => {
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= 18; i += 1) {
          const p = bez(flow.ax, flow.ay, flow.bx, flow.by, i / 18, flow.bend);
          const at = toScreen(p.x, p.y);
          if (i === 0) ctx.moveTo(at.x, at.y);
          else ctx.lineTo(at.x, at.y);
        }
        ctx.stroke();
        ctx.fillStyle = color;
        for (let i = 1; i < beads; i += 1) {
          const p = bez(flow.ax, flow.ay, flow.bx, flow.by, i / beads, flow.bend);
          const at = toScreen(p.x, p.y);
          ctx.globalAlpha = alpha * 1.4;
          ctx.beginPath();
          ctx.arc(at.x, at.y, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      clusters
        .filter((cluster) => cluster.outside)
        .forEach((cluster) => {
          const sink = signalTargets[0];
          if (!sink) return;
          drawCurve(
            { ax: cluster.x, ay: cluster.y, bx: sink.x, by: sink.y, bend: cluster.x * 0.08, hot: false },
            0.22 * (0.35 + overview * 0.65),
            cluster.color,
            10,
          );
        });

      flows.forEach((flow) => {
        const dim = focused && flow.ax !== clusters.find((item) => item.id === focused)?.x;
        drawCurve(flow, (dim ? 0.05 : 0.5) * (0.35 + overview * 0.65), flow.hot ? alert : teal, 14);
      });

      for (let plane = 2; plane >= 0; plane -= 1) {
        const ring: { x: number; y: number }[] = [];
        for (let i = 0; i <= 56; i += 1) {
          const ang = (i / 56) * Math.PI * 2;
          ring.push(toScreen(Math.cos(ang) * RX, PLANE_Y[plane] + Math.sin(ang) * RY));
        }
        ctx.beginPath();
        ellipsePath(ctx, ring);
        ctx.fillStyle = planeTint[plane];
        ctx.globalAlpha = (focused ? 0.04 : 0.14) * (0.35 + overview * 0.65);
        ctx.fill();
        ctx.strokeStyle = planeTint[plane];
        ctx.globalAlpha = (focused ? 0.12 : 0.7) * (0.3 + overview * 0.7);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        const inner: { x: number; y: number }[] = [];
        for (let i = 0; i <= 40; i += 1) {
          const ang = (i / 40) * Math.PI * 2;
          inner.push(toScreen(Math.cos(ang) * RX * 0.62, PLANE_Y[plane] + Math.sin(ang) * RY * 0.62));
        }
        ctx.beginPath();
        ellipsePath(ctx, inner);
        ctx.globalAlpha = (focused ? 0.04 : 0.22) * overview;
        ctx.stroke();
      }

      for (const dot of dots) {
        if (!reduce) {
          if (dot.kind === "pulse") {
            const flow = flows[dot.edge];
            if (!flow) continue;
            dot.u = (dot.u + dot.speed) % 1;
            const p = bez(flow.ax, flow.ay, flow.bx, flow.by, dot.u, flow.bend);
            dot.x = p.x;
            dot.y = p.y;
          } else if (dot.kind === "feed") {
            const from = clusters[dot.home];
            const sink = clusters[dot.edge];
            if (!from || !sink) continue;
            dot.u = (dot.u + dot.speed) % 1;
            const p = bez(from.x + dot.rad, from.y, sink.x, sink.y, dot.u, dot.rad);
            dot.x = p.x;
            dot.y = p.y;
          } else if (dot.kind === "core") {
            const cluster = clusters[dot.home];
            if (!cluster) continue;
            dot.ang += dot.speed;
            dot.x = cluster.x + Math.cos(dot.ang) * dot.rad;
            dot.y = cluster.y + Math.sin(dot.ang) * dot.rad * (cluster.outside ? 0.7 : 0.5);
          } else {
            dot.ang += dot.speed;
            dot.x = dot.bx + Math.cos(dot.ang) * dot.rad;
            dot.y = dot.by + Math.sin(dot.ang) * dot.rad * 0.4;
          }
        }
        const at = toScreen(dot.x, dot.y);
        if (at.x < -8 || at.y < -8 || at.x > width + 8 || at.y > height + 8) continue;
        const cluster = dot.home >= 0 ? clusters[dot.home] : null;
        const dim = Boolean(focused && cluster && !cluster.outside && cluster.id !== focused);
        let alpha = dim ? 0.08 : 0.88;
        if (dot.kind === "sheet") alpha *= 0.92 * (1 - detail * 0.45);
        if (dot.kind === "pulse" || dot.kind === "feed") alpha = dim ? 0.1 : 0.95;
        const grow = dot.kind === "sheet" ? 1 : Math.min(1.65, Math.max(1, cam.s / base));
        ctx.globalAlpha = alpha * (dot.kind === "pulse" ? overview * 0.85 + 0.15 : 1);
        ctx.fillStyle = dot.color;
        ctx.beginPath();
        ctx.arc(at.x, at.y, Math.max(2, dot.size * grow), 0, Math.PI * 2);
        ctx.fill();
        if (dot.kind === "pulse" || dot.kind === "feed") {
          const flow =
            dot.kind === "pulse"
              ? flows[dot.edge]
              : (() => {
                  const from = clusters[dot.home];
                  const sink = clusters[dot.edge];
                  return from && sink ? { ax: from.x, ay: from.y, bx: sink.x, by: sink.y, bend: dot.rad, hot: false } : null;
                })();
          if (!flow) continue;
          for (let k = 1; k <= 3; k += 1) {
            const u = dot.u - k * 0.035;
            if (u <= 0) break;
            const p = bez(flow.ax, flow.ay, flow.bx, flow.by, u, flow.bend);
            const tail = toScreen(p.x, p.y);
            ctx.globalAlpha = alpha * (0.35 - k * 0.08);
            ctx.beginPath();
            ctx.arc(tail.x, tail.y, Math.max(1.3, dot.size * grow - k * 0.7), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      clusters.forEach((cluster) => {
        if (cluster.outside || !cluster.hot || detail > 0.8) return;
        const at = toScreen(cluster.x, cluster.y);
        const pulse = reduce ? 0.4 : (t % 2.4) / 2.4;
        ctx.globalAlpha = (1 - pulse) * 0.55 * overview;
        ctx.strokeStyle = alert;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(at.x, at.y, (8 + pulse * 46) * Math.max(cam.s, 0.45), 0, Math.PI * 2);
        ctx.stroke();
      });

      if (detail > 0.08) {
        entityFlows.forEach((flow) => {
          const fromDept = nodes.find((node) => node.x === flow.ax && node.y === flow.ay)?.dept;
          const dim = focused && fromDept && fromDept !== focused;
          drawCurve(flow, detail * (dim ? 0.05 : 0.4), flow.hot ? alert : glow, 7);
        });
        const selectedNow = selectedRef.current;
        for (const node of nodes) {
          const at = toScreen(node.x, node.y);
          const dim = Boolean(focused && node.dept !== focused);
          const cluster = byDept.get(node.dept);
          ctx.globalAlpha = detail * (dim ? 0.2 : 1);
          ctx.fillStyle = node.status === "alert" ? alert : cluster?.color ?? paper;
          ctx.beginPath();
          ctx.arc(at.x, at.y, node.id === selectedNow ? 6 : 4.2, 0, Math.PI * 2);
          ctx.fill();
          if (node.status === "alert") {
            ctx.globalAlpha = detail * 0.8;
            ctx.strokeStyle = alert;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(at.x, at.y, 9, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (detail > 0.55 && !dim) {
            ctx.globalAlpha = detail;
            ctx.font = `500 12px ${font}`;
            ctx.fillStyle = paper;
            ctx.textAlign = "center";
            ctx.letterSpacing = "0px";
            ctx.fillText(node.label, at.x, at.y - 12);
          }
        }
      }

      ctx.letterSpacing = "0.14em";
      ctx.textAlign = "left";
      ctx.font = `500 11px ${mono}`;
      for (let plane = 0; plane < 3; plane += 1) {
        const at = toScreen(-RX + 12, PLANE_Y[plane] - RY - 18);
        ctx.globalAlpha = (focused ? 0.25 : 0.9) * overview;
        ctx.fillStyle = planeTint[plane];
        ctx.fillText(PLANE_NAME[plane].toUpperCase(), at.x, at.y);
      }
      const outsideLabel = toScreen(-RX + 12, OUT_Y - 36);
      ctx.globalAlpha = 0.7 * overview;
      ctx.fillStyle = muted;
      ctx.fillText("PULLED IN", outsideLabel.x, outsideLabel.y);

      ctx.letterSpacing = "0px";
      ctx.textAlign = "center";
      ctx.font = `500 14px ${font}`;
      hits.length = 0;
      for (const cluster of clusters) {
        const at = toScreen(cluster.x, cluster.y);
        const dim = Boolean(focused && !cluster.outside && cluster.id !== focused);
        const lift = cluster.outside ? 34 : RY + 28;
        const label = toScreen(cluster.x, cluster.y - lift);
        ctx.globalAlpha = (dim ? 0.25 : 1) * (cluster.outside ? overview : overview * 0.95 + 0.05);
        ctx.fillStyle = paper;
        if (overview > 0.2) {
          ctx.beginPath();
          ctx.arc(label.x, label.y + 8, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = cluster.color;
          ctx.fill();
          ctx.fillStyle = paper;
          ctx.fillText(cluster.label, label.x, label.y - 4);
        }
        hits.push({ kind: "cluster", id: cluster.id, x: at.x, y: at.y });
        hits.push({ kind: "cluster", id: cluster.id, x: label.x, y: label.y });
      }

      if (detail > 0.2) {
        for (const node of nodes) {
          const at = toScreen(node.x, node.y);
          hits.push({ kind: "node", id: node.id, x: at.x, y: at.y, dept: node.dept });
        }
      }

      const open = tasksRef.current.filter((task) => task.status === "open" && task.entityId);
      open.forEach((task, index) => {
        const home = nodeById.get(task.entityId as string);
        if (!home) return;
        const ang = t * 1.3 + index;
        const at = toScreen(home.x + Math.cos(ang) * 16, home.y + Math.sin(ang) * 11);
        ctx.globalAlpha = 0.35 + detail * 0.65;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(at.x, at.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.globalAlpha = 1;
      ctx.letterSpacing = "0px";
      frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = event.clientX - rect.left;
      const sy = event.clientY - rect.top;
      const next = Math.min(2.7, Math.max(base * 0.82, cam.s * (event.deltaY > 0 ? 0.9 : 1.12)));
      const wx = cam.x + (sx - rect.width / 2) / cam.s;
      const wy = cam.y + (sy - rect.height / 2) / cam.s;
      goal.s = next;
      goal.x = wx - (sx - rect.width / 2) / next;
      goal.y = wy - (sy - rect.height / 2) / next;
      cam.s = next;
      cam.x = goal.x;
      cam.y = goal.y;
      if (next < base * 1.12) focused = "";
    };

    const onDown = (event: PointerEvent) => {
      drag = { x: event.clientX, y: event.clientY, cx: cam.x, cy: cam.y, moved: false };
      canvas.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      const current = drag;
      if (!current) return;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      if (Math.hypot(dx, dy) > 4) current.moved = true;
      cam.x = current.cx - dx / cam.s;
      cam.y = current.cy - dy / cam.s;
      goal.x = cam.x;
      goal.y = cam.y;
    };
    const onUp = (event: PointerEvent) => {
      const current = drag;
      drag = null;
      if (!current || current.moved) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      let bestNode: Hit | null = null;
      let bestD = 18;
      let bestCluster: Hit | null = null;
      let bestCD = 54;
      for (const hit of hits) {
        const d = Math.hypot(hit.x - x, hit.y - y);
        if (hit.kind === "node" && d < bestD) {
          bestNode = hit;
          bestD = d;
        } else if (hit.kind === "cluster" && d < bestCD) {
          bestCluster = hit;
          bestCD = d;
        }
      }
      if (bestNode && cam.s > base * 1.15) {
        focused = bestNode.dept ?? "";
        const cluster = clusters.find((item) => item.id === bestNode.dept);
        const node = nodes.find((item) => item.id === bestNode.id);
        setCaption(cluster && node ? `${node.label} · ${cluster.label}` : tenant.name);
        select(bestNode.id);
        if (node) {
          goal.x = node.x;
          goal.y = node.y;
          goal.s = Math.max(cam.s, Math.min(2.5, base * 2.4));
        }
        return;
      }
      if (bestCluster) {
        const cluster = clusters.find((item) => item.id === bestCluster.id);
        if (!cluster) return;
        focused = cluster.outside ? "" : cluster.id;
        goal.x = cluster.x;
        goal.y = cluster.y;
        goal.s = Math.max(base * 2.15, 1.35);
        const plane = cluster.outside ? "Outside" : PLANE_NAME[cluster.plane] ?? "";
        setCaption(`${cluster.label} · ${plane}`);
        select(null);
      }
    };

    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, [tenant, select]);

  const selected = tenant.entities.find((entity) => entity.id === selectedId);

  return (
    <div className="relative min-h-0 flex-1 bg-ink">
      <div className="absolute top-3 right-3 left-3 z-10 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={back}
          className="border-line bg-surface text-ink inline-flex min-h-11 items-center gap-2 border px-3 text-sm"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Map
        </button>
        <p className="border-line bg-surface text-ink inline-flex min-h-11 max-w-xl items-center truncate px-3 text-sm">
          {caption}
        </p>
        <p className="border-line bg-ink text-paper inline-flex min-h-11 items-center border px-3 font-mono text-xs tracking-wide">
          {depth}
        </p>
        {selected && (
          <button type="button" onClick={() => openComposer(selected.id)} className="bg-brass text-paper min-h-11 px-3 text-sm">
            Assign on {selected.short}
          </button>
        )}
      </div>
      <div className="absolute right-3 bottom-4 z-10 flex flex-col items-stretch gap-2">
        <button type="button" onClick={() => zoomRef.current?.(1)} className="border-line bg-surface text-ink min-h-11 border px-3 text-sm">
          Zoom in
        </button>
        <button type="button" onClick={() => zoomRef.current?.(-1)} className="border-line bg-surface text-ink min-h-11 border px-3 text-sm">
          Zoom out
        </button>
        <button type="button" onClick={() => fitRef.current?.()} className="border-line bg-surface text-ink min-h-11 border px-3 text-sm">
          Three layers
        </button>
      </div>
      <div ref={wrapRef} className="absolute inset-0">
        <canvas ref={canvasRef} className="bg-ink h-full w-full touch-none" aria-label={`${tenant.name} ontology network`} />
      </div>
    </div>
  );
}
