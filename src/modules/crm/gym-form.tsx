"use client";
import { useActionState } from "react";
import { createProspect, updateGym, type FormState } from "./actions";
import { GROUPS, type Gym, type Lookup } from "./constants";
import type { Profile } from "@/lib/types";
import { Field, field } from "./ui";

export function GymForm({ gym, sources, team, defaultOwner, tags }: { gym?: Gym; sources: Lookup[]; team: Profile[]; defaultOwner: string; tags?: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(gym ? updateGym : createProspect, {});
  if (!gym) return <QuickProspectForm sources={sources} team={team} defaultOwner={defaultOwner} />;
  return (
    <form action={action} className="space-y-6">
      {gym && <input type="hidden" name="id" value={gym.id} />}
      <section className="grid gap-4 rounded-xl border border-line bg-panel p-4 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Gimnasio</h2>
        <Field label="Nombre del gimnasio *" className="sm:col-span-2"><input name="name" required defaultValue={gym?.name} className={field} /></Field>
        <Field label="Ciudad / zona"><input name="city" defaultValue={gym?.city ?? ""} className={field} /></Field>
        <Field label="Dirección"><input name="address" defaultValue={gym?.address ?? ""} className={field} /></Field>
        <Field label="Instagram"><input name="instagram" placeholder="@gimnasio" defaultValue={gym?.instagram ?? ""} className={field} /></Field>
        <Field label="Sitio web"><input name="website" type="url" placeholder="https://" defaultValue={gym?.website ?? ""} className={field} /></Field>
        <Field label="Socios estimados"><input name="estimated_members" type="number" min={0} inputMode="numeric" defaultValue={gym?.estimated_members ?? ""} className={field} /></Field>
        <Field label="Sistema actual"><input name="current_system" placeholder="Planilla, otro software…" defaultValue={gym?.current_system ?? ""} className={field} /></Field>
        <Field label="Cómo llegó">
          <select name="source_id" defaultValue={gym?.source_id ?? ""} className={field}>
            <option value="">Sin definir</option>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Responsable">
          <select name="owner_id" defaultValue={gym?.owner_id ?? defaultOwner} className={field}>
            {team.map((p) => <option key={p.id} value={p.id}>{p.short_name || p.full_name}</option>)}
          </select>
        </Field>
        <Field label="Fecha del primer contacto"><input name="entered_on" type="date" defaultValue={gym?.entered_on ?? ""} className={field} /></Field>
        <Field label="Qué necesita" className="sm:col-span-2"><textarea name="needs" rows={3} defaultValue={gym?.needs ?? ""} className={field} /></Field>
        <Field label="Etiquetas (separadas por coma)" className="sm:col-span-2"><input name="tags" placeholder="zona norte, crossfit, grande" defaultValue={tags?.join(", ") ?? ""} className={field} /></Field>
        <Field label="Observaciones" className="sm:col-span-2"><textarea name="notes" rows={3} defaultValue={gym?.notes ?? ""} className={field} /></Field>
      </section>

      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      {state.ok && <p className="text-sm text-ok">Guardado.</p>}
      <button disabled={pending} className="rounded-lg bg-brand px-5 py-2 text-sm font-medium text-brand-fg disabled:opacity-60">
        {pending ? "Guardando…" : gym ? "Guardar cambios" : "Crear prospecto"}
      </button>
    </form>
  );
}

/** Alta rápida: lo mínimo para cargar un gimnasio; el resto queda en "Más datos". */
function QuickProspectForm({ sources, team, defaultOwner }: { sources: Lookup[]; team: Profile[]; defaultOwner: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createProspect, {});
  return (
    <form action={action} className="space-y-4">
      <section className="grid gap-4 rounded-xl border border-line bg-panel p-4 sm:grid-cols-2">
        <Field label="Nombre del gimnasio *" className="sm:col-span-2"><input name="name" required autoFocus className={field} /></Field>
        <Field label="Contacto"><input name="contact_name" placeholder="Nombre del dueño o encargado" className={field} /></Field>
        <Field label="Teléfono"><input name="contact_phone" type="tel" className={field} /></Field>
        <Field label="Email"><input name="contact_email" type="email" className={field} /></Field>
        <Field label="Cómo llegó">
          <select name="source_id" defaultValue="" className={field}>
            <option value="">Sin definir</option>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Qué necesita" className="sm:col-span-2"><input name="needs" placeholder="Ej.: cobrar cuotas, controlar accesos…" className={field} /></Field>
        <Field label="Etapa">
          <select name="stage" defaultValue="contactado" className={field}>
            {GROUPS.filter((g) => g.key !== "perdido").map((g) => <option key={g.key} value={g.stage}>{g.label}</option>)}
          </select>
        </Field>
        <Field label="Responsable">
          <select name="owner_id" defaultValue={defaultOwner} className={field}>
            {team.map((p) => <option key={p.id} value={p.id}>{p.short_name || p.full_name}</option>)}
          </select>
        </Field>
        <Field label="Próximo paso"><input name="next_step" maxLength={300} placeholder="Llamar, enviar propuesta…" className={field} /></Field>
        <Field label="Fecha del próximo paso"><input name="next_follow_up" type="date" className={field} /></Field>
        <Field label="Etiquetas (separadas por coma)" className="sm:col-span-2"><input name="tags" placeholder="zona norte, crossfit, grande" className={field} /></Field>
      </section>

      <details className="rounded-xl border border-line bg-panel p-4">
        <summary className="cursor-pointer text-sm font-medium">Más datos (opcional)</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Rol del contacto"><input name="contact_role" placeholder="Dueño, encargado…" className={field} /></Field>
          <Field label="Instagram del gimnasio"><input name="instagram" placeholder="@gimnasio" className={field} /></Field>
          <Field label="Ciudad / zona"><input name="city" className={field} /></Field>
          <Field label="Instagram del contacto"><input name="contact_instagram" className={field} /></Field>
          <Field label="Dirección"><input name="address" className={field} /></Field>
          <Field label="Sitio web"><input name="website" type="url" placeholder="https://" className={field} /></Field>
          <Field label="Socios estimados"><input name="estimated_members" type="number" min={0} inputMode="numeric" className={field} /></Field>
          <Field label="Sistema actual"><input name="current_system" placeholder="Planilla, otro software…" className={field} /></Field>
          <Field label="Fecha del primer contacto"><input name="entered_on" type="date" className={field} /></Field>
          <Field label="Observaciones" className="sm:col-span-2"><textarea name="notes" rows={3} className={field} /></Field>
        </div>
      </details>

      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <button disabled={pending} className="rounded-lg bg-brand px-5 py-2 text-sm font-medium text-brand-fg disabled:opacity-60">
        {pending ? "Guardando…" : "Guardar gimnasio"}
      </button>
    </form>
  );
}
