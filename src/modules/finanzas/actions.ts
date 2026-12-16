"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import {
  ACCOUNT_KINDS, COST_BEHAVIORS, CURRENCIES, DIRECTIONS, FIXED_DIRECTION, MOVEMENT_TYPES, PARTY_KINDS, PAYMENT_METHODS,
} from "./constants";

export type FormState = { error?: string; ok?: boolean };

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const optText = (max: number) => z.preprocess(blank, z.string().trim().max(max).nullable());
const optUuid = z.preprocess(blank, z.uuid().nullable());
const optDate = z.preprocess(blank, z.iso.date().nullable());
// Acepta "1.234,56" o "1234.56".
const parseNumber = (v: unknown) => {
  if (typeof v !== "string") return v;
  const s = v.trim().replace(/\s/g, "");
  return s.includes(",") ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(s);
};
const money = z.preprocess(parseNumber, z.number({ error: "Importe inválido" }).finite().positive("El importe tiene que ser mayor a 0"));
const optMoney = z.preprocess(blank, money.nullable());
const fail = (e: z.ZodError) => ({ error: e.issues[0]?.message ?? "Datos inválidos" });
const done = (paths: string[] = []) => { revalidatePath("/finanzas", "layout"); for (const p of paths) revalidatePath(p); };

// ---------------------------------------------------------------- Movimientos
const MovementInput = z.object({
  id: z.preprocess(blank, z.uuid().nullable()),
  type: z.enum(MOVEMENT_TYPES),
  direction: z.preprocess(blank, z.enum(DIRECTIONS).nullable()),
  occurred_on: z.iso.date({ error: "Poné la fecha" }),
  period: z.string().regex(/^\d{4}-\d{2}$/, "Elegí el período (mes)"),
  description: z.string().trim().min(1, "Poné una descripción").max(300),
  category_id: optUuid,
  amount: money,
  currency: z.enum(CURRENCIES),
  fx_rate: optMoney,
  account_id: optUuid,
  payment_method: z.preprocess(blank, z.enum(PAYMENT_METHODS).nullable()),
  party_id: optUuid,
  investment_id: optUuid,
  settled: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  paid_on: optDate,
  due_date: optDate,
  receipt_path: optText(300),
  receipt_name: optText(255),
  notes: optText(2000),
}).superRefine((m, ctx) => {
  if (m.currency === "USD" && !m.fx_rate) ctx.addIssue({ code: "custom", message: "Para USD cargá el tipo de cambio a pesos", path: ["fx_rate"] });
  if (m.settled && !m.account_id) ctx.addIssue({ code: "custom", message: "Elegí la cuenta por donde se movió la plata", path: ["account_id"] });
  if (m.settled && !m.paid_on) ctx.addIssue({ code: "custom", message: "Poné la fecha de pago o cobro", path: ["paid_on"] });
  if (!FIXED_DIRECTION[m.type] && !m.direction) ctx.addIssue({ code: "custom", message: "Indicá si es entrada o salida", path: ["direction"] });
});

export async function saveMovement(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = MovementInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const { id, settled, period, ...m } = parsed.data;
  const direction = FIXED_DIRECTION[m.type] ?? m.direction!;
  const row = {
    ...m,
    direction,
    period: `${period}-01`,
    status: settled ? (direction === "entrada" ? "cobrado" : "pagado") : "pendiente",
    paid_on: settled ? m.paid_on : null,
    fx_rate: m.currency === "USD" ? m.fx_rate : null,
  };
  const { supabase } = await requireMember();
  if (id) {
    const { error } = await supabase.from("fin_movements").update(row).eq("id", id);
    if (error) return { error: dbError(error.message) };
    done([`/finanzas/movimientos/${id}`]);
    return { ok: true };
  }
  const { error } = await supabase.from("fin_movements").insert(row);
  if (error) return { error: dbError(error.message) };
  done();
  redirect("/finanzas/movimientos");
}

function dbError(msg: string) {
  if (msg.includes("no coincide con la de la cuenta")) return "La moneda tiene que ser la misma que la de la cuenta.";
  return "No se pudo guardar el movimiento.";
}

/** Marca un pendiente como pagado/cobrado hoy (o en la fecha dada) en una cuenta. */
export async function settleMovement(input: { id: string; account_id: string; paid_on: string }) {
  const v = z.object({ id: z.uuid(), account_id: z.uuid(), paid_on: z.iso.date() }).parse(input);
  const { supabase } = await requireMember();
  const { data: mov, error: e1 } = await supabase.from("fin_movements").select("direction").eq("id", v.id).single();
  if (e1) throw new Error("No se encontró el movimiento.");
  const { error } = await supabase.from("fin_movements")
    .update({ status: mov.direction === "entrada" ? "cobrado" : "pagado", paid_on: v.paid_on, account_id: v.account_id }).eq("id", v.id);
  if (error) throw new Error(dbError(error.message));
  done();
}

export async function trashMovement(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("fin_movements").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar el movimiento.");
  done();
  redirect("/finanzas/movimientos");
}

// ---------------------------------------------------------------- Transferencias
const TransferInput = z.object({
  occurred_on: z.iso.date(),
  from_account_id: z.uuid({ error: "Elegí la cuenta de origen" }),
  to_account_id: z.uuid({ error: "Elegí la cuenta de destino" }),
  amount_from: money,
  amount_to: optMoney,
  description: optText(300),
}).refine((t) => t.from_account_id !== t.to_account_id, { message: "Origen y destino tienen que ser cuentas distintas" });

export async function saveTransfer(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = TransferInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const t = parsed.data;
  const { supabase } = await requireMember();
  const { data: accs } = await supabase.from("fin_accounts").select("id, currency").in("id", [t.from_account_id, t.to_account_id]);
  const cur = new Map((accs ?? []).map((a) => [a.id as string, a.currency as string]));
  const sameCurrency = cur.get(t.from_account_id) === cur.get(t.to_account_id);
  if (!sameCurrency && !t.amount_to) return { error: "Entre monedas distintas cargá cuánto llegó a la cuenta de destino." };
  const { error } = await supabase.from("fin_transfers").insert({ ...t, amount_to: sameCurrency ? t.amount_from : t.amount_to });
  if (error) return { error: "No se pudo guardar la transferencia." };
  done();
  return { ok: true };
}

export async function trashTransfer(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("fin_transfers").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar la transferencia.");
  done();
}

// ---------------------------------------------------------------- Configuración
const AccountInput = z.object({
  id: z.preprocess(blank, z.uuid().nullable()),
  name: z.string().trim().min(1, "Poné un nombre").max(80),
  kind: z.enum(ACCOUNT_KINDS),
  currency: z.enum(CURRENCIES),
  opening_balance: z.preprocess((v) => (blank(v) === null ? "0" : v), z.preprocess(parseNumber, z.number().finite())),
  opening_date: z.iso.date(),
  notes: optText(1000),
});

export async function saveAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = AccountInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const { id, ...a } = parsed.data;
  const { supabase } = await requireMember();
  const { error } = id ? await supabase.from("fin_accounts").update(a).eq("id", id) : await supabase.from("fin_accounts").insert(a);
  if (error) return { error: error.message.includes("no coincide") ? "Hay movimientos en otra moneda en esta cuenta." : "No se pudo guardar la cuenta." };
  done();
  return { ok: true };
}

const CategoryInput = z.object({
  name: z.string().trim().min(1, "Poné un nombre").max(80),
  type: z.enum(MOVEMENT_TYPES),
  cost_behavior: z.preprocess(blank, z.enum(COST_BEHAVIORS).nullable()),
});

export async function saveCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = CategoryInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const c = parsed.data;
  const behavior = c.type === "costo_directo" || c.type === "gasto_operativo" ? c.cost_behavior ?? (c.type === "costo_directo" ? "variable" : "fijo") : null;
  const { supabase } = await requireMember();
  const { error } = await supabase.from("fin_categories").insert({ ...c, cost_behavior: behavior });
  if (error) return { error: error.code === "23505" ? "Ya existe esa categoría." : "No se pudo crear la categoría." };
  done();
  return { ok: true };
}

export async function updateCategory(input: { id: string; cost_behavior?: string | null; is_active?: boolean }) {
  const v = z.object({ id: z.uuid(), cost_behavior: z.enum(COST_BEHAVIORS).nullable().optional(), is_active: z.boolean().optional() }).parse(input);
  const { supabase } = await requireMember();
  const { id, ...patch } = v;
  const { error } = await supabase.from("fin_categories").update(patch).eq("id", id);
  if (error) throw new Error("No se pudo actualizar la categoría.");
  done();
}

const PartyInput = z.object({
  name: z.string().trim().min(1, "Poné un nombre").max(160),
  kind: z.enum(PARTY_KINDS),
  tax_id: optText(20),
  gym_id: optUuid,
  notes: optText(1000),
});

export async function saveParty(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = PartyInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const { supabase } = await requireMember();
  const { error } = await supabase.from("fin_parties").insert(parsed.data);
  if (error) return { error: error.code === "23505" ? "Ese gimnasio ya es cliente." : "No se pudo guardar." };
  done();
  return { ok: true };
}

export async function createPartyFromGym(gymId: string) {
  const id = z.uuid().parse(gymId);
  const { supabase } = await requireMember();
  const { data: gym, error: e1 } = await supabase.from("crm_gyms").select("name").eq("id", id).single();
  if (e1) throw new Error("No se encontró el gimnasio.");
  const { error } = await supabase.from("fin_parties").insert({ name: gym.name, kind: "cliente", gym_id: id });
  if (error) throw new Error("No se pudo crear el cliente.");
  done();
}

// ---------------------------------------------------------------- Inversiones
const pct = z.preprocess((v) => {
  if (blank(v) === null) return null;
  return Number(String(v).replace(",", "."));
}, z.number().finite().gt(-100).lt(1000).nullable());

const InvestmentInput = z.object({
  id: z.preprocess(blank, z.uuid().nullable()),
  name: z.string().trim().min(1, "Poné un nombre").max(120),
  started_on: z.iso.date({ error: "Poné la fecha de inicio" }),
  description: optText(2000),
  discount_rate: pct,
  residual_value: z.preprocess(blank, z.preprocess(parseNumber, z.number().finite().min(0)).nullable()),
  residual_on: optDate,
  status: z.enum(["activa", "cerrada"]),
});

export async function saveInvestment(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = InvestmentInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const { id, ...inv } = parsed.data;
  const { supabase } = await requireMember();
  if (id) {
    const { error } = await supabase.from("fin_investments").update(inv).eq("id", id);
    if (error) return { error: "No se pudo guardar la inversión." };
    done([`/finanzas/inversiones/${id}`]);
    return { ok: true };
  }
  const { data, error } = await supabase.from("fin_investments").insert(inv).select("id").single();
  if (error) return { error: "No se pudo crear la inversión." };
  done();
  redirect(`/finanzas/inversiones/${data.id}`);
}

export async function trashInvestment(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("fin_investments").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar la inversión.");
  done();
  redirect("/finanzas/inversiones");
}

// ---------------------------------------------------------------- Presupuesto
const periodSchema = z.string().regex(/^\d{4}-\d{2}-01$/);

/** Guarda el presupuesto de un mes: campos "b_<categoría>"; vacío = sin presupuesto. */
export async function saveBudget(_prev: FormState, formData: FormData): Promise<FormState> {
  const period = periodSchema.safeParse(formData.get("period"));
  if (!period.success) return { error: "Período inválido" };
  const upserts: { period: string; category_id: string; amount_ars: number }[] = [];
  const clears: string[] = [];
  for (const [k, v] of formData.entries()) {
    if (!k.startsWith("b_")) continue;
    const category_id = z.uuid().safeParse(k.slice(2));
    if (!category_id.success) continue;
    if (typeof v !== "string" || v.trim() === "") { clears.push(category_id.data); continue; }
    const n = parseNumber(v);
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return { error: `Importe inválido: ${v}` };
    upserts.push({ period: period.data, category_id: category_id.data, amount_ars: n });
  }
  const { supabase } = await requireMember();
  if (upserts.length) {
    const { error } = await supabase.from("fin_budgets").upsert(upserts, { onConflict: "period,category_id" });
    if (error) return { error: "No se pudo guardar el presupuesto." };
  }
  if (clears.length) {
    const { error } = await supabase.from("fin_budgets").delete().eq("period", period.data).in("category_id", clears);
    if (error) return { error: "No se pudo guardar el presupuesto." };
  }
  done();
  return { ok: true };
}

export async function copyBudgetFromPrevious(period: string, previous: string) {
  const to = periodSchema.parse(period), from = periodSchema.parse(previous);
  const { supabase } = await requireMember();
  const { data, error } = await supabase.from("fin_budgets").select("category_id, amount_ars").eq("period", from).is("deleted_at", null);
  if (error) throw new Error("No se pudo leer el presupuesto anterior.");
  if (data?.length) {
    const { error: e2 } = await supabase.from("fin_budgets")
      .upsert(data.map((b) => ({ period: to, category_id: b.category_id, amount_ars: b.amount_ars })), { onConflict: "period,category_id" });
    if (e2) throw new Error("No se pudo copiar el presupuesto.");
  }
  done();
}
