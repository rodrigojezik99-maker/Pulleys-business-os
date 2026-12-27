"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import { ACTIVITY_TYPES, CUSTOM_KINDS, STAGES } from "./constants";

const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === "" || v === undefined ? null : v), s.nullable());
const text = (max: number) => opt(z.string().trim().max(max));
const cleanIg = (v: unknown) => (typeof v === "string" ? v.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "") : v);

export type FormState = { error?: string; ok?: boolean };

const GymFields = z.object({
  name: z.string().trim().min(1, "Poné el nombre del gimnasio").max(160),
  city: text(120),
  address: text(240),
  instagram: z.preprocess(cleanIg, text(80)),
  website: text(240),
  estimated_members: opt(z.coerce.number().int().min(0).max(100000)),
  current_system: text(160),
  needs: text(4000),
  source_id: opt(z.uuid()),
  owner_id: opt(z.uuid()),
  entered_on: opt(z.iso.date()),
  notes: text(8000),
});

const ContactFields = z.object({
  contact_name: text(120),
  contact_role: text(80),
  contact_phone: text(40),
  contact_email: opt(z.email("El email no parece válido. Si no lo tenés, dejalo vacío.").max(160)),
  contact_instagram: z.preprocess(cleanIg, text(80)),
});

/** "zona norte, crossfit" → ["zona norte", "crossfit"]: crea las que falten y deja solo esas en el gimnasio. */
async function saveGymTags(supabase: Awaited<ReturnType<typeof requireMember>>["supabase"], gymId: string, raw: unknown) {
  if (typeof raw !== "string") return;
  const names = [...new Set(raw.split(",").map((t) => t.trim().toLowerCase().slice(0, 40)).filter(Boolean))].slice(0, 12);
  if (names.length) await supabase.from("tags").upsert(names.map((name) => ({ name })), { onConflict: "name", ignoreDuplicates: true });
  const { data: tags } = names.length ? await supabase.from("tags").select("id, name").in("name", names) : { data: [] };
  const want = new Set((tags ?? []).map((t) => t.id as string));
  const { data: current } = await supabase.from("entity_tags").select("id, tag_id").eq("entity_type", "crm_gyms").eq("entity_id", gymId);
  const have = new Set((current ?? []).map((c) => c.tag_id as string));
  const drop = (current ?? []).filter((c) => !want.has(c.tag_id)).map((c) => c.id);
  if (drop.length) await supabase.from("entity_tags").delete().in("id", drop);
  const add = [...want].filter((id) => !have.has(id)).map((tag_id) => ({ tag_id, entity_type: "crm_gyms", entity_id: gymId }));
  if (add.length) await supabase.from("entity_tags").insert(add);
}

function dbError(error: { code?: string; message: string }) {
  if (error.code === "23505") return "Ya existe un gimnasio con ese Instagram.";
  return "No se pudo guardar. Probá de nuevo.";
}

/** Alta de gimnasio: gimnasio + contacto principal + oportunidad en la etapa elegida (por defecto Prospecto). */
export async function createProspect(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireMember();
  const raw = Object.fromEntries(formData);
  const gym = GymFields.safeParse(raw);
  const contact = ContactFields.safeParse(raw);
  if (!gym.success) return { error: gym.error.issues[0]?.message };
  if (!contact.success) return { error: contact.error.issues[0]?.message };

  const { entered_on, ...g } = gym.data;
  const { data: created, error } = await supabase.from("crm_gyms")
    .insert({ ...g, owner_id: g.owner_id ?? userId, ...(entered_on ? { entered_on } : {}) })
    .select("id").single();
  if (error || !created) return { error: dbError(error!) };

  const c = contact.data;
  if (c.contact_name) {
    await supabase.from("crm_contacts").insert({
      gym_id: created.id, name: c.contact_name, role: c.contact_role, phone: c.contact_phone,
      email: c.contact_email, instagram: c.contact_instagram, is_primary: true,
    });
  }
  const stage = z.enum(STAGES).exclude(["perdido"]).catch("nuevo").parse(raw.stage);
  const next_follow_up = z.iso.date().nullable().catch(null).parse(raw.next_follow_up || null);
  const next_step = text(300).catch(null).parse(raw.next_step);
  await supabase.from("crm_deals").insert({ gym_id: created.id, owner_id: g.owner_id ?? userId, stage, next_follow_up, next_step });
  await saveGymTags(supabase, created.id, raw.tags);

  revalidatePath("/", "layout");
  redirect(`/crm/gimnasios/${created.id}`);
}

/**
 * Alta solo con el nombre (pedido de Ro): queda a cargo de quien lo carga, en la primera etapa y sin próximo
 * paso, así aparece en Pendientes para completarlo después.
 */
export async function quickAddProspect(name: string): Promise<{ id?: string; error?: string }> {
  const { supabase, userId } = await requireMember();
  const parsed = GymFields.shape.name.safeParse(name);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { data: gym, error } = await supabase.from("crm_gyms")
    .insert({ name: parsed.data, owner_id: userId }).select("id").single();
  if (error) return { error: dbError(error) };
  const { error: dealError } = await supabase.from("crm_deals").insert({ gym_id: gym.id, owner_id: userId, stage: "nuevo" });
  if (dealError) {
    // Sin oportunidad no se vería en Etapas: se descarta para que al reintentar no quede duplicado.
    await supabase.from("crm_gyms").update({ deleted_at: new Date().toISOString() }).eq("id", gym.id);
    return { error: dbError(dealError) };
  }
  revalidatePath("/", "layout");
  return { id: gym.id };
}

export async function updateGym(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const id = z.uuid().parse(formData.get("id"));
  const parsed = GymFields.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { entered_on, ...all } = parsed.data;
  // Solo se actualizan los campos que vinieron en el formulario (necesidad y notas se editan aparte).
  const g = Object.fromEntries(Object.entries(all).filter(([k]) => formData.has(k)));
  const { error } = await supabase.from("crm_gyms").update({ ...g, ...(entered_on ? { entered_on } : {}) }).eq("id", id);
  if (error) return { error: dbError(error) };
  await saveGymTags(supabase, id, formData.get("tags"));
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function trashGym(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("crm_gyms").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo eliminar.");
  revalidatePath("/", "layout");
  redirect("/crm/gimnasios");
}

const NewContact = z.object({
  gym_id: z.uuid(),
  name: z.string().trim().min(1, "Poné el nombre").max(120),
  role: text(80),
  phone: text(40),
  email: opt(z.email("El email no parece válido. Si no lo tenés, dejalo vacío.").max(160)),
  instagram: z.preprocess(cleanIg, text(80)),
});

export async function addContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const parsed = NewContact.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { count } = await supabase.from("crm_contacts").select("id", { count: "exact", head: true })
    .eq("gym_id", parsed.data.gym_id).is("deleted_at", null);
  const { error } = await supabase.from("crm_contacts").insert({ ...parsed.data, is_primary: !count });
  if (error) return { error: "No se pudo guardar el contacto." };
  revalidatePath(`/crm/gimnasios/${parsed.data.gym_id}`);
  return { ok: true };
}

export async function trashContact(id: string, gymId: string) {
  const { supabase } = await requireMember();
  await supabase.from("crm_contacts").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  revalidatePath(`/crm/gimnasios/${gymId}`);
}

const MoveDeal = z.object({
  id: z.uuid(),
  stage: z.enum(STAGES),
  lost_reason_id: opt(z.uuid()).optional(),
  lost_notes: text(2000).optional(),
  sort_order: z.number().optional(),
});

export async function moveDeal(input: z.input<typeof MoveDeal>) {
  const { supabase } = await requireMember();
  const { id, ...patch } = MoveDeal.parse(input);
  if (patch.stage === "perdido" && !patch.lost_reason_id) throw new Error("Indicá el motivo de pérdida.");
  const { error } = await supabase.from("crm_deals").update(patch).eq("id", id);
  if (error) throw new Error("No se pudo mover la oportunidad.");
  revalidatePath("/", "layout");
}

const DealFields = z.object({
  id: z.uuid(),
  owner_id: opt(z.uuid()),
  plan_id: opt(z.uuid()),
  expected_mrr: opt(z.coerce.number().min(0)),
  currency: z.enum(["ARS", "USD"]).default("ARS"),
  expected_close: opt(z.iso.date()),
  next_follow_up: opt(z.iso.date()),
  next_step: text(300),
  title: text(160),
});

export async function updateDeal(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const parsed = DealFields.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { id, ...patch } = parsed.data;
  const { error } = await supabase.from("crm_deals").update(patch).eq("id", id);
  if (error) return { error: "No se pudo guardar la oportunidad." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addDeal(gymId: string) {
  const { supabase, userId } = await requireMember();
  await supabase.from("crm_deals").insert({ gym_id: z.uuid().parse(gymId), owner_id: userId });
  revalidatePath("/", "layout");
}

const NewActivity = z.object({
  gym_id: z.uuid(),
  deal_id: opt(z.uuid()),
  type: z.enum(ACTIVITY_TYPES),
  occurred_at: opt(z.string()),
  summary: z.string().trim().min(1, "Contá qué pasó").max(8000),
  outcome: text(2000),
  next_follow_up: opt(z.iso.date()),
  next_step: text(300),
});

export async function addActivity(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const parsed = NewActivity.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { occurred_at, next_step, ...a } = parsed.data;
  // datetime-local llega sin zona: se interpreta en hora de Buenos Aires (UTC-3).
  const when = occurred_at ? new Date(`${occurred_at}:00-03:00`).toISOString() : undefined;
  const { error } = await supabase.from("crm_activities").insert({ ...a, ...(when ? { occurred_at: when } : {}) });
  if (error) return { error: "No se pudo registrar la interacción." };
  // La fecha la actualiza el trigger de la base; el texto del próximo paso se guarda acá.
  if (next_step && a.deal_id) await supabase.from("crm_deals").update({ next_step }).eq("id", a.deal_id);
  revalidatePath("/", "layout");
  return { ok: true };
}

const NextStep = z.object({
  id: z.uuid(),
  next_step: text(300).optional(),
  next_follow_up: opt(z.iso.date().refine((d) => d >= "2000-01-01" && d < "2100-01-01", "Fecha inválida")).optional(),
});

/** Cambia el próximo paso (texto y/o fecha) desde la lista, sin abrir la ficha. */
export async function setNextStep(input: z.input<typeof NextStep>) {
  const { supabase } = await requireMember();
  const { id, ...patch } = NextStep.parse(input);
  const { error } = await supabase.from("crm_deals").update(patch).eq("id", id);
  if (error) throw new Error("No se pudo guardar el próximo paso.");
  revalidatePath("/", "layout");
}

const GymNotes = z.object({ id: z.uuid(), needs: text(4000), notes: text(8000) });

/** Necesidad e interés + notas del gimnasio, editables desde la ficha sin abrir todos los datos. */
export async function updateGymNotes(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const parsed = GymNotes.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { id, ...patch } = parsed.data;
  const { error } = await supabase.from("crm_gyms").update(patch).eq("id", id);
  if (error) return { error: "No se pudo guardar." };
  revalidatePath(`/crm/gimnasios/${id}`);
  return { ok: true };
}

const PastStage = z.object({ deal_id: z.uuid(), stage: z.enum(STAGES).exclude(["ganado", "perdido"]), date: z.iso.date() });

/**
 * Agrega al historial una etapa por la que el gimnasio pasó pero no se registró a tiempo.
 * Se marca con from_stage = to_stage para distinguirla de un cambio de etapa real.
 */
export async function addPastStage(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireMember();
  const parsed = PastStage.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Elegí la etapa y la fecha." };
  const { deal_id, stage, date } = parsed.data;
  // Mediodía de Buenos Aires; si es hoy, ahora (la base no acepta fechas futuras).
  const at = new Date(Math.min(Date.parse(`${date}T12:00:00-03:00`), Date.now())).toISOString();
  const { error } = await supabase.from("crm_stage_history")
    .insert({ deal_id, from_stage: stage, to_stage: stage, changed_by: userId, changed_at: at });
  if (error) return { error: "No se pudo registrar la etapa." };
  revalidatePath("/", "layout");
  return { ok: true };
}

// --- Edición del historial (pedido de Ro: corregir una fecha mal cargada o borrar una entrada) ---

/** "YYYY-MM-DD" → mediodía de Buenos Aires, sin pasar de ahora (la base no acepta fechas futuras). */
const middayBA = (date: string) => new Date(Math.min(Date.parse(`${date}T12:00:00-03:00`), Date.now())).toISOString();
const PastDate = z.iso.date().refine((d) => d >= "2000-01-01", "Fecha inválida");

export async function updateHistoryEntry(input: { id: string; date: string }) {
  const { supabase } = await requireMember();
  const id = z.uuid().parse(input.id);
  const { error } = await supabase.from("crm_stage_history").update({ changed_at: middayBA(PastDate.parse(input.date)) }).eq("id", id);
  if (error) throw new Error("No se pudo cambiar la fecha.");
  revalidatePath("/", "layout");
}

export async function deleteHistoryEntry(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("crm_stage_history").delete().eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo borrar.");
  revalidatePath("/", "layout");
}

const EditActivity = z.object({
  id: z.uuid(),
  date: PastDate,
  summary: z.string().trim().min(1, "Contá qué pasó").max(8000),
  outcome: text(2000),
});

export async function updateActivity(input: z.input<typeof EditActivity>) {
  const { supabase } = await requireMember();
  const { id, date, ...rest } = EditActivity.parse(input);
  const { error } = await supabase.from("crm_activities").update({ ...rest, occurred_at: middayBA(date) }).eq("id", id);
  if (error) throw new Error("No se pudo guardar.");
  revalidatePath("/", "layout");
}

export async function trashActivity(id: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("crm_activities").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo borrar.");
  revalidatePath("/", "layout");
}

// --- Personalizaciones por gimnasio (pedido de Ro): qué se le cambió (precio, condiciones…) ---

const CustomFields = z.object({
  kind: z.enum(CUSTOM_KINDS),
  detail: z.string().trim().min(1, "Contá qué se cambió").max(2000, "Es muy largo (máximo 2000 caracteres)"),
  effective_on: z.iso.date("Poné la fecha"),
});

export async function addCustomization(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = CustomFields.extend({ gym_id: z.uuid() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisá los datos." };
  const { supabase } = await requireMember();
  const { error } = await supabase.from("crm_gym_customizations").insert(parsed.data);
  if (error) return { error: "No se pudo guardar." };
  revalidatePath(`/crm/gimnasios/${parsed.data.gym_id}`);
  return { ok: true };
}

export async function updateCustomization(input: { id: string; gymId: string; kind: string; detail: string; effective_on: string }) {
  const { id, gymId, ...rest } = input;
  const data = CustomFields.parse(rest);
  const { supabase } = await requireMember();
  const { error } = await supabase.from("crm_gym_customizations").update(data).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo guardar.");
  revalidatePath(`/crm/gimnasios/${z.uuid().parse(gymId)}`);
}

export async function trashCustomization(id: string, gymId: string) {
  const { supabase } = await requireMember();
  const { error } = await supabase.from("crm_gym_customizations").update({ deleted_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  if (error) throw new Error("No se pudo borrar.");
  revalidatePath(`/crm/gimnasios/${z.uuid().parse(gymId)}`);
}
