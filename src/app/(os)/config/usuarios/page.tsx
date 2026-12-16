import type { Metadata } from "next";
import { requireMember } from "@/lib/supabase/server";
import { ActiveToggle } from "@/modules/config/session-buttons";

export const metadata: Metadata = { title: "Usuarios" };

export default async function UsuariosPage() {
  const { supabase, userId } = await requireMember();
  const { data, error } = await supabase.from("profiles").select("id, full_name, email, title, is_active").order("full_name");
  if (error) throw error;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Usuarios</h1>
        <p className="text-sm text-fg-soft">Los usuarios activos tienen acceso completo. Las altas nuevas se hacen por invitación desde Supabase.</p>
      </header>
      <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
        {(data ?? []).map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <div className="flex-1">
              <p className="font-medium">{p.full_name}{p.id === userId ? " (vos)" : ""}</p>
              <p className="text-xs text-fg-soft">{p.email}{p.title ? ` · ${p.title}` : ""}</p>
            </div>
            <span className={`text-xs ${p.is_active ? "text-ok" : "text-danger"}`}>{p.is_active ? "Activo" : "Desactivado"}</span>
            {p.id !== userId && <ActiveToggle userId={p.id} active={p.is_active} name={p.full_name} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
