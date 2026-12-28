"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition, ViewTransition } from "react";
import { Burst } from "@/components/burst";
import { formatDate } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { updateTask } from "@/modules/tareas/actions";
import { Check } from "@/modules/tareas/check";
import { Pulley } from "./pulley";

type Props = {
  greeting: string;
  today: string;
  /** Vencidas y de hoy, asignadas a quien mira. */
  tasks: Task[];
  /** Cuántas suyas ya completó hoy. */
  doneToday: number;
  /** Lo primero que viene después de hoy. */
  next: Task | null;
};

/** El día en una tarjeta: cada tarea que se tilda sube la pesa. */
export function TodayHero({ greeting, today, tasks, doneToday, next }: Props) {
  const [, start] = useTransition();
  // Tildadas acá y todavía en la lista que mandó el servidor.
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [undo, setUndo] = useState<{ id: string; title: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mark = (id: string, on: boolean) => setChecked((prev) => {
    const s = new Set(prev);
    if (on) s.add(id); else s.delete(id);
    return s;
  });
  const save = (task: { id: string; title: string }, done: boolean) => {
    setError(null);
    mark(task.id, done);
    setUndo(done ? task : null);
    start(async () => {
      try {
        await updateTask({ id: task.id, status: done ? "hecha" : "pendiente" });
      } catch {
        mark(task.id, !done);
        setUndo(null);
        setError(`No se pudo guardar «${task.title}». Probá de nuevo.`);
      }
    });
  };

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 7000);
    return () => clearTimeout(t);
  }, [undo]);

  const done = doneToday + tasks.filter((t) => checked.has(t.id)).length;
  const total = doneToday + tasks.length;
  const left = total - done;
  const complete = total > 0 && left === 0;

  // El festejo es solo cuando se completa la última acá, no al entrar con todo hecho.
  const wasComplete = useRef(complete);
  const [party, setParty] = useState(0);
  useEffect(() => {
    if (complete && !wasComplete.current) setParty((n) => n + 1);
    wasComplete.current = complete;
  }, [complete]);

  return (
    <section className="relative overflow-clip rounded-3xl bg-deep text-white">
      <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] gap-x-3 p-5 md:grid-cols-[minmax(0,1fr)_18rem] md:gap-x-10 md:p-8">
        <header className="self-center md:self-start">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight md:text-5xl">{greeting}</h1>
          <p className="mt-2 text-balance text-white/75 md:text-lg" aria-live="polite">
            {complete ? "Hiciste todo lo de hoy." : total === 0 ? "No tenés nada pendiente para hoy." : done === 0
              ? `Tenés ${left} ${left === 1 ? "tarea" : "tareas"} para hoy.`
              : `${done} de ${total} hechas. ${left === 1 ? "Falta una." : `Faltan ${left}.`}`}
          </p>
        </header>

        <div className="relative h-40 md:row-span-2 md:h-72 md:self-center">
          <Pulley progress={total ? done / total : 0} label={`${done} de ${total} tareas de hoy hechas`} />
          {party > 0 && complete && <Burst key={party} count={36} distance={190} time={1.3} />}
        </div>

        <div className="col-span-2 mt-4 md:col-span-1 md:mt-6">
          {tasks.length > 0 && (
            <ul className="space-y-1">
              {tasks.map((t) => {
                const isDone = checked.has(t.id);
                const late = !!t.due_date && t.due_date < today;
                return (
                  <ViewTransition key={t.id} default="none" exit="row-out" update="row-move">
                    <li className="flex items-center gap-3 rounded-2xl bg-white/[0.07] px-4 py-3">
                      <Check checked={isDone} label={`Marcar como hecha: ${t.title}`} onChange={() => save(t, !isDone)} />
                      <span className="flex min-w-0 flex-1 flex-col md:flex-row md:items-center md:justify-between md:gap-3">
                      <Link href={`/tareas/${t.id}`} className="min-w-0"><span className="strike" data-done={isDone || undefined}>{t.title}</span></Link>
                      {!isDone && (late || t.priority === "urgente") && (
                        <span className={`shrink-0 text-xs font-medium ${late ? "text-[#ffa39a]" : "text-[#ffc46b]"}`}>{late ? `Venció el ${formatDate(t.due_date!)}` : "Urgente"}</span>
                      )}
                      </span>
                    </li>
                  </ViewTransition>
                );
              })}
            </ul>
          )}
          {left === 0 && next && (
            <p className="text-sm text-white/75">Lo próximo: <Link href={`/tareas/${next.id}`} className="font-medium text-brand hover:underline">{next.title}</Link>{next.due_date && `, para el ${formatDate(next.due_date)}`}.</p>
          )}
          <div className="mt-3 flex min-h-6 flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
            <span aria-live="polite">
              {error ? <span role="alert" className="text-[#ffa39a]">{error}</span>
                : undo && <span key={undo.id} className="rise inline-block text-white/75">Tarea hecha. <button type="button" onClick={() => save(undo, false)} className="font-medium text-brand hover:underline">Deshacer</button></span>}
            </span>
            <Link href="/tareas" className="font-medium text-brand hover:underline">Ver todas mis tareas</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
