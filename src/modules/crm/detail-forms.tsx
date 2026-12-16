"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { addActivity, addContact, addDeal, moveDeal, trashContact, trashGym, updateDeal, type FormState } from "./actions";
import { ACTIVITY_LABEL, ACTIVITY_TYPES, STAGES, STAGE_LABEL, type Deal, type Lookup, type Plan, type Stage } from "./constants";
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
      <Field label="Tipo">
        <select name="type" defaultValue="llamada" className={field}>
          {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{ACTIVITY_LABEL[t]}</option>)}
        </select>
      </Field>
      <Field label="Cuándo"><input name="occurred_at" type="datetime-local" className={field} /></Field>
      <Field label="Próximo seguimiento"><input name="next_follow_up" type="date" className={field} /></Field>
      {openDeals.length > 1 && (
        <Field label="Oportunidad" className="sm:col-span-3">
          <select name="deal_id" className={field}>
            {openDeals.map((d) => <option key={d.id} value={d.id}>{d.title || (d.stage === "ganado" ? "Cliente" : STAGE_LABEL[d.stage])}</option>)}
          </select>
        </Field>
      )}
      {openDeals.length === 1 && <input type="hidden" name="deal_id" value={openDeals[0].id} />}
      <Field label="Qué pasó *" className="sm:col-span-3"><textarea name="summary" rows={3} required className={field} /></Field>
      <Field label="Resultado" className="sm:col-span-2"><input name="outcome" className={field} /></Field>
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
      <input name="email" type="email" placeholder="Email" className={field} />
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
  const [moving, start] = useTransition();
  const [lostOpen, setLostOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function changeStage(stage: Stage) {
    if (stage === "perdido") { setLostOpen(true); return; }
    start(async () => { try { await moveDeal({ id: deal.id, stage }); } catch (e) { setError((e as Error).message); } });
  }

  return (
    <div className="space-y-3 rounded-xl border border-line bg-panel p-4">
      {deal.stage === "ganado" ? (
        <p className="rounded-lg bg-ok/15 px-3 py-2 text-sm font-medium text-ok">
          ✓ Es cliente{deal.won_at ? ` desde el ${formatDate(deal.won_at.slice(0, 10))}` : ""}
        </p>
      ) : deal.stage !== "perdido" && (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={moving} onClick={() => changeStage("ganado")}
            className="rounded-lg bg-ok px-4 py-2 text-sm font-semibold text-black disabled:opacity-60">
            ✓ Ya es cliente
          </button>
          <button type="button" disabled={moving} onClick={() => changeStage("perdido")}
            className="rounded-lg border border-line px-4 py-2 text-sm text-fg-soft hover:border-danger hover:text-danger disabled:opacity-60">
            Se perdió
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-fg-soft">Etapa</span>
        <select value={deal.stage} disabled={moving} onChange={(e) => changeStage(e.target.value as Stage)}
          className="rounded-lg border border-line bg-bg px-3 py-1.5 text-sm font-medium">
          {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
        </select>
        {deal.stage === "perdido" && deal.lost_reason_id && (
          <span className="text-sm text-danger">Motivo: {lostReasons.find((r) => r.id === deal.lost_reason_id)?.name}{deal.lost_notes ? ` · ${deal.lost_notes}` : ""}</span>
        )}
      </div>
      {lostOpen && (
        <form className="flex flex-wrap gap-2" action={(fd) => {
          setLostOpen(false);
          start(async () => {
            try { await moveDeal({ id: deal.id, stage: "perdido", lost_reason_id: String(fd.get("lost_reason_id")), lost_notes: String(fd.get("lost_notes") || "") }); }
            catch (e) { setError((e as Error).message); }
          });
        }}>
          <select name="lost_reason_id" required defaultValue="" className="rounded-lg border border-line bg-bg px-3 py-1.5 text-sm">
            <option value="" disabled>Motivo de pérdida</option>
            {lostReasons.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <input name="lost_notes" placeholder="Detalle" className="flex-1 rounded-lg border border-line bg-bg px-3 py-1.5 text-sm" />
          <button className="rounded-lg bg-danger px-3 py-1.5 text-sm text-white">Confirmar</button>
          <button type="button" onClick={() => setLostOpen(false)} className="px-2 text-sm text-fg-soft">Cancelar</button>
        </form>
      )}
      <form action={action} className="grid gap-3 sm:grid-cols-3">
        <input type="hidden" name="id" value={deal.id} />
        <Field label="Responsable">
          <select name="owner_id" defaultValue={deal.owner_id ?? ""} className={field}>
            <option value="">Sin responsable</option>
            {team.map((p) => <option key={p.id} value={p.id}>{p.short_name || p.full_name}</option>)}
          </select>
        </Field>
        <Field label="Plan">
          <select name="plan_id" defaultValue={deal.plan_id ?? ""} className={field}>
            <option value="">Sin definir</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Abono mensual esperado">
          <div className="flex gap-1">
            <select name="currency" defaultValue={deal.currency} className="rounded-lg border border-line bg-bg px-2 text-sm">
              <option>ARS</option><option>USD</option>
            </select>
            <input name="expected_mrr" type="number" min={0} step="0.01" inputMode="decimal" defaultValue={deal.expected_mrr ?? ""} className={field} />
          </div>
        </Field>
        <Field label="Próximo seguimiento"><input name="next_follow_up" type="date" defaultValue={deal.next_follow_up ?? ""} className={field} /></Field>
        <Field label="Cierre estimado"><input name="expected_close" type="date" defaultValue={deal.expected_close ?? ""} className={field} /></Field>
        <div className="flex items-end">
          <button disabled={pending} className="w-full rounded-lg border border-line px-4 py-2 text-sm font-medium hover:border-brand disabled:opacity-60">
            {pending ? "Guardando…" : state.ok ? "Guardado ✓" : "Guardar"}
          </button>
        </div>
      </form>
      {(state.error || error) && <p className="text-sm text-danger">{state.error || error}</p>}
    </div>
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
