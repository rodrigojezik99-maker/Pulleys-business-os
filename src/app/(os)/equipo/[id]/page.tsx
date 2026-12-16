import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/supabase/server";
import { idOr404 } from "@/lib/ids";
import { getPerson, listAreas } from "@/modules/equipo/queries";
import { ProfileForm } from "@/modules/equipo/forms";
import { displayName } from "@/modules/equipo/constants";
import { listOpenTasks, listTeam } from "@/modules/tareas/queries";
import { TaskRow } from "@/modules/tareas/task-row";
import { listFeed, getLastRead } from "@/modules/novedades/queries";
import { FeedList } from "@/modules/novedades/feed-list";
import { EmptyState } from "@/components/form";
import { todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Persona" };

export default async function PersonPage({ params }: PageProps<"/equipo/[id]">) {
  const { supabase, userId } = await requireMember();
  const id = idOr404((await params).id);
  const [person, team, tasks, areas, feed, lastRead] = await Promise.all([
    getPerson(supabase, id), listTeam(supabase), listOpenTasks(supabase, { assigneeId: id }), listAreas(supabase),
    listFeed(supabase, { actorId: id, limit: 15 }), getLastRead(supabase, userId),
  ]);
  if (!person) notFound();
  const today = todayISO();
  const led = areas.filter((a) => a.lead_id === id);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/equipo" className="text-sm text-fg-soft hover:text-fg">← Equipo</Link>
        <h1 className="text-2xl font-semibold">{person.full_name}</h1>
        <p className="text-sm text-fg-soft">
          {[person.title, person.email, led.length ? `Lidera ${led.map((a) => a.name).join(", ")}` : null].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          <section className="space-y-2">
            <h2 className="font-semibold">Tareas abiertas de {displayName(person)} <span className="font-normal text-fg-soft">· {tasks.length}</span></h2>
            {tasks.length ? (
              <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
                {tasks.map((t) => <TaskRow key={t.id} task={t} team={team} overdue={!!t.due_date && t.due_date < today} />)}
              </ul>
            ) : <EmptyState>No tiene tareas abiertas.</EmptyState>}
          </section>
          <section className="space-y-2">
            <h2 className="font-semibold">Perfil</h2>
            <ProfileForm person={person} />
          </section>
        </div>
        <section className="space-y-2">
          <h2 className="font-semibold">Actividad reciente</h2>
          <FeedList supabase={supabase} events={feed} lastRead={lastRead} userId={userId} compact />
        </section>
      </div>
    </div>
  );
}
