import "server-only";
import { decryptToken, encryptToken } from "./token-crypto";
import type { Db } from "@/lib/types";

export { encryptToken };

// Instagram API con login de Instagram (graph.instagram.com). No necesita página de Facebook:
// alcanza con que la cuenta de Pulleys sea Profesional y tenga un rol en la app de Meta.
export const GRAPH = "https://graph.instagram.com/v27.0";
export const IG_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_insights",
  "instagram_business_content_publish",
  "instagram_business_manage_comments",
  "instagram_business_manage_messages",
];

/** Variables de entorno de Meta. Si falta alguna, la sección muestra cómo configurarlas. */
export function metaConfig() {
  const appId = process.env.INSTAGRAM_APP_ID;
  const appSecret = process.env.INSTAGRAM_APP_SECRET;
  const tokenKey = process.env.IG_TOKEN_KEY;
  if (!appId || !appSecret || !tokenKey) return null;
  return { appId, appSecret, tokenKey };
}
type Config = NonNullable<ReturnType<typeof metaConfig>>;

export class MetaError extends Error {}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const msg = body.error?.message ?? body.error_message ?? `Meta respondió ${res.status}`;
    throw new MetaError(String(msg));
  }
  return body as T;
}

export function authorizeUrl(cfg: Config, redirectUri: string, state: string) {
  const u = new URL("https://www.instagram.com/oauth/authorize");
  u.search = new URLSearchParams({
    client_id: cfg.appId, redirect_uri: redirectUri, response_type: "code", scope: IG_SCOPES.join(","), state,
    enable_fb_login: "0", force_reauth: "true",
  }).toString();
  return u.toString();
}

/** Código de autorización -> token corto -> token largo (60 días). */
export async function exchangeCode(cfg: Config, redirectUri: string, code: string) {
  const short = await call<{ access_token: string; user_id: string | number; permissions?: string[] | string }>(
    "https://api.instagram.com/oauth/access_token",
    {
      method: "POST",
      body: new URLSearchParams({ client_id: cfg.appId, client_secret: cfg.appSecret, grant_type: "authorization_code", redirect_uri: redirectUri, code }),
    },
  );
  const long = await call<{ access_token: string; expires_in: number }>(
    `https://graph.instagram.com/access_token?${new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: cfg.appSecret, access_token: short.access_token })}`,
  );
  const scopes = Array.isArray(short.permissions) ? short.permissions.join(",") : short.permissions ?? null;
  return { token: long.access_token, expiresIn: long.expires_in, userId: String(short.user_id), scopes };
}

export async function graph<T>(path: string, token: string, params: Record<string, string> = {}) {
  return call<T>(`${GRAPH}${path}?${new URLSearchParams({ ...params, access_token: token })}`);
}

export type Connection = { id: string; ig_user_id: string; username: string | null; token_expires_at: string; token_refreshed_at: string; created_by: string | null; created_at: string };

/** Lee la conexión y devuelve el token descifrado. Lo renueva solo si vence en menos de 30 días. */
export async function getConnection(supabase: Db, cfg: Config) {
  const { data, error } = await supabase.from("ig_connection")
    .select("id, ig_user_id, username, token_cipher, token_expires_at, token_refreshed_at, created_by, created_at")
    .is("deleted_at", null).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { token_cipher, ...conn } = data as Connection & { token_cipher: string };
  let token: string;
  try { token = decryptToken(token_cipher, cfg.tokenKey); } catch { throw new MetaError("No se pudo leer el token guardado. Volvé a conectar la cuenta."); }

  const now = Date.now();
  const expires = new Date(conn.token_expires_at).getTime();
  if (expires < now) throw new MetaError("El acceso a Instagram venció. Volvé a conectar la cuenta.");
  const old = now - new Date(conn.token_refreshed_at).getTime() > 864e5;
  if (old && expires - now < 30 * 864e5) {
    try {
      const r = await call<{ access_token: string; expires_in: number }>(
        `https://graph.instagram.com/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token })}`,
      );
      token = r.access_token;
      const patch = {
        token_cipher: encryptToken(token, cfg.tokenKey),
        token_expires_at: new Date(now + r.expires_in * 1000).toISOString(),
        token_refreshed_at: new Date(now).toISOString(),
      };
      await supabase.from("ig_connection").update(patch).eq("id", conn.id);
      Object.assign(conn, patch);
    } catch { /* si falla, se usa el token actual y se reintenta en la próxima visita */ }
  }
  return { ...conn, token };
}

export type IgProfile = { id: string; username: string; name?: string; profile_picture_url?: string; followers_count: number; follows_count?: number; media_count?: number };
export type IgMedia = {
  id: string; caption?: string; media_type: string; media_product_type?: string; permalink: string; timestamp: string;
  like_count?: number; comments_count?: number; thumbnail_url?: string; media_url?: string;
};
export type MediaInsights = Partial<Record<"reach" | "views" | "saved" | "shares" | "total_interactions", number>>;

export const fetchProfile = (token: string) =>
  graph<IgProfile>("/me", token, { fields: "id,username,name,profile_picture_url,followers_count,follows_count,media_count" });

export async function fetchRecentMedia(token: string, limit = 12) {
  const r = await graph<{ data: IgMedia[] }>("/me/media", token, {
    fields: "id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count,thumbnail_url,media_url", limit: String(limit),
  });
  return r.data ?? [];
}

/** Métricas de una publicación. Las historias y algunos formatos no tienen todas: se piden de a una si falla el lote. */
export async function fetchMediaInsights(token: string, m: IgMedia): Promise<MediaInsights> {
  const metrics = ["reach", "views", "saved", "shares", "total_interactions"];
  const parse = (r: { data: { name: string; values?: { value: number }[]; total_value?: { value: number } }[] }) =>
    Object.fromEntries(r.data.map((x) => [x.name, x.total_value?.value ?? x.values?.[0]?.value ?? 0])) as MediaInsights;
  try {
    return parse(await graph(`/${m.id}/insights`, token, { metric: metrics.join(",") }));
  } catch {
    const each = await Promise.all(metrics.map((k) => graph<Parameters<typeof parse>[0]>(`/${m.id}/insights`, token, { metric: k }).then(parse).catch(() => ({}))));
    return Object.assign({}, ...each);
  }
}
