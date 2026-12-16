import type { Db } from "@/lib/types";

export type FeedEvent = {
  id: number;
  created_at: string;
  action: "insert" | "update" | "delete" | "soft_delete" | "restore";
  table_name: string;
  row_id: string | null;
  summary: string | null;
  actor_id: string | null;
  actor_name: string | null;
  after: Record<string, unknown> | null;
  before: Record<string, unknown> | null;
};

export async function getLastRead(supabase: Db, userId: string) {
  const { data } = await supabase.from("feed_reads").select("last_read_at").eq("user_id", userId).maybeSingle();
  return (data?.last_read_at as string | undefined) ?? null;
}

/** Cambios hechos por otras personas desde tu última visita a Novedades. */
export async function countUnreadFeed(supabase: Db, userId: string) {
  const lastRead = await getLastRead(supabase, userId);
  let q = supabase.from("activity_feed").select("id", { count: "exact", head: true }).neq("actor_id", userId);
  if (lastRead) q = q.gt("created_at", lastRead);
  const { count } = await q;
  return count ?? 0;
}

export async function listFeed(
  supabase: Db,
  opts: { limit?: number; actorId?: string; table?: string; rowId?: string } = {},
) {
  let q = supabase.from("activity_feed").select("*").order("created_at", { ascending: false }).limit(opts.limit ?? 100);
  if (opts.actorId) q = q.eq("actor_id", opts.actorId);
  if (opts.table) q = q.eq("table_name", opts.table);
  if (opts.rowId) q = q.eq("row_id", opts.rowId);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as FeedEvent[];
}
