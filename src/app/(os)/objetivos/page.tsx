import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { listGoals } from "@/modules/objetivos/queries";
import { HORIZON_LABEL, descendants, progressOf, type Goal, type Horizon } from "@/modules/objetivos/calc";
import { GoalMenu, NewGoalButton } from "@/modules/objetivos/forms";
import { Stepper } from "@/modules/objetivos/stepper";
import { Num } from "@/components/num";
import { Hero, PageHead, SectionTitle } from "@/components/ui";
import { EmptyState } from "@/components/form";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Objetivos" };

const COLUMNS: Horizon[] = ["mensual", "trimestral", "semestral"];

function due(iso: string) {
  return new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}

/** Activos primero, logrados al final. */
const byStatus = (a: Goal, b: Goal) => Number(a.status === "logrado") - Number(b.status === "logrado") || a.due_date.localeCompare(b.due_date);

function Ring({ pct }: { pct: number }) {
  const r = 42, c = 2 * Math.PI * r;
  return (
    <div className="relative size-24 shrink-0 md:size-28">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" stroke="rgb(255 255 255 / 0.15)" />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" strokeLinecap="round" className="draw stroke-brand" style={{ "--len": c } as React.CSSProperties}
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} strokeOpacity={pct ? 1 : 0} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-2xl font-semibold"><span><Num value={pct} /><span className="text-sm">%</span></span></span>
    </div>
  );
}

function Area({ goal }: { goal: Goal }) {
  if (!goal.area) return null;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2.5 rounded-full" style={{ background: goal.area_color ?? "var(--fg-soft)" }} />{goal.area}
    </span>
  );
}

/** Eje del año, en la portada: cuánto falta para lo central. */
function EjeCard({ goal, all, today }: { goal: Goal; all: Goal[]; today: string }) {
  const sub = descendants(goal, all).filter((g) => g.status !== "no_logrado");
  const done = goal.status === "logrado";
  const late = !done && goal.due_date < today;
  return (
    <div className="flex items-center gap-4 rounded-3xl bg-white/[0.07] p-4">
      <Ring pct={progressOf(goal, all)?.pct ?? 0} />
      <div className="min-w-0 flex-1">
        <p className={`text-lg font-semibold leading-snug ${done ? "line-through opacity-70" : ""}`}>{goal.title}</p>
        {goal.notes && <p className="mt-0.5 line-clamp-2 text-sm text-white/75">{goal.notes}</p>}
        <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-white/75">
          <Area goal={goal} />
          {sub.length > 0 && <span>{sub.filter((g) => g.status === "logrado").length} de {sub.length} pasos logrados</span>}
          <span className={late ? "text-[#ffa39a]" : ""}>{late ? "venció el" : "hasta el"} {due(goal.due_date)}</span>
        </p>
        <GoalMenu goal={goal} goals={all} today={today} dark />
      </div>
    </div>
  );
}

function GoalCard({ goal, all, today }: { goal: Goal; all: Goal[]; today: string }) {
  const p = progressOf(goal, all);
  const parent = goal.parent_id ? all.find((g) => g.id === goal.parent_id) : undefined;
  const done = goal.status === "logrado";
  const open = goal.status === "en_curso";
  const late = open && goal.due_date < today;
  return (
    <article className={`flex h-full flex-col gap-4 rounded-3xl border p-5 ${done ? "border-transparent bg-brand/35" : "border-line bg-panel"}`}>
      <div className="flex-1">
        <h3 className="text-lg font-semibold leading-snug">{goal.title}</h3>
        <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-fg-soft">
          <Area goal={goal} />
          <span className={late ? "text-danger" : ""}>{late ? "venció el" : "hasta el"} {due(goal.due_date)}</span>
        </p>
        {parent && <p className="mt-1 text-sm text-brand-ink">Suma a «{parent.title}»</p>}
      </div>
      {open && goal.target != null && goal.target > 0 ? <Stepper goal={{ ...goal, target: goal.target }} />
        : open && p && <div><div className="h-3 overflow-hidden rounded-full bg-muted"><div className="grow-x h-full rounded-full bg-brand" style={{ width: `${p.pct}%` }} /></div><p className="mt-1.5 text-sm text-fg-soft">{p.label}</p></div>}
      <GoalMenu goal={goal} goals={all} today={today} />
    </article>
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
      <div className="space-y-5">
        <header>
          <Link href="/objetivos" className="text-sm font-medium hover:text-brand-ink">Volver a Objetivos</Link>
          <h1 className="text-3xl font-semibold tracking-tight">Objetivos cerrados</h1>
        </header>
        {closed.length === 0 ? <EmptyState>Todavía no se cerró ningún objetivo.</EmptyState> : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {closed.sort((a, b) => b.due_date.localeCompare(a.due_date)).map((g) => (
              <div key={g.id}>
                <p className="mb-1 text-sm text-fg-soft">{g.horizon === "anual" ? "Eje del año" : `A ${HORIZON_LABEL[g.horizon]}`} · {g.status === "logrado" ? "Logrado" : "No se logró"}</p>
                <GoalCard goal={g} all={all} today={today} />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const ejes = visible.filter((g) => g.horizon === "anual").sort(byStatus);

  const month = visible.filter((g) => g.horizon === "mensual" && g.status === "en_curso");
  const doneMonth = visible.filter((g) => g.horizon === "mensual" && g.status === "logrado").length;

  return (
    <div className="space-y-5">
      <PageHead title="Objetivos" action={<NewGoalButton goals={open} today={today} />} />

      <Hero lead={ejes.length === 0 ? "¿Qué es lo central de este año?" : ejes.length === 1 ? "Lo central de este año." : `Las ${ejes.length} metas del año.`}
        note={month.length ? `Este mes hay ${month.length} ${month.length === 1 ? "objetivo en curso" : "objetivos en curso"}${doneMonth ? ` y ${doneMonth} ${doneMonth === 1 ? "logrado" : "logrados"}` : ""}.` : ejes.length ? "Todavía no hay objetivos para este mes." : "Empezá por eso y después bajalo a 6, 3 y 1 mes."}>
        {ejes.length > 0 && <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">{ejes.map((g) => <EjeCard key={g.id} goal={g} all={all} today={today} />)}</div>}
      </Hero>

      {COLUMNS.map((h) => {
        const list = visible.filter((g) => g.horizon === h).sort(byStatus);
        return (
          <section key={h}>
            <SectionTitle action={<NewGoalButton goals={open} today={today} horizon={h} compact />}>{h === "mensual" ? "Este mes" : `A ${HORIZON_LABEL[h]}`}</SectionTitle>
            {list.length === 0
              ? <p className="rounded-3xl border border-dashed border-line p-6 text-center text-fg-soft">Sin objetivos {h === "mensual" ? "para este mes" : `a ${HORIZON_LABEL[h]}`}.</p>
              : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{list.map((g) => <GoalCard key={g.id} goal={g} all={all} today={today} />)}</div>}
          </section>
        );
      })}

      {closed.length > 0 && <p className="text-center"><Link href="/objetivos?ver=cerrados" className="text-sm font-medium text-brand-ink hover:underline">Ver los {closed.length} cerrados</Link></p>}
    </div>
  );
}
