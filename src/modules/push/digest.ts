// Arma el texto del push diario. Sin dependencias para poder probarlo con node --test.

export type DigestTask = { title: string; due: string; priority?: string };
export type DigestFollowUp = { gym: string; step: string | null; due: string };
export type DigestMessage = { title: string; body: string; url: string };

const MAX_LINES = 4;

function cut(text: string, max = 60) {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** Resumen de pendientes del día para una persona: tareas y seguimientos del CRM. */
export function buildDailyDigest(
  name: string,
  tasks: DigestTask[],
  followUps: DigestFollowUp[],
  today: string,
): DigestMessage {
  const total = tasks.length + followUps.length;
  if (!total) {
    return { title: "Sin pendientes para hoy", body: `Buen día, ${name}. Hoy no tenés tareas ni seguimientos.`, url: "/tareas" };
  }

  const late = tasks.filter((t) => t.due < today).length + followUps.filter((f) => f.due < today).length;
  const lines = [
    ...tasks.map((t) => `• ${t.due < today ? "Atrasada: " : ""}${cut(t.title)}`),
    ...followUps.map((f) => `• ${f.due < today ? "Atrasado: " : ""}${cut(f.gym + (f.step ? ` · ${f.step}` : ""))}`),
  ];
  const shown = lines.length > MAX_LINES ? lines.slice(0, MAX_LINES - 1) : lines;
  if (lines.length > shown.length) shown.push(`y ${lines.length - shown.length} más`);

  const title = `${name}, tenés ${total} pendiente${total === 1 ? "" : "s"} hoy${late ? ` (${late} atrasado${late === 1 ? "" : "s"})` : ""}`;
  const url = tasks.length || !followUps.length ? "/tareas" : "/crm";
  return { title, body: shown.join("\n"), url };
}
