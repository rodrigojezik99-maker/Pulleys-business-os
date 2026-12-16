"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/types";

const emptyToNull = (v: unknown) => (v === "" ? null : v);

const CreateTask = z.object({
  title: z.string().trim().min(1, "Poné un título").max(200),
  description: z.preprocess(emptyToNull, z.string().max(10000).nullable()),
  priority: z.enum(TASK_PRIORITIES).default("media"),
  assignee_id: z.preprocess(emptyToNull, z.uuid().nullable()),
  due_date: z.preprocess(emptyToNull, z.iso.date().nullable()),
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
