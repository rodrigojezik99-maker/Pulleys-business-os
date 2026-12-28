import { formatDate } from "@/lib/dates";
import type { FollowerDay } from "./constants";

// Evolución de seguidores, dibujada en el servidor (SVG, sin librerías). Un solo color: el verde oscuro de la marca.
const COLOR = "var(--brand-ink)";
const nf = new Intl.NumberFormat("es-AR");

export function FollowersChart({ rows }: { rows: FollowerDay[] }) {
  if (rows.length < 2) {
    return <p className="rounded-3xl border border-dashed border-line p-4 text-center text-sm text-fg-soft">La evolución aparece desde el segundo día: cada vez que alguien abre esta pantalla se guarda la foto del día.</p>;
  }
  const W = 720, H = 180, L = 48, R = 12, T = 12, B = 24;
  const vals = rows.map((r) => r.followers_count);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 4) { lo -= 2; hi += 2; }
  const x = (i: number) => L + ((W - L - R) * i) / (rows.length - 1);
  const y = (v: number) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const path = rows.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r.followers_count).toFixed(1)}`).join(" ");
  const last = rows.at(-1)!;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Seguidores: de ${nf.format(rows[0].followers_count)} a ${nf.format(last.followers_count)}`}>
      {[lo, (lo + hi) / 2, hi].map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="stroke-line" strokeDasharray="2 4" />
          <text x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-fg-soft text-[11px]">{nf.format(Math.round(v))}</text>
        </g>
      ))}
      <path d={path} fill="none" stroke={COLOR} strokeWidth={2.5} strokeLinejoin="round" pathLength={1} strokeDasharray={1} className="draw" style={{ "--len": 1 } as React.CSSProperties} />
      <circle cx={x(rows.length - 1)} cy={y(last.followers_count)} r={3.5} fill={COLOR} />
      <text x={L} y={H - 6} className="fill-fg-soft text-[11px]">{formatDate(rows[0].day)}</text>
      <text x={W - R} y={H - 6} textAnchor="end" className="fill-fg-soft text-[11px]">{formatDate(last.day)}</text>
    </svg>
  );
}
