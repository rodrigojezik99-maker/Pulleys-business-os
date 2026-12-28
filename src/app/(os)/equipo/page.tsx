import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Avatar, Hero, PageHead } from "@/components/ui";
import { requireMember } from "@/lib/supabase/server";
import { SectionTabs } from "@/components/tabs";
import { EQUIPO_TABS, displayName } from "@/modules/equipo/constants";
import { getWorkload, listAreas, listPeople } from "@/modules/equipo/queries";
import { daysAgoTimestamp, timeAgo, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Equipo" };

export default async function EquipoPage() {
  const { supabase, userId } = await requireMember();
  const [people, areas, load] = await Promise.all([
    listPeople(supabase), listAreas(supabase), getWorkload(supabase, todayISO(), daysAgoTimestamp(7)),
  ]);

  const rows = people.map((p) => ({ p, w: load.forPerson(p.id), led: areas.filter((a) => a.lead_id === p.id) }));
  const done = rows.reduce((n, r) => n + r.w.done, 0);
  const open = rows.reduce((n, r) => n + r.w.open, 0);
  const top = Math.max(1, ...rows.map((r) => r.w.done + r.w.open));

  return (
    <div className="space-y-5">
      <PageHead title="Equipo" tabs={<SectionTabs tabs={EQUIPO_TABS} active="/equipo" />} />

      <Hero lead={done ? `${done} ${done === 1 ? "tarea terminada" : "tareas terminadas"} en 7 días.` : "Todavía no hay tareas terminadas esta semana."}
        note={open ? `Quedan ${open} abiertas entre todos.` : "No queda ninguna abierta."}>
        <ul className="mt-6 space-y-3">
          {rows.map(({ p, w }) => (
            <li key={p.id}>
              <Link href={`/equipo/${p.id}`} className="tap group flex items-center gap-3" aria-label={`${displayName(p)}: ${w.done} hechas y ${w.open} abiertas`}>
                <span className="w-16 shrink-0 truncate font-medium group-hover:text-brand md:w-24">{displayName(p)}</span>
                <span className="flex h-9 min-w-0 flex-1">
                  <span className="grow-x flex h-full gap-1" style={{ width: `${((w.done + w.open) / top) * 100}%` }}>
                    {w.done > 0 && <span className="flex items-center rounded-full bg-brand px-3.5 font-semibold text-brand-fg" style={{ flex: w.done }}>{w.done}</span>}
                    {w.open > 0 && <span className="flex items-center rounded-full bg-white/20 px-3.5 font-semibold" style={{ flex: w.open }}>{w.open}</span>}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-white/75">En verde lo hecho, en gris lo que falta.</p>
      </Hero>

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map(({ p, w, led }) => (
          <li key={p.id}>
            <Link href={`/equipo/${p.id}`} className="tap group flex h-full flex-col gap-4 rounded-3xl border border-line bg-panel p-5 hover:border-brand-ink">
              <span className="flex items-center gap-4">
                <Avatar name={displayName(p)} className="size-14 text-xl transition-[rotate] duration-500 [transition-timing-function:var(--spring)] group-hover:rotate-[-12deg]" />
                <span className="min-w-0"><span className="block truncate text-lg font-semibold">{p.full_name}{p.id === userId ? " (vos)" : ""}</span><span className="block truncate text-fg-soft">{p.title || "Sin rol definido"}</span></span>
              </span>
              <span className="text-fg-soft">
                {w.open ? `${w.open} ${w.open === 1 ? "tarea abierta" : "tareas abiertas"}` : "Sin tareas abiertas"}
                {w.overdue > 0 && <span className="text-danger">, {w.overdue} {w.overdue === 1 ? "vencida" : "vencidas"}</span>}
                {w.deals > 0 && ` y ${w.deals} ${w.deals === 1 ? "venta" : "ventas"} en curso`}.
                {led.length > 0 && ` Lidera ${led.map((a) => a.name).join(", ")}.`}
              </span>
              {p.last_seen_at && <span className="mt-auto text-sm text-fg-soft">Entró {timeAgo(p.last_seen_at)}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {load.unassigned > 0 && (
        <Link href="/tareas?vista=persona" className="tap flex items-center justify-between gap-3 rounded-3xl border border-line bg-panel p-5 font-medium hover:border-brand-ink">
          {load.unassigned === 1 ? "Hay una tarea sin responsable" : `Hay ${load.unassigned} tareas sin responsable`}<ArrowRight className="size-5 text-brand-ink" />
        </Link>
      )}
    </div>
  );
}
