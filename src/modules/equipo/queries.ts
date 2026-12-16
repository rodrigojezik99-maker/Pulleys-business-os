import type { Db } from "@/lib/types";
import type { Area, Person, Process } from "./constants";

const PERSON_COLS = "id, full_name, short_name, email, phone, title, responsibilities, is_active, last_seen_at";

export async function listPeople(supabase: Db) {
  const { data, error } = await supabase.from("profiles").select(PERSON_COLS).eq("is_active", true).order("full_name");
  if (error) throw error;
  return (data ?? []) as Person[];
}

export async function getPerson(supabase: Db, id: string) {
  const { data, error } = await supabase.from("profiles").select(PERSON_COLS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Person | null;
}

export async function listAreas(supabase: Db) {
  const { data, error } = await supabase.from("org_areas").select("id, name, description, lead_id, sort_order")
    .is("deleted_at", null).order("sort_order").order("name");
  if (error) throw error;
  return (data ?? []) as Area[];
}

const PROCESS_COLS = "id, title, summary, body, status, area_id, owner_id, reviewed_at, updated_at, updated_by";

export async function listProcesses(supabase: Db, f: { q?: string; areaId?: string } = {}) {
  let q = supabase.from("processes").select(PROCESS_COLS).is("deleted_at", null).order("title");
  if (f.q) {
    const term = f.q.replace(/[%,()]/g, "");
    q = q.or(`title.ilike.%${term}%,summary.ilike.%${term}%,body.ilike.%${term}%`);
  }
  if (f.areaId) q = q.eq("area_id", f.areaId);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Process[];
}

export async function getProcess(supabase: Db, id: string) {
  const { data, error } = await supabase.from("processes").select(PROCESS_COLS).eq("id", id).is("deleted_at", null).maybeSingle();
  if (error) throw error;
  return data as Process | null;
}

/** Carga de trabajo por persona: tareas abiertas/vencidas/hechas y oportunidades abiertas del CRM. */
export async function getWorkload(supabase: Db, today: string, sinceISO: string) {
  const [tasks, done, deals] = await Promise.all([
    supabase.from("tasks").select("assignee_id, due_date, area_id").is("deleted_at", null).not("status", "in", "(hecha,cancelada)"),
    supabase.from("tasks").select("assignee_id").is("deleted_at", null).eq("status", "hecha").gte("completed_at", sinceISO),
    supabase.from("crm_deals").select("owner_id").is("deleted_at", null).not("stage", "in", "(ganado,perdido)"),
  ]);
  for (const r of [tasks, done, deals]) if (r.error) throw r.error;
  const open = (tasks.data ?? []) as { assignee_id: string | null; due_date: string | null; area_id: string | null }[];
  const count = <T,>(rows: T[], pred: (r: T) => boolean) => rows.filter(pred).length;
  return {
    forPerson: (id: string) => ({
      open: count(open, (t) => t.assignee_id === id),
      overdue: count(open, (t) => t.assignee_id === id && !!t.due_date && t.due_date < today),
      done: count((done.data ?? []) as { assignee_id: string | null }[], (t) => t.assignee_id === id),
      deals: count((deals.data ?? []) as { owner_id: string | null }[], (d) => d.owner_id === id),
    }),
    forArea: (id: string) => count(open, (t) => t.area_id === id),
    unassigned: count(open, (t) => !t.assignee_id),
  };
}
