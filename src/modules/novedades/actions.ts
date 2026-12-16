"use server";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/supabase/server";

export async function markFeedRead() {
  const { supabase, userId } = await requireMember();
  await supabase.from("feed_reads").upsert({ user_id: userId, last_read_at: new Date().toISOString() });
  revalidatePath("/", "layout");
}
