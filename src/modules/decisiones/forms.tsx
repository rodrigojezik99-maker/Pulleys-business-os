"use client";
import { useActionState, useEffect, useState } from "react";
import { ArrowRight, Check, Hourglass, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { Burst } from "@/components/burst";
import { Field, field, primaryButton } from "@/components/form";
import { Modal } from "@/components/modal";
import { useRun } from "@/components/toast";
import { Hero, darkField, ghost } from "@/components/ui";
import { dayLabel } from "@/lib/dates";
import { saveDecision, setDecisionStatus, trashDecision, type FormState } from "./actions";
import { DECISION_STATUS_HINT, type Decision, type DecisionStatus } from "./constants";
import type { Profile } from "@/lib/types";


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

/** Botón "Nueva decisión": el formulario se abre en una ventana. */
export function NewDecisionButton({ team, userId }: { team: Profile[]; userId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${primaryButton} inline-flex items-center gap-1.5`}><Plus className="size-4" />Nueva decisión</button>
      <Modal open={open} onClose={() => setOpen(false)} title="¿Qué hay que decidir?" wide><DecisionForm team={team} userId={userId} onDone={() => setOpen(false)} /></Modal>
    </>
  );
}

/** Editar, dejar en espera, descartar, reabrir o eliminar. */
export function DecisionMenu({ decision: d, team, userId, dark }: { decision: Decision; team: Profile[]; userId: string; dark?: boolean }) {
  const [editing, setEditing] = useState(false);
  const { pending, run } = useRun();
  const isOpen = d.status === "abierta" || d.status === "pendiente";
  const item = `inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm disabled:opacity-50 ${dark ? "text-white/75 hover:bg-white/10 hover:text-white" : "text-fg-soft hover:bg-muted hover:text-fg"}`;
  // Reabrir borra la fecha en que se decidió: solo se ofrece deshacer entre estados abiertos.
  const set = (status: DecisionStatus, ok: string) => run(() => setDecisionStatus(d.id, status), { ok, undo: isOpen ? () => setDecisionStatus(d.id, d.status) : undefined });
  return (
    <div className="-ml-3 flex flex-wrap items-center">
      {d.status === "abierta" && <button type="button" disabled={pending} title={DECISION_STATUS_HINT.pendiente} onClick={() => set("pendiente", "Quedó en espera")} className={item}><Hourglass className="size-4" />Dejar en espera</button>}
      {d.status === "pendiente" && <button type="button" disabled={pending} onClick={() => set("abierta", "Lista para decidir")} className={item}><RotateCcw className="size-4" />Ya se puede decidir</button>}
      <button type="button" onClick={() => setEditing(true)} className={item}><Pencil className="size-4" />Editar</button>
      {isOpen
        ? <button type="button" disabled={pending} onClick={() => set("descartada", "Decisión descartada")} className={item}><X className="size-4" />Descartar</button>
        : <button type="button" disabled={pending} onClick={() => set("abierta", "Decisión reabierta")} className={item}><RotateCcw className="size-4" />Reabrir</button>}
      <button type="button" disabled={pending} onClick={() => { if (confirm("¿Eliminar esta decisión?")) run(() => trashDecision(d.id), { ok: "Decisión eliminada" }); }} className={item}><Trash2 className="size-4" />Eliminar</button>
      <Modal open={editing} onClose={() => setEditing(false)} title="Editar decisión" wide><DecisionForm decision={d} team={team} userId={userId} onDone={() => setEditing(false)} /></Modal>
    </div>
  );
}

/** De a una por vez: se lee, se escribe qué se decidió y pasa la siguiente. */
export function DecisionDeck({ decisions, team, userId, today }: { decisions: Decision[]; team: Profile[]; userId: string; today: string }) {
  const { pending, run } = useRun();
  const [at, setAt] = useState<string | null>(null);
  const i = Math.max(0, decisions.findIndex((d) => d.id === at));
  const d = decisions[i];
  const [party, setParty] = useState(0);
  if (!d) {
    return (
      <Hero lead="No hay nada por decidir." note="Cuando surja un tema para definir, anotalo con Nueva decisión.">
        {party > 0 && <span className="absolute right-1/4 top-1/2"><Burst key={party} count={30} distance={170} time={1.2} /></span>}
      </Hero>
    );
  }
  const late = !!d.due_date && d.due_date < today;
  const owner = team.find((t) => t.id === d.owner_id);
  return (
    <section className="relative overflow-clip rounded-3xl bg-deep p-5 text-white md:p-8">
      <div className="mb-4 flex items-center gap-2">
        {decisions.length > 1 && decisions.map((x, n) => (
          <button key={x.id} type="button" aria-label={`Decisión ${n + 1} de ${decisions.length}: ${x.title}`} aria-current={n === i || undefined} onClick={() => setAt(x.id)} className="group py-3">
            <span className={`block h-2 rounded-full transition-[width,background-color] duration-300 ${n === i ? "w-9 bg-brand" : "w-4 bg-white/25 group-hover:bg-white/50"}`} />
          </button>
        ))}
        {decisions.length > 1 && <button type="button" onClick={() => setAt(decisions[(i + 1) % decisions.length].id)} className="group ml-auto inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-medium hover:bg-white/20">Ver otra<ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" /></button>}
      </div>
      <div key={d.id} className="deal-in">
        <h2 className="text-balance text-2xl font-semibold leading-tight tracking-tight md:text-4xl">{d.title}</h2>
        <p className="mt-2 text-sm text-white/75">
          {owner ? owner.short_name || owner.full_name : "Sin responsable"}
          {d.due_date && <> · <span className={late ? "text-[#ffa39a]" : ""}>{late ? "había que decidir" : "para"} {dayLabel(d.due_date, today).toLowerCase()}</span></>}
        </p>
        {d.details && <p className="mt-4 max-w-3xl whitespace-pre-wrap text-pretty text-white/90 md:text-lg">{d.details}</p>}
        <form className="mt-6 flex flex-col gap-2 md:flex-row" onSubmit={(e) => {
          e.preventDefault();
          const text = String(new FormData(e.currentTarget).get("resolution") ?? "").trim();
          run(() => setDecisionStatus(d.id, "decidida", text), { ok: "Decidido", undo: () => setDecisionStatus(d.id, "abierta"), after: () => setParty((n) => n + 1) });
        }}>
          <input name="resolution" required maxLength={5000} aria-label="Qué se decidió" placeholder="¿Qué decidieron?" autoComplete="off" className={darkField} />
          <button disabled={pending} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 font-semibold text-brand-fg disabled:opacity-60"><Check className="size-5" strokeWidth={3} />Decidido</button>
        </form>
        <div className="mt-3"><DecisionMenu decision={d} team={team} userId={userId} dark /></div>
      </div>
      {party > 0 && <span className="absolute right-24 top-1/2"><Burst key={party} count={30} distance={170} time={1.2} /></span>}
    </section>
  );
}
