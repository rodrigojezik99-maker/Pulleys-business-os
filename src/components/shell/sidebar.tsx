"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { Menu, X } from "lucide-react";
import { NAV, NAV_SOON, type NavItem } from "./nav";

export function Sidebar({ feedBadge }: { feedBadge: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Abrir menú"
        className="fixed left-[max(0.75rem,env(safe-area-inset-left))] top-[max(0.6rem,env(safe-area-inset-top))] z-40 rounded-lg border border-line bg-panel p-2 md:hidden">
        <Menu className="size-5" />
      </button>
      {open && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-panel pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)] transition-transform md:sticky md:top-0 md:h-dvh md:w-60 md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold" onClick={close}>
            <Image src="/logo.png" alt="" width={28} height={28} className="size-7 rounded-lg" priority />
            Pulleys OS
          </Link>
          <button onClick={() => setOpen(false)} aria-label="Cerrar menú" className="md:hidden"><X className="size-5" /></button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2">
          {/* La ruta actual solo se conoce en runtime: el menú se pinta sin resaltado y se completa al instante. */}
          <Suspense fallback={<NavLinks pathname={null} feedBadge={feedBadge} onNavigate={close} />}>
            <ActiveNavLinks feedBadge={feedBadge} onNavigate={close} />
          </Suspense>
        </nav>
      </aside>
    </>
  );
}

type LinksProps = { feedBadge: React.ReactNode; onNavigate: () => void };

function ActiveNavLinks(props: LinksProps) {
  return <NavLinks pathname={usePathname()} {...props} />;
}

function NavLinks({ pathname, feedBadge, onNavigate }: LinksProps & { pathname: string | null }) {
  const isActive = (href: string) => !!pathname && (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const item = ({ href, label, icon: Icon }: NavItem) => (
    <Link key={href} href={href} onClick={onNavigate}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm md:py-2 ${isActive(href) ? "bg-muted font-medium text-fg" : "text-fg-soft hover:bg-muted hover:text-fg"}`}>
      <Icon className="size-4" />
      <span className="flex-1">{label}</span>
      {href === "/inbox" && feedBadge}
    </Link>
  );
  return (
    <>
      {NAV.map(item)}
      <p className="px-3 pb-1 pt-4 text-xs font-medium text-fg-soft">Próximamente</p>
      {NAV_SOON.map(item)}
    </>
  );
}
