// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { dayInBA, fromLocalInput, groupByDay, monthGrid, parseMonth, shiftMonth, toLocalInput, type IgPost } from "../src/modules/instagram/constants.ts";

const p = (id: string, scheduled_for: string | null): IgPost => ({
  id, title: id, format: "post", status: "idea", pillar: null, brief: null, caption: null, scheduled_for, owner_id: null,
  approved_by: null, approved_at: null, published_at: null, ig_permalink: null, created_at: "2026-12-19T12:00:00Z", created_by: null,
});

test("la hora del formulario es de Buenos Aires y vuelve igual", () => {
  const iso = fromLocalInput("2026-12-20T19:30");
  assert.equal(iso, "2026-12-20T22:30:00.000Z");
  assert.equal(toLocalInput(iso), "2026-12-20T19:30");
  assert.equal(fromLocalInput("cualquier cosa"), null);
  assert.equal(toLocalInput(null), "");
});

test("un posteo a las 23 h de Buenos Aires cae ese día, no el siguiente", () => {
  assert.equal(dayInBA("2026-12-21T02:00:00Z"), "2026-12-20");
});

test("la grilla del mes arranca en lunes y cubre todas las semanas", () => {
  const weeks = monthGrid("2026-12");
  assert.equal(weeks[0][0], "2026-11-30");
  assert.equal(weeks.at(-1)!.at(-1), "2027-01-03");
  assert.ok(weeks.every((w) => w.length === 7));
  assert.equal(monthGrid("2026-02").length, 5);
});

test("navegar meses cruza el año y valida el parámetro", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(parseMonth("2026-13", "2026-12-19"), "2026-12");
  assert.equal(parseMonth("2027-03", "2026-12-19"), "2027-03");
});

test("agrupa por día y ordena por hora; ignora las que no tienen fecha", () => {
  const map = groupByDay([p("tarde", "2026-12-20T22:00:00Z"), p("sin", null), p("manana", "2026-12-20T13:00:00Z")]);
  assert.deepEqual([...map.keys()], ["2026-12-20"]);
  assert.deepEqual(map.get("2026-12-20")!.map((x) => x.id), ["manana", "tarde"]);
});
