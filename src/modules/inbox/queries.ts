import type { Db } from "@/lib/types";

export const INBOX_VIEWS = ["nueva", "convertida", "archivada"] as const;
export type InboxStatus = (typeof INBOX_VIEWS)[number];
export type InboxItem = {
  id: string; body: string; status: InboxStatus; converted_type: "task" | "process" | null; converted_id: string | null;
  created_at: string; created_by: string | null;
};

export async function listInbox(supabase: Db, status: InboxStatus) {
  const { data, error } = await supabase.from("inbox_items")
    .select("id, body, status, converted_type, converted_id, created_at, created_by")
    .eq("status", status).is("deleted_at", null).order("created_at", { ascending: false }).limit(200);
  if (error) throw error;
  return (data ?? []) as InboxItem[];
}

/** Notas sin procesar (para el menú y el dashboard). */
export async function countInbox(supabase: Db) {
  const { count } = await supabase.from("inbox_items").select("id", { count: "exact", head: true })
    .eq("status", "nueva").is("deleted_at", null);
  return count ?? 0;
}
