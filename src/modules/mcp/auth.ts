import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { AuthInfo } from "@modelcontextprotocol/server";
import { env } from "@/lib/env";
import type { Db } from "@/lib/types";

export const MCP_PATH = "/api/mcp";
export const METADATA_PATH = `/.well-known/oauth-protected-resource${MCP_PATH}`;

/** Cliente con el token de la persona: la base aplica RLS y firma cada cambio con su nombre. */
function clientFor(token: string): Db {
  return createClient(env.supabaseUrl, env.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

/**
 * Valida el token que manda Claude. Solo acepta los que emitió el servidor OAuth de Supabase
 * (traen client_id): son los únicos que la base limita con las políticas "oauth: …".
 */
export async function verifyMcpToken(request: Request, token?: string): Promise<AuthInfo | undefined> {
  if (!token) return undefined;
  const db = clientFor(token);
  const { data, error } = await db.auth.getClaims(token);
  const claims = data?.claims;
  if (error || !claims?.sub || typeof claims.client_id !== "string") return undefined;

  const { data: profile } = await db.from("profiles").select("is_active").eq("id", claims.sub).maybeSingle();
  if (!profile?.is_active) return undefined;

  return {
    token,
    clientId: claims.client_id,
    scopes: [],
    expiresAt: claims.exp,
    extra: { userId: claims.sub, origin: new URL(request.url).origin },
  };
}

export function sessionOf(authInfo: AuthInfo | undefined) {
  const { userId, origin } = authInfo?.extra ?? {};
  if (!authInfo || typeof userId !== "string" || typeof origin !== "string") throw new Error("MCP sin sesión");
  return { db: clientFor(authInfo.token), userId, origin };
}
