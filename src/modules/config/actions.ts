"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";

export async function revokeSessions(userId: string, sessionId?: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.rpc("revoke_sessions", {
    p_user_id: z.uuid().parse(userId),
    p_session_id: sessionId ? z.uuid().parse(sessionId) : null,
  });
  if (error) throw new Error("No se pudo revocar la sesión.");
  revalidatePath("/config/sesiones");
}

export async function setUserActive(targetId: string, active: boolean) {
  const { supabase, userId } = await requireMember();
  if (targetId === userId && !active) throw new Error("No podés desactivarte a vos mismo.");
  const { error } = await supabase.from("profiles").update({ is_active: active }).eq("id", z.uuid().parse(targetId));
  if (error) throw new Error("No se pudo actualizar el usuario.");
  if (!active) await supabase.rpc("revoke_sessions", { p_user_id: targetId, p_session_id: null });
  revalidatePath("/config/usuarios");
}

export async function markAllNotificationsRead() {
  const { supabase, userId } = await requireMember();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() })
    .eq("recipient_id", userId).is("read_at", null);
  revalidatePath("/", "layout");
}
