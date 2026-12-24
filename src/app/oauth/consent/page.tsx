import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireMember } from "@/lib/supabase/server";
import { ConsentForm } from "@/modules/mcp/consent-form";
import { isClaudeCallback } from "@/modules/mcp/rules";

export const metadata: Metadata = { title: "Conectar Claude" };

const CAN = ["Ver tareas, ideas del Inbox, CRM (incluye contactos) y calendario de Instagram", "Crear tareas y anotar ideas a tu nombre"];
const CANNOT = ["Editar ni borrar nada", "Publicar en Instagram", "Ver finanzas, objetivos ni mensajes de Instagram"];

function Problem({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg bg-muted p-3 text-sm text-danger">{children}</p>;
}

async function ConsentBody({ searchParams }: { searchParams: PageProps<"/oauth/consent">["searchParams"] }) {
  const { authorization_id: id } = await searchParams;
  const { supabase, profile } = await requireMember();
  if (typeof id !== "string") return <Problem>Falta el pedido de conexión. Empezá desde Claude, en Conectores.</Problem>;

  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id);
  if (error || !data) return <Problem>El pedido venció o ya se usó. Volvé a Claude y tocá Conectar de nuevo.</Problem>;
  if (!isClaudeCallback("redirect_uri" in data ? data.redirect_uri : data.redirect_url)) {
    return <Problem>Este pedido no viene de Claude, así que lo bloqueamos. No hace falta que hagas nada.</Problem>;
  }
  if (!("authorization_id" in data)) redirect(data.redirect_url);

  return (
    <div className="space-y-5 text-sm">
      <p>Claude va a entrar a Pulleys OS como <strong>{profile.short_name || profile.full_name}</strong> ({profile.email}).</p>
      <div>
        <p className="mb-1 font-medium">Va a poder</p>
        <ul className="list-disc space-y-1 pl-5 text-fg-soft">{CAN.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>
      <div>
        <p className="mb-1 font-medium">No va a poder</p>
        <ul className="list-disc space-y-1 pl-5 text-fg-soft">{CANNOT.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>
      <p className="text-xs text-fg-soft">El acceso se entrega a claude.ai. Lo cortás cuando quieras desde Configuración &gt; Sesiones.</p>
      <ConsentForm authorizationId={data.authorization_id} />
    </div>
  );
}

export default function ConsentPage({ searchParams }: PageProps<"/oauth/consent">) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-panel p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <Image src="/logo.png" alt="Logo de Pulleys" width={44} height={44} className="size-11 rounded-xl" priority />
          <h1 className="font-semibold">Conectar Claude con Pulleys OS</h1>
        </div>
        <Suspense fallback={<p className="text-sm text-fg-soft">Cargando el pedido…</p>}>
          <ConsentBody searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
