import Link from "next/link";
import { ArrowRight, Bell, MonitorSmartphone, Plug, Users } from "lucide-react";
import { PageHead } from "@/components/ui";

const ITEMS = [
  { href: "/config/usuarios", icon: Users, title: "Usuarios", text: "Quién puede entrar a Pulleys OS." },
  { href: "/config/sesiones", icon: MonitorSmartphone, title: "Sesiones", text: "Dispositivos con la sesión abierta y cómo cerrarlas." },
  { href: "/notificaciones", icon: Bell, title: "Notificaciones", text: "Avisos en el celular y todo lo que te asignaron." },
  { href: "/marketing/estadisticas", icon: Plug, title: "Instagram", text: "Conectar o desconectar la cuenta de Pulleys." },
];

export default function ConfigPage() {
  return (
    <div className="space-y-5">
      <PageHead title="Configuración" />
      <div className="grid gap-4 sm:grid-cols-2">
        {ITEMS.map(({ href, icon: Icon, title, text }) => (
          <Link key={href} href={href} className="tap group flex items-center gap-4 rounded-3xl border border-line bg-panel p-5 hover:border-brand-ink">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-deep text-brand transition-[rotate] duration-500 [transition-timing-function:var(--spring)] group-hover:rotate-[-12deg]"><Icon className="size-6" /></span>
            <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{title}</span><span className="block text-fg-soft">{text}</span></span>
            <ArrowRight className="size-5 shrink-0 text-fg-soft transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        ))}
      </div>
    </div>
  );
}
