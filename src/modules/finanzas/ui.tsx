export const formatARS = (n: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Math.abs(n) < 0.5 ? 0 : n);

export function Money({ value, className = "" }: { value: number; className?: string }) {
  return <span className={`tabular-nums ${value < -0.5 ? "text-danger" : ""} ${className}`}>{formatARS(value)}</span>;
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
