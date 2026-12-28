import type { Metadata } from "next";
import { requireMember } from "@/lib/supabase/server";
import { SectionTabs } from "@/components/tabs";
import { Avatar, Hero, PageHead } from "@/components/ui";
import { EQUIPO_TABS, displayName } from "@/modules/equipo/constants";
import { getWorkload, listAreas, listPeople } from "@/modules/equipo/queries";
import { AreaEditor, NewAreaButton } from "@/modules/equipo/forms";
import { daysAgoTimestamp, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Áreas" };

export default async function AreasPage() {
  const { supabase } = await requireMember();
  const [areas, people, load] = await Promise.all([listAreas(supabase), listPeople(supabase), getWorkload(supabase, todayISO(), daysAgoTimestamp(7))]);
  const name = (id: string | null) => { const p = people.find((x) => x.id === id); return p ? displayName(p) : null; };

  const orphan = areas.filter((a) => !a.lead_id).length;

  return (
    <div className="space-y-5">
      <PageHead title="Equipo" tabs={<SectionTabs tabs={EQUIPO_TABS} active="/equipo/areas" />} action={<NewAreaButton team={people} />} />
      <Hero lead={!areas.length ? "¿Quién responde por cada cosa?" : orphan ? `${orphan} ${orphan === 1 ? "área" : "áreas"} sin responsable.` : `${areas.length} ${areas.length === 1 ? "área" : "áreas"}, todas con responsable.`}
        note={areas.length ? undefined : "Creá la primera: Comercial, Producto, Marketing."} />
      {areas.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {areas.map((a) => (
            <li key={a.id} className="flex flex-col gap-4 rounded-3xl border border-line bg-panel p-5">
              <div className="flex-1"><h2 className="text-lg font-semibold">{a.name}</h2>{a.description && <p className="text-fg-soft">{a.description}</p>}</div>
              <div className="flex items-center gap-3"><Avatar name={name(a.lead_id)} /><span className="text-sm">{name(a.lead_id) ?? "Sin responsable"}<span className="block text-fg-soft">{load.forArea(a.id)} tareas abiertas</span></span>
                <span className="ml-auto"><AreaEditor area={a} team={people} /></span></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
