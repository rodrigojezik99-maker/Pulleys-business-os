"use client";
import { useActionState, useEffect, useRef } from "react";
import { createTask, type FormState } from "./actions";
import { TASK_PRIORITIES, TASK_PRIORITY_LABEL, type Profile } from "@/lib/types";

const input = "min-w-0 rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand";

export function TaskForm({ team, defaultAssignee }: { team: Profile[]; defaultAssignee: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createTask, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);

  return (
    <form ref={ref} action={action} className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-panel p-3 md:p-4 md:grid-cols-[1fr_auto_auto_auto_auto]">
      <input name="title" placeholder="Nueva tarea…" required maxLength={200} className={`${input} col-span-2 md:col-span-1`} />
      <select name="assignee_id" defaultValue={defaultAssignee} className={input} aria-label="Responsable">
        <option value="">Sin responsable</option>
        {team.map((p) => <option key={p.id} value={p.id}>{p.short_name || p.full_name}</option>)}
      </select>
      <select name="priority" defaultValue="media" className={input} aria-label="Prioridad">
        {TASK_PRIORITIES.map((p) => <option key={p} value={p}>{TASK_PRIORITY_LABEL[p]}</option>)}
      </select>
      <input name="due_date" type="date" className={input} aria-label="Vence" />
      <button disabled={pending} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg disabled:opacity-60">
        {pending ? "Creando…" : "Crear"}
      </button>
      {state.error && <p className="text-sm col-span-2 text-danger md:col-span-5">{state.error}</p>}
    </form>
  );
}
