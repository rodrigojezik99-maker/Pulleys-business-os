"use client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Field, FormMessage, field, primaryButton } from "@/components/form";
import { addTaskComment, saveTaskDetails, trashComment, trashTask, type FormState } from "./actions";
import { TASK_PRIORITIES, TASK_PRIORITY_LABEL, TASK_STATUSES, TASK_STATUS_LABEL, type Profile, type Task } from "@/lib/types";

export function TaskDetailForm({ task, team, areas }: { task: Task; team: Profile[]; areas: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveTaskDetails, {});
  return (
    <form action={action} className="space-y-4 rounded-3xl border border-line bg-panel p-4">
      <input type="hidden" name="id" value={task.id} />
      <Field label="Título *"><input name="title" required maxLength={200} defaultValue={task.title} className={field} /></Field>
      <Field label="Descripción">
        <textarea name="description" rows={5} maxLength={10000} defaultValue={task.description ?? ""} placeholder="Contexto, criterios de “hecho”, links…" className={field} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Estado">
          <select name="status" defaultValue={task.status} className={field}>
            {TASK_STATUSES.map((s) => <option key={s} value={s}>{TASK_STATUS_LABEL[s]}</option>)}
          </select>
        </Field>
        <Field label="Responsable">
          <select name="assignee_id" defaultValue={task.assignee_id ?? ""} className={field}>
            <option value="">Sin responsable</option>
            {team.map((p) => <option key={p.id} value={p.id}>{p.short_name || p.full_name}</option>)}
          </select>
        </Field>
        <Field label="Prioridad">
          <select name="priority" defaultValue={task.priority} className={field}>
            {TASK_PRIORITIES.map((p) => <option key={p} value={p}>{TASK_PRIORITY_LABEL[p]}</option>)}
          </select>
        </Field>
        <Field label="Vence"><input name="due_date" type="date" defaultValue={task.due_date ?? ""} className={field} /></Field>
        <Field label="Área">
          <select name="area_id" defaultValue={task.area_id ?? ""} className={field}>
            <option value="">Sin área</option>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
      </div>
      <div className="flex items-center gap-3">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : "Guardar cambios"}</button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function CommentForm({ taskId }: { taskId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addTaskComment, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="task_id" value={taskId} />
      <textarea name="body" rows={3} required maxLength={10000} placeholder="Escribí un comentario… (le llega aviso al responsable)" className={field} />
      <div className="flex items-center gap-3">
        <button disabled={pending} className={primaryButton}>{pending ? "Enviando…" : "Comentar"}</button>
        {state.error && <FormMessage state={state} />}
      </div>
    </form>
  );
}

export function TrashCommentButton({ id, taskId }: { id: string; taskId: string }) {
  const [pending, start] = useTransition();
  return (
    <button aria-label="Borrar comentario" disabled={pending}
      onClick={() => { if (confirm("¿Borrar este comentario?")) start(() => trashComment(id, taskId)); }}
      className="rounded-md p-1 text-fg-soft hover:text-danger"><Trash2 className="size-4" /></button>
  );
}

export function TrashTaskButton({ id, title }: { id: string; title: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button disabled={pending}
      onClick={() => { if (confirm(`¿Eliminar «${title}»? Queda 30 días en la papelera.`)) start(async () => { await trashTask(id); router.push("/tareas"); }); }}
      className="flex items-center gap-1 rounded-full px-3 py-2 text-sm text-fg-soft hover:text-danger">
      <Trash2 className="size-4" /> Eliminar
    </button>
  );
}
