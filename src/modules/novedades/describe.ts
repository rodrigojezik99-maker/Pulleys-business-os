import type { FeedEvent } from "./queries";
import { TASK_STATUS_LABEL, type TaskStatus } from "@/lib/types";

const ENTITY: Record<string, { one: string; link?: (id: string) => string }> = {
  tasks: { one: "una tarea", link: (id) => `/tareas/${id}` },
  comments: { one: "un comentario" },
  attachments: { one: "un adjunto" },
  org_areas: { one: "un área", link: () => "/equipo/areas" },
  profiles: { one: "un perfil", link: (id) => `/equipo/${id}` },
  crm_gyms: { one: "un gimnasio", link: (id) => `/crm/gimnasios/${id}` },
  crm_contacts: { one: "un contacto" },
  crm_deals: { one: "una oportunidad", link: (id) => `/crm/oportunidades/${id}` },
  crm_activities: { one: "una interacción del CRM" },
  fin_movements: { one: "un movimiento financiero", link: (id) => `/finanzas/movimientos/${id}` },
  fin_investments: { one: "una inversión", link: (id) => `/finanzas/inversiones/${id}` },
  fin_budgets: { one: "el presupuesto", link: () => "/finanzas/presupuesto" },
  fin_transfers: { one: "una transferencia", link: () => "/finanzas/transferencias" },
  fin_accounts: { one: "una cuenta", link: () => "/finanzas/configuracion" },
  fin_categories: { one: "una categoría financiera", link: () => "/finanzas/configuracion" },
  fin_parties: { one: "un cliente o proveedor", link: () => "/finanzas/configuracion" },
  processes: { one: "un proceso", link: (id) => `/equipo/procesos/${id}` },
  tags: { one: "una etiqueta" },
  entity_tags: { one: "una etiqueta" },
  "auth.sessions": { one: "sesiones", link: () => "/config/sesiones" },
};

/** Convierte un evento de auditoría en una frase legible. */
export function describe(e: FeedEvent, titles: Map<string, string>) {
  const ent = ENTITY[e.table_name] ?? { one: e.table_name };
  const title = (e.row_id && titles.get(e.row_id)) || (e.after?.title as string) || (e.before?.title as string)
    || (e.after?.name as string) || (e.before?.name as string) || (e.after?.full_name as string) || (e.after?.description as string) || (e.before?.description as string) || null;
  const named = title ? `«${title}»` : ent.one;
  const link = e.row_id && ent.link && e.action !== "delete" ? ent.link(e.row_id) : undefined;

  if (e.summary) return { text: e.summary, link };

  switch (e.action) {
    case "insert":
      return { text: `creó ${named}`, link };
    case "delete":
      return { text: `eliminó ${named}`, link };
    case "soft_delete":
      return { text: `mandó a la papelera ${named}`, link };
    case "restore":
      return { text: `restauró ${named}`, link };
    default: {
      const after = e.after ?? {};
      if (e.table_name === "tasks" && typeof after.status === "string") {
        return { text: `pasó ${named} a ${TASK_STATUS_LABEL[after.status as TaskStatus] ?? after.status}`, link };
      }
      if (e.table_name === "tasks" && "assignee_id" in after) {
        return { text: `reasignó ${named}`, link };
      }
      const fields = Object.keys(after).length;
      return { text: `editó ${named}${fields ? ` (${fields} ${fields === 1 ? "campo" : "campos"})` : ""}`, link };
    }
  }
}
