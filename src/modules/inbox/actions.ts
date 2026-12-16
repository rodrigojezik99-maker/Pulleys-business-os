"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: boolean };

const Body = z.string().trim().min(1, "Escribí algo").max(5000, "Es muy largo (máximo 5000 caracteres)");
const done = () => revalidatePath("/", "layout");

export async function addInboxItem(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = Body.safeParse(formData.get("body"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { supabase } = await requireMember();
  const { error } = await supabase.from("inbox_items").insert({ body: parsed.data });
  if (error) return { error: "No se pudo guardar." };
  done();
  return { ok: true };
}

export async function editInboxItem(id: string, body: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("inbox_items").update({ body: Body.parse(body) }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo guardar.");
  done();
}

/** Archivar (true) o devolver al inbox (false). */
export async function archiveInboxItem(id: string, archived: boolean) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("inbox_items").update({ status: archived ? "archivada" : "nueva" })
    .eq("id", z.uuid().parse(id)).neq("status", "convertida");
  if (error) throw new Error("No se pudo guardar.");
  done();
}

export async function trashInboxItem(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("inbox_items").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar.");
  done();
}

/** La primera línea es el título; el texto completo queda como descripción. */
function split(body: string, max: number) {
  const first = body.split("\n").find((l) => l.trim())?.trim() ?? body.trim();
  const title = first.length > max ? `${first.slice(0, max - 1)}…` : first;
  return { title, rest: body.trim() === first ? null : body.trim() };
}

/** Convierte una nota en tarea o proceso y devuelve a dónde ir para completarlo. */
export async function convertInboxItem(id: string, to: "task" | "process"): Promise<string> {
  const { supabase } = await requireMember();
  const { data: item, error } = await supabase.from("inbox_items").select("id, body, status")
    .eq("id", z.uuid().parse(id)).is("deleted_at", null).maybeSingle();
  if (error || !item) throw new Error("No se encontró la nota.");
  if (item.status === "convertida") throw new Error("Esa nota ya se convirtió.");

  let newId: string;
  if (to === "task") {
    const { title, rest } = split(item.body, 200);
    const { data, error: e } = await supabase.from("tasks")
      .insert({ title, description: rest, entity_type: "inbox_items", entity_id: item.id }).select("id").single();
    if (e) throw new Error("No se pudo crear la tarea.");
    newId = data.id;
  } else {
    const { title } = split(item.body, 160);
    const { data, error: e } = await supabase.from("processes").insert({ title, body: item.body.trim() }).select("id").single();
    if (e) throw new Error("No se pudo crear el proceso.");
    newId = data.id;
  }
  const { error: e2 } = await supabase.from("inbox_items")
    .update({ status: "convertida", converted_type: to, converted_id: newId }).eq("id", item.id);
  if (e2) throw new Error("Se creó, pero no se pudo marcar la nota.");
  done();
  return to === "task" ? `/tareas/${newId}` : `/equipo/procesos/${newId}`;
}
