import { Suspense } from "react";
import { requireMember } from "@/lib/supabase/server";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { countInbox } from "@/modules/inbox/queries";
import { countPendingThreads } from "@/modules/instagram/messages";
import { PageSkeleton } from "@/components/page-skeleton";
import { ServiceWorkerRegister } from "@/modules/push/sw-register";

// La estructura (sidebar) se envía al instante; lo que depende de la sesión llega por streaming.
// Cada página vuelve a verificar la sesión con requireMember().

/** Notas del inbox sin procesar más conversaciones de Instagram sin atender. */
async function FeedBadge() {
  const { supabase } = await requireMember();
  const [notes, chats] = await Promise.all([countInbox(supabase), countPendingThreads(supabase)]);
  const n = notes + chats;
  if (!n) return null;
  return <span className="rounded-full bg-brand px-1.5 text-xs font-medium text-brand-fg">{n > 99 ? "99+" : n}</span>;
}

async function TopbarData() {
  const { supabase, userId, profile } = await requireMember();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true })
    .eq("recipient_id", userId).is("read_at", null);
  return <Topbar name={profile.short_name || profile.full_name} unreadNotifications={count ?? 0} />;
}

export default function OsLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen">
      <ServiceWorkerRegister />
      <Sidebar feedBadge={<Suspense fallback={null}><FeedBadge /></Suspense>} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<div className="h-[calc(3.5rem+env(safe-area-inset-top))] border-b border-line bg-panel" />}>
          <TopbarData />
        </Suspense>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 md:px-8">
          <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}
