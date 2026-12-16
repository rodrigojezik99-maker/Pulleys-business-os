"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: boolean };

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
// Acepta "1.234,56", "1234,56" o "1234.56".
const parseNumber = (v: unknown) => {
  if (typeof v !== "string") return v;
  const s = v.trim().replace(/\s|\$/g, "");
  if (s === "") return 0;
  return s.includes(",") ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(s);
};
const amount = z.preprocess(parseNumber, z.number({ error: "Importe inválido" }).finite().min(0, "El importe no puede ser negativo"));
const fail = (e: z.ZodError) => ({ error: e.issues[0]?.message ?? "Datos inválidos" });
const done = () => revalidatePath("/finanzas");
const trash = async (table: string, id: string) => {
  const { supabase } = await requireMember();
  const { error } = await supabase.from(table).update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar.");
  done();
};

// ---------------------------------------------------------------- Gimnasios (abono y costo mensual)
const GymInput = z.object({
  name: z.string().trim().min(1, "Poné el nombre del gimnasio").max(160),
  monthly_fee: amount,
  monthly_cost: amount,
  gym_id: z.preprocess(blank, z.uuid().nullable()),
});

export async function addGym(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = GymInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const { supabase } = await requireMember();
  const { error } = await supabase.from("fin_parties").insert({ ...parsed.data, kind: "cliente" });
  if (error) return { error: error.code === "23505" ? "Ese gimnasio ya está cargado." : "No se pudo guardar." };
  done();
  return { ok: true };
}

export async function updateGym(input: { id: string; monthly_fee?: string; monthly_cost?: string; is_active?: boolean }) {
  const v = z.object({ id: z.uuid(), monthly_fee: amount.optional(), monthly_cost: amount.optional(), is_active: z.boolean().optional() }).parse(input);
  const { id, ...patch } = v;
  const { supabase } = await requireMember();
  const { error } = await supabase.from("fin_parties").update(patch).eq("id", id);
  if (error) throw new Error("No se pudo guardar.");
  done();
}

export async function removeGym(id: string) { await trash("fin_parties", id); }

// ---------------------------------------------------------------- Costos fijos
const FixedInput = z.object({ name: z.string().trim().min(1, "Poné un nombre").max(120), amount });

export async function addFixedCost(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = FixedInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const { supabase } = await requireMember();
  const { error } = await supabase.from("fin_fixed_costs").insert(parsed.data);
  if (error) return { error: "No se pudo guardar." };
  done();
  return { ok: true };
}

export async function updateFixedCost(input: { id: string; amount?: string; is_active?: boolean }) {
  const v = z.object({ id: z.uuid(), amount: amount.optional(), is_active: z.boolean().optional() }).parse(input);
  const { id, ...patch } = v;
  const { supabase } = await requireMember();
  const { error } = await supabase.from("fin_fixed_costs").update(patch).eq("id", id);
  if (error) throw new Error("No se pudo guardar.");
  done();
}

export async function removeFixedCost(id: string) { await trash("fin_fixed_costs", id); }

// ---------------------------------------------------------------- Inversión (aportes)
const ContributionInput = z.object({
  occurred_on: z.iso.date({ error: "Poné la fecha" }),
  description: z.string().trim().min(1, "Poné en qué se invirtió").max(300),
  amount: z.preprocess(parseNumber, z.number({ error: "Importe inválido" }).finite().positive("El importe tiene que ser mayor a 0")),
  currency: z.enum(["ARS", "USD"]),
  fx_rate: z.preprocess((v) => (blank(v) === null ? null : parseNumber(v)), z.number().finite().positive().nullable()),
}).refine((c) => c.currency === "ARS" || c.fx_rate, { message: "Para dólares poné el tipo de cambio", path: ["fx_rate"] });

export async function addContribution(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = ContributionInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const c = parsed.data;
  const { supabase } = await requireMember();
  // La cuenta se elige sola según la moneda (la de pesos o la de dólares que no sea tarjeta).
  const { data: acc } = await supabase.from("fin_accounts").select("id").eq("currency", c.currency)
    .neq("kind", "tarjeta_credito").eq("is_active", true).is("deleted_at", null).order("created_at").limit(1).maybeSingle();
  if (!acc) return { error: `No hay una cuenta en ${c.currency} para registrar el aporte.` };
  const { error } = await supabase.from("fin_movements").insert({
    type: "inversion", direction: "salida", occurred_on: c.occurred_on, period: `${c.occurred_on.slice(0, 7)}-01`,
    description: c.description, amount: c.amount, currency: c.currency, fx_rate: c.currency === "USD" ? c.fx_rate : null,
    status: "pagado", paid_on: c.occurred_on, account_id: acc.id,
  });
  if (error) return { error: "No se pudo guardar el aporte." };
  done();
  return { ok: true };
}

export async function removeContribution(id: string) { await trash("fin_movements", id); }
