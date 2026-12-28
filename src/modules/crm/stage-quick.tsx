"use client";
import { useState, useTransition } from "react";
import { moveDeal, setNextStep } from "./actions";
import { GROUPS, groupOf, type Lookup, type Stage } from "./constants";

/** Cambiar la etapa de una oportunidad en un toque: selector de etapa + botón "Es cliente". */
export function StageQuick({ dealId, stage, lostReasons, size = "sm" }: {
  dealId: string; stage: Stage; lostReasons: Lookup[]; size?: "sm" | "lg";
}) {
  const [pending, start] = useTransition();
  const [lostOpen, setLostOpen] = useState(false);
  const [waitOpen, setWaitOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = groupOf(stage);
  const lg = size === "lg";

  function go(to: Stage, extra?: { lost_reason_id: string; lost_notes: string }) {
    setError(null);
    start(async () => {
      try { await moveDeal({ id: dealId, stage: to, ...extra }); } catch (e) { setError((e as Error).message); }
    });
  }

  // En espera: se guarda qué tiene que resolver y cuándo retomarlo; ese día aparece en Pendientes.
  function wait(fd: FormData) {
    const resume = String(fd.get("resume") || "");
    if (!/^(19|20)\d\d-\d\d-\d\d$/.test(resume)) { setError("Poné una fecha válida para retomar."); return; }
    const why = String(fd.get("why") || "").trim();
    setWaitOpen(false);
    setError(null);
    start(async () => {
      try {
        await moveDeal({ id: dealId, stage: "en_espera" });
        await setNextStep({ id: dealId, next_step: why ? `Retomar: ${why}` : "Retomar contacto", next_follow_up: resume });
      } catch (e) { setError((e as Error).message); }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Etapa" value={current.key} disabled={pending}
          onChange={(e) => {
            const g = GROUPS.find((x) => x.key === e.target.value)!;
            if (g.key === current.key) return;
            if (g.stage === "perdido") { setWaitOpen(false); setLostOpen(true); return; }
            if (g.stage === "en_espera") { setLostOpen(false); setWaitOpen(true); return; }
            go(g.stage);
          }}
          className={`rounded-full border border-line bg-bg font-medium disabled:opacity-60 ${lg ? "px-4 py-2.5 text-sm" : "px-3 py-2 text-sm"}`}>
          {GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
        </select>
        {current.key !== "cliente" && current.key !== "perdido" && (
          <button type="button" disabled={pending} onClick={() => go("ganado")}
            className={`rounded-full bg-ok font-semibold text-white disabled:opacity-60 ${lg ? "px-5 py-2.5 text-sm" : "px-3.5 py-2 text-sm"}`}>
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
          <select name="lost_reason_id" required defaultValue="" className="rounded-xl border border-line bg-bg px-3 py-2 text-sm">
            <option value="" disabled>Motivo de pérdida</option>
            {lostReasons.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <input name="lost_notes" placeholder="Detalle (opcional)" className="min-w-0 flex-1 basis-40 rounded-xl border border-line bg-bg px-3 py-2 text-sm" />
          <button className="rounded-full bg-danger px-4 py-2 text-sm font-semibold text-white">Confirmar</button>
          <button type="button" onClick={() => setLostOpen(false)} className="px-2 text-sm text-fg-soft">Cancelar</button>
        </form>
      )}
      {waitOpen && (
        <form className="flex flex-wrap items-center gap-2" action={wait}>
          <input name="why" placeholder="¿Qué tienen que resolver antes?" maxLength={280} autoFocus
            className="min-w-0 flex-1 basis-60 rounded-xl border border-line bg-bg px-3 py-2 text-sm" />
          <label className="flex items-center gap-1 text-sm text-fg-soft">
            Retomar el
            <input name="resume" type="date" required
              className="rounded-xl border border-line bg-bg px-3 py-2 text-sm text-fg" />
          </label>
          <button className="rounded-full bg-warn px-4 py-2 text-sm font-semibold text-white">Poner en espera</button>
          <button type="button" onClick={() => setWaitOpen(false)} className="px-2 text-sm text-fg-soft">Cancelar</button>
        </form>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
