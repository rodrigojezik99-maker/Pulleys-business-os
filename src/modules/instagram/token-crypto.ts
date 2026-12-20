import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// --- Cifrado del token (AES-256-GCM). Formato: iv.tag.datos, en base64url. ---
const keyOf = (secret: string) => createHash("sha256").update(secret).digest();
export function encryptToken(token: string, secret: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keyOf(secret), iv);
  const data = Buffer.concat([c.update(token, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}
export function decryptToken(cipher: string, secret: string) {
  const [iv, tag, data] = cipher.split(".").map((s) => Buffer.from(s, "base64url"));
  const d = createDecipheriv("aes-256-gcm", keyOf(secret), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString("utf8");
}
