import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Sin sesión: /api/push/diario la protege CRON_SECRET y /api/instagram/webhook, la firma de Meta.
// /api/mcp valida el token de cada integrante; /.well-known solo dice dónde iniciar sesión.
const PUBLIC_PATHS = ["/login", "/auth", "/api/push/diario", "/api/instagram/webhook", "/api/mcp", "/.well-known/oauth-protected-resource"];

/**
 * Renueva la sesión en cada request (refresh token rotativo) y manda al login
 * a quien no tenga una sesión válida. Así la persona entra una sola vez y la
 * sesión sigue viva hasta que cierre sesión o alguien la revoque.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // No poner código entre createServerClient y getClaims: renueva el token si venció.
  const { data } = await supabase.auth.getClaims();
  const isPublic = PUBLIC_PATHS.some((p) => request.nextUrl.pathname.startsWith(p));

  if (!data?.claims && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    const next = request.nextUrl.pathname + request.nextUrl.search;
    if (next !== "/") url.searchParams.set("next", next);
    return NextResponse.redirect(url);
  }

  if (data?.claims && request.nextUrl.pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
