"use client";
import { useEffect, useState, useTransition } from "react";
import { BellRing } from "lucide-react";
import { primaryButton } from "@/components/form";
import { removePushSubscription, savePushSubscription, sendTestPush } from "./actions";

type Status = "cargando" | "sin-soporte" | "ios-instalar" | "bloqueadas" | "apagadas" | "activadas";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function keyToBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Mac/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return ua.slice(0, 120);
}

/** Activa o desactiva el push diario de pendientes en este dispositivo. */
export function PushToggle() {
  const [status, setStatus] = useState<Status>("cargando");
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad/.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches
        || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setStatus(ios && !standalone ? "ios-instalar" : "sin-soporte");
        return;
      }
      if (Notification.permission === "denied") return setStatus("bloqueadas");
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        // Por si la base la perdió (o el dispositivo cambió de persona): se vuelve a guardar.
        savePushSubscription(sub.toJSON(), deviceName()).catch(() => {});
        setStatus("activadas");
      } else setStatus("apagadas");
    })().catch(() => setStatus("sin-soporte"));
  }, []);

  const activate = () => start(async () => {
    setNote(null);
    try {
      if (!VAPID_PUBLIC_KEY) throw new Error("Falta configurar la clave de notificaciones en el servidor.");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "bloqueadas" : "apagadas");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(VAPID_PUBLIC_KEY) });
      await savePushSubscription(sub.toJSON(), deviceName());
      setStatus("activadas");
      setNote("Activadas. Mañana a las 10:00 te llega el resumen.");
    } catch (e) {
      setNote(e instanceof Error ? e.message : "No se pudo activar.");
    }
  });

  const deactivate = () => start(async () => {
    setNote(null);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await removePushSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setStatus("apagadas");
  });

  const test = () => start(async () => {
    const { sent } = await sendTestPush();
    setNote(sent ? "Te mandamos una notificación de prueba." : "No se pudo mandar la prueba. Probá desactivar y volver a activar.");
  });

  const text: Record<Status, string> = {
    cargando: "Revisando este dispositivo…",
    "sin-soporte": "Este navegador no admite notificaciones push.",
    "ios-instalar": "En iPhone, abrí Pulleys OS desde el ícono de la pantalla de inicio (Compartir > Agregar a inicio) y activalas desde ahí.",
    bloqueadas: "Las notificaciones están bloqueadas para Pulleys OS. Habilitalas en Ajustes > Notificaciones > Pulleys OS y volvé a esta pantalla.",
    apagadas: "Todos los días a las 10:00 te llega al celular un resumen con tus tareas y seguimientos del día, aunque esté bloqueado.",
    activadas: "Activadas en este dispositivo. Todos los días a las 10:00 te llega el resumen de tus pendientes.",
  };

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-line bg-panel p-4 sm:flex-row sm:items-center">
      <BellRing className="size-5 shrink-0 text-brand-ink" />
      <div className="flex-1 text-sm">
        <p className="font-medium">Notificaciones en el celular</p>
        <p className="text-fg-soft">{text[status]}</p>
        {note && <p className="mt-1 text-fg">{note}</p>}
      </div>
      <div className="flex gap-2">
        {status === "apagadas" && <button onClick={activate} disabled={pending} className={primaryButton}>Activar</button>}
        {status === "activadas" && (
          <>
            <button onClick={test} disabled={pending} className="rounded-full border border-line bg-panel px-4 py-2 text-sm disabled:opacity-60">Probar</button>
            <button onClick={deactivate} disabled={pending} className="rounded-lg px-3 py-2 text-sm text-fg-soft disabled:opacity-60">Desactivar</button>
          </>
        )}
      </div>
    </section>
  );
}
