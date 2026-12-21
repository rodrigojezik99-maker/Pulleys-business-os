import "server-only";
import { sendNotification, WebPushError } from "web-push";

export type StoredSubscription = { endpoint: string; p256dh: string; auth: string };
export type PushPayload = { title: string; body: string; url?: string; tag?: string };

function vapid() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) throw new Error("Faltan NEXT_PUBLIC_VAPID_PUBLIC_KEY o VAPID_PRIVATE_KEY");
  return { subject: process.env.VAPID_SUBJECT || "https://pulleys-business-os.vercel.app", publicKey, privateKey };
}

/** Manda un push. Devuelve "gone" si el dispositivo dio de baja la suscripción (hay que borrarla). */
export async function sendPush(sub: StoredSubscription, payload: PushPayload): Promise<"ok" | "gone" | "error"> {
  try {
    await sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { vapidDetails: vapid(), TTL: 60 * 60 * 6, urgency: "high" },
    );
    return "ok";
  } catch (e) {
    if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) return "gone";
    console.error("push", e instanceof WebPushError ? `${e.statusCode} ${e.body}` : e);
    return "error";
  }
}
