import { notFound } from "next/navigation";
import { z } from "zod";

/** Valida un id de la URL; si no es un UUID, la página no existe. */
export function idOr404(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  return id;
}
