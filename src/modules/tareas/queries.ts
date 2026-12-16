import type { Db, Profile, Task } from "@/lib/types";

export async function listTeam(supabase: Db) {
  const { data, error } = await supabase
    .from("profiles").select("id, full_name, short_name, email, is_active").eq("is_active", true).order("full_name");
  if (error) throw error;
  return (data ?? []) as Profile[];
}

const TASK_COLUMNS = "id, title, description, status, priority, assignee_id, area_id, due_date, completed_at, created_at, created_by";

export async function listOpenTasks(supabase: Db, opts: { assigneeId?: string } = {}) {
  let q = supabase.from("tasks").select(TASK_COLUMNS).is("deleted_at", null)
    .not("status", "in", "(hecha,cancelada)")
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (opts.assigneeId) q = q.eq("assignee_id", opts.assigneeId);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Task[];
}

export async function listDoneTasks(supabase: Db, sinceISO: string) {
  const { data, error } = await supabase.from("tasks").select(TASK_COLUMNS).is("deleted_at", null)
    .eq("status", "hecha").gte("completed_at", sinceISO).order("completed_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Task[];
}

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

export async function getTask(supabase: Db, id: string) {
  const { data, error } = await supabase.from("tasks").select(`${TASK_COLUMNS}, entity_type, entity_id, updated_at`)
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (error) throw error;
  return data as (Task & { entity_type: string | null; entity_id: string | null; updated_at: string }) | null;
}

export type Comment = { id: string; body: string; created_at: string; created_by: string | null };

export async function listComments(supabase: Db, entityType: string, entityId: string) {
  const { data, error } = await supabase.from("comments").select("id, body, created_at, created_by")
    .eq("entity_type", entityType).eq("entity_id", entityId).is("deleted_at", null).order("created_at");
  if (error) throw error;
  return (data ?? []) as Comment[];
}
