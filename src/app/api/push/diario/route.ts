import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { todayISO } from "@/lib/dates";
import { buildDailyDigest, type DigestFollowUp, type DigestTask } from "@/modules/push/digest";
import { sendPush } from "@/modules/push/send";

// Lo llama pg_cron (Supabase) todos los días a las 10:00 de Buenos Aires con el secreto CRON_SECRET.
// No usa sesión: la base solo entrega el resumen si el secreto coincide con el de Vault.

type Row = {
  subscription_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_name: string;
  tasks: DigestTask[];
  follow_ups: DigestFollowUp[];
};

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret || header !== `Bearer ${secret}`) return new Response("No autorizado", { status: 401 });

  const db = createClient(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("push_daily_digest", { p_secret: secret });
  if (error) {
    console.error("push diario", error.message);
    return Response.json({ error: "No se pudo armar el resumen" }, { status: 500 });
  }

  const today = todayISO();
  const sent: string[] = [];
  const gone: string[] = [];
  for (const row of (data ?? []) as Row[]) {
    const msg = buildDailyDigest(row.user_name, row.tasks ?? [], row.follow_ups ?? [], today);
    const r = await sendPush(row, { ...msg, tag: `pendientes-${today}` });
    if (r === "ok") sent.push(row.subscription_id);
    if (r === "gone") gone.push(row.subscription_id);
  }

  await db.rpc("push_report_delivery", { p_secret: secret, p_sent: sent, p_gone: gone });
  return Response.json({ sent: sent.length, gone: gone.length, total: data?.length ?? 0 });
}
