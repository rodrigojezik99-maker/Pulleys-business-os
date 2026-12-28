"use client";
import Link from "next/link";
import { useOptimistic, useState, useTransition, ViewTransition } from "react";
import { ArrowRight, Flame } from "lucide-react";
import { toast, toastError } from "@/components/toast";
import { Avatar } from "@/components/ui";
import { dayLabel } from "@/lib/dates";
import { TASK_STATUS_LABEL, type Profile, type Task, type TaskStatus } from "@/lib/types";
import { updateTask } from "./actions";

const COLUMNS: TaskStatus[] = ["pendiente", "en_curso", "en_revision", "bloqueada", "hecha"];
const NEXT: Partial<Record<TaskStatus, TaskStatus>> = { pendiente: "en_curso", en_curso: "en_revision", en_revision: "hecha", bloqueada: "en_curso" };

/** Tablero: en la compu se arrastra la tarjeta; en el celular se avanza con la flecha. */
export function TaskBoard({ tasks: saved, team, today }: { tasks: Task[]; team: Profile[]; today: string }) {
  const [, start] = useTransition();
  const [tasks, move] = useOptimistic(saved, (list: Task[], m: { id: string; status: TaskStatus }) => list.map((t) => (t.id === m.id ? { ...t, status: m.status } : t)));
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);

  const go = (t: Task, status: TaskStatus) => {
    if (t.status === status) return;
    const from = t.status;
    start(async () => {
      move({ id: t.id, status });
      try {
        await updateTask({ id: t.id, status });
        toast(status === "hecha" ? "Tarea hecha" : `Pasó a ${TASK_STATUS_LABEL[status].toLowerCase()}`, () => updateTask({ id: t.id, status: from }));
      } catch { toastError(); }
    });
  };

  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-5 md:px-0">
      {COLUMNS.map((s) => {
        const col = tasks.filter((t) => t.status === s);
        return (
          <section key={s} data-over={over === s || undefined} aria-label={TASK_STATUS_LABEL[s]}
            onDragOver={(e) => { if (dragging) { e.preventDefault(); setOver(s); } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
            onDrop={(e) => { e.preventDefault(); const t = tasks.find((x) => x.id === dragging); setOver(null); setDragging(null); if (t) go(t, s); }}
            className="min-h-64 w-[78vw] shrink-0 snap-center rounded-3xl border border-line bg-[#e6e9e1] p-3 transition-colors md:w-auto">
            <h2 className="mb-3 flex items-center justify-between px-1.5 font-semibold">{TASK_STATUS_LABEL[s]}{s !== "hecha" && <span className="font-normal text-fg-soft">{col.length}</span>}</h2>
            <ul className="space-y-2">
              {col.map((t) => {
                const p = team.find((x) => x.id === t.assignee_id);
                const next = NEXT[s];
                const late = !!t.due_date && t.due_date < today;
                return (
                  <ViewTransition key={t.id} name={`tarea-${t.id}`} default="none" update="row-move" share="row-move">
                    <li draggable data-dragging={dragging === t.id || undefined}
                      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", t.title); setDragging(t.id); }}
                      onDragEnd={() => { setDragging(null); setOver(null); }}
                      className="rounded-2xl bg-panel p-3.5 shadow-[0_1px_2px_rgb(27_34_39/0.12)]">
                      <Link href={`/tareas/${t.id}`} draggable={false} className="font-medium leading-snug hover:text-brand-ink">{t.title}</Link>
                      <div className="mt-3 flex items-center gap-2 text-sm">
                        <Avatar name={p ? p.short_name || p.full_name : null} className="size-7 text-xs" />
                        {t.due_date && <span className={late ? "text-danger" : "text-fg-soft"}>{dayLabel(t.due_date, today)}</span>}
                        {t.priority === "urgente" && <Flame className="size-4 text-danger" aria-label="Urgente" />}
                        {next && (
                          <button type="button" onClick={() => go(t, next)} aria-label={`Pasar a ${TASK_STATUS_LABEL[next].toLowerCase()}: ${t.title}`} title={`Pasar a ${TASK_STATUS_LABEL[next].toLowerCase()}`}
                            className="ml-auto grid size-9 place-items-center rounded-full bg-muted hover:bg-brand"><ArrowRight className="size-4" /></button>
                        )}
                      </div>
                    </li>
                  </ViewTransition>
                );
              })}
              {!col.length && <li className="rounded-2xl border border-dashed border-fg-soft/40 px-3 py-6 text-center text-sm text-fg-soft">{s === "hecha" ? "Soltá acá lo que terminaste" : "Vacío"}</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
