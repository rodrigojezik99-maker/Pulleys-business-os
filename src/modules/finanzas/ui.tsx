export const formatARS = (n: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Math.abs(n) < 0.5 ? 0 : n);

export function Money({ value, className = "" }: { value: number; className?: string }) {
  return <span className={`tabular-nums ${value < -0.5 ? "text-danger" : ""} ${className}`}>{formatARS(value)}</span>;
}
