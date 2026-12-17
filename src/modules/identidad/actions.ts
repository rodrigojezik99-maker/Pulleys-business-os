"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: boolean };

const done = () => revalidatePath("/identidad");
const optText = (max: number, msg: string) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(max, msg).nullable());

export async function saveVision(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = optText(2000, "La visión es muy larga (máximo 2000 caracteres)").safeParse(formData.get("vision"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { supabase } = await requireMember();
  const { error } = await supabase.from("org_identity").upsert({ singleton: true, vision: parsed.data }, { onConflict: "singleton" });
  if (error) return { error: "No se pudo guardar." };
  done();
  return { ok: true };
}

const NicheInput = z.object({
  name: z.string().trim().min(1, "Poné el nombre del nicho").max(120, "El nombre es muy largo"),
  specific_niche: optText(1000, "El nicho específico es muy largo"),
  ideal_client: optText(2000, "El cliente ideal es muy largo"),
  offer: optText(2000, "La oferta es muy larga"),
});

export async function saveNiche(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = NicheInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisá los datos." };
  const { supabase } = await requireMember();
  let error;
  if (id) {
    ({ error } = await supabase.from("identity_niches").update(parsed.data).eq("id", z.uuid().parse(id)));
  } else {
    // Va al final de la lista.
    const { data: last } = await supabase.from("identity_niches").select("sort_order").is("deleted_at", null)
      .order("sort_order", { ascending: false }).limit(1).maybeSingle();
    ({ error } = await supabase.from("identity_niches").insert({ ...parsed.data, sort_order: (last?.sort_order ?? 0) + 1 }));
  }
  if (error) return { error: "No se pudo guardar." };
  done();
  return { ok: true };
}

export async function trashNiche(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("identity_niches").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar.");
  done();
}
