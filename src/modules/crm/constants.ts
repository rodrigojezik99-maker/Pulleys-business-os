export const STAGES = [
  "nuevo", "primer_contacto", "contactado", "calificado", "primera_reunion", "demo_pendiente",
  "demo_realizada", "propuesta_enviada", "negociacion", "periodo_prueba", "en_espera", "ganado", "perdido",
] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<Stage, string> = {
  nuevo: "Nuevo prospecto",
  primer_contacto: "Primer contacto",
  contactado: "Contactado",
  calificado: "Calificado",
  primera_reunion: "Primera reunión",
  demo_pendiente: "Demostración pendiente",
  demo_realizada: "Demostración realizada",
  propuesta_enviada: "Propuesta enviada",
  negociacion: "Negociación",
  periodo_prueba: "Período de prueba",
  en_espera: "En espera",
  ganado: "Cliente ganado",
  perdido: "Cliente perdido",
};

export const OPEN_STAGES = STAGES.filter((s) => s !== "ganado" && s !== "perdido");
export const isOpen = (s: Stage) => s !== "ganado" && s !== "perdido";

export const ACTIVITY_TYPES = ["llamada", "reunion", "demo", "propuesta", "mensaje", "email", "nota"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  llamada: "Llamada",
  reunion: "Reunión",
  demo: "Demostración",
  propuesta: "Propuesta",
  mensaje: "Mensaje",
  email: "Email",
  nota: "Nota",
};

export type Lookup = { id: string; name: string };
export type Plan = Lookup & { monthly_price: number | null; currency: "ARS" | "USD" };

export type Gym = {
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  instagram: string | null;
  website: string | null;
  estimated_members: number | null;
  current_system: string | null;
  needs: string | null;
  source_id: string | null;
  owner_id: string | null;
  entered_on: string;
  notes: string | null;
  created_at: string;
};

export type Contact = {
  id: string;
  gym_id: string;
  name: string;
  role: string | null;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  is_primary: boolean;
};

export type Deal = {
  id: string;
  gym_id: string;
  title: string | null;
  stage: Stage;
  owner_id: string | null;
  plan_id: string | null;
  expected_mrr: number | null;
  currency: "ARS" | "USD";
  expected_close: string | null;
  next_step: string | null;
  next_follow_up: string | null;
  last_activity_at: string | null;
  stage_changed_at: string;
  won_at: string | null;
  lost_at: string | null;
  lost_reason_id: string | null;
  lost_notes: string | null;
  sort_order: number;
  created_at: string;
};

export type Activity = {
  id: string;
  gym_id: string;
  deal_id: string | null;
  type: ActivityType;
  occurred_at: string;
  summary: string;
  outcome: string | null;
  next_follow_up: string | null;
  created_by: string | null;
};

export function formatMoney(amount: number | null | undefined, currency: "ARS" | "USD" = "ARS") {
  if (amount == null) return "";
  return new Intl.NumberFormat("es-AR", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

/**
 * Etapas simplificadas que ve el equipo. La base conserva las 10 etapas originales (el historial
 * y las métricas siguen funcionando); cada grupo junta varias y, al elegirlo, guarda su etapa principal.
 */
export const GROUPS = [
  { key: "contactado", label: "Contactado", stage: "contactado", stages: ["nuevo", "primer_contacto", "contactado", "calificado"] },
  { key: "reunion", label: "Primera reunión", stage: "primera_reunion", stages: ["primera_reunion"] },
  { key: "demo", label: "Demo", stage: "demo_pendiente", stages: ["demo_pendiente", "demo_realizada"] },
  { key: "propuesta", label: "Propuesta enviada", stage: "propuesta_enviada", stages: ["propuesta_enviada", "negociacion"] },
  { key: "prueba", label: "Período de prueba", stage: "periodo_prueba", stages: ["periodo_prueba"] },
  { key: "cliente", label: "Cliente", stage: "ganado", stages: ["ganado"] },
  { key: "espera", label: "En espera", stage: "en_espera", stages: ["en_espera"] },
  { key: "perdido", label: "Perdido", stage: "perdido", stages: ["perdido"] },
] as const satisfies readonly { key: string; label: string; stage: Stage; stages: readonly Stage[] }[];
export type Group = (typeof GROUPS)[number];
export type GroupKey = Group["key"];

export function groupOf(stage: Stage): Group {
  return GROUPS.find((g) => (g.stages as readonly Stage[]).includes(stage))!;
}

// --- Personalizaciones por gimnasio (pedido de Ro): qué se le cambió a cada uno ---
export const CUSTOM_KINDS = ["precio", "condiciones", "funcionalidad", "otro"] as const;
export type CustomKind = (typeof CUSTOM_KINDS)[number];
export const CUSTOM_KIND_LABEL: Record<CustomKind, string> = {
  precio: "Precio",
  condiciones: "Condiciones",
  funcionalidad: "Funcionalidad",
  otro: "Otro",
};
export type Customization = { id: string; gym_id: string; kind: CustomKind; detail: string; effective_on: string; created_by: string | null };

/** Camino hacia la venta, en orden. "En espera" y "Perdido" quedan afuera. */
export const PATH = GROUPS.filter((g) => g.key !== "espera" && g.key !== "perdido");
/** La etapa que sigue a la actual (desde "En espera" se retoma por la primera reunión). */
export function nextGroup(stage: Stage): Group | null {
  const g = groupOf(stage);
  if (g.key === "espera") return GROUPS[1];
  const i = PATH.findIndex((x) => x.key === g.key);
  return i < 0 || i === PATH.length - 1 ? null : PATH[i + 1];
}
export const SHORT_LABEL: Record<GroupKey, string> = {
  contactado: "Contactado", reunion: "Reunión", demo: "Demo", propuesta: "Propuesta", prueba: "Prueba", cliente: "Cliente", espera: "En espera", perdido: "Perdido",
};
/** Teléfono listo para abrir WhatsApp, o null si no alcanza para un número. */
export const waLink = (phone: string | null | undefined) => { const n = (phone ?? "").replace(/\D/g, ""); return n.length >= 8 ? `https://wa.me/${n}` : null; };
