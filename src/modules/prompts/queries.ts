import type { Db } from "@/lib/types";
import type { Prompt } from "./constants";

export async function listPrompts(supabase: Db) {
  const { data, error } = await supabase.from("prompts")
    .select("id, title, body, use_case, category, tool, created_at, created_by")
    .is("deleted_at", null).order("created_at", { ascending: false }).limit(500);
  if (error) throw error;
  return (data ?? []) as Prompt[];
}
