import { requireMember } from "@/lib/supabase/server";
import { getLookups, listMovements } from "@/modules/finanzas/queries";
import { MOVEMENT_TYPES, PAYMENT_METHOD_LABEL, STATUS_LABEL, TYPE_LABEL, type MovementType } from "@/modules/finanzas/constants";

// CSV para el contador: separador ";" y coma decimal (abre bien en Excel en español).
const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; // evita fórmulas al abrir en Excel
  return /[;"\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const dec = (n: number | null) => (n == null ? "" : n.toFixed(2).replace(".", ","));
const month = (v: string | null) => (v && /^\d{4}-\d{2}$/.test(v) ? v : null);

export async function GET(req: Request) {
  const { supabase } = await requireMember();
  const p = new URL(req.url).searchParams;
  const desde = month(p.get("desde")), hasta = month(p.get("hasta"));
  const tipo = MOVEMENT_TYPES.includes(p.get("tipo") as MovementType) ? (p.get("tipo") as MovementType) : undefined;
  const pend = p.get("estado") === "pendientes";
  const [{ accounts, categories, parties }, movs] = await Promise.all([
    getLookups(supabase),
    listMovements(supabase, {
      from: !pend && desde ? `${desde}-01` : undefined, to: !pend && hasta ? `${hasta}-01` : undefined,
      type: tipo, status: pend ? "pendientes" : undefined, accountId: p.get("cuenta") || undefined,
    }),
  ]);
  const nameOf = (list: { id: string; name: string }[], id: string | null) => list.find((x) => x.id === id)?.name ?? "";
  const header = ["Fecha", "Período", "Tipo", "Entrada/Salida", "Categoría", "Descripción", "Cliente/Proveedor", "CUIT",
    "Importe", "Moneda", "Tipo de cambio", "Importe ARS", "Cuenta", "Medio de pago", "Estado", "Fecha de pago/cobro", "Vencimiento", "Comprobante", "Notas"];
  const lines = [...movs].reverse().map((m) => {
    const party = parties.find((x) => x.id === m.party_id);
    return [m.occurred_on, m.period.slice(0, 7), TYPE_LABEL[m.type], m.direction, nameOf(categories, m.category_id), m.description,
      party?.name ?? "", party?.tax_id ?? "", dec(m.amount), m.currency, dec(m.fx_rate), dec(m.amount_ars), nameOf(accounts, m.account_id),
      m.payment_method ? PAYMENT_METHOD_LABEL[m.payment_method] : "", STATUS_LABEL[m.status], m.paid_on ?? "", m.due_date ?? "",
      m.receipt_name ? "Sí" : "No", m.notes ?? ""].map(cell).join(";");
  });
  const csv = "﻿" + [header.join(";"), ...lines].join("\r\n");
  const name = pend ? "pendientes" : `${desde ?? "inicio"}_a_${hasta ?? "hoy"}`;
  return new Response(csv, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="pulleys-movimientos-${name}.csv"` },
  });
}
