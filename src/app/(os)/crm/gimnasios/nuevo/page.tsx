import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getLookups } from "@/modules/crm/queries";
import { listTeam } from "@/modules/tareas/queries";
import { GymForm } from "@/modules/crm/gym-form";

export const metadata: Metadata = { title: "Nuevo gimnasio" };

export default async function NewGymPage() {
  const { supabase, userId } = await requireMember();
  const [{ sources }, team] = await Promise.all([getLookups(supabase), listTeam(supabase)]);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/crm/gimnasios" className="text-sm font-medium hover:text-brand-ink">‹ Gimnasios</Link>
      <h1 className="text-3xl font-semibold tracking-tight">Nuevo gimnasio</h1>
      <GymForm sources={sources} team={team} defaultOwner={userId} />
    </div>
  );
}
