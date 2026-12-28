import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { getFinanzas } from "@/modules/finanzas/queries";
import { addMonths, breakEvenGyms, isMonth, monthEstimate, monthlySeries, rateAt, type Month } from "@/modules/finanzas/calc";
import { MonthlyChart } from "@/modules/finanzas/chart";
import { ContributionForm, FixedCostTable, GymTable, RemoveContribution } from "@/modules/finanzas/forms";
import { Card, Money, formatARS } from "@/modules/finanzas/ui";
import { formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Finanzas" };

const monthName = (m: Month) => {
  const s = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1).replace(" de ", " ");
};

function MonthNav({ month, current }: { month: Month; current: Month }) {
  const btn = "rounded-md border border-line bg-panel p-1.5 hover:border-brand";
  return (
    <nav aria-label="Mes" className="flex items-center gap-2">
      <Link href={`/finanzas?mes=${addMonths(month, -1)}`} aria-label="Mes anterior" className={btn}><ChevronLeft className="size-4" /></Link>
      <span className="min-w-36 text-center font-medium">{monthName(month)}</span>
      <Link href={`/finanzas?mes=${addMonths(month, 1)}`} aria-label="Mes siguiente" className={btn}><ChevronRight className="size-4" /></Link>
      {month !== current && <Link href="/finanzas" className="text-sm text-brand-ink hover:underline">Ir a este mes</Link>}
    </nav>
  );
}

export default async function FinanzasPage({ searchParams }: PageProps<"/finanzas">) {
  const { supabase } = await requireMember();
  const { mes } = await searchParams;
  const today = todayISO();
  const current = today.slice(0, 7);
  const month = isMonth(mes) ? mes : current;
  const { gyms, fixed, contributions, crmGyms } = await getFinanzas(supabase);
  const gymLines = gyms.map((g) => rateAt(g.rates, month)).filter((r) => r != null);
  const fixedLines = fixed.map((c) => rateAt(c.rates, month)).filter((r) => r != null);
  const series = monthlySeries(gyms.map((g) => g.rates), fixed.map((c) => c.rates), month);
  const m = monthEstimate(gymLines, fixedLines);
  const be = breakEvenGyms(gymLines, fixedLines);
  const isCurrent = month === current;
  const invested = contributions.filter((c) => c.occurred_on.slice(0, 7) <= month).reduce((a, c) => a + c.amount_ars, 0);
  const investedThisMonth = contributions.filter((c) => c.occurred_on.slice(0, 7) === month).reduce((a, c) => a + c.amount_ars, 0);
  const progress = be.necesarios ? Math.min(m.gimnasios / be.necesarios, 1) : 0;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Finanzas</h1>
          <p className="text-sm text-fg-soft">Cuánto genera Pulleys cada mes, cuánto llevamos invertido y cuántos gimnasios necesitamos para cubrir los costos.</p>
        </div>
        <MonthNav month={month} current={current} />
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label={isCurrent ? "Este mes genera" : "Ese mes generó"} value={<Money value={m.resultado} />} tone={m.resultado >= 0 ? "text-ok" : ""}
          hint="Abonos − costos por gimnasio − costos fijos" />
        <Card label="Ingresos" value={<Money value={m.ingresos} />} hint={`${m.gimnasios} gimnasio${m.gimnasios === 1 ? "" : "s"} activo${m.gimnasios === 1 ? "" : "s"}`} />
        <Card label="Costos" value={<Money value={m.costosGimnasios + m.costosFijos} />}
          hint={<>Gimnasios <Money value={m.costosGimnasios} /> · fijos <Money value={m.costosFijos} /></>} />
        <Card label={isCurrent ? "Total invertido" : `Invertido hasta ${monthName(month).toLowerCase()}`} value={<Money value={invested} />}
          hint={investedThisMonth ? <>En el mes <Money value={investedThisMonth} /></> : "Sin aportes en el mes"} />
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">Mes a mes</h2>
        <MonthlyChart rows={series} selected={month} />
      </section>

      <section className="space-y-3 rounded-xl border border-line bg-panel p-4">
        <h2 className="font-semibold">Punto de equilibrio</h2>
        {be.necesarios != null ? (
          <>
            <p className="text-sm">
              Con un margen promedio de <b>{formatARS(be.margenPromedio!)}</b> por gimnasio, para cubrir <b>{formatARS(m.costosFijos)}</b> de costos fijos
              necesitamos <b>{be.necesarios} gimnasios</b>. Hoy tenemos <b>{m.gimnasios}</b>
              {be.faltan ? <>: faltan <b className="text-warn">{be.faltan}</b>.</> : <> <span className="text-ok">ya estamos por encima del equilibrio.</span></>}
            </p>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="grow-x h-full rounded-full bg-brand" style={{ width: `${progress * 100}%` }} /></div>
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
        <p className="text-sm text-fg-soft">
          Un gimnasio cargado se repite solo todos los meses. Si cambiás un monto, vale desde {monthName(month).toLowerCase()} en adelante;
          los meses anteriores quedan como estaban. Para que deje de contar, tocá «Activo» y queda de baja desde este mes.
        </p>
        <GymTable gyms={gyms} crmGyms={crmGyms} month={month} />
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Costos fijos por mes <span className="text-sm font-normal text-fg-soft">· también se repiten cada mes</span></h2>
        <FixedCostTable costs={fixed} month={month} />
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
