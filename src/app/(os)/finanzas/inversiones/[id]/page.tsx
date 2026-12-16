import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/supabase/server";
import { idOr404 } from "@/lib/ids";
import { getLookups, listInvestmentMovements } from "@/modules/finanzas/queries";
import { investmentSummary } from "@/modules/finanzas/calc";
import { TYPE_LABEL } from "@/modules/finanzas/constants";
import { InvestmentForm, TrashInvestmentButton } from "@/modules/finanzas/forms";
import { Card, Money } from "@/modules/finanzas/ui";
import { EmptyState } from "@/components/form";
import { formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Inversión" };

const pct = (v: number | null) => (v == null ? "—" : `${Math.round(v * 1000) / 10}%`);

export default async function InversionPage({ params }: PageProps<"/finanzas/inversiones/[id]">) {
  const { supabase } = await requireMember();
  const id = idOr404((await params).id);
  const today = todayISO();
  const [{ investments }, movs] = await Promise.all([getLookups(supabase), listInvestmentMovements(supabase, id)]);
  const inv = investments.find((i) => i.id === id);
  if (!inv) notFound();
  const s = investmentSummary(movs, { today, discountRatePct: inv.discount_rate, residualValue: inv.residual_value, residualOn: inv.residual_on });
  const settled = movs.filter((m) => m.status !== "pendiente").sort((a, b) => a.paid_on!.localeCompare(b.paid_on!));
  const flowRows = settled.reduce<{ m: (typeof settled)[number]; f: number; cum: number }[]>((rows, m) => {
    const f = m.direction === "entrada" ? m.amount_ars : -m.amount_ars;
    return [...rows, { m, f, cum: (rows.at(-1)?.cum ?? 0) + f }];
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/finanzas/inversiones" className="text-sm text-fg-soft hover:text-fg">← Inversiones</Link>
          <h1 className="text-2xl font-semibold">{inv.name}</h1>
          <p className="text-sm text-fg-soft">Desde {formatDate(inv.started_on)}{inv.description ? ` · ${inv.description}` : ""}</p>
        </div>
        <TrashInvestmentButton id={inv.id} name={inv.name} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label="Total invertido" value={<Money value={s.invested} />} hint={<>Costos asociados <Money value={s.costs} /></>} />
        <Card label="Recuperado (flujo neto)" value={<Money value={s.netRecovered} />} hint={`${pct(s.recoveredPct)} del total invertido`} />
        <Card label="Falta recuperar" value={<Money value={s.remaining} />}
          hint={s.paybackOn ? `Recuperada el ${formatDate(s.paybackOn)}` : s.monthsToPayback != null ? `≈ ${s.monthsToPayback} meses al ritmo de los últimos 6` : "Sin ritmo de recupero todavía"} />
        <Card label="Flujo neto acumulado" value={<Money value={s.netCumulative} />} />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Card label={`VAN${inv.discount_rate != null ? ` al ${inv.discount_rate}% anual` : ""}`}
          value={s.npv == null ? "—" : <Money value={s.npv} />}
          hint={inv.discount_rate == null ? "Cargá una tasa de descuento para calcularlo." : "Positivo: la inversión rinde más que la tasa exigida."} />
        <Card label="TIR anual" value={s.irr.rate == null ? "—" : pct(s.irr.rate)}
          hint={s.irr.rate == null
            ? "No existe todavía: hace falta al menos un flujo negativo y uno positivo."
            : s.irr.multiple ? <span className="text-warn">Los flujos cambian de signo más de una vez: puede haber otra TIR. Mirá el VAN.</span>
            : "Calculada con las fechas reales de cada flujo."} />
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">Flujos usados en el cálculo</h2>
        {s.flows.length ? (
          <div className="overflow-x-auto rounded-xl border border-line bg-panel">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-muted text-left text-fg-soft">
                <tr><th className="px-3 py-2 font-medium">Fecha</th><th className="px-3 py-2 font-medium">Concepto</th><th className="px-3 py-2 text-right font-medium">Flujo</th><th className="px-3 py-2 text-right font-medium">Acumulado</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {flowRows.map(({ m, f, cum }) => {
                  return (
                    <tr key={m.id}>
                      <td className="px-3 py-1.5">{formatDate(m.paid_on!)}</td>
                      <td className="px-3 py-1.5"><Link href={`/finanzas/movimientos/${m.id}`} className="hover:text-brand">{m.description}</Link> <span className="text-xs text-fg-soft">· {TYPE_LABEL[m.type]}</span></td>
                      <td className="px-3 py-1.5 text-right"><Money value={f} /></td>
                      <td className="px-3 py-1.5 text-right"><Money value={cum} /></td>
                    </tr>
                  );
                })}
                {inv.residual_value ? (
                  <tr className="text-fg-soft">
                    <td className="px-3 py-1.5">{formatDate(inv.residual_on ?? today)}</td>
                    <td className="px-3 py-1.5">Valor residual estimado (solo para VAN y TIR)</td>
                    <td className="px-3 py-1.5 text-right"><Money value={inv.residual_value} /></td>
                    <td />
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        ) : <EmptyState>Todavía no hay movimientos pagados o cobrados atribuidos a esta inversión.</EmptyState>}
        {movs.some((m) => m.status === "pendiente") && <p className="text-xs text-fg-soft">Hay movimientos pendientes atribuidos: se suman cuando se paguen o cobren.</p>}
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Datos de la inversión</h2>
        <InvestmentForm investment={inv} today={today} />
      </section>
    </div>
  );
}
