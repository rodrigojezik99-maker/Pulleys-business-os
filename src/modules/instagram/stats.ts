import "server-only";
import type { Db } from "@/lib/types";
import { todayISO } from "@/lib/dates";
import { fetchMediaInsights, fetchProfile, fetchRecentMedia, getConnection, metaConfig, MetaError, type IgMedia, type IgProfile, type MediaInsights } from "./meta";
import type { FollowerDay } from "./constants";

export type Stats =
  | { state: "config" }
  | { state: "desconectado" }
  | { state: "error"; message: string; username: string | null }
  | { state: "ok"; profile: IgProfile; media: (IgMedia & { insights: MediaInsights })[]; history: FollowerDay[]; expiresAt: string | null };

async function history(supabase: Db) {
  const { data } = await supabase.from("ig_followers_daily").select("day, followers_count")
    .is("deleted_at", null).order("day", { ascending: false }).limit(120);
  return ((data ?? []) as FollowerDay[]).reverse();
}

/** Trae perfil, últimas publicaciones con métricas e historial; guarda la foto de seguidores de hoy. */
export async function loadStats(supabase: Db): Promise<Stats> {
  const cfg = metaConfig();
  if (!cfg) return { state: "config" };
  let conn;
  try {
    conn = await getConnection(supabase, cfg);
  } catch (e) {
    return { state: "error", message: e instanceof Error ? e.message : "No se pudo leer la conexión.", username: null };
  }
  if (!conn) return { state: "desconectado" };
  try {
    const [profile, recent] = await Promise.all([fetchProfile(conn.token, conn.ig_user_id), fetchRecentMedia(conn.token, conn.ig_user_id)]);
    const insights = await Promise.all(recent.map((m) => fetchMediaInsights(conn.token, m).catch(() => ({}))));
    await supabase.from("ig_followers_daily").upsert({
      day: todayISO(), followers_count: profile.followers_count ?? 0, follows_count: profile.follows_count ?? null, media_count: profile.media_count ?? null,
    }, { onConflict: "day" });
    return { state: "ok", profile, media: recent.map((m, i) => ({ ...m, insights: insights[i] })), history: await history(supabase), expiresAt: conn.token_expires_at };
  } catch (e) {
    return { state: "error", message: e instanceof MetaError ? e.message : "Instagram no respondió.", username: conn.username };
  }
}
