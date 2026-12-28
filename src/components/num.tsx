/** Número entero que cuenta desde cero al aparecer (solo CSS: ver .num en globals.css). */
export function Num({ value }: { value: number }) {
  return (
    <span className="tabular-nums">
      <span className="sr-only">{value}</span>
      <span aria-hidden className="num" style={{ "--to": value } as React.CSSProperties} />
    </span>
  );
}
