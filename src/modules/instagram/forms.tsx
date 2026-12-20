"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Check, ExternalLink, Pencil, Plus, RotateCcw, Send, Trash2, Upload, X } from "lucide-react";
import { Field, field, primaryButton } from "@/components/form";
import type { Profile } from "@/lib/types";
import { disconnectInstagram, saveIgPost, setIgPostStatus, trashIgPost, type FormState } from "./actions";
import { IG_FORMATS, IG_FORMAT_LABEL, IG_PILLARS, IG_STATUS_LABEL, IG_STATUS_STYLE, toLocalInput, type IgPost } from "./constants";

const ghost = "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-fg-soft hover:bg-muted hover:text-fg disabled:opacity-50";
const name = (team: Profile[], id: string | null) => { const p = team.find((t) => t.id === id); return p ? p.short_name || p.full_name : null; };

export function StatusBadge({ status }: { status: IgPost["status"] }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${IG_STATUS_STYLE[status]}`}>{IG_STATUS_LABEL[status]}</span>;
}

function IgPostForm({ post, team, userId, onDone }: { post?: IgPost; team: Profile[]; userId: string; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveIgPost.bind(null, post?.id ?? null), {});
  const [caption, setCaption] = useState(post?.caption ?? "");
  useEffect(() => { if (state.ok) onDone(); }, [state, onDone]);
  const locked = post && (post.status === "aprobado" || post.status === "publicado" || post.status === "descartado");
  return (
    <form action={action} className="space-y-3">
      <Field label="Idea o título">
        <input name="title" required maxLength={200} defaultValue={post?.title} autoFocus
          placeholder="Ej.: 3 errores que hacen perder socios en enero" className={`${field} text-base md:text-sm`} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Formato">
          <select name="format" defaultValue={post?.format ?? "post"} className={field}>
            {IG_FORMATS.map((f) => <option key={f} value={f}>{IG_FORMAT_LABEL[f]}</option>)}
          </select>
        </Field>
        <Field label="Pilar (opcional)">
          <input name="pillar" maxLength={80} list="ig-pillars" defaultValue={post?.pillar ?? ""} placeholder="Educativo, Producto…" className={field} />
          <datalist id="ig-pillars">{IG_PILLARS.map((t) => <option key={t} value={t} />)}</datalist>
        </Field>
        {!locked && (
          <Field label="Estado">
            <select name="status" defaultValue={post?.status ?? "idea"} className={field}>
              <option value="idea">Idea</option>
              <option value="preparacion">En preparación</option>
              <option value="revision">Para aprobar</option>
            </select>
          </Field>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Fecha y hora de publicación (opcional)">
          <input type="datetime-local" name="scheduled_for" defaultValue={toLocalInput(post?.scheduled_for ?? null)} className={field} />
        </Field>
        <Field label="Responsable">
          <select name="owner_id" defaultValue={post ? post.owner_id ?? "" : userId} className={field}>
            <option value="">Sin responsable</option>
            {team.map((p) => <option key={p.id} value={p.id}>{p.short_name || p.full_name}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Qué se muestra (guion, visual, referencias) (opcional)">
        <textarea name="brief" rows={3} maxLength={5000} defaultValue={post?.brief ?? ""}
          placeholder="Ej.: Reel de 20 s. Abre con el dueño mirando la planilla de bajas…" className={`${field} resize-y`} />
      </Field>
      <Field label={`Texto del posteo (opcional) · ${caption.length}/2200`}>
        <textarea name="caption" rows={4} maxLength={2200} value={caption} onChange={(e) => setCaption(e.target.value)}
          placeholder="El copy tal cual va a salir en Instagram, con hashtags." className={`${field} resize-y`} />
      </Field>
      {locked && <p className="text-xs text-fg-soft">Está {IG_STATUS_LABEL[post.status].toLowerCase()}: editar no cambia su estado.</p>}
      <div className="flex items-center gap-3 pt-1">
        <button disabled={pending} className={primaryButton}>{pending ? "Guardando…" : post ? "Guardar" : "Guardar pieza"}</button>
        <button type="button" onClick={onDone} className={ghost}>Cancelar</button>
        {state.error && <span className="text-sm text-danger">{state.error}</span>}
      </div>
    </form>
  );
}

/** Botón "Nueva pieza": el formulario aparece solo al tocarlo. */
export function NewIgPostButton({ team, userId }: { team: Profile[]; userId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} className={`${primaryButton} inline-flex items-center gap-1.5`}>
        <Plus className="size-4" />Nueva pieza
      </button>
      {open && (
        <div className="w-full rounded-xl border border-brand/40 bg-panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Nueva idea o pieza</h2>
            <button type="button" aria-label="Cerrar" onClick={() => setOpen(false)} className="text-fg-soft hover:text-fg"><X className="size-5" /></button>
          </div>
          <IgPostForm team={team} userId={userId} onDone={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}

/** Una pieza: al tocarla aparecen el detalle y las acciones del flujo (aprobar, publicar…). */
export function IgPostItem({ post, team, userId, when, defaultOpen = false }: { post: IgPost; team: Profile[]; userId: string; when?: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [mode, setMode] = useState<null | "editar" | "publicar">(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>, after?: () => void) => start(async () => {
    try { setError(null); await fn(); after?.(); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo."); }
  });
  const close = () => setMode(null);
  const s = post.status;

  return (
    <div className="p-3">
      <div role="button" tabIndex={0} className="cursor-pointer" onClick={() => setOpen(!open)} onKeyDown={(e) => { if (e.key === "Enter") setOpen(!open); }}>
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium leading-snug">{post.title}</p>
          <StatusBadge status={s} />
        </div>
        <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-fg-soft">
          <span className="text-fg">{IG_FORMAT_LABEL[post.format]}</span>
          {post.pillar && <span>{post.pillar}</span>}
          {when && <span>{when}</span>}
          <span>{name(team, post.owner_id) ?? "Sin responsable"}</span>
          {post.approved_by && <span className="text-ok">Aprobó {name(team, post.approved_by) ?? "alguien"}</span>}
        </p>
      </div>
      {open && (
        <div className="mt-3 space-y-3 border-t border-line pt-3">
          {mode === "editar" ? (
            <IgPostForm post={post} team={team} userId={userId} onDone={close} />
          ) : (
            <>
              {post.brief && <div><p className="text-xs font-medium text-fg-soft">Qué se muestra</p><p className="whitespace-pre-wrap text-sm">{post.brief}</p></div>}
              {post.caption
                ? <div><p className="text-xs font-medium text-fg-soft">Texto del posteo</p><p className="whitespace-pre-wrap rounded-lg bg-muted p-2.5 text-sm">{post.caption}</p></div>
                : <p className="text-xs text-fg-soft">Todavía no tiene texto.</p>}
              {post.ig_permalink && (
                <a href={post.ig_permalink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-brand-ink hover:underline">
                  <ExternalLink className="size-3.5" />Ver en Instagram
                </a>
              )}
              {mode === "publicar" ? (
                <form className="space-y-2" onSubmit={(e) => {
                  e.preventDefault();
                  const link = String(new FormData(e.currentTarget).get("permalink") ?? "");
                  run(() => setIgPostStatus(post.id, "publicado", link), close);
                }}>
                  <Field label="Link de la publicación (opcional)">
                    <input name="permalink" type="url" autoFocus placeholder="https://www.instagram.com/p/…" className={field} />
                  </Field>
                  <p className="text-xs text-fg-soft">Por ahora se publica a mano en Instagram. Cuando conectemos la cuenta, este botón la va a publicar solo.</p>
                  <div className="flex items-center gap-2">
                    <button disabled={pending} className={primaryButton}>Marcar publicada</button>
                    <button type="button" onClick={close} className={ghost}>Cancelar</button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-1">
                  {(s === "idea" || s === "preparacion") && <button disabled={pending} onClick={() => run(() => setIgPostStatus(post.id, "revision"))} className={`${ghost} text-brand-ink`}><Send className="size-3.5" />Mandar a aprobar</button>}
                  {s === "revision" && <button disabled={pending} onClick={() => run(() => setIgPostStatus(post.id, "aprobado"))} className={`${ghost} text-ok`}><Check className="size-3.5" />Aprobar</button>}
                  {s === "aprobado" && <button disabled={pending} onClick={() => setMode("publicar")} className={`${ghost} text-brand-ink`}><Upload className="size-3.5" />Marcar publicada</button>}
                  {(s === "revision" || s === "aprobado" || s === "descartado") && <button disabled={pending} onClick={() => run(() => setIgPostStatus(post.id, "preparacion"))} className={ghost}><RotateCcw className="size-3.5" />Volver a preparación</button>}
                  <button disabled={pending} onClick={() => setMode("editar")} className={ghost}><Pencil className="size-3.5" />Editar</button>
                  {s !== "descartado" && s !== "publicado" && <button disabled={pending} onClick={() => run(() => setIgPostStatus(post.id, "descartado"))} className={ghost}><X className="size-3.5" />Descartar</button>}
                  <button disabled={pending} onClick={() => { if (confirm("¿Eliminar esta pieza?")) run(() => trashIgPost(post.id)); }}
                    className={`${ghost} hover:text-danger`}><Trash2 className="size-3.5" />Eliminar</button>
                </div>
              )}
            </>
          )}
          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
      )}
    </div>
  );
}

/** Botón para desconectar la cuenta (pide confirmación). */
export function DisconnectButton() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={pending} className={`${ghost} hover:text-danger`} onClick={() => {
        if (!confirm("¿Desconectar la cuenta de Instagram? Se borra el acceso guardado; los datos del calendario quedan.")) return;
        start(async () => { try { setError(null); await disconnectInstagram(); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo."); } });
      }}>{pending ? "Desconectando…" : "Desconectar"}</button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </span>
  );
}
