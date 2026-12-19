import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { listPrompts } from "@/modules/prompts/queries";
import { filterPrompts, PROMPT_CATEGORIES, PROMPT_CATEGORY_LABEL } from "@/modules/prompts/constants";
import { NewPromptButton, PromptCard } from "@/modules/prompts/forms";
import { listTeam } from "@/modules/tareas/queries";
import { EmptyState, field } from "@/components/form";
import { timeAgo } from "@/lib/dates";

export const metadata: Metadata = { title: "Prompts" };

const chip = (active: boolean) => `rounded-full border px-2.5 py-1 ${active ? "border-brand bg-brand/10 text-brand-ink" : "border-line text-fg-soft hover:text-fg"}`;

export default async function PromptsPage({ searchParams }: PageProps<"/prompts">) {
  const { supabase, userId } = await requireMember();
  const sp = await searchParams;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  const q = str(sp.q), cat = str(sp.cat), autor = str(sp.autor);
  const [all, team] = await Promise.all([listPrompts(supabase), listTeam(supabase)]);
  const items = filterPrompts(all, { q, cat, autor });
  const name = (id: string | null) => { const p = team.find((t) => t.id === id); return p ? p.short_name || p.full_name : null; };
  const href = (o: { cat?: string; autor?: string }) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (o.cat) s.set("cat", o.cat);
    if (o.autor) s.set("autor", o.autor);
    const t = s.toString();
    return t ? `/prompts?${t}` : "/prompts";
  };
  const used = PROMPT_CATEGORIES.filter((c) => all.some((p) => p.category === c));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Prompts</h1>
          <p className="text-sm text-fg-soft">Cuando un prompt te dé buen resultado, guardalo acá para que lo usemos todos.</p>
        </div>
        <NewPromptButton />
      </header>

      {all.length > 0 && (
        <div className="space-y-2.5">
          <form action="/prompts" className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-soft" />
            <input name="q" type="search" defaultValue={q} placeholder="Buscar en título, prompt o herramienta…" className={`${field} pl-9 text-base md:text-sm`} />
            {cat && <input type="hidden" name="cat" value={cat} />}
            {autor && <input type="hidden" name="autor" value={autor} />}
          </form>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-fg-soft">Categoría:</span>
            <Link href={href({ autor })} className={chip(!cat)}>Todas</Link>
            {used.map((c) => <Link key={c} href={href({ cat: c, autor })} className={chip(cat === c)}>{PROMPT_CATEGORY_LABEL[c]}</Link>)}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-fg-soft">Anotado por:</span>
            <Link href={href({ cat })} className={chip(!autor)}>Todos</Link>
            {team.map((t) => <Link key={t.id} href={href({ cat, autor: t.id })} className={chip(autor === t.id)}>{t.id === userId ? "Yo" : t.short_name || t.full_name}</Link>)}
          </div>
        </div>
      )}

      {all.length === 0 ? (
        <EmptyState>Todavía no hay prompts guardados. Tocá &quot;Nuevo prompt&quot; y pegá el primero que te haya servido.</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>Ningún prompt coincide con la búsqueda. <Link href="/prompts" className="text-brand-ink underline">Ver todos</Link></EmptyState>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {items.map((p) => (
            <li key={p.id}>
              <PromptCard prompt={p} meta={<>
                <span className="text-fg">{PROMPT_CATEGORY_LABEL[p.category]}</span>
                {p.tool && <span>{p.tool}</span>}
                <span>Anotado {timeAgo(p.created_at)}{name(p.created_by) ? ` por ${name(p.created_by)}` : ""}</span>
              </>} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
