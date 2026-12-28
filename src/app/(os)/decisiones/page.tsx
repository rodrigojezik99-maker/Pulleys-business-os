import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { countDecisions, listDecisions } from "@/modules/decisiones/queries";
import { type Decision, type DecisionStatus } from "@/modules/decisiones/constants";
import { DecisionDeck, DecisionMenu, NewDecisionButton } from "@/modules/decisiones/forms";
import { listTeam } from "@/modules/tareas/queries";
import { SectionTabs } from "@/components/tabs";
import { PageHead, SectionTitle, chip } from "@/components/ui";
import { EmptyState } from "@/components/form";
import { dayLabel, timeAgo, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Decisiones" };

const VIEWS = { abiertas: ["abierta", "pendiente"], decididas: ["decidida"], descartadas: ["descartada"] } as const satisfies Record<string, DecisionStatus[]>;
type View = keyof typeof VIEWS;

export default async function DecisionesPage({ searchParams }: PageProps<"/decisiones">) {
  const { supabase, userId } = await requireMember();
  const { ver, resp } = await searchParams;
  const view: View = ver === "decididas" || ver === "descartadas" ? ver : "abiertas";
  const [all, team, counts] = await Promise.all([listDecisions(supabase, [...VIEWS[view]]), listTeam(supabase), countDecisions(supabase)]);
  const respId = typeof resp === "string" ? resp : undefined;
  const items = respId ? all.filter((d) => (respId === "nadie" ? !d.owner_id : d.owner_id === respId)) : all;
  const today = todayISO();
  const name = (id: string | null) => { const p = team.find((t) => t.id === id); return p ? p.short_name || p.full_name : null; };
  const href = (v: View, r?: string) => {
    const q = new URLSearchParams();
    if (v !== "abiertas") q.set("ver", v);
    if (r) q.set("resp", r);
    const s = q.toString();
    return s ? `/decisiones?${s}` : "/decisiones";
  };

  const closedCard = (d: Decision) => (
    <li key={d.id} className="flex flex-col gap-3 rounded-3xl border border-line bg-panel p-5">
      <div className="flex-1">
        <h2 className="text-fg-soft">{d.title}</h2>
        <p className="mt-1.5 whitespace-pre-wrap text-lg font-semibold leading-snug">{d.resolution || (d.status === "decidida" ? "Decidida" : "Descartada")}</p>
        <p className="mt-2 text-sm text-fg-soft">{[name(d.owner_id), d.decided_at && timeAgo(d.decided_at)].filter(Boolean).join(" · ")}</p>
      </div>
      <DecisionMenu decision={d} team={team} userId={userId} />
    </li>
  );
  const open = items.filter((d) => d.status === "abierta").sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));
  const waiting = items.filter((d) => d.status === "pendiente");

  return (
    <div className="space-y-5">
      <PageHead title="Decisiones" action={<NewDecisionButton team={team} userId={userId} />}
        tabs={<SectionTabs active={href(view)} tabs={[
          { href: href("abiertas"), label: "Por decidir", badge: counts.abierta },
          { href: href("decididas"), label: "Decididas" },
          { href: href("descartadas"), label: "Descartadas" },
        ]} />} />

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="De quién">
        {[{ id: undefined, label: "Todas" }, ...team.map((t) => ({ id: t.id, label: t.id === userId ? "Mías" : t.short_name || t.full_name })), { id: "nadie", label: "Sin responsable" }].map((o) => (
          <Link key={o.id ?? "todos"} href={href(view, o.id)} data-on={respId === o.id || undefined} aria-current={respId === o.id ? "true" : undefined} className={`${chip} tap !bg-panel data-on:!bg-deep`}>{o.label}</Link>
        ))}
      </div>

      {view === "abiertas" ? (
        <>
          <DecisionDeck decisions={open} team={team} userId={userId} today={today} />
          {waiting.length > 0 && (
            <section>
              <SectionTitle note="Falta un dato, una persona o un momento.">En espera</SectionTitle>
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {waiting.map((d) => (
                  <li key={d.id} className="flex flex-col gap-3 rounded-3xl border border-line bg-panel p-5">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold leading-snug">{d.title}</h3>
                      {d.details && <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-fg-soft">{d.details}</p>}
                      <p className={`mt-2 text-sm ${d.due_date && d.due_date < today ? "text-danger" : "text-fg-soft"}`}>{[name(d.owner_id) ?? "Sin responsable", d.due_date && dayLabel(d.due_date, today)].filter(Boolean).join(" · ")}</p>
                    </div>
                    <DecisionMenu decision={d} team={team} userId={userId} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : items.length === 0 ? (
        <EmptyState>{view === "decididas" ? "Todavía no se tomó ninguna decisión." : "No hay decisiones descartadas."}</EmptyState>
      ) : <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{items.map(closedCard)}</ul>}
    </div>
  );
}
