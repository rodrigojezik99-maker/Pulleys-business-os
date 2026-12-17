import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { bucketByDue, listDoneTasks, listOpenTasks, listTeam } from "@/modules/tareas/queries";
import { countInbox, listInbox } from "@/modules/inbox/queries";
import { TaskRow } from "@/modules/tareas/task-row";
import { addDaysISO, daysAgoTimestamp, todayISO } from "@/lib/dates";
import { PHASES } from "@/components/module-pending";
import { getMetricsData } from "@/modules/crm/queries";
import { computeMetrics } from "@/modules/crm/metrics";
import { formatMoney } from "@/modules/crm/constants";

function Kpi({ label, value, href, tone }: { label: string; value: number | string; href: string; tone?: string }) {
  return (
    <Link href={href} className="rounded-xl border border-line bg-panel p-4 hover:border-brand">
      <p className="text-sm text-fg-soft">{label}</p>
      <p className={`mt-1 truncate text-2xl font-semibold tabular-nums md:text-3xl ${tone ?? ""}`}>{value}</p>
    </Link>
  );
}

export default async function DashboardPage() {
  const { supabase, userId, profile } = await requireMember();
  const today = todayISO();
  const weekAgo = daysAgoTimestamp(7);

  const [team, open, done, inboxCount, inbox, crmData] = await Promise.all([
    listTeam(supabase),
    listOpenTasks(supabase),
    listDoneTasks(supabase, weekAgo),
    countInbox(supabase),
    listInbox(supabase, "nueva"),
    getMetricsData(supabase),
  ]);
  const crm = computeMetrics(crmData, daysAgoTimestamp(30));
  const money = (m: Record<string, number>) => Object.entries(m).map(([c, v]) => formatMoney(v, c as "ARS" | "USD")).join(" + ") || "—";

  const all = bucketByDue(open, today, addDaysISO(today, 7));
  const mine = bucketByDue(open.filter((t) => t.assignee_id === userId), today, addDaysISO(today, 7));
  const myFocus = [...mine.vencidas, ...mine.hoy];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold md:text-3xl">Hola, {profile.short_name || profile.full_name.split(" ")[0]}</h1>
        <p className="text-sm text-fg-soft">Lo que pasa hoy en Pulleys.</p>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Notas en el inbox" value={inboxCount} href="/inbox" tone={inboxCount ? "text-brand-ink" : ""} />
        <Kpi label="Tareas abiertas" value={open.length} href="/tareas?vista=todas" />
        <Kpi label="Tareas vencidas" value={all.vencidas.length} href="/tareas?vista=todas" tone={all.vencidas.length ? "text-danger" : ""} />
        <Kpi label="Hechas en 7 días" value={done.length} href="/tareas?vista=persona" tone="text-ok" />
      </div>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Comercial <span className="text-sm font-normal text-fg-soft">· últimos 30 días</span></h2>
          <Link href="/crm/metricas" className="text-sm text-brand-ink">Ver métricas</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <Kpi label="Leads nuevos" value={crm.newLeads} href="/crm/gimnasios" />
          <Kpi label="Oportunidades activas" value={crm.activeDeals} href="/crm" />
          <Kpi label="Demos pendientes" value={crm.demosPending} href="/crm" />
          <Kpi label="Seguimientos vencidos" value={crm.followUpsDue.length} href="/crm" tone={crm.followUpsDue.length ? "text-danger" : ""} />
          <Kpi label="Ganados" value={crm.won} href="/crm/metricas" tone={crm.won ? "text-ok" : ""} />
          <Kpi label="Tasa de cierre" value={crm.closeRate == null ? "—" : `${Math.round(crm.closeRate * 100)}%`} href="/crm/metricas" />
        </div>
        <p className="text-sm text-fg-soft">Abono mensual potencial en juego: <span className="font-medium text-fg">{money(crm.potentialMrr)}</span></p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Tu foco de hoy</h2>
            <Link href="/tareas" className="text-sm text-brand-ink">Ver mis tareas</Link>
          </div>
          {myFocus.length ? (
            <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
              {myFocus.map((t) => <TaskRow key={t.id} task={t} team={team} overdue={t.due_date! < today} />)}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-fg-soft">No tenés tareas vencidas ni para hoy.</p>
          )}

          <h2 className="pt-4 font-semibold">Cumplimiento por persona</h2>
          <div className="overflow-hidden rounded-xl border border-line bg-panel">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left text-fg-soft">
                <tr><th className="px-4 py-2 font-medium">Persona</th><th className="px-4 py-2 text-right font-medium">Abiertas</th><th className="px-4 py-2 text-right font-medium">Vencidas</th><th className="px-4 py-2 text-right font-medium">Hechas 7 días</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {team.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2">{p.short_name || p.full_name}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{open.filter((t) => t.assignee_id === p.id).length}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-danger">{all.vencidas.filter((t) => t.assignee_id === p.id).length || ""}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{done.filter((t) => t.assignee_id === p.id).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Inbox <span className="text-sm font-normal text-fg-soft">· por procesar</span></h2>
            <Link href="/inbox" className="text-sm text-brand-ink">Anotar o procesar</Link>
          </div>
          {inbox.length ? (
            <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
              {inbox.slice(0, 6).map((n) => (
                <li key={n.id}><Link href="/inbox" className="block truncate px-4 py-2.5 text-sm hover:bg-muted">{n.body.split("\n")[0]}</Link></li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-fg-soft">El inbox está vacío.</p>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-line bg-panel p-4">
        <h2 className="mb-1 font-semibold">Próximos indicadores</h2>
        <p className="mb-3 text-sm text-fg-soft">Aparecen acá cuando cada módulo esté conectado a datos reales.</p>
        <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(PHASES).filter(([k]) => !["crm", "equipo", "finanzas"].includes(k)).map(([, m]) => (
            <li key={m.title} className="flex justify-between rounded-lg bg-muted px-3 py-2"><span>{m.title}</span><span className="text-fg-soft">Fase {m.phase}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
