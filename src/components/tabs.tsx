import Link from "next/link";
import { LinkPending } from "./link-pending";
import { Slide } from "./slide";

export type Tab = { href: string; label: string; badge?: number };

/** Pestañas de sección (CRM, Equipo, Marketing…). El resaltado se desliza de una a otra. */
export function SectionTabs({ tabs, active, action }: { tabs: Tab[]; active: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav className="min-w-0 max-w-full">
        <Slide id={tabs[0].href} active={active} className="tabs flex max-w-full gap-1 overflow-x-auto rounded-full p-1 text-sm">
          {tabs.map((t) => (
            <Link key={t.href} href={t.href} data-on={active === t.href || undefined} aria-current={active === t.href ? "page" : undefined}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 font-medium text-fg-soft hover:text-fg md:py-1.5">
              <LinkPending>{t.label}</LinkPending>
              {!!t.badge && <Badge n={t.badge} />}
            </Link>
          ))}
        </Slide>
      </nav>
      {action}
    </div>
  );
}

export function Badge({ n }: { n: number }) {
  return <span className="pop rounded-full bg-brand px-1.5 text-xs font-semibold leading-5 text-brand-fg">{n > 99 ? "99+" : n}</span>;
}
