// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { areasOf, chainUp, descendants, defaultDueDate, possibleParents, progressOf, type Goal } from "../src/modules/objetivos/calc.ts";

const g = (id: string, over: Partial<Goal> = {}): Goal => ({
  id, title: id, horizon: "mensual", due_date: "2027-01-16", parent_id: null, target: null, current: 0,
  unit: null, status: "en_curso", notes: null, area: null, area_color: null, created_at: "2026-12-16T12:00:00Z", ...over,
});

test("fecha sugerida suma el plazo del horizonte y respeta fin de mes", () => {
  assert.equal(defaultDueDate("anual", "2026-12-16"), "2027-12-16");
  assert.equal(defaultDueDate("mensual", "2026-12-16"), "2027-01-16");
  assert.equal(defaultDueDate("trimestral", "2026-11-30"), "2027-02-28");
});

test("solo se enlaza a objetivos de mayor plazo y en curso", () => {
  const all = [g("a", { horizon: "anual" }), g("s", { horizon: "semestral" }), g("m", { horizon: "mensual" }), g("x", { horizon: "anual", status: "logrado" })];
  assert.deepEqual(possibleParents(all, "trimestral").map((x) => x.id), ["a", "s"]);
  assert.deepEqual(possibleParents(all, "anual"), []);
});

test("avance: meta medible, o promedio de los que aportan", () => {
  const anual = g("anual", { horizon: "anual" });
  const m1 = g("m1", { parent_id: "anual", target: 10, current: 5, unit: "gimnasios" });
  const m2 = g("m2", { parent_id: "anual", status: "logrado" });
  const all = [anual, m1, m2];
  assert.deepEqual(progressOf(m1, all), { pct: 50, label: "5 de 10 gimnasios" });
  assert.deepEqual(progressOf(anual, all), { pct: 75, label: "1 de 2 que aportan logrados" });
  assert.equal(progressOf(g("solo"), all), null);
});

test("cadena hacia arriba", () => {
  const all = [g("a", { horizon: "anual" }), g("t", { horizon: "trimestral", parent_id: "a" }), g("m", { parent_id: "t" })];
  assert.deepEqual(chainUp(all[2], all).map((x) => x.id), ["t", "a"]);
});

test("descendientes y áreas", () => {
  const all = [g("a", { horizon: "anual", area: "Mentoring", area_color: "#22c55e" }), g("t", { horizon: "trimestral", parent_id: "a" }), g("m", { parent_id: "t", area: "Personal", area_color: "#9ca3af" })];
  assert.deepEqual(descendants(all[0], all).map((x) => x.id), ["t", "m"]);
  assert.deepEqual(areasOf(all), [{ name: "Mentoring", color: "#22c55e" }, { name: "Personal", color: "#9ca3af" }]);
});
