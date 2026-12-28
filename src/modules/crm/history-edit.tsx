"use client";
import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { deleteHistoryEntry, trashActivity, updateActivity, updateHistoryEntry } from "./actions";
import { field } from "./ui";
import { todayISO } from "@/lib/dates";

type Props =
  | { kind: "stage"; id: string; date: string; children: React.ReactNode }
  | { kind: "activity"; id: string; date: string; summary: string; outcome: string | null; children: React.ReactNode };

/** Una fila del historial con un lápiz: al tocarlo se puede cambiar la fecha (y el texto) o borrarla. */
export function HistoryEntry(props: Props) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<void>) => {
    setError(null);
    start(async () => {
      try { await fn(); setEditing(false); } catch (e) { setError((e as Error).message); }
    });
  };

  if (!editing) {
    return (
      <div className="group flex items-start gap-2">
        <div className="min-w-0 flex-1">{props.children}</div>
        <button type="button" aria-label="Editar" title="Editar o borrar" onClick={() => setEditing(true)}
          className="mt-0.5 shrink-0 text-fg-soft opacity-60 hover:text-brand-ink hover:opacity-100">
          <Pencil className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <form className="space-y-2 rounded-lg border border-brand/40 bg-panel p-3" action={(fd) => {
      const date = String(fd.get("date"));
      run(() => props.kind === "stage"
        ? updateHistoryEntry({ id: props.id, date })
        : updateActivity({ id: props.id, date, summary: String(fd.get("summary")), outcome: String(fd.get("outcome") || "") }));
    }}>
      <label className="flex items-center gap-2 text-sm">
        Fecha <input name="date" type="date" required max={todayISO()} defaultValue={props.date} className="rounded-md border border-line bg-bg px-2 py-1 text-sm" />
      </label>
      {props.kind === "activity" && (
        <>
          <textarea name="summary" rows={2} required defaultValue={props.summary} className={field} />
          <input name="outcome" placeholder="Qué se acordó" defaultValue={props.outcome ?? ""} className={field} />
        </>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={pending} className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-brand-fg disabled:opacity-60">{pending ? "Guardando…" : "Guardar"}</button>
        <button type="button" disabled={pending} onClick={() => setEditing(false)} className="px-2 text-sm text-fg-soft">Cancelar</button>
        <button type="button" disabled={pending}
          onClick={() => { if (confirm("¿Borrar esta entrada del historial?")) run(() => props.kind === "stage" ? deleteHistoryEntry(props.id) : trashActivity(props.id)); }}
          className="ml-auto text-sm text-fg-soft hover:text-danger">Borrar</button>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </form>
  );
}
