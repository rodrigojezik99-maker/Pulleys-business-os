"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { field, primaryButton } from "@/components/form";
import {
  addContribution, addFixedCost, addGym, removeContribution, removeFixedCost, removeGym, updateFixedCost, updateGym,
  type FormState,
} from "./actions";
import type { FinFixedCost, FinGym } from "./queries";
import { rateAt, type Month } from "./calc";
import { formatARS } from "./ui";

const cell = "w-full min-w-20 rounded-xl border border-transparent bg-muted px-3 py-2 text-right font-medium tabular-nums outline-none hover:border-line focus:border-brand-ink focus:bg-bg";
/** Campo de formulario con ancho propio (field trae w-full). */
const f = (w: string) => field.replace("w-full", w);
const fmtInput = (n: number) => (n ? new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(n) : "");

/** Campo de importe que guarda solo al salir (o con Enter). */
function AmountCell({ value, label, onSave }: { value: number; label: string; onSave: (v: string) => Promise<void> }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  return (
    <input aria-label={label} inputMode="decimal" defaultValue={fmtInput(value)} placeholder="0"
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      onBlur={(e) => {
        const v = e.currentTarget.value;
        if (v === fmtInput(value)) return;
        start(async () => { try { await onSave(v); setError(false); } catch { setError(true); } });
      }}
      className={`${cell} ${pending ? "opacity-50" : ""} ${error ? "border-danger" : ""}`} />
  );
}

function useResetOnOk(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return ref;
}

const ALL_MONTHS = "\n\nSe borra de todos los meses. Si dejó de correr desde un mes, mejor tocá «Activo» para darlo de baja.";

function DeleteButton({ label, note = "", onConfirm }: { label: string; note?: string; onConfirm: () => Promise<void> }) {
  const [pending, start] = useTransition();
  return (
    <button aria-label={`Eliminar ${label}`} disabled={pending}
      onClick={() => { if (confirm(`¿Eliminar «${label}»?${note}`)) start(onConfirm); }}
      className="grid size-9 shrink-0 place-items-center rounded-full text-fg-soft hover:bg-muted hover:text-danger"><Trash2 className="size-4" /></button>
  );
}

function ActiveToggle({ active, onToggle }: { active: boolean; onToggle: () => Promise<void> }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} onClick={() => start(onToggle)}
      title={active ? "Dar de baja desde este mes" : "Reactivar desde este mes"}
      className={`shrink-0 whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium ${active ? "bg-ok/10 text-ok" : "bg-muted text-fg-soft"}`}>
      {active ? "Activo" : "De baja"}
    </button>
  );
}

// ---------------------------------------------------------------- Gimnasios
export function GymTable({ gyms, crmGyms, month }: { gyms: FinGym[]; crmGyms: { id: string; name: string }[]; month: Month }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addGym, {});
  const ref = useResetOnOk(state);
  const [name, setName] = useState("");
  const crmMatch = crmGyms.find((g) => g.name.toLowerCase() === name.trim().toLowerCase());
  const rows = gyms.flatMap((g) => { const r = rateAt(g.rates, month); return r ? [{ ...g, ...r }] : []; });
  return (
    <div className="overflow-clip rounded-3xl border border-line bg-panel">
      <ul className="divide-y divide-line">
        {rows.map((g) => {
          const left = g.monthly_fee - g.monthly_cost;
          return (
            <li key={`${g.id}-${month}`} className={`grid grid-cols-2 items-center gap-x-3 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_10rem_10rem_auto] md:gap-x-4 md:px-5 ${g.is_active ? "" : "opacity-55"}`}>
              <div className="col-span-2 flex items-baseline justify-between gap-3 md:col-span-1 md:block">
                <p className="font-semibold">{g.name}</p>
                <p className={`text-sm ${left < 0 ? "text-danger" : "text-ok"}`}>{left < 0 ? "Pierde" : "Deja"} {formatARS(Math.abs(left))}</p>
              </div>
              <label className="text-sm text-fg-soft">Paga<AmountCell label={`Abono de ${g.name}`} value={g.monthly_fee} onSave={(v) => updateGym({ id: g.id, month, monthly_fee: v })} /></label>
              <label className="text-sm text-fg-soft">Cuesta<AmountCell label={`Costo de ${g.name}`} value={g.monthly_cost} onSave={(v) => updateGym({ id: g.id, month, monthly_cost: v })} /></label>
              <span className="col-span-2 flex items-center justify-end gap-1 md:col-span-1">
                <ActiveToggle active={g.is_active} onToggle={() => updateGym({ id: g.id, month, is_active: !g.is_active })} />
                <DeleteButton label={g.name} note={ALL_MONTHS} onConfirm={() => removeGym(g.id)} />
              </span>
            </li>
          );
        })}
      </ul>
      <form ref={ref} action={action} className="flex flex-wrap items-center gap-2 border-t border-line p-4">
        <input name="name" required maxLength={160} placeholder="Nombre del gimnasio" list="crm-gyms" value={name}
          onChange={(e) => setName(e.target.value)} className={f("w-56 flex-1")} />
        <datalist id="crm-gyms">{crmGyms.map((g) => <option key={g.id} value={g.name} />)}</datalist>
        <input type="hidden" name="gym_id" value={crmMatch?.id ?? ""} />
        <input type="hidden" name="month" value={month} />
        <input name="monthly_fee" inputMode="decimal" placeholder="Paga por mes" className={f("w-36")} />
        <input name="monthly_cost" inputMode="decimal" placeholder="Nos cuesta por mes" className={f("w-40")} />
        <button disabled={pending} onClick={() => setTimeout(() => setName(""), 0)} className={primaryButton}>Agregar</button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
      </form>
    </div>
  );
}

// ---------------------------------------------------------------- Costos fijos
export function FixedCostTable({ costs, month }: { costs: FinFixedCost[]; month: Month }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addFixedCost, {});
  const ref = useResetOnOk(state);
  const rows = costs.flatMap((c) => { const r = rateAt(c.rates, month); return r ? [{ ...c, ...r }] : []; });
  return (
    <div className="rounded-3xl border border-line bg-panel">
      <ul className="divide-y divide-line">
        {rows.map((c) => (
          <li key={`${c.id}-${month}`} className={`flex items-center gap-2 px-4 py-2.5 md:px-5 ${c.is_active ? "" : "opacity-55"}`}>
            <span className="min-w-0 flex-1 font-semibold">{c.name}</span>
            <span className="w-28 md:w-40"><AmountCell label={`Monto de ${c.name}`} value={c.amount} onSave={(v) => updateFixedCost({ id: c.id, month, amount: v })} /></span>
            <ActiveToggle active={c.is_active} onToggle={() => updateFixedCost({ id: c.id, month, is_active: !c.is_active })} />
            <DeleteButton label={c.name} note={ALL_MONTHS} onConfirm={() => removeFixedCost(c.id)} />
          </li>
        ))}
      </ul>
      <form ref={ref} action={action} className="flex flex-wrap items-center gap-2 border-t border-line p-4">
        <input name="name" required maxLength={120} placeholder="Ej.: Sueldos, servidores, contador…" className={f("w-56 flex-1")} />
        <input name="amount" inputMode="decimal" required placeholder="Por mes" className={f("w-36")} />
        <input type="hidden" name="month" value={month} />
        <button disabled={pending} className={primaryButton}>Agregar</button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
      </form>
    </div>
  );
}

// ---------------------------------------------------------------- Inversión
export function ContributionForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addContribution, {});
  const ref = useResetOnOk(state);
  const [currency, setCurrency] = useState<"ARS" | "USD">("ARS");
  return (
    <form ref={ref} action={action} className="flex flex-wrap items-center gap-2">
      <input name="occurred_on" type="date" required defaultValue={today} aria-label="Fecha" className={f("w-40")} />
      <input name="description" required maxLength={300} placeholder="En qué se invirtió" className={f("w-56 flex-1")} />
      <select name="currency" value={currency} onChange={(e) => setCurrency(e.target.value as "ARS" | "USD")} aria-label="Moneda" className={f("w-24")}>
        <option>ARS</option><option>USD</option>
      </select>
      <input name="amount" required inputMode="decimal" placeholder="Monto" className={f("w-32")} />
      {currency === "USD" && <input name="fx_rate" required inputMode="decimal" placeholder="Dólar a $" className={f("w-28")} />}
      <button disabled={pending} className={primaryButton}>Agregar aporte</button>
      {state.error && <span className="text-sm text-danger">{state.error}</span>}
    </form>
  );
}

export function RemoveContribution({ id, label }: { id: string; label: string }) {
  return <DeleteButton label={label} onConfirm={() => removeContribution(id)} />;
}
