import type { Metadata } from "next";
import { requireMember } from "@/lib/supabase/server";
import { getFinanzas } from "@/modules/finanzas/queries";
import { breakEvenGyms, monthEstimate } from "@/modules/finanzas/calc";
import { ContributionForm, FixedCostTable, GymTable, RemoveContribution } from "@/modules/finanzas/forms";
import { Card, Money, formatARS } from "@/modules/finanzas/ui";
import { formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Finanzas" };

export default async function FinanzasPage() {
  const { supabase } = await requireMember();
  const today = todayISO();
  const { gyms, fixed, contributions, crmGyms } = await getFinanzas(supabase);
  const m = monthEstimate(gyms, fixed);
  const be = breakEvenGyms(gyms, fixed);
  const invested = contributions.reduce((a, c) => a + c.amount_ars, 0);
  const investedThisMonth = contributions.filter((c) => c.occurred_on.slice(0, 7) === today.slice(0, 7)).reduce((a, c) => a + c.amount_ars, 0);
  const progress = be.necesarios ? Math.min(m.gimnasios / be.necesarios, 1) : 0;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold">Finanzas</h1>
        <p className="text-sm text-fg-soft">Cuánto genera Pulleys por mes, cuánto llevamos invertido y cuántos gimnasios necesitamos para cubrir los costos.</p>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label="Este mes genera" value={<Money value={m.resultado} />} tone={m.resultado >= 0 ? "text-ok" : ""}
          hint="Abonos − costos por gimnasio − costos fijos" />
        <Card label="Ingresos del mes" value={<Money value={m.ingresos} />} hint={`${m.gimnasios} gimnasio${m.gimnasios === 1 ? "" : "s"} activo${m.gimnasios === 1 ? "" : "s"}`} />
        <Card label="Costos del mes" value={<Money value={m.costosGimnasios + m.costosFijos} />}
          hint={<>Gimnasios <Money value={m.costosGimnasios} /> · fijos <Money value={m.costosFijos} /></>} />
        <Card label="Total invertido" value={<Money value={invested} />} hint={investedThisMonth ? <>Este mes <Money value={investedThisMonth} /></> : "Sin aportes este mes"} />
      </div>

      <section className="space-y-3 rounded-xl border border-line bg-panel p-4">
        <h2 className="font-semibold">Punto de equilibrio</h2>
        {be.necesarios != null ? (
          <>
            <p className="text-sm">
              Con un margen promedio de <b>{formatARS(be.margenPromedio!)}</b> por gimnasio, para cubrir <b>{formatARS(m.costosFijos)}</b> de costos fijos
              necesitamos <b>{be.necesarios} gimnasios</b>. Hoy tenemos <b>{m.gimnasios}</b>
              {be.faltan ? <>: faltan <b className="text-warn">{be.faltan}</b>.</> : <> <span className="text-ok">ya estamos por encima del equilibrio.</span></>}
            </p>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{ width: `${progress * 100}%` }} /></div>
            {be.ventasEquilibrio != null && <p className="text-xs text-fg-soft">Equivale a facturar unos {formatARS(be.ventasEquilibrio)} por mes.</p>}
          </>
        ) : (
          <p className="text-sm text-fg-soft">
            {m.gimnasios ? "Los gimnasios cargados no dejan margen (cuestan igual o más de lo que pagan)." : "Cargá los gimnasios con lo que pagan y lo que cuestan, y los costos fijos, para calcularlo."}
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Gimnasios</h2>
        <p className="text-sm text-fg-soft">Cada uno con lo que paga y lo que nos cuesta por mes. Tocá un monto para cambiarlo.</p>
        <GymTable gyms={gyms} crmGyms={crmGyms} />
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Costos fijos por mes</h2>
        <FixedCostTable costs={fixed} />
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Inversión <span className="text-sm font-normal text-fg-soft">· total <Money value={invested} /></span></h2>
        <div className="space-y-3 rounded-xl border border-line bg-panel p-3">
          <ContributionForm today={today} />
          {contributions.length > 0 && (
            <ul className="divide-y divide-line border-t border-line">
              {contributions.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2 text-sm">
                  <span className="w-16 text-fg-soft">{formatDate(c.occurred_on)}</span>
                  <span className="flex-1">{c.description}</span>
                  <span className="tabular-nums">
                    {c.currency === "USD" && <span className="text-xs text-fg-soft">US$ {c.amount} × {c.fx_rate} = </span>}
                    {formatARS(c.amount_ars)}
                  </span>
                  <RemoveContribution id={c.id} label={c.description} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
