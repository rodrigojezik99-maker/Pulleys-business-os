import type { Metadata } from "next";
import Link from "next/link";
import { Paperclip } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, listMovements, type MovementFilter } from "@/modules/finanzas/queries";
import { MOVEMENT_TYPES, STATUS_LABEL, TYPE_LABEL, formatAmount, type MovementType } from "@/modules/finanzas/constants";
import { FinHeader, Money } from "@/modules/finanzas/ui";
import { SettleButton } from "@/modules/finanzas/forms";
import { EmptyState, field } from "@/components/form";
import { formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Movimientos" };

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const month = (v: string) => (/^\d{4}-\d{2}$/.test(v) ? v : "");

export default async function MovimientosPage({ searchParams }: PageProps<"/finanzas/movimientos">) {
  const { supabase } = await requireMember();
  const sp = await searchParams;
  const today = todayISO();
  const desde = month(str(sp.desde)) || today.slice(0, 7);
  const hasta = month(str(sp.hasta)) || today.slice(0, 7);
  const tipo = MOVEMENT_TYPES.includes(str(sp.tipo) as MovementType) ? (str(sp.tipo) as MovementType) : undefined;
  const estado = str(sp.estado) === "pendientes" ? "pendientes" : undefined;
  const q = str(sp.q).slice(0, 80);
  const { accounts, categories, parties } = await getLookups(supabase);
  const cuenta = accounts.some((a) => a.id === str(sp.cuenta)) ? str(sp.cuenta) : undefined;

  const filter: MovementFilter = estado
    ? { status: "pendientes", type: tipo, accountId: cuenta, q: q || undefined }
    : { from: `${desde}-01`, to: `${hasta}-01`, type: tipo, accountId: cuenta, q: q || undefined };
  const movs = await listMovements(supabase, filter);
  const entradas = movs.filter((m) => m.direction === "entrada").reduce((a, m) => a + m.amount_ars, 0);
  const salidas = movs.filter((m) => m.direction === "salida").reduce((a, m) => a + m.amount_ars, 0);
  const name = <T extends { id: string; name: string }>(list: T[], id: string | null) => list.find((x) => x.id === id)?.name;
  const exportQs = new URLSearchParams({ desde, hasta, ...(tipo ? { tipo } : {}), ...(cuenta ? { cuenta } : {}), ...(estado ? { estado } : {}) });

  return (
    <div className="space-y-6">
      <FinHeader active="/finanzas/movimientos" action={<Link href="/finanzas/movimientos/nuevo" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg">+ Movimiento</Link>} />

      <form className="flex flex-wrap items-end gap-2 text-sm">
        {!estado && (
          <>
            <label className="space-y-1"><span className="block text-xs text-fg-soft">Desde (período)</span><input type="month" name="desde" defaultValue={desde} className={field} /></label>
            <label className="space-y-1"><span className="block text-xs text-fg-soft">Hasta</span><input type="month" name="hasta" defaultValue={hasta} className={field} /></label>
          </>
        )}
        <select name="tipo" defaultValue={tipo ?? ""} className={`${field} w-auto`}>
          <option value="">Todos los tipos</option>
          {MOVEMENT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
        <select name="cuenta" defaultValue={cuenta ?? ""} className={`${field} w-auto`}>
          <option value="">Todas las cuentas</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <input name="q" defaultValue={q} placeholder="Buscar descripción…" className={`${field} w-44`} />
        {estado && <input type="hidden" name="estado" value="pendientes" />}
        <button className="rounded-lg border border-line px-3 py-2">Filtrar</button>
        <Link href={estado ? "/finanzas/movimientos" : "/finanzas/movimientos?estado=pendientes"} className="px-2 py-2 text-brand">
          {estado ? "Ver por período" : "Solo pendientes"}
        </Link>
        <a href={`/finanzas/exportar?${exportQs}`} className="ml-auto rounded-lg border border-line px-3 py-2">Exportar CSV</a>
      </form>

      <div className="flex flex-wrap gap-4 text-sm">
        <span>Entradas <Money value={entradas} className="font-medium text-ok" /></span>
        <span>Salidas <Money value={salidas} className="font-medium" /></span>
        <span>Neto <Money value={entradas - salidas} className="font-medium" /></span>
        <span className="text-fg-soft">· {movs.length} movimientos{estado ? " pendientes" : ""}</span>
      </div>

      {movs.length ? (
        <div className="overflow-x-auto rounded-xl border border-line bg-panel">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-muted text-left text-fg-soft">
              <tr>
                <th className="px-3 py-2 font-medium">Fecha</th>
                <th className="px-3 py-2 font-medium">Descripción</th>
                <th className="px-3 py-2 font-medium">Tipo / categoría</th>
                <th className="px-3 py-2 font-medium">Cuenta</th>
                <th className="px-3 py-2 text-right font-medium">Importe</th>
                <th className="px-3 py-2 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {movs.map((m) => (
                <tr key={m.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-2">{formatDate(m.occurred_on)}{m.period.slice(0, 7) !== m.occurred_on.slice(0, 7) && <span className="block text-xs text-fg-soft">período {m.period.slice(5, 7)}/{m.period.slice(2, 4)}</span>}</td>
                  <td className="px-3 py-2">
                    <Link href={`/finanzas/movimientos/${m.id}`} className="hover:text-brand">{m.description}</Link>
                    {m.receipt_path && <Paperclip className="ml-1 inline size-3 text-fg-soft" aria-label="Con comprobante" />}
                    {m.party_id && <span className="block text-xs text-fg-soft">{name(parties, m.party_id)}</span>}
                  </td>
                  <td className="px-3 py-2">{TYPE_LABEL[m.type]}<span className="block text-xs text-fg-soft">{name(categories, m.category_id) ?? "Sin categoría"}</span></td>
                  <td className="px-3 py-2 text-fg-soft">{name(accounts, m.account_id) ?? "—"}</td>
                  <td className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${m.direction === "entrada" ? "text-ok" : ""}`}>
                    {m.direction === "entrada" ? "+" : "−"}{formatAmount(m.amount, m.currency)}
                    {m.currency === "USD" && <span className="block text-xs text-fg-soft"><Money value={m.amount_ars} /></span>}
                  </td>
                  <td className="px-3 py-2">
                    {m.status === "pendiente" ? (
                      <div className="space-y-1">
                        <span className={m.due_date && m.due_date < today ? "text-danger" : "text-warn"}>Pendiente{m.due_date ? ` · vence ${formatDate(m.due_date)}` : ""}</span>
                        <SettleButton id={m.id} accounts={accounts.filter((a) => a.currency === m.currency)} today={today} defaultAccount={m.account_id}
                          label={m.direction === "entrada" ? "Marcar cobrado" : "Marcar pagado"} />
                      </div>
                    ) : <span className="text-fg-soft">{STATUS_LABEL[m.status]} {m.paid_on && formatDate(m.paid_on)}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState>No hay movimientos con estos filtros.</EmptyState>}
    </div>
  );
}
