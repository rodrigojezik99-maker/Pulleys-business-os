export const PHASES = {
  crm: { title: "CRM comercial", phase: 1, what: "Gimnasios, pipeline de 10 etapas, seguimientos, alertas y métricas comerciales." },
  equipo: { title: "Equipo y organización", phase: 2, what: "Perfiles, organigrama, áreas y biblioteca de procesos." },
  instagram: { title: "Instagram e Inbox", phase: 3, what: "Publicaciones, estadísticas, comentarios, Inbox de DMs y conversión a oportunidades." },
  ads: { title: "Meta Ads", phase: 4, what: "Campañas, inversión y costo por prospecto, oportunidad y cliente." },
  marketing: { title: "Marketing y contenido", phase: 5, what: "Calendario editorial, biblioteca, ángulos de comunicación e inteligencia de contenido." },
  email: { title: "Email", phase: 6, what: "Bandeja de pulleysdev@gmail.com, asignación, notas y vínculo con el CRM." },
  finanzas: { title: "Finanzas", phase: 7, what: "Ingresos, egresos, inversiones, MRR, flujo de caja y reportes." },
  ia: { title: "Inteligencia Artificial", phase: 8, what: "Asistente con datos reales, biblioteca de conocimiento, aprobaciones e informes." },
} as const;

export function ModulePending({ module }: { module: keyof typeof PHASES }) {
  const m = PHASES[module];
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{m.title}</h1>
      <div className="rounded-xl border border-dashed border-line bg-panel p-8 text-center">
        <p className="font-medium">Este módulo se construye en la Fase {m.phase}.</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-fg-soft">{m.what}</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-fg-soft">No muestra datos de ejemplo: cuando esté listo, va a trabajar con información real.</p>
      </div>
    </div>
  );
}
