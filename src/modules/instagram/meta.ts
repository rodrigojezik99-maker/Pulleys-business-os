import "server-only";
import { decryptToken, encryptToken } from "./token-crypto";
import type { Db } from "@/lib/types";

export { encryptToken };

// Instagram API con inicio de sesión unificado (las apps nuevas de Meta solo ofrecen esta).
// Se entra con Facebook Login for Business usando una "configuración" (config_id) que devuelve
// un token de usuario del sistema del portfolio comercial. Ese token no vence si la configuración
// dice "Nunca". Las llamadas van a graph.facebook.com y se dirigen al ID de la cuenta de Instagram.
export const GRAPH = "https://graph.facebook.com/v27.0";

/** Variables de entorno de Meta. Si falta alguna, la sección muestra cómo configurarlas. */
export function metaConfig() {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  const configId = process.env.META_CONFIG_ID;
  const tokenKey = process.env.IG_TOKEN_KEY;
  if (!appId || !appSecret || !configId || !tokenKey) return null;
  return { appId, appSecret, configId, tokenKey };
}
type Config = NonNullable<ReturnType<typeof metaConfig>>;

export class MetaError extends Error {}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const msg = body.error?.message ?? `Meta respondió ${res.status}`;
    throw new MetaError(String(msg));
  }
  return body as T;
}

/** Pantalla de Meta donde se elige el portfolio y la cuenta de Instagram a compartir. */
export function authorizeUrl(cfg: Config, redirectUri: string, state: string) {
  const u = new URL("https://www.facebook.com/v27.0/dialog/oauth");
  u.search = new URLSearchParams({
    client_id: cfg.appId, config_id: cfg.configId, redirect_uri: redirectUri, response_type: "code",
    override_default_response_type: "true", state,
  }).toString();
  return u.toString();
}

/** Código de autorización -> token de usuario del sistema. Sin expires_in, no vence. */
export async function exchangeCode(cfg: Config, redirectUri: string, code: string) {
  const r = await call<{ access_token: string; expires_in?: number }>(
    `${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: cfg.appId, client_secret: cfg.appSecret, redirect_uri: redirectUri, code })}`,
  );
  return { token: r.access_token, expiresIn: r.expires_in && r.expires_in > 0 ? r.expires_in : null };
}

export async function graph<T>(path: string, token: string, params: Record<string, string> = {}) {
  return call<T>(`${GRAPH}${path}?${new URLSearchParams({ ...params, access_token: token })}`);
}

const post = (path: string, params: Record<string, string>) => call<unknown>(`${GRAPH}${path}`, { method: "POST", body: new URLSearchParams(params) });

/** false solo si Meta dice con claridad que falta el permiso de mensajes. */
export async function canReadMessages(token: string) {
  const r = await graph<{ data?: { permission: string; status: string }[] }>("/me/permissions", token).catch(() => null);
  return !r?.data?.length || r.data.some((p) => p.permission === "instagram_manage_messages" && p.status === "granted");
}

/** Registra la URL de avisos en la app de Meta (Meta la verifica en el momento) y suscribe la cuenta a sus mensajes. */
export async function subscribeMessages(cfg: Config, conn: { token: string; ig_user_id: string }, callbackUrl: string, verifyToken: string) {
  await post(`/${cfg.appId}/subscriptions`, {
    object: "instagram", fields: "messages", callback_url: callbackUrl, verify_token: verifyToken, access_token: `${cfg.appId}|${cfg.appSecret}`,
  });
  await post(`/${conn.ig_user_id}/subscribed_apps`, { subscribed_fields: "messages", access_token: conn.token });
}

export const unsubscribeMessages = (conn: { token: string; ig_user_id: string }) =>
  call<unknown>(`${GRAPH}/${conn.ig_user_id}/subscribed_apps?${new URLSearchParams({ access_token: conn.token })}`, { method: "DELETE" });

/** Cuentas de Instagram que el portfolio compartió con la app (con este token, /me es el usuario del sistema). */
export async function assignedInstagramAccounts(token: string) {
  const r = await graph<{ data: { id: string | number }[] }>("/me/assigned_instagram_accounts", token);
  return (r.data ?? []).map((a) => String(a.id));
}

export type Connection = { id: string; ig_user_id: string; username: string | null; token_expires_at: string | null; created_by: string | null; created_at: string };

/** Lee la conexión y devuelve el token descifrado. */
export async function getConnection(supabase: Db, cfg: Config) {
  const { data, error } = await supabase.from("ig_connection")
    .select("id, ig_user_id, username, token_cipher, token_expires_at, created_by, created_at")
    .is("deleted_at", null).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { token_cipher, ...conn } = data as Connection & { token_cipher: string };
  let token: string;
  try { token = decryptToken(token_cipher, cfg.tokenKey); } catch { throw new MetaError("No se pudo leer el acceso guardado. Volvé a conectar la cuenta."); }
  if (conn.token_expires_at && new Date(conn.token_expires_at).getTime() < Date.now()) {
    throw new MetaError("El acceso a Instagram venció. Volvé a conectar la cuenta.");
  }
  return { ...conn, token };
}

export type IgProfile = { id: string; username: string; name?: string; profile_picture_url?: string; followers_count: number; follows_count?: number; media_count?: number };
export type IgMedia = {
  id: string; caption?: string; media_type: string; media_product_type?: string; permalink: string; timestamp: string;
  like_count?: number; comments_count?: number; thumbnail_url?: string; media_url?: string;
};
export type MediaInsights = Partial<Record<"reach" | "views" | "saved" | "shares" | "total_interactions", number>>;

export const fetchProfile = (token: string, igId: string) =>
  graph<IgProfile>(`/${igId}`, token, { fields: "id,username,name,profile_picture_url,followers_count,follows_count,media_count" });

export async function fetchRecentMedia(token: string, igId: string, limit = 12) {
  const r = await graph<{ data: IgMedia[] }>(`/${igId}/media`, token, {
    fields: "id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count,thumbnail_url,media_url", limit: String(limit),
  });
  return r.data ?? [];
}

/** Métricas de una publicación. Algunos formatos no tienen todas: si falla el lote, se piden de a una. */
export async function fetchMediaInsights(token: string, m: IgMedia): Promise<MediaInsights> {
  const metrics = ["reach", "views", "saved", "shares", "total_interactions"];
  type Resp = { data: { name: string; values?: { value: number }[]; total_value?: { value: number } }[] };
  const parse = (r: Resp) => Object.fromEntries(r.data.map((x) => [x.name, x.total_value?.value ?? x.values?.[0]?.value ?? 0])) as MediaInsights;
  try {
    return parse(await graph<Resp>(`/${m.id}/insights`, token, { metric: metrics.join(",") }));
  } catch {
    const each = await Promise.all(metrics.map((k) => graph<Resp>(`/${m.id}/insights`, token, { metric: k }).then(parse).catch(() => ({}))));
    return Object.assign({}, ...each);
  }
}
