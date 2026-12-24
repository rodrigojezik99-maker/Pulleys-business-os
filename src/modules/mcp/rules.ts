// Reglas puras del MCP. Sin imports de runtime para poder probarlas con node --test.

/** Única URL a la que se puede entregar el acceso: el callback de los conectores de Claude (web, escritorio y celular). */
export const CLAUDE_CALLBACK = "https://claude.ai/api/mcp/auth_callback";

/** Compara sin parámetros: la redirección final trae ?code=…&state=… */
export function isClaudeCallback(url: string | null | undefined) {
  if (!url || !URL.canParse(url)) return false;
  const u = new URL(url);
  return u.username === "" && u.password === "" && `${u.origin}${u.pathname}` === CLAUDE_CALLBACK;
}

export type Person = { id: string; full_name: string; short_name: string | null };

const plain = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
export const nameOf = (p: Person) => p.short_name || p.full_name;

/**
 * Encuentra a una persona del equipo por como se la nombra al hablar ("Miguel", "yo").
 * Si no hay una única coincidencia devuelve un error que Claude puede leer para volver a preguntar.
 */
export function findPerson(team: Person[], text: string, selfId: string): { id: string } | { error: string } {
  const q = plain(text);
  if (["yo", "mi", "mio", "mia"].includes(q)) return { id: selfId };
  const names = (p: Person) => [p.short_name, p.full_name].filter((n): n is string => !!n).map(plain);
  const exact = team.filter((p) => names(p).includes(q));
  const hits = exact.length ? exact : team.filter((p) => q && names(p).some((n) => n.split(/\s+/).some((w) => w.startsWith(q)) || n.startsWith(q)));
  if (hits.length === 1) return { id: hits[0].id };
  const list = (hits.length ? hits : team).map(nameOf).join(", ");
  return { error: hits.length ? `Hay más de una persona que coincide con "${text}": ${list}.` : `No hay nadie llamado "${text}" en el equipo. Las opciones son: ${list}.` };
}
