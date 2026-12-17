import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { INBOX_VIEWS, listInbox, type InboxStatus } from "@/modules/inbox/queries";
import { CaptureForm, InboxActions } from "@/modules/inbox/forms";
import { listTeam } from "@/modules/tareas/queries";
import { SectionTabs } from "@/components/tabs";
import { EmptyState } from "@/components/form";
import { timeAgo } from "@/lib/dates";

export const metadata: Metadata = { title: "Inbox" };

const VIEWS: Record<InboxStatus, { label: string; empty: string }> = {
  nueva: { label: "Por procesar", empty: "Nada pendiente. Anotá arriba lo que se te ocurra." },
  convertida: { label: "Convertidas", empty: "Todavía no se convirtió ninguna nota en tarea o proceso." },
  archivada: { label: "Archivadas", empty: "No hay notas archivadas." },
};
const CONVERTED = { task: { label: "Tarea", href: (id: string) => `/tareas/${id}` }, process: { label: "Proceso", href: (id: string) => `/equipo/procesos/${id}` } };

export default async function InboxPage({ searchParams }: PageProps<"/inbox">) {
  const { supabase } = await requireMember();
  const { ver } = await searchParams;
  const view: InboxStatus = INBOX_VIEWS.includes(ver as InboxStatus) ? (ver as InboxStatus) : "nueva";
  const [items, team] = await Promise.all([listInbox(supabase, view), listTeam(supabase)]);
  const who = (id: string | null) => { const p = team.find((t) => t.id === id); return p ? p.short_name || p.full_name : "Alguien"; };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Inbox</h1>
        <p className="text-sm text-fg-soft">Anotá ideas o lo que se les venga a la cabeza. Después, cada nota se pasa a tarea o proceso, o se archiva.</p>
      </header>

      <CaptureForm />

      <SectionTabs active={view === "nueva" ? "/inbox" : `/inbox?ver=${view}`}
        tabs={INBOX_VIEWS.map((v) => ({ href: v === "nueva" ? "/inbox" : `/inbox?ver=${v}`, label: VIEWS[v].label }))} />

      {items.length === 0 ? <EmptyState>{VIEWS[view].empty}</EmptyState> : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {items.map((item) => {
            const conv = item.converted_type && item.converted_id ? CONVERTED[item.converted_type] : null;
            return (
              <li key={item.id} className="p-3">
                <p className="mb-1 text-xs text-fg-soft">
                  {who(item.created_by)} · {timeAgo(item.created_at)}
                  {conv && <> · <Link href={conv.href(item.converted_id!)} className="text-brand-ink hover:underline">Ver {conv.label.toLowerCase()} →</Link></>}
                </p>
                <InboxActions item={item} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
