"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Ellipsis, MessageCircle } from "lucide-react";
import { Burst } from "@/components/burst";
import { useRun } from "@/components/toast";
import { Avatar } from "@/components/ui";
import { moveDeal } from "./actions";
import { SHORT_LABEL, formatMoney, nextGroup, waLink, type Deal, type Lookup, type Stage } from "./constants";
import { NextStep } from "./next-step";
import { StageQuick } from "./stage-quick";
import { TagChips } from "./ui";

export type CardDeal = Pick<Deal, "id" | "stage" | "expected_mrr" | "currency" | "next_step" | "next_follow_up">;
export type CardGym = { id: string; name: string; city: string | null; needs?: string | null; owner: string | null; tags?: string[]; phone?: string | null };

/** Un gimnasio con lo único que importa ahora: qué sigue, y un botón para avanzarlo. */
export function DealCard({ gym, deal, lostReasons, today, stageLabel }: { gym: CardGym; deal: CardDeal | null; lostReasons: Lookup[]; today: string; stageLabel?: string }) {
  const [more, setMore] = useState(false);
  const meta = [stageLabel, gym.city, deal?.expected_mrr != null && `${formatMoney(deal.expected_mrr, deal.currency)} por mes`].filter(Boolean).join(" · ");
  const wa = waLink(gym.phone);
  return (
    <article className="flex h-full flex-col gap-3 rounded-3xl border border-line bg-panel p-4 md:p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Link href={`/crm/gimnasios/${gym.id}`} className="text-lg font-semibold leading-snug hover:text-brand-ink">{gym.name}</Link>
          {meta && <p className="text-sm text-fg-soft">{meta}</p>}
          {gym.needs && <p className="mt-0.5 line-clamp-2 text-sm">Necesita: {gym.needs}</p>}
          <TagChips tags={gym.tags} />
        </div>
        {wa && <a href={wa} target="_blank" rel="noreferrer" aria-label={`Escribirle a ${gym.name} por WhatsApp`} title="WhatsApp" className="tap grid size-9 place-items-center rounded-full bg-ok text-white"><MessageCircle className="size-4" /></a>}
        <Avatar name={gym.owner} />
      </div>
      {deal && deal.stage !== "perdido" && <NextStep key={`${deal.next_step}|${deal.next_follow_up}`} deal={deal} today={today} client={deal.stage === "ganado"} />}
      {deal && (
        <div className="mt-auto space-y-2">
          <div className="flex items-center gap-2">
            <Advance deal={deal} />
            <button type="button" aria-expanded={more} aria-label="Elegir otra etapa" title="Elegir otra etapa" onClick={() => setMore(!more)} className="ml-auto grid size-10 place-items-center rounded-full text-fg-soft hover:bg-muted"><Ellipsis className="size-5" /></button>
          </div>
          {more && <div className="rise"><StageQuick dealId={deal.id} stage={deal.stage} lostReasons={lostReasons} /></div>}
        </div>
      )}
    </article>
  );
}

/** Botón que pasa a la etapa siguiente. Al llegar a cliente, festeja. */
export function Advance({ deal }: { deal: Pick<CardDeal, "id" | "stage"> }) {
  const { pending, run } = useRun();
  const [party, setParty] = useState(0);
  const next = nextGroup(deal.stage);
  if (!next) return null;
  const from: Stage = deal.stage;
  const win = next.key === "cliente";
  return (
    <span className="relative inline-flex">
      <button type="button" disabled={pending} onClick={() => {
        if (win) setParty((n) => n + 1);
        run(() => moveDeal({ id: deal.id, stage: next.stage }), { ok: win ? "¡Nuevo cliente!" : `Pasó a ${next.label.toLowerCase()}`, undo: () => moveDeal({ id: deal.id, stage: from }), error: "No se pudo mover de etapa." });
      }} className={`group inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold disabled:opacity-60 ${win ? "bg-brand text-brand-fg" : "bg-deep text-white"}`}>
        {win ? "Ya es cliente" : `Pasar a ${SHORT_LABEL[next.key].toLowerCase()}`}
        <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
      </button>
      {party > 0 && <Burst key={party} count={24} distance={120} time={1} />}
    </span>
  );
}
