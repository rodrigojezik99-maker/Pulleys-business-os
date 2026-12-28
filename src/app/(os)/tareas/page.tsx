import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/supabase/server";
import { listOpenTasks, listTeam } from "@/modules/tareas/queries";
import { TaskBoard } from "@/modules/tareas/board";
import { TaskForm } from "@/modules/tareas/task-form";
import { TaskRow } from "@/modules/tareas/task-row";
import { TaskWeek } from "@/modules/tareas/week";
import { SectionTabs } from "@/components/tabs";
import { Avatar, Hero, PageHead } from "@/components/ui";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Tareas" };

const VIEWS = [
  { key: "mias", label: "Mías" },
  { key: "todas", label: "Todas" },
  { key: "persona", label: "Por persona" },
  { key: "tablero", label: "Tablero" },
] as const;
type View = (typeof VIEWS)[number]["key"];

export default async function TareasPage({ searchParams }: PageProps<"/tareas">) {
  const { supabase, userId } = await requireMember();
  const params = await searchParams;
  // Enlaces viejos de notificaciones (/tareas?id=…) van a la ficha.
  if (typeof params.id === "string") redirect(`/tareas/${encodeURIComponent(params.id)}`);
  const view: View = VIEWS.some((v) => v.key === params.vista) ? (params.vista as View) : "mias";
  const [team, all] = await Promise.all([listTeam(supabase), listOpenTasks(supabase)]);
  const today = todayISO();
  const mine = all.filter((t) => t.assignee_id === userId);
  const tasks = view === "mias" ? mine : all;
  const now = tasks.filter((t) => t.due_date === today).length;
  const late = tasks.filter((t) => t.due_date && t.due_date < today).length;
  const s = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const who = view === "mias" ? "Tenés" : "Hay";

  return (
    <div className="space-y-5">
      <PageHead title="Tareas" tabs={<SectionTabs active={`/tareas?vista=${view}`} tabs={VIEWS.map((v) => ({ href: `/tareas?vista=${v.key}`, label: v.label }))} />} />

      <Hero
        lead={now + late === 0 ? "Nada urgente por hoy. ¿Qué sigue?" : now === 0 ? `${who} ${s(late, "tarea vencida", "tareas vencidas")}.`
          : `${who} ${s(now, "tarea", "tareas")} para hoy${late ? ` y ${s(late, "vencida", "vencidas")}` : ""}.`}>
        <TaskForm team={team} defaultAssignee={userId} today={today} />
      </Hero>

      {(view === "mias" || view === "todas") && (
        <TaskWeek key={view} tasks={tasks} team={team} today={today} empty={view === "mias" ? "No tenés tareas abiertas. Escribí la primera arriba." : "El equipo no tiene tareas abiertas."} />
      )}

      {view === "persona" && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {[...team.map((p) => ({ id: p.id as string | null, label: p.short_name || p.full_name })), { id: null, label: null }].map((g) => {
            const list = all.filter((t) => t.assignee_id === g.id);
            if (!g.id && !list.length) return null;
            return (
              <section key={g.id ?? "none"} className="overflow-clip rounded-3xl border border-line bg-panel">
                <h2 className="flex items-center gap-3 p-4 text-lg font-semibold">
                  <Avatar name={g.label} />{g.label ?? "Sin responsable"}<span className="ml-auto text-sm font-normal text-fg-soft">{s(list.length, "abierta", "abiertas")}</span>
                </h2>
                {list.length > 0 && <ul className="divide-y divide-line border-t border-line">{list.map((t) => <TaskRow key={t.id} task={t} team={team} today={today} />)}</ul>}
              </section>
            );
          })}
        </div>
      )}

      {view === "tablero" && <TaskBoard tasks={all} team={team} today={today} />}
    </div>
  );
}
