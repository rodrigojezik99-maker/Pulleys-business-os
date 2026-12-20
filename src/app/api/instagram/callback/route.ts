import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { requireMember } from "@/lib/supabase/server";
import { encryptToken, exchangeCode, fetchProfile, metaConfig, MetaError } from "@/modules/instagram/meta";
import { redirectUriFor, STATE_COOKIE } from "@/modules/instagram/oauth";

// Vuelta desde Instagram: valida el state, cambia el código por un token largo y lo guarda cifrado.
export async function GET(request: NextRequest) {
  const { supabase } = await requireMember();
  const back = (q: string) => {
    const res = NextResponse.redirect(new URL(`/instagram/estadisticas?${q}`, request.url));
    res.cookies.delete({ name: STATE_COOKIE, path: "/api/instagram" });
    return res;
  };
  const cfg = metaConfig();
  if (!cfg) return back("error=config");

  const sp = request.nextUrl.searchParams;
  if (sp.get("error")) return back("error=cancelado");
  const code = sp.get("code")?.replace(/#_$/, "");
  const state = sp.get("state") ?? "";
  const expected = request.cookies.get(STATE_COOKIE)?.value ?? "";
  const same = state.length > 0 && state.length === expected.length && timingSafeEqual(Buffer.from(state), Buffer.from(expected));
  if (!code || !same) return back("error=state");

  try {
    const t = await exchangeCode(cfg, redirectUriFor(request), code);
    const profile = await fetchProfile(t.token);
    const row = {
      ig_user_id: profile.id || t.userId,
      username: profile.username ?? null,
      token_cipher: encryptToken(t.token, cfg.tokenKey),
      token_expires_at: new Date(Date.now() + t.expiresIn * 1000).toISOString(),
      token_refreshed_at: new Date().toISOString(),
      scopes: t.scopes,
      deleted_at: null,
    };
    const { error } = await supabase.from("ig_connection").upsert({ slot: 1, ...row }, { onConflict: "slot" });
    if (error) return back("error=guardar");
    return back("conectado=1");
  } catch (e) {
    console.error("instagram callback", e instanceof MetaError ? e.message : e);
    return back("error=meta");
  }
}
