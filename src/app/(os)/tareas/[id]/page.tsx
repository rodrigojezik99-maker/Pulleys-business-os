import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Avatar } from "@/components/ui";
import { TaskHero } from "@/modules/tareas/task-hero";
import { requireMember } from "@/lib/supabase/server";
import { idOr404 } from "@/lib/ids";
import { getTask, listComments, listTeam } from "@/modules/tareas/queries";
import { CommentForm, TaskDetailForm, TrashCommentButton, TrashTaskButton } from "@/modules/tareas/detail-forms";
import { listAreas } from "@/modules/equipo/queries";
import { getLastRead, listFeed } from "@/modules/novedades/queries";
import { FeedList } from "@/modules/novedades/feed-list";
import { formatDateTime, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Tarea" };

const LINKED: Record<string, { label: string; href: (id: string) => string }> = {
  crm_gyms: { label: "Gimnasio del CRM", href: (id) => `/crm/gimnasios/${id}` },
  crm_deals: { label: "Oportunidad del CRM", href: (id) => `/crm/oportunidades/${id}` },
  inbox_items: { label: "Nota", href: () => "/notas?ver=convertida" },
};

export default async function TaskPage({ params }: PageProps<"/tareas/[id]">) {
  const { supabase, userId } = await requireMember();
  const id = idOr404((await params).id);
  const [task, team, areas, comments, history, lastRead] = await Promise.all([
    getTask(supabase, id), listTeam(supabase), listAreas(supabase), listComments(supabase, "task", id),
    listFeed(supabase, { table: "tasks", rowId: id, limit: 30 }), getLastRead(supabase, userId),
  ]);
  if (!task) notFound();
  const who = (uid: string | null) => { const p = team.find((x) => x.id === uid); return p ? p.short_name || p.full_name : "Alguien"; };
  const linked = task.entity_type && task.entity_id ? LINKED[task.entity_type] : undefined;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link href="/tareas" className="inline-flex items-center gap-1 text-sm font-medium hover:text-brand-ink"><ChevronLeft className="size-4" />Tareas</Link>
        <TrashTaskButton id={task.id} title={task.title} />
      </div>
      <TaskHero task={task} today={todayISO()} team={team}>
        Creada por {who(task.created_by)} el {formatDateTime(task.created_at)}
        {linked && <> · <Link href={linked.href(task.entity_id!)} className="font-medium text-brand hover:underline">{linked.label}</Link></>}
      </TaskHero>

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-5">
          <TaskDetailForm task={task} team={team} areas={areas} />
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Comentarios <span className="font-normal text-fg-soft">· {comments.length}</span></h2>
            {comments.length > 0 && (
              <ul className="space-y-2">
                {comments.map((c) => (
                  <li key={c.id} className="flex gap-3">
                    <Avatar name={who(c.created_by)} />
                    <div className="min-w-0 flex-1 rounded-3xl rounded-tl-md border border-line bg-panel px-4 py-3">
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs text-fg-soft">
                      <span><span className="font-medium text-fg">{who(c.created_by)}</span> · {formatDateTime(c.created_at)}</span>
                      {c.created_by === userId && <TrashCommentButton id={c.id} taskId={task.id} />}
                    </div>
                    <p className="whitespace-pre-wrap">{c.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <CommentForm taskId={task.id} />
          </section>
        </div>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Historial</h2>
          <FeedList supabase={supabase} events={history} lastRead={lastRead} userId={userId} compact />
        </section>
      </div>
    </div>
  );
}
