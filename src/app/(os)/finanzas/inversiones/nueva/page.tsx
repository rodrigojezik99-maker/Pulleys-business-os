import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { InvestmentForm } from "@/modules/finanzas/forms";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Nueva inversión" };

export default async function NuevaInversionPage() {
  await requireMember();
  return (
    <div className="space-y-6">
      <div>
        <Link href="/finanzas/inversiones" className="text-sm text-fg-soft hover:text-fg">← Inversiones</Link>
        <h1 className="text-2xl font-semibold">Nueva inversión</h1>
        <p className="text-sm text-fg-soft">Después de crearla, registrá el aporte inicial como un movimiento de tipo Inversión y atribuilo a esta inversión.</p>
      </div>
      <InvestmentForm today={todayISO()} />
    </div>
  );
}
