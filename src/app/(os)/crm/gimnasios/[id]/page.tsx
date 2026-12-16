import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/supabase/server";
import { getGym, getGymTags, getLookups } from "@/modules/crm/queries";
import { TagChips } from "@/modules/crm/ui";
import { listTeam } from "@/modules/tareas/queries";
import { ACTIVITY_LABEL, groupOf, isOpen } from "@/modules/crm/constants";
import { ActivityForm, ContactForm, DealEditor, GymNotesForm, NewDealButton, TrashContactButton, TrashGymButton } from "@/modules/crm/detail-forms";
import { NextStepInline } from "@/modules/crm/stage-quick";
import { GymForm } from "@/modules/crm/gym-form";
import { formatDate, formatDateTime, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Gimnasio" };

export default async function GymPage({ params }: PageProps<"/crm/gimnasios/[id]">) {
  const { supabase, userId } = await requireMember();
  const { id } = await params;
  const [data, team, { sources, plans, lostReasons }, tagMap] = await Promise.all([getGym(supabase, id), listTeam(supabase), getLookups(supabase), getGymTags(supabase, [id])]);
  const tags = tagMap.get(id) ?? [];
  if (!data) notFound();
  const { gym, contacts, deals, activities, history } = data;
  // La oportunidad principal: la abierta más reciente o, si no hay, la última.
  const main = deals.find((d) => isOpen(d.stage)) ?? deals.find((d) => d.stage === "ganado") ?? deals[0];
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

      {main && (
        <section className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-panel p-4 ${isOpen(main.stage) && !main.next_follow_up ? "border-warn" : "border-line"}`}>
          <div>
            <p className="text-xs uppercase tracking-wide text-fg-soft">Próxima acción</p>
            <p className="text-sm">
              <span className="font-medium">{groupOf(main.stage).label}</span>
              {main.title && <span className="text-fg-soft"> · {main.title}</span>}
              <span className="text-fg-soft"> · Responsable {who(main.owner_id)}</span>
            </p>
          </div>
          {main.stage !== "perdido" && (
            <NextStepInline key={`${main.next_step}|${main.next_follow_up}`} dealId={main.id} step={main.next_step} date={main.next_follow_up} today={todayISO()} />
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">Oportunidades y propuestas</h2>
              <NewDealButton gymId={gym.id} />
            </div>
            {deals.map((d) => (
              <div key={d.id} id={`op-${d.id}`}>
                <DealEditor deal={d} team={team} plans={plans} lostReasons={lostReasons} />
              </div>
            ))}
          </section>

          <section className="space-y-3">
            <h2 className="font-semibold">Registrar interacción (llamada, reunión, mensaje…)</h2>
            <ActivityForm gymId={gym.id} deals={deals} />
          </section>

          <section className="space-y-3">
            <h2 className="font-semibold">Historial de llamadas, reuniones y mensajes</h2>
            {timeline.length ? (
              <ol className="space-y-3 border-l border-line pl-4">
                {timeline.map((t) => (
                  <li key={t.key} className="relative text-sm">
                    <span className={`absolute -left-[21px] top-1.5 size-2.5 rounded-full ${t.kind === "stage" ? "bg-brand" : "bg-fg-soft"}`} />
                    {t.kind === "activity" ? (
                      <div className="rounded-lg border border-line bg-panel p-3">
                        <p className="text-xs text-fg-soft">{ACTIVITY_LABEL[t.a.type]} · {formatDateTime(t.a.occurred_at)} · {who(t.a.created_by)}</p>
                        <p className="mt-1 whitespace-pre-wrap">{t.a.summary}</p>
                        {t.a.outcome && <p className="mt-1 text-fg-soft">Se acordó: {t.a.outcome}</p>}
                        {t.a.next_follow_up && <p className="mt-1 text-xs text-fg-soft">Próximo paso: {formatDate(t.a.next_follow_up)}</p>}
                      </div>
                    ) : (
                      <p className="text-fg-soft">
                        <span className="text-fg">{who(t.h.changed_by)}</span>{" "}
                        {t.h.from_stage === t.h.to_stage
                          ? "registró que pasó por "
                          : t.h.from_stage ? `movió de ${groupOf(t.h.from_stage).label} a ` : "creó la oportunidad en "}
                        <span className="font-medium text-fg">{groupOf(t.h.to_stage).label}</span> · {formatDateTime(t.h.changed_at)}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-fg-soft">Sin interacciones todavía.</p>}
          </section>
        </div>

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
            <ContactForm gymId={gym.id} />
          </section>

          <section className="space-y-3 rounded-xl border border-line bg-panel p-4">
            <h2 className="font-semibold">Necesidad y notas</h2>
            <GymNotesForm id={gym.id} needs={gym.needs} notes={gym.notes} />
          </section>

          <details className="rounded-xl border border-line bg-panel p-4">
            <summary className="cursor-pointer font-semibold">Datos del gimnasio (dirección, web, socios, etiquetas…)</summary>
            <div className="mt-4"><GymForm gym={gym} sources={sources} team={team} defaultOwner={userId} tags={tags} /></div>
          </details>
        </div>
      </div>
    </div>
  );
}
