"use client";
import { useState } from "react";
import { Handshake, History, MessageSquarePlus, Pencil, SlidersHorizontal, StickyNote, UserPlus, type LucideIcon } from "lucide-react";
import { primaryButton } from "@/components/form";
import { Modal } from "@/components/modal";
import { pill } from "@/components/ui";
import { ActivityForm, ContactForm, DealDetailsForm, GymNotesForm, NewDealButton, PastStageForm } from "./detail-forms";
import { GymForm } from "./gym-form";
import { CustomizationForm } from "./customizations";
import type { Deal, Gym, Lookup, Plan } from "./constants";
import type { Profile } from "@/lib/types";

type Key = "interaccion" | "etapa" | "contacto" | "personalizacion" | "oportunidad" | "notas" | "datos";

/**
 * Botones de acción de la ficha. Cada formulario se abre en una ventana al tocar su botón,
 * así la ficha queda limpia (pedido de Ro).
 */
export function GymActions({ gym, deal, deals, team, plans, sources, tags, userId }: {
  gym: Gym; deal?: Deal; deals: Deal[]; team: Profile[]; plans: Plan[]; sources: Lookup[]; tags: string[]; userId: string;
}) {
  const [open, setOpen] = useState<Key | null>(null);
  const actions: { key: Key; label: string; icon: LucideIcon; show: boolean }[] = [
    { key: "interaccion", label: "Anotar contacto", icon: MessageSquarePlus, show: true },
    { key: "contacto", label: "Agregar persona", icon: UserPlus, show: true },
    { key: "personalizacion", label: "Personalización", icon: SlidersHorizontal, show: true },
    { key: "oportunidad", label: "Editar venta", icon: Handshake, show: !!deal },
    { key: "notas", label: "Necesidad y notas", icon: StickyNote, show: true },
    { key: "datos", label: "Datos del gimnasio", icon: Pencil, show: true },
    { key: "etapa", label: "Etapa anterior", icon: History, show: !!deal },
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
    <div className="flex flex-wrap gap-2">
      {actions.filter((a) => a.show).map(({ key, label, icon: Icon }, i) => (
        <button key={key} type="button" onClick={() => setOpen(key)} className={i === 0 ? `${primaryButton} inline-flex items-center gap-1.5` : pill}><Icon className="size-4" />{label}</button>
      ))}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? title[open] : ""} wide={open !== "contacto"}>
        <div className="space-y-3">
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
      </Modal>
    </div>
  );
}
