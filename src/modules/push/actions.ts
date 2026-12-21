"use server";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import { sendPush } from "./send";

const Subscription = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Guarda (o reasigna a la persona actual) la suscripción de este dispositivo. */
export async function savePushSubscription(raw: unknown, device: string) {
  const sub = Subscription.parse(raw);
  const { supabase, userId } = await requireMember();
  const { error } = await supabase.from("push_subscriptions").upsert(
    { user_id: userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, device: device.slice(0, 300) },
    { onConflict: "endpoint" },
  );
  if (error) throw new Error("No se pudo activar en este dispositivo.");
}

export async function removePushSubscription(endpoint: string) {
  const { supabase } = await requireMember();
  await supabase.from("push_subscriptions").delete().eq("endpoint", z.string().max(1000).parse(endpoint));
}

/** Push de prueba a todos los dispositivos de la persona actual. */
export async function sendTestPush(): Promise<{ sent: number }> {
  const { supabase, userId, profile } = await requireMember();
  const { data } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  let sent = 0;
  for (const s of data ?? []) {
    const r = await sendPush(s, {
      title: "Pulleys OS",
      body: `Listo, ${profile.short_name || profile.full_name}: las notificaciones llegan a este dispositivo.`,
      url: "/notificaciones",
      tag: "prueba",
    });
    if (r === "ok") sent++;
    if (r === "gone") await supabase.from("push_subscriptions").delete().eq("id", s.id);
  }
  return { sent };
}
