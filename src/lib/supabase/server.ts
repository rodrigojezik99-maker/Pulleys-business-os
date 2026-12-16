import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";

/** Cliente de Supabase con la sesión del usuario (RLS aplica). */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Llamado desde un Server Component: el proxy ya renueva la sesión.
        }
      },
    },
  });
}

/**
 * Verifica la sesión contra Supabase Auth (no solo la cookie) y que el usuario
 * sea un miembro activo. Usar en cada página y en cada Server Action.
 * Con cache() se resuelve una sola vez por request aunque lo llamen el layout,
 * la barra superior y la página.
 */
export const requireMember = cache(async function requireMember() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, short_name, email, avatar_path, is_active")
    .eq("id", userId)
    .maybeSingle();
  if (!profile?.is_active) redirect("/login?motivo=inactivo");

  return { supabase, userId, profile };
});
