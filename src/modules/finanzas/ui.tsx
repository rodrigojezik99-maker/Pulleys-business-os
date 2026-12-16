import { SectionTabs } from "@/components/tabs";
import { FIN_TABS, formatARS } from "./constants";

export function FinHeader({ active, action }: { active: string; action?: React.ReactNode }) {
  return (
    <>
      <header>
        <h1 className="text-2xl font-semibold">Finanzas</h1>
        <p className="text-sm text-fg-soft">Todo consolidado en pesos. Los movimientos en USD usan el tipo de cambio cargado en cada uno.</p>
      </header>
      <SectionTabs tabs={FIN_TABS} active={active} action={action} />
    </>
  );
}

export function Money({ value: raw, className = "" }: { value: number; className?: string }) {
  const value = Math.abs(raw) < 0.005 ? 0 : raw; // evita "-$ 0"
  return <span className={`tabular-nums ${value < 0 ? "text-danger" : ""} ${className}`}>{formatARS(value)}</span>;
}

export function Card({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <p className="text-sm text-fg-soft">{label}</p>
      <p className={`mt-1 truncate text-xl font-semibold tabular-nums md:text-2xl ${tone ?? ""}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-fg-soft">{hint}</p>}
    </div>
  );
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const monthLabel = (period: string) => `${MONTHS[Number(period.slice(5, 7)) - 1]} ${period.slice(2, 4)}`;
export const monthLong = (period: string) => {
  const s = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${period}T12:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
