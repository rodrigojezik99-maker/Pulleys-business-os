/** Esqueleto que se muestra al instante mientras carga una pantalla. */
export function PageSkeleton({ title }: { title?: string }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando">
      {title ? <h1 className="text-2xl font-semibold">{title}</h1> : <div className="h-8 w-48 animate-pulse rounded-lg bg-muted" />}
      <div className="h-9 w-full max-w-xl animate-pulse rounded-lg bg-muted" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-panel" />)}
      </div>
      <div className="h-64 animate-pulse rounded-xl bg-panel" />
    </div>
  );
}
