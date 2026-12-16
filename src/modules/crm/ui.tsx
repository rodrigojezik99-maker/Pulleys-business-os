import Link from "next/link";

export const field = "w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand";

export function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="text-xs font-medium text-fg-soft">{label}</span>
      {children}
    </label>
  );
}

const TABS = [
  { href: "/crm", label: "Pipeline" },
  { href: "/crm/gimnasios", label: "Gimnasios" },
  { href: "/crm/metricas", label: "Métricas" },
];

export function CrmNav({ active, action }: { active: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav className="flex gap-1 rounded-lg bg-muted p-1 text-sm">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href}
            className={`rounded-md px-3 py-1.5 ${active === t.href ? "bg-panel font-medium shadow-sm" : "text-fg-soft"}`}>
            {t.label}
          </Link>
        ))}
      </nav>
      {action}
    </div>
  );
}

export function NewProspectButton() {
  return (
    <Link href="/crm/gimnasios/nuevo" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg">
      + Nuevo prospecto
    </Link>
  );
}
