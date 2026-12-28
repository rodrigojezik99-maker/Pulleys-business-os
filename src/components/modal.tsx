"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Ventana para crear o editar: sube desde abajo en el celular y aparece al centro en la compu. */
export function Modal({ open, onClose, title, wide, children }: { open: boolean; onClose: () => void; title: string; wide?: boolean; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={dialog} onClose={onClose} aria-label={title} onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}
      onKeyDown={(e) => e.stopPropagation()} className={`sheet tall w-full bg-panel-solid text-left text-fg ${wide ? "wide" : ""}`}>
      {open && (
        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 className="text-xl font-semibold leading-snug">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 -mt-1 rounded-full p-2 text-fg-soft hover:bg-muted"><X className="size-5" /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
