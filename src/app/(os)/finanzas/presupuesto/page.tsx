import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getLookups, listBudgets, listMovements } from "@/modules/finanzas/queries";
import { addMonths, budgetComparison, monthOf } from "@/modules/finanzas/calc";
import { BudgetForm, CopyBudgetButton, type BudgetLine } from "@/modules/finanzas/forms";
import { FinHeader, monthLong } from "@/modules/finanzas/ui";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Presupuesto" };

const BUDGETED = new Set(["ingreso", "costo_directo", "gasto_operativo", "impuesto"]);

export default async function PresupuestoPage({ searchParams }: PageProps<"/finanzas/presupuesto">) {
  const { supabase } = await requireMember();
  const sp = await searchParams;
  const current = monthOf(todayISO());
  const month = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? `${sp.mes}-01` : current;
  const [{ categories }, budgets, movs] = await Promise.all([
    getLookups(supabase), listBudgets(supabase, month), listMovements(supabase, { from: month, to: month }),
  ]);
  const rows = budgetComparison(movs, categories, budgets);
  const lines: BudgetLine[] = categories
    .filter((c) => BUDGETED.has(c.type) && (c.is_active || budgets.some((b) => b.category_id === c.id)))
    .map((c) => {
      const r = rows.find((x) => x.categoryId === c.id);
      return { id: c.id, name: c.name, type: c.type, budget: r?.budget ?? null, actual: r?.actual ?? 0, alert: r?.alert ?? null };
    });
  const uncategorized = rows.filter((r) => r.categoryId === null && BUDGETED.has(r.type));
  const alerts = lines.filter((l) => l.alert);
  const nav = (p: string) => `/finanzas/presupuesto?mes=${p.slice(0, 7)}`;

  return (
    <div className="space-y-6">
      <FinHeader active="/finanzas/presupuesto" />
      <div className="flex items-center gap-2 text-sm">
        <Link href={nav(addMonths(month, -1))} className="rounded-md border border-line px-2 py-1">←</Link>
        <span className="min-w-36 text-center font-medium capitalize">{monthLong(month)}</span>
        <Link href={nav(addMonths(month, 1))} className="rounded-md border border-line px-2 py-1">→</Link>
      </div>
      {alerts.length > 0 && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm">
          <p className="font-medium text-danger">Desvíos de más del 10%</p>
          <ul className="mt-1 list-disc pl-5">
            {alerts.map((a) => <li key={a.id}>{a.name}: {a.alert === "excedido" ? "gasto por encima de lo presupuestado" : "ingreso por debajo de lo presupuestado"}</li>)}
          </ul>
        </div>
      )}
      <p className="text-sm text-fg-soft">Montos en pesos por categoría. Lo real es lo devengado del período, esté pagado o no. Dejá vacío lo que no quieras presupuestar.</p>
      <BudgetForm period={month} lines={lines} key={month}>
        <CopyBudgetButton period={month} previous={addMonths(month, -1)} />
      </BudgetForm>
      {uncategorized.length > 0 && (
        <p className="text-sm text-warn">
          Hay movimientos sin categoría este mes ({uncategorized.map((u) => u.type.replace("_", " ")).join(", ")}): no se comparan con el presupuesto.{" "}
          <Link href={`/finanzas/movimientos?desde=${month.slice(0, 7)}&hasta=${month.slice(0, 7)}`} className="text-brand">Revisarlos</Link>
        </p>
      )}
    </div>
  );
}
