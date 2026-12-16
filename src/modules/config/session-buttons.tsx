"use client";
import { useTransition } from "react";
import { revokeSessions, setUserActive } from "./actions";

const btn = "rounded-md border border-line px-2 py-1 text-xs hover:border-danger hover:text-danger disabled:opacity-50";

export function RevokeButton({ userId, sessionId, label, confirmText }: { userId: string; sessionId?: string; label: string; confirmText: string }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} className={btn}
      onClick={() => { if (confirm(confirmText)) start(() => revokeSessions(userId, sessionId)); }}>
      {pending ? "Revocando…" : label}
    </button>
  );
}

export function ActiveToggle({ userId, active, name }: { userId: string; active: boolean; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} className={btn}
      onClick={() => {
        const msg = active ? `¿Desactivar a ${name}? Pierde el acceso al instante y se cierran sus sesiones.` : `¿Reactivar a ${name}?`;
        if (confirm(msg)) start(() => setUserActive(userId, !active));
      }}>
      {active ? "Desactivar" : "Reactivar"}
    </button>
  );
}
