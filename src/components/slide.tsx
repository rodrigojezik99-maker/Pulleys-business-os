"use client";
import { useLayoutEffect, useRef } from "react";

type Box = { x: number; y: number; w: number; h: number };
/** Última posición de cada grupo: al cambiar de pantalla, el resaltado arranca desde donde estaba. */
const last = new Map<string, Box>();

/**
 * Contenedor con un resaltado que se desliza hasta el elemento marcado con data-on.
 * Hasta que mide (o sin JavaScript), el elemento activo se pinta solo: ver .slide en globals.css.
 */
export function Slide({ id, active, className = "", children }: { id: string; active: string | null; className?: string; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const box = root.current!, mark = pill.current!;
    const measure = (): Box | null => {
      const on = box.querySelector<HTMLElement>("[data-on]");
      return on && on.offsetWidth ? { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight } : null;
    };
    const place = (b: Box, animate: boolean) => {
      mark.style.transition = animate ? "" : "none";
      mark.style.transform = `translate(${b.x}px, ${b.y}px)`;
      mark.style.width = `${b.w}px`;
      mark.style.height = `${b.h}px`;
    };
    const go = (animate: boolean) => {
      const to = measure();
      box.toggleAttribute("data-ready", !!to);
      if (!to) return;
      const from = last.get(id);
      if (animate && from) {
        place(from, false);
        void mark.offsetWidth; // fuerza el punto de partida antes de animar
      }
      place(to, animate && !!from);
      last.set(id, to);
    };
    go(true);
    const on = box.querySelector<HTMLElement>("[data-on]");
    if (on && box.scrollWidth > box.clientWidth) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
    let first = true; // el observador avisa una vez al empezar: ahí ya está ubicado
    const ro = new ResizeObserver(() => { if (first) first = false; else go(false); });
    ro.observe(box);
    return () => ro.disconnect();
  }, [id, active]);

  return (
    <div ref={root} className={`slide relative ${className}`}>
      <span ref={pill} aria-hidden className="slide-mark" />
      {children}
    </div>
  );
}
