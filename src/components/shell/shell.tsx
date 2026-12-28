"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { Menu, Plus, X } from "lucide-react";
import { LinkPending } from "@/components/link-pending";
import { Slide } from "@/components/slide";
import { Toaster } from "@/components/toast";
import { NAV_BAR, NAV_GROUPS, isActive, type NavItem } from "./nav";
import { QuickAdd } from "./quick-add";

type Props = {
  /** Conversaciones de Instagram sin atender. */
  chatsBadge: React.ReactNode;
  /** Nombre, notificaciones y cerrar sesión. */
  account: React.ReactNode;
  bell: React.ReactNode;
};

const hrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));

export function Shell({ chatsBadge, account, bell }: Props) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const close = () => setOpen(false);
  const create = () => { setOpen(false); setCreating(true); };

  return (
    <>
      {/* Celular: barra de arriba */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center gap-2 bg-deep pl-[max(1rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] text-white md:hidden">
        <Brand onClick={close} />
        <span className="ml-auto">{bell}</span>
        <button onClick={() => setOpen(true)} aria-label="Abrir menú" className="rounded-full p-2.5"><Menu className="size-5" /></button>
      </header>

      <div aria-hidden onClick={close} className={`fixed inset-0 z-40 bg-black/50 transition-opacity duration-300 md:hidden ${open ? "" : "pointer-events-none opacity-0"}`} />
      <aside className={`fixed inset-y-0 right-0 z-50 flex w-72 flex-col bg-deep pb-[env(safe-area-inset-bottom)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] text-white transition-[translate,visibility] duration-300 ease-out md:visible md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:translate-x-0 ${open ? "visible translate-x-0" : "invisible translate-x-full"}`}>
        <div className="flex h-16 items-center justify-between px-5">
          <Brand onClick={close} />
          <button onClick={close} aria-label="Cerrar menú" className="-mr-2 rounded-full p-2 md:hidden"><X className="size-5" /></button>
        </div>
        <div className="hidden px-3 pb-3 md:block">
          <button onClick={create} className="group flex w-full items-center justify-center gap-2 rounded-full bg-brand py-2.5 text-sm font-semibold text-brand-fg">
            <Plus className="size-4 transition-transform duration-300 group-hover:rotate-90" />Crear
          </button>
        </div>
        <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3 pb-3">
          {/* La ruta actual solo se conoce en runtime: el menú se pinta sin resaltado y se completa al instante. */}
          <Suspense fallback={<MenuLinks pathname={null} chatsBadge={chatsBadge} onNavigate={close} />}>
            <ActiveMenuLinks chatsBadge={chatsBadge} onNavigate={close} />
          </Suspense>
        </nav>
        <div className="border-t border-white/10 px-3 py-3">{account}</div>
      </aside>

      {/* Celular: barra de abajo, al alcance del pulgar */}
      <nav aria-label="Accesos rápidos" className="fixed inset-x-0 bottom-0 z-30 bg-deep pb-[env(safe-area-inset-bottom)] text-white md:hidden">
        <Suspense fallback={<BarLinks pathname={null} chatsBadge={chatsBadge} onCreate={create} />}>
          <ActiveBarLinks chatsBadge={chatsBadge} onCreate={create} />
        </Suspense>
      </nav>

      <Toaster />
      <QuickAdd open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

function Brand({ onClick }: { onClick: () => void }) {
  return (
    <Link href="/" onClick={onClick} className="brand flex items-center gap-2.5 font-semibold">
      <Image src="/logo.png" alt="" width={32} height={32} className="size-8 rounded-full" priority />
      Pulleys OS
    </Link>
  );
}

type LinksProps = { chatsBadge: React.ReactNode; onNavigate: () => void };

function ActiveMenuLinks(props: LinksProps) {
  return <MenuLinks pathname={usePathname()} {...props} />;
}

function MenuLinks({ pathname, chatsBadge, onNavigate }: LinksProps & { pathname: string | null }) {
  const active = hrefs.find((h) => isActive(pathname, h)) ?? null;
  return (
    <Slide id="menu" active={active} className="menu">
      {NAV_GROUPS.map((g, i) => (
        <div key={i}>
          {g.title && <p className="px-3 pb-1.5 pt-5 text-xs text-white/50">{g.title}</p>}
          {g.items.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={onNavigate} data-on={active === href || undefined} aria-current={active === href ? "page" : undefined}
              className="group flex items-center gap-3 rounded-full px-3 py-2.5 text-sm text-white/75 hover:text-white">
              <Icon className="size-[18px] transition-transform duration-300 group-hover:scale-115" />
              <span className="flex-1"><LinkPending>{label}</LinkPending></span>
              {href === "/marketing" && chatsBadge}
            </Link>
          ))}
        </div>
      ))}
    </Slide>
  );
}

type BarProps = { chatsBadge: React.ReactNode; onCreate: () => void };

function ActiveBarLinks(props: BarProps) {
  return <BarLinks pathname={usePathname()} {...props} />;
}

function BarLinks({ pathname, chatsBadge, onCreate }: BarProps & { pathname: string | null }) {
  const active = NAV_BAR.find((i) => isActive(pathname, i.href))?.href ?? null;
  const item = ({ href, label, icon: Icon }: NavItem) => (
    <Link key={href} href={href} data-on={active === href || undefined} aria-current={active === href ? "page" : undefined}
      className="relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] text-white/70">
      <Icon className="size-5" />
      <LinkPending>{label}</LinkPending>
      {href === "/marketing" && <span className="absolute left-1/2 top-0.5 ml-1.5">{chatsBadge}</span>}
    </Link>
  );
  return (
    <Slide id="bar" active={active} className="menu flex items-center px-2 py-1">
      {NAV_BAR.slice(0, 2).map(item)}
      <button onClick={onCreate} aria-label="Crear tarea, gimnasio o nota"
        className="mx-1 grid size-14 shrink-0 -translate-y-4 place-items-center rounded-full bg-brand text-brand-fg shadow-[0_0_0_6px_var(--deep)]">
        <Plus className="size-7" />
      </button>
      {NAV_BAR.slice(2).map(item)}
    </Slide>
  );
}
