import type { Metadata } from "next";
import { requireMember } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";
import { Avatar } from "@/components/ui";
import { RevokeButton } from "@/modules/config/session-buttons";

export const metadata: Metadata = { title: "Sesiones" };

type SessionRow = { session_id: string; user_id: string; full_name: string; user_agent: string | null; ip: string | null; created_at: string; refreshed_at: string | null };

function device(ua: string | null) {
  if (!ua) return "Dispositivo desconocido";
  const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "Otro";
  const br = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  return `${br} en ${os}`;
}

export default async function SesionesPage() {
  const { supabase } = await requireMember();
  const { data, error } = await supabase.rpc("list_team_sessions");
  if (error) throw error;
  const rows = (data ?? []) as SessionRow[];
  const people = [...new Map(rows.map((r) => [r.user_id, r.full_name])).entries()];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Sesiones</h1>
        <p className="text-sm text-fg-soft">Al revocar una sesión, ese dispositivo vuelve a pedir el login en pocos minutos.</p>
      </header>
      {people.map(([uid, name]) => (
        <section key={uid} className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-3 text-lg font-semibold"><Avatar name={name} />{name}</h2>
            <RevokeButton userId={uid} label="Cerrar todas" confirmText={`¿Cerrar todas las sesiones de ${name}?`} />
          </div>
          <ul className="divide-y divide-line overflow-clip rounded-3xl border border-line bg-panel">
            {rows.filter((r) => r.user_id === uid).map((r) => (
              <li key={r.session_id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <span className="w-full font-medium sm:w-auto sm:flex-1">{device(r.user_agent)}</span>
                <span className="text-sm text-fg-soft">{r.ip ?? "IP desconocida"}</span>
                <span className="text-sm text-fg-soft">Último uso {formatDateTime(r.refreshed_at ?? r.created_at)}</span>
                <RevokeButton userId={uid} sessionId={r.session_id} label="Revocar" confirmText="¿Revocar esta sesión?" />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
