import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/supabase/server";
import { getGymTags, getLookups, listGyms } from "@/modules/crm/queries";
import { listTeam } from "@/modules/tareas/queries";
import { CrmNav, TagChips, field } from "@/modules/crm/ui";
import { GROUPS, groupOf, isOpen, type Stage } from "@/modules/crm/constants";
import { QuickAddProspect } from "@/modules/crm/quick-add";
import { StageQuick } from "@/modules/crm/stage-quick";
import { formatDate, todayISO } from "@/lib/dates";

export const metadata: Metadata = { title: "Gimnasios" };

export default async function GymsPage({ searchParams }: PageProps<"/crm/gimnasios">) {
  const { supabase } = await requireMember();
  const p = await searchParams;
  const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  const filters = { q: str(p.q), ownerId: str(p.responsable), sourceId: str(p.fuente) };
  const tagFilter = str(p.etiqueta);
  const stageFilter = GROUPS.find((g) => g.key === str(p.etapa))?.key;
  const [allGyms, team, { sources, lostReasons }, tagMap] = await Promise.all([listGyms(supabase, filters), listTeam(supabase), getLookups(supabase), getGymTags(supabase)]);
  const allTags = [...new Set([...tagMap.values()].flat())].sort();
  // La etapa de un gimnasio es la de su oportunidad principal (la abierta, o la ganada, o la primera).
  const mainStage = (g: (typeof allGyms)[number]): Stage | undefined =>
    (g.deals.find((d) => isOpen(d.stage)) ?? g.deals.find((d) => d.stage === "ganado") ?? g.deals[0])?.stage;
  const gyms = allGyms
    .filter((g) => !tagFilter || tagMap.get(g.id)?.includes(tagFilter))
    .filter((g) => { if (!stageFilter) return true; const s = mainStage(g); return !!s && groupOf(s).key === stageFilter; });
  const today = todayISO();
  const name = (id: string | null) => { const t = team.find((x) => x.id === id); return t ? t.short_name || t.full_name : "—"; };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">CRM</h1>
      <CrmNav active="/crm/gimnasios" />
      <QuickAddProspect />
      <form className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto_auto]">
        <input name="q" defaultValue={filters.q} placeholder="Buscar por nombre, ciudad o Instagram" className={field} />
        <select name="etapa" defaultValue={stageFilter ?? ""} className={field}>
          <option value="">Todas las etapas</option>
          {GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
        </select>
        <select name="responsable" defaultValue={filters.ownerId ?? ""} className={field}>
          <option value="">Todos los responsables</option>
          {team.map((t) => <option key={t.id} value={t.id}>{t.short_name || t.full_name}</option>)}
        </select>
        <select name="fuente" defaultValue={filters.sourceId ?? ""} className={field}>
          <option value="">Cómo llegó: todos</option>
          {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select name="etiqueta" defaultValue={tagFilter ?? ""} className={field}>
          <option value="">Todas las etiquetas</option>
          {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <button className="rounded-lg border border-line px-4 py-2 text-sm">Filtrar</button>
      </form>

      <p className="text-sm text-fg-soft">{gyms.length} gimnasios</p>
      <div className="overflow-x-auto rounded-xl border border-line bg-panel">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-muted text-left text-fg-soft">
            <tr>
              <th className="px-4 py-2 font-medium">Gimnasio</th>
              <th className="px-4 py-2 font-medium">Contacto</th>
              <th className="px-4 py-2 font-medium">Etapa</th>
              <th className="px-4 py-2 font-medium">Cómo llegó</th>
              <th className="px-4 py-2 font-medium">Responsable</th>
              <th className="px-4 py-2 font-medium">Próximo paso</th>
              <th className="px-4 py-2 font-medium">Primer contacto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {gyms.map((g) => {
              const deal = g.deals.find((d) => isOpen(d.stage)) ?? g.deals.find((d) => d.stage === "ganado") ?? g.deals[0];
              const contact = g.contacts.find((c) => c.is_primary) ?? g.contacts[0];
              const fu = deal?.next_follow_up;
              return (
                <tr key={g.id} className="hover:bg-muted/50">
                  <td className="px-4 py-2">
                    <Link href={`/crm/gimnasios/${g.id}`} title="Abrir ficha" className="font-medium text-brand-ink hover:underline">{g.name} ›</Link>
                    <p className="text-xs text-fg-soft">{[g.city, g.instagram && `@${g.instagram}`].filter(Boolean).join(" · ")}</p>
                    <TagChips tags={tagMap.get(g.id)} />
                  </td>
                  <td className="px-4 py-2">{contact ? <>{contact.name}<p className="text-xs text-fg-soft">{contact.phone || contact.email}</p></> : <span className="text-fg-soft">—</span>}</td>
                  <td className="px-4 py-2">{deal ? <StageQuick dealId={deal.id} stage={deal.stage} lostReasons={lostReasons} /> : "—"}</td>
                  <td className="px-4 py-2 text-fg-soft">{sources.find((s) => s.id === g.source_id)?.name ?? "—"}</td>
                  <td className="px-4 py-2">{name(g.owner_id)}</td>
                  <td className="px-4 py-2"><span className={fu && fu < today ? "font-medium text-danger" : ""}>{fu ? formatDate(fu) : "—"}</span>{deal?.next_step && <p className="text-xs text-fg-soft">{deal.next_step}</p>}</td>
                  <td className="px-4 py-2 text-fg-soft">{formatDate(g.entered_on)}</td>
                </tr>
              );
            })}
            {!gyms.length && <tr><td colSpan={7} className="px-4 py-8 text-center text-fg-soft">No hay gimnasios que coincidan.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
