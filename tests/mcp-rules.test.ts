// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { findPerson, isClaudeCallback } from "../src/modules/mcp/rules.ts";

const team = [
  { id: "1", full_name: "Rodrigo Pérez", short_name: "Rodra" },
  { id: "2", full_name: "Miguel Gómez", short_name: null },
  { id: "3", full_name: "Felicitas Gómez", short_name: "Feli" },
];

test("encuentra a la persona como se la nombra al hablar", () => {
  assert.deepEqual(findPerson(team, "yo", "3"), { id: "3" });
  assert.deepEqual(findPerson(team, "rodra", "3"), { id: "1" });
  assert.deepEqual(findPerson(team, "Perez", "3"), { id: "1" });
  assert.deepEqual(findPerson(team, " MIGUEL ", "3"), { id: "2" });
});

test("si es ambiguo o no existe, devuelve las opciones en vez de adivinar", () => {
  const ambiguo = findPerson(team, "gomez", "1");
  assert.ok("error" in ambiguo && ambiguo.error.includes("Miguel Gómez, Feli"));
  const nadie = findPerson(team, "Juan", "1");
  assert.ok("error" in nadie && nadie.error.includes("Rodra"));
  assert.ok("error" in findPerson(team, "  ", "1"));
});

test("el acceso solo se entrega al callback de Claude", () => {
  assert.ok(isClaudeCallback("https://claude.ai/api/mcp/auth_callback"));
  assert.ok(isClaudeCallback("https://claude.ai/api/mcp/auth_callback?code=x&state=y"));
  for (const bad of [null, "", "nada", "http://claude.ai/api/mcp/auth_callback", "https://claude.ai.evil.com/api/mcp/auth_callback",
    "https://claude.ai@evil.com/api/mcp/auth_callback", "https://claude.ai/otra", "http://localhost:3000/api/mcp/auth_callback"]) {
    assert.equal(isClaudeCallback(bad), false, String(bad));
  }
});
