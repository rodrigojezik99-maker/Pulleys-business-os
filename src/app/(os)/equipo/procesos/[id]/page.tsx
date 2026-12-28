import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/supabase/server";
import { idOr404 } from "@/lib/ids";
import { getProcess, listAreas, listPeople } from "@/modules/equipo/queries";
import { ProcessForm, TrashProcessButton } from "@/modules/equipo/forms";
import { PROCESS_STATUS_LABEL, PROCESS_STATUS_STYLE, displayName } from "@/modules/equipo/constants";
import { formatDateTime } from "@/lib/dates";

export const metadata: Metadata = { title: "Proceso" };

export default async function ProcesoPage({ params, searchParams }: PageProps<"/equipo/procesos/[id]">) {
  const { supabase, userId } = await requireMember();
  const id = idOr404((await params).id);
  const editing = (await searchParams).editar === "1";
  const [process, areas, people] = await Promise.all([getProcess(supabase, id), listAreas(supabase), listPeople(supabase)]);
  if (!process) notFound();
  const person = (pid: string | null) => { const p = people.find((x) => x.id === pid); return p ? displayName(p) : null; };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/equipo/procesos" className="text-sm font-medium hover:text-brand-ink">‹ Procesos</Link>
          <h1 className="text-3xl font-semibold tracking-tight">{process.title}</h1>
          <p className="text-sm text-fg-soft">
            <span className={PROCESS_STATUS_STYLE[process.status]}>{PROCESS_STATUS_LABEL[process.status]}</span>
            {[areas.find((a) => a.id === process.area_id)?.name, person(process.owner_id) && `responsable ${person(process.owner_id)}`,
              `editado ${formatDateTime(process.updated_at)}${person(process.updated_by) ? ` por ${person(process.updated_by)}` : ""}`]
              .filter(Boolean).map((x) => ` · ${x}`).join("")}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={editing ? `/equipo/procesos/${id}` : `/equipo/procesos/${id}?editar=1`} className="tap rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-brand-fg">
            {editing ? "Ver" : "Editar"}
          </Link>
          <TrashProcessButton id={id} title={process.title} />
        </div>
      </div>

      {editing ? (
        <ProcessForm process={process} areas={areas} team={people} defaultOwner={userId} />
      ) : (
        <article className="rounded-3xl border border-line bg-panel p-5 md:p-8">
          {process.summary && <p className="mb-5 text-lg text-fg-soft">{process.summary}</p>}
          {process.body
            ? <div className="whitespace-pre-wrap leading-relaxed">{process.body}</div>
            : <p className="text-sm text-fg-soft">Este proceso todavía no tiene pasos escritos. Tocá Editar para completarlo.</p>}
        </article>
      )}
    </div>
  );
}
