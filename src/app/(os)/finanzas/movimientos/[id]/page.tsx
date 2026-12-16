import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/supabase/server";
import { idOr404 } from "@/lib/ids";
import { getLookups, getMovement } from "@/modules/finanzas/queries";
import { MovementForm, ReceiptLink, TrashMovementButton } from "@/modules/finanzas/forms";
import { TYPE_LABEL } from "@/modules/finanzas/constants";
import { listTeam } from "@/modules/tareas/queries";
import { getLastRead, listFeed } from "@/modules/novedades/queries";
import { FeedList } from "@/modules/novedades/feed-list";
import { formatDateTime, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Movimiento" };

export default async function MovimientoPage({ params }: PageProps<"/finanzas/movimientos/[id]">) {
  const { supabase, userId } = await requireMember();
  const id = idOr404((await params).id);
  const [movement, lookups, team, history, lastRead] = await Promise.all([
    getMovement(supabase, id), getLookups(supabase), listTeam(supabase),
    listFeed(supabase, { table: "fin_movements", rowId: id, limit: 20 }), getLastRead(supabase, userId),
  ]);
  if (!movement) notFound();
  const who = team.find((p) => p.id === movement.created_by);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/finanzas/movimientos" className="text-sm text-fg-soft hover:text-fg">← Movimientos</Link>
          <h1 className="text-2xl font-semibold">{movement.description}</h1>
          <p className="text-sm text-fg-soft">
            {TYPE_LABEL[movement.type]} · cargado por {who ? who.short_name || who.full_name : "—"} el {formatDateTime(movement.created_at)}
          </p>
          {movement.receipt_path && movement.receipt_name && <ReceiptLink id={movement.id} name={movement.receipt_name} />}
        </div>
        <TrashMovementButton id={movement.id} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[3fr_1fr]">
        <MovementForm movement={movement} lookups={lookups} today={todayISO()} />
        <section className="space-y-2">
          <h2 className="font-semibold">Registro de cambios</h2>
          <FeedList supabase={supabase} events={history} lastRead={lastRead} userId={userId} compact />
        </section>
      </div>
    </div>
  );
}
