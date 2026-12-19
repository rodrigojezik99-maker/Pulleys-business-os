// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { filterPrompts, type Prompt } from "../src/modules/prompts/constants.ts";

const p = (id: string, over: Partial<Prompt> = {}): Prompt => ({
  id, title: id, body: "", use_case: null, category: "otro", tool: null, created_at: "2026-12-19T12:00:00Z", created_by: null, ...over,
});

const list = [
  p("a", { title: "Mensaje de prospección", body: "Escribí un DM para un dueño de gimnasio", category: "ventas", tool: "Claude", created_by: "ro" }),
  p("b", { title: "Guion de reel", body: "Ideas de reels", category: "contenido", created_by: "miguel" }),
];

test("busca sin importar mayúsculas ni acentos, en todas las palabras", () => {
  assert.deepEqual(filterPrompts(list, { q: "PROSPECCION gimnasio" }).map((x) => x.id), ["a"]);
  assert.deepEqual(filterPrompts(list, { q: "claude" }).map((x) => x.id), ["a"]);
  assert.deepEqual(filterPrompts(list, { q: "nada" }), []);
});

test("filtra por categoría y por quién lo anotó", () => {
  assert.deepEqual(filterPrompts(list, { cat: "contenido" }).map((x) => x.id), ["b"]);
  assert.deepEqual(filterPrompts(list, { autor: "ro" }).map((x) => x.id), ["a"]);
  assert.equal(filterPrompts(list, {}).length, 2);
});
