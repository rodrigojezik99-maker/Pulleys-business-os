import type { Metadata } from "next";
import Link from "next/link";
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
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Notificaciones</h1>
        <form action={markAllNotificationsRead}><button className="text-sm text-brand-ink">Marcar todo como leído</button></form>
      </header>
      <PushToggle />
      {items.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {items.map((n) => (
            <li key={n.id} className="flex items-start gap-3 px-4 py-3 text-sm">
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-brand"}`} />
              <div className="flex-1">{n.link ? <Link href={n.link} className="hover:underline">{n.title}</Link> : n.title}
                {n.body && <p className="text-fg-soft">{n.body}</p>}</div>
              <time className="text-xs text-fg-soft">{timeAgo(n.created_at)}</time>
            </li>
          ))}
        </ul>
      ) : <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-fg-soft">No tenés notificaciones.</p>}
    </div>
  );
}
