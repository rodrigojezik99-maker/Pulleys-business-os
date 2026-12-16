"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { NAV } from "./nav";

export function Sidebar({ feedBadge }: { feedBadge: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Abrir menú"
        className="fixed left-3 top-3 z-40 rounded-lg border border-line bg-panel p-2 md:hidden">
        <Menu className="size-5" />
      </button>
      {open && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-line bg-panel transition-transform md:static md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold" onClick={() => setOpen(false)}>
            <span className="flex size-7 items-center justify-center rounded-lg bg-brand text-sm font-bold text-brand-fg">P</span>
            Pulleys OS
          </Link>
          <button onClick={() => setOpen(false)} aria-label="Cerrar menú" className="md:hidden"><X className="size-5" /></button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => setOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${isActive(href) ? "bg-muted font-medium text-fg" : "text-fg-soft hover:bg-muted hover:text-fg"}`}>
              <Icon className="size-4" />
              <span className="flex-1">{label}</span>
              {href === "/novedades" && feedBadge}
            </Link>
          ))}
        </nav>
      </aside>
    </>
  );
}
