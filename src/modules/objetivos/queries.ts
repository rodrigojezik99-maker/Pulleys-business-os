import type { Db } from "@/lib/types";
import type { Goal } from "./calc";

/** Todos los objetivos (en curso y cerrados): son pocos y hacen falta para calcular avances y cadenas. */
export async function listGoals(supabase: Db) {
  const { data, error } = await supabase.from("goals")
    .select("id, title, horizon, due_date, parent_id, target, current, unit, status, notes, area, area_color, created_at")
    .is("deleted_at", null).order("due_date").order("created_at").limit(500);
  if (error) throw error;
  return (data ?? []).map((g) => ({ ...g, target: g.target == null ? null : Number(g.target), current: Number(g.current) })) as Goal[];
}
