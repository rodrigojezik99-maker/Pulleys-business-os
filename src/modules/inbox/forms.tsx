"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, ArrowUp, CheckSquare, FileText, Pencil, Trash2 } from "lucide-react";
import { field, primaryButton } from "@/components/form";
import { useRun } from "@/components/toast";
import { darkField, ghost } from "@/components/ui";
import { addInboxItem, archiveInboxItem, convertInboxItem, editInboxItem, trashInboxItem, type FormState } from "./actions";
import type { InboxItem } from "./queries";

/** Captura rápida: escribir y Enter (Shift+Enter para otra línea). */
export function CaptureForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addInboxItem, {});
  const ref = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (state.ok) { ref.current?.reset(); input.current?.focus(); } }, [state]);
  return (
    <form ref={ref} action={action} className="mt-5">
      <div className="relative">
        <textarea ref={input} name="body" required maxLength={5000} rows={3} aria-label="Nueva nota" placeholder="Una idea, un link, algo para no olvidar…"
          onKeyDown={(e) => { // En compu, Enter guarda; en celular, Enter es salto de línea y se guarda con el botón.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) { e.preventDefault(); ref.current?.requestSubmit(); } }}
          className={`${darkField} resize-none !pr-16`} />
        <button disabled={pending} aria-label="Anotar" className="group absolute bottom-3.5 right-2.5 grid size-11 place-items-center rounded-full bg-brand text-brand-fg disabled:opacity-60">
          <ArrowUp className="size-5 transition-transform duration-300 group-hover:-translate-y-0.5" />
        </button>
      </div>
      {state.error && <p role="alert" className="mt-2 text-sm text-[#ffa39a]">{state.error}</p>}
    </form>
  );
}

/** Una nota como papel: se lee entera y se resuelve de un toque. */
export function InboxNote({ item, tint, children }: { item: InboxItem; tint: number; children: React.ReactNode }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [editing, setEditing] = useState(false);
  const icon = "grid size-9 place-items-center rounded-full text-fg-soft hover:bg-black/5 hover:text-fg disabled:opacity-50";
  const convert = (to: "task" | "process") => run(async () => router.push(await convertInboxItem(item.id, to)));
  const archive = (on: boolean) => run(() => archiveInboxItem(item.id, on), { ok: on ? "Nota archivada" : "Nota recuperada", undo: () => archiveInboxItem(item.id, !on) });

  return (
    <article className="rounded-3xl p-5 transition-[rotate] duration-300 [transition-timing-function:var(--spring)] hover:rotate-[-0.6deg]" style={{ background: TINTS[tint % TINTS.length] }}>
      <div className="mb-2 text-sm text-fg-soft">{children}</div>
      {editing ? (
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const body = String(new FormData(e.currentTarget).get("body") ?? "");
          run(() => editInboxItem(item.id, body), { ok: "Nota guardada", after: () => setEditing(false) });
        }}>
          <textarea name="body" aria-label="Nota" defaultValue={item.body} rows={5} maxLength={5000} autoFocus className={`${field} resize-y`} />
          <button disabled={pending} className={primaryButton}>Guardar</button>
          <button type="button" onClick={() => setEditing(false)} className={ghost}>Cancelar</button>
        </form>
      ) : (
        <>
          <p className="whitespace-pre-wrap break-words text-lg leading-snug">{item.body}</p>
          <div className="-mb-2 -mr-2 mt-4 flex items-center">
            {item.status === "nueva" && <>
              <button disabled={pending} onClick={() => convert("task")} className="mr-auto inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full bg-deep px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><CheckSquare className="size-4" />Hacer tarea</button>
              <button disabled={pending} onClick={() => convert("process")} aria-label="Pasar a proceso" title="Pasar a proceso" className={icon}><FileText className="size-5" /></button>
              <button disabled={pending} onClick={() => setEditing(true)} aria-label="Editar" title="Editar" className={icon}><Pencil className="size-5" /></button>
              <button disabled={pending} onClick={() => archive(true)} aria-label="Archivar" title="Archivar" className={icon}><Archive className="size-5" /></button>
            </>}
            {item.status === "archivada" && <button disabled={pending} onClick={() => archive(false)} className="mr-auto inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full bg-deep px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><ArchiveRestore className="size-4" />Recuperar</button>}
            {item.status !== "convertida" && <button disabled={pending} aria-label="Eliminar" title="Eliminar" onClick={() => { if (confirm("¿Eliminar esta nota?")) run(() => trashInboxItem(item.id), { ok: "Nota eliminada" }); }} className={`${icon} hover:!text-danger`}><Trash2 className="size-5" /></button>}
          </div>
        </>
      )}
    </article>
  );
}

/** Papeles de colores, todos claros para que el texto se lea igual en cualquiera. */
const TINTS = ["#eef5c4", "#ffffff", "#dfe9ec", "#fbeacb"];
