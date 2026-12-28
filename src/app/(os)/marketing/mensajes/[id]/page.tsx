import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { z } from "zod";
import { requireMember } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";
import { getThread, threadName } from "@/modules/instagram/messages";
import { PendingButton } from "@/modules/instagram/message-buttons";
import { kindLabel } from "@/modules/instagram/webhook";

export const metadata: Metadata = { title: "Conversación de Instagram" };

export default async function ConversationPage({ params }: PageProps<"/marketing/mensajes/[id]">) {
  const { supabase } = await requireMember();
  const { id } = await params;
  const data = z.uuid().safeParse(id).success ? await getThread(supabase, id) : null;
  if (!data) notFound();
  const { thread, messages } = data;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/marketing/mensajes" className="text-sm font-medium hover:text-brand-ink">Volver a los mensajes</Link>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{threadName(thread)}</h1>
          {thread.username && thread.name && <p className="text-sm text-fg-soft">{thread.name}</p>}
        </div>
        <div className="flex items-center gap-2">
          <PendingButton id={thread.id} pending={thread.pending} />
          <a href="https://www.instagram.com/direct/inbox/" target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-deep px-4 py-2 text-sm font-semibold text-white">Responder en Instagram<ExternalLink className="size-4" /></a>
        </div>
      </header>
      <ul className="space-y-2 rounded-3xl border border-line bg-panel p-4">
        {messages.map((m) => (
          <li key={m.mid} className={`flex ${m.from_us ? "justify-end" : ""}`}>
            <div className={`rise max-w-[85%] rounded-3xl px-4 py-2.5 ${m.from_us ? "rounded-br-md bg-brand text-brand-fg" : "rounded-bl-md bg-muted"}`}>
              {m.deleted_at ? <p className="italic opacity-80">Mensaje eliminado</p> : <>
                {m.kinds.map((k, i) => <p key={i} className="italic opacity-80">{kindLabel(k)}</p>)}
                {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
              </>}
              <p className="mt-1 text-xs opacity-80">{formatDateTime(m.sent_at)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
