"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import { canReadMessages, getConnection, metaConfig, MetaError, subscribeMessages, unsubscribeMessages } from "./meta";
import { hashKey, storeKeyOf, verifyTokenOf } from "./webhook";
import { fromLocalInput, toLocalInput, IG_EDITABLE_STATUSES, IG_FORMATS } from "./constants";

export type FormState = { error?: string; ok?: boolean };

const done = () => revalidatePath("/marketing");
const optText = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(max, "Es muy largo").nullable());

const PostInput = z.object({
  title: z.string().trim().min(1, "Poné de qué se trata").max(200, "El título es muy largo"),
  format: z.enum(IG_FORMATS),
  status: z.enum(IG_EDITABLE_STATUSES).optional(),
  pillar: optText(80),
  brief: optText(5000),
  caption: optText(2200),
  scheduled_for: z.preprocess((v) => (typeof v === "string" && v ? fromLocalInput(v) ?? "invalida" : null), z.iso.datetime({ message: "Revisá la fecha" }).nullable()),
  owner_id: z.preprocess((v) => (v ? v : null), z.uuid().nullable()),
});

export async function saveIgPost(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = PostInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisá los datos." };
  const { supabase } = await requireMember();
  // Una pieza aprobada o publicada se edita sin tocar su estado (el formulario no manda "status").
  const { status, ...rest } = parsed.data;
  const { error } = id
    ? await supabase.from("ig_posts").update(status ? { ...rest, status, approved_by: null, approved_at: null } : rest).eq("id", z.uuid().parse(id))
    : await supabase.from("ig_posts").insert({ ...rest, status: status ?? "idea" });
  if (error) return { error: "No se pudo guardar." };
  done();
  return { ok: true };
}

/** Pasos del flujo: mandar a aprobar, aprobar, marcar publicada, descartar o volver atrás. */
export async function setIgPostStatus(id: string, step: "revision" | "aprobado" | "publicado" | "descartado" | "preparacion", permalink?: string) {
  const s = z.enum(["revision", "aprobado", "publicado", "descartado", "preparacion"]).parse(step);
  const { supabase, userId } = await requireMember();
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { status: s };
  if (s === "aprobado") Object.assign(patch, { approved_by: userId, approved_at: now });
  if (s === "revision" || s === "preparacion") Object.assign(patch, { approved_by: null, approved_at: null, published_at: null });
  if (s === "publicado") {
    const link = z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null),
      z.url({ protocol: /^https$/ }).max(500).nullable()).safeParse(permalink ?? "");
    if (!link.success) throw new Error("El link tiene que empezar con https://");
    Object.assign(patch, { published_at: now, ig_permalink: link.data });
  }
  const { error } = await supabase.from("ig_posts").update(patch).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo guardar.");
  done();
}

/** Pasa una pieza a otro día (arrastrándola en el calendario). Conserva la hora; si no tenía, queda a las 18. */
export async function moveIgPost(id: string, day: string | null, previous?: string | null) {
  const { supabase } = await requireMember();
  const pid = z.uuid().parse(id);
  let when: string | null;
  if (day === null) when = previous ? z.iso.datetime({ offset: true }).parse(previous) : null;
  else {
    const { data } = await supabase.from("ig_posts").select("scheduled_for").eq("id", pid).maybeSingle();
    const time = toLocalInput(data?.scheduled_for ?? null).slice(11) || "18:00";
    when = fromLocalInput(`${z.iso.date().parse(day)}T${time}`);
  }
  const { error } = await supabase.from("ig_posts").update({ scheduled_for: when }).eq("id", pid).neq("status", "publicado");
  if (error) throw new Error("No se pudo guardar.");
  done();
}

export async function trashIgPost(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("ig_posts").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar.");
  done();
}

/** Desconecta la cuenta de Instagram (borra el token guardado). */
export async function disconnectInstagram() {
  const { supabase } = await requireMember();
  const cfg = metaConfig();
  const conn = cfg && await getConnection(supabase, cfg).catch(() => null);
  if (conn) await unsubscribeMessages(conn).catch(() => null); // Si Meta no responde, igual se borra el acceso.
  const { error } = await supabase.from("ig_connection")
    .update({ deleted_at: new Date().toISOString(), token_cipher: "desconectado", webhook_key_hash: null, webhook_enabled_at: null }).eq("slot", 1);
  if (error) throw new Error("No se pudo desconectar.");
  revalidatePath("/marketing/estadisticas");
}

/** Pide a Meta que avise cada mensaje nuevo a /api/instagram/webhook. Se puede repetir sin problema. */
export async function enableMessages(): Promise<FormState> {
  const { supabase } = await requireMember();
  const cfg = metaConfig();
  // Siempre el dominio de producción: Meta no puede entrar a las vistas previas de Vercel.
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const origin = process.env.INSTAGRAM_REDIRECT_URI ? new URL(process.env.INSTAGRAM_REDIRECT_URI).origin : host ? `https://${host}` : null;
  if (!cfg || !origin) return { error: "Falta configurar la app de Meta en el servidor." };
  try {
    const conn = await getConnection(supabase, cfg);
    if (!conn) return { error: "Primero conectá la cuenta en Instagram > Estadísticas." };
    if (!(await canReadMessages(conn.token))) {
      return { error: "Falta el permiso de mensajes (instagram_manage_messages). Agregalo en la configuración de Meta y volvé a conectar la cuenta." };
    }
    // La clave va primero: si Meta manda un mensaje apenas se suscribe, ya se puede guardar.
    const key = await supabase.from("ig_connection").update({ webhook_key_hash: hashKey(storeKeyOf(cfg.tokenKey)) }).eq("id", conn.id);
    if (key.error) return { error: "No se pudo guardar." };
    await subscribeMessages(cfg, conn, `${origin}/api/instagram/webhook`, verifyTokenOf(cfg.tokenKey));
    const { error } = await supabase.from("ig_connection").update({ webhook_enabled_at: new Date().toISOString() }).eq("id", conn.id);
    if (error) return { error: "Meta aceptó, pero no se pudo guardar. Probá de nuevo." };
  } catch (e) {
    console.error("instagram activar mensajes", e instanceof Error ? e.message : e);
    return { error: e instanceof MetaError ? `Meta no lo aceptó: ${e.message}` : "No se pudo activar. Probá de nuevo." };
  }
  revalidatePath("/marketing/mensajes");
  return { ok: true };
}

export async function setThreadPending(id: string, pending: boolean) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("ig_threads").update({ pending: z.boolean().parse(pending) }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo guardar.");
  revalidatePath("/", "layout"); // El contador del menú también cambia.
}
