import Link from "next/link";
import { formatARS } from "./ui";
import type { Month } from "./calc";

// Gráfico mes a mes, dibujado en el servidor (SVG, sin librerías).
// Colores de la marca: verde lo que entra, pizarra lo que sale y naranja la línea del resultado.
const C = { ingresos: "#8aa81c", costos: "#1b2227", resultado: "#d9541e" };
type Row = { month: Month; ingresos: number; costos: number; resultado: number };

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const monthShort = (m: Month) => MONTHS[Number(m.slice(5)) - 1];
const compact = new Intl.NumberFormat("es-AR", { notation: "compact", maximumFractionDigits: 1 });

function niceTicks(min: number, max: number, count = 4) {
  const span = max - min || 1;
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((s) => s >= raw)!;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v));
  return ticks;
}

export function MonthlyChart({ rows, selected }: { rows: Row[]; selected: Month }) {
  if (rows.length === 0) {
    return <p className="rounded-3xl border border-line bg-panel p-4 text-sm text-fg-soft">El gráfico aparece cuando cargues el primer gimnasio o costo fijo.</p>;
  }
  const W = 720, H = 240, L = 52, R = 8, T = 10, B = 28;
  const values = rows.flatMap((r) => [r.ingresos, r.costos, r.resultado, 0]);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const yMin = ticks[0], yMax = ticks[ticks.length - 1];
  const y = (v: number) => T + (H - T - B) * (1 - (v - yMin) / (yMax - yMin || 1));
  const slot = (W - L - R) / rows.length;
  const barW = Math.min(18, (slot - 10) / 2);
  const cx = (i: number) => L + slot * i + slot / 2;
  const bar = (v: number, x: number) => {
    const y0 = y(0), y1 = y(v), h = Math.abs(y1 - y0);
    if (h < 0.5) return null;
    // Punta redondeada (4px) en el extremo del dato, base recta sobre el cero.
    const r = Math.min(4, h, barW / 2), top = Math.min(y0, y1), up = v >= 0;
    return up
      ? `M${x},${y0} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${y0} Z`
      : `M${x},${y0} V${y1 - r} Q${x},${y1} ${x + r},${y1} H${x + barW - r} Q${x + barW},${y1} ${x + barW},${y1 - r} V${y0} Z`;
  };
  // Las barras crecen desde la línea del cero.
  const bars = (i: number) => ({ "--i": i, transformOrigin: `0 ${y(0)}px`, transformBox: "view-box" }) as React.CSSProperties;
  const line = rows.map((r, i) => `${i ? "L" : "M"}${cx(i)},${y(r.resultado)}`).join(" ");

  return (
    <div className="space-y-3 rounded-3xl border border-line bg-panel p-5">
      <ul className="flex flex-wrap gap-4 text-sm text-fg-soft" aria-label="Referencias">
        <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: C.ingresos }} />Ingresos</li>
        <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: C.costos }} />Costos</li>
        <li className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded" style={{ background: C.resultado }} />Resultado</li>
      </ul>
      {/* En pantallas chicas se desplaza de costado; dir="rtl" hace que arranque mostrando los meses más nuevos. */}
      <div className="overflow-x-auto" dir="rtl">
        <div dir="ltr"><svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[480px]" role="img" aria-label="Ingresos, costos y resultado por mes">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="currentColor" className={t === 0 ? "text-fg-soft/50" : "text-line"} />
              <text x={L - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-fg-soft text-[10px] tabular-nums">{compact.format(t)}</text>
            </g>
          ))}
          {rows.map((r, i) => {
            const sel = r.month === selected;
            const x0 = cx(i) - barW - 1;
            const label = `${monthShort(r.month)} ${r.month.slice(0, 4)} · Ingresos ${formatARS(r.ingresos)} · Costos ${formatARS(r.costos)} · Resultado ${formatARS(r.resultado)}`;
            return (
              <Link key={r.month} href={`/finanzas?mes=${r.month}`} aria-label={label}>
                <g className="group">
                  <title>{label}</title>
                  <rect x={L + slot * i} y={T} width={slot} height={H - T - B} rx={6}
                    className={sel ? "fill-fg/10" : "fill-transparent group-hover:fill-fg/5"} />
                  {bar(r.ingresos, x0) && <path d={bar(r.ingresos, x0)!} fill={C.ingresos} className="grow-y" style={bars(i)} />}
                  {bar(r.costos, x0 + barW + 2) && <path d={bar(r.costos, x0 + barW + 2)!} fill={C.costos} className="grow-y" style={bars(i)} />}
                  <text x={cx(i)} y={H - 10} textAnchor="middle"
                    className={`text-[11px] ${sel ? "fill-fg font-semibold" : "fill-fg-soft"}`}>
                    {monthShort(r.month)}{r.month.endsWith("-01") || i === 0 ? ` ${r.month.slice(2, 4)}` : ""}
                  </text>
                </g>
              </Link>
            );
          })}
          <path d={line} fill="none" stroke={C.resultado} strokeWidth={2} strokeLinejoin="round" pathLength={1} strokeDasharray={1} className="draw pointer-events-none" style={{ "--len": 1 } as React.CSSProperties} />
          {rows.map((r, i) => (
            <circle key={r.month} cx={cx(i)} cy={y(r.resultado)} r={4} fill={C.resultado} stroke="#ffffff" strokeWidth={2} className="pointer-events-none" />
          ))}
        </svg></div>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-fg-soft">Ver como tabla</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead className="text-left text-fg-soft"><tr><th className="py-1 font-medium">Mes</th><th className="text-right font-medium">Ingresos</th><th className="text-right font-medium">Costos</th><th className="text-right font-medium">Resultado</th></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.month}>
                <td className="py-1 capitalize">{monthShort(r.month)} {r.month.slice(0, 4)}</td>
                <td className="text-right">{formatARS(r.ingresos)}</td>
                <td className="text-right">{formatARS(r.costos)}</td>
                <td className={`text-right ${r.resultado < -0.5 ? "text-danger" : ""}`}>{formatARS(r.resultado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
