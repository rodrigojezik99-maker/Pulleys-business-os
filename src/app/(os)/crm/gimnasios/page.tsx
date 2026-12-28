import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { getGymTags, getLookups, listGyms } from "@/modules/crm/queries";
import { listTeam } from "@/modules/tareas/queries";
import { CrmNav } from "@/modules/crm/ui";
import { GROUPS, isOpen } from "@/modules/crm/constants";
import { GymBrowser, type BrowserGym } from "@/modules/crm/gym-browser";
import { primaryButton } from "@/components/form";
import { PageHead } from "@/components/ui";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Gimnasios" };

export default async function GymsPage({ searchParams }: PageProps<"/crm/gimnasios">) {
  const { supabase } = await requireMember();
  const p = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const [gyms, team, { sources, lostReasons }, tagMap] = await Promise.all([listGyms(supabase), listTeam(supabase), getLookups(supabase), getGymTags(supabase)]);
  const people = team.map((t) => ({ id: t.id, name: t.short_name || t.full_name }));

  const rows: BrowserGym[] = gyms.map((g) => {
    // La etapa de un gimnasio es la de su oportunidad principal (la abierta, o la ganada, o la primera).
    const deal = g.deals.find((d) => isOpen(d.stage)) ?? g.deals.find((d) => d.stage === "ganado") ?? g.deals[0] ?? null;
    return {
      id: g.id, name: g.name, city: g.city, needs: g.needs, instagram: g.instagram, sourceId: g.source_id, ownerId: g.owner_id,
      owner: people.find((x) => x.id === g.owner_id)?.name ?? null, tags: tagMap.get(g.id),
      phone: (g.contacts.find((c) => c.is_primary) ?? g.contacts[0])?.phone ?? null, deal,
    };
  });

  return (
    <div className="space-y-5">
      <PageHead title="CRM" tabs={<CrmNav active="/crm/gimnasios" />}
        action={<Link href="/crm/gimnasios/nuevo" className={`${primaryButton} inline-flex items-center gap-1.5`}><Plus className="size-4" />Nuevo gimnasio</Link>} />
      <GymBrowser gyms={rows} people={people} sources={sources} lostReasons={lostReasons} today={todayISO()}
        initial={{ q: str(p.q), stage: GROUPS.find((g) => g.key === p.etapa)?.key ?? "", owner: str(p.responsable), source: str(p.fuente), tag: str(p.etiqueta) }} />
    </div>
  );
}
