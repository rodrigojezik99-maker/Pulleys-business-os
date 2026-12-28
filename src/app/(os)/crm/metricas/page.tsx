import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, getMetricsData } from "@/modules/crm/queries";
import { computeMetrics } from "@/modules/crm/metrics";
import { listTeam } from "@/modules/tareas/queries";
import { CrmNav } from "@/modules/crm/ui";
import { formatMoney } from "@/modules/crm/constants";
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
  const maxReached = Math.max(1, ...m.funnel.map((f) => f.reached));
  const lostNow = data.deals.filter((x) => x.stage === "perdido").length;
  const waitingNow = data.deals.filter((x) => x.stage === "en_espera").length;
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">CRM</h1>
      <CrmNav active="/crm/metricas" />
      <nav className="flex gap-2 text-sm">
        {PERIODS.map((x) => (
          <Link key={x.k} href={`/crm/metricas?periodo=${x.k}`}
            className={`rounded-full border px-3 py-1 ${period === x.k ? "border-brand bg-brand font-medium text-brand-fg" : "border-line bg-panel text-fg-soft hover:text-fg"}`}>{x.label}</Link>
        ))}
      </nav>

      <section className="overflow-x-auto rounded-xl border border-line bg-panel p-4">
        <h2 className="font-semibold">Etapas</h2>
        <p className="mb-3 text-xs text-fg-soft">
          &quot;Llegaron&quot; cuenta los gimnasios cargados en el período que alcanzaron esa etapa o una posterior, aunque después se hayan perdido.
        </p>
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-fg-soft">
            <tr>
              <th className="py-1 font-medium">Etapa</th>
              <th className="py-1 text-right font-medium">Hoy</th>
              <th className="py-1 pl-4 font-medium">Llegaron en el período</th>
              <th className="py-1 text-right font-medium">Avanzan desde la anterior</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {m.funnel.map((f, i) => (
              <tr key={f.key}>
                <td className={`py-2 ${f.key === "cliente" ? "font-medium text-ok" : ""}`}>{f.label}</td>
                <td className="py-2 text-right tabular-nums">{f.now}</td>
                <td className="py-2 pl-4">
                  <span className="flex items-center gap-2">
                    <span className="h-3 rounded-full bg-brand/80" style={{ width: `${(f.reached / maxReached) * 60}%`, minWidth: f.reached ? 6 : 0 }} />
                    <span className="tabular-nums">{f.reached}</span>
                  </span>
                </td>
                <td className="py-2 text-right tabular-nums text-fg-soft">{i === 0 ? "" : pct(f.reached, m.funnel[i - 1].reached)}</td>
              </tr>
            ))}
            <tr>
              <td className="py-2 text-warn">En espera</td>
              <td className="py-2 text-right tabular-nums">{waitingNow}</td>
              <td className="py-2 pl-4 text-xs text-fg-soft">Pausados hasta la fecha de retomar</td>
              <td />
            </tr>
            <tr>
              <td className="py-2 text-danger">Perdido</td>
              <td className="py-2 text-right tabular-nums">{lostNow}</td>
              <td className="py-2 pl-4 tabular-nums">{m.lost}</td>
              <td className="py-2 text-right text-fg-soft">{pct(m.lost, m.funnel[0]?.reached ?? 0)} del total</td>
            </tr>
          </tbody>
        </table>
      </section>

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
