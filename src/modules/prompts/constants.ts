export const PROMPT_CATEGORIES = ["ventas", "marketing", "contenido", "atencion", "producto", "operaciones", "otro"] as const;
export type PromptCategory = (typeof PROMPT_CATEGORIES)[number];
export const PROMPT_CATEGORY_LABEL: Record<PromptCategory, string> = {
  ventas: "Ventas",
  marketing: "Marketing",
  contenido: "Contenido",
  atencion: "Atención al cliente",
  producto: "Producto y código",
  operaciones: "Operaciones",
  otro: "Otro",
};

/** Sugerencias para el campo "Herramienta" (se puede escribir cualquier otra). */
export const PROMPT_TOOLS = ["Claude", "ChatGPT", "Gemini", "Midjourney", "Higgsfield"] as const;

export type Prompt = {
  id: string; title: string; body: string; use_case: string | null; category: PromptCategory;
  tool: string | null; created_at: string; created_by: string | null;
};

/** Filtra por texto (título, prompt, para qué sirve, herramienta), categoría y autor. */
export function filterPrompts(list: Prompt[], f: { q?: string; cat?: string; autor?: string }) {
  const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const words = f.q ? norm(f.q).split(/\s+/).filter(Boolean) : [];
  return list.filter((p) => {
    if (f.cat && p.category !== f.cat) return false;
    if (f.autor && p.created_by !== f.autor) return false;
    if (!words.length) return true;
    const text = norm([p.title, p.body, p.use_case ?? "", p.tool ?? ""].join(" "));
    return words.every((w) => text.includes(w));
  });
}
