import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/supabase/server";
import { getGym, getGymTags, getLookups } from "@/modules/crm/queries";
import { TagChips } from "@/modules/crm/ui";
import { listTeam } from "@/modules/tareas/queries";
import { ACTIVITY_LABEL, formatMoney, groupOf, isOpen } from "@/modules/crm/constants";
import { TrashContactButton, TrashGymButton } from "@/modules/crm/detail-forms";
import { NextStepInline, StageQuick } from "@/modules/crm/stage-quick";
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/crm/gimnasios" className="text-sm text-fg-soft">← Gimnasios</Link>
          <h1 className="text-2xl font-semibold">
            {gym.name}
            {deals.some((d) => d.stage === "ganado") && <span className="ml-2 rounded-full bg-ok/15 px-2 py-0.5 align-middle text-xs font-medium text-ok">Cliente</span>}
          </h1>
          <p className="text-sm text-fg-soft">
            {[gym.city, gym.instagram && `@${gym.instagram}`, `Llegó por ${sources.find((s) => s.id === gym.source_id)?.name ?? "sin definir"}`, `Ingresó ${formatDate(gym.entered_on)}`, `Responsable ${who(gym.owner_id)}`].filter(Boolean).join(" · ")}
          </p>
          <TagChips tags={tags} />
        </div>
        <div className="flex gap-2">
          {gym.instagram && <a href={`https://instagram.com/${gym.instagram}`} target="_blank" rel="noreferrer" className="rounded-lg border border-line px-3 py-1.5 text-sm">Instagram</a>}
          {gym.website && <a href={gym.website} target="_blank" rel="noreferrer" className="rounded-lg border border-line px-3 py-1.5 text-sm">Web</a>}
          <TrashGymButton id={gym.id} name={gym.name} />
        </div>
      </div>

      {main ? (
        <section className={`space-y-3 rounded-xl border bg-panel p-4 ${isOpen(main.stage) && !main.next_follow_up ? "border-warn" : "border-line"}`}>
          {main.stage === "ganado" && (
            <p className="rounded-lg bg-ok/15 px-3 py-2 text-sm font-medium text-ok">
              ✓ Es cliente{main.won_at ? ` desde el ${formatDate(main.won_at.slice(0, 10))}` : ""}
            </p>
          )}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-wide text-fg-soft">Etapa</p>
              <StageQuick dealId={main.id} stage={main.stage} lostReasons={lostReasons} size="lg" />
            </div>
            {main.stage !== "perdido" && (
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wide text-fg-soft">Próxima acción</p>
                <NextStepInline key={`${main.next_step}|${main.next_follow_up}`} dealId={main.id} step={main.next_step} date={main.next_follow_up} today={todayISO()} />
              </div>
            )}
          </div>
          <p className="text-sm text-fg-soft">
            {[
              `Responsable ${who(main.owner_id)}`,
              main.title && `Interés: ${main.title}`,
              main.expected_mrr != null && `${formatMoney(main.expected_mrr, main.currency)}/mes`,
            ].filter(Boolean).join(" · ")}
          </p>
          {main.stage === "perdido" && main.lost_reason_id && (
            <p className="text-sm text-danger">Motivo de pérdida o pausa: {lostReasons.find((r) => r.id === main.lost_reason_id)?.name}{main.lost_notes ? ` · ${main.lost_notes}` : ""}</p>
          )}
          {others.length > 0 && (
            <div className="border-t border-line pt-2 text-sm">
              <p className="text-xs text-fg-soft">Otras oportunidades de este gimnasio</p>
              {others.map((d) => (
                <div key={d.id} className="mt-1 flex flex-wrap items-center gap-2">
                  <span>{d.title || "Sin título"}</span>
                  <StageQuick dealId={d.id} stage={d.stage} lostReasons={lostReasons} />
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <p className="text-sm text-fg-soft">Este gimnasio no tiene oportunidad abierta.</p>
      )}

      <GymActions gym={gym} deal={main} deals={deals} team={team} plans={plans} sources={sources} tags={tags} userId={userId} />

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="space-y-3">
          <h2 className="font-semibold">Historial</h2>
            {timeline.length ? (
              <ol className="space-y-3 border-l border-line pl-4">
                {timeline.map((t) => (
                  <li key={t.key} className="relative text-sm">
                    <span className={`absolute -left-[21px] top-1.5 size-2.5 rounded-full ${t.kind === "stage" ? "bg-brand" : "bg-fg-soft"}`} />
                    {t.kind === "activity" ? (
                      <HistoryEntry kind="activity" id={t.a.id} date={dayBA(t.a.occurred_at)} summary={t.a.summary} outcome={t.a.outcome}>
                        <div className="rounded-lg border border-line bg-panel p-3">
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
          <section className="space-y-3 rounded-xl border border-line bg-panel p-4">
            <h2 className="font-semibold">Contactos</h2>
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

          <section className="space-y-3 rounded-xl border border-line bg-panel p-4 text-sm">
            <h2 className="font-semibold">Personalizaciones <span className="text-xs font-normal text-fg-soft">· lo que se le cambió a este gimnasio</span></h2>
            {customizations.length ? (
              <ul className="space-y-3">{customizations.map((c) => <li key={c.id}><CustomizationEntry item={c} /></li>)}</ul>
            ) : <p className="text-fg-soft">Sin cambios: tiene precio y condiciones estándar. Usá “+ Personalización” para registrar uno.</p>}
          </section>

          <section className="space-y-2 rounded-xl border border-line bg-panel p-4 text-sm">
            <h2 className="font-semibold">Necesidad y notas</h2>
            <p className="whitespace-pre-wrap">{gym.needs || <span className="text-fg-soft">Sin necesidad cargada.</span>}</p>
            {gym.notes && <p className="whitespace-pre-wrap text-fg-soft">{gym.notes}</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
