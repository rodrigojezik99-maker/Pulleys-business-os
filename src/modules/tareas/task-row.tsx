"use client";
import Link from "next/link";
import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { trashTask, updateTask } from "./actions";
import {
  TASK_PRIORITY_LABEL, TASK_STATUSES, TASK_STATUS_LABEL, type Profile, type Task, type TaskStatus,
} from "@/lib/types";
import { formatDate } from "@/lib/dates";

const PRIORITY_STYLE = { baja: "text-fg-soft", media: "text-fg-soft", alta: "text-warn", urgente: "text-danger font-medium" };

export function TaskRow({ task, team, overdue }: { task: Task; team: Profile[]; overdue?: boolean }) {
  const [pending, start] = useTransition();
  const done = task.status === "hecha";

  return (
    <li className={`flex flex-wrap items-center gap-3 px-4 py-3 text-sm ${pending ? "opacity-60" : ""}`}>
      <input type="checkbox" checked={done} aria-label="Marcar como hecha"
        onChange={() => start(() => updateTask({ id: task.id, status: done ? "pendiente" : "hecha" }))}
        className="size-4 accent-[var(--brand)]" />
      <Link href={`/tareas/${task.id}`} className={`min-w-0 flex-1 hover:text-brand-ink ${done ? "text-fg-soft line-through" : ""}`}>{task.title}</Link>
      <span className={`text-xs ${PRIORITY_STYLE[task.priority]}`}>{TASK_PRIORITY_LABEL[task.priority]}</span>
      {task.due_date && (
        <span className={`text-xs ${overdue ? "font-medium text-danger" : "text-fg-soft"}`}>{formatDate(task.due_date)}</span>
      )}
      <select value={task.assignee_id ?? ""} aria-label="Responsable"
        onChange={(e) => start(() => updateTask({ id: task.id, assignee_id: e.target.value }))}
        className="rounded-md border border-line bg-bg px-2 py-1 text-xs">
        <option value="">Sin responsable</option>
        {team.map((p) => <option key={p.id} value={p.id}>{p.short_name || p.full_name}</option>)}
      </select>
      <select value={task.status} aria-label="Estado"
        onChange={(e) => start(() => updateTask({ id: task.id, status: e.target.value as TaskStatus }))}
        className="rounded-md border border-line bg-bg px-2 py-1 text-xs">
        {TASK_STATUSES.map((s) => <option key={s} value={s}>{TASK_STATUS_LABEL[s]}</option>)}
      </select>
      <button aria-label="Eliminar" title="Eliminar"
        onClick={() => { if (confirm(`¿Eliminar «${task.title}»? Queda 30 días en la papelera.`)) start(() => trashTask(task.id)); }}
        className="rounded-md p-1 text-fg-soft hover:text-danger">
        <Trash2 className="size-4" />
      </button>
    </li>
  );
}
