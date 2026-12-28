/** Esqueleto que se muestra al instante mientras carga una pantalla. */
export function PageSkeleton({ title }: { title?: string }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando">
      {title ? <h1 className="text-2xl font-semibold">{title}</h1> : <div className="shimmer h-8 w-48 rounded-lg bg-muted" />}
      <div className="shimmer h-9 w-full max-w-xl rounded-full bg-muted" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="shimmer h-24 rounded-xl bg-panel" />)}
      </div>
      <div className="shimmer h-64 rounded-xl bg-panel" />
    </div>
  );
}
