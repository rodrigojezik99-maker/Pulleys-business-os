// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { breakEvenGyms, monthEstimate } from "../src/modules/finanzas/calc.ts";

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
