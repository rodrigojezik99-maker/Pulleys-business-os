"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, CheckSquare, FileText, Pencil, Trash2 } from "lucide-react";
import { field, primaryButton } from "@/components/form";
import { addInboxItem, archiveInboxItem, convertInboxItem, editInboxItem, trashInboxItem, type FormState } from "./actions";
import type { InboxItem } from "./queries";

/** Captura rápida: escribir y Enter (Shift+Enter para otra línea). */
export function CaptureForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addInboxItem, {});
  const ref = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (state.ok) { ref.current?.reset(); input.current?.focus(); } }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-2 rounded-xl border border-line bg-panel p-3">
      <textarea ref={input} name="body" required maxLength={5000} rows={3} autoFocus
        placeholder="¿Qué se te ocurrió? Una idea, algo para no olvidar, un link… lo que sea."
        onKeyDown={(e) => { // En compu, Enter guarda; en celular, Enter es salto de línea y se guarda con el botón.
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) { e.preventDefault(); ref.current?.requestSubmit(); } }}
        className={`${field} resize-y text-base md:text-sm`} />
      <div className="flex items-center justify-end gap-2 [@media(pointer:fine)]:justify-between">
        <span className="hidden text-xs text-fg-soft [@media(pointer:fine)]:inline">Enter para guardar · Shift+Enter para otra línea</span>
        <span className="flex items-center gap-2">
          {state.error && <span className="text-sm text-danger">{state.error}</span>}
          <button disabled={pending} className={primaryButton}>Anotar</button>
        </span>
      </div>
    </form>
  );
}

const iconBtn = "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-fg-soft hover:bg-muted hover:text-fg disabled:opacity-50";

export function InboxActions({ item }: { item: InboxItem }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>) => start(async () => {
    try { setError(null); await fn(); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo."); }
  });
  const convert = (to: "task" | "process") => run(async () => router.push(await convertInboxItem(item.id, to)));

  if (editing) {
    return (
      <form className="space-y-2" onSubmit={(e) => {
        e.preventDefault();
        const body = String(new FormData(e.currentTarget).get("body") ?? "");
        run(async () => { await editInboxItem(item.id, body); setEditing(false); });
      }}>
        <textarea name="body" defaultValue={item.body} rows={4} maxLength={5000} autoFocus className={`${field} resize-y`} />
        <div className="flex gap-2">
          <button disabled={pending} className={primaryButton}>Guardar</button>
          <button type="button" onClick={() => setEditing(false)} className={iconBtn}>Cancelar</button>
          {error && <span className="text-sm text-danger">{error}</span>}
        </div>
      </form>
    );
  }

  return (
    <>
      <p className="whitespace-pre-wrap break-words text-sm">{item.body}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {item.status === "nueva" && <>
          <button disabled={pending} onClick={() => convert("task")} className={`${iconBtn} text-brand-ink`}><CheckSquare className="size-3.5" />Pasar a tarea</button>
          <button disabled={pending} onClick={() => convert("process")} className={iconBtn}><FileText className="size-3.5" />Pasar a proceso</button>
          <button disabled={pending} onClick={() => setEditing(true)} className={iconBtn}><Pencil className="size-3.5" />Editar</button>
          <button disabled={pending} onClick={() => run(() => archiveInboxItem(item.id, true))} className={iconBtn}><Archive className="size-3.5" />Archivar</button>
        </>}
        {item.status === "archivada" &&
          <button disabled={pending} onClick={() => run(() => archiveInboxItem(item.id, false))} className={iconBtn}><ArchiveRestore className="size-3.5" />Volver a pendientes</button>}
        {item.status !== "convertida" &&
          <button disabled={pending} aria-label="Eliminar" onClick={() => { if (confirm("¿Eliminar esta nota?")) run(() => trashInboxItem(item.id)); }}
            className={`${iconBtn} hover:text-danger`}><Trash2 className="size-3.5" /></button>}
        {error && <span className="text-sm text-danger">{error}</span>}
      </div>
    </>
  );
}
