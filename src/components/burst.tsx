const COLORS = ["var(--brand)", "#ffffff", "#8fd14f", "#ffb454"];

/** Chispas que salen del centro. Se monta en el momento de festejar. */
export function Burst({ count = 8, distance = 34, time = 0.6 }: { count?: number; distance?: number; time?: number }) {
  return (
    <span aria-hidden className="burst">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} style={{
          "--a": `${(360 / count) * i + (i % 3) * 7}deg`, "--d": `${distance * (0.65 + ((i * 37) % 10) / 18)}px`,
          "--t": `${time * (0.8 + ((i * 53) % 10) / 25)}s`, "--c": COLORS[i % COLORS.length],
        } as React.CSSProperties} />
      ))}
    </span>
  );
}
