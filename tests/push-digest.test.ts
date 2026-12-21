// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDailyDigest } from "../src/modules/push/digest.ts";

const today = "2026-12-22";

test("sin pendientes manda un saludo corto", () => {
  const m = buildDailyDigest("Rodra", [], [], today);
  assert.equal(m.title, "Sin pendientes para hoy");
  assert.match(m.body, /Rodra/);
});

test("cuenta pendientes, marca atrasados y lleva a tareas", () => {
  const m = buildDailyDigest("Fili", [
    { title: "Mandar propuesta", due: "2026-12-20" },
    { title: "Subir reel", due: today },
  ], [{ gym: "Gimnasio Sur", step: "Llamar al dueño", due: today }], today);
  assert.equal(m.title, "Fili, tenés 3 pendientes hoy (1 atrasado)");
  assert.equal(m.body, "• Atrasada: Mandar propuesta\n• Subir reel\n• Gimnasio Sur · Llamar al dueño");
  assert.equal(m.url, "/tareas");
});

test("muestra hasta 3 y resume el resto", () => {
  const tasks = Array.from({ length: 6 }, (_, i) => ({ title: `T${i}`, due: today }));
  const lines = buildDailyDigest("Mike", tasks, [], today).body.split("\n");
  assert.equal(lines.length, 4);
  assert.equal(lines[3], "y 3 más");
});

test("solo seguimientos lleva al CRM", () => {
  const m = buildDailyDigest("Mike", [], [{ gym: "Box Norte", step: null, due: today }], today);
  assert.equal(m.title, "Mike, tenés 1 pendiente hoy");
  assert.equal(m.url, "/crm");
});
