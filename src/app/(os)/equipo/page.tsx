import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { SectionTabs } from "@/components/tabs";
import { EQUIPO_TABS, displayName } from "@/modules/equipo/constants";
import { getWorkload, listAreas, listPeople } from "@/modules/equipo/queries";
import { daysAgoTimestamp, timeAgo, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Equipo" };

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-lg bg-muted px-2 py-1.5 text-center">
      <p className={`text-lg font-semibold tabular-nums ${value ? tone ?? "" : ""}`}>{value}</p>
      <p className="text-[11px] text-fg-soft">{label}</p>
    </div>
  );
}

export default async function EquipoPage() {
  const { supabase, userId } = await requireMember();
  const [people, areas, load] = await Promise.all([
    listPeople(supabase), listAreas(supabase), getWorkload(supabase, todayISO(), daysAgoTimestamp(7)),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Equipo</h1>
        <p className="text-sm text-fg-soft">Quién es quién, de qué se ocupa cada uno y cuánta carga tiene hoy.</p>
      </header>
      <SectionTabs tabs={EQUIPO_TABS} active="/equipo" />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {people.map((p) => {
          const w = load.forPerson(p.id);
          const led = areas.filter((a) => a.lead_id === p.id);
          return (
            <Link key={p.id} href={`/equipo/${p.id}`} className="space-y-3 rounded-xl border border-line bg-panel p-4 hover:border-brand">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-brand/15 font-semibold text-brand-ink">
                  {displayName(p).slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="font-medium">{p.full_name}{p.id === userId ? " (vos)" : ""}</p>
                  <p className="truncate text-xs text-fg-soft">{p.title || "Sin rol definido"}{p.last_seen_at ? ` · visto ${timeAgo(p.last_seen_at)}` : ""}</p>
                </div>
              </div>
              {led.length > 0 && <p className="text-xs text-fg-soft">Lidera: {led.map((a) => a.name).join(", ")}</p>}
              <div className="grid grid-cols-4 gap-2">
                <Stat label="Abiertas" value={w.open} />
                <Stat label="Vencidas" value={w.overdue} tone="text-danger" />
                <Stat label="Hechas 7d" value={w.done} tone="text-ok" />
                <Stat label="Oportun." value={w.deals} tone="text-brand-ink" />
              </div>
            </Link>
          );
        })}
      </div>
      {load.unassigned > 0 && (
        <p className="text-sm text-fg-soft">
          Hay <Link href="/tareas?vista=todas" className="text-brand-ink">{load.unassigned} tarea{load.unassigned === 1 ? "" : "s"} sin responsable</Link>.
        </p>
      )}
    </div>
  );
}
