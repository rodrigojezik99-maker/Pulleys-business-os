// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { parseMessages, storeKeyOf, validSignature, verifyTokenOf } from "../src/modules/instagram/webhook.ts";

const body = (messaging: unknown[], object = "instagram") => ({ object, entry: [{ id: "178", time: 1, messaging }] });
const at = 1798000000000;

test("la firma solo vale con el secreto de la app y el cuerpo intacto", () => {
  const raw = JSON.stringify({ a: "ñ" });
  const sig = `sha256=${createHmac("sha256", "secreto").update(raw).digest("hex")}`;
  assert.equal(validSignature(raw, sig, "secreto"), true);
  assert.equal(validSignature(raw + " ", sig, "secreto"), false);
  assert.equal(validSignature(raw, sig, "otro"), false);
  assert.equal(validSignature(raw, null, "secreto"), false);
});

test("las dos claves derivadas son distintas", () => assert.notEqual(verifyTokenOf("k"), storeKeyOf("k")));

test("mensaje recibido, respuesta propia y adjunto", () => {
  const events = parseMessages(body([
    { sender: { id: "55" }, recipient: { id: "178" }, timestamp: at, message: { mid: "m1", text: "Hola" } },
    { sender: { id: "178" }, recipient: { id: "55" }, timestamp: at + 1, message: { mid: "m2", text: "Buenas", is_echo: true } },
    { sender: { id: "55" }, recipient: { id: "178" }, timestamp: at + 2, message: { mid: "m3", attachments: [{ type: "image" }] } },
  ])).get("178")!;
  assert.deepEqual(events.map((e) => [e.contact, e.from_us, e.text, e.kinds]), [
    ["55", false, "Hola", []], ["55", true, "Buenas", []], ["55", false, null, ["image"]],
  ]);
  assert.equal(events[0].sent_at, new Date(at).toISOString());
});

test("mensaje eliminado se marca; vistos, reacciones y otros objetos se ignoran", () => {
  const who = { sender: { id: "55" }, recipient: { id: "178" }, timestamp: at };
  assert.equal(parseMessages(body([{ ...who, message: { mid: "m1", is_deleted: true } }])).get("178")![0].deleted, true);
  assert.equal(parseMessages(body([{ ...who, read: { mid: "m1" } }, { ...who, reaction: { mid: "m1", action: "react" } }])).size, 0);
  assert.equal(parseMessages(body([{ ...who, message: { mid: "m1" } }], "page")).size, 0);
  assert.equal(parseMessages(null).size, 0);
});
