"use client";
import { useEffect } from "react";
import { primaryButton } from "@/components/form";

/** Si una pantalla falla, el menú sigue andando y se puede reintentar. */
export default function PageError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="space-y-4 rounded-3xl border border-line bg-panel p-8 text-center">
      <div>
        <h1 className="text-lg font-semibold">No se pudo cargar esta pantalla</h1>
        <p className="mt-1 text-sm text-fg-soft">Puede ser la conexión. Probá de nuevo; el resto de la app sigue funcionando.</p>
      </div>
      <button type="button" onClick={retry} className={primaryButton}>Reintentar</button>
    </div>
  );
}
