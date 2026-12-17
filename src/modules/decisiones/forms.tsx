"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Check, CircleDashed, Hourglass, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { Field, field, primaryButton } from "@/components/form";
import { saveDecision, setDecisionStatus, trashDecision, type FormState } from "./actions";
import { DECISION_STATUS_HINT, type Decision } from "./constants";
import type { Profile } from "@/lib/types";

const ghost = "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-fg-soft hover:bg-muted hover:text-fg disabled:opacity-50";

function DecisionForm({ decision, team, userId, onDone }: { decision?: Decision; team: Profile[]; userId: string; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveDecision.bind(null, decision?.id ?? null), {});
  useEffect(() => { if (state.ok) onDone(); }, [state, onDone]);
  const closed = decision && (decision.status === "decidida" || decision.status === "descartada");
  return (
    <form action={action} className="space-y-3">
      <Field label="¿Qué hay que decidir?">
        <input name="title" required maxLength={200} defaultValue={decision?.title} autoFocus
          placeholder="Ej.: ¿Sumamos estudios de pilates como segundo nicho?" className={`${field} text-base md:text-sm`} />
      </Field>
      <Field label="Contexto o idea (opcional)">
        <textarea name="details" rows={3} maxLength={5000} defaultValue={decision?.details ?? ""}
          placeholder="Qué se sabe, opciones, pros y contras…" className={`${field} resize-y`} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Responsable">
          <select name="owner_id" defaultValue={decision ? decision.owner_id ?? "" : userId} className={field}>
            <option value="">Sin responsable</option>
            {team.map((p) => <option key={p.id} value={p.id}>{p.short_name || p.full_name}</option>)}
          </select>
        </Field>
        {!closed && (
          <Field label="Estado">
            <select name="status" defaultValue={decision?.status ?? "abierta"} className={field}>
              <option value="abierta">Abierta</option>
              <option value="pendiente">Pendiente</option>
            </select>
          </Field>
        )}
        <Field label="Decidir antes del (opcional)">
          <input type="date" name="due_date" defaultValue={decision?.due_date ?? ""} className={field} />
        </Field>
      </div>
      <div className="flex items-center gap-3 pt-1">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : decision ? "Guardar" : "Anotar decisión"}</button>
        <button type="button" onClick={onDone} className={ghost}>Cancelar</button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
      </div>
    </form>
  );
}

/** Botón "Nueva decisión": el formulario aparece solo al tocarlo. */
export function NewDecisionButton({ team, userId }: { team: Profile[]; userId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} className={`${primaryButton} inline-flex items-center gap-1.5`}>
        <Plus className="size-4" />Nueva decisión
      </button>
      {open && (
        <div className="w-full rounded-xl border border-brand/40 bg-panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Nueva decisión o idea</h2>
            <button type="button" aria-label="Cerrar" onClick={() => setOpen(false)} className="text-fg-soft hover:text-fg"><X className="size-5" /></button>
          </div>
          <DecisionForm team={team} userId={userId} onDone={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}

/** Fila de decisión: al tocarla aparecen las acciones (decidir, pendiente, editar, descartar, eliminar). */
export function DecisionItem({ decision, team, userId, children }: { decision: Decision; team: Profile[]; userId: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<null | "editar" | "decidir">(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>, after?: () => void) => start(async () => {
    try { setError(null); await fn(); after?.(); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo."); }
  });
  const close = () => { setMode(null); setOpen(false); };
  const isOpen = decision.status === "abierta" || decision.status === "pendiente";

  return (
    <div className="p-3">
      <div role="button" tabIndex={0} className="cursor-pointer" onClick={() => setOpen(!open)} onKeyDown={(e) => { if (e.key === "Enter") setOpen(!open); }}>
        {children}
      </div>
      {open && (
        <div className="mt-3 border-t border-line pt-2">
          {mode === "editar" ? (
            <DecisionForm decision={decision} team={team} userId={userId} onDone={close} />
          ) : mode === "decidir" ? (
            <form className="space-y-2" onSubmit={(e) => {
              e.preventDefault();
              const res = String(new FormData(e.currentTarget).get("resolution") ?? "");
              run(() => setDecisionStatus(decision.id, "decidida", res), close);
            }}>
              <Field label="¿Qué se decidió?">
                <textarea name="resolution" rows={2} maxLength={5000} required autoFocus placeholder="Ej.: Sí, arrancamos en marzo con 3 estudios piloto." className={`${field} resize-y`} />
              </Field>
              <div className="flex items-center gap-2">
                <button disabled={pending} className={primaryButton}>Marcar decidida</button>
                <button type="button" onClick={() => setMode(null)} className={ghost}>Cancelar</button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-1">
              {isOpen && <button disabled={pending} onClick={() => setMode("decidir")} className={`${ghost} text-brand-ink`}><Check className="size-3.5" />Decidir</button>}
              {decision.status === "abierta" && <button disabled={pending} title={DECISION_STATUS_HINT.pendiente} onClick={() => run(() => setDecisionStatus(decision.id, "pendiente"))} className={ghost}><Hourglass className="size-3.5" />Pasar a pendiente</button>}
              {decision.status === "pendiente" && <button disabled={pending} title={DECISION_STATUS_HINT.abierta} onClick={() => run(() => setDecisionStatus(decision.id, "abierta"))} className={ghost}><CircleDashed className="size-3.5" />Volver a abierta</button>}
              <button disabled={pending} onClick={() => setMode("editar")} className={ghost}><Pencil className="size-3.5" />Editar</button>
              {isOpen
                ? <button disabled={pending} onClick={() => run(() => setDecisionStatus(decision.id, "descartada"))} className={ghost}><X className="size-3.5" />Descartar</button>
                : <button disabled={pending} onClick={() => run(() => setDecisionStatus(decision.id, "abierta"))} className={ghost}><RotateCcw className="size-3.5" />Reabrir</button>}
              <button disabled={pending} onClick={() => { if (confirm("¿Eliminar esta decisión?")) run(() => trashDecision(decision.id)); }}
                className={`${ghost} hover:text-danger`}><Trash2 className="size-3.5" />Eliminar</button>
            </div>
          )}
          {error && <p className="mt-1 text-sm text-danger">{error}</p>}
        </div>
      )}
    </div>
  );
}
