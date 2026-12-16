"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Check, MoreHorizontal, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import { Field, field, primaryButton } from "@/components/form";
import { saveGoal, setGoalStatus, trashGoal, updateProgress, type FormState } from "./actions";
import { HORIZONS, HORIZON_LABEL, defaultDueDate, possibleParents, type Goal, type Horizon } from "./calc";

const ghost = "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-fg-soft hover:bg-muted hover:text-fg disabled:opacity-50";

/** Botón "+ Nuevo objetivo": el formulario aparece recién al tocarlo. */
export function NewGoalButton({ goals, today, horizon }: { goals: Goal[]; today: string; horizon?: Horizon }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <div className="w-full rounded-xl border border-brand/40 bg-panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Nuevo objetivo</h2>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-fg-soft">Cerrar</button>
      </div>
      <GoalForm goals={goals} today={today} initialHorizon={horizon} onDone={() => setOpen(false)} />
    </div>
  ) : (
    <button type="button" onClick={() => setOpen(true)} className={primaryButton}>+ Nuevo objetivo</button>
  );
}

export function GoalForm({ goal, goals, today, initialHorizon, onDone }: {
  goal?: Goal; goals: Goal[]; today: string; initialHorizon?: Horizon; onDone: () => void;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveGoal.bind(null, goal?.id ?? null), {});
  const [horizon, setHorizon] = useState<Horizon>(goal?.horizon ?? initialHorizon ?? "mensual");
  const [due, setDue] = useState(goal?.due_date ?? defaultDueDate(horizon, today));
  const [measurable, setMeasurable] = useState(goal?.target != null);
  const parents = possibleParents(goals, horizon, goal?.id);
  useEffect(() => { if (state.ok) onDone(); }, [state, onDone]);

  return (
    <form action={action} className="space-y-3">
      <Field label="Objetivo">
        <input name="title" required maxLength={200} defaultValue={goal?.title} autoFocus
          placeholder="Ej.: Sumar 10 gimnasios clientes" className={`${field} text-base md:text-sm`} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Plazo">
          <select name="horizon" value={horizon} className={field} onChange={(e) => {
            const h = e.target.value as Horizon;
            setHorizon(h);
            if (!goal) setDue(defaultDueDate(h, today));
          }}>
            {HORIZONS.map((h) => <option key={h} value={h}>{HORIZON_LABEL[h]}</option>)}
          </select>
        </Field>
        <Field label="Fecha límite">
          <input type="date" name="due_date" required value={due} onChange={(e) => setDue(e.target.value)} className={field} />
        </Field>
      </div>
      {horizon !== "anual" && (
        <Field label="Aporta a (opcional)">
          <select name="parent_id" defaultValue={goal?.parent_id ?? ""} key={horizon} className={field}>
            <option value="">— Ninguno —</option>
            {HORIZONS.filter((h) => parents.some((p) => p.horizon === h)).map((h) => (
              <optgroup key={h} label={HORIZON_LABEL[h]}>
                {parents.filter((p) => p.horizon === h).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </optgroup>
            ))}
          </select>
        </Field>
      )}
      {measurable ? (
        <div className="grid grid-cols-3 gap-3">
          <Field label="Meta"><input name="target" inputMode="decimal" required defaultValue={goal?.target ?? ""} placeholder="10" className={field} /></Field>
          <Field label="Unidad"><input name="unit" maxLength={40} defaultValue={goal?.unit ?? ""} placeholder="gimnasios" className={field} /></Field>
          <Field label="Hoy vamos"><input name="current" inputMode="decimal" defaultValue={goal?.current ?? 0} className={field} /></Field>
        </div>
      ) : (
        <button type="button" onClick={() => setMeasurable(true)} className="text-sm text-brand hover:underline">+ Agregar meta medible (un número)</button>
      )}
      {goal && (
        <Field label="Notas (opcional)">
          <textarea name="notes" rows={2} maxLength={5000} defaultValue={goal.notes ?? ""} className={`${field} resize-y`} />
        </Field>
      )}
      <div className="flex items-center gap-3">
        <button disabled={pending} className={primaryButton}>{goal ? "Guardar" : "Crear objetivo"}</button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
      </div>
    </form>
  );
}

/** Acciones de un objetivo: avance y logrado a la vista; el resto detrás de "…". */
export function GoalActions({ goal, goals, today }: { goal: Goal; goals: Goal[]; today: string }) {
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<null | "avance" | "mas" | "editar">(null);
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>) => start(async () => {
    try { setError(null); await fn(); setMode(null); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo."); }
  });
  const open = goal.status === "en_curso";

  if (mode === "editar") {
    return (
      <div className="mt-3 rounded-lg border border-line p-3">
        <div className="mb-2 flex justify-end"><button type="button" onClick={() => setMode(null)} className="text-sm text-fg-soft">Cerrar</button></div>
        <GoalForm goal={goal} goals={goals} today={today} onDone={() => setMode(null)} />
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1">
      {mode === "avance" ? (
        <form className="flex items-center gap-2" onSubmit={(e) => {
          e.preventDefault();
          const v = String(new FormData(e.currentTarget).get("current") ?? "");
          run(() => updateProgress(goal.id, v));
        }}>
          <input name="current" inputMode="decimal" defaultValue={goal.current} autoFocus aria-label="Avance actual"
            className="w-24 rounded-md border border-line bg-bg px-2 py-1 text-sm outline-none focus:border-brand" />
          <span className="text-xs text-fg-soft">de {goal.target} {goal.unit}</span>
          <button disabled={pending} className="rounded-md bg-brand px-2 py-1 text-xs font-medium text-brand-fg">Guardar</button>
          <button type="button" onClick={() => setMode(null)} className={ghost}>Cancelar</button>
        </form>
      ) : <>
        {open && goal.target != null &&
          <button disabled={pending} onClick={() => setMode("avance")} className={`${ghost} text-brand`}>Actualizar avance</button>}
        {open && <button disabled={pending} onClick={() => run(() => setGoalStatus(goal.id, "logrado"))} className={ghost}><Check className="size-3.5" />Logrado</button>}
        {!open && <button disabled={pending} onClick={() => run(() => setGoalStatus(goal.id, "en_curso"))} className={ghost}><RotateCcw className="size-3.5" />Reabrir</button>}
        <button disabled={pending} aria-label="Más acciones" onClick={() => setMode(mode === "mas" ? null : "mas")} className={ghost}><MoreHorizontal className="size-4" /></button>
        {mode === "mas" && <>
          <button disabled={pending} onClick={() => setMode("editar")} className={ghost}><Pencil className="size-3.5" />Editar</button>
          {open && <button disabled={pending} onClick={() => run(() => setGoalStatus(goal.id, "no_logrado"))} className={ghost}><X className="size-3.5" />No se logró</button>}
          <button disabled={pending} onClick={() => { if (confirm("¿Eliminar este objetivo? Los que le aportan quedan sin enlazar.")) run(() => trashGoal(goal.id)); }}
            className={`${ghost} hover:text-danger`}><Trash2 className="size-3.5" />Eliminar</button>
        </>}
      </>}
      {error && <span className="text-sm text-danger">{error}</span>}
    </div>
  );
}
