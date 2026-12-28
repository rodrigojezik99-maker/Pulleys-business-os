const MAX = 24;

/** La barra de pesas: cada gimnasio es un disco. Cuando se llenan todos los lugares, los costos están cubiertos. */
export function Barbell({ have, need }: { have: number; need: number }) {
  // Con muchos gimnasios, cada disco representa a varios.
  const per = Math.max(1, Math.ceil(Math.max(have, need) / MAX));
  const total = Math.ceil(Math.max(have, need) / per);
  const on = Math.floor(have / per);
  const goal = Math.ceil(need / per);
  return (
    <div className="mt-6" role="img" aria-label={`${have} gimnasios de los ${need} necesarios para cubrir los costos`}>
      <div className="relative flex h-24 items-center gap-1 px-5 md:h-28 md:gap-1.5" aria-hidden>
        <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/25" />
        {Array.from({ length: total }, (_, i) => (
          <span key={i} style={{ "--i": i, height: `${i < goal ? 100 - (goal > 1 ? (i / (goal - 1)) * 35 : 0) : 60}%` } as React.CSSProperties}
            className={`disc relative min-w-0 max-w-9 flex-1 rounded-lg ${i < on ? "bg-brand" : "border-2 border-dashed border-white/35 bg-deep"} ${i === goal ? "ml-3 md:ml-5" : ""}`} />
        ))}
      </div>
      <p className="mt-3 text-sm text-white/75">{per === 1 ? "Cada disco es un gimnasio." : `Cada disco son ${per} gimnasios.`}{have > need && " Los que quedaron aparte ya son ganancia."}{have < need && " Los vacíos son los que faltan."}</p>
    </div>
  );
}
