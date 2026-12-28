import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Num } from "@/components/num";
import { addDaysISO, dayInTZ, daysAgoTimestamp, formatDateTime, greetingNow, nowISO, todayISO } from "@/lib/dates";
import { requireMember } from "@/lib/supabase/server";
import { GROUPS, formatMoney, groupOf } from "@/modules/crm/constants";
import { computeMetrics } from "@/modules/crm/metrics";
import { getMetricsData } from "@/modules/crm/queries";
import { listInbox } from "@/modules/inbox/queries";
import { TodayHero } from "@/modules/inicio/today-hero";
import { IG_FORMAT_LABEL, IG_STATUS_STYLE } from "@/modules/instagram/constants";
import { countPendingThreads } from "@/modules/instagram/messages";
import { listIgPosts } from "@/modules/instagram/queries";
import { bucketByDue, listDoneTasks, listOpenTasks, listTeam } from "@/modules/tareas/queries";

/** Etapas que avanzan hacia la venta; "En espera" y "Perdido" quedan en el CRM. */
const FUNNEL = GROUPS.filter((g) => g.key !== "espera" && g.key !== "perdido");
const SHORT: Partial<Record<(typeof GROUPS)[number]["key"], string>> = { reunion: "Reunión", propuesta: "Propuesta", prueba: "Prueba" };

const card = "rounded-3xl border border-line bg-panel p-5 md:p-6";

function CardTitle({ children, href, link }: { children: React.ReactNode; href: string; link: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="text-lg font-semibold">{children}</h2>
      <Link href={href} className="group flex items-center gap-1 whitespace-nowrap text-sm font-medium text-brand-ink">
        {link}<ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
      </Link>
    </div>
  );
}

function Figure({ value, label, href, tone = "" }: { value: number; label: string; href: string; tone?: string }) {
  return (
    <Link href={href} className="tap flex items-baseline gap-2 rounded-lg hover:text-brand-ink">
      <span className={`text-2xl font-semibold ${value ? tone : ""}`}><Num value={value} /></span>
      <span className="text-sm text-fg-soft">{label}</span>
    </Link>
  );
}

export default async function InicioPage() {
  const { supabase, userId, profile } = await requireMember();
  const today = todayISO();

  const [team, open, done, notes, crmData, posts, chats] = await Promise.all([
    listTeam(supabase),
    listOpenTasks(supabase),
    listDoneTasks(supabase, daysAgoTimestamp(7)),
    listInbox(supabase, "nueva"),
    getMetricsData(supabase),
    listIgPosts(supabase),
    countPendingThreads(supabase),
  ]);

  const mine = bucketByDue(open.filter((t) => t.assignee_id === userId), today, addDaysISO(today, 7));
  const doneToday = done.filter((t) => t.assignee_id === userId && dayInTZ(t.completed_at!) === today).length;

  const crm = computeMetrics(crmData, daysAgoTimestamp(30));
  const inPlay = Object.entries(crm.potentialMrr).map(([c, v]) => formatMoney(v, c as "ARS" | "USD")).join(" + ");
  const stages = FUNNEL.map((g) => ({ key: g.key, label: SHORT[g.key] ?? g.label, count: crmData.deals.filter((d) => groupOf(d.stage).key === g.key).length }));
  const top = Math.max(1, ...stages.map((s) => s.count));

  const now = nowISO();
  const upcoming = posts.filter((p) => p.scheduled_for && p.scheduled_for >= now && p.status !== "publicado" && p.status !== "descartado").slice(0, 3);
  const toApprove = posts.filter((p) => p.status === "revision").length;

  const people = team.map((p) => {
    const theirs = open.filter((t) => t.assignee_id === p.id);
    return { id: p.id, name: p.short_name || p.full_name, open: theirs.length, late: theirs.filter((t) => t.due_date && t.due_date < today).length, done: done.filter((t) => t.assignee_id === p.id).length };
  });

  return (
    <div className="space-y-4 md:space-y-5">
      <TodayHero greeting={`${greetingNow()}, ${profile.short_name || profile.full_name.split(" ")[0]}`} today={today}
        tasks={[...mine.vencidas, ...mine.hoy]} doneToday={doneToday} next={mine.semana[0] ?? null} />

      <section className={card}>
        <CardTitle href="/crm" link="Abrir CRM">Ventas</CardTitle>
        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_15rem] md:gap-10">
          <ol className="grid grid-cols-6 items-end gap-1.5 md:gap-3">
            {stages.map((s, i) => (
              <li key={s.key}>
                <Link href={`/crm?etapa=${s.key}`} aria-label={`${s.label}: ${s.count}`} className="tap group flex flex-col items-center gap-1.5 text-center">
                  <span className="text-lg font-semibold md:text-2xl"><Num value={s.count} /></span>
                  <span className="flex h-24 w-full items-end md:h-28">
                    <span style={{ "--i": i, height: `${Math.max(5, (s.count / top) * 100)}%` } as React.CSSProperties}
                      className={`grow-y w-full rounded-xl transition-colors ${s.key === "cliente" ? "bg-brand" : "bg-deep group-hover:bg-brand-ink"}`} />
                  </span>
                  <span className="w-full truncate text-[11px] text-fg-soft md:text-sm">{s.label}</span>
                </Link>
              </li>
            ))}
          </ol>
          <div className="flex flex-col justify-center gap-2">
            <Figure href="/crm" value={crm.followUpsDue.length} label={crm.followUpsDue.length === 1 ? "seguimiento para hoy" : "seguimientos para hoy"} tone="text-danger" />
            <Figure href="/crm/metricas" value={crm.newLeads} label="leads nuevos en 30 días" />
            <Figure href="/crm/metricas" value={crm.won} label={crm.won === 1 ? "cliente ganado en 30 días" : "clientes ganados en 30 días"} tone="text-ok" />
            {inPlay && <p className="border-t border-line pt-3 text-sm text-fg-soft">En juego <span className="font-semibold text-fg">{inPlay}</span> por mes</p>}
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:gap-5 lg:grid-cols-3">
        <section className={card}>
          <CardTitle href="/marketing" link="Calendario">Marketing</CardTitle>
          <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1">
            <Figure href="/marketing/mensajes" value={chats} label={chats === 1 ? "mensaje sin atender" : "mensajes sin atender"} tone="text-danger" />
            <Figure href="/marketing" value={toApprove} label="para aprobar" tone="text-warn" />
          </div>
          {upcoming.length ? (
            <ul className="space-y-2">
              {upcoming.map((p) => (
                <li key={p.id}>
                  <Link href={`/marketing?ver=${p.id}`} className="tap flex items-center gap-3 rounded-xl hover:text-brand-ink">
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${IG_STATUS_STYLE[p.status]}`}>{IG_FORMAT_LABEL[p.format]}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.title}</span><span className="block text-xs text-fg-soft">{formatDateTime(p.scheduled_for!)}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-fg-soft">No hay publicaciones con fecha. Elegí una idea y ponele día.</p>}
        </section>

        <section className={card}>
          <CardTitle href="/equipo" link="Ver equipo">Equipo</CardTitle>
          <ul className="space-y-4">
            {people.map((p) => (
              <li key={p.id}>
                <Link href={`/equipo/${p.id}`} className="tap flex items-center gap-3 rounded-xl">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-deep font-semibold text-brand">{p.name.slice(0, 1).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-2 text-sm"><span className="truncate font-medium">{p.name}</span>
                      <span className="shrink-0 text-fg-soft">{p.done} de {p.done + p.open} hechas</span></span>
                    <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted"><span className="grow-x block h-full rounded-full bg-brand" style={{ width: `${p.done + p.open ? (p.done / (p.done + p.open)) * 100 : 0}%` }} /></span>
                    {p.late > 0 && <span className="mt-1 block text-xs text-danger">{p.late} {p.late === 1 ? "vencida" : "vencidas"}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-fg-soft">Hechas en los últimos 7 días sobre el total abierto.</p>
        </section>

        <section className={card}>
          <CardTitle href="/notas" link="Ver notas">Notas</CardTitle>
          {notes.length ? (
            <ul className="space-y-2">
              {notes.slice(0, 4).map((n) => (
                <li key={n.id}><Link href="/notas" className="tap line-clamp-2 rounded-xl bg-muted px-3.5 py-2.5 text-sm hover:bg-brand/30">{n.body.split("\n")[0]}</Link></li>
              ))}
            </ul>
          ) : <p className="text-sm text-fg-soft">No hay notas pendientes. Anotá una idea con el botón Crear.</p>}
          {notes.length > 4 && <p className="mt-3 text-xs text-fg-soft">Y {notes.length - 4} más.</p>}
        </section>
      </div>
    </div>
  );
}
