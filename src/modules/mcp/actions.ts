"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import { isClaudeCallback } from "./rules";

export type ConsentState = { error?: string };

const EXPIRED = "El pedido venció o ya se usó. Volvé a Claude y tocá Conectar de nuevo.";
const Decision = z.object({ authorization_id: z.string().min(1).max(200), decision: z.enum(["approve", "deny"]) });

export async function decideConsent(_prev: ConsentState, formData: FormData): Promise<ConsentState> {
  const { supabase } = await requireMember();
  const parsed = Decision.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: EXPIRED };
  const { authorization_id: id, decision } = parsed.data;

  // El destino se vuelve a validar acá: el formulario no es de confianza.
  const { data: details, error } = await supabase.auth.oauth.getAuthorizationDetails(id);
  if (error || !details) return { error: EXPIRED };
  const target = "redirect_uri" in details ? details.redirect_uri : details.redirect_url;
  if (!isClaudeCallback(target)) return { error: "Este pedido no viene de Claude." };

  const { data, error: e } = decision === "approve"
    ? await supabase.auth.oauth.approveAuthorization(id, { skipBrowserRedirect: true })
    : await supabase.auth.oauth.denyAuthorization(id, { skipBrowserRedirect: true });
  if (e || !data || !isClaudeCallback(data.redirect_url)) return { error: EXPIRED };
  redirect(data.redirect_url);
}
