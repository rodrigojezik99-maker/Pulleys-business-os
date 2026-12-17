/**
 * Lógica pura de Objetivos (sin imports de runtime para poder testearla con `node --test`).
 */
export const HORIZONS = ["anual", "semestral", "trimestral", "mensual"] as const;
export type Horizon = (typeof HORIZONS)[number];
export const HORIZON_LABEL: Record<Horizon, string> = {
  anual: "1 año",
  semestral: "6 meses",
  trimestral: "3 meses",
  mensual: "1 mes",
};
const MONTHS: Record<Horizon, number> = { anual: 12, semestral: 6, trimestral: 3, mensual: 1 };

export const GOAL_STATUSES = ["en_curso", "logrado", "no_logrado"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];
export const STATUS_LABEL: Record<GoalStatus, string> = { en_curso: "En curso", logrado: "Logrado", no_logrado: "No logrado" };

export type Goal = {
  id: string; title: string; horizon: Horizon; due_date: string; parent_id: string | null;
  target: number | null; current: number; unit: string | null; status: GoalStatus; notes: string | null;
  area: string | null; area_color: string | null; created_at: string;
};

/** Colores para las áreas (se elige uno al crear un área nueva). */
// Paleta de Pulleys OS: lima de la marca, sus variantes y los tonos de estado de la app.
export const AREA_COLORS = ["#c0dc45", "#e3f08f", "#7f9a2a", "#4ade80", "#fbbf24", "#f87171", "#1f2a24", "#6b7570"] as const;

/** Áreas ya usadas, con su color (la última elección gana). */
export function areasOf(goals: Goal[]) {
  const m = new Map<string, string>();
  for (const g of goals) if (g.area) m.set(g.area, g.area_color ?? AREA_COLORS[AREA_COLORS.length - 1]);
  return [...m].map(([name, color]) => ({ name, color })).sort((a, b) => a.name.localeCompare(b.name));
}

/** Todos los objetivos que aportan a `goal`, directa o indirectamente. */
export function descendants(goal: Goal, all: Goal[]) {
  const out: Goal[] = [];
  const seen = new Set([goal.id]);
  const queue = [goal.id];
  while (queue.length) {
    const id = queue.shift()!;
    for (const g of all) if (g.parent_id === id && !seen.has(g.id)) { seen.add(g.id); out.push(g); queue.push(g.id); }
  }
  return out;
}

/** Fecha límite sugerida: hoy + el plazo del horizonte (YYYY-MM-DD). */
export function defaultDueDate(horizon: Horizon, todayIso: string) {
  const [y, m, d] = todayIso.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + MONTHS[horizon], 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

/** Horizontes a los que puede aportar un objetivo: los de mayor plazo. */
export function parentHorizons(h: Horizon): Horizon[] {
  return HORIZONS.slice(0, HORIZONS.indexOf(h));
}

/** Objetivos a los que puede enlazarse `goal` (o uno nuevo de ese horizonte). */
export function possibleParents(goals: Goal[], horizon: Horizon, selfId?: string) {
  const allowed = parentHorizons(horizon);
  return goals.filter((g) => g.id !== selfId && allowed.includes(g.horizon) && g.status === "en_curso");
}

export type Progress = { pct: number; label: string } | null;

/**
 * Avance de un objetivo:
 * - logrado → 100 %.
 * - con meta medible → actual / meta.
 * - sin meta, con objetivos que le aportan → promedio del avance de esos objetivos.
 * - si no, no hay avance para mostrar.
 */
export function progressOf(goal: Goal, all: Goal[], seen = new Set<string>()): Progress {
  if (goal.status === "logrado") return { pct: 100, label: "Logrado" };
  if (goal.target != null && goal.target > 0) {
    const pct = clamp((Number(goal.current) / Number(goal.target)) * 100);
    return { pct, label: `${fmt(goal.current)} de ${fmt(goal.target)}${goal.unit ? ` ${goal.unit}` : ""}` };
  }
  if (seen.has(goal.id)) return null;
  seen.add(goal.id);
  const kids = all.filter((g) => g.parent_id === goal.id && g.status !== "no_logrado");
  if (!kids.length) return null;
  const pcts = kids.map((k) => progressOf(k, all, seen)?.pct ?? 0);
  const done = kids.filter((k) => k.status === "logrado").length;
  return { pct: clamp(pcts.reduce((a, b) => a + b, 0) / kids.length), label: `${done} de ${kids.length} que aportan logrados` };
}

/** Cadena hacia arriba: el objetivo al que aporta, el de ese, etc. (sin el propio). */
export function chainUp(goal: Goal, all: Goal[]) {
  const out: Goal[] = [];
  const seen = new Set([goal.id]);
  let cur = goal.parent_id ? all.find((g) => g.id === goal.parent_id) : undefined;
  while (cur && !seen.has(cur.id)) {
    out.push(cur);
    seen.add(cur.id);
    cur = cur.parent_id ? all.find((g) => g.id === cur!.parent_id) : undefined;
  }
  return out;
}

function clamp(n: number) { return Math.max(0, Math.min(100, Math.round(n))); }
function fmt(n: number) { return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(Number(n)); }
