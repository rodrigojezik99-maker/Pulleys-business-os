"use client";
import { useLinkStatus } from "next/link";

/** Texto de un enlace que late mientras carga su destino. Va adentro de un <Link>. */
export function LinkPending({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "animate-pulse text-brand-ink" : ""}>{children}</span>;
}
