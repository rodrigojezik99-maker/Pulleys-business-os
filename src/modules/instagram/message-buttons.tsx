"use client";
import { useState, useTransition } from "react";
import { Check, MessageCircle, RotateCcw } from "lucide-react";
import { primaryButton } from "@/components/form";
import { useRun } from "@/components/toast";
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
  const { pending: busy, run } = useRun();
  return (
    <button type="button" disabled={busy} onClick={() => run(() => setThreadPending(id, !isPending), { ok: isPending ? "Mensaje atendido" : "Volvió a pendientes", undo: () => setThreadPending(id, isPending) })}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60 ${isPending ? "bg-brand text-brand-fg" : "bg-muted text-fg-soft hover:text-fg"}`}>
      {isPending ? <><Check className="size-4" strokeWidth={3} />Atendido</> : <><RotateCcw className="size-4" />Reabrir</>}
    </button>
  );
}
