"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { addActivity, addContact, addDeal, addPastStage, trashContact, trashGym, updateDeal, updateGymNotes, type FormState } from "./actions";
import { StageQuick } from "./stage-quick";
import { ACTIVITY_LABEL, ACTIVITY_TYPES, GROUPS, groupOf, type Deal, type Lookup, type Plan } from "./constants";
import { todayISO } from "@/lib/dates";
import type { Profile } from "@/lib/types";
import { Field, field } from "./ui";
import { formatDate } from "@/lib/dates";

function useResetOnOk(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return ref;
}

export function ActivityForm({ gymId, deals }: { gymId: string; deals: Deal[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addActivity, {});
  const ref = useResetOnOk(state);
  // Los clientes (ganados) también reciben seguimiento: solo se excluyen las perdidas.
  const openDeals = deals.filter((d) => d.stage !== "perdido");
  return (
    <form ref={ref} action={action} className="grid gap-3 rounded-xl border border-line bg-panel p-4 sm:grid-cols-3">
      <input type="hidden" name="gym_id" value={gymId} />
      <Field label="Canal">
        <select name="type" defaultValue="llamada" className={field}>
          {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{ACTIVITY_LABEL[t]}</option>)}
        </select>
      </Field>
      <Field label="Cuándo"><input name="occurred_at" type="datetime-local" className={field} /></Field>
      <Field label="Fecha del próximo paso"><input name="next_follow_up" type="date" className={field} /></Field>
      {openDeals.length > 1 && (
        <Field label="Oportunidad" className="sm:col-span-3">
          <select name="deal_id" className={field}>
            {openDeals.map((d) => <option key={d.id} value={d.id}>{d.title || groupOf(d.stage).label}</option>)}
          </select>
        </Field>
      )}
      {openDeals.length === 1 && <input type="hidden" name="deal_id" value={openDeals[0].id} />}
      <Field label="Qué pidió o comentó *" className="sm:col-span-3"><textarea name="summary" rows={3} required className={field} /></Field>
      <Field label="Qué se acordó" className="sm:col-span-3"><input name="outcome" className={field} /></Field>
      <Field label="Próximo paso" className="sm:col-span-2"><input name="next_step" maxLength={300} placeholder="Llamar, enviar propuesta…" className={field} /></Field>
      <div className="flex items-end">
        <button disabled={pending} className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg disabled:opacity-60">
          {pending ? "Guardando…" : "Registrar"}
        </button>
      </div>
      {state.error && <p className="text-sm text-danger sm:col-span-3">{state.error}</p>}
    </form>
  );
}

export function ContactForm({ gymId }: { gymId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addContact, {});
  const ref = useResetOnOk(state);
  const [open, setOpen] = useState(false);
  if (!open) return <button onClick={() => setOpen(true)} className="text-sm text-brand">+ Agregar contacto</button>;
  return (
    <form ref={ref} action={action} className="grid gap-2 sm:grid-cols-2">
      <input type="hidden" name="gym_id" value={gymId} />
      <input name="name" required placeholder="Nombre *" className={field} />
      <input name="role" placeholder="Rol" className={field} />
      <input name="phone" type="tel" placeholder="Teléfono" className={field} />
      <input name="email" type="text" inputMode="email" placeholder="Email (opcional)" className={field} />
      <input name="instagram" placeholder="Instagram" className={field} />
      <button disabled={pending} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg disabled:opacity-60">Agregar</button>
      {state.error && <p className="text-sm text-danger sm:col-span-2">{state.error}</p>}
    </form>
  );
}

export function TrashContactButton({ id, gymId, name }: { id: string; gymId: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} aria-label="Eliminar contacto" className="text-fg-soft hover:text-danger"
      onClick={() => { if (confirm(`¿Eliminar a ${name}?`)) start(() => trashContact(id, gymId)); }}>
      <Trash2 className="size-4" />
    </button>
  );
}

export function DealEditor({ deal, team, plans, lostReasons }: { deal: Deal; team: Profile[]; plans: Plan[]; lostReasons: Lookup[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateDeal, {});

  return (
    <div className="space-y-3 rounded-xl border border-line bg-panel p-4">
      {deal.stage === "ganado" && (
        <p className="rounded-lg bg-ok/15 px-3 py-2 text-sm font-medium text-ok">
          ✓ Es cliente{deal.won_at ? ` desde el ${formatDate(deal.won_at.slice(0, 10))}` : ""}
        </p>
      )}
      <StageQuick dealId={deal.id} stage={deal.stage} lostReasons={lostReasons} size="lg" />
      {deal.stage === "perdido" && deal.lost_reason_id && (
        <p className="text-sm text-danger">Motivo de pérdida o pausa: {lostReasons.find((r) => r.id === deal.lost_reason_id)?.name}{deal.lost_notes ? ` · ${deal.lost_notes}` : ""}</p>
      )}
      <form action={action} className="grid gap-3 sm:grid-cols-3">
        <input type="hidden" name="id" value={deal.id} />
        <Field label="Responsable">
          <select name="owner_id" defaultValue={deal.owner_id ?? ""} className={field}>
            <option value="">Sin responsable</option>
            {team.map((p) => <option key={p.id} value={p.id}>{p.short_name || p.full_name}</option>)}
          </select>
        </Field>
        <Field label="Servicio o producto de interés" className="sm:col-span-2">
          <input name="title" maxLength={160} placeholder="Ej.: app de reservas + cobro de cuotas" defaultValue={deal.title ?? ""} className={field} />
        </Field>
        {plans.length > 0 && (
          <Field label="Plan">
            <select name="plan_id" defaultValue={deal.plan_id ?? ""} className={field}>
              <option value="">Sin definir</option>
              {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Monto estimado (abono mensual)">
          <div className="flex gap-1">
            <select name="currency" defaultValue={deal.currency} className="rounded-lg border border-line bg-bg px-2 text-sm">
              <option>ARS</option><option>USD</option>
            </select>
            <input name="expected_mrr" type="number" min={0} step="0.01" inputMode="decimal" defaultValue={deal.expected_mrr ?? ""} className={field} />
          </div>
        </Field>
        <Field label="Próximo paso"><input name="next_step" maxLength={300} placeholder="Llamar, enviar propuesta…" defaultValue={deal.next_step ?? ""} className={field} /></Field>
        <Field label="Fecha del próximo paso"><input name="next_follow_up" type="date" defaultValue={deal.next_follow_up ?? ""} className={field} /></Field>
        <Field label="Cierre estimado"><input name="expected_close" type="date" defaultValue={deal.expected_close ?? ""} className={field} /></Field>
        <div className="flex items-end">
          <button disabled={pending} className="w-full rounded-lg border border-line px-4 py-2 text-sm font-medium hover:border-brand disabled:opacity-60">
            {pending ? "Guardando…" : state.ok ? "Guardado ✓" : "Guardar"}
          </button>
        </div>
      </form>
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <PastStageForm dealId={deal.id} />
    </div>
  );
}

/** Registrar una etapa por la que pasó y no se cargó (ej.: la primera reunión antes de la demo). */
function PastStageForm({ dealId }: { dealId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addPastStage, {});
  const [open, setOpen] = useState(false);
  const ref = useResetOnOk(state);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm text-brand">
        + Registrar una etapa anterior {state.ok && <span className="text-ok">· Registrada ✓</span>}
      </button>
    );
  }
  return (
    <form ref={ref} action={async (fd) => { await action(fd); }} className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-line p-3">
      <input type="hidden" name="deal_id" value={dealId} />
      <Field label="Etapa por la que pasó">
        <select name="stage" required defaultValue="" className={field}>
          <option value="" disabled>Elegí</option>
          {GROUPS.filter((g) => g.key !== "cliente" && g.key !== "perdido").map((g) => <option key={g.key} value={g.stage}>{g.label}</option>)}
        </select>
      </Field>
      <Field label="Fecha"><input name="date" type="date" required max={todayISO()} className={field} /></Field>
      <button disabled={pending} className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-brand-fg disabled:opacity-60">{pending ? "Guardando…" : "Registrar"}</button>
      <button type="button" onClick={() => setOpen(false)} className="px-2 py-2 text-sm text-fg-soft">Cerrar</button>
      {state.error && <p className="w-full text-sm text-danger">{state.error}</p>}
      {state.ok && <p className="w-full text-sm text-ok">Registrada. Podés cargar otra.</p>}
    </form>
  );
}

export function NewDealButton({ gymId }: { gymId: string }) {
  const [pending, start] = useTransition();
  return <button disabled={pending} onClick={() => start(() => addDeal(gymId))} className="text-sm text-brand">+ Nueva oportunidad</button>;
}

export function TrashGymButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} className="rounded-lg border border-line px-3 py-1.5 text-sm text-fg-soft hover:border-danger hover:text-danger"
      onClick={() => { if (confirm(`¿Eliminar ${name}? Queda 30 días en la papelera.`)) start(() => trashGym(id)); }}>
      Eliminar
    </button>
  );
}

export function GymNotesForm({ id, needs, notes }: { id: string; needs: string | null; notes: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateGymNotes, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <Field label="Necesidad o interés principal"><textarea name="needs" rows={3} defaultValue={needs ?? ""} placeholder="Qué quiere resolver" className={field} /></Field>
      <Field label="Notas"><textarea name="notes" rows={4} defaultValue={notes ?? ""} placeholder="Todo lo que sirva para retomar el vínculo" className={field} /></Field>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-lg border border-line px-4 py-1.5 text-sm font-medium hover:border-brand disabled:opacity-60">
          {pending ? "Guardando…" : state.ok ? "Guardado ✓" : "Guardar"}
        </button>
        {state.error && <p className="text-sm text-danger">{state.error}</p>}
      </div>
    </form>
  );
}
