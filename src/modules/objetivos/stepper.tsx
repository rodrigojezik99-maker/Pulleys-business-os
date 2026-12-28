"use client";
import { useOptimistic, useState, useTransition } from "react";
import { Minus, Plus, Trophy } from "lucide-react";
import { Burst } from "@/components/burst";
import { toast, toastError } from "@/components/toast";
import { setGoalStatus, updateProgress } from "./actions";
import type { Goal } from "./calc";

const nf = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });
/** De a uno en metas chicas; en las grandes, un salto redondo cercano al 1%. */
const stepOf = (target: number) => (target <= 100 ? 1 : 10 ** (Math.floor(Math.log10(target)) - 1));

/** Avance con botones: sumar uno no pide abrir nada. */
export function Stepper({ goal }: { goal: Goal & { target: number } }) {
  const [, start] = useTransition();
  const [value, setValue] = useOptimistic(Number(goal.current));
  const [typing, setTyping] = useState(false);
  const [party, setParty] = useState(0);
  const target = Number(goal.target);
  const step = stepOf(target);
  const pct = Math.min(100, Math.max(0, (value / target) * 100));
  const reached = value >= target;

  const save = (next: number) => {
    const v = Math.max(0, Math.round(next * 100) / 100);
    if (v === value) return;
    if (v >= target && value < target) setParty((n) => n + 1);
    start(async () => {
      setValue(v);
      try { await updateProgress(goal.id, String(v)); } catch { toastError(); }
    });
  };
  const finish = () => start(async () => {
    try { await setGoalStatus(goal.id, "logrado"); toast("¡Objetivo logrado!", () => setGoalStatus(goal.id, "en_curso")); } catch { toastError(); }
  });
  const btn = "grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-40";

  return (
    <div>
      <div className="flex items-center gap-3">
        <button type="button" aria-label={`Restar ${nf.format(step)}: ${goal.title}`} disabled={value <= 0} onClick={() => save(value - step)} className={`${btn} bg-muted hover:bg-line`}><Minus className="size-5" /></button>
        <div className="min-w-0 flex-1 text-center">
          {typing ? (
            <input inputMode="decimal" autoFocus defaultValue={nf.format(value).replace(/\./g, "")} aria-label="Avance actual" onFocus={(e) => e.target.select()}
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setTyping(false); }}
              onBlur={(e) => { const v = Number(e.target.value.replace(",", ".")); setTyping(false); if (e.target.value.trim() && Number.isFinite(v)) save(v); }}
              className="w-28 rounded-xl border border-brand-ink bg-bg px-2 py-0.5 text-center text-2xl font-semibold outline-none" />
          ) : (
            <button type="button" onClick={() => setTyping(true)} title="Escribir el número" className="text-3xl font-semibold tabular-nums hover:text-brand-ink"><span key={value} className="pop inline-block">{nf.format(value)}</span></button>
          )}
          <p className="truncate text-sm text-fg-soft">de {nf.format(target)} {goal.unit}</p>
        </div>
        <span className="relative">
          <button type="button" aria-label={`Sumar ${nf.format(step)}: ${goal.title}`} onClick={() => save(value + step)} className={`${btn} bg-brand text-brand-fg`}><Plus className="size-5" strokeWidth={2.5} /></button>
          {party > 0 && <Burst key={party} count={24} distance={120} time={1} />}
        </span>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted"><div className="grow-x h-full rounded-full bg-brand transition-[width] duration-500 [transition-timing-function:var(--spring)]" style={{ width: `${pct}%` }} /></div>
      {reached && <button type="button" onClick={finish} className="rise mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep px-4 py-2.5 text-sm font-semibold text-white"><Trophy className="size-4 text-brand" />Marcar como logrado</button>}
    </div>
  );
}
