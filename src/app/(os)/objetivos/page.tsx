import type { Metadata } from "next";
import { requireMember } from "@/lib/supabase/server";
import { listGoals } from "@/modules/objetivos/queries";
import { HORIZONS, HORIZON_LABEL, STATUS_LABEL, chainUp, progressOf, type Goal } from "@/modules/objetivos/calc";
import { GoalActions, NewGoalButton } from "@/modules/objetivos/forms";
import { SectionTabs } from "@/components/tabs";
import { EmptyState } from "@/components/form";
import { formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Objetivos" };

const VIEWS = { plazo: "Por plazo", cadena: "En cadena", cerrados: "Cerrados" } as const;
type View = keyof typeof VIEWS;
const href = (v: View) => (v === "plazo" ? "/objetivos" : `/objetivos?ver=${v}`);

function Bar({ goal, all }: { goal: Goal; all: Goal[] }) {
  const p = progressOf(goal, all);
  if (!p) return null;
  return (
    <div className="mt-2 flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${p.pct >= 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${p.pct}%` }} />
      </div>
      <span className="shrink-0 text-xs tabular-nums text-fg-soft">{p.label} · {p.pct}%</span>
    </div>
  );
}

function Chip({ children, tone = "" }: { children: React.ReactNode; tone?: string }) {
  return <span className={`rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium ${tone}`}>{children}</span>;
}

function GoalCard({ goal, all, today, showHorizon }: { goal: Goal; all: Goal[]; today: string; showHorizon?: boolean }) {
  const chain = chainUp(goal, all);
  const kids = all.filter((g) => g.parent_id === goal.id).length;
  const late = goal.status === "en_curso" && goal.due_date < today;
  return (
    <li className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <p className="min-w-0 flex-1 font-medium">{goal.title}</p>
        <span className="flex items-center gap-1.5">
          {showHorizon && <Chip>{HORIZON_LABEL[goal.horizon]}</Chip>}
          {goal.status !== "en_curso" && <Chip tone={goal.status === "logrado" ? "text-ok" : "text-danger"}>{STATUS_LABEL[goal.status]}</Chip>}
          <span className={`text-xs ${late ? "text-danger" : "text-fg-soft"}`}>{late ? "Venció" : "Hasta"} {formatDate(goal.due_date)}</span>
        </span>
      </div>
      {chain.length > 0 && (
        <p className="mt-0.5 text-xs text-fg-soft">Aporta a: {chain.map((c) => `${c.title} (${HORIZON_LABEL[c.horizon]})`).join(" › ")}</p>
      )}
      {kids > 0 && <p className="mt-0.5 text-xs text-fg-soft">{kids === 1 ? "1 objetivo le aporta" : `${kids} objetivos le aportan`}</p>}
      <Bar goal={goal} all={all} />
      <GoalActions goal={goal} goals={all} today={today} />
    </li>
  );
}

/** Árbol: cada objetivo con los que le aportan debajo, con sangría. */
function Tree({ goal, all, depth = 0 }: { goal: Goal; all: Goal[]; depth?: number }) {
  const kids = all.filter((g) => g.parent_id === goal.id && g.status === "en_curso");
  const p = progressOf(goal, all);
  return (
    <>
      <li className="flex items-center gap-3 py-2 pr-4" style={{ paddingLeft: `${1 + depth * 1.5}rem` }}>
        {depth > 0 && <span className="text-fg-soft">↳</span>}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{goal.title}</p>
          <p className="text-xs text-fg-soft">{HORIZON_LABEL[goal.horizon]} · hasta {formatDate(goal.due_date)}</p>
        </div>
        {p && <span className="shrink-0 text-xs tabular-nums text-fg-soft">{p.pct}%</span>}
      </li>
      {kids.map((k) => <Tree key={k.id} goal={k} all={all} depth={depth + 1} />)}
    </>
  );
}

export default async function ObjetivosPage({ searchParams }: PageProps<"/objetivos">) {
  const { supabase } = await requireMember();
  const { ver } = await searchParams;
  const view: View = ver === "cadena" || ver === "cerrados" ? ver : "plazo";
  const all = await listGoals(supabase);
  const today = todayISO();
  const open = all.filter((g) => g.status === "en_curso");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Objetivos</h1>
        <p className="text-sm text-fg-soft">A 1 año, 6 meses, 3 meses y 1 mes. Enlazá cada objetivo chico al grande al que aporta.</p>
      </header>

      <SectionTabs active={href(view)} tabs={(Object.keys(VIEWS) as View[]).map((v) => ({ href: href(v), label: VIEWS[v] }))} />

      <NewGoalButton goals={open} today={today} />

      {view === "plazo" && (open.length === 0
        ? <EmptyState>Todavía no hay objetivos. Empezá por el del año y después bajalo a 6, 3 y 1 mes.</EmptyState>
        : HORIZONS.map((h) => {
          const list = open.filter((g) => g.horizon === h);
          return (
            <section key={h} className="space-y-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-fg-soft">{HORIZON_LABEL[h]}</h2>
              {list.length === 0
                ? <p className="text-sm text-fg-soft">Sin objetivos a {HORIZON_LABEL[h]}.</p>
                : <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
                    {list.map((g) => <GoalCard key={g.id} goal={g} all={all} today={today} />)}
                  </ul>}
            </section>
          );
        }))}

      {view === "cadena" && (() => {
        const roots = open.filter((g) => !g.parent_id || !open.some((p) => p.id === g.parent_id));
        const linked = roots.filter((g) => open.some((k) => k.parent_id === g.id));
        const loose = roots.filter((g) => !linked.includes(g));
        if (!open.length) return <EmptyState>Todavía no hay objetivos.</EmptyState>;
        return <>
          {linked.length > 0 && (
            <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
              {linked.map((g) => <Tree key={g.id} goal={g} all={open} />)}
            </ul>
          )}
          {loose.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-fg-soft">Sin enlazar</h2>
              <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
                {loose.map((g) => <Tree key={g.id} goal={g} all={open} />)}
              </ul>
            </section>
          )}
        </>;
      })()}

      {view === "cerrados" && (() => {
        const closed = all.filter((g) => g.status !== "en_curso").sort((a, b) => b.due_date.localeCompare(a.due_date));
        return closed.length === 0
          ? <EmptyState>Todavía no se cerró ningún objetivo.</EmptyState>
          : <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
              {closed.map((g) => <GoalCard key={g.id} goal={g} all={all} today={today} showHorizon />)}
            </ul>;
      })()}
    </div>
  );
}
