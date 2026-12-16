import type { Group, Stage } from "./constants";

/**
 * Embudo: de las oportunidades creadas desde `from`, cuántas llegaron a cada etapa (o más lejos),
 * mirando el historial. Una que llegó a Demo y después se perdió cuenta en Contactado, Reunión y Demo.
 * "En espera" y "Perdido" no son pasos del embudo: quien está ahí cuenta al menos como contactado.
 * Sin imports de runtime para poder testearlo con `node --test`.
 */
export function computeFunnel(
  deals: { id: string; stage: Stage; created_at: string }[],
  history: { deal_id: string; to_stage: Stage }[],
  groups: readonly Group[],
  from: number,
) {
  const steps = groups.filter((g) => g.key !== "perdido" && g.key !== "espera");
  const idx = (s: Stage) => Math.max(0, steps.findIndex((g) => (g.stages as readonly Stage[]).includes(s)));
  const furthest = new Map<string, number>();
  for (const x of deals) furthest.set(x.id, idx(x.stage));
  for (const h of history) if (furthest.has(h.deal_id)) furthest.set(h.deal_id, Math.max(furthest.get(h.deal_id)!, idx(h.to_stage)));
  const cohort = deals.filter((x) => new Date(x.created_at).getTime() >= from);
  return steps.map((g, i) => ({
    key: g.key,
    label: g.label,
    now: deals.filter((x) => (g.stages as readonly Stage[]).includes(x.stage)).length,
    reached: cohort.filter((x) => furthest.get(x.id)! >= i).length,
  }));
}
