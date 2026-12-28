import type { Task } from "@/lib/types";

/** Agrupa por vencimiento: vencidas, hoy, esta semana, más adelante, sin fecha. */
export function bucketByDue(tasks: Task[], today: string, weekEnd: string) {
  const b = { vencidas: [] as Task[], hoy: [] as Task[], semana: [] as Task[], despues: [] as Task[], sinFecha: [] as Task[] };
  for (const t of tasks) {
    if (!t.due_date) b.sinFecha.push(t);
    else if (t.due_date < today) b.vencidas.push(t);
    else if (t.due_date === today) b.hoy.push(t);
    else if (t.due_date <= weekEnd) b.semana.push(t);
    else b.despues.push(t);
  }
  return b;
}
