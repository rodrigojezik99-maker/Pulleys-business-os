// Cálculos de Finanzas (versión simple). Sin dependencias, para probarlos aislados.

export type GymLine = { monthly_fee: number; monthly_cost: number; is_active: boolean };
export type FixedCost = { amount: number; is_active: boolean };

const round = (n: number) => Math.round(n * 100) / 100;

/** Lo que genera el mes con los gimnasios activos y los costos fijos activos. */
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
