import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, listAllForBalances, listBudgets } from "@/modules/finanzas/queries";
import { accountBalances, addMonths, budgetComparison, cashFlow, incomeStatement, monthOf, monthRange, pending } from "@/modules/finanzas/calc";
import { ACCOUNT_KIND_LABEL, formatAmount } from "@/modules/finanzas/constants";
import { Card, FinHeader, Money, monthLabel, monthLong } from "@/modules/finanzas/ui";
import { addDaysISO, formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Finanzas" };

const pct = (v: number | null) => (v == null ? "—" : `${Math.round(v * 100)}%`);
function delta(now: number, before: number) {
  if (!before) return null;
  const d = (now - before) / Math.abs(before);
  return <span className={d >= 0 ? "text-ok" : "text-danger"}>{d >= 0 ? "▲" : "▼"} {Math.abs(Math.round(d * 100))}% vs mes anterior</span>;
}

export default async function FinanzasPage({ searchParams }: PageProps<"/finanzas">) {
  const { supabase } = await requireMember();
  const sp = await searchParams;
  const today = todayISO();
  const current = monthOf(today);
  const month = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? `${sp.mes}-01` : current;
  const monthEnd = addDaysISO(addMonths(month, 1), -1);
  const yearStart = `${month.slice(0, 4)}-01-01`;

  const [{ accounts, categories }, { movements, transfers }, budgets] = await Promise.all([
    getLookups(supabase), listAllForBalances(supabase), listBudgets(supabase, month),
  ]);
  const byPeriod = (from: string, to: string) => movements.filter((m) => m.period >= from && m.period <= to);

  const r = incomeStatement(byPeriod(month, month), categories);
  const budgetRows = budgetComparison(byPeriod(month, month), categories, budgets);
  const budgetAlerts = budgetRows.filter((x) => x.alert).length;
  const budgetedCosts = budgetRows.filter((x) => x.budget != null && x.type !== "ingreso").reduce((a, x) => a + x.budget!, 0);
  const budgetedSales = budgetRows.filter((x) => x.budget != null && x.type === "ingreso").reduce((a, x) => a + x.budget!, 0);
  const prev = incomeStatement(byPeriod(addMonths(month, -1), addMonths(month, -1)), categories);
  const ytd = incomeStatement(byPeriod(yearStart, month), categories);
  const cash = cashFlow(movements, transfers, accounts, month, monthEnd);
  const cashYtd = cashFlow(movements, transfers, accounts, yearStart, monthEnd);
  const balances = accountBalances(accounts, movements, transfers);
  const pend = pending(movements, today);
  const taxesSoon = movements
    .filter((m) => m.status === "pendiente" && m.type === "impuesto" && (!m.due_date || m.due_date <= addDaysISO(today, 30)))
    .sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));

  const months = monthRange(addMonths(month, -5), month);
  const series = months.map((p) => ({ p, r: incomeStatement(byPeriod(p, p), categories), c: cashFlow(movements, transfers, accounts, p, addDaysISO(addMonths(p, 1), -1)) }));
  const rows: [string, (x: ReturnType<typeof incomeStatement>) => number, string?][] = [
    ["Ventas e ingresos", (x) => x.ventas, "font-medium"],
    ["Costos directos", (x) => -x.costosDirectos],
    ["Margen bruto", (x) => x.margenBruto, "font-medium"],
    ["Gastos operativos", (x) => -x.gastosOperativos],
    ["Resultado operativo", (x) => x.resultadoOperativo, "font-medium"],
    ["Impuestos", (x) => -x.impuestos],
    ["Resultado neto", (x) => x.resultadoNeto, "font-semibold"],
    ["Costos variables", (x) => -x.variables, "text-fg-soft"],
    ["Costos fijos", (x) => -x.fijos, "text-fg-soft"],
    ["Margen de contribución", (x) => x.margenContribucion, "text-fg-soft"],
    ["Inversiones (fuera de resultado)", (x) => -x.inversionNeta, "text-fg-soft"],
    ["Préstamos neto (fuera de resultado)", (x) => x.prestamosNeto, "text-fg-soft"],
    ["Retiros de socios (fuera de resultado)", (x) => -x.retiros, "text-fg-soft"],
  ];
  const nav = (p: string) => `/finanzas?mes=${p.slice(0, 7)}`;

  return (
    <div className="space-y-6">
      <FinHeader active="/finanzas" action={<Link href="/finanzas/movimientos/nuevo" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg">+ Movimiento</Link>} />

      <div className="flex items-center gap-2 text-sm">
        <Link href={nav(addMonths(month, -1))} className="rounded-md border border-line px-2 py-1">←</Link>
        <span className="min-w-36 text-center font-medium capitalize">{monthLong(month)}</span>
        <Link href={nav(addMonths(month, 1))} className="rounded-md border border-line px-2 py-1">→</Link>
        {month !== current && <Link href="/finanzas" className="text-brand">Hoy</Link>}
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">Resultado del mes <span className="text-sm font-normal text-fg-soft">· devengado, por período</span></h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card label="Ventas e ingresos" value={<Money value={r.ventas} />} hint={delta(r.ventas, prev.ventas)} />
          <Card label="Margen bruto" value={<Money value={r.margenBruto} />} hint={`Contribución ${pct(r.margenContribucionPct)}`} />
          <Card label="Resultado operativo" value={<Money value={r.resultadoOperativo} />} hint={delta(r.resultadoOperativo, prev.resultadoOperativo)} />
          <Card label="Resultado neto" value={<Money value={r.resultadoNeto} />} hint={<>Acumulado {month.slice(0, 4)}: <Money value={ytd.resultadoNeto} /></>} />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Caja del mes <span className="text-sm font-normal text-fg-soft">· lo que entró y salió de verdad</span></h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card label="Cobros" value={<Money value={cash.cobros} />} tone="text-ok" />
          <Card label="Pagos" value={<Money value={cash.pagos} />} hint={cash.pagosTarjeta ? <>incluye tarjeta <Money value={cash.pagosTarjeta} /></> : undefined} />
          <Card label="Flujo neto" value={<Money value={cash.neto} />} hint={<>Acumulado {month.slice(0, 4)}: <Money value={cashYtd.neto} /></>} />
          <Card label="Por cobrar / por pagar" value={<><Money value={pend.porCobrar} className="text-ok" /> / <Money value={pend.porPagar} /></>}
            hint={pend.porCobrarVencido || pend.porPagarVencido ? <span className="text-danger">Vencido: cobrar <Money value={pend.porCobrarVencido} /> · pagar <Money value={pend.porPagarVencido} /></span> : "Nada vencido"} />
        </div>
        <p className="text-xs text-fg-soft">El resultado y la caja no son lo mismo: una venta sin cobrar suma al resultado pero todavía no es plata disponible, y una compra con tarjeta resta al resultado pero sale de caja cuando pagás el resumen.</p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="space-y-2">
          <h2 className="font-semibold">Últimos 6 meses</h2>
          <div className="overflow-x-auto rounded-xl border border-line bg-panel">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted text-left text-fg-soft">
                <tr>
                  <th className="px-3 py-2 font-medium" />
                  {series.map((s) => <th key={s.p} className={`px-3 py-2 text-right font-medium ${s.p === month ? "text-fg" : ""}`}>{monthLabel(s.p)}</th>)}
                  <th className="px-3 py-2 text-right font-medium">Acum. {month.slice(0, 4)}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(([label, f, cls]) => (
                  <tr key={label} className={cls}>
                    <td className="px-3 py-1.5">{label}</td>
                    {series.map((s) => <td key={s.p} className="px-3 py-1.5 text-right"><Money value={f(s.r)} /></td>)}
                    <td className="px-3 py-1.5 text-right"><Money value={f(ytd)} /></td>
                  </tr>
                ))}
                <tr className="bg-muted/50">
                  <td className="px-3 py-1.5 font-medium">Flujo de caja neto</td>
                  {series.map((s) => <td key={s.p} className="px-3 py-1.5 text-right"><Money value={s.c.neto} /></td>)}
                  <td className="px-3 py-1.5 text-right"><Money value={cashYtd.neto} /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-6">
          <section className="space-y-2">
            <h2 className="font-semibold">Saldos por cuenta</h2>
            <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
              {accounts.filter((a) => a.is_active).map((a) => {
                const b = balances.get(a.id) ?? 0;
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <span>{a.name} <span className="text-xs text-fg-soft">· {ACCOUNT_KIND_LABEL[a.kind]}</span></span>
                    <span className={`tabular-nums ${b < 0 ? "text-danger" : ""}`}>
                      {a.kind === "tarjeta_credito" && b < 0 ? `Deuda ${formatAmount(-b, a.currency)}` : formatAmount(b, a.currency)}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="text-xs text-fg-soft">Saldo inicial cargado en Cuentas y categorías + movimientos cobrados/pagados + transferencias.</p>
          </section>

          <section className="space-y-2">
            <h2 className="font-semibold">Impuestos y obligaciones próximas</h2>
            {taxesSoon.length ? (
              <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
                {taxesSoon.map((m) => (
                  <li key={m.id}>
                    <Link href={`/finanzas/movimientos/${m.id}`} className="flex justify-between gap-3 px-4 py-2.5 text-sm hover:bg-muted">
                      <span>{m.description}</span>
                      <span className={`tabular-nums ${m.due_date && m.due_date < today ? "text-danger" : "text-fg-soft"}`}>
                        {m.due_date ? formatDate(m.due_date) : "sin fecha"} · <Money value={m.amount_ars} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-fg-soft">No hay impuestos pendientes en los próximos 30 días.</p>}
            <Link href="/finanzas/movimientos?estado=pendientes" className="text-sm text-brand">Ver todos los pendientes</Link>
          </section>
        </div>
      </div>
      <Link href={`/finanzas/presupuesto?mes=${month.slice(0, 7)}`} className="block rounded-xl border border-line bg-panel p-4 hover:border-brand">
        <p className="font-semibold">Presupuesto de {monthLong(month)}</p>
        {budgets.length ? (
          <p className="text-sm text-fg-soft">
            Ventas <Money value={r.ventas} className="text-fg" /> de <Money value={budgetedSales} /> presupuestadas · costos y gastos{" "}
            <Money value={r.costosDirectos + r.gastosOperativos + r.impuestos} className="text-fg" /> de <Money value={budgetedCosts} />
            {budgetAlerts ? <span className="text-danger"> · {budgetAlerts} desvío{budgetAlerts === 1 ? "" : "s"} de más del 10%</span> : <span className="text-ok"> · dentro de lo previsto</span>}
          </p>
        ) : <p className="text-sm text-fg-soft">Todavía no cargaste presupuesto para este mes.</p>}
      </Link>
    </div>
  );
}
