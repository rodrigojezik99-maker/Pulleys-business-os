import type { Metadata } from "next";
import Link from "next/link";
import { CircleDashed, Hourglass } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { countDecisions, listDecisions } from "@/modules/decisiones/queries";
import { DECISION_STATUS_HINT, type Decision, type DecisionStatus } from "@/modules/decisiones/constants";
import { DecisionItem, NewDecisionButton } from "@/modules/decisiones/forms";
import { listTeam } from "@/modules/tareas/queries";
import { SectionTabs } from "@/components/tabs";
import { EmptyState } from "@/components/form";
import { formatDate, timeAgo, todayISO } from "@/lib/dates";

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

  const row = (d: Decision) => {
    const closed = d.status === "decidida" || d.status === "descartada";
    const late = !closed && d.due_date && d.due_date < today;
    return (
      <li key={d.id}>
        <DecisionItem decision={d} team={team} userId={userId}>
          <p className="font-medium leading-snug">{d.title}</p>
          {d.details && <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-sm text-fg-soft">{d.details}</p>}
          {closed && d.resolution && <p className="mt-1 whitespace-pre-wrap text-sm"><span className="text-brand-ink">→</span> {d.resolution}</p>}
          <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-fg-soft">
            <span className={d.owner_id ? "text-fg" : ""}>{name(d.owner_id) ?? "Sin responsable"}</span>
            {d.due_date && !closed && <span className={late ? "text-danger" : ""}>{late ? "venció el" : "decidir antes del"} {formatDate(d.due_date)}</span>}
            {closed && d.decided_at ? <span>{d.status === "decidida" ? "Decidida" : "Descartada"} {timeAgo(d.decided_at)}</span>
              : <span>Anotada {timeAgo(d.created_at)}{name(d.created_by) ? ` por ${name(d.created_by)}` : ""}</span>}
          </p>
        </DecisionItem>
      </li>
    );
  };

  const section = (status: "abierta" | "pendiente", Icon: typeof Hourglass, title: string) => {
    const list = items.filter((d) => d.status === status);
    return (
      <section className="space-y-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Icon className="size-4 text-brand-ink" />{title} <span className="font-normal text-fg-soft">· {list.length}</span>
          <span className="hidden text-xs font-normal text-fg-soft sm:inline">{DECISION_STATUS_HINT[status]}</span>
        </h2>
        {list.length === 0
          ? <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-fg-soft">Nada {status === "abierta" ? "abierto" : "pendiente"}.</p>
          : <ul className="divide-y divide-line rounded-xl border border-line bg-panel">{list.map(row)}</ul>}
      </section>
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Decisiones</h1>
          <p className="text-sm text-fg-soft">Cuando surja una idea o un tema para definir, anotalo acá con un responsable.</p>
        </div>
        <NewDecisionButton team={team} userId={userId} />
      </header>

      <SectionTabs active={href(view)} tabs={[
        { href: href("abiertas"), label: `Abiertas y pendientes (${counts.abierta + counts.pendiente})` },
        { href: href("decididas"), label: `Decididas (${counts.decidida})` },
        { href: href("descartadas"), label: `Descartadas (${counts.descartada})` },
      ]} />

      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-fg-soft">Responsable:</span>
        {[{ id: undefined, label: "Todos" }, ...team.map((t) => ({ id: t.id, label: t.id === userId ? "Yo" : t.short_name || t.full_name })), { id: "nadie", label: "Sin responsable" }].map((o) => (
          <Link key={o.id ?? "todos"} href={href(view, o.id)}
            className={`rounded-full border px-2.5 py-1 ${respId === o.id ? "border-brand bg-brand font-medium text-brand-fg" : "border-line bg-panel text-fg-soft hover:text-fg"}`}>
            {o.label}
          </Link>
        ))}
      </div>

      {view === "abiertas" ? (
        <>
          {section("abierta", CircleDashed, "Abiertas")}
          {section("pendiente", Hourglass, "Pendientes")}
        </>
      ) : items.length === 0 ? (
        <EmptyState>{view === "decididas" ? "Todavía no se tomó ninguna decisión." : "No hay decisiones descartadas."}</EmptyState>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">{items.map(row)}</ul>
      )}
    </div>
  );
}
