"use client";
import { useState } from "react";
import { ActivityForm, ContactForm, DealDetailsForm, GymNotesForm, NewDealButton, PastStageForm } from "./detail-forms";
import { GymForm } from "./gym-form";
import { CustomizationForm } from "./customizations";
import type { Deal, Gym, Lookup, Plan } from "./constants";
import type { Profile } from "@/lib/types";

type Key = "interaccion" | "etapa" | "contacto" | "personalizacion" | "oportunidad" | "notas" | "datos";

/**
 * Botones de acción de la ficha. Cada formulario aparece solo al tocar su botón,
 * así la ficha queda limpia (pedido de Ro).
 */
export function GymActions({ gym, deal, deals, team, plans, sources, tags, userId }: {
  gym: Gym; deal?: Deal; deals: Deal[]; team: Profile[]; plans: Plan[]; sources: Lookup[]; tags: string[]; userId: string;
}) {
  const [open, setOpen] = useState<Key | null>(null);
  const actions: { key: Key; label: string; show: boolean }[] = [
    { key: "interaccion", label: "+ Registrar interacción", show: true },
    { key: "etapa", label: "+ Etapa anterior", show: !!deal },
    { key: "contacto", label: "+ Contacto", show: true },
    { key: "personalizacion", label: "+ Personalización", show: true },
    { key: "oportunidad", label: "Editar oportunidad", show: !!deal },
    { key: "notas", label: "Editar necesidad y notas", show: true },
    { key: "datos", label: "Editar datos del gimnasio", show: true },
  ];
  const title: Record<Key, string> = {
    interaccion: "Registrar una llamada, reunión o mensaje",
    etapa: "Registrar una etapa por la que pasó y no se cargó",
    contacto: "Agregar un contacto",
    personalizacion: "Registrar algo que se le cambió a este gimnasio (precio, condiciones…)",
    oportunidad: "Datos de la oportunidad",
    notas: "Necesidad y notas",
    datos: "Datos del gimnasio",
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {actions.filter((a) => a.show).map((a) => (
          <button key={a.key} type="button" onClick={() => setOpen(open === a.key ? null : a.key)}
            className={`rounded-lg border px-3 py-1.5 text-sm ${open === a.key ? "border-brand bg-brand/10 text-brand-ink" : "border-line hover:border-brand"}`}>
            {a.label}
          </button>
        ))}
      </div>
      {open && (
        <div className="space-y-3 rounded-xl border border-brand/40 bg-panel p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{title[open]}</h2>
            <button type="button" onClick={() => setOpen(null)} className="text-sm text-fg-soft">Cerrar</button>
          </div>
          {open === "interaccion" && <ActivityForm gymId={gym.id} deals={deals} />}
          {open === "etapa" && deal && <PastStageForm dealId={deal.id} />}
          {open === "contacto" && <ContactForm gymId={gym.id} />}
          {open === "personalizacion" && <CustomizationForm gymId={gym.id} />}
          {open === "oportunidad" && deal && (
            <>
              <DealDetailsForm deal={deal} team={team} plans={plans} />
              <div className="border-t border-line pt-2"><NewDealButton gymId={gym.id} /></div>
            </>
          )}
          {open === "notas" && <GymNotesForm id={gym.id} needs={gym.needs} notes={gym.notes} />}
          {open === "datos" && <GymForm gym={gym} sources={sources} team={team} defaultOwner={userId} tags={tags} />}
        </div>
      )}
    </section>
  );
}
