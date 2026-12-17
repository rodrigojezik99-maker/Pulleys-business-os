import type { Metadata } from "next";
import { Compass, Crosshair, Package, UserRound } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { getIdentity } from "@/modules/identidad/queries";
import { NewNicheButton, NicheCard, VisionEditor } from "@/modules/identidad/forms";
import { listTeam } from "@/modules/tareas/queries";
import { timeAgo } from "@/lib/dates";

export const metadata: Metadata = { title: "Identidad" };

function Block({ icon: Icon, label, text }: { icon: typeof Package; label: string; text: string | null }) {
  return (
    <div className="space-y-0.5">
      <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-fg-soft"><Icon className="size-3.5 text-brand-ink" />{label}</p>
      <p className={`whitespace-pre-wrap text-sm ${text ? "" : "text-fg-soft"}`}>{text || "Sin definir"}</p>
    </div>
  );
}

export default async function IdentidadPage() {
  const { supabase } = await requireMember();
  const [{ vision, visionUpdatedAt, visionUpdatedBy, niches }, team] = await Promise.all([getIdentity(supabase), listTeam(supabase)]);
  const who = team.find((t) => t.id === visionUpdatedBy);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Identidad</h1>
        <p className="text-sm text-fg-soft">Quiénes somos, a quién le vendemos y hacia dónde vamos.</p>
      </header>

      <section className="rounded-2xl border border-brand/40 bg-gradient-to-br from-brand/10 to-transparent p-5">
        <VisionEditor vision={vision}>
          <p className="flex items-center gap-2 text-sm font-semibold"><Compass className="size-4 text-brand-ink" />Visión <span className="font-normal text-fg-soft">· nuestro norte</span></p>
          {vision
            ? <p className="mt-2 whitespace-pre-wrap text-xl font-semibold leading-snug">{vision}</p>
            : <p className="mt-2 text-sm text-fg-soft">Todavía no hay visión. ¿Qué queremos ser? Escribila en una o dos frases.</p>}
          {vision && visionUpdatedAt && (
            <p className="mt-2 text-xs text-fg-soft">Actualizada {timeAgo(visionUpdatedAt)}{who ? ` por ${who.short_name || who.full_name}` : ""}</p>
          )}
        </VisionEditor>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Crosshair className="size-4 text-brand-ink" />Nichos
          <span className="text-xs font-normal text-fg-soft">a quién apuntamos y qué le ofrecemos</span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {niches.map((n) => (
            <NicheCard key={n.id} niche={n}>
              <p className="text-lg font-semibold">{n.name}</p>
              {n.specific_niche && <p className="text-sm text-brand-ink">{n.specific_niche}</p>}
              <div className="mt-3 space-y-3">
                <Block icon={UserRound} label="Cliente ideal" text={n.ideal_client} />
                <Block icon={Package} label="Producto u oferta" text={n.offer} />
              </div>
            </NicheCard>
          ))}
          <NewNicheButton />
        </div>
      </section>
    </div>
  );
}
