import type { Metadata } from "next";
import Link from "next/link";
import { Compass, Target } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { listGoals } from "@/modules/objetivos/queries";
import { HORIZON_LABEL, descendants, progressOf, type Goal, type Horizon } from "@/modules/objetivos/calc";
import { DoneToggle, Expandable, NewGoalButton } from "@/modules/objetivos/forms";
import { EmptyState } from "@/components/form";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Objetivos" };

const COLUMNS: Horizon[] = ["semestral", "trimestral", "mensual"];

function due(iso: string) {
  return new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}

/** Activos primero, logrados al final. */
const byStatus = (a: Goal, b: Goal) => Number(a.status === "logrado") - Number(b.status === "logrado") || a.due_date.localeCompare(b.due_date);

function Ring({ pct }: { pct: number }) {
  const r = 22, c = 2 * Math.PI * r;
  return (
    <div className="relative size-14 shrink-0">
      <svg viewBox="0 0 56 56" className="size-14 -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" className="stroke-muted" />
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" strokeLinecap="round" className="draw stroke-brand" style={{ "--len": c } as React.CSSProperties}
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xs font-semibold tabular-nums">{pct}%</span>
    </div>
  );
}

function Area({ goal }: { goal: Goal }) {
  if (!goal.area) return null;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2 rounded-full" style={{ background: goal.area_color ?? "var(--fg-soft)" }} />{goal.area}
    </span>
  );
}

function EjeCard({ goal, all, today }: { goal: Goal; all: Goal[]; today: string }) {
  const pct = progressOf(goal, all)?.pct ?? 0;
  const sub = descendants(goal, all).filter((g) => g.status !== "no_logrado");
  const done = goal.status === "logrado";
  const late = !done && goal.due_date < today;
  return (
    <Expandable goal={goal} goals={all} today={today}
      className={`rounded-2xl border bg-panel p-5 transition-colors hover:border-brand/50 ${done ? "border-brand/50" : "border-line"}`}>
      <div className="flex items-center gap-4">
        <Ring pct={pct} />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start gap-2">
            <p className={`flex-1 font-semibold leading-snug ${done ? "text-fg-soft line-through" : ""}`}>{goal.title}</p>
            <DoneToggle goal={goal} />
          </div>
          {goal.notes && <p className="line-clamp-2 text-sm text-fg-soft">{goal.notes}</p>}
          {(goal.area || sub.length > 0) && (
            <p className="flex flex-wrap gap-x-3 text-xs text-fg-soft">
              <Area goal={goal} />
              {sub.length > 0 && <span>{sub.filter((g) => g.status === "logrado").length}/{sub.length} objetivos logrados</span>}
            </p>
          )}
          <p className={`text-xs ${late ? "text-danger" : "text-fg-soft"}`}>{late ? "venció el" : "hasta"} {due(goal.due_date)}</p>
        </div>
      </div>
    </Expandable>
  );
}

function SmallCard({ goal, all, today }: { goal: Goal; all: Goal[]; today: string }) {
  const p = progressOf(goal, all);
  const pct = p?.pct ?? 0;
  const parent = goal.parent_id ? all.find((g) => g.id === goal.parent_id) : undefined;
  const done = goal.status === "logrado";
  const late = goal.status === "en_curso" && goal.due_date < today;
  return (
    <Expandable goal={goal} goals={all} today={today}
      className={`rounded-xl border border-line bg-muted/40 p-3 transition-colors hover:border-brand/50 ${done ? "opacity-70" : ""}`}>
      <div className="flex items-start gap-2">
        <p className={`flex-1 text-sm font-medium leading-snug ${done ? "text-fg-soft line-through" : ""}`}>{goal.title}</p>
        <DoneToggle goal={goal} />
      </div>
      {parent && <p className="mt-0.5 truncate text-xs text-brand-ink">↳ {parent.title}</p>}
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
        <div className="grow-x h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1.5 flex items-center gap-3 text-[11px] text-fg-soft">
        <span className="tabular-nums" title={p?.label}>{pct}%</span>
        <Area goal={goal} />
        <span className={`ml-auto ${late ? "text-danger" : ""}`}>{due(goal.due_date)}</span>
      </div>
    </Expandable>
  );
}

export default async function ObjetivosPage({ searchParams }: PageProps<"/objetivos">) {
  const { supabase } = await requireMember();
  const { ver } = await searchParams;
  const all = await listGoals(supabase);
  const today = todayISO();
  const open = all.filter((g) => g.status === "en_curso");
  const visible = all.filter((g) => g.status !== "no_logrado");
  const closed = all.filter((g) => g.status !== "en_curso");

  if (ver === "cerrados") {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <Link href="/objetivos" className="text-sm text-fg-soft hover:text-fg">← Objetivos</Link>
          <h1 className="text-2xl font-semibold">Objetivos cerrados</h1>
        </header>
        {closed.length === 0 ? <EmptyState>Todavía no se cerró ningún objetivo.</EmptyState> : (
          <div className="space-y-2">
            {closed.sort((a, b) => b.due_date.localeCompare(a.due_date)).map((g) => (
              <div key={g.id}>
                <p className="mb-1 text-xs text-fg-soft">{g.horizon === "anual" ? "Eje del año" : `A ${HORIZON_LABEL[g.horizon]}`} · {g.status === "logrado" ? "Logrado" : "No se logró"}</p>
                <SmallCard goal={g} all={all} today={today} />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const ejes = visible.filter((g) => g.horizon === "anual").sort(byStatus);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Objetivos</h1>
          <p className="text-sm text-fg-soft">Del eje del año a lo que tenés que lograr este mes.</p>
        </div>
        <NewGoalButton goals={open} today={today} />
      </header>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Compass className="size-4 text-brand-ink" />Ejes del año
          <span className="text-xs font-normal text-fg-soft">lo central, lo que ordena todo lo demás</span>
        </h2>
        {ejes.length === 0
          ? <EmptyState>Todavía no hay ejes del año. Empezá por lo central y después bajalo a 6, 3 y 1 mes.</EmptyState>
          : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ejes.map((g) => <EjeCard key={g.id} goal={g} all={all} today={today} />)}
            </div>}
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        {COLUMNS.map((h) => {
          const list = visible.filter((g) => g.horizon === h).sort(byStatus);
          return (
            <section key={h} className="space-y-2 rounded-2xl border border-line bg-panel p-3">
              <h2 className="flex items-center gap-2 px-1 text-sm font-semibold">
                <Target className="size-4 text-brand-ink" />A {HORIZON_LABEL[h]}
                <span className="font-normal text-fg-soft">· {list.length}</span>
                <span className="ml-auto"><NewGoalButton goals={open} today={today} horizon={h} compact /></span>
              </h2>
              {list.length === 0
                ? <p className="px-1 py-4 text-center text-xs text-fg-soft">Sin objetivos a {HORIZON_LABEL[h]}.</p>
                : list.map((g) => <SmallCard key={g.id} goal={g} all={all} today={today} />)}
            </section>
          );
        })}
      </div>

      {closed.length > 0 && (
        <p className="text-center text-sm"><Link href="/objetivos?ver=cerrados" className="text-fg-soft hover:text-fg">Ver cerrados ({closed.length})</Link></p>
      )}
    </div>
  );
}
