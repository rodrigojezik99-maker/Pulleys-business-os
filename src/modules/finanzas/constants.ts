export const MOVEMENT_TYPES = ["ingreso", "costo_directo", "gasto_operativo", "inversion", "prestamo", "impuesto", "retiro"] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];
export const TYPE_LABEL: Record<MovementType, string> = {
  ingreso: "Ingreso",
  costo_directo: "Costo directo",
  gasto_operativo: "Gasto operativo",
  inversion: "Inversión",
  prestamo: "Préstamo",
  impuesto: "Impuesto",
  retiro: "Retiro de socios",
};
/** Dirección fija por tipo; inversión y préstamo pueden ir en los dos sentidos. */
export const FIXED_DIRECTION: Partial<Record<MovementType, Direction>> = {
  ingreso: "entrada", costo_directo: "salida", gasto_operativo: "salida", impuesto: "salida", retiro: "salida",
};
export const DIRECTION_HINT: Partial<Record<MovementType, Record<Direction, string>>> = {
  prestamo: { entrada: "Préstamo recibido", salida: "Pago de cuota" },
  inversion: { salida: "Aporte / compra", entrada: "Recupero / venta del activo" },
};

export const DIRECTIONS = ["entrada", "salida"] as const;
export type Direction = (typeof DIRECTIONS)[number];
export const STATUSES = ["pendiente", "pagado", "cobrado"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = { pendiente: "Pendiente", pagado: "Pagado", cobrado: "Cobrado" };

export const CURRENCIES = ["ARS", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const ACCOUNT_KINDS = ["billetera", "banco", "efectivo", "tarjeta_credito", "otra"] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];
export const ACCOUNT_KIND_LABEL: Record<AccountKind, string> = {
  billetera: "Billetera virtual", banco: "Banco", efectivo: "Efectivo", tarjeta_credito: "Tarjeta de crédito", otra: "Otra",
};

export const PAYMENT_METHODS = ["transferencia", "mercado_pago", "efectivo", "tarjeta_credito", "tarjeta_debito", "otro"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  transferencia: "Transferencia", mercado_pago: "Mercado Pago", efectivo: "Efectivo",
  tarjeta_credito: "Tarjeta de crédito", tarjeta_debito: "Tarjeta de débito", otro: "Otro",
};

export const COST_BEHAVIORS = ["fijo", "variable"] as const;
export type CostBehavior = (typeof COST_BEHAVIORS)[number];

export const PARTY_KINDS = ["cliente", "proveedor", "ambos"] as const;
export type PartyKind = (typeof PARTY_KINDS)[number];
export const PARTY_KIND_LABEL: Record<PartyKind, string> = { cliente: "Cliente", proveedor: "Proveedor", ambos: "Cliente y proveedor" };

export type Account = {
  id: string; name: string; kind: AccountKind; currency: Currency;
  opening_balance: number; opening_date: string; is_active: boolean; notes: string | null;
};
export type Category = { id: string; name: string; type: MovementType; cost_behavior: CostBehavior | null; is_active: boolean };
export type Party = { id: string; name: string; kind: PartyKind; tax_id: string | null; gym_id: string | null; notes: string | null };
export type Movement = {
  id: string; type: MovementType; direction: Direction; occurred_on: string; period: string; due_date: string | null;
  status: Status; paid_on: string | null; category_id: string | null; description: string;
  amount: number; currency: Currency; fx_rate: number | null; amount_ars: number;
  account_id: string | null; payment_method: PaymentMethod | null; party_id: string | null;
  receipt_path: string | null; receipt_name: string | null; notes: string | null; investment_id: string | null;
  created_at: string; created_by: string | null;
};
export type Investment = {
  id: string; name: string; started_on: string; description: string | null; discount_rate: number | null;
  residual_value: number | null; residual_on: string | null; status: "activa" | "cerrada";
};
export type Transfer = {
  id: string; occurred_on: string; from_account_id: string; to_account_id: string;
  amount_from: number; amount_to: number; description: string | null;
};

export const FIN_TABS = [
  { href: "/finanzas", label: "Resultados y caja" },
  { href: "/finanzas/movimientos", label: "Movimientos" },
  { href: "/finanzas/transferencias", label: "Transferencias" },
  { href: "/finanzas/inversiones", label: "Inversiones" },
  { href: "/finanzas/presupuesto", label: "Presupuesto" },
  { href: "/finanzas/proyeccion", label: "Equilibrio y proyección" },
  { href: "/finanzas/configuracion", label: "Cuentas y categorías" },
];

export function formatARS(n: number) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);
}
export function formatAmount(n: number, currency: Currency) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency, maximumFractionDigits: currency === "USD" ? 2 : 0 }).format(n);
}
