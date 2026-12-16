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
