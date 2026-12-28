"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import { todayISO } from "@/lib/dates";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/types";

const emptyToNull = (v: unknown) => (v === "" ? null : v);
// Al crear, un campo que el formulario no manda (undefined) cuenta igual que uno vacío.
// (No vale para UpdateTask: ahí undefined significa "no tocar".)
const missingToNull = (v: unknown) => (v === "" || v === undefined ? null : v);

const CreateTask = z.object({
  title: z.string().trim().min(1, "Poné un título").max(200),
  description: z.preprocess(missingToNull, z.string().max(10000).nullable()),
  priority: z.enum(TASK_PRIORITIES).default("media"),
  assignee_id: z.preprocess(missingToNull, z.uuid().nullable()),
  due_date: z.preprocess(missingToNull, z.iso.date().nullable()),
});

export type FormState = { error?: string; ok?: boolean };

export async function createTask(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const parsed = CreateTask.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const { error } = await supabase.from("tasks").insert(parsed.data);
  if (error) return { error: "No se pudo crear la tarea." };
  revalidatePath("/", "layout");
  return { ok: true };
}

const UpdateTask = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1, "Poné un título").max(200).optional(),
  description: z.preprocess(emptyToNull, z.string().max(10000).nullable()).optional(),
  area_id: z.preprocess(emptyToNull, z.uuid().nullable()).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assignee_id: z.preprocess(emptyToNull, z.uuid().nullable()).optional(),
  due_date: z.preprocess(emptyToNull, z.iso.date().nullable()).optional(),
});

export async function updateTask(input: z.input<typeof UpdateTask>) {
  const { supabase } = await requireMember();
  const { id, ...patch } = UpdateTask.parse(input);
  const { error } = await supabase.from("tasks").update(patch).eq("id", id);
  if (error) throw new Error("No se pudo actualizar la tarea.");
  revalidatePath("/", "layout");
}

/** Borrado lógico: la tarea queda 30 días en la papelera. */
export async function trashTask(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("tasks").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar la tarea.");
  revalidatePath("/", "layout");
}

/** Guarda la ficha completa de una tarea (formulario de /tareas/[id]). */
export async function saveTaskDetails(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = UpdateTask.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const { supabase } = await requireMember();
  const { id, ...patch } = parsed.data;
  const { error } = await supabase.from("tasks").update(patch).eq("id", id);
  if (error) return { error: "No se pudo guardar la tarea." };
  revalidatePath("/", "layout");
  return { ok: true };
}

const NewComment = z.object({
  task_id: z.uuid(),
  body: z.string().trim().min(1, "Escribí algo").max(10000),
});

export async function addTaskComment(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = NewComment.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const { supabase } = await requireMember();
  const { error } = await supabase.from("comments")
    .insert({ entity_type: "task", entity_id: parsed.data.task_id, body: parsed.data.body });
  if (error) return { error: "No se pudo guardar el comentario." };
  revalidatePath(`/tareas/${parsed.data.task_id}`);
  return { ok: true };
}

export async function trashComment(id: string, taskId: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("comments").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo borrar el comentario.");
  revalidatePath(`/tareas/${z.uuid().parse(taskId)}`);
}

/** Alta rápida desde el botón Crear: queda para hoy y a nombre de quien la escribe. */
export async function quickAddTask(title: string): Promise<{ error?: string }> {
  const { supabase, userId } = await requireMember();
  const parsed = CreateTask.shape.title.safeParse(title);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { error } = await supabase.from("tasks").insert({ title: parsed.data, assignee_id: userId, due_date: todayISO() });
  if (error) return { error: "No se pudo crear la tarea." };
  revalidatePath("/", "layout");
  return {};
}
