import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { requireMember } from "@/lib/supabase/server";
import { assignedInstagramAccounts, encryptToken, exchangeCode, fetchProfile, metaConfig, MetaError } from "@/modules/instagram/meta";
import { redirectUriFor, STATE_COOKIE } from "@/modules/instagram/oauth";

// Vuelta desde Meta: valida el state, cambia el código por el token y lo guarda cifrado.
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
    const [igId] = await assignedInstagramAccounts(t.token);
    if (!igId) return back("error=sin_cuenta");
    const profile = await fetchProfile(t.token, igId);
    const row = {
      ig_user_id: igId,
      username: profile.username ?? null,
      token_cipher: encryptToken(t.token, cfg.tokenKey),
      token_expires_at: t.expiresIn ? new Date(Date.now() + t.expiresIn * 1000).toISOString() : null,
      token_refreshed_at: new Date().toISOString(),
      scopes: null,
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
