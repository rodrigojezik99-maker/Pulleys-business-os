import type { Db } from "@/lib/types";
import type { Account, Category, Investment, Movement, MovementType, Party, Status, Transfer } from "./constants";

const num = <T extends Record<string, unknown>>(rows: T[], keys: (keyof T)[]) =>
  rows.map((r) => { const o = { ...r }; for (const k of keys) if (o[k] != null) (o[k] as unknown) = Number(o[k]); return o; });

const INV_COLS = "id, name, started_on, description, discount_rate, residual_value, residual_on, status";

export async function getLookups(supabase: Db) {
  const [accounts, categories, parties, investments] = await Promise.all([
    supabase.from("fin_accounts").select("id, name, kind, currency, opening_balance, opening_date, is_active, notes").is("deleted_at", null).order("name"),
    supabase.from("fin_categories").select("id, name, type, cost_behavior, is_active").is("deleted_at", null).order("name"),
    supabase.from("fin_parties").select("id, name, kind, tax_id, gym_id, notes").is("deleted_at", null).order("name"),
    supabase.from("fin_investments").select(INV_COLS).is("deleted_at", null).order("started_on", { ascending: false }),
  ]);
  for (const r of [accounts, categories, parties, investments]) if (r.error) throw r.error;
  return {
    accounts: num(accounts.data ?? [], ["opening_balance"]) as Account[],
    categories: (categories.data ?? []) as Category[],
    parties: (parties.data ?? []) as Party[],
    investments: num(investments.data ?? [], ["discount_rate", "residual_value"]) as Investment[],
  };
}

const MOV_COLS = "id, type, direction, occurred_on, period, due_date, status, paid_on, category_id, description, amount, currency, fx_rate, amount_ars, account_id, payment_method, party_id, receipt_path, receipt_name, notes, investment_id, created_at, created_by";
const toMov = (rows: Record<string, unknown>[]) => num(rows, ["amount", "fx_rate", "amount_ars"]) as unknown as Movement[];

export type MovementFilter = {
  from?: string; to?: string; type?: MovementType; status?: Status | "pendientes"; accountId?: string; partyId?: string; q?: string;
};

/** Movimientos filtrados por período (mes devengado). */
export async function listMovements(supabase: Db, f: MovementFilter = {}) {
  let q = supabase.from("fin_movements").select(MOV_COLS).is("deleted_at", null)
    .order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).limit(2000);
  if (f.from) q = q.gte("period", f.from);
  if (f.to) q = q.lte("period", f.to);
  if (f.type) q = q.eq("type", f.type);
  if (f.status === "pendientes") q = q.eq("status", "pendiente");
  else if (f.status) q = q.eq("status", f.status);
  if (f.accountId) q = q.eq("account_id", f.accountId);
  if (f.partyId) q = q.eq("party_id", f.partyId);
  if (f.q) q = q.ilike("description", `%${f.q.replace(/[%_]/g, "")}%`);
  const { data, error } = await q;
  if (error) throw error;
  return toMov(data ?? []);
}

/** Todo lo necesario para saldos y caja (sin filtro de período). */
export async function listAllForBalances(supabase: Db) {
  const [movs, transfers] = await Promise.all([
    supabase.from("fin_movements").select(MOV_COLS).is("deleted_at", null),
    supabase.from("fin_transfers").select("id, occurred_on, from_account_id, to_account_id, amount_from, amount_to, description").is("deleted_at", null),
  ]);
  if (movs.error) throw movs.error;
  if (transfers.error) throw transfers.error;
  return { movements: toMov(movs.data ?? []), transfers: num(transfers.data ?? [], ["amount_from", "amount_to"]) as Transfer[] };
}

export async function getMovement(supabase: Db, id: string) {
  const { data, error } = await supabase.from("fin_movements").select(MOV_COLS).eq("id", id).is("deleted_at", null).maybeSingle();
  if (error) throw error;
  return data ? toMov([data])[0] : null;
}

export async function listTransfers(supabase: Db) {
  const { data, error } = await supabase.from("fin_transfers")
    .select("id, occurred_on, from_account_id, to_account_id, amount_from, amount_to, description")
    .is("deleted_at", null).order("occurred_on", { ascending: false }).limit(500);
  if (error) throw error;
  return num(data ?? [], ["amount_from", "amount_to"]) as Transfer[];
}

/** Gimnasios ganados en el CRM que todavía no son clientes en Finanzas. */
export async function listWonGymsWithoutParty(supabase: Db) {
  const [won, parties] = await Promise.all([
    supabase.from("crm_deals").select("gym:crm_gyms!inner(id, name, deleted_at)").eq("stage", "ganado").is("deleted_at", null).is("gym.deleted_at", null),
    supabase.from("fin_parties").select("gym_id").not("gym_id", "is", null).is("deleted_at", null),
  ]);
  if (won.error) throw won.error;
  const linked = new Set((parties.data ?? []).map((p) => p.gym_id as string));
  const gyms = new Map<string, string>();
  for (const r of (won.data ?? []) as unknown as { gym: { id: string; name: string } }[]) if (!linked.has(r.gym.id)) gyms.set(r.gym.id, r.gym.name);
  return [...gyms].map(([id, name]) => ({ id, name }));
}

export async function listInvestmentMovements(supabase: Db, investmentId?: string) {
  let q = supabase.from("fin_movements").select(MOV_COLS).is("deleted_at", null).not("investment_id", "is", null)
    .order("occurred_on");
  if (investmentId) q = q.eq("investment_id", investmentId);
  const { data, error } = await q;
  if (error) throw error;
  return toMov(data ?? []);
}

export async function listBudgets(supabase: Db, period: string) {
  const { data, error } = await supabase.from("fin_budgets").select("category_id, amount_ars").eq("period", period).is("deleted_at", null);
  if (error) throw error;
  return num(data ?? [], ["amount_ars"]) as { category_id: string; amount_ars: number }[];
}
