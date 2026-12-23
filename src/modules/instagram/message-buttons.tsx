"use client";
import { useState, useTransition } from "react";
import { Check, MessageCircle, RotateCcw } from "lucide-react";
import { primaryButton } from "@/components/form";
import { enableMessages, setThreadPending } from "./actions";

export function EnableMessagesButton() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <button type="button" disabled={pending} className={`${primaryButton} inline-flex items-center gap-1.5`}
        onClick={() => start(async () => { setError(null); const r = await enableMessages(); if (r.error) setError(r.error); })}>
        <MessageCircle className="size-4" />{pending ? "Activando…" : "Activar mensajes"}
      </button>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

export function PendingButton({ id, pending: isPending }: { id: string; pending: boolean }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={busy}
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-fg-soft hover:bg-muted hover:text-fg disabled:opacity-50"
        onClick={() => start(async () => { try { setError(null); await setThreadPending(id, !isPending); } catch { setError("No se pudo guardar."); } })}>
        {isPending ? <><Check className="size-3.5" />Marcar atendido</> : <><RotateCcw className="size-3.5" />Volver a pendientes</>}
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </span>
  );
}
