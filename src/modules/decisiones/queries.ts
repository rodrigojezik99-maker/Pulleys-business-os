import type { Db } from "@/lib/types";
import type { Decision, DecisionStatus } from "./constants";

export async function listDecisions(supabase: Db, statuses: DecisionStatus[]) {
  const { data, error } = await supabase.from("decisions")
    .select("id, title, details, status, owner_id, due_date, resolution, decided_at, created_at, created_by")
    .in("status", statuses).is("deleted_at", null)
    .order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(300);
  if (error) throw error;
  return (data ?? []) as Decision[];
}

export async function countDecisions(supabase: Db) {
  const { data, error } = await supabase.from("decisions").select("status").is("deleted_at", null);
  if (error) throw error;
  const n = { abierta: 0, pendiente: 0, decidida: 0, descartada: 0 } as Record<DecisionStatus, number>;
  for (const d of data ?? []) n[d.status as DecisionStatus]++;
  return n;
}
