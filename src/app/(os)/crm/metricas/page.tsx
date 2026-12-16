import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, getMetricsData } from "@/modules/crm/queries";
import { computeMetrics } from "@/modules/crm/metrics";
import { listTeam } from "@/modules/tareas/queries";
import { CrmNav } from "@/modules/crm/ui";
import { GROUPS, formatMoney, type Stage } from "@/modules/crm/constants";
import { daysAgoTimestamp } from "@/lib/dates";

export const metadata: Metadata = { title: "Métricas comerciales" };

const PERIODS = [{ k: "7", label: "7 días" }, { k: "30", label: "30 días" }, { k: "90", label: "90 días" }, { k: "365", label: "12 meses" }];

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <p className="text-sm text-fg-soft">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-fg-soft">{hint}</p>}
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
  const openGroups = GROUPS.filter((g) => g.key !== "cliente" && g.key !== "perdido")
    .map((g) => ({ key: g.key, label: g.label, n: (g.stages as readonly Stage[]).reduce((acc, s) => acc + m.byStage[s], 0) }));
  const maxStage = Math.max(1, ...openGroups.map((g) => g.n));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">CRM</h1>
      <CrmNav active="/crm/metricas" />
      <nav className="flex gap-2 text-sm">
        {PERIODS.map((x) => (
          <Link key={x.k} href={`/crm/metricas?periodo=${x.k}`}
            className={`rounded-full border px-3 py-1 ${period === x.k ? "border-brand text-brand" : "border-line text-fg-soft"}`}>{x.label}</Link>
        ))}
      </nav>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Prospectos nuevos" value={m.newLeads} />
        <Stat label="Oportunidades activas" value={m.activeDeals} hint="hoy" />
        <Stat label="Propuestas enviadas" value={m.proposalsSent} />
        <Stat label="Clientes ganados" value={m.won} />
        <Stat label="Clientes perdidos" value={m.lost} />
        <Stat label="Tasa de cierre" value={m.closeRate == null ? "—" : `${Math.round(m.closeRate * 100)}%`} hint="ganados / (ganados + perdidos)" />
        <Stat label="Tiempo promedio de cierre" value={m.avgCloseDays == null ? "—" : `${Math.round(m.avgCloseDays)} días`} hint="histórico, desde el alta" />
        <Stat label="Ingresos potenciales" value={money(m.potentialMrr)} hint="abono mensual de oportunidades abiertas" />
        <Stat label="Ingresos concretados" value={money(m.wonMrr)} hint="abono mensual de ganados del período" />
        <Stat label="Próximos pasos atrasados" value={m.followUpsDue.length} hint="hoy" />
        <Stat label="Sin actividad hace 7+ días" value={m.stale.length} hint="oportunidades abiertas" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-3 font-semibold">Oportunidades abiertas por etapa</h2>
          <ul className="space-y-2 text-sm">
            {openGroups.map((g) => (
              <li key={g.key} className="grid grid-cols-[10rem_1fr_2rem] items-center gap-2">
                <span className="truncate text-fg-soft">{g.label}</span>
                <span className="h-3 rounded-full bg-brand/80" style={{ width: `${(g.n / maxStage) * 100}%`, minWidth: g.n ? 6 : 0 }} />
                <span className="text-right tabular-nums">{g.n}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-3 font-semibold">Rendimiento comercial</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-fg-soft"><tr><th className="py-1 font-medium">Persona</th><th className="py-1 text-right font-medium">Abiertas</th><th className="py-1 text-right font-medium">Ganados</th><th className="py-1 text-right font-medium">Perdidos</th><th className="py-1 text-right font-medium">Interacciones</th></tr></thead>
            <tbody className="divide-y divide-line">
              {m.byOwner.map((o) => (
                <tr key={o.ownerId ?? "none"}><td className="py-1.5">{name(o.ownerId)}</td><td className="py-1.5 text-right tabular-nums">{o.open}</td><td className="py-1.5 text-right tabular-nums">{o.won}</td><td className="py-1.5 text-right tabular-nums">{o.lost}</td><td className="py-1.5 text-right tabular-nums">{o.activities}</td></tr>
              ))}
              {!m.byOwner.length && <tr><td colSpan={5} className="py-4 text-center text-fg-soft">Sin datos todavía.</td></tr>}
            </tbody>
          </table>
        </section>

        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-3 font-semibold">Cómo llegan los gimnasios</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-fg-soft"><tr><th className="py-1 font-medium">Cómo llegó</th><th className="py-1 text-right font-medium">Prospectos</th><th className="py-1 text-right font-medium">Clientes</th></tr></thead>
            <tbody className="divide-y divide-line">
              {[...m.bySource.entries()].sort((a, b) => b[1].leads - a[1].leads).map(([id, v]) => (
                <tr key={id ?? "none"}><td className="py-1.5">{sources.find((s) => s.id === id)?.name ?? "Sin definir"}</td><td className="py-1.5 text-right tabular-nums">{v.leads}</td><td className="py-1.5 text-right tabular-nums">{v.won}</td></tr>
              ))}
              {!m.bySource.size && <tr><td colSpan={3} className="py-4 text-center text-fg-soft">Sin datos todavía.</td></tr>}
            </tbody>
          </table>
        </section>

        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-3 font-semibold">Motivos de pérdida</h2>
          <ul className="divide-y divide-line text-sm">
            {[...m.lostByReason.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => (
              <li key={id ?? "none"} className="flex justify-between py-1.5"><span>{lostReasons.find((r) => r.id === id)?.name ?? "Sin motivo"}</span><span className="tabular-nums">{n}</span></li>
            ))}
            {!m.lostByReason.size && <li className="py-4 text-center text-fg-soft">Sin pérdidas registradas.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
