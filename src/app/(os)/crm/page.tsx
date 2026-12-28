import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getGymTags, getLookups, listPipeline, type PipelineCard } from "@/modules/crm/queries";
import { listTeam } from "@/modules/tareas/queries";
import { CrmNav, TagChips } from "@/modules/crm/ui";
import { GROUPS, formatMoney, groupOf, isOpen, type Lookup } from "@/modules/crm/constants";
import { QuickAddProspect } from "@/modules/crm/quick-add";
import { NextStepInline, StageQuick } from "@/modules/crm/stage-quick";
import { todayISO } from "@/lib/dates";
import type { Profile } from "@/lib/types";

export const metadata: Metadata = { title: "CRM" };

function Row({ d, team, lostReasons, today, tags }: { d: PipelineCard; team: Profile[]; lostReasons: Lookup[]; today: string; tags: Map<string, string[]> }) {
  const t = team.find((p) => p.id === d.owner_id);
  const meta = [d.gym.city, t && (t.short_name || t.full_name), d.expected_mrr != null && `${formatMoney(d.expected_mrr, d.currency)}/mes`].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1">
        <Link href={`/crm/gimnasios/${d.gym.id}`} title="Abrir ficha" className="font-medium text-brand-ink hover:underline">{d.gym.name} ›</Link>
        {meta && <p className="text-xs text-fg-soft">{meta}</p>}
        {d.gym.needs && <p className="line-clamp-1 text-xs text-fg-soft">Necesita: {d.gym.needs}</p>}
        <TagChips tags={tags.get(d.gym.id)} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {d.stage !== "perdido" && <NextStepInline key={`${d.next_step}|${d.next_follow_up}`} dealId={d.id} step={d.next_step} date={d.next_follow_up} today={today} />}
        <StageQuick dealId={d.id} stage={d.stage} lostReasons={lostReasons} />
      </div>
    </li>
  );
}

export default async function PipelinePage({ searchParams }: PageProps<"/crm">) {
  const { supabase, userId } = await requireMember();
  const params = await searchParams;
  const mine = params.de === "mi";
  const [deals, team, { lostReasons }, tags] = await Promise.all([
    listPipeline(supabase, { ownerId: mine ? userId : undefined }),
    listTeam(supabase),
    getLookups(supabase),
    getGymTags(supabase),
  ]);
  const today = todayISO();
  const open = deals.filter((d) => isOpen(d.stage));
  // Regla: ninguna oportunidad abierta sin próximo paso con fecha.
  const due = open.filter((d) => d.next_follow_up && d.next_follow_up <= today)
    .sort((a, b) => a.next_follow_up!.localeCompare(b.next_follow_up!));
  const noDate = open.filter((d) => !d.next_follow_up);
  const rowProps = { team, lostReasons, today, tags };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">CRM</h1>
      <CrmNav active="/crm" />
      <QuickAddProspect />
      <div className="flex items-center gap-3 text-sm">
        <Link href="/crm" className={!mine ? "font-medium text-brand-ink" : "text-fg-soft"}>Todas</Link>
        <Link href="/crm?de=mi" className={mine ? "font-medium text-brand-ink" : "text-fg-soft"}>Mías</Link>
      </div>

      {(due.length > 0 || noDate.length > 0) && (
        <section className="rounded-xl border border-warn/50 bg-panel">
          <h2 className="px-4 pt-3 font-semibold">Pendientes</h2>
          {due.length > 0 && (
            <>
              <p className="px-4 pt-2 text-xs font-medium text-danger">Para hoy o atrasados ({due.length})</p>
              <ul className="divide-y divide-line">{due.map((d) => <Row key={d.id} d={d} {...rowProps} />)}</ul>
            </>
          )}
          {noDate.length > 0 && (
            <>
              <p className="border-t border-line px-4 pt-2 text-xs font-medium text-warn">Sin fecha de próximo paso ({noDate.length}): poneles una</p>
              <ul className="divide-y divide-line">{noDate.map((d) => <Row key={d.id} d={d} {...rowProps} />)}</ul>
            </>
          )}
        </section>
      )}

      {deals.length ? (
        <div className="space-y-2">
          <p className="text-sm text-fg-soft">Tocá una etapa para ver sus gimnasios.</p>
          {GROUPS.map((g) => {
            const rows = deals.filter((d) => groupOf(d.stage).key === g.key);
            const tone = g.key === "cliente" ? "text-ok" : g.key === "perdido" ? "text-danger" : g.key === "espera" ? "text-warn" : "";
            return (
              <details key={g.key} open={params.etapa === g.key || undefined} className="group overflow-clip rounded-xl border border-line bg-panel">
                <summary className="relative flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 hover:bg-muted">
                  {rows.length > 0 && <span aria-hidden className="grow-x absolute bottom-0 left-0 h-1 rounded-r-full bg-brand" style={{ width: `${(rows.length / deals.length) * 100}%` }} />}
                  <span className={`font-semibold ${tone}`}>{g.label}</span>
                  <span className="flex items-center gap-2 text-sm text-fg-soft">
                    {rows.length}
                    <span className="transition-transform group-open:rotate-90">›</span>
                  </span>
                </summary>
                <ul className="divide-y divide-line border-t border-line">
                  {rows.map((d) => <Row key={d.id} d={d} {...rowProps} />)}
                  {!rows.length && <li className="px-4 py-3 text-sm text-fg-soft">No hay gimnasios en esta etapa.</li>}
                </ul>
              </details>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-line bg-panel p-10 text-center">
          <p className="font-medium">Todavía no hay gimnasios cargados.</p>
          <p className="mt-1 text-sm text-fg-soft">Escribí arriba el nombre del primero y aparece acá.</p>
        </div>
      )}
    </div>
  );
}
