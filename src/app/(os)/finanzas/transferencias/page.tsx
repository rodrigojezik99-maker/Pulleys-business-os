import type { Metadata } from "next";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, listTransfers } from "@/modules/finanzas/queries";
import { TransferForm, TrashTransferButton } from "@/modules/finanzas/forms";
import { formatAmount } from "@/modules/finanzas/constants";
import { FinHeader } from "@/modules/finanzas/ui";
import { EmptyState } from "@/components/form";
import { formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Transferencias" };

export default async function TransferenciasPage() {
  const { supabase } = await requireMember();
  const [{ accounts }, transfers] = await Promise.all([getLookups(supabase), listTransfers(supabase)]);
  const acc = new Map(accounts.map((a) => [a.id, a]));

  return (
    <div className="space-y-6">
      <FinHeader active="/finanzas/transferencias" />
      <p className="text-sm text-fg-soft">
        Movimientos entre cuentas propias: no son ingreso ni gasto. Usalas para el pago del resumen de la tarjeta (sale de Mercado Pago, baja la deuda de la tarjeta) o para comprar dólares.
      </p>
      <TransferForm accounts={accounts} today={todayISO()} />
      {transfers.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {transfers.map((t) => {
            const from = acc.get(t.from_account_id), to = acc.get(t.to_account_id);
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="w-20 text-fg-soft">{formatDate(t.occurred_on)}</span>
                <span className="flex-1">{from?.name} → {to?.name}{t.description && <span className="block text-xs text-fg-soft">{t.description}</span>}</span>
                <span className="tabular-nums">
                  {from && formatAmount(t.amount_from, from.currency)}
                  {from && to && from.currency !== to.currency && <span className="text-fg-soft"> → {formatAmount(t.amount_to, to.currency)}</span>}
                </span>
                <TrashTransferButton id={t.id} />
              </li>
            );
          })}
        </ul>
      ) : <EmptyState>Todavía no hay transferencias.</EmptyState>}
    </div>
  );
}
