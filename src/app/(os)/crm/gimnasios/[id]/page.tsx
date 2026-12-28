import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronLeft, MessageCircle } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { getGym, getGymTags, getLookups } from "@/modules/crm/queries";
import { TagChips } from "@/modules/crm/ui";
import { listTeam } from "@/modules/tareas/queries";
import { ACTIVITY_LABEL, PATH, SHORT_LABEL, formatMoney, groupOf, isOpen, waLink } from "@/modules/crm/constants";
import { TrashContactButton, TrashGymButton } from "@/modules/crm/detail-forms";
import { Advance } from "@/modules/crm/deal-card";
import { NextStep } from "@/modules/crm/next-step";
import { StageQuick } from "@/modules/crm/stage-quick";
import { card } from "@/components/ui";
import { GymActions } from "@/modules/crm/gym-actions";
import { formatDate, formatDateTime, todayISO } from "@/lib/dates";
import { HistoryEntry } from "@/modules/crm/history-edit";
import { CustomizationEntry } from "@/modules/crm/customizations";

export const metadata: Metadata = { title: "Gimnasio" };

export default async function GymPage({ params }: PageProps<"/crm/gimnasios/[id]">) {
  const { supabase, userId } = await requireMember();
  const { id } = await params;
  const [data, team, { sources, plans, lostReasons }, tagMap] = await Promise.all([getGym(supabase, id), listTeam(supabase), getLookups(supabase), getGymTags(supabase, [id])]);
  const tags = tagMap.get(id) ?? [];
  if (!data) notFound();
  const { gym, contacts, deals, activities, history, customizations } = data;
  // La oportunidad principal: la abierta más reciente o, si no hay, la última.
  const main = deals.find((d) => isOpen(d.stage)) ?? deals.find((d) => d.stage === "ganado") ?? deals[0];
  // Día (YYYY-MM-DD) en Buenos Aires de un timestamp.
  const dayBA = (ts: string) => todayISO(new Date(ts));
  const others = deals.filter((d) => d.id !== main?.id);
  const who = (uid: string | null) => { const t = team.find((x) => x.id === uid); return t ? t.short_name || t.full_name : "Sistema"; };

  // Timeline unificado: interacciones y cambios de etapa.
  const timeline = [
    ...activities.map((a) => ({ at: a.occurred_at, key: `a-${a.id}`, kind: "activity" as const, a })),
    ...history.map((h, i) => ({ at: h.changed_at, key: `h-${i}`, kind: "stage" as const, h })),
  ].sort((x, y) => y.at.localeCompare(x.at));

  const contact = contacts.find((c) => c.is_primary) ?? contacts[0];
  const wa = waLink(contact?.phone);
  const today = todayISO();
  const at = main ? PATH.findIndex((g) => g.key === groupOf(main.stage).key) : -1;
  const link = "tap inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link href="/crm/gimnasios" className="inline-flex items-center gap-1 text-sm font-medium hover:text-brand-ink"><ChevronLeft className="size-4" />Gimnasios</Link>
        <TrashGymButton id={gym.id} name={gym.name} />
      </div>

      <section className="overflow-clip rounded-3xl bg-deep p-5 text-white md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight md:text-5xl">{gym.name}</h1>
            <p className="mt-2 text-white/75">
              {[gym.city, main?.expected_mrr != null && `${formatMoney(main.expected_mrr, main.currency)} por mes`, `lo lleva ${who(main?.owner_id ?? gym.owner_id)}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {wa && <a href={wa} target="_blank" rel="noreferrer" className={`${link} bg-brand text-brand-fg`}><MessageCircle className="size-4" />WhatsApp</a>}
            {gym.instagram && <a href={`https://instagram.com/${gym.instagram}`} target="_blank" rel="noreferrer" className={`${link} bg-white/10 hover:bg-white/20`}>Instagram</a>}
            {gym.website && <a href={gym.website} target="_blank" rel="noreferrer" className={`${link} bg-white/10 hover:bg-white/20`}>Web</a>}
          </div>
        </div>
        {main && at >= 0 && (
          <ol className="mt-8 grid grid-cols-6" aria-label="Etapas de la venta">
            {PATH.map((g, i) => (
              <li key={g.key} aria-current={i === at ? "step" : undefined} className="relative flex flex-col items-center gap-2 text-center">
                {i > 0 && <span aria-hidden className="absolute right-1/2 top-[0.8rem] h-0.5 w-full bg-white/20"><span className="grow-x block h-full bg-brand" style={{ width: i <= at ? "100%" : 0, animationDelay: `${i * 110}ms` }} /></span>}
                <span className={`pop relative z-10 grid size-7 place-items-center rounded-full border-2 ${i < at ? "border-brand bg-brand text-brand-fg" : i === at ? "border-brand bg-deep shadow-[0_0_0_6px_rgb(197_224_59/0.2)]" : "border-white/30 bg-deep"}`} style={{ animationDelay: `${i * 110}ms` }}>
                  {i < at ? <Check className="size-4" strokeWidth={3} /> : i === at && <span className="size-2.5 rounded-full bg-brand" />}
                </span>
                <span className={`text-[11px] leading-tight md:text-sm ${i === at ? "font-semibold" : "text-white/75"}`}>{SHORT_LABEL[g.key]}</span>
              </li>
            ))}
          </ol>
        )}
        {main && at < 0 && <p className="mt-5 inline-block rounded-full bg-white/10 px-4 py-2 font-medium">{groupOf(main.stage).label}{main.stage === "perdido" && main.lost_reason_id && `: ${lostReasons.find((r) => r.id === main.lost_reason_id)?.name ?? ""}${main.lost_notes ? `. ${main.lost_notes}` : ""}`}</p>}
      </section>

      {main ? (
        <section className={`${card} grid gap-6 md:grid-cols-2`}>
          {main.stage !== "perdido" && (
            <div>
              <h2 className="mb-3 text-lg font-semibold">Qué sigue</h2>
              <NextStep key={`${main.next_step}|${main.next_follow_up}`} deal={main} today={today} client={main.stage === "ganado"} />
            </div>
          )}
          <div>
            <h2 className="mb-3 text-lg font-semibold">{main.stage === "ganado" ? `Cliente${main.won_at ? ` desde el ${formatDate(dayBA(main.won_at))}` : ""}` : "Mover de etapa"}</h2>
            <div className="flex flex-wrap items-start gap-2">
              <Advance deal={main} />
              <StageQuick dealId={main.id} stage={main.stage} lostReasons={lostReasons} />
            </div>
            {main.title && <p className="mt-3 text-sm text-fg-soft">Le interesa: {main.title}</p>}
          </div>
          {others.length > 0 && (
            <div className="border-t border-line pt-4 md:col-span-2">
              <h3 className="font-semibold">Otras oportunidades</h3>
              {others.map((d) => (
                <div key={d.id} className="mt-2 flex flex-wrap items-center gap-3">
                  <span>{d.title || "Sin título"}</span>
                  <StageQuick dealId={d.id} stage={d.stage} lostReasons={lostReasons} />
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <p className="rounded-3xl border border-dashed border-line p-6 text-center text-fg-soft">Este gimnasio no tiene una venta abierta.</p>
      )}

      <GymActions gym={gym} deal={main} deals={deals} team={team} plans={plans} sources={sources} tags={tags} userId={userId} />

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="space-y-3 rounded-3xl border border-line bg-panel p-5">
          <h2 className="text-lg font-semibold">Historial</h2>
            {timeline.length ? (
              <ol className="space-y-3 border-l border-line pl-4">
                {timeline.map((t) => (
                  <li key={t.key} className="relative text-sm">
                    <span className={`absolute -left-[21px] top-1.5 size-2.5 rounded-full ${t.kind === "stage" ? "bg-brand" : "bg-fg-soft"}`} />
                    {t.kind === "activity" ? (
                      <HistoryEntry kind="activity" id={t.a.id} date={dayBA(t.a.occurred_at)} summary={t.a.summary} outcome={t.a.outcome}>
                        <div className="rounded-2xl bg-muted p-4">
                          <p className="text-xs text-fg-soft">{ACTIVITY_LABEL[t.a.type]} · {formatDateTime(t.a.occurred_at)} · {who(t.a.created_by)}</p>
                          <p className="mt-1 whitespace-pre-wrap">{t.a.summary}</p>
                          {t.a.outcome && <p className="mt-1 text-fg-soft">Se acordó: {t.a.outcome}</p>}
                          {t.a.next_follow_up && <p className="mt-1 text-xs text-fg-soft">Próximo paso: {formatDate(t.a.next_follow_up)}</p>}
                        </div>
                      </HistoryEntry>
                    ) : (
                      <HistoryEntry kind="stage" id={t.h.id} date={dayBA(t.h.changed_at)}>
                        <p className="text-fg-soft">
                          <span className="text-fg">{who(t.h.changed_by)}</span>{" "}
                          {t.h.from_stage === t.h.to_stage
                            ? "registró que pasó por "
                            : t.h.from_stage ? `movió de ${groupOf(t.h.from_stage).label} a ` : "creó la oportunidad en "}
                          <span className="font-medium text-fg">{groupOf(t.h.to_stage).label}</span> · {formatDate(dayBA(t.h.changed_at))}
                        </p>
                      </HistoryEntry>
                    )}
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-fg-soft">Sin interacciones todavía.</p>}
        </section>

        <div className="space-y-6">
          <section className="space-y-3 rounded-3xl border border-line bg-panel p-5">
            <h2 className="text-lg font-semibold">Contactos</h2>
            <ul className="space-y-2 text-sm">
              {contacts.map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{c.name}{c.is_primary && <span className="ml-1 text-xs text-fg-soft">(principal)</span>}{c.role && <span className="font-normal text-fg-soft"> · {c.role}</span>}</p>
                    <p className="text-fg-soft">
                      {c.phone && <a href={`https://wa.me/${c.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="mr-3 hover:underline">{c.phone}</a>}
                      {c.email && <a href={`mailto:${c.email}`} className="mr-3 hover:underline">{c.email}</a>}
                      {c.instagram && <span>@{c.instagram}</span>}
                    </p>
                  </div>
                  <TrashContactButton id={c.id} gymId={gym.id} name={c.name} />
                </li>
              ))}
              {!contacts.length && <li className="text-fg-soft">Sin contactos cargados.</li>}
            </ul>
          </section>

          <section className="space-y-3 rounded-3xl border border-line bg-panel p-5 text-sm">
            <h2 className="text-lg font-semibold">Personalizaciones <span className="text-xs font-normal text-fg-soft">· lo que se le cambió a este gimnasio</span></h2>
            {customizations.length ? (
              <ul className="space-y-3">{customizations.map((c) => <li key={c.id}><CustomizationEntry item={c} /></li>)}</ul>
            ) : <p className="text-fg-soft">Sin cambios: tiene precio y condiciones estándar. Usá “+ Personalización” para registrar uno.</p>}
          </section>

          <section className="space-y-2 rounded-3xl border border-line bg-panel p-5 text-sm">
            <h2 className="text-lg font-semibold">Sobre el gimnasio</h2>
            <p className="text-fg-soft">Llegó por {sources.find((s) => s.id === gym.source_id)?.name ?? "un canal sin definir"} el {formatDate(gym.entered_on)}.</p>
            <TagChips tags={tags} />
            <p className="whitespace-pre-wrap">{gym.needs || <span className="text-fg-soft">Sin necesidad cargada.</span>}</p>
            {gym.notes && <p className="whitespace-pre-wrap text-fg-soft">{gym.notes}</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
