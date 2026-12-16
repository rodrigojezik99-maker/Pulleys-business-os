import type { Metadata } from "next";
import { requireMember } from "@/lib/supabase/server";
import { SectionTabs } from "@/components/tabs";
import { EmptyState } from "@/components/form";
import { EQUIPO_TABS, displayName } from "@/modules/equipo/constants";
import { getWorkload, listAreas, listPeople } from "@/modules/equipo/queries";
import { AreaEditor, AreaForm } from "@/modules/equipo/forms";
import { daysAgoTimestamp, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Áreas" };

export default async function AreasPage() {
  const { supabase } = await requireMember();
  const [areas, people, load] = await Promise.all([listAreas(supabase), listPeople(supabase), getWorkload(supabase, todayISO(), daysAgoTimestamp(7))]);
  const name = (id: string | null) => { const p = people.find((x) => x.id === id); return p ? displayName(p) : "Sin responsable"; };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Equipo</h1>
        <p className="text-sm text-fg-soft">Las áreas ordenan tareas y procesos, y dejan claro quién responde por cada cosa.</p>
      </header>
      <SectionTabs tabs={EQUIPO_TABS} active="/equipo/areas" />

      {areas.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {areas.map((a) => (
            <li key={a.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{a.name}</p>
                {a.description && <p className="text-sm text-fg-soft">{a.description}</p>}
              </div>
              <span className="text-sm text-fg-soft">{name(a.lead_id)}</span>
              <span className="text-sm tabular-nums text-fg-soft">{load.forArea(a.id)} tareas abiertas</span>
              <AreaEditor area={a} team={people} />
            </li>
          ))}
        </ul>
      ) : <EmptyState>Todavía no hay áreas. Creá la primera abajo (por ejemplo: Comercial, Producto, Marketing).</EmptyState>}

      <section className="rounded-xl border border-line bg-panel p-4">
        <h2 className="mb-3 font-semibold">Nueva área</h2>
        <AreaForm team={people} />
      </section>
    </div>
  );
}
