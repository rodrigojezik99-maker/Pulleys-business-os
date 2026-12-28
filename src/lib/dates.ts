export const TZ = "America/Argentina/Buenos_Aires";

/** Fecha de hoy (YYYY-MM-DD) en Buenos Aires. */
export function todayISO(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
}

export function addDaysISO(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(`${iso}T12:00:00Z`));
}

export function formatDateTime(ts: string) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ,
  }).format(new Date(ts));
}

export function timeAgo(ts: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(ts).getTime()) / 1000));
  if (s < 60) return "recién";
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

/** Instante de hace n días (ISO), para filtros de "últimos n días". */
export function daysAgoTimestamp(days: number) {
  return new Date(Date.now() - days * 864e5).toISOString();
}

export const nowISO = () => new Date().toISOString();

/** Día (YYYY-MM-DD) en Buenos Aires de un instante. */
export const dayInTZ = (ts: string) => todayISO(new Date(ts));

/** Saludo según la hora de Buenos Aires. */
export function greetingNow(now = new Date()) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: TZ }).format(now));
  return h >= 5 && h < 13 ? "Buen día" : h >= 13 && h < 20 ? "Buenas tardes" : "Buenas noches";
}

/** Una fecha como la diría una persona: Hoy, Mañana, Ayer, "vie 2 ene". */
export function dayLabel(iso: string, today: string) {
  if (iso === today) return "Hoy";
  if (iso === addDaysISO(today, 1)) return "Mañana";
  if (iso === addDaysISO(today, -1)) return "Ayer";
  return new Intl.DateTimeFormat("es-AR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(`${iso}T12:00:00Z`)).replace(",", "");
}
