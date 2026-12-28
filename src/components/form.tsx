/** Estilos y piezas de formulario compartidos por todos los módulos. */
export const field = "w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand";
export const primaryButton = "rounded-full bg-brand px-5 py-2 text-sm font-semibold text-brand-fg disabled:opacity-60";

export function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="text-xs font-medium text-fg-soft">{label}</span>
      {children}
    </label>
  );
}

export function FormMessage({ state }: { state: { error?: string; ok?: boolean } }) {
  if (state.error) return <p className="text-sm text-danger">{state.error}</p>;
  if (state.ok) return <p className="text-sm text-ok">Guardado.</p>;
  return null;
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-fg-soft">{children}</p>;
}
