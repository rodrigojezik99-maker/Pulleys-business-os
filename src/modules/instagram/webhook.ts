import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Avisos de mensajes de Meta. Sin dependencias del servidor para poder testearlo.

const derive = (tokenKey: string, use: string) => createHmac("sha256", tokenKey).update(`ig-webhook:${use}`).digest("hex");

/** Palabra que Meta repite al registrar la URL. Sale de IG_TOKEN_KEY para no sumar otra variable. */
export const verifyTokenOf = (tokenKey: string) => derive(tokenKey, "verify");
/** Clave con la que la ruta guarda mensajes en la base (la base solo conoce su hash). */
export const storeKeyOf = (tokenKey: string) => derive(tokenKey, "store");
export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export function safeEqual(a: string, b: string) {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Valida X-Hub-Signature-256 contra el cuerpo tal como llegó. */
export function validSignature(rawBody: string, header: string | null, appSecret: string) {
  return !!header && safeEqual(header, `sha256=${createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex")}`);
}

export type StoredEvent = { contact: string; mid: string; from_us: boolean; text: string | null; kinds: string[]; sent_at: string; deleted: boolean };

type Messaging = {
  sender?: { id?: string }; recipient?: { id?: string }; timestamp?: number;
  message?: { mid?: string; text?: string; is_echo?: boolean; is_deleted?: boolean; is_unsupported?: boolean; attachments?: { type?: string }[] };
};
type Payload = { object?: string; entry?: { id?: string; messaging?: Messaging[] }[] };

/** Agrupa los mensajes del aviso por cuenta. Ignora reacciones, vistos y todo lo que no sea un mensaje. */
export function parseMessages(payload: unknown): Map<string, StoredEvent[]> {
  const out = new Map<string, StoredEvent[]>();
  const p = (payload ?? {}) as Payload;
  if (p.object !== "instagram") return out;
  for (const entry of p.entry ?? []) {
    for (const m of entry.messaging ?? []) {
      const msg = m.message;
      const fromUs = !!msg?.is_echo;
      const contact = fromUs ? m.recipient?.id : m.sender?.id;
      if (!entry.id || !msg?.mid || !contact || !m.timestamp) continue;
      const kinds = (msg.attachments ?? []).map((a) => a.type ?? "otro");
      if (msg.is_unsupported) kinds.push("unsupported");
      const list = out.get(entry.id) ?? [];
      list.push({
        contact, mid: msg.mid, from_us: fromUs, text: msg.text || null, kinds,
        sent_at: new Date(m.timestamp).toISOString(), deleted: !!msg.is_deleted,
      });
      out.set(entry.id, list);
    }
  }
  return out;
}

const KIND_LABEL: Record<string, string> = {
  image: "Foto", video: "Video", audio: "Audio", file: "Archivo", share: "Publicación compartida", ig_reel: "Reel", reel: "Reel",
  story_mention: "Mención en una historia", ephemeral: "Foto o video temporal", unsupported: "Mensaje que Instagram no comparte con la app",
};
export const kindLabel = (kind: string) => KIND_LABEL[kind] ?? "Adjunto";
