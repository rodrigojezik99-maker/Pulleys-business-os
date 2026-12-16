// Cálculos financieros puros (sin dependencias), para poder probarlos aislados.
// Todo lo consolidado va en pesos usando amount_ars (importe × tipo de cambio del movimiento).

type MType = "ingreso" | "costo_directo" | "gasto_operativo" | "inversion" | "prestamo" | "impuesto" | "retiro";
type Dir = "entrada" | "salida";

export type CalcMovement = {
  type: MType; direction: Dir; period: string; status: "pendiente" | "pagado" | "cobrado"; paid_on: string | null;
  due_date: string | null; amount: number; amount_ars: number; currency: "ARS" | "USD"; account_id: string | null;
  category_id: string | null;
};
export type CalcTransfer = { occurred_on: string; from_account_id: string; to_account_id: string; amount_from: number; amount_to: number };
export type CalcAccount = { id: string; kind: string; currency: "ARS" | "USD"; opening_balance: number };
export type CalcCategory = { id: string; cost_behavior: "fijo" | "variable" | null };

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;
const signed = (m: { direction: Dir; amount_ars: number }) => (m.direction === "entrada" ? m.amount_ars : -m.amount_ars);

/** "2026-12-16" → "2026-12-01" */
export const monthOf = (isoDate: string) => `${isoDate.slice(0, 7)}-01`;
export function addMonths(period: string, n: number) {
  const [y, m] = period.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}
export function monthRange(from: string, to: string) {
  const out: string[] = [];
  for (let p = from; p <= to; p = addMonths(p, 1)) out.push(p);
  return out;
}

/** Estado de resultados (devengado) de un conjunto de movimientos. */
export function incomeStatement(movs: CalcMovement[], categories: CalcCategory[]) {
  const behavior = new Map(categories.map((c) => [c.id, c.cost_behavior]));
  const of = (t: MType) => movs.filter((m) => m.type === t);
  // Un costo directo sin categoría se toma como variable; un gasto operativo sin categoría, como fijo.
  const isVariable = (m: CalcMovement) => {
    const b = m.category_id ? behavior.get(m.category_id) : null;
    return b ? b === "variable" : m.type === "costo_directo";
  };
  const ventas = sum(of("ingreso").map((m) => m.amount_ars));
  const costosDirectos = sum(of("costo_directo").map((m) => m.amount_ars));
  const gastosOperativos = sum(of("gasto_operativo").map((m) => m.amount_ars));
  const costs = [...of("costo_directo"), ...of("gasto_operativo")];
  const variables = sum(costs.filter(isVariable).map((m) => m.amount_ars));
  const fijos = sum(costs.filter((m) => !isVariable(m)).map((m) => m.amount_ars));
  const impuestos = sum(of("impuesto").map((m) => m.amount_ars));
  const margenBruto = ventas - costosDirectos;
  const margenContribucion = ventas - variables;
  const resultadoOperativo = ventas - costosDirectos - gastosOperativos;
  return {
    ventas, costosDirectos, gastosOperativos, variables, fijos, impuestos,
    margenBruto, margenContribucion, resultadoOperativo,
    resultadoNeto: resultadoOperativo - impuestos,
    margenContribucionPct: ventas ? margenContribucion / ventas : null,
    // Fuera del resultado: se muestran aparte.
    inversionNeta: -sum(of("inversion").map(signed)),
    prestamosNeto: sum(of("prestamo").map(signed)),
    retiros: sum(of("retiro").map((m) => m.amount_ars)),
  };
}

/** Flujo de caja (percibido) entre dos fechas, solo cuentas líquidas (no tarjeta). */
export function cashFlow(movs: CalcMovement[], transfers: CalcTransfer[], accounts: CalcAccount[], from: string, to: string) {
  const kind = new Map(accounts.map((a) => [a.id, a.kind]));
  const liquid = (id: string | null) => !!id && kind.has(id) && kind.get(id) !== "tarjeta_credito";
  const inRange = (d: string | null) => !!d && d >= from && d <= to;
  const paid = movs.filter((m) => m.status !== "pendiente" && inRange(m.paid_on) && liquid(m.account_id));
  const cobros = sum(paid.filter((m) => m.direction === "entrada").map((m) => m.amount_ars));
  let pagos = sum(paid.filter((m) => m.direction === "salida").map((m) => m.amount_ars));
  // Pagar el resumen de la tarjeta sí es una salida de caja (la compra no lo fue).
  const cardPayments = sum(transfers
    .filter((t) => inRange(t.occurred_on) && liquid(t.from_account_id) && kind.get(t.to_account_id) === "tarjeta_credito")
    .map((t) => t.amount_from));
  pagos = sum([pagos, cardPayments]);
  return { cobros, pagos, neto: cobros - pagos, pagosTarjeta: cardPayments };
}

/** Saldo de cada cuenta en su moneda: inicial + cobrado − pagado ± transferencias. */
export function accountBalances(accounts: CalcAccount[], movs: CalcMovement[], transfers: CalcTransfer[]) {
  return new Map(accounts.map((a) => {
    const mine = movs.filter((m) => m.account_id === a.id && m.status !== "pendiente");
    const movNet = sum(mine.map((m) => (m.direction === "entrada" ? m.amount : -m.amount)));
    const tIn = sum(transfers.filter((t) => t.to_account_id === a.id).map((t) => t.amount_to));
    const tOut = sum(transfers.filter((t) => t.from_account_id === a.id).map((t) => t.amount_from));
    return [a.id, sum([a.opening_balance, movNet, tIn, -tOut])];
  }));
}

/** Pendientes: por cobrar / por pagar, separando vencidos. */
export function pending(movs: CalcMovement[], today: string) {
  const p = movs.filter((m) => m.status === "pendiente");
  const cobrar = p.filter((m) => m.direction === "entrada");
  const pagar = p.filter((m) => m.direction === "salida");
  const overdue = (m: CalcMovement) => !!m.due_date && m.due_date < today;
  return {
    porCobrar: sum(cobrar.map((m) => m.amount_ars)),
    porCobrarVencido: sum(cobrar.filter(overdue).map((m) => m.amount_ars)),
    porPagar: sum(pagar.map((m) => m.amount_ars)),
    porPagarVencido: sum(pagar.filter(overdue).map((m) => m.amount_ars)),
  };
}

// ---------------------------------------------------------------- Inversiones
export type DatedFlow = { date: string; amount: number }; // + entra, − sale (en pesos)

const yearsBetween = (a: string, b: string) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / (365 * 864e5);

/** VAN con fechas irregulares (XNPV), tasa anual en tanto por uno, descontando al primer flujo. */
export function xnpv(rate: number, flows: DatedFlow[]) {
  if (!flows.length) return 0;
  const d0 = flows.reduce((m, f) => (f.date < m ? f.date : m), flows[0].date);
  return flows.reduce((acc, f) => acc + f.amount / Math.pow(1 + rate, yearsBetween(d0, f.date)), 0);
}

/**
 * TIR con fechas irregulares (XIRR). Devuelve null si no existe (todos los flujos del mismo signo
 * o sin cambio de signo del VAN en el rango) y avisa si puede haber más de una solución.
 */
export function xirr(flows: DatedFlow[]): { rate: number | null; multiple: boolean } {
  const nonZero = flows.filter((f) => f.amount !== 0).sort((a, b) => a.date.localeCompare(b.date));
  if (!nonZero.some((f) => f.amount > 0) || !nonZero.some((f) => f.amount < 0)) return { rate: null, multiple: false };
  let changes = 0;
  for (let i = 1; i < nonZero.length; i++) if (Math.sign(nonZero[i].amount) !== Math.sign(nonZero[i - 1].amount)) changes++;
  // Barrido de tasas para encontrar un cambio de signo del VAN y refinar por bisección.
  const grid = [-0.99, -0.9, -0.75, -0.5, -0.25, -0.1, 0, 0.05, 0.1, 0.2, 0.35, 0.5, 0.75, 1, 1.5, 2, 3, 5, 10, 25, 100];
  const roots: number[] = [];
  for (let i = 1; i < grid.length; i++) {
    let lo = grid[i - 1], hi = grid[i];
    let flo = xnpv(lo, nonZero), fhi = xnpv(hi, nonZero);
    if (!isFinite(flo) || !isFinite(fhi) || Math.sign(flo) === Math.sign(fhi)) continue;
    for (let k = 0; k < 200 && hi - lo > 1e-10; k++) {
      const mid = (lo + hi) / 2, fm = xnpv(mid, nonZero);
      if (Math.sign(fm) === Math.sign(flo)) { lo = mid; flo = fm; } else { hi = mid; fhi = fm; }
    }
    roots.push((lo + hi) / 2);
  }
  return { rate: roots[0] ?? null, multiple: changes > 1 || roots.length > 1 };
}

export type InvestmentMovement = {
  type: MType; direction: Dir; status: "pendiente" | "pagado" | "cobrado"; paid_on: string | null; amount_ars: number;
};

/** Indicadores de una inversión a partir de sus movimientos cobrados/pagados. */
export function investmentSummary(
  movs: InvestmentMovement[],
  opts: { today: string; discountRatePct?: number | null; residualValue?: number | null; residualOn?: string | null },
) {
  const settled = movs.filter((m) => m.status !== "pendiente" && m.paid_on)
    .sort((a, b) => a.paid_on!.localeCompare(b.paid_on!));
  const invested = sum(settled.filter((m) => m.type === "inversion" && m.direction === "salida").map((m) => m.amount_ars));
  const costs = sum(settled.filter((m) => m.direction === "salida" && m.type !== "inversion").map((m) => m.amount_ars));
  const inflows = sum(settled.filter((m) => m.direction === "entrada").map((m) => m.amount_ars));
  const netRecovered = inflows - costs;
  const flows: DatedFlow[] = settled.map((m) => ({ date: m.paid_on!, amount: m.direction === "entrada" ? m.amount_ars : -m.amount_ars }));

  // Recupero real: primera fecha en que el acumulado vuelve a ser ≥ 0.
  let acc = 0, wasNegative = false, paybackOn: string | null = null;
  for (const f of flows) {
    acc += f.amount;
    if (acc < 0) wasNegative = true;
    else if (wasNegative && !paybackOn) paybackOn = f.date;
  }
  const remaining = Math.max(invested - netRecovered, 0);

  // Estimación: ritmo neto de los últimos 6 meses (o desde el inicio si es más corto).
  let monthsToPayback: number | null = null;
  if (!paybackOn && remaining > 0 && flows.length) {
    const start = flows[0].date;
    const sixAgo = new Date(Date.parse(`${opts.today}T00:00:00Z`) - 182 * 864e5).toISOString().slice(0, 10);
    const from = start > sixAgo ? start : sixAgo;
    const months = Math.max(yearsBetween(from, opts.today) * 12, 1);
    const recentNet = sum(settled.filter((m) => m.paid_on! >= from && m.type !== "inversion")
      .map((m) => (m.direction === "entrada" ? m.amount_ars : -m.amount_ars)));
    const perMonth = recentNet / months;
    if (perMonth > 0) monthsToPayback = Math.round((remaining / perMonth) * 10) / 10;
  }

  const withResidual = opts.residualValue
    ? [...flows, { date: opts.residualOn ?? opts.today, amount: opts.residualValue }]
    : flows;
  const rate = opts.discountRatePct == null ? null : opts.discountRatePct / 100;
  return {
    invested, costs, inflows, netRecovered, remaining,
    recoveredPct: invested ? netRecovered / invested : null,
    netCumulative: sum(flows.map((f) => f.amount)),
    paybackOn, monthsToPayback,
    npv: rate == null || !withResidual.length ? null : Math.round(xnpv(rate, withResidual) * 100) / 100,
    irr: xirr(withResidual),
    flows: withResidual,
  };
}

// ---------------------------------------------------------------- Presupuesto
export type BudgetRow = {
  categoryId: string | null; type: MType; budget: number | null; actual: number;
  deviation: number | null; deviationPct: number | null; alert: "excedido" | "bajo" | null;
};

/**
 * Compara lo presupuestado con lo real de un mes. Alerta si un costo supera el presupuesto
 * o un ingreso queda por debajo, más allá de la tolerancia (10% por defecto).
 */
export function budgetComparison(
  movs: (Pick<CalcMovement, "type" | "amount_ars" | "category_id">)[],
  categories: { id: string; type: MType }[],
  budgets: { category_id: string; amount_ars: number }[],
  tolerance = 0.1,
): BudgetRow[] {
  const typeOf = new Map(categories.map((c) => [c.id, c.type]));
  const budgetOf = new Map(budgets.map((b) => [b.category_id, b.amount_ars]));
  const keys = new Set<string>([...budgets.map((b) => b.category_id), ...movs.map((m) => m.category_id ?? `none:${m.type}`)]);
  const rows: BudgetRow[] = [];
  for (const key of keys) {
    const isNone = key.startsWith("none:");
    const type = (isNone ? key.slice(5) : typeOf.get(key)) as MType | undefined;
    if (!type) continue;
    const actual = sum(movs.filter((m) => (m.category_id ?? `none:${m.type}`) === key).map((m) => m.amount_ars));
    const budget = isNone ? null : budgetOf.get(key) ?? null;
    const deviation = budget == null ? null : actual - budget;
    const deviationPct = budget ? (actual - budget) / budget : null;
    let alert: BudgetRow["alert"] = null;
    if (budget != null && budget > 0) {
      if (type === "ingreso" && actual < budget * (1 - tolerance)) alert = "bajo";
      if (type !== "ingreso" && actual > budget * (1 + tolerance)) alert = "excedido";
    }
    rows.push({ categoryId: isNone ? null : key, type, budget, actual, deviation, deviationPct, alert });
  }
  return rows;
}

// ---------------------------------------------------------------- Punto de equilibrio
/**
 * Punto de equilibrio con mezcla de ventas actual.
 * unidades = cantidad vendida en el período (p. ej. gimnasios que pagaron abono).
 */
export function breakEven(i: { sales: number; variable: number; fixed: number; units?: number | null }) {
  const mc = i.sales - i.variable;
  const mcPct = i.sales > 0 ? mc / i.sales : null;
  const salesBE = mcPct && mcPct > 0 ? i.fixed / mcPct : null;
  const unitPrice = i.units ? i.sales / i.units : null;
  const unitVariable = i.units ? i.variable / i.units : null;
  const unitMC = unitPrice != null && unitVariable != null ? unitPrice - unitVariable : null;
  const unitsBE = unitMC && unitMC > 0 ? i.fixed / unitMC : null;
  return {
    mcPct, salesBE, unitPrice, unitVariable, unitMC, unitsBE,
    safetyMargin: salesBE != null && i.sales > 0 ? (i.sales - salesBE) / i.sales : null,
  };
}

// ---------------------------------------------------------------- Proyección de caja
/**
 * Proyección mensual de caja: parte del saldo actual, suma lo pendiente con vencimiento en cada mes
 * y un ritmo base de cobros y pagos recurrentes. El escenario ajusta los cobros recurrentes (±%).
 */
export function cashProjection(i: {
  startBalance: number; months: string[]; baseIn: number; baseOut: number; scenarioPct: number;
  pending: { month: string; amount: number }[]; // + a cobrar, − a pagar; meses pasados se asignan al primero
}) {
  let balance = i.startBalance;
  return i.months.map((month, idx) => {
    const pend = i.pending.filter((p) => (idx === 0 ? p.month <= month : p.month === month));
    const pendIn = sum(pend.filter((p) => p.amount > 0).map((p) => p.amount));
    const pendOut = -sum(pend.filter((p) => p.amount < 0).map((p) => p.amount));
    const cobros = Math.round(i.baseIn * (1 + i.scenarioPct) * 100) / 100 + pendIn;
    const pagos = i.baseOut + pendOut;
    const start = balance;
    balance = Math.round((balance + cobros - pagos) * 100) / 100;
    return { month, start, cobros, pagos, end: balance };
  });
}
