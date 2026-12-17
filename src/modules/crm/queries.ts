import type { Db } from "@/lib/types";
import type { Activity, Contact, Customization, Deal, Gym, Lookup, Plan, Stage } from "./constants";

export async function getLookups(supabase: Db) {
  const [sources, lostReasons, plans] = await Promise.all([
    supabase.from("crm_lead_sources").select("id, name").eq("is_active", true).order("sort_order"),
    supabase.from("crm_lost_reasons").select("id, name").eq("is_active", true).order("sort_order"),
    supabase.from("pulleys_plans").select("id, name, monthly_price, currency").eq("is_active", true).order("name"),
  ]);
  return {
    sources: (sources.data ?? []) as Lookup[],
    lostReasons: (lostReasons.data ?? []) as Lookup[],
    plans: (plans.data ?? []) as Plan[],
  };
}

export type PipelineCard = Deal & { gym: { id: string; name: string; city: string | null; instagram: string | null; needs: string | null } };

const DEAL_COLS = "id, gym_id, title, stage, owner_id, plan_id, expected_mrr, currency, expected_close, next_follow_up, next_step, last_activity_at, stage_changed_at, won_at, lost_at, lost_reason_id, lost_notes, sort_order, created_at";

export async function listPipeline(supabase: Db, opts: { ownerId?: string; closedSinceISO?: string } = {}) {
  let q = supabase.from("crm_deals")
    .select(`${DEAL_COLS}, gym:crm_gyms!inner(id, name, city, instagram, needs, deleted_at)`)
    .is("deleted_at", null).is("gym.deleted_at", null)
    .order("sort_order").order("created_at", { ascending: false });
  if (opts.ownerId) q = q.eq("owner_id", opts.ownerId);
  // Los cerrados solo se muestran si se cerraron recientemente, para que el tablero no crezca sin fin.
  if (opts.closedSinceISO) {
    q = q.or(`stage.not.in.(ganado,perdido),stage_changed_at.gte.${opts.closedSinceISO}`);
  }
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as PipelineCard[];
}

export type GymRow = Gym & { deals: Pick<Deal, "id" | "stage" | "next_follow_up" | "next_step" | "last_activity_at" | "expected_mrr" | "currency">[]; contacts: Pick<Contact, "name" | "phone" | "email" | "is_primary">[] };

export async function listGyms(
  supabase: Db,
  f: { q?: string; ownerId?: string; sourceId?: string } = {},
) {
  let q = supabase.from("crm_gyms")
    .select("*, deals:crm_deals(id, stage, next_follow_up, next_step, last_activity_at, expected_mrr, currency, deleted_at), contacts:crm_contacts(name, phone, email, is_primary, deleted_at)")
    .is("deleted_at", null)
    .order("entered_on", { ascending: false }).order("created_at", { ascending: false })
    .limit(500);
  if (f.q) q = q.or(`name.ilike.%${f.q.replace(/[%,()]/g, "")}%,city.ilike.%${f.q.replace(/[%,()]/g, "")}%,instagram.ilike.%${f.q.replace(/[%,()]/g, "")}%`);
  if (f.ownerId) q = q.eq("owner_id", f.ownerId);
  if (f.sourceId) q = q.eq("source_id", f.sourceId);
  const { data, error } = await q;
  if (error) throw error;
  type Raw = Omit<GymRow, "deals" | "contacts"> & {
    deals: (GymRow["deals"][number] & { deleted_at: string | null })[];
    contacts: (GymRow["contacts"][number] & { deleted_at: string | null })[];
  };
  return ((data ?? []) as unknown as Raw[]).map((g) => ({
    ...g,
    deals: g.deals.filter((d) => !d.deleted_at),
    contacts: g.contacts.filter((c) => !c.deleted_at),
  })) as GymRow[];
}

export async function getGym(supabase: Db, id: string) {
  const [gym, contacts, deals, activities, customizations] = await Promise.all([
    supabase.from("crm_gyms").select("*").eq("id", id).is("deleted_at", null).maybeSingle(),
    supabase.from("crm_contacts").select("*").eq("gym_id", id).is("deleted_at", null).order("is_primary", { ascending: false }),
    supabase.from("crm_deals").select(DEAL_COLS).eq("gym_id", id).is("deleted_at", null).order("created_at", { ascending: false }),
    supabase.from("crm_activities").select("id, gym_id, deal_id, type, occurred_at, summary, outcome, next_follow_up, created_by")
      .eq("gym_id", id).is("deleted_at", null).order("occurred_at", { ascending: false }),
    supabase.from("crm_gym_customizations").select("id, gym_id, kind, detail, effective_on, created_by")
      .eq("gym_id", id).is("deleted_at", null).order("effective_on", { ascending: false }).order("created_at", { ascending: false }),
  ]);
  if (!gym.data) return null;
  const dealIds = (deals.data ?? []).map((d) => d.id);
  const history = dealIds.length
    ? await supabase.from("crm_stage_history").select("id, deal_id, from_stage, to_stage, changed_by, changed_at").in("deal_id", dealIds).order("changed_at", { ascending: false })
    : { data: [] };
  return {
    gym: gym.data as Gym,
    contacts: (contacts.data ?? []) as Contact[],
    deals: (deals.data ?? []) as Deal[],
    activities: (activities.data ?? []) as Activity[],
    customizations: (customizations.data ?? []) as Customization[],
    history: (history.data ?? []) as { id: string; deal_id: string; from_stage: Stage | null; to_stage: Stage; changed_by: string | null; changed_at: string }[],
  };
}

/** Datos crudos para métricas; el cálculo se hace en metrics.ts. */
export async function getMetricsData(supabase: Db) {
  const [deals, history, gyms, activities] = await Promise.all([
    supabase.from("crm_deals").select("id, stage, owner_id, expected_mrr, currency, created_at, won_at, lost_at, lost_reason_id, last_activity_at, next_follow_up, gym:crm_gyms!inner(source_id, deleted_at)")
      .is("deleted_at", null).is("gym.deleted_at", null),
    supabase.from("crm_stage_history").select("deal_id, to_stage, changed_at"),
    supabase.from("crm_gyms").select("id, entered_on, source_id").is("deleted_at", null),
    supabase.from("crm_activities").select("type, occurred_at, created_by").is("deleted_at", null),
  ]);
  return {
    deals: (deals.data ?? []) as unknown as (Pick<Deal, "id" | "stage" | "owner_id" | "expected_mrr" | "currency" | "created_at" | "won_at" | "lost_at" | "lost_reason_id" | "last_activity_at" | "next_follow_up"> & { gym: { source_id: string | null } })[],
    history: (history.data ?? []) as { deal_id: string; to_stage: Stage; changed_at: string }[],
    gyms: (gyms.data ?? []) as { id: string; entered_on: string; source_id: string | null }[],
    activities: (activities.data ?? []) as { type: string; occurred_at: string; created_by: string | null }[],
  };
}

/** Etiquetas de los gimnasios (rubro, zona, tipo…), guardadas en las tablas genéricas tags / entity_tags. */
export async function getGymTags(supabase: Db, gymIds?: string[]) {
  let q = supabase.from("entity_tags").select("entity_id, tag:tags(name)").eq("entity_type", "crm_gyms");
  if (gymIds) q = q.in("entity_id", gymIds.length ? gymIds : ["00000000-0000-0000-0000-000000000000"]);
  const { data } = await q;
  const map = new Map<string, string[]>();
  for (const r of (data ?? []) as unknown as { entity_id: string; tag: { name: string } | null }[]) {
    if (!r.tag) continue;
    map.set(r.entity_id, [...(map.get(r.entity_id) ?? []), r.tag.name].sort());
  }
  return map;
}
