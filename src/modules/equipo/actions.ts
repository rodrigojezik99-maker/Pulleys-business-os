"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import { PROCESS_STATUSES } from "./constants";

export type FormState = { error?: string; ok?: boolean };

const opt = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable());
const optUuid = z.preprocess((v) => (v === "" ? null : v), z.uuid().nullable());
const fail = (e: z.ZodError) => ({ error: e.issues[0]?.message ?? "Datos inválidos" });

// ---------------------------------------------------------------- Perfiles
const ProfileInput = z.object({
  id: z.uuid(),
  full_name: z.string().trim().min(1, "Poné el nombre").max(120),
  short_name: opt(40),
  title: opt(120),
  phone: opt(40),
  responsibilities: opt(4000),
});

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const parsed = ProfileInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const { id, ...patch } = parsed.data;
  const { error } = await supabase.from("profiles").update(patch).eq("id", id);
  if (error) return { error: "No se pudo guardar el perfil." };
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------- Áreas
const AreaInput = z.object({
  id: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  name: z.string().trim().min(1, "Poné un nombre").max(80),
  description: opt(2000),
  lead_id: optUuid,
});

export async function saveArea(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const parsed = AreaInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const { id, ...data } = parsed.data;
  const { error } = id
    ? await supabase.from("org_areas").update(data).eq("id", id)
    : await supabase.from("org_areas").insert(data);
  if (error) return { error: "No se pudo guardar el área." };
  revalidatePath("/equipo", "layout");
  return { ok: true };
}

export async function trashArea(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("org_areas").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar el área.");
  revalidatePath("/equipo", "layout");
}

// ---------------------------------------------------------------- Procesos
const ProcessInput = z.object({
  id: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  title: z.string().trim().min(1, "Poné un título").max(160),
  summary: opt(500),
  body: z.string().max(50000).default(""),
  status: z.enum(PROCESS_STATUSES),
  area_id: optUuid,
  owner_id: optUuid,
  reviewed_at: z.preprocess((v) => (v === "" ? null : v), z.iso.date().nullable()),
});

export async function saveProcess(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const parsed = ProcessInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error);
  const { id, ...data } = parsed.data;
  if (id) {
    const { error } = await supabase.from("processes").update(data).eq("id", id);
    if (error) return { error: "No se pudo guardar el proceso." };
    revalidatePath("/equipo/procesos", "layout");
    return { ok: true };
  }
  const { data: row, error } = await supabase.from("processes").insert(data).select("id").single();
  if (error) return { error: "No se pudo crear el proceso." };
  revalidatePath("/equipo/procesos", "layout");
  redirect(`/equipo/procesos/${row.id}`);
}

export async function trashProcess(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("processes").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar el proceso.");
  revalidatePath("/equipo/procesos", "layout");
  redirect("/equipo/procesos");
}
