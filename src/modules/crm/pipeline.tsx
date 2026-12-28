"use client";
import { useState, ViewTransition } from "react";
import { Num } from "@/components/num";
import { Slide } from "@/components/slide";
import { chip } from "@/components/ui";
import type { Profile } from "@/lib/types";
import { GROUPS, SHORT_LABEL, groupOf, isOpen, type GroupKey, type Lookup } from "./constants";
import { DealCard } from "./deal-card";
import type { PipelineCard } from "./queries";

type Key = GroupKey | "hoy";
type Props = {
  deals: PipelineCard[]; team: Profile[]; lostReasons: Lookup[]; today: string; tags: Record<string, string[]>;
  userId: string; initialStage: GroupKey | null; initialOwner: string | null; children: React.ReactNode;
};

/** El camino de la venta: cada etapa es una pila que se toca para ver sus gimnasios. */
export function Pipeline({ deals: all, team, lostReasons, today, tags, userId, initialStage, initialOwner, children }: Props) {
  const [owner, setOwner] = useState(initialOwner);
  const deals = owner ? all.filter((d) => d.owner_id === owner) : all;
  // Regla: ninguna oportunidad abierta sin próximo paso con fecha.
  const now = deals.filter((d) => isOpen(d.stage) && (!d.next_follow_up || d.next_follow_up <= today))
    .sort((a, b) => (a.next_follow_up ?? "9").localeCompare(b.next_follow_up ?? "9"));
  const [key, setKey] = useState<Key>(initialStage ?? (now.length ? "hoy" : "contactado"));
  const due = now.filter((d) => d.next_follow_up).length;
  const inStage = (k: GroupKey) => deals.filter((d) => groupOf(d.stage).key === k);
  const rows = key === "hoy" ? now : inStage(key);
  const steps: { key: Key; label: string; n: number }[] = [
    { key: "hoy", label: "Para hoy", n: now.length }, ...GROUPS.map((g) => ({ key: g.key as Key, label: SHORT_LABEL[g.key], n: inStage(g.key).length })),
  ];
  const top = Math.max(1, ...steps.map((s) => s.n));
  const name = (id: string | null) => { const p = team.find((x) => x.id === id); return p ? p.short_name || p.full_name : null; };
  const title = key === "hoy" ? "Para hoy" : GROUPS.find((g) => g.key === key)!.label;

  return (
    <>
      <section className="overflow-clip rounded-3xl bg-deep p-5 text-white md:p-8">
        <p className="text-balance text-2xl font-semibold leading-tight tracking-tight md:text-4xl">
          {due ? `${due} ${due === 1 ? "gimnasio espera" : "gimnasios esperan"} que lo${due === 1 ? "" : "s"} contactes.` : now.length ? `${now.length} ${now.length === 1 ? "gimnasio" : "gimnasios"} sin fecha para seguir.` : all.length ? "Todos los contactos al día." : "Cargá el primer gimnasio."}
        </p>
        {children}
        {all.length > 0 && (
          <Slide id="pipeline" active={`${key}`} className="menu soft -mx-2 mt-4 flex gap-1 overflow-x-auto px-2 pb-1 [scrollbar-width:none]">
            {steps.map((s, i) => (
              <button key={s.key} type="button" data-on={key === s.key || undefined} aria-pressed={key === s.key} onClick={() => setKey(s.key)} aria-label={`${s.label}: ${s.n}`}
                className="group flex min-w-[4.9rem] flex-1 flex-col items-center gap-1.5 !rounded-2xl px-1.5 pb-2.5 pt-3 text-white/75 hover:text-white">
                <span className="text-xl font-semibold"><Num value={s.n} /></span>
                <span aria-hidden className="flex h-12 w-8 items-end">
                  <span style={{ "--i": i, height: `${s.n ? Math.max(14, (s.n / top) * 100) : 5}%` } as React.CSSProperties}
                    className={`grow-y w-full rounded-md transition-[height,background-color] duration-500 ${key === s.key ? "bg-deep" : s.key === "hoy" ? "bg-[#ffb454]" : s.key === "cliente" ? "bg-brand" : s.key === "perdido" || s.key === "espera" ? "bg-white/25" : "bg-white/70"}`} />
                </span>
                <span className="whitespace-nowrap text-xs font-medium">{s.label}</span>
              </button>
            ))}
          </Slide>
        )}
      </section>

      <section aria-live="polite">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="De quién">
            {[{ id: null as string | null, l: "Todos" }, ...team.map((p) => ({ id: p.id, l: p.id === userId ? "Míos" : name(p.id)! }))].map((o) => (
              <button key={o.id ?? "todos"} type="button" data-on={owner === o.id || undefined} aria-pressed={owner === o.id} onClick={() => setOwner(o.id)} className={`${chip} !bg-panel data-on:!bg-deep`}>{o.l}</button>
            ))}
          </div>
        </div>
        {rows.length ? (
          <ul key={`${key}${owner}`} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((d, i) => (
              <ViewTransition key={d.id} default="none" exit="row-out" update="row-move">
                <li className="rise" style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
                  <DealCard today={today} lostReasons={lostReasons} deal={d} stageLabel={key === "hoy" ? groupOf(d.stage).label : undefined}
                    gym={{ ...d.gym, owner: name(d.owner_id), tags: tags[d.gym.id] }} />
                </li>
              </ViewTransition>
            ))}
          </ul>
        ) : <p className="rounded-3xl border border-dashed border-line p-10 text-center text-fg-soft">{key === "hoy" ? "Nada pendiente. Tocá una etapa para ver sus gimnasios." : "No hay gimnasios en esta etapa."}</p>}
      </section>
    </>
  );
}
