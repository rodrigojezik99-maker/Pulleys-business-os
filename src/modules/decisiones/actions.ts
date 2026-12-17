"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import { DECISION_STATUSES } from "./constants";

export type FormState = { error?: string; ok?: boolean };

const done = () => revalidatePath("/decisiones");
const optText = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(max, "Es muy largo").nullable());

const DecisionInput = z.object({
  title: z.string().trim().min(1, "Poné de qué se trata").max(200, "El título es muy largo"),
  details: optText(5000),
  status: z.enum(["abierta", "pendiente"]).optional(),
  owner_id: z.preprocess((v) => (v ? v : null), z.uuid().nullable()),
  due_date: z.preprocess((v) => (v ? v : null), z.iso.date().nullable()),
});

export async function saveDecision(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = DecisionInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisá los datos." };
  const { supabase } = await requireMember();
  // Una decisión cerrada se edita sin tocar su estado (el formulario no manda "status").
  const { status, ...rest } = parsed.data;
  const { error } = id
    ? await supabase.from("decisions").update(status ? { ...rest, status } : rest).eq("id", z.uuid().parse(id))
    : await supabase.from("decisions").insert({ ...rest, status: status ?? "abierta" });
  if (error) return { error: "No se pudo guardar." };
  done();
  return { ok: true };
}

/** Cambia el estado. Al decidir se guarda qué se decidió. */
export async function setDecisionStatus(id: string, status: string, resolution?: string) {
  const s = z.enum(DECISION_STATUSES).parse(status);
  const closed = s === "decidida" || s === "descartada";
  const res = optText(5000).parse(resolution ?? "");
  const { supabase } = await requireMember();
  const { error } = await supabase.from("decisions").update({
    status: s,
    decided_at: closed ? new Date().toISOString() : null,
    ...(closed ? { resolution: res } : {}),
  }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo guardar.");
  done();
}

export async function trashDecision(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("decisions").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar.");
  done();
}
