"use client";
import { useActionState } from "react";
import { FormMessage, primaryButton } from "@/components/form";
import { decideConsent, type ConsentState } from "./actions";

export function ConsentForm({ authorizationId }: { authorizationId: string }) {
  const [state, action, pending] = useActionState<ConsentState, FormData>(decideConsent, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="authorization_id" value={authorizationId} />
      <FormMessage state={state} />
      <div className="flex gap-2">
        <button name="decision" value="approve" disabled={pending} className={`${primaryButton} flex-1`}>
          {pending ? "Conectando…" : "Permitir"}
        </button>
        <button name="decision" value="deny" disabled={pending}
          className="flex-1 rounded-lg border border-line px-4 py-2 text-sm font-medium hover:border-danger disabled:opacity-60">
          Cancelar
        </button>
      </div>
    </form>
  );
}
