"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Check, ExternalLink, Pencil, Plus, RotateCcw, Send, Trash2, Upload, X } from "lucide-react";
import { Field, field, primaryButton } from "@/components/form";
import { Modal } from "@/components/modal";
import { useRun } from "@/components/toast";
import { ghost } from "@/components/ui";
import type { Profile } from "@/lib/types";
import { disconnectInstagram, saveIgPost, setIgPostStatus, trashIgPost, type FormState } from "./actions";
import { IG_FORMATS, IG_FORMAT_LABEL, IG_PILLARS, IG_STATUS_LABEL, IG_STATUS_STYLE, toLocalInput, type IgPost } from "./constants";

const name = (team: Profile[], id: string | null) => { const p = team.find((t) => t.id === id); return p ? p.short_name || p.full_name : null; };

export function StatusBadge({ status }: { status: IgPost["status"] }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${IG_STATUS_STYLE[status]}`}>{IG_STATUS_LABEL[status]}</span>;
}

function IgPostForm({ post, team, userId, onDone }: { post?: IgPost; team: Profile[]; userId: string; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveIgPost.bind(null, post?.id ?? null), {});
  const [caption, setCaption] = useState(post?.caption ?? "");
  useEffect(() => { if (state.ok) onDone(); }, [state, onDone]);
  const locked = post && (post.status === "aprobado" || post.status === "publicado" || post.status === "descartado");
  return (
    <form action={action} className="space-y-3">
      <Field label="Idea o título">
        <input name="title" required maxLength={200} defaultValue={post?.title}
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

/** Botón "Nueva pieza": el formulario se abre en una ventana. */
export function NewIgPostButton({ team, userId }: { team: Profile[]; userId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${primaryButton} inline-flex items-center gap-1.5`}><Plus className="size-4" />Nueva pieza</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nueva idea o pieza" wide>
        <IgPostForm team={team} userId={userId} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

/** El paso que sigue de una pieza, en un botón. */
export function NextIgStep({ post, dark }: { post: IgPost; dark?: boolean }) {
  const { pending, run } = useRun();
  const s = post.status;
  if (s !== "idea" && s !== "preparacion" && s !== "revision") return null;
  const approve = s === "revision";
  return (
    <button type="button" disabled={pending}
      onClick={() => run(() => setIgPostStatus(post.id, approve ? "aprobado" : "revision"), approve ? { ok: "Pieza aprobada", undo: () => setIgPostStatus(post.id, "revision") } : { ok: "Lista para aprobar" })}
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60 ${approve ? "bg-brand text-brand-fg" : dark ? "bg-white/10 text-white" : "bg-muted hover:bg-brand/40"}`}>
      {approve ? <><Check className="size-4" strokeWidth={3} />Aprobar</> : <><Send className="size-4" />Mandar a aprobar</>}
    </button>
  );
}

/** Una pieza que se abre en una ventana al tocarla. Lo que se ve antes lo pone quien la usa. */
export function IgPiece({ post, team, userId, when, defaultOpen = false, className, children }: {
  post: IgPost; team: Profile[]; userId: string; when?: string; defaultOpen?: boolean; className?: string; children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <>
      {children && <button type="button" onClick={() => setOpen(true)} className={className}>{children}</button>}
      <Modal open={open} onClose={() => setOpen(false)} title={post.title} wide>
        <PieceDetail post={post} team={team} userId={userId} when={when} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function PieceDetail({ post, team, userId, when, onDone }: { post: IgPost; team: Profile[]; userId: string; when?: string; onDone: () => void }) {
  const [mode, setMode] = useState<null | "editar" | "publicar">(null);
  const { pending, run } = useRun();
  const close = () => setMode(null);
  const s = post.status;
  const go = (step: Parameters<typeof setIgPostStatus>[1], ok: string) => run(() => setIgPostStatus(post.id, step), { ok, after: onDone });

  if (mode === "editar") return <IgPostForm post={post} team={team} userId={userId} onDone={close} />;
  return (
    <div className="space-y-4">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-soft">
        <StatusBadge status={s} />
        <span>{IG_FORMAT_LABEL[post.format]}</span>
        {post.pillar && <span>{post.pillar}</span>}
        <span>{when ?? "Sin fecha"}</span>
        <span>{name(team, post.owner_id) ?? "Sin responsable"}</span>
        {post.approved_by && <span className="text-ok">Aprobó {name(team, post.approved_by) ?? "alguien"}</span>}
      </p>
      {post.brief && <div><p className="mb-1 text-sm text-fg-soft">Qué se muestra</p><p className="whitespace-pre-wrap">{post.brief}</p></div>}
      {post.caption
        ? <div><p className="mb-1 text-sm text-fg-soft">Texto del posteo</p><p className="whitespace-pre-wrap rounded-2xl bg-muted p-4">{post.caption}</p></div>
        : <p className="text-fg-soft">Todavía no tiene texto.</p>}
      {post.ig_permalink && (
        <a href={post.ig_permalink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-brand-ink hover:underline"><ExternalLink className="size-4" />Ver en Instagram</a>
      )}
      {mode === "publicar" ? (
        <form className="rise space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const link = String(new FormData(e.currentTarget).get("permalink") ?? "");
          run(() => setIgPostStatus(post.id, "publicado", link), { ok: "Pieza publicada", after: onDone });
        }}>
          <Field label="Link de la publicación (opcional)"><input name="permalink" type="url" autoFocus placeholder="https://www.instagram.com/p/…" className={field} /></Field>
          <p className="text-sm text-fg-soft">Por ahora se publica a mano en Instagram y se marca acá.</p>
          <button disabled={pending} className={primaryButton}>Marcar publicada</button>
          <button type="button" onClick={close} className={ghost}>Cancelar</button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-1 border-t border-line pt-4">
          <NextIgStep post={post} />
          {s === "aprobado" && <button disabled={pending} onClick={() => setMode("publicar")} className={`${primaryButton} inline-flex items-center gap-1.5`}><Upload className="size-4" />Marcar publicada</button>}
          <button disabled={pending} onClick={() => setMode("editar")} className={ghost}><Pencil className="size-4" />Editar</button>
          {(s === "revision" || s === "aprobado" || s === "descartado") && <button disabled={pending} onClick={() => go("preparacion", "Volvió a preparación")} className={ghost}><RotateCcw className="size-4" />Volver a preparación</button>}
          {s !== "descartado" && s !== "publicado" && <button disabled={pending} onClick={() => go("descartado", "Pieza descartada")} className={ghost}><X className="size-4" />Descartar</button>}
          <button disabled={pending} onClick={() => { if (confirm("¿Eliminar esta pieza?")) run(() => trashIgPost(post.id), { ok: "Pieza eliminada", after: onDone }); }} className={`${ghost} hover:!text-danger`}><Trash2 className="size-4" />Eliminar</button>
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
