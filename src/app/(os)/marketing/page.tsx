import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { listTeam } from "@/modules/tareas/queries";
import { listIgPosts } from "@/modules/instagram/queries";
import { countPendingThreads } from "@/modules/instagram/messages";
import { IgCalendar } from "@/modules/instagram/calendar";
import { IgPiece, NewIgPostButton, NextIgStep } from "@/modules/instagram/forms";
import { groupByDay, IG_FORMAT_LABEL, marketingTabs, monthGrid, parseMonth, shiftMonth, type IgPost } from "@/modules/instagram/constants";
import { addDaysISO, dayInTZ, dayLabel, formatDateTime, nowISO, todayISO } from "@/lib/dates";
import { SectionTabs } from "@/components/tabs";
import { Hero, PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Marketing" };

export default async function InstagramPage({ searchParams }: PageProps<"/marketing">) {
  const { supabase, userId } = await requireMember();
  const sp = await searchParams;
  const today = todayISO();
  const month = parseMonth(sp.mes, today);
  const [posts, team, chats] = await Promise.all([listIgPosts(supabase), listTeam(supabase), countPendingThreads(supabase)]);
  const selected = typeof sp.ver === "string" ? posts.find((p) => p.id === sp.ver) : undefined;
  const live = posts.filter((p) => p.status !== "descartado");
  const discarded = posts.filter((p) => p.status === "descartado");
  const toApprove = posts.filter((p) => p.status === "revision");
  const next = live.filter((p) => p.status !== "publicado" && p.scheduled_for && p.scheduled_for >= nowISO()).sort((a, b) => a.scheduled_for!.localeCompare(b.scheduled_for!))[0];
  const byDay = groupByDay(live);
  const week = Array.from({ length: 7 }, (_, i) => addDaysISO(today, i));
  const busy = week.filter((d) => byDay.has(d)).length;
  const href = (m: string) => (m === today.slice(0, 7) ? "/marketing" : `/marketing?mes=${m}`);
  const label = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`)).replace(" de ", " ");
  const when = (p: IgPost) => (p.scheduled_for ? formatDateTime(p.scheduled_for) : undefined);
  const piece = { team, userId };

  return (
    <div className="space-y-5">
      <PageHead title="Marketing" tabs={<SectionTabs tabs={marketingTabs(chats)} active="/marketing" />} action={<NewIgPostButton team={team} userId={userId} />} />

      <Hero lead={next ? `${dayLabel(dayInTZ(next.scheduled_for!), today)} sale «${next.title}».` : "No hay nada programado. ¿Qué publicamos?"}
        note={busy ? `${busy} de los próximos 7 días tienen algo para publicar.` : "Los próximos 7 días están vacíos."}>
        <ol className="mt-6 grid grid-cols-7 gap-1.5 md:gap-3">
          {week.map((d, i) => {
            const list = byDay.get(d) ?? [];
            const ready = list.length > 0 && list.every((p) => p.status === "aprobado" || p.status === "publicado");
            return (
              <li key={d} style={{ "--i": i } as React.CSSProperties} aria-label={`${dayLabel(d, today)}: ${list.length ? list.map((p) => p.title).join(", ") : "libre"}`}
                className={`disc flex min-h-24 flex-col justify-between rounded-xl px-1 py-2 text-center md:min-h-32 md:rounded-2xl md:text-left md:p-3 ${ready ? "bg-brand text-brand-fg" : list.length ? "bg-white/20" : "border border-dashed border-white/25 bg-transparent"}`}>
                <span className="text-xs font-semibold capitalize md:text-base">{i === 0 ? "Hoy" : new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`))}</span>
                <span className="text-xs leading-snug md:text-sm">
                  {list.length ? <><span className="hidden md:line-clamp-2">{list[0].title}</span><span className={`mx-auto grid size-7 place-items-center rounded-full font-semibold md:hidden ${ready ? "bg-deep text-brand" : "bg-white/25"}`}>{list.length}</span>{list.length > 1 && <span className="hidden opacity-75 md:block">y {list.length - 1} más</span>}</> : <span className="hidden text-white/60 md:inline">Libre</span>}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-sm text-white/75">En verde, los días listos para salir. En gris, falta aprobar.</p>
      </Hero>

      {toApprove.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">{toApprove.length === 1 ? "Una pieza espera tu aprobación" : `${toApprove.length} piezas esperan tu aprobación`}</h2>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {toApprove.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 rounded-3xl border border-line bg-panel p-5">
                <IgPiece {...piece} post={p} when={when(p)} className="text-left hover:text-brand-ink">
                  <span className="block text-lg font-semibold leading-snug">{p.title}</span>
                  <span className="text-sm text-fg-soft">{[IG_FORMAT_LABEL[p.format], when(p) ?? "Sin fecha"].join(" · ")}</span>
                  {p.caption && <span className="mt-2 line-clamp-3 text-sm">{p.caption}</span>}
                </IgPiece>
                <div className="mt-auto flex items-center gap-2"><NextIgStep post={p} /><IgPiece {...piece} post={p} when={when(p)} className="rounded-full px-3 py-2 text-sm font-medium text-fg-soft hover:bg-muted">Revisar</IgPiece></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <IgCalendar posts={live} team={team} userId={userId} today={today} month={month} weeks={monthGrid(month)} label={label}
        prev={href(shiftMonth(month, -1))} next={href(shiftMonth(month, 1))} current={month === today.slice(0, 7) ? null : "/marketing"} />

      {discarded.length > 0 && (
        <details className="group rounded-3xl border border-line bg-panel">
          <summary className="flex cursor-pointer list-none items-center justify-between p-5 font-semibold">Descartadas ({discarded.length})<ChevronDown className="size-5 text-fg-soft transition-transform duration-300 group-open:rotate-180" /></summary>
          <div className="flex flex-wrap gap-2 px-5 pb-5">{discarded.map((p) => <IgPiece key={p.id} {...piece} post={p} className="rounded-full bg-muted px-4 py-2 text-sm">{p.title}</IgPiece>)}</div>
        </details>
      )}
      {selected && <IgPiece key={selected.id} {...piece} post={selected} when={when(selected)} defaultOpen />}
    </div>
  );
}
