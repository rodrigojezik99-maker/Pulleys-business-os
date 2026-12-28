import type { Metadata } from "next";
import { requireMember } from "@/lib/supabase/server";
import { getGymTags, getLookups, listPipeline } from "@/modules/crm/queries";
import { listTeam } from "@/modules/tareas/queries";
import { CrmNav } from "@/modules/crm/ui";
import { GROUPS } from "@/modules/crm/constants";
import { Pipeline } from "@/modules/crm/pipeline";
import { QuickAddProspect } from "@/modules/crm/quick-add";
import { PageHead } from "@/components/ui";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "CRM" };

export default async function PipelinePage({ searchParams }: PageProps<"/crm">) {
  const { supabase, userId } = await requireMember();
  const params = await searchParams;
  const [deals, team, { lostReasons }, tags] = await Promise.all([listPipeline(supabase), listTeam(supabase), getLookups(supabase), getGymTags(supabase)]);
  const stage = GROUPS.find((g) => g.key === params.etapa)?.key ?? null;
  const owner = params.de === "mi" ? userId : null;

  return (
    <div className="space-y-5">
      <PageHead title="CRM" tabs={<CrmNav active="/crm" />} />
      <Pipeline key={`${stage}${owner}`} deals={deals} team={team} lostReasons={lostReasons} today={todayISO()} tags={Object.fromEntries(tags)}
        userId={userId} initialStage={stage} initialOwner={owner}>
        <QuickAddProspect />
      </Pipeline>
    </div>
  );
}
