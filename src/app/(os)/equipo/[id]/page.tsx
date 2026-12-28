import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Avatar } from "@/components/ui";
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
    <div className="space-y-5">
      <Link href="/equipo" className="inline-flex items-center gap-1 text-sm font-medium hover:text-brand-ink"><ChevronLeft className="size-4" />Equipo</Link>
      <section className="flex flex-wrap items-center gap-5 rounded-3xl bg-deep p-5 text-white md:p-8">
        <Avatar name={displayName(person)} className="pop size-20 !bg-brand text-4xl !text-brand-fg md:size-24" />
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight md:text-5xl">{person.full_name}</h1>
          <p className="mt-1 text-white/75">{[person.title, person.email, led.length ? `Lidera ${led.map((a) => a.name).join(", ")}` : null].filter(Boolean).join(" · ")}</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Tareas abiertas de {displayName(person)} <span className="font-normal text-fg-soft">· {tasks.length}</span></h2>
            {tasks.length ? (
              <ul className="divide-y divide-line overflow-clip rounded-3xl border border-line bg-panel">
                {tasks.map((t) => <TaskRow key={t.id} task={t} team={team} today={today} />)}
              </ul>
            ) : <EmptyState>No tiene tareas abiertas.</EmptyState>}
          </section>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Perfil</h2>
            <ProfileForm person={person} />
          </section>
        </div>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Actividad reciente</h2>
          <FeedList supabase={supabase} events={feed} lastRead={lastRead} userId={userId} compact />
        </section>
      </div>
    </div>
  );
}
