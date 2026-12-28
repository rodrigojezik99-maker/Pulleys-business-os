"use client";
import { useActionState, useEffect, useState } from "react";
import { Check, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { Burst } from "@/components/burst";
import { Field, field, primaryButton } from "@/components/form";
import { Modal } from "@/components/modal";
import { useRun } from "@/components/toast";
import { saveGoal, setGoalStatus, trashGoal, type FormState } from "./actions";
import { AREA_COLORS, HORIZONS, HORIZON_LABEL, areasOf, defaultDueDate, possibleParents, type Goal, type GoalStatus, type Horizon } from "./calc";

/** Botón de alta: el formulario se abre en una ventana (el grande de arriba o el "+" de cada plazo). */
export function NewGoalButton({ goals, today, horizon, compact }: { goals: Goal[]; today: string; horizon?: Horizon; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {compact
        ? <button type="button" aria-label={`Nuevo objetivo a ${horizon ? HORIZON_LABEL[horizon] : ""}`} onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-full bg-panel hover:bg-brand"><Plus className="size-5" /></button>
        : <button type="button" onClick={() => setOpen(true)} className={`${primaryButton} inline-flex items-center gap-1.5`}><Plus className="size-4" />Nuevo objetivo</button>}
      <Modal open={open} onClose={() => setOpen(false)} title="Nuevo objetivo">
        <GoalForm goals={goals} today={today} initialHorizon={horizon ?? "anual"} onDone={() => setOpen(false)} />
      </Modal>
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

/** Lo que se le puede hacer a un objetivo: lograrlo, editarlo, cerrarlo o borrarlo. */
export function GoalMenu({ goal, goals, today, dark }: { goal: Goal; goals: Goal[]; today: string; dark?: boolean }) {
  const [editing, setEditing] = useState(false);
  const { pending, run } = useRun();
  const [party, setParty] = useState(0);
  const isOpen = goal.status === "en_curso";
  const icon = `grid size-10 place-items-center rounded-full disabled:opacity-50 ${dark ? "text-white/75 hover:bg-white/15 hover:text-white" : "text-fg-soft hover:bg-muted hover:text-fg"}`;
  const set = (status: GoalStatus, ok: string) => run(() => setGoalStatus(goal.id, status), { ok, undo: () => setGoalStatus(goal.id, goal.status) });
  return (
    <div className="-mb-1.5 -ml-1 mt-1 flex items-center">
      <span className="relative mr-auto">
        <button type="button" disabled={pending} onClick={() => { if (isOpen) setParty((n) => n + 1); set(isOpen ? "logrado" : "en_curso", isOpen ? "¡Objetivo logrado!" : "Objetivo reabierto"); }}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold disabled:opacity-60 ${dark ? "text-brand hover:bg-white/10" : "text-brand-ink hover:bg-brand/25"}`}>
          {isOpen ? <><Check className="size-4" strokeWidth={3} />Logrado</> : <><RotateCcw className="size-4" />Reabrir</>}
        </button>
        {party > 0 && <Burst key={party} count={20} distance={110} time={0.9} />}
      </span>
      <button type="button" onClick={() => setEditing(true)} aria-label={`Editar ${goal.title}`} title="Editar" className={icon}><Pencil className="size-4" /></button>
      {isOpen && <button type="button" disabled={pending} onClick={() => set("no_logrado", "Quedó como no logrado")} aria-label={`No se logró: ${goal.title}`} title="No se logró" className={icon}><X className="size-4" /></button>}
      <button type="button" disabled={pending} aria-label={`Eliminar ${goal.title}`} title="Eliminar" className={icon}
        onClick={() => { if (confirm("¿Eliminar este objetivo? Los que le aportan quedan sin enlazar.")) run(() => trashGoal(goal.id), { ok: "Objetivo eliminado" }); }}><Trash2 className="size-4" /></button>
      <Modal open={editing} onClose={() => setEditing(false)} title="Editar objetivo">
        <GoalForm goal={goal} goals={goals} today={today} onDone={() => setEditing(false)} />
      </Modal>
    </div>
  );
}
