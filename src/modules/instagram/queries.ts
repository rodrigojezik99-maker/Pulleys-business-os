import type { Db } from "@/lib/types";
import type { IgPost } from "./constants";

const COLS = "id, title, format, status, pillar, brief, caption, scheduled_for, owner_id, approved_by, approved_at, published_at, ig_permalink, created_at, created_by";

/** Todas las piezas vivas (con y sin fecha). Son pocas: un negocio, una cuenta. */
export async function listIgPosts(supabase: Db) {
  const { data, error } = await supabase.from("ig_posts").select(COLS)
    .is("deleted_at", null).order("scheduled_for", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false }).limit(1000);
  if (error) throw error;
  return (data ?? []) as IgPost[];
}
