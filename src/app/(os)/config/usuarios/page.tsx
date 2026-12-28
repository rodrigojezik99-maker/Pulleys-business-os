import type { Metadata } from "next";
import { requireMember } from "@/lib/supabase/server";
import { Avatar } from "@/components/ui";
import { ActiveToggle } from "@/modules/config/session-buttons";

export const metadata: Metadata = { title: "Usuarios" };

export default async function UsuariosPage() {
  const { supabase, userId } = await requireMember();
  const { data, error } = await supabase.from("profiles").select("id, full_name, email, title, is_active").order("full_name");
  if (error) throw error;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Usuarios</h1>
        <p className="text-sm text-fg-soft">Los usuarios activos tienen acceso completo. Las altas nuevas se hacen por invitación desde Supabase.</p>
      </header>
      <ul className="divide-y divide-line overflow-clip rounded-3xl border border-line bg-panel">
        {(data ?? []).map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
            <Avatar name={p.full_name} className="size-11" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{p.full_name}{p.id === userId ? " (vos)" : ""}</p>
              <p className="text-sm text-fg-soft">{p.email}{p.title ? ` · ${p.title}` : ""}</p>
            </div>
            <span className={`rounded-full bg-muted px-3 py-1 text-sm font-medium ${p.is_active ? "text-ok" : "text-danger"}`}>{p.is_active ? "Activo" : "Desactivado"}</span>
            {p.id !== userId && <ActiveToggle userId={p.id} active={p.is_active} name={p.full_name} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
