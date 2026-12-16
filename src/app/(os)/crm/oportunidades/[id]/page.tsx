import { notFound, redirect } from "next/navigation";
import { requireMember } from "@/lib/supabase/server";

// Los avisos apuntan a la oportunidad; se muestra dentro de la ficha del gimnasio.
export default async function DealRedirect({ params }: PageProps<"/crm/oportunidades/[id]">) {
  const { supabase } = await requireMember();
  const { id } = await params;
  const { data } = await supabase.from("crm_deals").select("gym_id").eq("id", id).maybeSingle();
  if (!data) notFound();
  redirect(`/crm/gimnasios/${data.gym_id}#op-${id}`);
}
