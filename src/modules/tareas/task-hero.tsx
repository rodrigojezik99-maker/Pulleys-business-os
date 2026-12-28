"use client";
import { useOptimistic, useTransition } from "react";
import { toast, toastError } from "@/components/toast";
import { Avatar, darkChip } from "@/components/ui";
import { dayLabel } from "@/lib/dates";
import { TASK_STATUSES, TASK_STATUS_LABEL, type Profile, type Task, type TaskStatus } from "@/lib/types";
import { updateTask } from "./actions";
import { Check } from "./check";

/** Cabecera de una tarea: se tilda o cambia de estado sin pasar por el formulario. */
export function TaskHero({ task, team, today, children }: { task: Task; team: Profile[]; today: string; children: React.ReactNode }) {
  const [, start] = useTransition();
  const [status, setStatus] = useOptimistic(task.status);
  const done = status === "hecha";
  const p = team.find((x) => x.id === task.assignee_id);
  const go = (s: TaskStatus) => start(async () => {
    setStatus(s);
    try { await updateTask({ id: task.id, status: s }); toast(`Estado: ${TASK_STATUS_LABEL[s].toLowerCase()}`, () => updateTask({ id: task.id, status: task.status })); } catch { toastError(); }
  });
  return (
    <section className="overflow-clip rounded-3xl bg-deep p-5 text-white md:p-8">
      <div className="flex items-start gap-4">
        <span className="mt-1.5 md:mt-3"><Check checked={done} label={`Marcar como hecha: ${task.title}`} onChange={() => go(done ? "pendiente" : "hecha")} /></span>
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-2xl font-semibold leading-tight tracking-tight md:text-4xl"><span className="strike" data-done={done || undefined}>{task.title}</span></h1>
          <p className="mt-2 text-sm text-white/75">{children}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {TASK_STATUSES.map((s) => <button key={s} type="button" data-on={status === s || undefined} aria-pressed={status === s} onClick={() => status !== s && go(s)} className={darkChip}>{TASK_STATUS_LABEL[s]}</button>)}
        <span className="flex items-center gap-2 text-sm text-white/75 md:ml-auto">
          <Avatar name={p ? p.short_name || p.full_name : null} className="size-8 border-white/50 bg-white/10 text-xs" />
          {p ? p.short_name || p.full_name : "Sin responsable"}{task.due_date && ` · ${dayLabel(task.due_date, today)}`}
        </span>
      </div>
    </section>
  );
}
