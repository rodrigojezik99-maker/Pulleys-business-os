"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Field, FormMessage, field, primaryButton } from "@/components/form";
import { saveArea, saveProcess, trashArea, trashProcess, updateProfile, type FormState } from "./actions";
import { PROCESS_STATUSES, PROCESS_STATUS_LABEL, displayName, type Area, type Person, type Process } from "./constants";

export function ProfileForm({ person }: { person: Person }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfile, {});
  return (
    <form action={action} className="grid gap-4 rounded-xl border border-line bg-panel p-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={person.id} />
      <Field label="Nombre completo *"><input name="full_name" required defaultValue={person.full_name} className={field} /></Field>
      <Field label="Cómo lo llamamos"><input name="short_name" defaultValue={person.short_name ?? ""} className={field} /></Field>
      <Field label="Rol / puesto"><input name="title" placeholder="Ej.: Comercial, Producto…" defaultValue={person.title ?? ""} className={field} /></Field>
      <Field label="Teléfono"><input name="phone" type="tel" defaultValue={person.phone ?? ""} className={field} /></Field>
      <Field label="Responsabilidades" className="sm:col-span-2">
        <textarea name="responsibilities" rows={4} placeholder="De qué se ocupa, qué decide, a quién consultar…" defaultValue={person.responsibilities ?? ""} className={field} />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : "Guardar perfil"}</button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function AreaForm({ area, team, onDone }: { area?: Area; team: Person[]; onDone?: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveArea, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.ok) return;
    if (!area) ref.current?.reset();
    onDone?.();
  }, [state, area, onDone]);
  return (
    <form ref={ref} action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr]">
      <input type="hidden" name="id" value={area?.id ?? ""} />
      <Field label="Nombre *"><input name="name" required maxLength={80} defaultValue={area?.name} className={field} /></Field>
      <Field label="Responsable">
        <select name="lead_id" defaultValue={area?.lead_id ?? ""} className={field}>
          <option value="">Sin responsable</option>
          {team.map((p) => <option key={p.id} value={p.id}>{displayName(p)}</option>)}
        </select>
      </Field>
      <Field label="Qué abarca" className="sm:col-span-2"><textarea name="description" rows={2} defaultValue={area?.description ?? ""} className={field} /></Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : area ? "Guardar" : "Crear área"}</button>
        {state.error && <FormMessage state={state} />}
      </div>
    </form>
  );
}

export function AreaEditor({ area, team }: { area: Area; team: Person[] }) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2">
      <button onClick={() => setEditing((v) => !v)} className="rounded-md px-2 py-1 text-xs text-brand-ink">{editing ? "Cerrar" : "Editar"}</button>
      <button aria-label="Eliminar área" disabled={pending}
        onClick={() => { if (confirm(`¿Eliminar el área «${area.name}»? Las tareas y procesos quedan sin área.`)) start(() => trashArea(area.id)); }}
        className="rounded-md p-1 text-fg-soft hover:text-danger"><Trash2 className="size-4" /></button>
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setEditing(false)}>
          <div className="w-full max-w-lg rounded-xl border border-line bg-panel-solid p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-3 font-semibold">Editar área</h3>
            <AreaForm area={area} team={team} onDone={() => setEditing(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

export function ProcessForm({ process, areas, team, defaultOwner }: { process?: Process; areas: Area[]; team: Person[]; defaultOwner: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProcess, {});
  return (
    <form action={action} className="space-y-4 rounded-xl border border-line bg-panel p-4">
      <input type="hidden" name="id" value={process?.id ?? ""} />
      <Field label="Título *"><input name="title" required maxLength={160} placeholder="Ej.: Cómo hacemos una demo" defaultValue={process?.title} className={field} /></Field>
      <Field label="Resumen"><input name="summary" maxLength={500} placeholder="Para qué sirve, en una línea" defaultValue={process?.summary ?? ""} className={field} /></Field>
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Estado">
          <select name="status" defaultValue={process?.status ?? "borrador"} className={field}>
            {PROCESS_STATUSES.map((s) => <option key={s} value={s}>{PROCESS_STATUS_LABEL[s]}</option>)}
          </select>
        </Field>
        <Field label="Área">
          <select name="area_id" defaultValue={process?.area_id ?? ""} className={field}>
            <option value="">Sin área</option>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        <Field label="Responsable">
          <select name="owner_id" defaultValue={process?.owner_id ?? defaultOwner} className={field}>
            <option value="">Sin responsable</option>
            {team.map((p) => <option key={p.id} value={p.id}>{displayName(p)}</option>)}
          </select>
        </Field>
        <Field label="Última revisión"><input name="reviewed_at" type="date" defaultValue={process?.reviewed_at ?? ""} className={field} /></Field>
      </div>
      <Field label="Pasos y detalle">
        <textarea name="body" rows={14} maxLength={50000} defaultValue={process?.body ?? ""}
          placeholder={"1. …\n2. …\n\nHerramientas:\nErrores comunes:"} className={`${field} font-mono text-[13px] leading-relaxed`} />
      </Field>
      <div className="flex items-center gap-3">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : process ? "Guardar cambios" : "Crear proceso"}</button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function TrashProcessButton({ id, title }: { id: string; title: string }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} onClick={() => { if (confirm(`¿Eliminar «${title}»? Queda 30 días en la papelera.`)) start(() => trashProcess(id)); }}
      className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-fg-soft hover:text-danger">
      <Trash2 className="size-4" /> Eliminar
    </button>
  );
}
