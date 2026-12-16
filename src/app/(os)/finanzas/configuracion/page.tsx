import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, listAllForBalances, listWonGymsWithoutParty } from "@/modules/finanzas/queries";
import { accountBalances } from "@/modules/finanzas/calc";
import { ACCOUNT_KIND_LABEL, MOVEMENT_TYPES, PARTY_KIND_LABEL, TYPE_LABEL, formatAmount } from "@/modules/finanzas/constants";
import { AccountEditButton, AccountForm, CategoryControls, CategoryForm, ImportGymButton, PartyForm } from "@/modules/finanzas/forms";
import { FinHeader } from "@/modules/finanzas/ui";
import { formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Cuentas y categorías" };

export default async function ConfigFinanzasPage() {
  const { supabase } = await requireMember();
  const today = todayISO();
  const [{ accounts, categories, parties }, all, wonGyms] = await Promise.all([
    getLookups(supabase), listAllForBalances(supabase), listWonGymsWithoutParty(supabase),
  ]);
  const balances = accountBalances(accounts, all.movements, all.transfers);

  return (
    <div className="space-y-8">
      <FinHeader active="/finanzas/configuracion" />

      <section className="space-y-3">
        <h2 className="font-semibold">Cuentas</h2>
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {accounts.map((a) => (
            <li key={a.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 text-sm ${a.is_active ? "" : "opacity-60"}`}>
              <span className="flex-1 font-medium">{a.name} <span className="font-normal text-fg-soft">· {ACCOUNT_KIND_LABEL[a.kind]} · {a.currency}</span></span>
              <span className="text-xs text-fg-soft">Inicial {formatAmount(a.opening_balance, a.currency)} al {formatDate(a.opening_date)}</span>
              <span className="tabular-nums">Saldo {formatAmount(balances.get(a.id) ?? 0, a.currency)}</span>
              <AccountEditButton account={a} today={today} />
            </li>
          ))}
        </ul>
        <details className="rounded-xl border border-line bg-panel p-4">
          <summary className="cursor-pointer text-sm font-medium">+ Nueva cuenta</summary>
          <div className="mt-3"><AccountForm today={today} /></div>
        </details>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Categorías</h2>
        <p className="text-sm text-fg-soft">Fijo o variable define el margen de contribución y, más adelante, el punto de equilibrio.</p>
        <div className="grid gap-4 md:grid-cols-2">
          {MOVEMENT_TYPES.map((t) => {
            const list = categories.filter((c) => c.type === t);
            return (
              <div key={t} className="rounded-xl border border-line bg-panel">
                <h3 className="border-b border-line px-4 py-2 text-sm font-medium">{TYPE_LABEL[t]}</h3>
                <ul className="divide-y divide-line">
                  {list.map((c) => (
                    <li key={c.id} className={`flex items-center justify-between gap-2 px-4 py-2 text-sm ${c.is_active ? "" : "opacity-50"}`}>
                      <span>{c.name}</span>
                      <CategoryControls category={c} />
                    </li>
                  ))}
                  {!list.length && <li className="px-4 py-2 text-sm text-fg-soft">Sin categorías.</li>}
                </ul>
              </div>
            );
          })}
        </div>
        <div className="rounded-xl border border-line bg-panel p-4"><CategoryForm /></div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Clientes y proveedores</h2>
        {wonGyms.length > 0 && (
          <div className="space-y-2 rounded-xl border border-line bg-panel p-4">
            <p className="text-sm">Gimnasios ganados en el CRM que todavía no son clientes acá:</p>
            <div className="flex flex-wrap gap-2">{wonGyms.map((g) => <ImportGymButton key={g.id} id={g.id} name={g.name} />)}</div>
          </div>
        )}
        {parties.length > 0 && (
          <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
            {parties.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                <span className="flex-1">{p.name}</span>
                <span className="text-xs text-fg-soft">{PARTY_KIND_LABEL[p.kind]}{p.tax_id ? ` · CUIT ${p.tax_id}` : ""}</span>
                {p.gym_id && <Link href={`/crm/gimnasios/${p.gym_id}`} className="text-xs text-brand">Ver en CRM</Link>}
              </li>
            ))}
          </ul>
        )}
        <div className="rounded-xl border border-line bg-panel p-4"><PartyForm /></div>
      </section>
    </div>
  );
}
