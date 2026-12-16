import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";

// Abre el comprobante con un enlace firmado de 60 segundos (el bucket es privado).
export async function GET(_req: Request, ctx: RouteContext<"/finanzas/comprobante/[id]">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return new NextResponse("No encontrado", { status: 404 });
  const { supabase } = await requireMember();
  const { data } = await supabase.from("fin_movements").select("receipt_path").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!data?.receipt_path) return new NextResponse("Sin comprobante", { status: 404 });
  const { data: signed, error } = await supabase.storage.from("comprobantes").createSignedUrl(data.receipt_path, 60);
  if (error || !signed) return new NextResponse("No se pudo abrir el comprobante", { status: 500 });
  return NextResponse.redirect(signed.signedUrl);
}
