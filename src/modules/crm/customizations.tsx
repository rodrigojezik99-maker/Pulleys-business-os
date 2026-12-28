"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { addCustomization, trashCustomization, updateCustomization, type FormState } from "./actions";
import { CUSTOM_KINDS, CUSTOM_KIND_LABEL, type Customization } from "./constants";
import { Field, field } from "./ui";
import { formatDate, todayISO } from "@/lib/dates";

/** Alta de una personalización: qué se le cambió a este gimnasio. */
export function CustomizationForm({ gymId }: { gymId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addCustomization, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="gym_id" value={gymId} />
      <Field label="Qué se cambió">
        <select name="kind" defaultValue="precio" className={field}>
          {CUSTOM_KINDS.map((k) => <option key={k} value={k}>{CUSTOM_KIND_LABEL[k]}</option>)}
        </select>
      </Field>
      <Field label="Desde"><input name="effective_on" type="date" required defaultValue={todayISO()} className={field} /></Field>
      <div className="hidden sm:block" />
      <Field label="Detalle *" className="sm:col-span-3">
        <textarea name="detail" rows={2} required maxLength={2000}
          placeholder="Ej.: Abono a $45.000 en vez de $60.000 por 6 meses; sin costo de implementación" className={field} />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-3">
        <button disabled={pending} className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-brand-fg disabled:opacity-60">{pending ? "Guardando…" : "Registrar"}</button>
        {state.error && <p className="text-sm text-danger">{state.error}</p>}
        {state.ok && <p className="text-sm text-ok">Registrada ✓ Podés cargar otra.</p>}
      </div>
    </form>
  );
}

/** Una personalización en la ficha, con lápiz para corregirla o borrarla. */
export function CustomizationEntry({ item }: { item: Customization }) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<void>) => { setError(null); start(async () => { try { await fn(); setEditing(false); } catch (e) { setError((e as Error).message); } }); };

  if (!editing) {
    return (
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-fg-soft"><span className="font-medium text-brand-ink">{CUSTOM_KIND_LABEL[item.kind]}</span> · desde el {formatDate(item.effective_on)}</p>
          <p className="whitespace-pre-wrap">{item.detail}</p>
        </div>
        <button type="button" aria-label="Editar" title="Editar o borrar" onClick={() => setEditing(true)}
          className="mt-0.5 shrink-0 text-fg-soft opacity-60 hover:text-brand-ink hover:opacity-100"><Pencil className="size-4" /></button>
      </div>
    );
  }
  return (
    <form className="space-y-2 rounded-lg border border-brand/40 p-3" action={(fd) => run(() => updateCustomization({
      id: item.id, gymId: item.gym_id, kind: String(fd.get("kind")), detail: String(fd.get("detail")), effective_on: String(fd.get("effective_on")),
    }))}>
      <div className="flex gap-2">
        <select name="kind" defaultValue={item.kind} className={field}>
          {CUSTOM_KINDS.map((k) => <option key={k} value={k}>{CUSTOM_KIND_LABEL[k]}</option>)}
        </select>
        <input name="effective_on" type="date" required defaultValue={item.effective_on} className={field} />
      </div>
      <textarea name="detail" rows={2} required maxLength={2000} defaultValue={item.detail} className={field} />
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={pending} className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-brand-fg disabled:opacity-60">{pending ? "Guardando…" : "Guardar"}</button>
        <button type="button" disabled={pending} onClick={() => setEditing(false)} className="px-2 text-sm text-fg-soft">Cancelar</button>
        <button type="button" disabled={pending} onClick={() => { if (confirm("¿Borrar esta personalización?")) run(() => trashCustomization(item.id, item.gym_id)); }}
          className="ml-auto text-sm text-fg-soft hover:text-danger">Borrar</button>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </form>
  );
}
