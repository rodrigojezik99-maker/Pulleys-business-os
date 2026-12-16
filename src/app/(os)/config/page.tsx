import Link from "next/link";

const ITEMS = [
  { href: "/config/usuarios", title: "Usuarios", text: "Rodra, Miguel y Felicitas: activar o desactivar acceso." },
  { href: "/config/sesiones", title: "Sesiones", text: "Dispositivos con sesión abierta y revocación." },
];

export default function ConfigPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Configuración</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        {ITEMS.map((i) => (
          <Link key={i.href} href={i.href} className="rounded-xl border border-line bg-panel p-4 hover:border-brand">
            <p className="font-medium">{i.title}</p>
            <p className="text-sm text-fg-soft">{i.text}</p>
          </Link>
        ))}
        <div className="rounded-xl border border-dashed border-line p-4">
          <p className="font-medium">Integraciones</p>
          <p className="text-sm text-fg-soft">Meta, Gmail, Claude y Higgsfield se conectan desde acá a partir de la Fase 3.</p>
        </div>
      </div>
    </div>
  );
}
