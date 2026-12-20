// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { decryptToken, encryptToken } from "../src/modules/instagram/token-crypto.ts";

test("el token cifrado vuelve igual solo con la misma clave", () => {
  const c = encryptToken("IGAAtoken123", "clave-secreta");
  assert.notEqual(c.includes("IGAAtoken123"), true);
  assert.equal(decryptToken(c, "clave-secreta"), "IGAAtoken123");
  assert.throws(() => decryptToken(c, "otra-clave"));
  assert.notEqual(encryptToken("IGAAtoken123", "clave-secreta"), c);
});
