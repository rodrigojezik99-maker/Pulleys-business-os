"use client";
import { useState, useTransition } from "react";
import { moveDeal, setFollowUp } from "./actions";
import { GROUPS, groupOf, type Lookup, type Stage } from "./constants";

/** Cambiar la etapa de una oportunidad en un toque: selector de etapa + botón "Es cliente". */
export function StageQuick({ dealId, stage, lostReasons, size = "sm" }: {
  dealId: string; stage: Stage; lostReasons: Lookup[]; size?: "sm" | "lg";
}) {
  const [pending, start] = useTransition();
  const [lostOpen, setLostOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = groupOf(stage);
  const lg = size === "lg";

  function go(to: Stage, extra?: { lost_reason_id: string; lost_notes: string }) {
    setError(null);
    start(async () => {
      try { await moveDeal({ id: dealId, stage: to, ...extra }); } catch (e) { setError((e as Error).message); }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Etapa" value={current.key} disabled={pending}
          onChange={(e) => {
            const g = GROUPS.find((x) => x.key === e.target.value)!;
            if (g.key === current.key) return;
            if (g.stage === "perdido") { setLostOpen(true); return; }
            go(g.stage);
          }}
          className={`rounded-lg border border-line bg-bg font-medium disabled:opacity-60 ${lg ? "px-3 py-2 text-sm" : "px-2 py-1 text-xs"}`}>
          {GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
        </select>
        {current.key !== "cliente" && current.key !== "perdido" && (
          <button type="button" disabled={pending} onClick={() => go("ganado")}
            className={`rounded-lg bg-ok font-semibold text-black disabled:opacity-60 ${lg ? "px-4 py-2 text-sm" : "px-2.5 py-1 text-xs"}`}>
            ✓ Es cliente
          </button>
        )}
        {pending && <span className="text-xs text-fg-soft">Guardando…</span>}
      </div>
      {lostOpen && (
        <form className="flex flex-wrap gap-2" action={(fd) => {
          setLostOpen(false);
          go("perdido", { lost_reason_id: String(fd.get("lost_reason_id")), lost_notes: String(fd.get("lost_notes") || "") });
        }}>
          <select name="lost_reason_id" required defaultValue="" className="rounded-lg border border-line bg-bg px-2 py-1 text-sm">
            <option value="" disabled>¿Por qué se perdió?</option>
            {lostReasons.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <input name="lost_notes" placeholder="Detalle (opcional)" className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-2 py-1 text-sm" />
          <button className="rounded-lg bg-danger px-3 py-1 text-sm text-white">Confirmar</button>
          <button type="button" onClick={() => setLostOpen(false)} className="px-2 text-sm text-fg-soft">Cancelar</button>
        </form>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

/** Fecha del próximo paso editable en el lugar. Vacía en una oportunidad abierta = alerta. */
export function FollowUpInput({ dealId, value, today }: { dealId: string; value: string | null; today: string }) {
  const [pending, start] = useTransition();
  const tone = !value ? "border-warn text-warn" : value < today ? "border-danger text-danger" : value === today ? "border-warn text-warn" : "border-line";
  return (
    <label className="flex items-center gap-1 text-xs text-fg-soft">
      Próximo paso
      <input type="date" defaultValue={value ?? ""} disabled={pending}
        onChange={(e) => { const v = e.target.value || null; start(() => setFollowUp(dealId, v)); }}
        className={`rounded-md border bg-bg px-1.5 py-0.5 text-xs disabled:opacity-60 ${tone}`} />
    </label>
  );
}
