"use client";
import { useState } from "react";
import { Burst } from "@/components/burst";

/** Tilde redondo de tarea: se dibuja y suelta chispas al completar. */
export function Check({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  const [sparks, setSparks] = useState(0);
  return (
    <span className="check">
      <input type="checkbox" checked={checked} aria-label={label} onChange={() => { if (!checked) setSparks((n) => n + 1); onChange(); }} />
      <svg viewBox="0 0 24 24" aria-hidden><path d="M6.5 12.5l3.8 3.8 7.2-8" /></svg>
      {checked && sparks > 0 && <Burst key={sparks} />}
    </span>
  );
}
