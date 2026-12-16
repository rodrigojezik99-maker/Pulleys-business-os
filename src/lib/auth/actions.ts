"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const LoginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
  next: z.string().optional(),
});

export type LoginState = { error?: string };

function safeNext(next?: string) {
  // Solo rutas internas: evita redirecciones abiertas.
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = LoginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Revisá el email y la contraseña." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return { error: "Email o contraseña incorrectos." };

  redirect(safeNext(parsed.data.next));
}

export async function logout() {
  const supabase = await createClient();
  // scope local: cierra solo la sesión de este dispositivo.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
