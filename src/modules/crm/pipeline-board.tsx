"use client";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import {
  DndContext, PointerSensor, TouchSensor, KeyboardSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { moveDeal } from "./actions";
import { STAGES, STAGE_LABEL, formatMoney, type Lookup, type Stage } from "./constants";
import type { PipelineCard } from "./queries";
import type { Profile } from "@/lib/types";
import { formatDate, todayISO } from "@/lib/dates";

function Card({ deal, owner, dragging }: { deal: PipelineCard; owner?: Profile; dragging?: boolean }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: deal.id });
  const today = todayISO();
  const overdue = deal.next_follow_up && deal.next_follow_up < today;
  const dueToday = deal.next_follow_up === today;
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 50 } : undefined;

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}
      className={`touch-none rounded-lg border border-line bg-panel p-3 text-sm shadow-sm ${dragging ? "opacity-80 shadow-lg" : ""}`}>
      <Link href={`/crm/gimnasios/${deal.gym.id}`} className="font-medium hover:underline" onPointerDown={(e) => e.stopPropagation()}>
        {deal.gym.name}
      </Link>
      {deal.gym.city && <p className="text-xs text-fg-soft">{deal.gym.city}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-soft">
        {owner && <span>{owner.short_name || owner.full_name}</span>}
        {deal.expected_mrr != null && <span>{formatMoney(deal.expected_mrr, deal.currency)}/mes</span>}
        {deal.next_follow_up && (
          <span className={overdue ? "font-medium text-danger" : dueToday ? "font-medium text-warn" : ""}>
            Seguir {formatDate(deal.next_follow_up)}
          </span>
        )}
      </div>
    </div>
  );
}

function Column({ stage, children, count }: { stage: Stage; children: React.ReactNode; count: number }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const tone = stage === "ganado" ? "border-t-ok" : stage === "perdido" ? "border-t-danger" : "border-t-brand";
  return (
    <div ref={setNodeRef}
      className={`flex w-72 shrink-0 flex-col rounded-xl border-t-2 ${tone} bg-muted p-2 ${isOver ? "ring-2 ring-brand" : ""}`}>
      <h3 className="mb-2 flex items-center justify-between px-1 text-sm font-semibold">
        <span>{STAGE_LABEL[stage]}</span><span className="font-normal text-fg-soft">{count}</span>
      </h3>
      <div className="flex min-h-24 flex-col gap-2">{children}</div>
    </div>
  );
}

export function PipelineBoard({ deals, team, lostReasons }: { deals: PipelineCard[]; team: Profile[]; lostReasons: Lookup[] }) {
  const [optimistic, applyMove] = useOptimistic(deals, (state, m: { id: string; stage: Stage }) =>
    state.map((d) => (d.id === m.id ? { ...d, stage: m.stage } : d)));
  const [, start] = useTransition();
  const [pendingLost, setPendingLost] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const owner = (id: string | null) => team.find((p) => p.id === id);

  function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id);
    const to = e.over?.id as Stage | undefined;
    const deal = deals.find((d) => d.id === id);
    if (!to || !deal || deal.stage === to) return;
    if (to === "perdido") { setPendingLost(id); return; }
    setError(null);
    start(async () => {
      applyMove({ id, stage: to });
      try { await moveDeal({ id, stage: to }); } catch (err) { setError((err as Error).message); }
    });
  }

  function confirmLost(form: FormData) {
    const id = pendingLost!;
    const reason = String(form.get("lost_reason_id") || "");
    if (!reason) return;
    setPendingLost(null);
    start(async () => {
      applyMove({ id, stage: "perdido" });
      try { await moveDeal({ id, stage: "perdido", lost_reason_id: reason, lost_notes: String(form.get("lost_notes") || "") }); }
      catch (err) { setError((err as Error).message); }
    });
  }

  return (
    <>
      {error && <p className="mb-2 rounded-lg bg-muted p-2 text-sm text-danger">{error}</p>}
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8">
          {STAGES.map((s) => {
            const col = optimistic.filter((d) => d.stage === s);
            return (
              <Column key={s} stage={s} count={col.length}>
                {col.map((d) => <Card key={d.id} deal={d} owner={owner(d.owner_id)} />)}
              </Column>
            );
          })}
        </div>
      </DndContext>

      {pendingLost && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
          <form action={confirmLost} className="w-full max-w-sm space-y-3 rounded-2xl bg-panel p-5 shadow-xl">
            <h3 className="font-semibold">¿Por qué se perdió?</h3>
            <select name="lost_reason_id" required defaultValue="" className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm">
              <option value="" disabled>Elegí un motivo</option>
              {lostReasons.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <textarea name="lost_notes" placeholder="Detalle (opcional)" rows={3} className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPendingLost(null)} className="rounded-lg px-3 py-2 text-sm text-fg-soft">Cancelar</button>
              <button className="rounded-lg bg-danger px-3 py-2 text-sm font-medium text-white">Marcar perdido</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
