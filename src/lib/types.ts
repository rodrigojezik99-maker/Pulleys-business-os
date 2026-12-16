import type { SupabaseClient } from "@supabase/supabase-js";

// Se reemplaza por los tipos generados de Supabase cuando el esquema se estabilice.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = SupabaseClient<any, "public", any>;

export type Profile = {
  id: string;
  full_name: string;
  short_name: string | null;
  email: string | null;
  is_active: boolean;
};

export const TASK_STATUSES = ["pendiente", "en_curso", "bloqueada", "en_revision", "hecha", "cancelada"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  pendiente: "Pendiente",
  en_curso: "En curso",
  bloqueada: "Bloqueada",
  en_revision: "En revisión",
  hecha: "Hecha",
  cancelada: "Cancelada",
};

export const TASK_PRIORITIES = ["baja", "media", "alta", "urgente"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export const TASK_PRIORITY_LABEL: Record<TaskPriority, string> = {
  baja: "Baja",
  media: "Media",
  alta: "Alta",
  urgente: "Urgente",
};

export type Task = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: string | null;
  area_id: string | null;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  created_by: string | null;
};
