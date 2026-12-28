/** Piezas visuales que comparten todas las pantallas. */
export const card = "rounded-3xl border border-line bg-panel p-5 md:p-6";
/** Botón secundario, siempre con lugar para el dedo. */
export const pill = "inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2 text-sm font-medium hover:border-brand-ink hover:text-brand-ink disabled:opacity-50";
export const ghost = "inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-fg-soft hover:bg-muted hover:text-fg disabled:opacity-50";
/** Opción de una lista corta; con data-on queda elegida. */
export const chip = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-3.5 py-2 text-sm font-medium text-fg-soft hover:text-fg data-on:bg-deep data-on:text-white disabled:opacity-50";
export const darkChip = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/10 px-3.5 py-2 text-sm font-medium text-white/80 hover:bg-white/20 data-on:bg-brand data-on:text-brand-fg disabled:opacity-50";
export const darkField = "w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-base text-white outline-none placeholder:text-white/60 focus:border-brand focus:bg-white/15";

/** Título de la pantalla con sus pestañas y su acción principal. */
export function PageHead({ title, tabs, action }: { title: string; tabs?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {tabs && <div className="order-last w-full min-w-0 md:order-none md:w-auto">{tabs}</div>}
      {action && <div className="ml-auto">{action}</div>}
    </header>
  );
}

/** La portada oscura: lo más importante de la pantalla, dicho en una frase. */
export function Hero({ lead, note, aside, children }: { lead: React.ReactNode; note?: React.ReactNode; aside?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-clip rounded-3xl bg-deep p-5 text-white md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <div className="min-w-0 max-w-3xl">
          <p className="text-balance text-2xl font-semibold leading-tight tracking-tight md:text-4xl">{lead}</p>
          {note && <p className="mt-2 text-pretty text-white/75">{note}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function SectionTitle({ children, note, action }: { children: React.ReactNode; note?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <div><h2 className="text-lg font-semibold">{children}</h2>{note && <p className="text-sm text-fg-soft">{note}</p>}</div>
      {action}
    </div>
  );
}

/** Inicial de una persona. Sin nombre, un signo de pregunta: falta responsable. */
export function Avatar({ name, className = "size-9 text-sm" }: { name: string | null | undefined; className?: string }) {
  return (
    <span title={name ?? "Sin responsable"} aria-hidden
      className={`grid shrink-0 place-items-center rounded-full font-semibold ${name ? "bg-deep text-brand" : "border border-dashed border-fg-soft text-fg-soft"} ${className}`}>
      {name ? name.replace("@", "").slice(0, 1).toUpperCase() : "?"}
    </span>
  );
}
