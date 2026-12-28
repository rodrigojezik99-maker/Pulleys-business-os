import type { Metadata } from "next";
import { Fragment } from "react";
import { Package, UserRound } from "lucide-react";
import { PageHead, SectionTitle } from "@/components/ui";
import { requireMember } from "@/lib/supabase/server";
import { getIdentity } from "@/modules/identidad/queries";
import { NewNicheButton, NicheCard, VisionEditor } from "@/modules/identidad/forms";
import { listTeam } from "@/modules/tareas/queries";
import { timeAgo } from "@/lib/dates";

export const metadata: Metadata = { title: "Identidad" };

function Block({ icon: Icon, label, text }: { icon: typeof Package; label: string; text: string | null }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/35"><Icon className="size-5" /></span>
      <div><p className="text-sm text-fg-soft">{label}</p><p className={`whitespace-pre-wrap ${text ? "" : "text-fg-soft"}`}>{text || "Sin definir"}</p></div>
    </div>
  );
}

export default async function IdentidadPage() {
  const { supabase } = await requireMember();
  const [{ vision, visionUpdatedAt, visionUpdatedBy, niches }, team] = await Promise.all([getIdentity(supabase), listTeam(supabase)]);
  const who = team.find((t) => t.id === visionUpdatedBy);

  return (
    <div className="space-y-5">
      <PageHead title="Identidad" />

      <section className="relative overflow-clip rounded-3xl bg-deep p-6 text-white md:p-12">
        <VisionEditor vision={vision}>
          <p className="text-white/75">Hacia dónde vamos</p>
          {vision
            // Cada palabra entra detrás de la anterior.
            ? <p className="mt-3 max-w-4xl text-balance text-3xl font-semibold leading-tight tracking-tight md:text-5xl md:leading-[1.1]">{vision.split(/\s+/).map((w, i) => <Fragment key={i}><span className="rise inline-block" style={{ animationDelay: `${Math.min(i, 24) * 45}ms` }}>{w}</span>{" "}</Fragment>)}</p>
            : <p className="mt-3 text-2xl font-semibold">¿Qué queremos ser? Escribilo en una o dos frases.</p>}
          {vision && visionUpdatedAt && <p className="mt-5 text-sm text-white/75">Actualizada {timeAgo(visionUpdatedAt)}{who ? ` por ${who.short_name || who.full_name}` : ""}</p>}
        </VisionEditor>
      </section>

      <section>
        <SectionTitle>A quién le vendemos</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">
          {niches.map((n) => (
            <NicheCard key={n.id} niche={n}>
              <h3 className="text-2xl font-semibold leading-tight">{n.name}</h3>
              {n.specific_niche && <p className="mt-1 text-brand-ink">{n.specific_niche}</p>}
              <div className="mt-5 space-y-4">
                <Block icon={UserRound} label="Cliente ideal" text={n.ideal_client} />
                <Block icon={Package} label="Qué le ofrecemos" text={n.offer} />
              </div>
            </NicheCard>
          ))}
          <NewNicheButton />
        </div>
      </section>
    </div>
  );
}
