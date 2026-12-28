import type { Metadata } from "next";
import { ExternalLink, PlugZap } from "lucide-react";
import { requireMember } from "@/lib/supabase/server";
import { SectionTabs } from "@/components/tabs";
import { formatDate, formatDateTime, todayISO } from "@/lib/dates";
import { followerDelta, marketingTabs } from "@/modules/instagram/constants";
import { countPendingThreads } from "@/modules/instagram/messages";
import { loadStats } from "@/modules/instagram/stats";
import { FollowersChart } from "@/modules/instagram/followers-chart";
import { DisconnectButton } from "@/modules/instagram/forms";

export const metadata: Metadata = { title: "Marketing · Estadísticas" };

const nf = new Intl.NumberFormat("es-AR");
const n = (v: number | undefined) => (v === undefined ? "–" : nf.format(v));
const ERRORS: Record<string, string> = {
  config: "Faltan las claves de la app de Meta en el servidor.",
  cancelado: "Se canceló la conexión en Instagram.",
  state: "La conexión expiró o no se pudo validar. Probá de nuevo.",
  meta: "Meta rechazó la conexión. Revisá que la cuenta sea Profesional y esté en el portfolio comercial.",
  sin_cuenta: "Se conectó, pero no se compartió ninguna cuenta de Instagram. Al conectar, elegí la cuenta de Pulleys.",
  guardar: "Se conectó pero no se pudo guardar. Probá de nuevo.",
};
const TYPE: Record<string, string> = { IMAGE: "Post", CAROUSEL_ALBUM: "Carrusel", VIDEO: "Video", REELS: "Reel" };

const connectBtn = "inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg";

export default async function EstadisticasPage({ searchParams }: PageProps<"/marketing/estadisticas">) {
  const { supabase } = await requireMember();
  const sp = await searchParams;
  const [stats, chats] = await Promise.all([loadStats(supabase), countPendingThreads(supabase)]);
  const flash = typeof sp.error === "string" ? ERRORS[sp.error] ?? "No se pudo conectar." : null;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Marketing</h1>
        <p className="text-sm text-fg-soft">Cómo le va al Instagram de Pulleys: seguidores y rendimiento de cada publicación.</p>
      </header>
      <SectionTabs tabs={marketingTabs(chats)} active="/marketing/estadisticas" />

      {flash && <p className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">{flash}</p>}
      {sp.conectado && stats.state === "ok" && <p className="rounded-xl border border-ok/40 bg-ok/10 p-3 text-sm text-ok">Cuenta conectada.</p>}

      {stats.state === "config" && (
        <section className="rounded-xl border border-dashed border-line bg-panel p-5 text-sm">
          <p className="flex items-center gap-2 font-medium"><PlugZap className="size-4 text-brand-ink" />Falta configurar la app de Meta</p>
          <p className="mt-1 text-fg-soft">Para conectar la cuenta hacen falta cuatro variables en Vercel: <code>META_APP_ID</code>, <code>META_APP_SECRET</code>, <code>META_CONFIG_ID</code> e <code>IG_TOKEN_KEY</code>. Cuando estén cargadas, acá aparece el botón &quot;Conectar Instagram&quot;.</p>
        </section>
      )}

      {stats.state === "desconectado" && (
        <section className="rounded-xl border border-dashed border-line bg-panel p-6 text-center">
          <p className="font-medium">La cuenta de Instagram todavía no está conectada.</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-fg-soft">Se entra con Meta, se elige el portfolio &quot;Pulleys System&quot; y la cuenta de Instagram de Pulleys. El acceso queda guardado cifrado.</p>
          {/* Link común (no <Link>): es una ruta del servidor que redirige a Instagram. */}
          <a href="/api/instagram/connect" className={`${connectBtn} mt-4`}><PlugZap className="size-4" />Conectar Instagram</a>
        </section>
      )}

      {stats.state === "error" && (
        <section className="space-y-3 rounded-xl border border-danger/40 bg-panel p-5 text-sm">
          <p className="font-medium">No se pudieron traer los datos{stats.username ? ` de @${stats.username}` : ""}.</p>
          <p className="text-fg-soft">{stats.message}</p>
          <div className="flex flex-wrap items-center gap-2">
            <a href="/api/instagram/connect" className={connectBtn}><PlugZap className="size-4" />Volver a conectar</a>
            <DisconnectButton />
          </div>
        </section>
      )}

      {stats.state === "ok" && (() => {
        const { profile, media, history } = stats;
        const today = todayISO();
        const d7 = followerDelta(history, 7, today);
        const d30 = followerDelta(history, 30, today);
        const delta = (d: typeof d7) => d ? <span className={d.delta > 0 ? "text-ok" : d.delta < 0 ? "text-danger" : ""}>{d.delta > 0 ? "+" : ""}{nf.format(d.delta)} <span className="text-fg-soft">desde {formatDate(d.since)}</span></span> : <span className="text-fg-soft">sin datos aún</span>;
        return (
          <>
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-4">
              <div className="flex items-center gap-3">
                {profile.profile_picture_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.profile_picture_url} alt="" className="size-12 rounded-full object-cover" />
                )}
                <div>
                  <p className="font-semibold">@{profile.username}</p>
                  {profile.name && <p className="text-sm text-fg-soft">{profile.name}</p>}
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-fg-soft">
                <span>{stats.expiresAt ? `Acceso válido hasta ${formatDate(stats.expiresAt.slice(0, 10))}` : "Acceso sin vencimiento"}</span>
                <DisconnectButton />
              </div>
            </section>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: "Seguidores", value: n(profile.followers_count) },
                { label: "Últimos 7 días", value: delta(d7) },
                { label: "Últimos 30 días", value: delta(d30) },
                { label: "Publicaciones", value: n(profile.media_count) },
              ].map((k) => (
                <div key={k.label} className="rounded-xl border border-line bg-panel p-4">
                  <p className="text-xs text-fg-soft">{k.label}</p>
                  <p className="mt-1 text-xl font-semibold">{k.value}</p>
                </div>
              ))}
            </div>

            <section className="space-y-2 rounded-xl border border-line bg-panel p-4">
              <h2 className="text-sm font-semibold">Evolución de seguidores</h2>
              <FollowersChart rows={history} />
            </section>

            <section className="space-y-2">
              <h2 className="text-sm font-semibold">Últimas publicaciones</h2>
              {media.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-fg-soft">La cuenta todavía no tiene publicaciones.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-line bg-panel">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead className="text-left text-xs text-fg-soft">
                      <tr className="border-b border-line">
                        <th className="p-3 font-medium">Publicación</th>
                        {["Alcance", "Vistas", "Me gusta", "Coment.", "Guardados", "Compart."].map((h) => <th key={h} className="p-3 text-right font-medium">{h}</th>)}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {media.map((m) => (
                        <tr key={m.id}>
                          <td className="max-w-xs p-3">
                            <a href={m.permalink} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-1.5">
                              <span className="min-w-0">
                                <span className="line-clamp-1 group-hover:underline">{m.caption?.split("\n")[0] || "(sin texto)"}</span>
                                <span className="text-xs text-fg-soft">{TYPE[m.media_product_type === "REELS" ? "REELS" : m.media_type] ?? m.media_type} · {formatDateTime(m.timestamp)}</span>
                              </span>
                              <ExternalLink className="mt-0.5 size-3.5 shrink-0 text-fg-soft" />
                            </a>
                          </td>
                          {[m.insights.reach, m.insights.views, m.like_count, m.comments_count, m.insights.saved, m.insights.shares].map((v, i) => (
                            <td key={i} className="p-3 text-right tabular-nums">{n(v)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        );
      })()}
    </div>
  );
}
