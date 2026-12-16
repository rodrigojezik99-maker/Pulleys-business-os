// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { accountBalances, addMonths, cashFlow, incomeStatement, monthRange, pending } from "../src/modules/finanzas/calc.ts";

const base = { due_date: null, category_id: null, currency: "ARS" as const };
const mp = { id: "mp", kind: "billetera", currency: "ARS" as const, opening_balance: 1000 };
const card = { id: "tc", kind: "tarjeta_credito", currency: "ARS" as const, opening_balance: 0 };
const usd = { id: "usd", kind: "otra", currency: "USD" as const, opening_balance: 0 };

test("meses", () => {
  assert.equal(addMonths("2026-12-01", 1), "2027-01-01");
  assert.equal(addMonths("2026-01-01", -1), "2025-12-01");
  assert.deepEqual(monthRange("2026-11-01", "2027-01-01"), ["2026-11-01", "2026-12-01", "2027-01-01"]);
});

test("estado de resultados separa inversión, préstamos y retiros", () => {
  const cats = [{ id: "pub", cost_behavior: "variable" as const }];
  const r = incomeStatement([
    { ...base, type: "ingreso", direction: "entrada", period: "2026-12-01", status: "pendiente", paid_on: null, amount: 1000, amount_ars: 1000, account_id: null },
    { ...base, type: "costo_directo", direction: "salida", period: "2026-12-01", status: "pagado", paid_on: "2026-12-02", amount: 100, amount_ars: 100, account_id: "mp" },
    { ...base, type: "gasto_operativo", direction: "salida", period: "2026-12-01", status: "pagado", paid_on: "2026-12-02", amount: 300, amount_ars: 300, account_id: "mp" },
    { ...base, type: "gasto_operativo", direction: "salida", period: "2026-12-01", status: "pagado", paid_on: "2026-12-02", amount: 50, amount_ars: 50, account_id: "mp", category_id: "pub" },
    { ...base, type: "impuesto", direction: "salida", period: "2026-12-01", status: "pendiente", paid_on: null, amount: 40, amount_ars: 40, account_id: null },
    { ...base, type: "inversion", direction: "salida", period: "2026-12-01", status: "pagado", paid_on: "2026-12-03", amount: 5000, amount_ars: 5000, account_id: "mp" },
    { ...base, type: "retiro", direction: "salida", period: "2026-12-01", status: "pagado", paid_on: "2026-12-03", amount: 200, amount_ars: 200, account_id: "mp" },
  ], cats);
  assert.equal(r.ventas, 1000);
  assert.equal(r.margenBruto, 900);
  assert.equal(r.variables, 150); // costo directo + publicidad variable
  assert.equal(r.fijos, 300);
  assert.equal(r.margenContribucion, 850);
  assert.equal(r.resultadoOperativo, 550);
  assert.equal(r.resultadoNeto, 510);
  assert.equal(r.inversionNeta, 5000);
  assert.equal(r.retiros, 200);
});

test("caja: la compra con tarjeta no sale de caja, el pago del resumen sí", () => {
  const movs = [
    { ...base, type: "gasto_operativo" as const, direction: "salida" as const, period: "2026-12-01", status: "pagado" as const, paid_on: "2026-12-05", amount: 300, amount_ars: 300, account_id: "tc" },
    { ...base, type: "ingreso" as const, direction: "entrada" as const, period: "2026-12-01", status: "cobrado" as const, paid_on: "2026-12-10", amount: 1000, amount_ars: 1000, account_id: "mp" },
  ];
  const transfers = [{ occurred_on: "2026-12-20", from_account_id: "mp", to_account_id: "tc", amount_from: 300, amount_to: 300 }];
  const c = cashFlow(movs, transfers, [mp, card], "2026-12-01", "2026-12-31");
  assert.deepEqual(c, { cobros: 1000, pagos: 300, neto: 700, pagosTarjeta: 300 });
  const b = accountBalances([mp, card], movs, transfers);
  assert.equal(b.get("mp"), 1000 + 1000 - 300);
  assert.equal(b.get("tc"), 0);
});

test("saldos en moneda de la cuenta y pendientes vencidos", () => {
  const movs = [
    { ...base, currency: "USD" as const, type: "ingreso" as const, direction: "entrada" as const, period: "2026-12-01", status: "cobrado" as const, paid_on: "2026-12-05", amount: 100, amount_ars: 120000, account_id: "usd" },
    { ...base, type: "ingreso" as const, direction: "entrada" as const, period: "2026-12-01", status: "pendiente" as const, paid_on: null, due_date: "2026-12-01", amount: 500, amount_ars: 500, account_id: null },
    { ...base, type: "impuesto" as const, direction: "salida" as const, period: "2026-12-01", status: "pendiente" as const, paid_on: null, due_date: "2026-12-30", amount: 80, amount_ars: 80, account_id: null },
  ];
  assert.equal(accountBalances([usd], movs, []).get("usd"), 100);
  assert.deepEqual(pending(movs, "2026-12-16"), { porCobrar: 500, porCobrarVencido: 500, porPagar: 80, porPagarVencido: 0 });
});

import { investmentSummary, xirr, xnpv } from "../src/modules/finanzas/calc.ts";

test("XNPV y XIRR con flujos anuales coinciden con la fórmula clásica", () => {
  const flows = [
    { date: "2025-01-01", amount: -1000 },
    { date: "2026-01-01", amount: 1100 },
  ];
  // 1100 / 1.1 − 1000 = 0 → la TIR es 10% anual
  assert.ok(Math.abs(xnpv(0.1, flows)) < 1);
  const r = xirr(flows);
  assert.ok(r.rate != null && Math.abs(r.rate - 0.1) < 1e-4);
  assert.equal(r.multiple, false);
});

test("XIRR no existe si todos los flujos tienen el mismo signo", () => {
  assert.deepEqual(xirr([{ date: "2026-01-01", amount: -10 }, { date: "2026-02-01", amount: -5 }]), { rate: null, multiple: false });
});

test("recupero de una inversión con aportes, costos y cobros", () => {
  const s = investmentSummary([
    { type: "inversion", direction: "salida", status: "pagado", paid_on: "2026-01-10", amount_ars: 1000 },
    { type: "inversion", direction: "salida", status: "pagado", paid_on: "2026-02-10", amount_ars: 200 },
    { type: "gasto_operativo", direction: "salida", status: "pagado", paid_on: "2026-03-01", amount_ars: 100 },
    { type: "ingreso", direction: "entrada", status: "cobrado", paid_on: "2026-03-15", amount_ars: 700 },
    { type: "ingreso", direction: "entrada", status: "pendiente", paid_on: null, amount_ars: 9999 },
  ], { today: "2026-06-30", discountRatePct: 50 });
  assert.equal(s.invested, 1200);
  assert.equal(s.netRecovered, 600);
  assert.equal(s.remaining, 600);
  assert.equal(s.recoveredPct, 0.5);
  assert.equal(s.paybackOn, null);
  assert.ok(s.monthsToPayback != null && s.monthsToPayback > 0);
  assert.ok(s.npv != null && s.npv < 0);
});

import { breakEven, budgetComparison, cashProjection } from "../src/modules/finanzas/calc.ts";

test("presupuesto: alerta por gasto excedido e ingreso bajo", () => {
  const cats = [{ id: "ab", type: "ingreso" as const }, { id: "sw", type: "gasto_operativo" as const }, { id: "pub", type: "gasto_operativo" as const }];
  const rows = budgetComparison(
    [
      { type: "ingreso", amount_ars: 800, category_id: "ab" },
      { type: "gasto_operativo", amount_ars: 120, category_id: "sw" },
      { type: "gasto_operativo", amount_ars: 50, category_id: "pub" },
      { type: "gasto_operativo", amount_ars: 30, category_id: null },
    ],
    cats,
    [{ category_id: "ab", amount_ars: 1000 }, { category_id: "sw", amount_ars: 100 }, { category_id: "pub", amount_ars: 100 }],
  );
  const by = (id: string | null) => rows.find((r) => r.categoryId === id)!;
  assert.equal(by("ab").alert, "bajo");
  assert.equal(by("sw").alert, "excedido");
  assert.equal(by("pub").alert, null);
  assert.equal(by(null).actual, 30);
});

test("punto de equilibrio en ventas y unidades", () => {
  const b = breakEven({ sales: 10000, variable: 2000, fixed: 4000, units: 10 });
  assert.equal(b.mcPct, 0.8);
  assert.equal(b.salesBE, 5000);
  assert.equal(b.unitMC, 800);
  assert.equal(b.unitsBE, 5);
  assert.equal(b.safetyMargin, 0.5);
  assert.equal(breakEven({ sales: 0, variable: 0, fixed: 100 }).salesBE, null);
});

test("proyección de caja con pendientes y escenario", () => {
  const rows = cashProjection({
    startBalance: 1000, months: ["2027-01-01", "2027-02-01"], baseIn: 500, baseOut: 400, scenarioPct: -0.2,
    pending: [{ month: "2026-12-01", amount: 300 }, { month: "2027-02-01", amount: -100 }],
  });
  assert.deepEqual(rows[0], { month: "2027-01-01", start: 1000, cobros: 700, pagos: 400, end: 1300 });
  assert.deepEqual(rows[1], { month: "2027-02-01", start: 1300, cobros: 400, pagos: 500, end: 1200 });
});
