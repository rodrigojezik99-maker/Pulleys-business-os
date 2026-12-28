"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { quickAddProspect } from "./actions";
import { Check, Plus } from "lucide-react";
import { darkField } from "@/components/ui";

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
    <div className="mt-5 space-y-2">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input ref={input} name="name" aria-label="Nombre del prospecto" placeholder="Nombre del gimnasio y Enter" required maxLength={160}
          autoComplete="off" autoCapitalize="words" enterKeyHint="done" className={`${darkField} min-w-0 flex-1`} />
        <button aria-label="Agregar gimnasio" className="group grid size-[3.125rem] shrink-0 place-items-center rounded-full bg-brand text-brand-fg">
          <Plus className="size-6 transition-transform duration-300 group-hover:rotate-90" />
        </button>
      </form>
      <ul aria-live="polite" className="space-y-1 text-sm empty:hidden">
        {items.map((i) => (
          <li key={i.key} className="rise flex items-center justify-between gap-3 rounded-2xl bg-white/[0.07] px-4 py-2">
            {i.error ? (
              <>
                <span className="min-w-0 text-[#ffa39a]"><span className="font-medium">{i.name}</span>: {i.error}</span>
                <button type="button" onClick={() => retry(i)} className="shrink-0 py-1 font-medium text-brand">Reintentar</button>
              </>
            ) : i.id ? (
              <>
                <span className="flex min-w-0 items-center gap-2"><Check className="pop size-4 shrink-0 text-brand" strokeWidth={3} /><span className="truncate">{i.name}</span></span>
                <Link href={`/crm/gimnasios/${i.id}`} className="shrink-0 py-1 font-medium text-brand">Completar datos</Link>
              </>
            ) : <span className="min-w-0 truncate py-1 text-white/75">Guardando {i.name}…</span>}
          </li>
        ))}
      </ul>
      <Link href="/crm/gimnasios/nuevo" className="inline-block py-1 text-sm text-white/75 hover:text-brand">Cargar con todos los datos</Link>
    </div>
  );
}
