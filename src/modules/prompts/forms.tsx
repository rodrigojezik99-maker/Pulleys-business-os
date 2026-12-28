"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Check, ChevronDown, ChevronUp, Copy, Pencil, Plus, Search, Sparkles, Trash2, X } from "lucide-react";
import { Field, field, primaryButton } from "@/components/form";
import { savePrompt, trashPrompt, type FormState } from "./actions";
import { filterPrompts, PROMPT_CATEGORIES, PROMPT_CATEGORY_LABEL, PROMPT_TOOLS, type Prompt } from "./constants";

const ghost = "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-fg-soft hover:bg-muted hover:text-fg disabled:opacity-50";

function PromptForm({ prompt, onDone }: { prompt?: Prompt; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePrompt.bind(null, prompt?.id ?? null), {});
  useEffect(() => { if (state.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="space-y-3">
      <Field label="Título">
        <input name="title" required maxLength={200} defaultValue={prompt?.title} autoFocus
          placeholder="Ej.: Primer mensaje a un dueño de gimnasio por Instagram" className={`${field} text-base md:text-sm`} />
      </Field>
      <Field label="Prompt">
        <textarea name="body" required rows={8} maxLength={20000} defaultValue={prompt?.body}
          placeholder="Pegá acá el prompt tal cual lo usaste." className={`${field} resize-y font-mono text-[13px]`} />
      </Field>
      <Field label="Para qué sirve o qué resultado dio (opcional)">
        <textarea name="use_case" rows={2} maxLength={2000} defaultValue={prompt?.use_case ?? ""}
          placeholder="Ej.: Arma 3 versiones del mensaje; la segunda casi siempre sirve sin tocarla." className={`${field} resize-y`} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Categoría">
          <select name="category" defaultValue={prompt?.category ?? "otro"} className={field}>
            {PROMPT_CATEGORIES.map((c) => <option key={c} value={c}>{PROMPT_CATEGORY_LABEL[c]}</option>)}
          </select>
        </Field>
        <Field label="Herramienta (opcional)">
          <input name="tool" maxLength={60} list="prompt-tools" defaultValue={prompt?.tool ?? ""} placeholder="Claude, ChatGPT…" className={field} />
          <datalist id="prompt-tools">{PROMPT_TOOLS.map((t) => <option key={t} value={t} />)}</datalist>
        </Field>
      </div>
      <div className="flex items-center gap-3 pt-1">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : prompt ? "Guardar" : "Guardar prompt"}</button>
        <button type="button" onClick={onDone} className={ghost}>Cancelar</button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
      </div>
    </form>
  );
}

/** Botón "Nuevo prompt": el formulario aparece solo al tocarlo. */
export function NewPromptButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} className={`${primaryButton} inline-flex items-center gap-1.5`}>
        <Plus className="size-4" />Nuevo prompt
      </button>
      {open && (
        <div className="w-full rounded-xl border border-brand/40 bg-panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Nuevo prompt</h2>
            <button type="button" aria-label="Cerrar" onClick={() => setOpen(false)} className="text-fg-soft hover:text-fg"><X className="size-5" /></button>
          </div>
          <PromptForm onDone={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}

/** Copia el prompt al portapapeles y muestra "Copiado" un momento. */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); } catch { /* sin permiso de portapapeles */ } }}
      className={`${ghost} ${copied ? "text-ok" : "text-brand-ink"}`}>
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{copied ? "Copiado" : "Copiar"}
    </button>
  );
}

/** Tarjeta de un prompt: se ve el comienzo; "Ver completo" lo despliega. Copiar siempre a mano. */
export function PromptCard({ prompt, meta }: { prompt: Prompt; meta: React.ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const long = prompt.body.length > 280 || prompt.body.split("\n").length > 4;

  if (editing) return <div className="p-3"><PromptForm prompt={prompt} onDone={() => setEditing(false)} /></div>;

  return (
    <div className="space-y-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium leading-snug">{prompt.title}</p>
          {prompt.use_case && <p className="mt-0.5 whitespace-pre-wrap text-sm text-fg-soft">{prompt.use_case}</p>}
        </div>
        <CopyButton text={prompt.body} />
      </div>
      <pre className={`whitespace-pre-wrap break-words rounded-lg bg-muted p-2.5 font-mono text-[13px] leading-relaxed ${expanded ? "" : "line-clamp-4"}`}>{prompt.body}</pre>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex flex-wrap gap-x-3 text-xs text-fg-soft">{meta}</div>
        <div className="flex flex-wrap items-center gap-1">
          {long && (
            <button type="button" onClick={() => setExpanded(!expanded)} className={ghost}>
              {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}{expanded ? "Ver menos" : "Ver completo"}
            </button>
          )}
          <button type="button" disabled={pending} onClick={() => setEditing(true)} className={ghost}><Pencil className="size-3.5" />Editar</button>
          <button type="button" disabled={pending} className={`${ghost} hover:text-danger`} onClick={() => {
            if (!confirm("¿Eliminar este prompt?")) return;
            start(async () => { try { setError(null); await trashPrompt(prompt.id); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo."); } });
          }}><Trash2 className="size-3.5" />Eliminar</button>
        </div>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

const chip = (active: boolean) => `rounded-full border px-2.5 py-1 ${active ? "border-brand bg-brand font-medium text-brand-fg" : "border-line bg-panel text-fg-soft hover:text-fg"}`;

/** Desplegable "Prompts" dentro de Equipo > Procesos: buscar, filtrar, copiar y cargar prompts. */
export function PromptsPanel({ prompts, people, userId }: { prompts: Prompt[]; people: { id: string; name: string }[]; userId: string }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>();
  const [autor, setAutor] = useState<string>();
  const items = filterPrompts(prompts, { q, cat, autor });
  const name = (id: string | null) => people.find((p) => p.id === id)?.name ?? null;
  const used = PROMPT_CATEGORIES.filter((c) => prompts.some((p) => p.category === c));
  const authors = people.filter((p) => prompts.some((x) => x.created_by === p.id));

  return (
    <details className="group rounded-xl border border-line bg-panel">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <Sparkles className="size-4 text-brand-ink" />
        <span className="font-semibold">Prompts</span>
        <span className="text-sm text-fg-soft">· {prompts.length}</span>
        <span className="hidden flex-1 text-xs text-fg-soft sm:inline">los prompts que nos dieron buen resultado</span>
        <ChevronDown className="ml-auto size-4 text-fg-soft transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-line p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          {prompts.length > 0 && (
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-soft" />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en título, prompt o herramienta…" className={`${field} pl-9 text-base md:text-sm`} />
            </div>
          )}
          <NewPromptButton />
        </div>
        {prompts.length > 0 && (
          <div className="space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-fg-soft">Categoría:</span>
              <button type="button" onClick={() => setCat(undefined)} className={chip(!cat)}>Todas</button>
              {used.map((c) => <button type="button" key={c} onClick={() => setCat(c)} className={chip(cat === c)}>{PROMPT_CATEGORY_LABEL[c]}</button>)}
            </div>
            {authors.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-fg-soft">Anotado por:</span>
                <button type="button" onClick={() => setAutor(undefined)} className={chip(!autor)}>Todos</button>
                {authors.map((p) => <button type="button" key={p.id} onClick={() => setAutor(p.id)} className={chip(autor === p.id)}>{p.id === userId ? "Yo" : p.name}</button>)}
              </div>
            )}
          </div>
        )}
        {prompts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-fg-soft">Todavía no hay prompts. Tocá &quot;Nuevo prompt&quot; y pegá el primero que te haya servido.</p>
        ) : items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-fg-soft">Ningún prompt coincide con la búsqueda.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {items.map((p) => (
              <li key={p.id}>
                <PromptCard prompt={p} meta={<>
                  <span className="text-fg">{PROMPT_CATEGORY_LABEL[p.category]}</span>
                  {p.tool && <span>{p.tool}</span>}
                  <span>{name(p.created_by) ? `Anotado por ${name(p.created_by)}` : "Anotado"}</span>
                </>} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
