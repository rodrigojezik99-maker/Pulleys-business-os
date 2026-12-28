"use client";
import Link from "next/link";
import { useOptimistic, useState, useTransition, ViewTransition } from "react";
import { Trash2 } from "lucide-react";
import { trashTask, updateTask } from "./actions";
import { Check } from "./check";
import {
  TASK_PRIORITY_LABEL, TASK_STATUSES, TASK_STATUS_LABEL, type Profile, type Task, type TaskStatus,
} from "@/lib/types";
import { formatDate } from "@/lib/dates";

const PRIORITY_STYLE = { baja: "text-fg-soft", media: "text-fg-soft", alta: "text-warn", urgente: "text-danger font-medium" };

export function TaskRow({ task: saved, team, overdue }: { task: Task; team: Profile[]; overdue?: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // El cambio se ve al instante; si no se pudo guardar, vuelve al valor anterior y avisa.
  const [task, patchTask] = useOptimistic(saved, (t: Task, patch: Partial<Task>) => ({ ...t, ...patch }));
  const done = task.status === "hecha";

  const run = (fn: () => Promise<void>, failed: string) => start(async () => {
    setError(null);
    try { await fn(); } catch { setError(failed); }
  });
  const save = (patch: Partial<Pick<Task, "status" | "assignee_id">>) => run(async () => {
    patchTask(patch);
    await updateTask({ id: saved.id, ...patch });
  }, "No se pudo guardar el cambio.");

  return (
    <ViewTransition default="none" exit="row-out" update="row-move">
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm">
      {/* En el celular el título ocupa todo el primer renglón. */}
      <div className="flex w-full items-center gap-3 md:w-auto md:flex-1">
        <Check checked={done} label={`Marcar como hecha: ${task.title}`} onChange={() => save({ status: done ? "pendiente" : "hecha" })} />
        <Link href={`/tareas/${task.id}`} className="min-w-0 flex-1 hover:text-brand-ink"><span className="strike" data-done={done || undefined}>{task.title}</span></Link>
      </div>
      <div className="-mt-1 flex w-full items-center gap-3 pl-9 md:mt-0 md:w-auto md:pl-0">
        <span className={`text-xs ${PRIORITY_STYLE[task.priority]}`}>{TASK_PRIORITY_LABEL[task.priority]}</span>
        {task.due_date && (
          <span className={`text-xs ${overdue ? "font-medium text-danger" : "text-fg-soft"}`}>{formatDate(task.due_date)}</span>
        )}
      </div>
      <div className="flex w-full items-center gap-2 pl-9 md:w-auto md:gap-3 md:pl-0">
        <select value={task.assignee_id ?? ""} aria-label="Responsable"
          onChange={(e) => save({ assignee_id: e.target.value || null })}
          className="min-w-0 flex-1 rounded-md border border-line bg-bg px-2 py-1 text-xs md:flex-none">
          <option value="">Sin responsable</option>
          {team.map((p) => <option key={p.id} value={p.id}>{p.short_name || p.full_name}</option>)}
        </select>
        <select value={task.status} aria-label="Estado"
          onChange={(e) => save({ status: e.target.value as TaskStatus })}
          className="min-w-0 flex-1 rounded-md border border-line bg-bg px-2 py-1 text-xs md:flex-none">
          {TASK_STATUSES.map((s) => <option key={s} value={s}>{TASK_STATUS_LABEL[s]}</option>)}
        </select>
        <button aria-label="Eliminar" title="Eliminar" disabled={pending}
          onClick={() => { if (confirm(`¿Eliminar «${task.title}»? Queda 30 días en la papelera.`)) run(() => trashTask(task.id), "No se pudo eliminar la tarea."); }}
          className="rounded-md p-1 text-fg-soft hover:text-danger disabled:opacity-60">
          <Trash2 className="size-4" />
        </button>
      </div>
      {error && <p role="alert" className="w-full text-xs text-danger">{error}</p>}
    </li>
    </ViewTransition>
  );
}
