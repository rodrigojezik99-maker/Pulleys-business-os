import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, listPipeline } from "@/modules/crm/queries";
import { listTeam } from "@/modules/tareas/queries";
import { CrmNav, NewProspectButton } from "@/modules/crm/ui";
import { GROUPS, formatMoney, groupOf } from "@/modules/crm/constants";
import { StageQuick } from "@/modules/crm/stage-quick";
import { formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "CRM" };

export default async function PipelinePage({ searchParams }: PageProps<"/crm">) {
  const { supabase, userId } = await requireMember();
  const params = await searchParams;
  const mine = params.de === "mi";
  const [deals, team, { lostReasons }] = await Promise.all([
    listPipeline(supabase, { ownerId: mine ? userId : undefined }),
    listTeam(supabase),
    getLookups(supabase),
  ]);
  const today = todayISO();
  const owner = (id: string | null) => { const t = team.find((p) => p.id === id); return t ? t.short_name || t.full_name : null; };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">CRM</h1>
      <CrmNav active="/crm" action={<NewProspectButton />} />
      <div className="flex items-center gap-3 text-sm">
        <Link href="/crm" className={!mine ? "font-medium text-brand" : "text-fg-soft"}>Todas</Link>
        <Link href="/crm?de=mi" className={mine ? "font-medium text-brand" : "text-fg-soft"}>Mías</Link>
        <span className="text-fg-soft">· Tocá una etapa para ver sus gimnasios.</span>
      </div>

      {deals.length ? (
        <div className="space-y-2">
          {GROUPS.map((g) => {
            const rows = deals.filter((d) => groupOf(d.stage).key === g.key);
            const tone = g.key === "cliente" ? "text-ok" : g.key === "perdido" ? "text-danger" : "";
            return (
              <details key={g.key} className="group rounded-xl border border-line bg-panel">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                  <span className={`font-semibold ${tone}`}>{g.label}</span>
                  <span className="flex items-center gap-2 text-sm text-fg-soft">
                    {rows.length}
                    <span className="transition-transform group-open:rotate-90">›</span>
                  </span>
                </summary>
                <ul className="divide-y divide-line border-t border-line">
                  {rows.map((d) => {
                    const fu = d.next_follow_up;
                    return (
                      <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                        <div className="min-w-0">
                          <Link href={`/crm/gimnasios/${d.gym.id}`} className="font-medium hover:underline">{d.gym.name}</Link>
                          <p className="text-xs text-fg-soft">
                            {[
                              d.gym.city,
                              owner(d.owner_id),
                              d.expected_mrr != null && `${formatMoney(d.expected_mrr, d.currency)}/mes`,
                            ].filter(Boolean).join(" · ")}
                            {fu && (
                              <span className={fu < today ? "font-medium text-danger" : fu === today ? "font-medium text-warn" : ""}>
                                {" · "}Seguir {formatDate(fu)}
                              </span>
                            )}
                          </p>
                        </div>
                        <StageQuick dealId={d.id} stage={d.stage} lostReasons={lostReasons} />
                      </li>
                    );
                  })}
                  {!rows.length && <li className="px-4 py-3 text-sm text-fg-soft">No hay gimnasios en esta etapa.</li>}
                </ul>
              </details>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-line bg-panel p-10 text-center">
          <p className="font-medium">Todavía no hay gimnasios cargados.</p>
          <p className="mt-1 text-sm text-fg-soft">Cargá el primero y aparece acá.</p>
          <div className="mt-4"><NewProspectButton /></div>
        </div>
      )}
    </div>
  );
}
