import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { listAreas, listPeople } from "@/modules/equipo/queries";
import { ProcessForm } from "@/modules/equipo/forms";

export const metadata: Metadata = { title: "Nuevo proceso" };

export default async function NuevoProcesoPage() {
  const { supabase, userId } = await requireMember();
  const [areas, people] = await Promise.all([listAreas(supabase), listPeople(supabase)]);
  return (
    <div className="space-y-6">
      <div>
        <Link href="/equipo/procesos" className="text-sm font-medium hover:text-brand-ink">‹ Procesos</Link>
        <h1 className="text-3xl font-semibold tracking-tight">Nuevo proceso</h1>
      </div>
      <ProcessForm areas={areas} team={people} defaultOwner={userId} />
    </div>
  );
}
