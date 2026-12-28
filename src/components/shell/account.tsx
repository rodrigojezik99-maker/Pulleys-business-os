import Link from "next/link";
import { Bell, LogOut } from "lucide-react";
import { logout } from "@/lib/auth/actions";

export function BellLink({ unread }: { unread: number }) {
  return (
    <Link href="/notificaciones" aria-label={unread ? `Notificaciones: ${unread} sin leer` : "Notificaciones"}
      className="relative block rounded-full p-2.5 text-white/75 hover:bg-white/10 hover:text-white">
      <Bell className={`size-5 md:size-[18px] ${unread ? "ring-bell" : ""}`} />
      {unread > 0 && <span className="pop absolute right-2 top-2 size-2.5 rounded-full border-2 border-deep bg-brand" />}
    </Link>
  );
}

export function Account({ name, unread }: { name: string; unread: number }) {
  return (
    <div className="flex items-center gap-1">
      <span className="mr-2 grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-sm font-semibold">{name.slice(0, 1).toUpperCase()}</span>
      <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
      <BellLink unread={unread} />
      <form action={logout}>
        <button aria-label="Cerrar sesión" title="Cerrar sesión" className="rounded-full p-2.5 text-white/75 hover:bg-white/10 hover:text-white">
          <LogOut className="size-[18px]" />
        </button>
      </form>
    </div>
  );
}
