import "server-only";
import type { Db } from "@/lib/types";
import { getConnection, graph, metaConfig } from "./meta";

export type IgThread = {
  id: string; contact_id: string; username: string | null; name: string | null; profile_checked_at: string | null;
  pending: boolean; last_text: string | null; last_from_us: boolean; last_message_at: string;
};
export type IgMessage = { mid: string; from_us: boolean; body: string | null; kinds: string[]; sent_at: string; deleted_at: string | null };

const THREAD = "id, contact_id, username, name, profile_checked_at, pending, last_text, last_from_us, last_message_at";
export const threadName = (t: Pick<IgThread, "username" | "name">) => (t.username ? `@${t.username}` : t.name || "Usuario de Instagram");

/** En qué paso está la recepción de mensajes. */
export async function messagesState(supabase: Db): Promise<"desconectado" | "sin_activar" | "activo"> {
  const { data, error } = await supabase.from("ig_connection").select("webhook_enabled_at").is("deleted_at", null).maybeSingle();
  if (error) throw error;
  if (!data) return "desconectado";
  return data.webhook_enabled_at ? "activo" : "sin_activar";
}

/** El aviso de Meta trae solo un ID: el nombre se pide una vez por persona. Si falla, se reintenta al día siguiente. */
async function fillNames(supabase: Db, threads: IgThread[]) {
  const dayAgo = Date.now() - 864e5;
  const missing = threads.filter((t) => !t.username && (!t.profile_checked_at || new Date(t.profile_checked_at).getTime() < dayAgo)).slice(0, 10);
  const cfg = metaConfig();
  if (!missing.length || !cfg) return;
  const conn = await getConnection(supabase, cfg).catch(() => null);
  if (!conn) return;
  await Promise.all(missing.map(async (t) => {
    const p = await graph<{ name?: string; username?: string }>(`/${t.contact_id}`, conn.token, { fields: "name,username" })
      .catch((e) => { console.error("instagram nombre", e instanceof Error ? e.message : e); return null; });
    t.username = p?.username ?? null;
    t.name = p?.name ?? t.name;
    await supabase.from("ig_threads").update({ username: t.username, name: t.name, profile_checked_at: new Date().toISOString() }).eq("id", t.id);
  }));
}

export async function listThreads(supabase: Db, pending: boolean) {
  const { data, error } = await supabase.from("ig_threads").select(THREAD)
    .eq("pending", pending).order("last_message_at", { ascending: false }).limit(100);
  if (error) throw error;
  const threads = (data ?? []) as IgThread[];
  await fillNames(supabase, threads);
  return threads;
}

/** Conversación con sus últimos 200 mensajes, del más viejo al más nuevo. */
export async function getThread(supabase: Db, id: string) {
  const [t, m] = await Promise.all([
    supabase.from("ig_threads").select(THREAD).eq("id", id).maybeSingle(),
    supabase.from("ig_messages").select("mid, from_us, body, kinds, sent_at, deleted_at").eq("thread_id", id)
      .order("sent_at", { ascending: false }).limit(200),
  ]);
  if (t.error) throw t.error;
  if (m.error) throw m.error;
  if (!t.data) return null;
  const thread = t.data as IgThread;
  await fillNames(supabase, [thread]);
  return { thread, messages: ((m.data ?? []) as IgMessage[]).reverse() };
}

/** Conversaciones sin atender (para el menú). */
export async function countPendingThreads(supabase: Db) {
  const { count } = await supabase.from("ig_threads").select("id", { count: "exact", head: true }).eq("pending", true);
  return count ?? 0;
}
