"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Check, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { Field, field, primaryButton } from "@/components/form";
import { saveGoal, setGoalStatus, trashGoal, updateProgress, type FormState } from "./actions";
import { AREA_COLORS, HORIZONS, HORIZON_LABEL, areasOf, defaultDueDate, possibleParents, type Goal, type Horizon } from "./calc";

const ghost = "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-fg-soft hover:bg-muted hover:text-fg disabled:opacity-50";

/** Panel con el formulario de alta: aparece recién al tocar el botón (grande arriba o "+" de cada columna). */
export function NewGoalButton({ goals, today, horizon, compact }: { goals: Goal[]; today: string; horizon?: Horizon; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {compact
        ? <button type="button" aria-label={`Nuevo objetivo a ${horizon ? HORIZON_LABEL[horizon] : ""}`} onClick={() => setOpen(!open)}
            className="rounded-md p-1 text-fg-soft hover:bg-muted hover:text-fg"><Plus className="size-4" /></button>
        : <button type="button" onClick={() => setOpen(!open)} className={`${primaryButton} inline-flex items-center gap-1.5`}><Plus className="size-4" />Nuevo objetivo</button>}
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-[max(4rem,env(safe-area-inset-top))]" onClick={() => setOpen(false)}>
          <div className="w-full max-w-lg rounded-2xl border border-line bg-panel-solid p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Nuevo objetivo</h2>
              <button type="button" aria-label="Cerrar" onClick={() => setOpen(false)} className="text-fg-soft hover:text-fg"><X className="size-5" /></button>
            </div>
            <GoalForm goals={goals} today={today} initialHorizon={horizon ?? "anual"} onDone={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}

export function GoalForm({ goal, goals, today, initialHorizon, onDone }: {
  goal?: Goal; goals: Goal[]; today: string; initialHorizon?: Horizon; onDone: () => void;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveGoal.bind(null, goal?.id ?? null), {});
  const [horizon, setHorizon] = useState<Horizon>(goal?.horizon ?? initialHorizon ?? "mensual");
  const [due, setDue] = useState(goal?.due_date ?? defaultDueDate(horizon, today));
  const [measurable, setMeasurable] = useState(goal?.target != null);
  const areas = areasOf(goals);
  const [area, setArea] = useState(goal?.area ?? "");
  const [color, setColor] = useState<string>(goal?.area_color ?? AREA_COLORS[0]);
  const parents = possibleParents(goals, horizon, goal?.id);
  useEffect(() => { if (state.ok) onDone(); }, [state, onDone]);

  return (
    <form action={action} className="space-y-3">
      <Field label="Objetivo">
        <input name="title" required maxLength={200} defaultValue={goal?.title} autoFocus
          placeholder="Ej.: +100 clientes Pulleys" className={`${field} text-base md:text-sm`} />
      </Field>
      <Field label="Para qué (opcional)">
        <input name="notes" maxLength={500} defaultValue={goal?.notes ?? ""} placeholder="Una línea que te recuerde por qué importa" className={field} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Plazo">
          <select name="horizon" value={horizon} className={field} onChange={(e) => {
            const h = e.target.value as Horizon;
            setHorizon(h);
            if (!goal) setDue(defaultDueDate(h, today));
          }}>
            {HORIZONS.map((h) => <option key={h} value={h}>{h === "anual" ? "1 año (eje del año)" : HORIZON_LABEL[h]}</option>)}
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
              <optgroup key={h} label={h === "anual" ? "Ejes del año" : `A ${HORIZON_LABEL[h]}`}>
                {parents.filter((p) => p.horizon === h).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </optgroup>
            ))}
          </select>
        </Field>
      )}
      <Field label="Área (opcional)">
        <input name="area" maxLength={40} list="goal-areas" value={area} placeholder="Ej.: Mentoring, Pulleys System, Personal"
          onChange={(e) => { setArea(e.target.value); const found = areas.find((a) => a.name === e.target.value); if (found) setColor(found.color); }}
          className={field} />
        <datalist id="goal-areas">{areas.map((a) => <option key={a.name} value={a.name} />)}</datalist>
      </Field>
      {area.trim() && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-fg-soft">Color</span>
          {AREA_COLORS.map((c) => (
            <button key={c} type="button" aria-label={`Color ${c}`} onClick={() => setColor(c)} style={{ background: c }}
              className={`size-5 rounded-full ring-offset-2 ring-offset-panel-solid ${color === c ? "ring-2 ring-fg" : ""}`} />
          ))}
          <input type="hidden" name="area_color" value={color} />
        </div>
      )}
      {measurable ? (
        <div className="grid grid-cols-3 gap-3">
          <Field label="Meta"><input name="target" inputMode="decimal" required defaultValue={goal?.target ?? ""} placeholder="100" className={field} /></Field>
          <Field label="Unidad"><input name="unit" maxLength={40} defaultValue={goal?.unit ?? ""} placeholder="clientes" className={field} /></Field>
          <Field label="Hoy vamos"><input name="current" inputMode="decimal" defaultValue={goal?.current ?? 0} className={field} /></Field>
        </div>
      ) : (
        <button type="button" onClick={() => setMeasurable(true)} className="text-sm text-brand-ink hover:underline">+ Agregar meta medible (un número)</button>
      )}
      <div className="flex items-center gap-3 pt-1">
        <button disabled={pending} className={primaryButton}>{goal ? "Guardar" : "Crear objetivo"}</button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
      </div>
    </form>
  );
}

function useRun() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>, after?: () => void) => start(async () => {
    try { setError(null); await fn(); after?.(); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo."); }
  });
  return { pending, error, run };
}

/** Tilde para marcar logrado (o volver a abrir). */
export function DoneToggle({ goal }: { goal: Goal }) {
  const { pending, run } = useRun();
  const done = goal.status === "logrado";
  return (
    <button type="button" disabled={pending} aria-label={done ? "Volver a abrir" : "Marcar logrado"} title={done ? "Volver a abrir" : "Marcar logrado"}
      onClick={(e) => { e.stopPropagation(); run(() => setGoalStatus(goal.id, done ? "en_curso" : "logrado")); }}
      className={`shrink-0 rounded-md p-1 disabled:opacity-50 ${done ? "text-brand-ink" : "text-fg-soft hover:bg-muted hover:text-brand-ink"}`}>
      <Check className="size-4" />
    </button>
  );
}

/** Tarjeta que se abre al tocarla y muestra las acciones (avance, editar, no se logró, eliminar). */
export function Expandable({ goal, goals, today, className, children }: {
  goal: Goal; goals: Goal[]; today: string; className: string; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<null | "avance" | "editar">(null);
  const { pending, error, run } = useRun();
  const isOpen = goal.status === "en_curso";
  const close = () => { setMode(null); setOpen(false); };

  return (
    <div className={className}>
      <div role="button" tabIndex={0} onClick={() => setOpen(!open)} onKeyDown={(e) => { if (e.key === "Enter") setOpen(!open); }} className="cursor-pointer">
        {children}
      </div>
      {open && (
        <div className="mt-3 border-t border-line pt-2">
          {mode === "editar" ? (
            <GoalForm goal={goal} goals={goals} today={today} onDone={close} />
          ) : mode === "avance" ? (
            <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => {
              e.preventDefault();
              const v = String(new FormData(e.currentTarget).get("current") ?? "");
              run(() => updateProgress(goal.id, v), close);
            }}>
              <input name="current" inputMode="decimal" defaultValue={goal.current} autoFocus aria-label="Avance actual"
                className="w-24 rounded-md border border-line bg-bg px-2 py-1 text-sm outline-none focus:border-brand" />
              <span className="text-xs text-fg-soft">de {goal.target} {goal.unit}</span>
              <button disabled={pending} className="rounded-md bg-brand px-2 py-1 text-xs font-medium text-brand-fg">Guardar</button>
              <button type="button" onClick={() => setMode(null)} className={ghost}>Cancelar</button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-1">
              {isOpen && goal.target != null && <button disabled={pending} onClick={() => setMode("avance")} className={`${ghost} text-brand-ink`}>Actualizar avance</button>}
              <button disabled={pending} onClick={() => setMode("editar")} className={ghost}><Pencil className="size-3.5" />Editar</button>
              {isOpen
                ? <button disabled={pending} onClick={() => run(() => setGoalStatus(goal.id, "no_logrado"))} className={ghost}><X className="size-3.5" />No se logró</button>
                : <button disabled={pending} onClick={() => run(() => setGoalStatus(goal.id, "en_curso"))} className={ghost}><RotateCcw className="size-3.5" />Reabrir</button>}
              <button disabled={pending} onClick={() => { if (confirm("¿Eliminar este objetivo? Los que le aportan quedan sin enlazar.")) run(() => trashGoal(goal.id)); }}
                className={`${ghost} hover:text-danger`}><Trash2 className="size-3.5" />Eliminar</button>
            </div>
          )}
          {error && <p className="mt-1 text-sm text-danger">{error}</p>}
        </div>
      )}
    </div>
  );
}
