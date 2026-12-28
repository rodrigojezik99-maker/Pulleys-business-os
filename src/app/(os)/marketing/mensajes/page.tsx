import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition } from "react";
import { requireMember } from "@/lib/supabase/server";
import { LinkPending } from "@/components/link-pending";
import { Slide } from "@/components/slide";
import { Avatar, Hero, PageHead } from "@/components/ui";
import { SectionTabs } from "@/components/tabs";
import { EmptyState } from "@/components/form";
import { timeAgo } from "@/lib/dates";
import { marketingTabs } from "@/modules/instagram/constants";
import { countPendingThreads, listThreads, messagesState, threadName } from "@/modules/instagram/messages";
import { EnableMessagesButton, PendingButton } from "@/modules/instagram/message-buttons";

export const metadata: Metadata = { title: "Marketing · Mensajes" };

export default async function MensajesPage({ searchParams }: PageProps<"/marketing/mensajes">) {
  const { supabase } = await requireMember();
  const attended = (await searchParams).ver === "atendidos";
  const [state, threads, count] = await Promise.all([messagesState(supabase), listThreads(supabase, !attended), countPendingThreads(supabase)]);

  return (
    <div className="space-y-5">
      <PageHead title="Marketing" tabs={<SectionTabs active="/marketing/mensajes" tabs={marketingTabs(count)} />} />
      <Hero lead={count ? `${count} ${count === 1 ? "persona espera" : "personas esperan"} respuesta.` : "Nadie espera respuesta."}
        note="Se responde desde Instagram y se marca acá como atendido."
        aside={
          <Slide id="mensajes" active={attended ? "atendidos" : "pendientes"} className="menu flex gap-1 rounded-full bg-white/10 p-1 text-sm">
            {[{ href: "/marketing/mensajes", label: "Por responder", on: !attended }, { href: "/marketing/mensajes?ver=atendidos", label: "Atendidos", on: attended }].map((t) => (
              <Link key={t.href} href={t.href} data-on={t.on || undefined} aria-current={t.on ? "true" : undefined} className="whitespace-nowrap rounded-full px-4 py-2 font-medium text-white/75"><LinkPending>{t.label}</LinkPending></Link>
            ))}
          </Slide>
        } />

      {state === "desconectado" && (
        <section className="rounded-3xl border border-dashed border-line bg-panel p-5">
          <p className="font-semibold">La cuenta de Instagram no está conectada.</p>
          <Link href="/marketing/estadisticas" className="mt-1 inline-block text-brand-ink hover:underline">Conectarla en Estadísticas →</Link>
        </section>
      )}
      {state === "sin_activar" && (
        <section className="space-y-3 rounded-3xl border border-dashed border-line bg-panel p-5">
          <p className="font-semibold">Falta activar los mensajes.</p>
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
          {threads.length === 0 ? <EmptyState>{attended ? "Todavía no hay conversaciones atendidas." : "No hay mensajes sin atender."}</EmptyState> : (
            <ul className="grid gap-3 lg:grid-cols-2">
              {threads.map((t) => (
                <ViewTransition key={t.id} default="none" exit="row-out" update="row-move">
                  <li className="flex items-center gap-3 rounded-3xl border border-line bg-panel p-4">
                    <Link href={`/marketing/mensajes/${t.id}`} className="tap flex min-w-0 flex-1 items-center gap-3 hover:text-brand-ink">
                      <Avatar name={threadName(t)} className="size-11" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2"><span className="truncate font-semibold">{threadName(t)}</span><span className="shrink-0 text-sm text-fg-soft">{timeAgo(t.last_message_at)}</span></span>
                        <span className="block truncate text-fg-soft">{t.last_from_us && "Pulleys: "}{t.last_text ?? "(adjunto o mensaje sin texto)"}</span>
                      </span>
                    </Link>
                    <PendingButton id={t.id} pending={t.pending} />
                  </li>
                </ViewTransition>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
