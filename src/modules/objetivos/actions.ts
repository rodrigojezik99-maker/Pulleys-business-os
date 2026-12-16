"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import { GOAL_STATUSES, HORIZONS } from "./calc";

export type FormState = { error?: string; ok?: boolean };

const done = () => revalidatePath("/objetivos");
const optNum = z.preprocess((v) => (v === "" || v == null ? null : Number(String(v).replace(",", "."))),
  z.number({ error: "Tiene que ser un número" }).finite().nullable());
const optText = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(max).nullable());

const GoalInput = z.object({
  title: z.string().trim().min(1, "Poné un título").max(200, "El título es muy largo"),
  horizon: z.enum(HORIZONS),
  due_date: z.iso.date("Poné una fecha"),
  parent_id: z.preprocess((v) => (v ? v : null), z.uuid().nullable()),
  target: optNum.refine((n) => n == null || n > 0, "La meta tiene que ser mayor a 0"),
  current: optNum,
  unit: optText(40),
  notes: optText(5000),
  area: optText(40),
  area_color: z.preprocess((v) => (v ? v : null), z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable()),
});

function parse(formData: FormData) {
  const parsed = GoalInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisá los datos." } as const;
  const { current, area, area_color, ...rest } = parsed.data;
  return { data: { ...rest, current: current ?? 0, area, area_color: area ? area_color : null } } as const;
}

function dbError(message: string) {
  if (message.includes("mayor plazo")) return "Solo se puede enlazar a un objetivo de mayor plazo.";
  return "No se pudo guardar.";
}

export async function saveGoal(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const p = parse(formData);
  if ("error" in p) return { error: p.error };
  const { supabase } = await requireMember();
  const { error } = id
    ? await supabase.from("goals").update(p.data).eq("id", z.uuid().parse(id))
    : await supabase.from("goals").insert(p.data);
  if (error) return { error: dbError(error.message) };
  // Si cambió el horizonte, se sueltan los que ya no pueden aportarle (mismo plazo o mayor).
  if (id) {
    const notAllowed = HORIZONS.slice(0, HORIZONS.indexOf(p.data.horizon) + 1);
    await supabase.from("goals").update({ parent_id: null }).eq("parent_id", id).in("horizon", notAllowed);
  }
  done();
  return { ok: true };
}

export async function updateProgress(id: string, current: string) {
  const n = optNum.parse(current) ?? 0;
  const { supabase } = await requireMember();
  const { error } = await supabase.from("goals").update({ current: n }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo guardar.");
  done();
}

export async function setGoalStatus(id: string, status: string) {
  const s = z.enum(GOAL_STATUSES).parse(status);
  const { supabase } = await requireMember();
  const { error } = await supabase.from("goals")
    .update({ status: s, closed_at: s === "en_curso" ? null : new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo guardar.");
  done();
}

export async function trashGoal(id: string) {
  const { supabase } = await requireMember();
  const gid = z.uuid().parse(id);
  const { error } = await supabase.from("goals").update({ deleted_at: new Date().toISOString() }).eq("id", gid);
  if (error) throw new Error("No se pudo eliminar.");
  // Los que le aportaban quedan sueltos.
  await supabase.from("goals").update({ parent_id: null }).eq("parent_id", gid);
  done();
}
