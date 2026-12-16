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
