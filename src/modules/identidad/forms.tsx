"use client";
import { useActionState, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Field, field, primaryButton } from "@/components/form";
import { Modal } from "@/components/modal";
import { useRun } from "@/components/toast";
import { ghost } from "@/components/ui";
import { saveNiche, saveVision, trashNiche, type FormState } from "./actions";
import type { Niche } from "./queries";

/** Visión: se muestra grande y se edita en una ventana. */
export function VisionEditor({ vision, children }: { vision: string | null; children: React.ReactNode }) {
  const [editing, setEditing] = useState(false);
  return (
    <>
      {children}
      <button type="button" onClick={() => setEditing(true)} className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-medium hover:bg-white/20"><Pencil className="size-4" />{vision ? "Editar" : "Escribir"}</button>
      <Modal open={editing} onClose={() => setEditing(false)} title="¿Qué queremos ser?"><VisionForm vision={vision} onDone={() => setEditing(false)} /></Modal>
    </>
  );
}

function VisionForm({ vision, onDone }: { vision: string | null; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveVision, {});
  useEffect(() => { if (state.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="space-y-3">
      <textarea name="vision" aria-label="Visión" rows={4} maxLength={2000} defaultValue={vision ?? ""} autoFocus
        placeholder="Ej.: Ser el sistema con el que todo gimnasio de Latinoamérica quiere trabajar."
        className={`${field} resize-y text-base md:text-sm`} />
      <div className="flex items-center gap-3">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : "Guardar"}</button>
        <button type="button" onClick={onDone} className={ghost}>Cancelar</button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
      </div>
    </form>
  );
}

function NicheForm({ niche, onDone }: { niche?: Niche; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveNiche.bind(null, niche?.id ?? null), {});
  useEffect(() => { if (state.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="space-y-3">
      <Field label="Nicho">
        <input name="name" required maxLength={120} defaultValue={niche?.name} autoFocus placeholder="Ej.: Gimnasios" className={`${field} text-base md:text-sm`} />
      </Field>
      <Field label="Nicho específico">
        <input name="specific_niche" maxLength={1000} defaultValue={niche?.specific_niche ?? ""}
          placeholder="Ej.: Boxes de CrossFit de 80 a 300 socios en AMBA" className={field} />
      </Field>
      <Field label="Cliente ideal">
        <textarea name="ideal_client" rows={3} maxLength={2000} defaultValue={niche?.ideal_client ?? ""}
          placeholder="Quién es, qué le duele, qué quiere lograr" className={`${field} resize-y`} />
      </Field>
      <Field label="Producto u oferta">
        <textarea name="offer" rows={3} maxLength={2000} defaultValue={niche?.offer ?? ""}
          placeholder="Qué le vendemos y cómo (precio, formato, garantía…)" className={`${field} resize-y`} />
      </Field>
      <div className="flex items-center gap-3">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : niche ? "Guardar" : "Agregar nicho"}</button>
        <button type="button" onClick={onDone} className={ghost}>Cancelar</button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
      </div>
    </form>
  );
}

/** Botón para sumar un nicho: el formulario se abre en una ventana. */
export function NewNicheButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-40 items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-line font-medium text-fg-soft hover:border-brand-ink hover:text-brand-ink"><Plus className="size-5" />Agregar nicho</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nuevo nicho"><NicheForm onDone={() => setOpen(false)} /></Modal>
    </>
  );
}

export function NicheCard({ niche, children }: { niche: Niche; children: React.ReactNode }) {
  const [editing, setEditing] = useState(false);
  const { pending, run } = useRun();
  return (
    <article className="flex flex-col rounded-3xl border border-line bg-panel p-6">
      <div className="flex-1">{children}</div>
      <div className="-mb-2 -ml-3 mt-4 flex">
        <button type="button" onClick={() => setEditing(true)} className={ghost}><Pencil className="size-4" />Editar</button>
        <button type="button" disabled={pending} className={`${ghost} hover:!text-danger`} onClick={() => { if (confirm(`¿Eliminar el nicho ${niche.name}?`)) run(() => trashNiche(niche.id), { ok: "Nicho eliminado" }); }}><Trash2 className="size-4" />Eliminar</button>
      </div>
      <Modal open={editing} onClose={() => setEditing(false)} title="Editar nicho"><NicheForm niche={niche} onDone={() => setEditing(false)} /></Modal>
    </article>
  );
}
