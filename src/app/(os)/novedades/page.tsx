import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getLastRead, listFeed } from "@/modules/novedades/queries";
import { FeedList } from "@/modules/novedades/feed-list";
import { MarkFeedRead } from "@/modules/novedades/mark-read";
import { listTeam } from "@/modules/tareas/queries";

export const metadata: Metadata = { title: "Novedades" };

export default async function NovedadesPage({ searchParams }: PageProps<"/novedades">) {
  const { supabase, userId } = await requireMember();
  const params = await searchParams;
  const persona = typeof params.persona === "string" ? params.persona : undefined;

  const [events, lastRead, team] = await Promise.all([
    listFeed(supabase, { actorId: persona, limit: 150 }),
    getLastRead(supabase, userId),
    listTeam(supabase),
  ]);

  return (
    <div className="space-y-6">
      <MarkFeedRead />
      <header>
        <h1 className="text-2xl font-semibold">Novedades</h1>
        <p className="text-sm text-fg-soft">Todo lo que cambió en la empresa, empezando por lo último. Los puntos azules son lo nuevo desde tu última visita.</p>
      </header>
      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="/novedades" className={`rounded-full border px-3 py-1 ${!persona ? "border-brand text-brand" : "border-line text-fg-soft"}`}>Todos</Link>
        {team.map((p) => (
          <Link key={p.id} href={`/novedades?persona=${p.id}`}
            className={`rounded-full border px-3 py-1 ${persona === p.id ? "border-brand text-brand" : "border-line text-fg-soft"}`}>
            {p.short_name || p.full_name}
          </Link>
        ))}
      </div>
      <FeedList supabase={supabase} events={events} lastRead={lastRead} userId={userId} />
    </div>
  );
}
