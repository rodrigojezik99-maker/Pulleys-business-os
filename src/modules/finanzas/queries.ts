import type { Db } from "@/lib/types";

export type FinGym = { id: string; name: string; gym_id: string | null; monthly_fee: number; monthly_cost: number; is_active: boolean };
export type FinFixedCost = { id: string; name: string; amount: number; is_active: boolean };
export type Contribution = { id: string; occurred_on: string; description: string; amount: number; currency: "ARS" | "USD"; fx_rate: number | null; amount_ars: number };

const n = (v: unknown) => (v == null ? null : Number(v));

export async function getFinanzas(supabase: Db) {
  const [gyms, fixed, contributions, crmGyms] = await Promise.all([
    supabase.from("fin_parties").select("id, name, gym_id, monthly_fee, monthly_cost, is_active")
      .eq("kind", "cliente").is("deleted_at", null).order("name"),
    supabase.from("fin_fixed_costs").select("id, name, amount, is_active").is("deleted_at", null).order("name"),
    supabase.from("fin_movements").select("id, occurred_on, description, amount, currency, fx_rate, amount_ars")
      .eq("type", "inversion").eq("direction", "salida").is("deleted_at", null).order("occurred_on", { ascending: false }),
    supabase.from("crm_gyms").select("id, name").is("deleted_at", null).order("name"),
  ]);
  for (const r of [gyms, fixed, contributions, crmGyms]) if (r.error) throw r.error;
  return {
    gyms: (gyms.data ?? []).map((g) => ({ ...g, monthly_fee: Number(g.monthly_fee), monthly_cost: Number(g.monthly_cost) })) as FinGym[],
    fixed: (fixed.data ?? []).map((c) => ({ ...c, amount: Number(c.amount) })) as FinFixedCost[],
    contributions: (contributions.data ?? []).map((c) => ({ ...c, amount: Number(c.amount), fx_rate: n(c.fx_rate), amount_ars: Number(c.amount_ars) })) as Contribution[],
    crmGyms: (crmGyms.data ?? []) as { id: string; name: string }[],
  };
}
