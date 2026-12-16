import { GROUPS, STAGES, isOpen, type Stage } from "./constants";
import { computeFunnel } from "./funnel";
import type { getMetricsData } from "./queries";

type Data = Awaited<ReturnType<typeof getMetricsData>>;

const DAY = 864e5;

/** Calcula las métricas comerciales de un período [fromISO, ahora]. */
export function computeMetrics(d: Data, fromISO: string, staleDays = 7, now = Date.now()) {
  const from = new Date(fromISO).getTime();
  const inPeriod = (ts: string | null) => !!ts && new Date(ts).getTime() >= from;

  const open = d.deals.filter((x) => isOpen(x.stage));
  const byStage = Object.fromEntries(STAGES.map((s) => [s, d.deals.filter((x) => x.stage === s).length])) as Record<Stage, number>;

  // Una oportunidad "llegó" a una etapa si pasó por ella alguna vez (historial).
  const reached = (stage: Stage) => new Set(d.history.filter((h) => h.to_stage === stage && inPeriod(h.changed_at)).map((h) => h.deal_id)).size;

  const won = d.deals.filter((x) => x.stage === "ganado" && inPeriod(x.won_at));
  const lost = d.deals.filter((x) => x.stage === "perdido" && inPeriod(x.lost_at));
  const closeRate = won.length + lost.length ? won.length / (won.length + lost.length) : null;

  const allWon = d.deals.filter((x) => x.stage === "ganado" && x.won_at);
  const avgCloseDays = allWon.length
    ? allWon.reduce((acc, x) => acc + (new Date(x.won_at!).getTime() - new Date(x.created_at).getTime()) / DAY, 0) / allWon.length
    : null;

  const sumBy = (rows: { expected_mrr: number | null; currency: string }[]) =>
    rows.reduce<Record<string, number>>((acc, r) => {
      if (r.expected_mrr != null) acc[r.currency] = (acc[r.currency] ?? 0) + Number(r.expected_mrr);
      return acc;
    }, {});

  const stale = open.filter((x) => new Date(x.last_activity_at ?? x.created_at).getTime() < now - staleDays * DAY);
  const today = new Date(now).toISOString().slice(0, 10);
  const followUpsDue = open.filter((x) => x.next_follow_up && x.next_follow_up <= today);

  const lostByReason = new Map<string | null, number>();
  for (const x of d.deals.filter((y) => y.stage === "perdido")) lostByReason.set(x.lost_reason_id, (lostByReason.get(x.lost_reason_id) ?? 0) + 1);

  const owners = [...new Set(d.deals.map((x) => x.owner_id))];
  const byOwner = owners.map((id) => ({
    ownerId: id,
    open: open.filter((x) => x.owner_id === id).length,
    won: won.filter((x) => x.owner_id === id).length,
    lost: lost.filter((x) => x.owner_id === id).length,
    activities: d.activities.filter((a) => a.created_by === id && inPeriod(a.occurred_at)).length,
  }));

  const bySource = new Map<string | null, { leads: number; won: number }>();
  for (const g of d.gyms) {
    const k = g.source_id;
    const v = bySource.get(k) ?? { leads: 0, won: 0 };
    v.leads++;
    bySource.set(k, v);
  }
  for (const x of d.deals.filter((y) => y.stage === "ganado")) {
    const v = bySource.get(x.gym.source_id) ?? { leads: 0, won: 0 };
    v.won++;
    bySource.set(x.gym.source_id, v);
  }

  const funnel = computeFunnel(d.deals, d.history, GROUPS, from);

  return {
    funnel,
    newLeads: d.gyms.filter((g) => new Date(`${g.entered_on}T12:00:00Z`).getTime() >= from).length,
    activeDeals: open.length,
    byStage,
    demosPending: byStage.demo_pendiente,
    demosDone: reached("demo_realizada"),
    proposalsSent: reached("propuesta_enviada"),
    won: won.length,
    lost: lost.length,
    closeRate,
    avgCloseDays,
    potentialMrr: sumBy(open),
    wonMrr: sumBy(won),
    stale,
    followUpsDue,
    lostByReason,
    byOwner,
    bySource,
  };
}
