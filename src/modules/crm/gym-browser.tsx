"use client";
import { useDeferredValue, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { field } from "@/components/form";
import { chip } from "@/components/ui";
import { GROUPS, SHORT_LABEL, groupOf, type GroupKey, type Lookup } from "./constants";
import { DealCard, type CardDeal, type CardGym } from "./deal-card";

export type BrowserGym = CardGym & { instagram: string | null; ownerId: string | null; sourceId: string | null; deal: CardDeal | null };
export type Filters = { q: string; stage: GroupKey | ""; owner: string; source: string; tag: string };

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Todos los gimnasios, con búsqueda que filtra mientras se escribe. */
export function GymBrowser({ gyms, people, sources, lostReasons, today, initial }: {
  gyms: BrowserGym[]; people: Lookup[]; sources: Lookup[]; lostReasons: Lookup[]; today: string; initial: Filters;
}) {
  const [f, setF] = useState(initial);
  const [more, setMore] = useState(!!(initial.owner || initial.source || initial.tag));
  const set = (patch: Partial<Filters>) => setF((p) => ({ ...p, ...patch }));
  const q = plain(useDeferredValue(f.q).trim());
  const tags = [...new Set(gyms.flatMap((g) => g.tags ?? []))].sort();
  const base = gyms.filter((g) => (!q || plain(`${g.name} ${g.city ?? ""} ${g.instagram ?? ""}`).includes(q))
    && (!f.owner || g.ownerId === f.owner) && (!f.source || g.sourceId === f.source) && (!f.tag || g.tags?.includes(f.tag)));
  const stageOf = (g: BrowserGym) => (g.deal ? groupOf(g.deal.stage).key : null);
  const shown = f.stage ? base.filter((g) => stageOf(g) === f.stage) : base;
  const extra = [f.owner, f.source, f.tag].filter(Boolean).length;

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-3xl border border-line bg-panel p-3 md:p-4">
        <div className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-fg-soft" />
            <input type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} aria-label="Buscar gimnasio" placeholder="Buscar por nombre, ciudad o Instagram" className={`${field} !rounded-full !py-3 !pl-12 !text-base`} />
          </label>
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className={`${chip} shrink-0`} data-on={more || extra > 0 || undefined}><SlidersHorizontal className="size-4" /><span className="hidden sm:inline">Filtros</span>{extra > 0 && ` ${extra}`}</button>
        </div>
        {more && (
          <div className="rise grid gap-2 sm:grid-cols-3">
            <select value={f.owner} onChange={(e) => set({ owner: e.target.value })} aria-label="Responsable" className={field}><option value="">Todos los responsables</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <select value={f.source} onChange={(e) => set({ source: e.target.value })} aria-label="Cómo llegó" className={field}><option value="">Cómo llegó: todos</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <select value={f.tag} onChange={(e) => set({ tag: e.target.value })} aria-label="Etiqueta" className={field}><option value="">Todas las etiquetas</option>{tags.map((t) => <option key={t}>{t}</option>)}</select>
          </div>
        )}
        <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Etapa">
          {[{ k: "" as const, l: "Todos", n: base.length }, ...GROUPS.map((g) => ({ k: g.key, l: SHORT_LABEL[g.key], n: base.filter((x) => stageOf(x) === g.key).length }))].map((o) => (
            <button key={o.k || "todos"} type="button" data-on={f.stage === o.k || undefined} aria-pressed={f.stage === o.k} onClick={() => set({ stage: o.k })} className={`${chip} shrink-0`}>
              {o.l}<span className="opacity-70">{o.n}</span>
            </button>
          ))}
        </div>
      </div>
      {shown.length ? (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((g) => <li key={g.id}><DealCard gym={g} deal={g.deal} lostReasons={lostReasons} today={today} stageLabel={g.deal ? groupOf(g.deal.stage).label : "Sin oportunidad"} /></li>)}
        </ul>
      ) : <p className="rounded-3xl border border-dashed border-line p-10 text-center text-fg-soft">{gyms.length ? "Ningún gimnasio coincide. Probá con menos letras o sacá un filtro." : "Todavía no hay gimnasios cargados."}</p>}
    </div>
  );
}
