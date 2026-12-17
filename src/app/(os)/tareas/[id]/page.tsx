import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/supabase/server";
import { idOr404 } from "@/lib/ids";
import { getTask, listComments, listTeam } from "@/modules/tareas/queries";
import { CommentForm, TaskDetailForm, TrashCommentButton, TrashTaskButton } from "@/modules/tareas/detail-forms";
import { listAreas } from "@/modules/equipo/queries";
import { getLastRead, listFeed } from "@/modules/novedades/queries";
import { FeedList } from "@/modules/novedades/feed-list";
import { formatDateTime } from "@/lib/dates";

export const metadata: Metadata = { title: "Tarea" };

const LINKED: Record<string, { label: string; href: (id: string) => string }> = {
  crm_gyms: { label: "Gimnasio del CRM", href: (id) => `/crm/gimnasios/${id}` },
  crm_deals: { label: "Oportunidad del CRM", href: (id) => `/crm/oportunidades/${id}` },
  inbox_items: { label: "Nota del inbox", href: () => "/inbox?ver=convertida" },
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/tareas" className="text-sm text-fg-soft hover:text-fg">← Tareas</Link>
          <h1 className="text-2xl font-semibold">{task.title}</h1>
          <p className="text-sm text-fg-soft">
            Creada por {who(task.created_by)} el {formatDateTime(task.created_at)}
            {linked && <> · <Link href={linked.href(task.entity_id!)} className="text-brand-ink">{linked.label}</Link></>}
          </p>
        </div>
        <TrashTaskButton id={task.id} title={task.title} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          <TaskDetailForm task={task} team={team} areas={areas} />
          <section className="space-y-3">
            <h2 className="font-semibold">Comentarios <span className="font-normal text-fg-soft">· {comments.length}</span></h2>
            {comments.length > 0 && (
              <ul className="space-y-2">
                {comments.map((c) => (
                  <li key={c.id} className="rounded-xl border border-line bg-panel p-3">
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs text-fg-soft">
                      <span><span className="font-medium text-fg">{who(c.created_by)}</span> · {formatDateTime(c.created_at)}</span>
                      {c.created_by === userId && <TrashCommentButton id={c.id} taskId={task.id} />}
                    </div>
                    <p className="whitespace-pre-wrap text-sm">{c.body}</p>
                  </li>
                ))}
              </ul>
            )}
            <CommentForm taskId={task.id} />
          </section>
        </div>
        <section className="space-y-2">
          <h2 className="font-semibold">Historial</h2>
          <FeedList supabase={supabase} events={history} lastRead={lastRead} userId={userId} compact />
        </section>
      </div>
    </div>
  );
}
