import Link from "next/link";
import { LinkPending } from "./link-pending";

/** Pestañas de sección (CRM, Equipo, Finanzas…). */
export function SectionTabs({ tabs, active, action }: { tabs: { href: string; label: string }[]; active: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1 text-sm">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 ${active === t.href ? "bg-panel font-medium shadow-sm" : "text-fg-soft"}`}>
            <LinkPending>{t.label}</LinkPending>
          </Link>
        ))}
      </nav>
      {action}
    </div>
  );
}
