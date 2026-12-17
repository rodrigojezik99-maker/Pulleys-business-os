import type { Db } from "@/lib/types";

export type Niche = {
  id: string; name: string; specific_niche: string | null; ideal_client: string | null; offer: string | null; sort_order: number;
};

export async function getIdentity(supabase: Db) {
  const [identity, niches] = await Promise.all([
    supabase.from("org_identity").select("vision, updated_at, updated_by").eq("singleton", true).maybeSingle(),
    supabase.from("identity_niches").select("id, name, specific_niche, ideal_client, offer, sort_order")
      .is("deleted_at", null).order("sort_order").order("created_at"),
  ]);
  if (identity.error) throw identity.error;
  if (niches.error) throw niches.error;
  return {
    vision: (identity.data?.vision ?? null) as string | null,
    visionUpdatedAt: (identity.data?.updated_at ?? null) as string | null,
    visionUpdatedBy: (identity.data?.updated_by ?? null) as string | null,
    niches: (niches.data ?? []) as Niche[],
  };
}
