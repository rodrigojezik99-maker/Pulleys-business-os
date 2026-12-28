"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Briefcase, CheckSquare, StickyNote, X } from "lucide-react";
import { field, primaryButton } from "@/components/form";
import { Slide } from "@/components/slide";
import { quickAddProspect } from "@/modules/crm/actions";
import { addInboxItem } from "@/modules/inbox/actions";
import { quickAddTask } from "@/modules/tareas/actions";

type Saved = { error?: string; id?: string };
const KINDS = [
  { key: "tarea", label: "Tarea", icon: CheckSquare, placeholder: "¿Qué hay que hacer?", max: 200, done: "Tarea creada para hoy", href: () => "/tareas", see: "Ver tareas",
    save: (text: string): Promise<Saved> => quickAddTask(text) },
  { key: "gimnasio", label: "Gimnasio", icon: Briefcase, placeholder: "Nombre del gimnasio", max: 160, done: "Gimnasio cargado en el CRM", href: (id?: string) => (id ? `/crm/gimnasios/${id}` : "/crm"), see: "Completar datos",
    save: (text: string): Promise<Saved> => quickAddProspect(text) },
  { key: "nota", label: "Nota", icon: StickyNote, placeholder: "Una idea, un link, algo para no olvidar", max: 5000, done: "Nota guardada", href: () => "/notas", see: "Ver notas",
    save: (text: string): Promise<Saved> => { const f = new FormData(); f.set("body", text); return addInboxItem({}, f); } },
] as const;

/** Crear desde cualquier pantalla: se escribe, Enter, y queda abierto para cargar otra. */
export function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [kindKey, setKind] = useState<(typeof KINDS)[number]["key"]>("tarea");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; href?: string; see?: string; error?: boolean; n: number } | null>(null);
  const kind = KINDS.find((k) => k.key === kindKey)!;

  useEffect(() => {
    const d = dialog.current!;
    if (open && !d.open) { d.showModal(); input.current?.focus(); }
    if (!open && d.open) d.close();
  }, [open]);

  async function save() {
    const text = input.current!.value.trim();
    if (!text || busy) return;
    setBusy(true);
    const r = await kind.save(text).catch((): Saved => ({ error: "No se pudo guardar. Revisá la conexión." }));
    setBusy(false);
    setResult((p) => ({ n: (p?.n ?? 0) + 1, ...(r.error ? { text: r.error, error: true } : { text: kind.done, href: kind.href(r.id), see: kind.see }) }));
    if (!r.error) input.current!.value = "";
    input.current?.focus();
  }

  return (
    <dialog ref={dialog} onClose={() => { setResult(null); onClose(); }} aria-label="Crear"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="sheet w-full max-w-lg bg-panel-solid text-fg">
      <div className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <Slide id="crear" active={kindKey} className="tabs flex gap-1 rounded-full p-1 text-sm">
            {KINDS.map(({ key, label, icon: Icon }) => (
              <button key={key} type="button" data-on={key === kindKey || undefined} aria-pressed={key === kindKey}
                onClick={() => { setKind(key); setResult(null); input.current?.focus(); }}
                className="flex items-center gap-1.5 rounded-full px-3 py-2 font-medium text-fg-soft">
                <Icon className="size-4" />{label}
              </button>
            ))}
          </Slide>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-full p-2 text-fg-soft hover:bg-muted"><X className="size-5" /></button>
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <input ref={input} aria-label={kind.placeholder} placeholder={kind.placeholder} maxLength={kind.max} required autoComplete="off" enterKeyHint="done"
            className={`${field} min-w-0 flex-1 py-3 text-base`} />
          <button disabled={busy} className={primaryButton}>{busy ? "Guardando…" : "Crear"}</button>
        </form>
        <p aria-live="polite" className="min-h-5 text-sm">
          {result && (
            <span key={result.n} className={`rise inline-flex gap-2 ${result.error ? "text-danger" : "text-ok"}`}>
              {result.text}
              {result.href && <Link href={result.href} onClick={onClose} className="font-medium text-brand-ink underline">{result.see}</Link>}
            </span>
          )}
        </p>
      </div>
    </dialog>
  );
}
