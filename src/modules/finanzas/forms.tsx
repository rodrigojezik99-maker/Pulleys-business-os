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

const cell = "w-full min-w-16 rounded-md border border-transparent bg-transparent px-2 py-1 text-right tabular-nums outline-none hover:border-line focus:border-brand focus:bg-bg";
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
      className="rounded-md p-1 text-fg-soft hover:text-danger"><Trash2 className="size-4" /></button>
  );
}

function ActiveToggle({ active, onToggle }: { active: boolean; onToggle: () => Promise<void> }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} onClick={() => start(onToggle)}
      title={active ? "Dar de baja desde este mes" : "Reactivar desde este mes"}
      className={`rounded-full px-2 py-0.5 text-xs ${active ? "bg-ok/15 text-ok" : "bg-muted text-fg-soft"}`}>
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
    <div className="overflow-x-auto rounded-xl border border-line bg-panel">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left text-fg-soft">
          <tr>
            <th className="px-3 py-2 font-medium">Gimnasio</th>
            <th className="px-3 py-2 text-right font-medium">Paga<span className="hidden sm:inline"> por mes</span></th>
            <th className="px-3 py-2 text-right font-medium">Cuesta<span className="hidden sm:inline"> por mes</span></th>
            <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Deja</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((g) => (
            <tr key={`${g.id}-${month}`} className={g.is_active ? "" : "opacity-50"}>
              <td className="px-3 py-1.5">{g.name}</td>
              <td className="px-1 py-1"><AmountCell label={`Abono de ${g.name}`} value={g.monthly_fee} onSave={(v) => updateGym({ id: g.id, month, monthly_fee: v })} /></td>
              <td className="px-1 py-1"><AmountCell label={`Costo de ${g.name}`} value={g.monthly_cost} onSave={(v) => updateGym({ id: g.id, month, monthly_cost: v })} /></td>
              <td className={`hidden px-3 py-1.5 text-right tabular-nums sm:table-cell ${g.monthly_fee - g.monthly_cost < 0 ? "text-danger" : "text-ok"}`}>{formatARS(g.monthly_fee - g.monthly_cost)}</td>
              <td className="px-3 py-1.5">
                <span className="flex items-center justify-end gap-1">
                  <ActiveToggle active={g.is_active} onToggle={() => updateGym({ id: g.id, month, is_active: !g.is_active })} />
                  <DeleteButton label={g.name} note={ALL_MONTHS} onConfirm={() => removeGym(g.id)} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form ref={ref} action={action} className="flex flex-wrap items-center gap-2 border-t border-line p-3">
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
    <div className="rounded-xl border border-line bg-panel">
      <ul className="divide-y divide-line">
        {rows.map((c) => (
          <li key={`${c.id}-${month}`} className={`flex items-center gap-2 px-3 py-1.5 text-sm ${c.is_active ? "" : "opacity-50"}`}>
            <span className="flex-1">{c.name}</span>
            <span className="w-36"><AmountCell label={`Monto de ${c.name}`} value={c.amount} onSave={(v) => updateFixedCost({ id: c.id, month, amount: v })} /></span>
            <ActiveToggle active={c.is_active} onToggle={() => updateFixedCost({ id: c.id, month, is_active: !c.is_active })} />
            <DeleteButton label={c.name} note={ALL_MONTHS} onConfirm={() => removeFixedCost(c.id)} />
          </li>
        ))}
      </ul>
      <form ref={ref} action={action} className="flex flex-wrap items-center gap-2 border-t border-line p-3">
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
