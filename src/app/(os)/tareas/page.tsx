import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/supabase/server";
import { bucketByDue, listOpenTasks, listTeam } from "@/modules/tareas/queries";
import { TaskForm } from "@/modules/tareas/task-form";
import { TaskRow } from "@/modules/tareas/task-row";
import { LinkPending } from "@/components/link-pending";
import { addDaysISO, formatDate, todayISO } from "@/lib/dates";
import { TASK_STATUS_LABEL, type Profile, type Task, type TaskStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Tareas" };

const VIEWS = [
  { key: "mias", label: "Mis tareas" },
  { key: "todas", label: "Todas" },
  { key: "persona", label: "Por persona" },
  { key: "tablero", label: "Tablero" },
] as const;
type View = (typeof VIEWS)[number]["key"];

function Section({ title, tasks, team, overdue, tone }: { title: string; tasks: Task[]; team: Profile[]; overdue?: boolean; tone?: string }) {
  if (!tasks.length) return null;
  return (
    <section>
      <h2 className={`mb-2 text-sm font-semibold ${tone ?? ""}`}>{title} <span className="font-normal text-fg-soft">· {tasks.length}</span></h2>
      <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
        {tasks.map((t) => <TaskRow key={t.id} task={t} team={team} overdue={overdue} />)}
      </ul>
    </section>
  );
}

function ByDue({ tasks, team }: { tasks: Task[]; team: Profile[] }) {
  const today = todayISO();
  const b = bucketByDue(tasks, today, addDaysISO(today, 7));
  if (!tasks.length) return <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-fg-soft">No hay tareas abiertas.</p>;
  return (
    <div className="space-y-6">
      <Section title="Vencidas" tasks={b.vencidas} team={team} overdue tone="text-danger" />
      <Section title="Hoy" tasks={b.hoy} team={team} />
      <Section title="Próximos 7 días" tasks={b.semana} team={team} />
      <Section title="Más adelante" tasks={b.despues} team={team} />
      <Section title="Sin fecha" tasks={b.sinFecha} team={team} />
    </div>
  );
}

export default async function TareasPage({ searchParams }: PageProps<"/tareas">) {
  const { supabase, userId } = await requireMember();
  const params = await searchParams;
  // Enlaces viejos de notificaciones (/tareas?id=…) van a la ficha.
  if (typeof params.id === "string") redirect(`/tareas/${encodeURIComponent(params.id)}`);
  const view: View = VIEWS.some((v) => v.key === params.vista) ? (params.vista as View) : "mias";

  const [team, tasks] = await Promise.all([
    listTeam(supabase),
    listOpenTasks(supabase, view === "mias" ? { assigneeId: userId } : {}),
  ]);
  const name = (id: string | null) => team.find((p) => p.id === id);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Tareas</h1>
        <p className="text-sm text-fg-soft">Todas las tareas del equipo, de cualquier módulo, en un solo lugar.</p>
      </header>

      <TaskForm team={team} defaultAssignee={userId} />

      <nav className="flex gap-1 rounded-lg bg-muted p-1 text-sm">
        {VIEWS.map((v) => (
          <Link key={v.key} href={`/tareas?vista=${v.key}`}
            className={`flex flex-1 items-center justify-center rounded-md px-2 py-2 text-center md:px-3 md:py-1.5 ${view === v.key ? "bg-panel font-medium shadow-sm" : "text-fg-soft"}`}>
            <LinkPending>{v.label}</LinkPending>
          </Link>
        ))}
      </nav>

      {(view === "mias" || view === "todas") && <ByDue tasks={tasks} team={team} />}

      {view === "persona" && (
        <div className="space-y-8">
          {[...team.map((p) => ({ id: p.id as string | null, label: p.short_name || p.full_name })), { id: null, label: "Sin responsable" }].map((g) => {
            const mine = tasks.filter((t) => t.assignee_id === g.id);
            return (
              <div key={g.id ?? "none"} className="space-y-3">
                <h2 className="text-lg font-semibold">{g.label} <span className="text-sm font-normal text-fg-soft">· {mine.length} abiertas</span></h2>
                <ByDue tasks={mine} team={team} />
              </div>
            );
          })}
        </div>
      )}

      {view === "tablero" && (
        <div className="grid gap-4 overflow-x-auto md:grid-cols-4">
          {(["pendiente", "en_curso", "bloqueada", "en_revision"] as TaskStatus[]).map((s) => {
            const col = tasks.filter((t) => t.status === s);
            return (
              <div key={s} className="min-w-56 rounded-xl bg-muted p-3">
                <h2 className="mb-2 text-sm font-semibold">{TASK_STATUS_LABEL[s]} <span className="font-normal text-fg-soft">· {col.length}</span></h2>
                <ul className="space-y-2">
                  {col.map((t) => (
                    <li key={t.id} className="rounded-lg border border-line bg-panel p-3 text-sm">
                      <Link href={`/tareas/${t.id}`} className="hover:text-brand-ink">{t.title}</Link>
                      <p className="mt-1 text-xs text-fg-soft">
                        {(name(t.assignee_id)?.short_name || name(t.assignee_id)?.full_name) ?? "Sin responsable"}
                        {t.due_date ? ` · vence ${formatDate(t.due_date)}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
