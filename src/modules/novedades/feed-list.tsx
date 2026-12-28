import Link from "next/link";
import type { Db } from "@/lib/types";
import { formatDateTime, timeAgo, TZ } from "@/lib/dates";
import { describe } from "./describe";
import type { FeedEvent } from "./queries";

async function loadTitles(supabase: Db, events: FeedEvent[]) {
  const taskIds = [...new Set(events.filter((e) => e.table_name === "tasks" && e.row_id).map((e) => e.row_id!))];
  const titles = new Map<string, string>();
  if (taskIds.length) {
    const { data } = await supabase.from("tasks").select("id, title").in("id", taskIds);
    data?.forEach((t: { id: string; title: string }) => titles.set(t.id, t.title));
  }
  return titles;
}

const dayKey = (ts: string) =>
  new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(new Date(ts));

export async function FeedList({
  supabase, events, lastRead, userId, compact = false,
}: { supabase: Db; events: FeedEvent[]; lastRead: string | null; userId: string; compact?: boolean }) {
  if (!events.length) {
    return <p className="rounded-3xl border border-dashed border-line p-6 text-center text-sm text-fg-soft">Todavía no hay actividad registrada.</p>;
  }
  const titles = await loadTitles(supabase, events);
  const groups = new Map<string, FeedEvent[]>();
  for (const e of events) {
    const k = dayKey(e.created_at);
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }

  return (
    <div className="space-y-6">
      {[...groups.entries()].map(([day, items]) => (
        <section key={day}>
          {!compact && <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-fg-soft">{day}</h3>}
          <ul className="divide-y divide-line overflow-clip rounded-3xl border border-line bg-panel">
            {items.map((e) => {
              const { text, link } = describe(e, titles);
              const unread = e.actor_id !== userId && (!lastRead || e.created_at > lastRead);
              const body = (
                <>
                  <span className="font-medium">{e.actor_id === userId ? "Vos" : e.actor_name ?? "Sistema"}</span>{" "}
                  <span className="text-fg-soft">{text}</span>
                </>
              );
              return (
                <li key={e.id} className="flex items-start gap-3 px-4 py-3 text-sm">
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${unread ? "bg-brand" : "bg-transparent"}`} />
                  <div className="min-w-0 flex-1">{link ? <Link href={link} className="hover:underline">{body}</Link> : body}</div>
                  <time className="shrink-0 text-xs text-fg-soft" title={formatDateTime(e.created_at)}>{timeAgo(e.created_at)}</time>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
