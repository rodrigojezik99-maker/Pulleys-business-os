"use client";
import { startTransition, useEffect, useSyncExternalStore, useTransition } from "react";
import { Check, TriangleAlert } from "lucide-react";

type Toast = { id: number; text: string; error?: boolean; undo?: () => Promise<unknown> };
let current: Toast | null = null;
let n = 0;
const listeners = new Set<() => void>();
const set = (t: Toast | null) => { current = t; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Aviso corto al pie. Con `undo` ofrece Deshacer durante unos segundos. */
export const toast = (text: string, undo?: Toast["undo"]) => set({ id: ++n, text, undo });
export const toastError = (text = "No se pudo guardar. Probá de nuevo.") => set({ id: ++n, text, error: true });

/** Ejecuta un cambio, avisa cómo salió y, si se puede, deja deshacerlo. */
export function useRun() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<unknown>, opts: { ok?: string; undo?: () => Promise<unknown>; after?: () => void; error?: string } = {}) =>
    start(async () => {
      try { await fn(); } catch { toastError(opts.error); return; }
      if (opts.ok) toast(opts.ok, opts.undo);
      startTransition(() => opts.after?.());
    });
  return { pending, run };
}

export function Toaster() {
  const t = useSyncExternalStore(subscribe, () => current, () => null);
  useEffect(() => {
    if (!t) return;
    const timer = setTimeout(() => { if (current === t) set(null); }, t.undo || t.error ? 7000 : 3000);
    return () => clearTimeout(timer);
  }, [t]);
  const undo = () => {
    const fn = t!.undo!;
    set(null);
    startTransition(async () => { try { await fn(); } catch { toastError("No se pudo deshacer."); } });
  };
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 md:bottom-8 md:left-60">
      {t && (
        <div key={t.id} className="toast pointer-events-auto flex max-w-full items-center gap-3 rounded-full border border-white/15 bg-deep py-2 pl-2.5 pr-5 text-sm text-white shadow-xl">
          <span className={`pop grid size-7 shrink-0 place-items-center rounded-full ${t.error ? "bg-[#ffa39a]" : "bg-brand"} text-brand-fg`}>
            {t.error ? <TriangleAlert className="size-4" /> : <Check className="size-4" strokeWidth={3} />}
          </span>
          <span className="min-w-0 truncate">{t.text}</span>
          {t.undo && <button type="button" onClick={undo} className="-my-2 shrink-0 py-2 font-semibold text-brand">Deshacer</button>}
        </div>
      )}
    </div>
  );
}
