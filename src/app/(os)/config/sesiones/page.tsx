import type { Metadata } from "next";
import { requireMember } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";
import { RevokeButton } from "@/modules/config/session-buttons";

export const metadata: Metadata = { title: "Sesiones" };

type SessionRow = { session_id: string; user_id: string; full_name: string; user_agent: string | null; ip: string | null; created_at: string; refreshed_at: string | null; oauth_client?: string | null };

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
        <h1 className="text-2xl font-semibold">Sesiones</h1>
        <p className="text-sm text-fg-soft">Al revocar una sesión, ese dispositivo vuelve a pedir el login en pocos minutos.</p>
      </header>
      {people.map(([uid, name]) => (
        <section key={uid} className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{name}</h2>
            <RevokeButton userId={uid} label="Cerrar todas" confirmText={`¿Cerrar todas las sesiones de ${name}?`} />
          </div>
          <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
            {rows.filter((r) => r.user_id === uid).map((r) => (
              <li key={r.session_id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="flex-1">{r.oauth_client ? `Conector: ${r.oauth_client}` : device(r.user_agent)}</span>
                <span className="text-xs text-fg-soft">{r.ip ?? "IP desconocida"}</span>
                <span className="text-xs text-fg-soft">Último uso {formatDateTime(r.refreshed_at ?? r.created_at)}</span>
                <RevokeButton userId={uid} sessionId={r.session_id} label="Revocar" confirmText="¿Revocar esta sesión?" />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
