import { cache, Suspense } from "react";
import { requireMember } from "@/lib/supabase/server";
import { Account, BellLink } from "@/components/shell/account";
import { Shell } from "@/components/shell/shell";
import { Badge } from "@/components/tabs";
import { countPendingThreads } from "@/modules/instagram/messages";
import { PageSkeleton } from "@/components/page-skeleton";
import { ServiceWorkerRegister } from "@/modules/push/sw-register";

// La estructura (menú) se envía al instante; lo que depende de la sesión llega por streaming.
// Cada página vuelve a verificar la sesión con requireMember().

/** Conversaciones de Instagram sin atender. El menú las muestra en el celular y en la compu: se cuentan una vez. */
const pendingChats = cache(async () => countPendingThreads((await requireMember()).supabase));
async function ChatsBadge() {
  const n = await pendingChats();
  return n ? <Badge n={n} /> : null;
}

const accountData = cache(async () => {
  const { supabase, userId, profile } = await requireMember();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true })
    .eq("recipient_id", userId).is("read_at", null);
  return { name: profile.short_name || profile.full_name, unread: count ?? 0 };
});
async function AccountSlot() {
  return <Account {...await accountData()} />;
}
async function BellSlot() {
  return <BellLink unread={(await accountData()).unread} />;
}

export default function OsLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen">
      <ServiceWorkerRegister />
      <Shell
        chatsBadge={<Suspense fallback={null}><ChatsBadge /></Suspense>}
        account={<Suspense fallback={<div className="h-[38px]" />}><AccountSlot /></Suspense>}
        bell={<Suspense fallback={null}><BellSlot /></Suspense>}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="page mx-auto w-full max-w-7xl flex-1 px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-[calc(5rem+env(safe-area-inset-top))] md:px-8 md:pb-10 md:pt-8">
          <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}
