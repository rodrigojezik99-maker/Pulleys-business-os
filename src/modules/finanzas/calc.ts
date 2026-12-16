// Cálculos de Finanzas mes a mes. Sin dependencias, para probarlos aislados.
// Un mes se escribe "YYYY-MM". Cada gimnasio y costo fijo tiene una lista de cambios
// "desde tal mes"; el estado de un mes es el último cambio con from_month <= ese mes.

export type Month = string; // "YYYY-MM"
export type GymRate = { from_month: Month; monthly_fee: number; monthly_cost: number; is_active: boolean };
export type FixedRate = { from_month: Month; amount: number; is_active: boolean };
export type GymLine = { monthly_fee: number; monthly_cost: number; is_active: boolean };
export type FixedCost = { amount: number; is_active: boolean };

const round = (n: number) => Math.round(n * 100) / 100;

export function addMonths(m: Month, delta: number): Month {
  const [y, mo] = m.split("-").map(Number);
  const i = y * 12 + (mo - 1) + delta;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

export const isMonth = (v: unknown): v is Month => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

/** El cambio vigente en un mes (o null si todavía no existía). */
export function rateAt<R extends { from_month: Month }>(rates: R[], month: Month): R | null {
  let best: R | null = null;
  for (const r of rates) if (r.from_month <= month && (!best || r.from_month > best.from_month)) best = r;
  return best;
}

/** Primer mes con algún dato, o null. */
export function firstMonth(lists: { from_month: Month }[][]): Month | null {
  let min: Month | null = null;
  for (const l of lists) for (const r of l) if (!min || r.from_month < min) min = r.from_month;
  return min;
}

/** Lo que genera un mes con los gimnasios activos y los costos fijos activos. */
export function monthEstimate(gyms: GymLine[], fixed: FixedCost[]) {
  const active = gyms.filter((g) => g.is_active);
  const ingresos = round(active.reduce((a, g) => a + g.monthly_fee, 0));
  const costosGimnasios = round(active.reduce((a, g) => a + g.monthly_cost, 0));
  const costosFijos = round(fixed.filter((c) => c.is_active).reduce((a, c) => a + c.amount, 0));
  return {
    gimnasios: active.length,
    ingresos,
    costosGimnasios,
    costosFijos,
    resultado: round(ingresos - costosGimnasios - costosFijos),
  };
}

/** Estimación de un mes a partir de los historiales. */
export function monthFromRates(gyms: GymRate[][], fixed: FixedRate[][], month: Month) {
  const g = gyms.map((r) => rateAt(r, month)).filter((r): r is GymRate => r != null);
  const f = fixed.map((r) => rateAt(r, month)).filter((r): r is FixedRate => r != null);
  return monthEstimate(g, f);
}

/** Serie para el gráfico: hasta `count` meses que terminan en `last`, empezando en el primer mes con datos. */
export function monthlySeries(gyms: GymRate[][], fixed: FixedRate[][], last: Month, count = 12) {
  const first = firstMonth([...gyms, ...fixed]);
  if (!first || first > last) return [];
  let start = addMonths(last, -(count - 1));
  if (start < first) start = first;
  const out = [];
  for (let m = start; m <= last; m = addMonths(m, 1)) {
    const e = monthFromRates(gyms, fixed, m);
    out.push({ month: m, ingresos: e.ingresos, costos: round(e.costosGimnasios + e.costosFijos), resultado: e.resultado });
  }
  return out;
}

/**
 * Punto de equilibrio: cuántos gimnasios hacen falta para cubrir los costos fijos,
 * con el margen promedio (abono − costo) de los gimnasios activos.
 */
export function breakEvenGyms(gyms: GymLine[], fixed: FixedCost[]) {
  const { gimnasios, ingresos, costosGimnasios, costosFijos } = monthEstimate(gyms, fixed);
  const margenPromedio = gimnasios ? round((ingresos - costosGimnasios) / gimnasios) : null;
  const necesarios = margenPromedio && margenPromedio > 0 ? Math.ceil(costosFijos / margenPromedio) : null;
  return {
    margenPromedio,
    necesarios,
    faltan: necesarios == null ? null : Math.max(necesarios - gimnasios, 0),
    ventasEquilibrio: necesarios == null || !gimnasios ? null : round((ingresos / gimnasios) * necesarios),
  };
}
