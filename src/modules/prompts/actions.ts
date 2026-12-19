"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import { PROMPT_CATEGORIES } from "./constants";

export type FormState = { error?: string; ok?: boolean };

const done = () => revalidatePath("/equipo/procesos");
const optText = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(max, "Es muy largo").nullable());

const PromptInput = z.object({
  title: z.string().trim().min(1, "Poné un título corto").max(200, "El título es muy largo"),
  body: z.string().trim().min(1, "Pegá el prompt").max(20000, "El prompt es muy largo"),
  use_case: optText(2000),
  category: z.enum(PROMPT_CATEGORIES),
  tool: optText(60),
});

export async function savePrompt(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = PromptInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisá los datos." };
  const { supabase } = await requireMember();
  const { error } = id
    ? await supabase.from("prompts").update(parsed.data).eq("id", z.uuid().parse(id))
    : await supabase.from("prompts").insert(parsed.data);
  if (error) return { error: "No se pudo guardar." };
  done();
  return { ok: true };
}

export async function trashPrompt(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("prompts").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar.");
  done();
}
