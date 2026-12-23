import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { SectionTabs } from "@/components/tabs";
import { EmptyState } from "@/components/form";
import { timeAgo } from "@/lib/dates";
import { INBOX_TABS } from "@/modules/inbox/tabs";
import { countPendingThreads, listThreads, messagesState, threadName } from "@/modules/instagram/messages";
import { EnableMessagesButton, PendingButton } from "@/modules/instagram/message-buttons";

export const metadata: Metadata = { title: "Inbox · Instagram" };

export default async function InboxInstagramPage({ searchParams }: PageProps<"/inbox/instagram">) {
  const { supabase } = await requireMember();
  const attended = (await searchParams).ver === "atendidos";
  const [state, threads, count] = await Promise.all([messagesState(supabase), listThreads(supabase, !attended), countPendingThreads(supabase)]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Inbox</h1>
        <p className="text-sm text-fg-soft">Los mensajes directos que le escriben a Pulleys por Instagram. Se responden desde Instagram.</p>
      </header>
      <SectionTabs active="/inbox/instagram" tabs={INBOX_TABS(count)} />

      {state === "desconectado" && (
        <section className="rounded-xl border border-dashed border-line bg-panel p-5 text-sm">
          <p className="font-medium">La cuenta de Instagram no está conectada.</p>
          <Link href="/instagram/estadisticas" className="mt-1 inline-block text-brand-ink hover:underline">Conectarla en Instagram &gt; Estadísticas →</Link>
        </section>
      )}
      {state === "sin_activar" && (
        <section className="space-y-3 rounded-xl border border-dashed border-line bg-panel p-5 text-sm">
          <p className="font-medium">Falta activar los mensajes.</p>
          <ol className="list-decimal space-y-1 pl-5 text-fg-soft">
            <li>En Meta, la app &quot;Pulleys OS&quot; tiene que estar publicada.</li>
            <li>En la app de Instagram, activá &quot;Permitir acceso a los mensajes&quot; (Configuración &gt; Mensajes y respuestas a historias &gt; Controles de mensajes &gt; Herramientas conectadas).</li>
            <li>Tocá el botón. Van a llegar los mensajes nuevos desde ese momento.</li>
          </ol>
          <EnableMessagesButton />
        </section>
      )}

      {(state === "activo" || threads.length > 0 || attended) && (
        <section className="space-y-3">
          <nav className="flex gap-4 text-sm">
            {[{ href: "/inbox/instagram", label: "Pendientes", on: !attended }, { href: "/inbox/instagram?ver=atendidos", label: "Atendidos", on: attended }].map((t) => (
              <Link key={t.href} href={t.href} className={t.on ? "font-medium" : "text-fg-soft hover:text-fg"}>{t.label}</Link>
            ))}
          </nav>
          {threads.length === 0 ? <EmptyState>{attended ? "Todavía no hay conversaciones atendidas." : "No hay mensajes sin atender."}</EmptyState> : (
            <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
              {threads.map((t) => (
                <li key={t.id} className="flex items-center gap-2 p-3">
                  <Link href={`/inbox/instagram/${t.id}`} className="min-w-0 flex-1">
                    <p className="text-sm"><span className="font-medium">{threadName(t)}</span> <span className="text-xs text-fg-soft">· {timeAgo(t.last_message_at)}</span></p>
                    <p className="truncate text-sm text-fg-soft">{t.last_from_us && "Pulleys: "}{t.last_text ?? "(adjunto o mensaje sin texto)"}</p>
                  </Link>
                  <PendingButton id={t.id} pending={t.pending} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
