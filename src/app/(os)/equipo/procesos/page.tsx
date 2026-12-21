import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { SectionTabs } from "@/components/tabs";
import { EmptyState, field } from "@/components/form";
import { EQUIPO_TABS, PROCESS_STATUS_LABEL, PROCESS_STATUS_STYLE, displayName } from "@/modules/equipo/constants";
import { listAreas, listPeople, listProcesses } from "@/modules/equipo/queries";
import { formatDate } from "@/lib/dates";
import { listPrompts } from "@/modules/prompts/queries";
import { PromptsPanel } from "@/modules/prompts/forms";

export const metadata: Metadata = { title: "Procesos" };

export default async function ProcesosPage({ searchParams }: PageProps<"/equipo/procesos">) {
  const { supabase, userId } = await requireMember();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const area = typeof sp.area === "string" ? sp.area : "";
  const [areas, people, prompts] = await Promise.all([listAreas(supabase), listPeople(supabase), listPrompts(supabase)]);
  const processes = await listProcesses(supabase, { q: q || undefined, areaId: areas.some((a) => a.id === area) ? area : undefined });
  const areaName = (id: string | null) => areas.find((a) => a.id === id)?.name;
  const person = (id: string | null) => { const p = people.find((x) => x.id === id); return p ? displayName(p) : null; };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Equipo</h1>
        <p className="text-sm text-fg-soft">La biblioteca de “cómo hacemos las cosas” en Pulleys.</p>
      </header>
      <SectionTabs tabs={EQUIPO_TABS} active="/equipo/procesos"
        action={<Link href="/equipo/procesos/nuevo" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg">+ Nuevo proceso</Link>} />

      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar en procesos…" className={`${field} max-w-xs`} />
        <select name="area" defaultValue={area} className={`${field} max-w-[12rem]`}>
          <option value="">Todas las áreas</option>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <button className="rounded-lg border border-line px-3 py-2 text-sm">Filtrar</button>
      </form>

      {processes.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {processes.map((p) => (
            <li key={p.id}>
              <Link href={`/equipo/procesos/${p.id}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 hover:bg-muted">
                <span className="font-medium">{p.title}</span>
                <span className={`text-xs ${PROCESS_STATUS_STYLE[p.status]}`}>{PROCESS_STATUS_LABEL[p.status]}</span>
                <span className="flex-1 text-sm text-fg-soft">{p.summary}</span>
                <span className="text-xs text-fg-soft">
                  {[areaName(p.area_id), person(p.owner_id), p.reviewed_at ? `revisado ${formatDate(p.reviewed_at)}` : null].filter(Boolean).join(" · ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <EmptyState>{q || area ? "No hay procesos con ese filtro." : "Todavía no hay procesos documentados."}</EmptyState>}

      <PromptsPanel prompts={prompts} people={people.map((p) => ({ id: p.id, name: displayName(p) }))} userId={userId} />
    </div>
  );
}
