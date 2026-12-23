import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { metaConfig } from "@/modules/instagram/meta";
import { parseMessages, safeEqual, storeKeyOf, validSignature, verifyTokenOf } from "@/modules/instagram/webhook";

// Lo llama Meta, sin sesión: el GET se valida con el verify token y el POST con la firma de la app.

export async function GET(request: Request) {
  const cfg = metaConfig();
  const sp = new URL(request.url).searchParams;
  const ok = cfg && sp.get("hub.mode") === "subscribe" && safeEqual(sp.get("hub.verify_token") ?? "", verifyTokenOf(cfg.tokenKey));
  if (!ok) return new Response("No autorizado", { status: 403 });
  return new Response(sp.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
}

export async function POST(request: Request) {
  const cfg = metaConfig();
  const raw = await request.text();
  if (!cfg || !validSignature(raw, request.headers.get("x-hub-signature-256"), cfg.appSecret)) {
    return new Response("No autorizado", { status: 401 });
  }
  let payload: unknown;
  try { payload = JSON.parse(raw); } catch { return new Response("Cuerpo inválido", { status: 400 }); }

  const db = createClient(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } });
  for (const [account, events] of parseMessages(payload)) {
    const { error } = await db.rpc("ig_store_messages", { p_key: storeKeyOf(cfg.tokenKey), p_account: account, p_events: events });
    if (error) {
      // Con un 500, Meta reintenta durante 36 horas. No se loguea el contenido de los mensajes.
      console.error("instagram webhook", error.code, error.message);
      return new Response("No se pudo guardar", { status: 500 });
    }
  }
  return new Response("ok");
}
