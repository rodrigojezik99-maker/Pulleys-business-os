"use client";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { LinkPending } from "@/components/link-pending";
import { toast, toastError } from "@/components/toast";
import { card } from "@/components/ui";
import { dayLabel, formatDateTime } from "@/lib/dates";
import type { Profile } from "@/lib/types";
import { moveIgPost } from "./actions";
import { IG_FORMAT_LABEL, IG_STATUS_STYLE, fromLocalInput, groupByDay, toLocalInput, type IgPost } from "./constants";
import { IgPiece, NextIgStep, StatusBadge } from "./forms";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const when = (p: IgPost) => (p.status === "publicado" && p.published_at ? `Publicada ${formatDateTime(p.published_at)}` : p.scheduled_for ? formatDateTime(p.scheduled_for) : undefined);

/** El mes y el banco de ideas: en la compu, una idea se arrastra al día en que va a salir. */
export function IgCalendar({ posts: saved, team, userId, today, month, weeks, label, prev, next, current }: {
  posts: IgPost[]; team: Profile[]; userId: string; today: string; month: string; weeks: string[][]; label: string; prev: string; next: string; current: string | null;
}) {
  const [, start] = useTransition();
  const [posts, move] = useOptimistic(saved, (list: IgPost[], m: { id: string; when: string | null }) => list.map((p) => (p.id === m.id ? { ...p, scheduled_for: m.when } : p)));
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const byDay = groupByDay(posts);
  const ideas = posts.filter((p) => !p.scheduled_for && p.status !== "publicado" && p.status !== "revision");
  const monthDays = [...byDay.entries()].filter(([d]) => d.startsWith(month));

  const drop = (day: string) => {
    const post = posts.find((p) => p.id === dragging);
    setOver(null); setDragging(null);
    if (!post || (post.scheduled_for && toLocalInput(post.scheduled_for).startsWith(day))) return;
    const before = post.scheduled_for;
    start(async () => {
      move({ id: post.id, when: fromLocalInput(`${day}T${toLocalInput(before).slice(11) || "18:00"}`) });
      try { await moveIgPost(post.id, day); toast(`«${post.title}» sale ${dayLabel(day, today).toLowerCase()}`, () => moveIgPost(post.id, null, before)); } catch { toastError(); }
    });
  };
  const drag = (p: IgPost) => p.status === "publicado" ? {} : {
    draggable: true, "data-dragging": dragging === p.id || undefined,
    onDragStart: (e: React.DragEvent) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", p.title); setDragging(p.id); },
    onDragEnd: () => { setDragging(null); setOver(null); },
  };
  const piece = { team, userId };
  const arrow = "tap grid size-10 place-items-center rounded-full bg-muted hover:bg-brand";

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <section className={card}>
        <div className="mb-4 flex items-center gap-2">
          <h2 className="mr-auto text-lg font-semibold first-letter:uppercase">{label}</h2>
          {current && <Link href={current} className="px-2 text-sm font-medium text-brand-ink hover:underline"><LinkPending>Volver a hoy</LinkPending></Link>}
          <Link href={prev} aria-label="Mes anterior" className={arrow}><ChevronLeft className="size-5" /></Link>
          <Link href={next} aria-label="Mes siguiente" className={arrow}><ChevronRight className="size-5" /></Link>
        </div>

        <div className="hidden md:block" key={month}>
          <div className="mb-1 grid grid-cols-7 gap-1.5 text-sm text-fg-soft">{WEEKDAYS.map((d) => <div key={d} className="px-2">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-1.5">
            {weeks.flat().map((d) => {
              const out = !d.startsWith(month);
              return (
                <div key={d} data-day={d} data-over={over === d || undefined}
                  onDragOver={(e) => { if (dragging) { e.preventDefault(); setOver(d); } }} onDrop={(e) => { e.preventDefault(); drop(d); }}
                  className={`min-h-24 rounded-2xl p-1.5 transition-colors ${out ? "opacity-45" : ""} ${d === today ? "bg-brand/25" : "bg-muted"}`}>
                  <p className={`mb-1 px-1 text-sm ${d === today ? "font-semibold" : "text-fg-soft"}`}>{Number(d.slice(8))}</p>
                  <div className="space-y-1">
                    {(byDay.get(d) ?? []).map((p) => (
                      <div key={p.id} {...drag(p)}>
                        <IgPiece {...piece} post={p} when={when(p)} className="block w-full rounded-xl bg-panel p-2 text-left text-xs leading-snug hover:text-brand-ink">
                          <span className={`mb-1 inline-block rounded-full px-1.5 py-0.5 font-medium ${IG_STATUS_STYLE[p.status]}`}>{IG_FORMAT_LABEL[p.format]}</span>
                          <span className="line-clamp-2 font-medium">{p.title}</span>
                        </IgPiece>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="md:hidden">
          {monthDays.length === 0 ? <p className="py-6 text-center text-fg-soft">No hay nada con fecha este mes.</p> : (
            <ul className="space-y-4">
              {monthDays.map(([d, list]) => (
                <li key={d}>
                  <p className={`mb-1.5 text-sm font-semibold first-letter:uppercase ${d < today ? "text-fg-soft" : ""}`}>{dayLabel(d, today)}</p>
                  <div className="space-y-2">
                    {list.map((p) => (
                      <IgPiece key={p.id} {...piece} post={p} when={when(p)} className="flex w-full items-center gap-3 rounded-2xl bg-muted p-3 text-left">
                        <span className="min-w-0 flex-1"><span className="block font-medium">{p.title}</span><span className="text-sm text-fg-soft">{IG_FORMAT_LABEL[p.format]}</span></span><StatusBadge status={p.status} />
                      </IgPiece>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Queda a la vista al bajar por el mes, para poder arrastrar hasta la última semana. */}
      <section className={`${card} xl:sticky xl:top-6`}>
        <h2 className="text-lg font-semibold">Banco de ideas</h2>
        <p className="mb-4 text-sm text-fg-soft"><span className="hidden md:inline">Arrastrá una al calendario y queda con fecha.</span><span className="md:hidden">Tocá una para ponerle fecha.</span></p>
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
          {ideas.map((p) => (
            <li key={p.id} {...drag(p)} className="rounded-2xl bg-muted p-3.5">
              <IgPiece {...piece} post={p} className="block w-full text-left font-medium leading-snug hover:text-brand-ink">{p.title}
                <span className="mt-1 block text-sm font-normal text-fg-soft">{[IG_FORMAT_LABEL[p.format], p.pillar].filter(Boolean).join(" · ")}</span></IgPiece>
              <div className="-ml-1 mt-2.5"><NextIgStep post={p} /></div>
            </li>
          ))}
          {!ideas.length && <li className="flex items-center gap-2 rounded-2xl border border-dashed border-line p-4 text-sm text-fg-soft"><CalendarPlus className="size-5 shrink-0" />No quedan ideas sueltas. Anotá la próxima con Nueva pieza.</li>}
        </ul>
      </section>
    </div>
  );
}
