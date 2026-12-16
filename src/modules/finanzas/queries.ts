import type { Db } from "@/lib/types";
import type { FixedRate, GymRate } from "./calc";

export type FinGym = { id: string; name: string; gym_id: string | null; rates: GymRate[] };
export type FinFixedCost = { id: string; name: string; rates: FixedRate[] };
export type Contribution = { id: string; occurred_on: string; description: string; amount: number; currency: "ARS" | "USD"; fx_rate: number | null; amount_ars: number };

const n = (v: unknown) => (v == null ? null : Number(v));
const month = (d: string) => d.slice(0, 7);

export async function getFinanzas(supabase: Db) {
  const [gyms, fixed, contributions, crmGyms] = await Promise.all([
    supabase.from("fin_parties")
      .select("id, name, gym_id, fin_party_rates(from_month, monthly_fee, monthly_cost, is_active)")
      .eq("kind", "cliente").is("deleted_at", null).order("name"),
    supabase.from("fin_fixed_costs")
      .select("id, name, fin_fixed_cost_rates(from_month, amount, is_active)")
      .is("deleted_at", null).order("name"),
    supabase.from("fin_movements").select("id, occurred_on, description, amount, currency, fx_rate, amount_ars")
      .eq("type", "inversion").eq("direction", "salida").is("deleted_at", null).order("occurred_on", { ascending: false }),
    supabase.from("crm_gyms").select("id, name").is("deleted_at", null).order("name"),
  ]);
  for (const r of [gyms, fixed, contributions, crmGyms]) if (r.error) throw r.error;
  return {
    gyms: (gyms.data ?? []).map((g) => ({
      id: g.id, name: g.name, gym_id: g.gym_id,
      rates: (g.fin_party_rates ?? []).map((r: { from_month: string; monthly_fee: unknown; monthly_cost: unknown; is_active: boolean }) => ({
        from_month: month(r.from_month), monthly_fee: Number(r.monthly_fee), monthly_cost: Number(r.monthly_cost), is_active: r.is_active,
      })),
    })) as FinGym[],
    fixed: (fixed.data ?? []).map((c) => ({
      id: c.id, name: c.name,
      rates: (c.fin_fixed_cost_rates ?? []).map((r: { from_month: string; amount: unknown; is_active: boolean }) => ({
        from_month: month(r.from_month), amount: Number(r.amount), is_active: r.is_active,
      })),
    })) as FinFixedCost[],
    contributions: (contributions.data ?? []).map((c) => ({ ...c, amount: Number(c.amount), fx_rate: n(c.fx_rate), amount_ars: Number(c.amount_ars) })) as Contribution[],
    crmGyms: (crmGyms.data ?? []) as { id: string; name: string }[],
  };
}
