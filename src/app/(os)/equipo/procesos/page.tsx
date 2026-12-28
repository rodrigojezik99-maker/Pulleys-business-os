import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { SectionTabs } from "@/components/tabs";
import { Hero, PageHead, darkField } from "@/components/ui";
import { EmptyState, primaryButton } from "@/components/form";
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
    <div className="space-y-5">
      <PageHead title="Equipo" tabs={<SectionTabs tabs={EQUIPO_TABS} active="/equipo/procesos" />}
        action={<Link href="/equipo/procesos/nuevo" className={`${primaryButton} inline-flex items-center gap-1.5`}><Plus className="size-4" />Nuevo proceso</Link>} />

      <Hero lead="¿Cómo hacemos las cosas?">
        <form className="mt-5 flex flex-wrap gap-2">
          <label className="relative min-w-0 flex-1 basis-60"><Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-white/60" />
            <input type="search" name="q" defaultValue={q} aria-label="Buscar en procesos" placeholder="Buscar un proceso" className={`${darkField} !pl-12`} /></label>
          {areas.length > 0 && <select name="area" defaultValue={area} aria-label="Área" className={`${darkField} !w-auto [&>option]:text-fg`}><option value="">Todas las áreas</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}
          <button className="rounded-full bg-brand px-6 py-3 font-semibold text-brand-fg">Buscar</button>
        </form>
      </Hero>

      {processes.length ? (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {processes.map((p) => (
            <li key={p.id}>
              <Link href={`/equipo/procesos/${p.id}`} className="tap group flex h-full flex-col gap-3 rounded-3xl border border-line bg-panel p-5 hover:border-brand-ink">
                <span className="flex items-start justify-between gap-3"><span className="text-lg font-semibold leading-snug group-hover:text-brand-ink">{p.title}</span>
                  <span className={`shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium ${PROCESS_STATUS_STYLE[p.status]}`}>{PROCESS_STATUS_LABEL[p.status]}</span></span>
                {p.summary && <span className="text-fg-soft">{p.summary}</span>}
                <span className="mt-auto text-sm text-fg-soft">{[areaName(p.area_id), person(p.owner_id), p.reviewed_at ? `revisado ${formatDate(p.reviewed_at)}` : null].filter(Boolean).join(" · ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <EmptyState>{q || area ? "No hay procesos con ese filtro." : "Todavía no hay procesos escritos. Empezá por el que más les preguntan."}</EmptyState>}

      <PromptsPanel prompts={prompts} people={people.map((p) => ({ id: p.id, name: displayName(p) }))} userId={userId} />
    </div>
  );
}
