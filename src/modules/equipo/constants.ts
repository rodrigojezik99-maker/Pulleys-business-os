export const PROCESS_STATUSES = ["borrador", "vigente", "obsoleto"] as const;
export type ProcessStatus = (typeof PROCESS_STATUSES)[number];
export const PROCESS_STATUS_LABEL: Record<ProcessStatus, string> = { borrador: "Borrador", vigente: "Vigente", obsoleto: "Obsoleto" };
export const PROCESS_STATUS_STYLE: Record<ProcessStatus, string> = { borrador: "text-warn", vigente: "text-ok", obsoleto: "text-fg-soft" };

export type Person = {
  id: string;
  full_name: string;
  short_name: string | null;
  email: string | null;
  phone: string | null;
  title: string | null;
  responsibilities: string | null;
  is_active: boolean;
  last_seen_at: string | null;
};

export type Area = {
  id: string;
  name: string;
  description: string | null;
  lead_id: string | null;
  sort_order: number;
};

export type Process = {
  id: string;
  title: string;
  summary: string | null;
  body: string;
  status: ProcessStatus;
  area_id: string | null;
  owner_id: string | null;
  reviewed_at: string | null;
  updated_at: string;
  updated_by: string | null;
};

export const EQUIPO_TABS = [
  { href: "/equipo", label: "Personas" },
  { href: "/equipo/areas", label: "Áreas" },
  { href: "/equipo/procesos", label: "Procesos" },
];

export const displayName = (p: { short_name: string | null; full_name: string }) => p.short_name || p.full_name;
