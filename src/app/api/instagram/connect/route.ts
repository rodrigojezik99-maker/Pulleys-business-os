import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requireMember } from "@/lib/supabase/server";
import { authorizeUrl, metaConfig } from "@/modules/instagram/meta";
import { redirectUriFor, STATE_COOKIE } from "@/modules/instagram/oauth";

// "Conectar Instagram": manda a la pantalla de permisos de Instagram con un state anti-CSRF.
export async function GET(request: Request) {
  await requireMember();
  const cfg = metaConfig();
  if (!cfg) return NextResponse.redirect(new URL("/instagram/estadisticas?error=config", request.url));
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authorizeUrl(cfg, redirectUriFor(request), state));
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/instagram", maxAge: 600 });
  return res;
}
