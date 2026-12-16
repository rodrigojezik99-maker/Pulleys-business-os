// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { addMonths, breakEvenGyms, monthEstimate, monthFromRates, monthlySeries, rateAt } from "../src/modules/finanzas/calc.ts";

const gyms = [
  { monthly_fee: 100000, monthly_cost: 20000, is_active: true },
  { monthly_fee: 60000, monthly_cost: 20000, is_active: true },
  { monthly_fee: 999999, monthly_cost: 0, is_active: false },
];
const fixed = [{ amount: 300000, is_active: true }, { amount: 50000, is_active: false }];

test("total del mes con abonos y costos distintos por gimnasio", () => {
  assert.deepEqual(monthEstimate(gyms, fixed), {
    gimnasios: 2, ingresos: 160000, costosGimnasios: 40000, costosFijos: 300000, resultado: -180000,
  });
});

test("punto de equilibrio en gimnasios con margen promedio", () => {
  const b = breakEvenGyms(gyms, fixed);
  assert.equal(b.margenPromedio, 60000);
  assert.equal(b.necesarios, 5);
  assert.equal(b.faltan, 3);
  assert.equal(b.ventasEquilibrio, 400000);
});

test("sin gimnasios no hay equilibrio calculable", () => {
  assert.deepEqual(breakEvenGyms([], fixed), { margenPromedio: null, necesarios: null, faltan: null, ventasEquilibrio: null });
});

// ---------------------------------------------------------------- Mes a mes
test("sumar meses cruza el año", () => {
  assert.equal(addMonths("2026-12", 1), "2027-01");
  assert.equal(addMonths("2027-01", -13), "2025-12");
});

const gymA = [
  { from_month: "2026-10", monthly_fee: 100000, monthly_cost: 20000, is_active: true },
  { from_month: "2027-01", monthly_fee: 120000, monthly_cost: 20000, is_active: true }, // aumento
  { from_month: "2027-03", monthly_fee: 120000, monthly_cost: 20000, is_active: false }, // baja
];
const gymB = [{ from_month: "2026-12", monthly_fee: 50000, monthly_cost: 10000, is_active: true }];
const rent = [{ from_month: "2026-10", amount: 30000, is_active: true }];

test("un gimnasio se repite todos los meses y los cambios valen desde su mes", () => {
  assert.equal(rateAt(gymA, "2026-09"), null);
  assert.equal(rateAt(gymA, "2026-11")?.monthly_fee, 100000);
  assert.equal(rateAt(gymA, "2027-02")?.monthly_fee, 120000);
  assert.equal(monthFromRates([gymA, gymB], [rent], "2026-11").resultado, 50000);
  assert.equal(monthFromRates([gymA, gymB], [rent], "2027-02").resultado, 110000);
  assert.equal(monthFromRates([gymA, gymB], [rent], "2027-05").gimnasios, 1);
});

test("la serie arranca en el primer mes con datos", () => {
  const s = monthlySeries([gymA, gymB], [rent], "2027-01");
  assert.deepEqual(s.map((r) => r.month), ["2026-10", "2026-11", "2026-12", "2027-01"]);
  assert.deepEqual(s[3], { month: "2027-01", ingresos: 170000, costos: 60000, resultado: 110000 });
  assert.equal(monthlySeries([gymA], [], "2028-12").length, 12);
  assert.deepEqual(monthlySeries([], [], "2027-01"), []);
});
