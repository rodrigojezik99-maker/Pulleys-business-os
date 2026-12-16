import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getLookups } from "@/modules/finanzas/queries";
import { MovementForm } from "@/modules/finanzas/forms";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Nuevo movimiento" };

export default async function NuevoMovimientoPage() {
  const { supabase } = await requireMember();
  const lookups = await getLookups(supabase);
  return (
    <div className="space-y-6">
      <div>
        <Link href="/finanzas/movimientos" className="text-sm text-fg-soft hover:text-fg">← Movimientos</Link>
        <h1 className="text-2xl font-semibold">Nuevo movimiento</h1>
      </div>
      <MovementForm lookups={lookups} today={todayISO()} />
    </div>
  );
}
