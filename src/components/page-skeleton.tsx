/** Esqueleto que se muestra al instante mientras carga una pantalla. */
export function PageSkeleton({ title }: { title?: string }) {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Cargando">
      {title ? <h1 className="text-3xl font-semibold tracking-tight">{title}</h1> : <div className="shimmer h-9 w-48 rounded-full bg-muted" />}
      <div className="shimmer dim h-64 rounded-3xl bg-deep" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="shimmer h-36 rounded-3xl bg-panel" />)}
      </div>
    </div>
  );
}
