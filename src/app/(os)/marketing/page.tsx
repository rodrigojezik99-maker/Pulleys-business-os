import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Hourglass, Lightbulb, PlugZap } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { listTeam } from "@/modules/tareas/queries";
import { listIgPosts } from "@/modules/instagram/queries";
import { countPendingThreads } from "@/modules/instagram/messages";
import { IgPostItem, NewIgPostButton } from "@/modules/instagram/forms";
import { groupByDay, IG_FORMAT_LABEL, marketingTabs, IG_STATUS_STYLE, monthGrid, parseMonth, shiftMonth, type IgPost } from "@/modules/instagram/constants";
import { formatDate, formatDateTime, todayISO } from "@/lib/dates";
import { SectionTabs } from "@/components/tabs";

export const metadata: Metadata = { title: "Marketing" };

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export default async function InstagramPage({ searchParams }: PageProps<"/marketing">) {
  const { supabase, userId } = await requireMember();
  const sp = await searchParams;
  const today = todayISO();
  const month = parseMonth(sp.mes, today);
  const [posts, team, chats] = await Promise.all([listIgPosts(supabase), listTeam(supabase), countPendingThreads(supabase)]);
  const selected = typeof sp.ver === "string" ? posts.find((p) => p.id === sp.ver) : undefined;

  const live = posts.filter((p) => p.status !== "descartado");
  const byDay = groupByDay(live);
  const weeks = monthGrid(month);
  const monthLabel = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));
  const monthDays = [...byDay.entries()].filter(([d]) => d.startsWith(month));
  const toApprove = posts.filter((p) => p.status === "revision");
  const ideas = posts.filter((p) => !p.scheduled_for && p.status !== "descartado" && p.status !== "publicado" && p.status !== "revision");
  const discarded = posts.filter((p) => p.status === "descartado");
  const href = (q: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries({ mes: month === today.slice(0, 7) ? undefined : month, ...q }).filter((e): e is [string, string] => !!e[1])).toString();
    return s ? `/marketing?${s}` : "/marketing";
  };
  const when = (p: IgPost) => (p.status === "publicado" && p.published_at ? `publicada ${formatDateTime(p.published_at)}` : p.scheduled_for ? formatDateTime(p.scheduled_for) : undefined);
  const item = (p: IgPost, open = false) => <IgPostItem key={p.id} post={p} team={team} userId={userId} when={when(p)} defaultOpen={open} />;
  const count = (s: IgPost["status"]) => posts.filter((p) => p.status === s).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Marketing</h1>
          <p className="text-sm text-fg-soft">El contenido de Instagram: de la idea a la aprobación y la publicación.</p>
        </div>
        <NewIgPostButton team={team} userId={userId} />
      </header>
      <SectionTabs tabs={marketingTabs(chats)} active="/marketing" />

      <div className="flex w-fit flex-wrap gap-2 rounded-2xl bg-panel p-2 text-xs">
        {(["idea", "preparacion", "revision", "aprobado", "publicado"] as const).map((s) => (
          <span key={s} className={`rounded-full px-2.5 py-1 font-medium ${IG_STATUS_STYLE[s]}`}>
            {{ idea: "Ideas", preparacion: "En preparación", revision: "Para aprobar", aprobado: "Aprobadas", publicado: "Publicadas" }[s]} · {count(s)}
          </span>
        ))}
      </div>

      {selected && (
        <section className="rounded-xl border border-brand/40 bg-panel">
          <div className="flex items-center justify-between px-3 pt-2 text-xs text-fg-soft">
            <span>Pieza seleccionada</span>
            <Link href={href({})} className="hover:text-fg">Cerrar</Link>
          </div>
          {item(selected, true)}
        </section>
      )}

      <section className="space-y-3 rounded-xl border border-line bg-panel p-3">
        <div className="flex items-center justify-between">
          <Link href={href({ mes: shiftMonth(month, -1) })} aria-label="Mes anterior" className="rounded-md p-1.5 text-fg-soft hover:bg-muted hover:text-fg"><ChevronLeft className="size-5" /></Link>
          <div className="text-center">
            <h2 className="font-semibold capitalize">{monthLabel}</h2>
            {month !== today.slice(0, 7) && <Link href={href({ mes: today.slice(0, 7) })} className="text-xs text-brand-ink hover:underline">Volver a hoy</Link>}
          </div>
          <Link href={href({ mes: shiftMonth(month, 1) })} aria-label="Mes siguiente" className="rounded-md p-1.5 text-fg-soft hover:bg-muted hover:text-fg"><ChevronRight className="size-5" /></Link>
        </div>

        <div className="hidden md:block">
          <div className="grid grid-cols-7 gap-px text-center text-xs text-fg-soft">{WEEKDAYS.map((d) => <div key={d} className="py-1">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-line bg-line">
            {weeks.flat().map((d) => {
              const list = byDay.get(d) ?? [];
              const out = !d.startsWith(month);
              return (
                <div key={d} className={`min-h-24 p-1.5 ${out ? "bg-muted/60" : "bg-panel"}`}>
                  <p className={`mb-1 text-xs ${d === today ? "inline-flex size-5 items-center justify-center rounded-full bg-brand font-semibold text-brand-fg" : out ? "text-fg-soft/60" : "text-fg-soft"}`}>{Number(d.slice(8))}</p>
                  <div className="space-y-1">
                    {list.map((p) => (
                      <Link key={p.id} href={href({ ver: p.id })} title={p.title}
                        className={`block truncate rounded px-1.5 py-0.5 text-[11px] leading-tight hover:opacity-80 ${IG_STATUS_STYLE[p.status]}`}>
                        {IG_FORMAT_LABEL[p.format]} · {p.title}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="md:hidden">
          {monthDays.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-fg-soft">No hay nada con fecha este mes.</p>
          ) : (
            <ul className="space-y-3">
              {monthDays.map(([d, list]) => (
                <li key={d}>
                  <p className={`mb-1 text-xs font-medium ${d === today ? "text-brand-ink" : "text-fg-soft"}`}>{d === today ? "Hoy" : formatDate(d)}</p>
                  <div className="divide-y divide-line rounded-xl border border-line">{list.map((p) => item(p))}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Hourglass className="size-4 text-brand-ink" />Para aprobar <span className="font-normal text-fg-soft">· {toApprove.length}</span>
          <span className="hidden text-xs font-normal text-fg-soft sm:inline">lo revisamos juntos y queda listo para salir</span>
        </h2>
        {toApprove.length === 0
          ? <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-fg-soft">Nada esperando aprobación.</p>
          : <div className="divide-y divide-line rounded-xl border border-line bg-panel">{toApprove.map((p) => item(p))}</div>}
      </section>

      <section className="space-y-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Lightbulb className="size-4 text-brand-ink" />Banco de ideas <span className="font-normal text-fg-soft">· {ideas.length}</span>
          <span className="hidden text-xs font-normal text-fg-soft sm:inline">todavía sin fecha</span>
        </h2>
        {ideas.length === 0
          ? <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-fg-soft">Sin ideas sueltas. Tocá &quot;Nueva pieza&quot; para anotar la primera.</p>
          : <div className="divide-y divide-line rounded-xl border border-line bg-panel">{ideas.map((p) => item(p))}</div>}
      </section>

      {discarded.length > 0 && (
        <details className="rounded-xl border border-line bg-panel">
          <summary className="cursor-pointer px-4 py-3 text-sm text-fg-soft">Descartadas · {discarded.length}</summary>
          <div className="divide-y divide-line border-t border-line">{discarded.map((p) => item(p))}</div>
        </details>
      )}

      <section className="rounded-xl border border-dashed border-line bg-panel p-4 text-sm">
        <p className="flex items-center gap-2 font-medium"><PlugZap className="size-4 text-brand-ink" />Próximo: publicar con un tick</p>
        <p className="mt-1 text-fg-soft">Con la cuenta conectada (pestaña Estadísticas), &quot;Marcar publicada&quot; va a pasar a publicar sola en Instagram.</p>
      </section>
    </div>
  );
}
