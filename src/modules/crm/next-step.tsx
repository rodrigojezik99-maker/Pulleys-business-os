"use client";
import { useState } from "react";
import { CalendarClock } from "lucide-react";
import { field, primaryButton } from "@/components/form";
import { useRun } from "@/components/toast";
import { chip, ghost } from "@/components/ui";
import { addDaysISO, dayLabel } from "@/lib/dates";
import { setNextStep } from "./actions";

type Deal = { id: string; next_step: string | null; next_follow_up: string | null };

function followUpTone(date: string | null, today: string) {
  return !date ? "text-warn" : date < today ? "text-danger" : date === today ? "text-brand-ink" : "text-fg-soft";
}

/** Próximo paso de un gimnasio: qué hay que hacer y cuándo. Se toca para cambiarlo. */
export function NextStep({ deal, today, client }: { deal: Deal; today: string; client?: boolean }) {
  const [editing, setEditing] = useState(false);
  const { pending, run } = useRun();
  const { next_step: step, next_follow_up: date } = deal;
  const before = { id: deal.id, next_step: step, next_follow_up: date };
  // A un cliente se lo sigue si hay fecha puesta; a un prospecto hay que ponérsela siempre.
  const due = date ? date <= today : !client;
  const tone = client && !date ? "text-fg-soft" : followUpTone(date, today);
  const inDays = (n: number) => {
    const d = addDaysISO(today, n);
    run(() => setNextStep({ id: deal.id, next_follow_up: d }), { ok: `Queda para ${dayLabel(d, today).toLowerCase()}`, undo: () => setNextStep(before) });
  };

  if (editing) {
    return (
      <form className="rise space-y-2 rounded-2xl bg-muted p-3" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const patch = { next_step: String(f.get("step")).trim() || null, next_follow_up: String(f.get("date")) || null };
        run(() => setNextStep({ id: deal.id, ...patch }), { ok: "Próximo paso guardado", undo: () => setNextStep(before), after: () => setEditing(false) });
      }}>
        <input name="step" defaultValue={step ?? ""} autoFocus maxLength={300} aria-label="Qué hay que hacer" placeholder="Llamar, mandar propuesta…" className={field} />
        <div className="flex flex-wrap items-center gap-2">
          <input name="date" type="date" defaultValue={date ?? ""} min="2020-01-01" max="2099-12-31" aria-label="Para cuándo" className={`${field} !w-auto`} />
          <button disabled={pending} className={primaryButton}>Guardar</button>
          <button type="button" onClick={() => setEditing(false)} className={ghost}>Cancelar</button>
        </div>
      </form>
    );
  }
  return (
    <div className="space-y-2">
      <button type="button" onClick={() => setEditing(true)} title="Cambiar el próximo paso" className="flex w-full items-center gap-3 rounded-2xl bg-muted px-3.5 py-2.5 text-left hover:bg-brand/30">
        <CalendarClock className={`size-5 shrink-0 ${tone}`} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{step || "Anotá el próximo paso"}</span>
          <span className={`block text-sm ${tone}`}>{date ? (date < today ? `Era para ${dayLabel(date, today).toLowerCase()}` : dayLabel(date, today)) : "Sin fecha"}</span>
        </span>
      </button>
      {due && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-sm text-fg-soft">¿Cuándo?</span>
          {[{ n: 1, l: "Mañana" }, { n: 3, l: "3 días" }, { n: 7, l: "7 días" }].map((o) => <button key={o.n} type="button" disabled={pending} onClick={() => inDays(o.n)} className={`${chip} !px-2.5`}>{o.l}</button>)}
        </div>
      )}
    </div>
  );
}
