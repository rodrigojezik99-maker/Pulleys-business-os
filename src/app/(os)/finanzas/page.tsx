import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { getFinanzas } from "@/modules/finanzas/queries";
import { addMonths, breakEvenGyms, isMonth, monthEstimate, monthlySeries, rateAt, type Month } from "@/modules/finanzas/calc";
import { MonthlyChart } from "@/modules/finanzas/chart";
import { ContributionForm, FixedCostTable, GymTable, RemoveContribution } from "@/modules/finanzas/forms";
import { Barbell } from "@/modules/finanzas/barbell";
import { Money, formatARS } from "@/modules/finanzas/ui";
import { Hero, PageHead, SectionTitle, card } from "@/components/ui";
import { formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Finanzas" };

const monthName = (m: Month) => {
  const s = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1).replace(" de ", " ");
};

function MonthNav({ month, current }: { month: Month; current: Month }) {
  const btn = "tap grid size-10 place-items-center rounded-full bg-white/10 hover:bg-brand hover:text-brand-fg";
  return (
    <nav aria-label="Mes" className="flex items-center gap-2">
      <Link href={`/finanzas?mes=${addMonths(month, -1)}`} aria-label="Mes anterior" className={btn}><ChevronLeft className="size-5" /></Link>
      <span className="min-w-32 text-center font-semibold">{monthName(month)}</span>
      <Link href={`/finanzas?mes=${addMonths(month, 1)}`} aria-label="Mes siguiente" className={btn}><ChevronRight className="size-5" /></Link>
      {month !== current && <Link href="/finanzas" className="ml-1 text-sm font-medium text-brand hover:underline">Hoy</Link>}
    </nav>
  );
}

/** Entra y sale, a la misma escala: se ve de un vistazo cuál pesa más. */
function Flow({ label, value, top, hint, tone }: { label: string; value: number; top: number; hint: React.ReactNode; tone: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3"><span className="text-fg-soft">{label}</span><span className="text-2xl font-semibold md:text-3xl"><Money value={value} /></span></div>
      <div className="mt-2 h-5 overflow-hidden rounded-full bg-muted"><div className={`grow-x h-full rounded-full ${tone}`} style={{ width: `${top ? (value / top) * 100 : 0}%` }} /></div>
      <p className="mt-1.5 text-sm text-fg-soft">{hint}</p>
    </div>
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
  const costs = m.costosGimnasios + m.costosFijos;
  const plural = (n: number) => `${n} gimnasio${n === 1 ? "" : "s"}`;
  const lead = !m.gimnasios && !costs ? "Cargá el primer gimnasio y sus costos."
    : m.resultado >= 0 ? <>{isCurrent ? "Este mes quedan" : "Ese mes quedaron"} <span className="text-brand">{formatARS(m.resultado)}</span>.</>
      : <>{isCurrent ? "Este mes faltan" : "Ese mes faltaron"} <span className="text-[#ffc46b]">{formatARS(-m.resultado)}</span> para cubrir los costos.</>;

  return (
    <div className="space-y-5">
      <PageHead title="Finanzas" />

      <Hero lead={lead} aside={<MonthNav month={month} current={current} />}
        note={be.necesarios == null ? (m.gimnasios ? "Los gimnasios cargados cuestan igual o más de lo que pagan." : undefined)
          : be.faltan ? `Con ${be.faltan === 1 ? "un gimnasio más" : `${be.faltan} gimnasios más`} se pagan solos todos los costos.` : `Los costos se cubren con ${plural(be.necesarios)} y ya hay ${m.gimnasios}.`}>
        {be.necesarios != null && <Barbell key={month} have={m.gimnasios} need={be.necesarios} />}
      </Hero>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className={`${card} space-y-6`}>
          <Flow label={isCurrent ? "Entra" : "Entró"} value={m.ingresos} top={Math.max(m.ingresos, costs)} tone="bg-brand" hint={`${plural(m.gimnasios)} ${m.gimnasios === 1 ? "activo" : "activos"}`} />
          <Flow label={isCurrent ? "Sale" : "Salió"} value={costs} top={Math.max(m.ingresos, costs)} tone="bg-deep" hint={<>Gimnasios <Money value={m.costosGimnasios} /> y fijos <Money value={m.costosFijos} /></>} />
        </section>
        <section className={`${card} flex flex-col justify-center`}>
          <p className="text-fg-soft">{isCurrent ? "Llevan invertido" : `Invertido hasta ${monthName(month).toLowerCase()}`}</p>
          <p className="mt-1 text-3xl font-semibold"><Money value={invested} /></p>
          <p className="mt-1.5 text-sm text-fg-soft">{investedThisMonth ? <>En el mes <Money value={investedThisMonth} /></> : "Sin aportes en el mes"}</p>
          <a href="#inversion" className="mt-3 text-sm font-medium text-brand-ink hover:underline">Cargar un aporte</a>
        </section>
      </div>

      <section>
        <SectionTitle note="Tocá un mes para verlo entero.">Mes a mes</SectionTitle>
        <MonthlyChart rows={series} selected={month} />
      </section>

      <section>
        <SectionTitle note={`Tocá un monto para cambiarlo. El cambio vale desde ${monthName(month).toLowerCase()} en adelante.`}>Gimnasios</SectionTitle>
        <GymTable gyms={gyms} crmGyms={crmGyms} month={month} />
      </section>

      <section>
        <SectionTitle note="Se repiten solos todos los meses.">Costos fijos</SectionTitle>
        <FixedCostTable costs={fixed} month={month} />
      </section>

      <section id="inversion" className="scroll-mt-20">
        <SectionTitle>Inversión</SectionTitle>
        <div className="space-y-4 rounded-3xl border border-line bg-panel p-4 md:p-5">
          <ContributionForm today={today} />
          {contributions.length > 0 && (
            <ul className="divide-y divide-line border-t border-line">
              {contributions.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-3">
                  <span className="w-16 text-sm text-fg-soft">{formatDate(c.occurred_on)}</span>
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
