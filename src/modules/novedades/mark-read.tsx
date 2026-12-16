"use client";
import { useEffect } from "react";
import { markFeedRead } from "./actions";

/** Marca Novedades como leídas unos segundos después de abrir la página. */
export function MarkFeedRead() {
  useEffect(() => {
    const t = setTimeout(() => void markFeedRead(), 3000);
    return () => clearTimeout(t);
  }, []);
  return null;
}
