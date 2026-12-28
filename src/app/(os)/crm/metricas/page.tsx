import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, getMetricsData } from "@/modules/crm/queries";
import { computeMetrics } from "@/modules/crm/metrics";
import { listTeam } from "@/modules/tareas/queries";
import { LinkPending } from "@/components/link-pending";
import { Num } from "@/components/num";
import { Slide } from "@/components/slide";
import { Hero, PageHead } from "@/components/ui";
import { CrmNav } from "@/modules/crm/ui";
import { SHORT_LABEL, formatMoney } from "@/modules/crm/constants";
import { daysAgoTimestamp } from "@/lib/dates";

export const metadata: Metadata = { title: "Métricas comerciales" };

const PERIODS = [{ k: "7", label: "7 días" }, { k: "30", label: "30 días" }, { k: "90", label: "90 días" }, { k: "365", label: "12 meses" }];

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-3xl border border-line bg-panel p-5">
      <p className="truncate text-2xl font-semibold tabular-nums md:text-3xl">{typeof value === "number" ? <Num value={value} /> : value}</p>
      <p className="mt-1 text-sm text-fg-soft">{label}</p>
    </div>
  );
}

const money = (m: Record<string, number>) => Object.entries(m).map(([c, v]) => formatMoney(v, c as "ARS" | "USD")).join(" + ") || "—";

export default async function MetricsPage({ searchParams }: PageProps<"/crm/metricas">) {
  const { supabase } = await requireMember();
  const p = await searchParams;
  const period = PERIODS.some((x) => x.k === p.periodo) ? String(p.periodo) : "30";
  const [data, team, { sources, lostReasons }] = await Promise.all([getMetricsData(supabase), listTeam(supabase), getLookups(supabase)]);
  const m = computeMetrics(data, daysAgoTimestamp(Number(period)));
  const name = (id: string | null) => { const t = team.find((x) => x.id === id); return t ? t.short_name || t.full_name : "Sin responsable"; };
  const maxReached = Math.max(1, ...m.funnel.map((f) => f.reached));
  const lostNow = data.deals.filter((x) => x.stage === "perdido").length;
  const waitingNow = data.deals.filter((x) => x.stage === "en_espera").length;
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
  const label = PERIODS.find((x) => x.k === period)!.label;

  return (
    <div className="space-y-5">
      <PageHead title="CRM" tabs={<CrmNav active="/crm/metricas" />} />

      <Hero
        lead={m.won ? `${m.won} ${m.won === 1 ? "cliente nuevo" : "clientes nuevos"} en ${label}.` : `Sin clientes nuevos en ${label}.`}
        note={m.closeRate == null ? "Todavía no hay ventas cerradas en este período." : `De cada 10 que se definieron, ${Math.round(m.closeRate * 10)} dijeron que sí.`}
        aside={
          <Slide id="periodo" active={period} className="menu flex gap-1 rounded-full bg-white/10 p-1 text-sm">
            {PERIODS.map((x) => (
              <Link key={x.k} href={`/crm/metricas?periodo=${x.k}`} data-on={period === x.k || undefined} aria-current={period === x.k ? "true" : undefined} className="whitespace-nowrap rounded-full px-3 py-2.5 font-medium text-white/75"><LinkPending>{x.label}</LinkPending></Link>
            ))}
          </Slide>
        }>
        {/* Cada etapa es un tramo más angosto: cuántos de los cargados en el período llegaron hasta ahí. */}
        <ol className="mt-6 space-y-1.5" aria-label="Gimnasios cargados en el período que llegaron a cada etapa">
          {m.funnel.map((f, i) => (
            <li key={f.key} className="flex items-center gap-3">
              <span className="w-20 shrink-0 truncate text-sm text-white/75 md:w-36"><span className="md:hidden">{SHORT_LABEL[f.key]}</span><span className="hidden md:inline">{f.label}</span></span>
              <span className="relative h-9 min-w-0 flex-1">
                <span className={`grow-x absolute inset-y-0 left-0 rounded-full ${f.key === "cliente" ? "bg-brand" : "bg-white/20"}`} style={{ width: `${(f.reached / maxReached) * 100}%`, minWidth: "2.75rem", animationDelay: `${150 + i * 70}ms` }} />
                <span className={`absolute inset-y-0 left-4 flex items-center font-semibold ${f.key === "cliente" ? "text-brand-fg" : ""}`}>{f.reached}</span>
              </span>
              <span className="w-10 shrink-0 text-right text-sm text-white/75 md:w-28">{i === 0 ? "" : <><span className="hidden md:inline">avanza </span>{pct(f.reached, m.funnel[i - 1].reached)}</>}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-white/75">{m.lost ? `${m.lost} ${m.lost === 1 ? "se perdió" : "se perdieron"} en el período.` : "Ninguno se perdió en el período."} Hoy hay {waitingNow} en espera y {lostNow} {lostNow === 1 ? "perdido" : "perdidos"} en total.</p>
      </Hero>

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Stat label="Gimnasios nuevos" value={m.newLeads} />
        <Stat label="En conversación hoy" value={m.activeDeals} />
        <Stat label="En juego por mes" value={money(m.potentialMrr)} />
        <Stat label="Ganado por mes" value={money(m.wonMrr)} />
      </div>

      <details className="group rounded-3xl border border-line bg-panel">
        <summary className="flex cursor-pointer list-none items-center justify-between p-5 font-semibold">Ver más números<ChevronDown className="size-5 text-fg-soft transition-transform duration-300 group-open:rotate-180" /></summary>
        <dl className="grid gap-x-10 px-5 pb-5 sm:grid-cols-2">
          {[
            ["Propuestas enviadas", m.proposalsSent],
            ["Clientes perdidos", m.lost],
            ["Tasa de cierre", m.closeRate == null ? "—" : `${Math.round(m.closeRate * 100)}%`],
            ["Tiempo promedio de cierre", m.avgCloseDays == null ? "—" : `${Math.round(m.avgCloseDays)} días`],
            ["Seguimientos para hoy o atrasados", m.followUpsDue.length],
            ["Sin actividad hace 7 días o más", m.stale.length],
          ].map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-t border-line py-2.5"><dt className="text-fg-soft">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}
        </dl>
      </details>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="rounded-3xl border border-line bg-panel p-5">
          <h2 className="mb-3 text-lg font-semibold">Cómo va cada uno</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-fg-soft"><tr><th className="py-1 font-medium">Persona</th><th className="py-1 text-right font-medium">Abiertas</th><th className="py-1 text-right font-medium">Ganados</th><th className="py-1 text-right font-medium">Perdidos</th><th className="py-1 text-right font-medium">Contactos</th></tr></thead>
            <tbody className="divide-y divide-line">
              {m.byOwner.map((o) => (
                <tr key={o.ownerId ?? "none"}><td className="py-2.5">{name(o.ownerId)}</td><td className="py-2.5 text-right tabular-nums">{o.open}</td><td className="py-2.5 text-right tabular-nums">{o.won}</td><td className="py-2.5 text-right tabular-nums">{o.lost}</td><td className="py-2.5 text-right tabular-nums">{o.activities}</td></tr>
              ))}
              {!m.byOwner.length && <tr><td colSpan={5} className="py-4 text-center text-fg-soft">Sin datos todavía.</td></tr>}
            </tbody>
          </table>
        </section>

        <section className="rounded-3xl border border-line bg-panel p-5">
          <h2 className="mb-3 text-lg font-semibold">Cómo llegan los gimnasios</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-fg-soft"><tr><th className="py-1 font-medium">Cómo llegó</th><th className="py-1 text-right font-medium">Prospectos</th><th className="py-1 text-right font-medium">Clientes</th></tr></thead>
            <tbody className="divide-y divide-line">
              {[...m.bySource.entries()].sort((a, b) => b[1].leads - a[1].leads).map(([id, v]) => (
                <tr key={id ?? "none"}><td className="py-2.5">{sources.find((s) => s.id === id)?.name ?? "Sin definir"}</td><td className="py-2.5 text-right tabular-nums">{v.leads}</td><td className="py-2.5 text-right tabular-nums">{v.won}</td></tr>
              ))}
              {!m.bySource.size && <tr><td colSpan={3} className="py-4 text-center text-fg-soft">Sin datos todavía.</td></tr>}
            </tbody>
          </table>
        </section>

        <section className="rounded-3xl border border-line bg-panel p-5">
          <h2 className="mb-3 text-lg font-semibold">Por qué se van</h2>
          <ul className="divide-y divide-line text-sm">
            {[...m.lostByReason.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => (
              <li key={id ?? "none"} className="flex justify-between py-2.5"><span>{lostReasons.find((r) => r.id === id)?.name ?? "Sin motivo"}</span><span className="tabular-nums">{n}</span></li>
            ))}
            {!m.lostByReason.size && <li className="py-4 text-center text-fg-soft">Sin pérdidas registradas.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
