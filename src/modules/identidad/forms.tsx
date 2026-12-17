"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Field, field, primaryButton } from "@/components/form";
import { saveNiche, saveVision, trashNiche, type FormState } from "./actions";
import type { Niche } from "./queries";

const ghost = "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-fg-soft hover:bg-muted hover:text-fg disabled:opacity-50";

/** Visión: se muestra grande y se edita solo al tocar "Editar". */
export function VisionEditor({ vision, children }: { vision: string | null; children: React.ReactNode }) {
  const [editing, setEditing] = useState(false);
  if (!editing) {
    return (
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">{children}</div>
        <button type="button" onClick={() => setEditing(true)} className={ghost}>
          <Pencil className="size-3.5" />{vision ? "Editar" : "Escribir"}
        </button>
      </div>
    );
  }
  return <VisionForm vision={vision} onDone={() => setEditing(false)} />;
}

function VisionForm({ vision, onDone }: { vision: string | null; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveVision, {});
  useEffect(() => { if (state.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm font-semibold">Visión: ¿qué queremos ser?</p>
      <textarea name="vision" rows={4} maxLength={2000} defaultValue={vision ?? ""} autoFocus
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

/** Botón "+ Nicho": el formulario aparece recién al tocarlo. */
export function NewNicheButton() {
  const [open, setOpen] = useState(false);
  return open ? (
    <div className="rounded-2xl border border-brand/40 bg-panel p-4 sm:col-span-2">
      <h3 className="mb-3 font-semibold">Nuevo nicho</h3>
      <NicheForm onDone={() => setOpen(false)} />
    </div>
  ) : (
    <button type="button" onClick={() => setOpen(true)}
      className="flex min-h-24 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line text-sm text-fg-soft hover:border-brand hover:text-brand-ink">
      <Plus className="size-4" />Agregar nicho
    </button>
  );
}

/** Tarjeta de nicho: al tocarla aparecen Editar y Eliminar. */
export function NicheCard({ niche, children }: { niche: Niche; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (editing) {
    return (
      <div className="rounded-2xl border border-brand/40 bg-panel p-4">
        <NicheForm niche={niche} onDone={() => { setEditing(false); setOpen(false); }} />
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-line bg-panel p-4 transition-colors hover:border-brand/50">
      <div role="button" tabIndex={0} className="cursor-pointer" onClick={() => setOpen(!open)} onKeyDown={(e) => { if (e.key === "Enter") setOpen(!open); }}>
        {children}
      </div>
      {open && (
        <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-line pt-2">
          <button disabled={pending} onClick={() => setEditing(true)} className={ghost}><Pencil className="size-3.5" />Editar</button>
          <button disabled={pending} className={`${ghost} hover:text-danger`} onClick={() => {
            if (confirm(`¿Eliminar el nicho ${niche.name}?`)) start(async () => {
              try { setError(null); await trashNiche(niche.id); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo."); }
            });
          }}><Trash2 className="size-3.5" />Eliminar</button>
          {error && <span className="text-sm text-danger">{error}</span>}
        </div>
      )}
    </div>
  );
}
