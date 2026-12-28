const TZ = "America/Argentina/Buenos_Aires";

export const IG_FORMATS = ["post", "carrusel", "reel", "historia"] as const;
export type IgFormat = (typeof IG_FORMATS)[number];
export const IG_FORMAT_LABEL: Record<IgFormat, string> = { post: "Post", carrusel: "Carrusel", reel: "Reel", historia: "Historia" };

export const IG_STATUSES = ["idea", "preparacion", "revision", "aprobado", "publicado", "descartado"] as const;
export type IgStatus = (typeof IG_STATUSES)[number];
export const IG_STATUS_LABEL: Record<IgStatus, string> = {
  idea: "Idea",
  preparacion: "En preparación",
  revision: "Para aprobar",
  aprobado: "Aprobada",
  publicado: "Publicada",
  descartado: "Descartada",
};
export const IG_STATUS_STYLE: Record<IgStatus, string> = {
  idea: "bg-muted text-fg-soft",
  preparacion: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  revision: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  aprobado: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  publicado: "bg-brand/40 text-brand-ink",
  descartado: "bg-muted text-fg-soft line-through",
};
/** Estados que el formulario deja elegir. Aprobar y publicar van con su propio botón. */
export const IG_EDITABLE_STATUSES = ["idea", "preparacion", "revision"] as const;

/** Pilares sugeridos para el campo "Pilar" (se puede escribir cualquier otro). */
export const IG_PILLARS = ["Educativo", "Casos de gimnasios", "Producto", "Detrás de escena", "Comunidad", "Promoción"] as const;

export type IgPost = {
  id: string; title: string; format: IgFormat; status: IgStatus; pillar: string | null; brief: string | null;
  caption: string | null; scheduled_for: string | null; owner_id: string | null; approved_by: string | null;
  approved_at: string | null; published_at: string | null; ig_permalink: string | null; created_at: string; created_by: string | null;
};

/** Día (YYYY-MM-DD) de un instante, en Buenos Aires. */
export function dayInBA(ts: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(ts));
}

/** Valor para un <input type="datetime-local"> (hora de Buenos Aires). */
export function toLocalInput(ts: string | null) {
  if (!ts) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(ts));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Convierte "YYYY-MM-DDTHH:mm" (hora de Buenos Aires, sin horario de verano) a ISO UTC. */
export function fromLocalInput(v: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(`${v}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** "YYYY-MM" válido o el mes de hoy. */
export function parseMonth(v: unknown, today: string) {
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : today.slice(0, 7);
}

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/** Semanas (lunes a domingo) que cubren el mes; cada día como YYYY-MM-DD. */
export function monthGrid(month: string) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const weeks: string[][] = [];
  const cur = new Date(start);
  do {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) { week.push(cur.toISOString().slice(0, 10)); cur.setUTCDate(cur.getUTCDate() + 1); }
    weeks.push(week);
  } while (cur.getUTCMonth() === m - 1);
  return weeks;
}

/** Agrupa las piezas con fecha por día de Buenos Aires, ordenadas por hora. */
export function groupByDay(posts: IgPost[]) {
  const map = new Map<string, IgPost[]>();
  for (const p of [...posts].filter((x) => x.scheduled_for).sort((a, b) => a.scheduled_for!.localeCompare(b.scheduled_for!))) {
    const k = dayInBA(p.scheduled_for!);
    map.set(k, [...(map.get(k) ?? []), p]);
  }
  return map;
}

/** Pestañas de Marketing. Los mensajes sin atender se muestran con un contador. */
export const marketingTabs = (pendingChats: number) => [
  { href: "/marketing", label: "Contenido" },
  { href: "/marketing/mensajes", label: "Mensajes", badge: pendingChats },
  { href: "/marketing/estadisticas", label: "Estadísticas" },
];

export type FollowerDay = { day: string; followers_count: number };

/** Diferencia de seguidores contra la foto más reciente de hace al menos `days` días (o la más vieja). */
export function followerDelta(rows: FollowerDay[], days: number, today: string) {
  if (rows.length < 2) return null;
  const sorted = [...rows].sort((a, b) => a.day.localeCompare(b.day));
  const last = sorted.at(-1)!;
  const limit = new Date(`${today}T12:00:00Z`);
  limit.setUTCDate(limit.getUTCDate() - days);
  const cut = limit.toISOString().slice(0, 10);
  const base = [...sorted].reverse().find((r) => r.day <= cut) ?? sorted[0];
  if (base.day === last.day) return null;
  return { delta: last.followers_count - base.followers_count, since: base.day };
}
