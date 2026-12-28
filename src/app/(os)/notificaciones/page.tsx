import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { pill } from "@/components/ui";
import { requireMember } from "@/lib/supabase/server";
import { markAllNotificationsRead } from "@/modules/config/actions";
import { timeAgo } from "@/lib/dates";
import { PushToggle } from "@/modules/push/push-toggle";

export const metadata: Metadata = { title: "Notificaciones" };

export default async function NotificacionesPage() {
  const { supabase, userId } = await requireMember();
  const { data } = await supabase.from("notifications").select("id, title, body, link, read_at, created_at")
    .eq("recipient_id", userId).order("created_at", { ascending: false }).limit(100);
  const items = data ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Notificaciones</h1>
        <form action={markAllNotificationsRead}><button className={pill}>Marcar todo como leído</button></form>
      </header>
      <PushToggle />
      {items.length ? (
        <ul className="divide-y divide-line overflow-clip rounded-3xl border border-line bg-panel">
          {items.map((n) => {
            const body = (
              <>
                <span className={`grid size-10 shrink-0 place-items-center rounded-full ${n.read_at ? "bg-muted text-fg-soft" : "bg-brand text-brand-fg"}`}><Bell className="size-5" /></span>
                <span className="min-w-0 flex-1"><span className={`block ${n.read_at ? "" : "font-semibold"}`}>{n.title}</span>{n.body && <span className="block text-fg-soft">{n.body}</span>}</span>
                <time className="shrink-0 text-sm text-fg-soft">{timeAgo(n.created_at)}</time>
              </>
            );
            const row = "flex items-center gap-4 px-5 py-3.5";
            return <li key={n.id}>{n.link ? <Link href={n.link} className={`${row} hover:bg-muted`}>{body}</Link> : <div className={row}>{body}</div>}</li>;
          })}
        </ul>
      ) : <p className="rounded-3xl border border-dashed border-line p-10 text-center text-fg-soft">No tenés notificaciones.</p>}
    </div>
  );
}
