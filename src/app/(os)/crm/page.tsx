import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, listPipeline } from "@/modules/crm/queries";
import { listTeam } from "@/modules/tareas/queries";
import { PipelineBoard } from "@/modules/crm/pipeline-board";
import { CrmNav, NewProspectButton } from "@/modules/crm/ui";
import { daysAgoTimestamp } from "@/lib/dates";

export const metadata: Metadata = { title: "CRM" };

export default async function PipelinePage({ searchParams }: PageProps<"/crm">) {
  const { supabase, userId } = await requireMember();
  const params = await searchParams;
  const mine = params.de === "mi";
  const [deals, team, { lostReasons }] = await Promise.all([
    listPipeline(supabase, { ownerId: mine ? userId : undefined, closedSinceISO: daysAgoTimestamp(30) }),
    listTeam(supabase),
    getLookups(supabase),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">CRM</h1>
      <CrmNav active="/crm" action={<NewProspectButton />} />
      <div className="flex items-center gap-3 text-sm">
        <Link href="/crm" className={!mine ? "font-medium text-brand" : "text-fg-soft"}>Todas</Link>
        <Link href="/crm?de=mi" className={mine ? "font-medium text-brand" : "text-fg-soft"}>Mías</Link>
        <span className="text-fg-soft">· Arrastrá las tarjetas entre etapas. Ganados y perdidos muestran los últimos 30 días.</span>
      </div>
      {deals.length ? (
        <PipelineBoard deals={deals} team={team} lostReasons={lostReasons} />
      ) : (
        <div className="rounded-xl border border-dashed border-line bg-panel p-10 text-center">
          <p className="font-medium">Todavía no hay oportunidades.</p>
          <p className="mt-1 text-sm text-fg-soft">Cargá el primer gimnasio y aparece acá en &quot;Nuevo prospecto&quot;.</p>
          <div className="mt-4"><NewProspectButton /></div>
        </div>
      )}
    </div>
  );
}
