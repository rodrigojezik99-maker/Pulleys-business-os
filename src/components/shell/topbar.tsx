import Link from "next/link";
import { Bell, LogOut } from "lucide-react";
import { logout } from "@/lib/auth/actions";
import { ThemeToggle } from "./theme-toggle";

export function Topbar({ name, unreadNotifications }: { name: string; unreadNotifications: number }) {
  return (
    <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-end gap-1 border-b border-line bg-panel/80 px-4 pt-[env(safe-area-inset-top)] pr-[max(1rem,env(safe-area-inset-right))] backdrop-blur">
      <Link href="/notificaciones" aria-label="Notificaciones" className="relative rounded-lg p-2 text-fg-soft hover:bg-muted hover:text-fg">
        <Bell className="size-4" />
        {unreadNotifications > 0 && <span className="absolute right-1 top-1 size-2 rounded-full bg-danger" />}
      </Link>
      <ThemeToggle />
      <span className="mx-2 hidden text-sm text-fg-soft sm:inline">{name}</span>
      <form action={logout}>
        <button aria-label="Cerrar sesión" title="Cerrar sesión" className="rounded-lg p-2 text-fg-soft hover:bg-muted hover:text-fg">
          <LogOut className="size-4" />
        </button>
      </form>
    </header>
  );
}
