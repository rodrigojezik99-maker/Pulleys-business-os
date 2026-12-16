import type { Metadata } from "next";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, listAllForBalances } from "@/modules/finanzas/queries";
import { accountBalances, addMonths, breakEven, cashProjection, incomeStatement, monthOf, monthRange } from "@/modules/finanzas/calc";
import { formatAmount } from "@/modules/finanzas/constants";
import { Card, FinHeader, Money, monthLabel } from "@/modules/finanzas/ui";
import { field } from "@/components/form";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Equilibrio y proyección" };

const pct = (v: number | null) => (v == null ? "—" : `${Math.round(v * 100)}%`);
const intParam = (v: unknown, def: number, min: number, max: number) => {
  const n = typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(Math.max(Math.round(n), min), max) : def;
};

export default async function ProyeccionPage({ searchParams }: PageProps<"/finanzas/proyeccion">) {
  const { supabase } = await requireMember();
  const sp = await searchParams;
  const today = todayISO();
  const current = monthOf(today);
  const variation = intParam(sp.var, 20, 0, 90);
  const horizon = intParam(sp.meses, 6, 1, 18);
  const [{ accounts, categories }, { movements, transfers }] = await Promise.all([getLookups(supabase), listAllForBalances(supabase)]);

  // Base: promedio de los últimos 3 meses cerrados (devengado).
  const baseMonths = monthRange(addMonths(current, -3), addMonths(current, -1));
  const base = incomeStatement(movements.filter((m) => m.period >= baseMonths[0] && m.period <= baseMonths[2]), categories);
  const avg = (n: number) => Math.round((n / 3) * 100) / 100;
  const sales = avg(base.ventas), variable = avg(base.variables), fixed = avg(base.fijos);
  const paidClients = new Set(movements.filter((m) => m.type === "ingreso" && m.period >= baseMonths[0] && m.period <= baseMonths[2] && m.party_id).map((m) => `${m.period}|${m.party_id}`)).size;
  const autoUnits = paidClients ? Math.round((paidClients / 3) * 10) / 10 : null;
  const units = typeof sp.unidades === "string" && Number(sp.unidades) > 0 ? Number(sp.unidades) : autoUnits;
  const be = breakEven({ sales, variable, fixed, units });

  // Caja inicial: cuentas líquidas en ARS + USD al último tipo de cambio usado.
  const balances = accountBalances(accounts, movements, transfers);
  const lastFx = [...movements].filter((m) => m.currency === "USD" && m.fx_rate).sort((a, b) => b.occurred_on.localeCompare(a.occurred_on))[0]?.fx_rate ?? null;
  const liquid = accounts.filter((a) => a.kind !== "tarjeta_credito");
  const usdBalance = liquid.filter((a) => a.currency === "USD").reduce((s, a) => s + (balances.get(a.id) ?? 0), 0);
  const startBalance = liquid.filter((a) => a.currency === "ARS").reduce((s, a) => s + (balances.get(a.id) ?? 0), 0) + (lastFx ? usdBalance * lastFx : 0);
  const cardDebt = -accounts.filter((a) => a.kind === "tarjeta_credito").reduce((s, a) => s + Math.min(balances.get(a.id) ?? 0, 0), 0);

  // Pendientes atrasados (de períodos ya cerrados) + deuda de tarjeta. Los de períodos futuros se asumen dentro del ritmo base.
  const pending = [
    ...movements.filter((m) => m.status === "pendiente" && m.period < current)
      .map((m) => ({ month: m.due_date ? monthOf(m.due_date) : current, amount: m.direction === "entrada" ? m.amount_ars : -m.amount_ars })),
    ...(cardDebt > 0 ? [{ month: current, amount: -cardDebt }] : []),
  ];
  const baseIn = sales, baseOut = avg(base.costosDirectos + base.gastosOperativos + base.impuestos);
  const months = monthRange(current, addMonths(current, horizon - 1));
  const scenarios = [
    { key: "Pesimista", pct: -variation / 100 },
    { key: "Base", pct: 0 },
    { key: "Optimista", pct: variation / 100 },
  ].map((s) => ({ ...s, rows: cashProjection({ startBalance, months, baseIn, baseOut, scenarioPct: s.pct, pending }) }));

  return (
    <div className="space-y-8">
      <FinHeader active="/finanzas/proyeccion" />

      <section className="space-y-3">
        <h2 className="font-semibold">Punto de equilibrio <span className="text-sm font-normal text-fg-soft">· promedio de {baseMonths.map(monthLabel).join(", ")}</span></h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card label="Ventas promedio / mes" value={<Money value={sales} />} hint={`Margen de contribución ${pct(be.mcPct)}`} />
          <Card label="Costos fijos / mes" value={<Money value={fixed} />} hint={<>Variables <Money value={variable} /></>} />
          <Card label="Ventas de equilibrio" value={be.salesBE == null ? "—" : <Money value={be.salesBE} />}
            hint={be.safetyMargin == null ? "Faltan ventas con margen positivo" : <span className={be.safetyMargin >= 0 ? "text-ok" : "text-danger"}>Margen de seguridad {pct(be.safetyMargin)}</span>} />
          <Card label="Clientes de equilibrio" value={be.unitsBE == null ? "—" : Math.ceil(be.unitsBE)}
            hint={units ? <>Hoy {units} · abono medio <Money value={be.unitPrice ?? 0} /></> : "Asigná clientes a los ingresos para calcularlo"} />
        </div>
        <form className="flex flex-wrap items-end gap-2 text-sm">
          <label className="space-y-1"><span className="block text-xs text-fg-soft">Clientes que pagan por mes {autoUnits ? `(detectados: ${autoUnits})` : ""}</span>
            <input name="unidades" inputMode="decimal" defaultValue={typeof sp.unidades === "string" ? sp.unidades : ""} placeholder={autoUnits ? String(autoUnits) : "Ej.: 12"} className={`${field} w-40`} />
          </label>
          <input type="hidden" name="var" value={variation} />
          <input type="hidden" name="meses" value={horizon} />
          <button className="rounded-lg border border-line px-3 py-2">Recalcular</button>
        </form>
        <p className="text-xs text-fg-soft">
          Ventas de equilibrio = costos fijos ÷ % de margen de contribución. Clientes de equilibrio = costos fijos ÷ (abono medio − costo variable por cliente).
          Supone que la mezcla de ventas de esos meses se mantiene. Fijo o variable se define en cada categoría.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Proyección de caja</h2>
        <form className="flex flex-wrap items-end gap-2 text-sm">
          <label className="space-y-1"><span className="block text-xs text-fg-soft">Variación de cobros por escenario (%)</span>
            <input name="var" type="number" min={0} max={90} defaultValue={variation} className={`${field} w-28`} />
          </label>
          <label className="space-y-1"><span className="block text-xs text-fg-soft">Meses</span>
            <input name="meses" type="number" min={1} max={18} defaultValue={horizon} className={`${field} w-24`} />
          </label>
          {typeof sp.unidades === "string" && <input type="hidden" name="unidades" value={sp.unidades} />}
          <button className="rounded-lg border border-line px-3 py-2">Recalcular</button>
        </form>
        <p className="text-sm text-fg-soft">
          Caja inicial <Money value={startBalance} className="font-medium text-fg" />
          {usdBalance ? <> (incluye {formatAmount(usdBalance, "USD")} {lastFx ? `a ${lastFx} ARS` : "sin convertir: falta un tipo de cambio"})</> : null}
          {cardDebt > 0 && <> · deuda de tarjeta <Money value={cardDebt} /> a pagar este mes</>}.
          Ritmo base por mes: cobros <Money value={baseIn} />, pagos <Money value={baseOut} />.
        </p>
        <div className="overflow-x-auto rounded-xl border border-line bg-panel">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-muted text-left text-fg-soft">
              <tr><th className="px-3 py-2 font-medium">Saldo a fin de mes</th>{months.map((m) => <th key={m} className="px-3 py-2 text-right font-medium">{monthLabel(m)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {scenarios.map((s) => (
                <tr key={s.key} className={s.key === "Base" ? "font-medium" : ""}>
                  <td className="px-3 py-1.5">{s.key}{s.pct ? ` (${s.pct > 0 ? "+" : ""}${Math.round(s.pct * 100)}% cobros)` : ""}</td>
                  {s.rows.map((r) => <td key={r.month} className="px-3 py-1.5 text-right"><Money value={r.end} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-fg-soft">
          Base: promedio devengado de los últimos 3 meses cerrados. Se suman los pendientes atrasados en su mes de vencimiento y la deuda actual de la tarjeta.
          Los pendientes de este mes en adelante se consideran parte del ritmo base para no contarlos dos veces. Es una estimación, no un compromiso.
        </p>
      </section>
    </div>
  );
}
