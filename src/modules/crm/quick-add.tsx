"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { quickAddProspect } from "./actions";
import { field, primaryButton } from "@/components/form";

type Item = { key: number; name: string; id?: string; error?: string };

/**
 * Alta en un paso: se escribe el nombre, Enter y listo. El campo se vacía enseguida y mantiene el foco
 * (y el teclado del celular abierto) para cargar varios seguidos. El resto se completa después en la ficha.
 */
export function QuickAddProspect() {
  const input = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const [items, setItems] = useState<Item[]>([]);

  async function save(key: number, name: string) {
    const result = await quickAddProspect(name).catch(() => ({ error: "No se pudo guardar. Revisá la conexión." }));
    setItems((prev) => prev.map((i) => (i.key === key ? { key, name, ...result } : i)));
  }

  function add() {
    const name = input.current?.value.trim();
    input.current?.focus();
    if (!name) return;
    input.current!.value = "";
    const key = nextKey.current++;
    // Quedan a la vista los últimos 3 y siempre los que fallaron, para no perder ninguno.
    setItems((prev) => [{ key, name }, ...prev.filter((i, n) => n < 2 || !i.id)]);
    void save(key, name);
  }

  function retry(item: Item) {
    setItems((prev) => prev.map((i) => (i.key === item.key ? { key: i.key, name: i.name } : i)));
    void save(item.key, item.name);
  }

  return (
    <section className="space-y-2 rounded-xl border border-line bg-panel p-3 md:p-4">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input ref={input} name="name" aria-label="Nombre del prospecto" placeholder="Nombre del gimnasio y Enter" required maxLength={160}
          autoComplete="off" autoCapitalize="words" enterKeyHint="done" className={`${field} min-w-0 flex-1`} />
        <button className={primaryButton}>Agregar</button>
      </form>
      <ul aria-live="polite" className="space-y-1 text-sm empty:hidden">
        {items.map((i) => (
          <li key={i.key} className="flex items-center justify-between gap-3">
            {i.error ? (
              <>
                <span className="min-w-0 text-danger"><span className="font-medium">{i.name}</span>: {i.error}</span>
                <button type="button" onClick={() => retry(i)} className="shrink-0 py-1 font-medium text-brand-ink">Reintentar</button>
              </>
            ) : i.id ? (
              <>
                <span className="min-w-0 truncate"><span className="text-ok">✓</span> {i.name}</span>
                <Link href={`/crm/gimnasios/${i.id}`} className="shrink-0 py-1 font-medium text-brand-ink">Completar datos ›</Link>
              </>
            ) : <span className="min-w-0 truncate py-1 text-fg-soft">Guardando {i.name}…</span>}
          </li>
        ))}
      </ul>
      <Link href="/crm/gimnasios/nuevo" className="inline-block text-xs text-fg-soft hover:text-brand-ink">Cargar con todos los datos</Link>
    </section>
  );
}
