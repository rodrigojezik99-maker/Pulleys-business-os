"use client";
import Link from "next/link";
import { useOptimistic, useState, useTransition, ViewTransition } from "react";
import { ChevronDown, Flame, Trash2 } from "lucide-react";
import { toast, toastError } from "@/components/toast";
import { Avatar, chip, ghost } from "@/components/ui";
import { addDaysISO, dayLabel } from "@/lib/dates";
import { TASK_PRIORITY_LABEL, TASK_STATUSES, TASK_STATUS_LABEL, type Profile, type Task } from "@/lib/types";
import { trashTask, updateTask } from "./actions";
import { Check } from "./check";

const ACTIVE = TASK_STATUSES.filter((s) => s !== "hecha");

/** Una tarea: se tilda de un toque y se abre para moverla de día, de persona o de estado. */
export function TaskRow({ task: saved, team, today }: { task: Task; team: Profile[]; today: string }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  // El cambio se ve al instante; si no se pudo guardar, vuelve al valor anterior y avisa.
  const [task, patchTask] = useOptimistic(saved, (t: Task, patch: Partial<Task>) => ({ ...t, ...patch }));
  const done = task.status === "hecha";
  const late = !!task.due_date && task.due_date < today;
  const person = (id: string | null) => { const p = team.find((x) => x.id === id); return p ? p.short_name || p.full_name : null; };

  const save = (patch: Partial<Pick<Task, "status" | "assignee_id" | "due_date">>, text: string) => start(async () => {
    patchTask(patch);
    const before = Object.fromEntries(Object.keys(patch).map((k) => [k, saved[k as keyof Task]]));
    try {
      await updateTask({ id: saved.id, ...patch });
      toast(text, () => updateTask({ id: saved.id, ...before }));
    } catch { toastError(); }
  });
  const trash = () => {
    if (!confirm(`¿Eliminar «${task.title}»? Queda 30 días en la papelera.`)) return;
    start(async () => { try { await trashTask(task.id); toast("Tarea eliminada"); } catch { toastError("No se pudo eliminar la tarea."); } });
  };

  const meta = [
    task.status !== "pendiente" && !done && TASK_STATUS_LABEL[task.status],
    task.priority === "alta" && `Prioridad ${TASK_PRIORITY_LABEL.alta.toLowerCase()}`,
  ].filter(Boolean);

  return (
    <ViewTransition default="none" exit="row-out" update="row-move">
      <li className="px-4 py-1.5">
        <div className="flex min-h-12 items-center gap-3">
          <Check checked={done} label={`Marcar como hecha: ${task.title}`} onChange={() => save({ status: done ? "pendiente" : "hecha" }, done ? "Tarea abierta de nuevo" : "Tarea hecha")} />
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="group flex min-w-0 flex-1 items-center gap-3 self-stretch text-left active:!scale-100">
            <span className="min-w-0 flex-1">
              <span className="strike font-medium" data-done={done || undefined}>{task.title}</span>
              {(late || meta.length > 0) && (
                <span className="block text-sm text-fg-soft">
                  {late && <span className="text-danger">Venció: {dayLabel(task.due_date!, today).toLowerCase()}</span>}{late && meta.length > 0 && " · "}{meta.join(" · ")}
                </span>
              )}
            </span>
            {task.priority === "urgente" && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-danger/10 px-2.5 py-1 text-xs font-semibold text-danger"><Flame className="size-3.5" />Urgente</span>}
            {!late && task.due_date && task.due_date !== today && <span className="hidden shrink-0 text-sm text-fg-soft sm:block">{dayLabel(task.due_date, today)}</span>}
            <Avatar name={person(task.assignee_id)} className="size-8 text-xs" />
            <ChevronDown className={`size-5 shrink-0 text-fg-soft transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
          </button>
        </div>
        {open && (
          <div className="rise space-y-3 pb-3 pl-9 pt-1">
            <Options label="Pasar a">
              {[{ v: today, l: "Hoy" }, { v: addDaysISO(today, 1), l: "Mañana" }, { v: addDaysISO(today, 7), l: "En una semana" }].map((d) => (
                <button key={d.l} type="button" disabled={pending} data-on={task.due_date === d.v || undefined} className={chip}
                  onClick={() => save({ due_date: d.v }, `Pasó a ${dayLabel(d.v, today).toLowerCase()}`)}>{d.l}</button>
              ))}
              <input type="date" aria-label="Elegir fecha" defaultValue={task.due_date ?? ""} key={task.due_date} disabled={pending}
                onBlur={(e) => { const v = e.target.value; if (/^20\d\d-/.test(v) && v !== task.due_date) save({ due_date: v }, `Pasó a ${dayLabel(v, today).toLowerCase()}`); }}
                className="rounded-full bg-muted px-3.5 py-2 text-sm text-fg-soft" />
            </Options>
            <Options label="La hace">
              {team.map((p) => (
                <button key={p.id} type="button" disabled={pending} data-on={task.assignee_id === p.id || undefined} className={chip}
                  onClick={() => save({ assignee_id: p.id }, `Ahora la hace ${person(p.id)}`)}>{person(p.id)}</button>
              ))}
            </Options>
            <Options label="Estado">
              {ACTIVE.map((s) => (
                <button key={s} type="button" disabled={pending} data-on={task.status === s || undefined} className={chip}
                  onClick={() => save({ status: s }, `Estado: ${TASK_STATUS_LABEL[s].toLowerCase()}`)}>{TASK_STATUS_LABEL[s]}</button>
              ))}
            </Options>
            <div className="-ml-3 flex flex-wrap items-center">
              <Link href={`/tareas/${task.id}`} className={`${ghost} font-medium !text-brand-ink`}>Abrir detalle y comentarios</Link>
              <button type="button" disabled={pending} onClick={trash} className={`${ghost} hover:!text-danger`}><Trash2 className="size-4" />Eliminar</button>
            </div>
          </div>
        )}
      </li>
    </ViewTransition>
  );
}

function Options({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-3" role="group" aria-label={label}>
      <span className="w-16 shrink-0 text-sm text-fg-soft">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
