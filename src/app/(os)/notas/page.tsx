import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition } from "react";
import { requireMember } from "@/lib/supabase/server";
import { INBOX_VIEWS, listInbox, type InboxStatus } from "@/modules/inbox/queries";
import { NOTAS_TABS } from "@/modules/inbox/tabs";
import { CaptureForm, InboxNote } from "@/modules/inbox/forms";
import { listTeam } from "@/modules/tareas/queries";
import { SectionTabs } from "@/components/tabs";
import { Hero, PageHead } from "@/components/ui";
import { EmptyState } from "@/components/form";
import { timeAgo } from "@/lib/dates";

export const metadata: Metadata = { title: "Notas" };

const EMPTY: Record<InboxStatus, string> = {
  nueva: "Nada pendiente. Anotá arriba lo que se te ocurra.",
  convertida: "Todavía no se convirtió ninguna nota en tarea o proceso.",
  archivada: "No hay notas archivadas.",
};
const CONVERTED = { task: { label: "Tarea", href: (id: string) => `/tareas/${id}` }, process: { label: "Proceso", href: (id: string) => `/equipo/procesos/${id}` } };

export default async function NotasPage({ searchParams }: PageProps<"/notas">) {
  const { supabase } = await requireMember();
  const { ver } = await searchParams;
  const view: InboxStatus = INBOX_VIEWS.includes(ver as InboxStatus) ? (ver as InboxStatus) : "nueva";
  const [items, team] = await Promise.all([listInbox(supabase, view), listTeam(supabase)]);
  const who = (id: string | null) => { const p = team.find((t) => t.id === id); return p ? p.short_name || p.full_name : "Alguien"; };

  return (
    <div className="space-y-5">
      <PageHead title="Notas" tabs={<SectionTabs active={view === "nueva" ? "/notas" : `/notas?ver=${view}`} tabs={NOTAS_TABS} />} />
      <Hero lead="¿Qué se te ocurrió?"><CaptureForm /></Hero>

      {items.length === 0 ? <EmptyState>{EMPTY[view]}</EmptyState> : (
        <ul className="gap-4 sm:columns-2 xl:columns-3">
          {items.map((item) => {
            const conv = item.converted_type && item.converted_id ? CONVERTED[item.converted_type] : null;
            return (
              <ViewTransition key={item.id} default="none" enter="note-in" exit="row-out" update="row-move">
                <li className="mb-4 break-inside-avoid">
                  <InboxNote item={item} tint={parseInt(item.id.slice(0, 2), 16)}>
                    {who(item.created_by)} · {timeAgo(item.created_at)}
                    {conv && <> · <Link href={conv.href(item.converted_id!)} className="font-medium text-brand-ink hover:underline">Ver {conv.label.toLowerCase()}</Link></>}
                  </InboxNote>
                </li>
              </ViewTransition>
            );
          })}
        </ul>
      )}
    </div>
  );
}
