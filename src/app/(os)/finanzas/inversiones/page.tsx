import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, listInvestmentMovements } from "@/modules/finanzas/queries";
import { investmentSummary } from "@/modules/finanzas/calc";
import { FinHeader, Money } from "@/modules/finanzas/ui";
import { EmptyState } from "@/components/form";
import { formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Inversiones" };

const pct = (v: number | null) => (v == null ? "—" : `${Math.round(v * 1000) / 10}%`);

export default async function InversionesPage() {
  const { supabase } = await requireMember();
  const today = todayISO();
  const [{ investments }, movs] = await Promise.all([getLookups(supabase), listInvestmentMovements(supabase)]);

  return (
    <div className="space-y-6">
      <FinHeader active="/finanzas/inversiones" action={<Link href="/finanzas/inversiones/nueva" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg">+ Inversión</Link>} />
      <p className="text-sm text-fg-soft">
        Cada inversión suma los movimientos que le atribuís: aportes (tipo Inversión), costos asociados y cobros que genera. Solo cuentan los ya pagados o cobrados.
      </p>
      {investments.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {investments.map((inv) => {
            const s = investmentSummary(movs.filter((m) => m.investment_id === inv.id),
              { today, discountRatePct: inv.discount_rate, residualValue: inv.residual_value, residualOn: inv.residual_on });
            const bar = Math.min(Math.max(s.recoveredPct ?? 0, 0), 1);
            return (
              <Link key={inv.id} href={`/finanzas/inversiones/${inv.id}`} className="space-y-3 rounded-xl border border-line bg-panel p-4 hover:border-brand">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-medium">{inv.name}</p>
                  <span className="text-xs text-fg-soft">{inv.status === "cerrada" ? "Cerrada · " : ""}desde {formatDate(inv.started_on)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{ width: `${bar * 100}%` }} /></div>
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div><p className="text-xs text-fg-soft">Invertido</p><Money value={s.invested} /></div>
                  <div><p className="text-xs text-fg-soft">Recuperado</p><Money value={s.netRecovered} /> <span className="text-xs text-fg-soft">{pct(s.recoveredPct)}</span></div>
                  <div><p className="text-xs text-fg-soft">Falta</p><Money value={s.remaining} /></div>
                </div>
                <p className="text-xs text-fg-soft">
                  {s.paybackOn ? `Recuperada el ${formatDate(s.paybackOn)}` : s.monthsToPayback != null ? `Recupero estimado en ${s.monthsToPayback} meses al ritmo actual` : "Sin ritmo de recupero todavía"}
                  {" · "}TIR {s.irr.rate == null ? "—" : pct(s.irr.rate)}{s.npv != null && <> · VAN <Money value={s.npv} /></>}
                </p>
              </Link>
            );
          })}
        </div>
      ) : <EmptyState>Todavía no hay inversiones. Creá una y después atribuile movimientos desde el formulario de cada movimiento.</EmptyState>}
    </div>
  );
}
