"use client";
import { useState } from "react";
import { Num } from "@/components/num";
import { addDaysISO, dayLabel } from "@/lib/dates";
import type { Profile, Task } from "@/lib/types";
import { bucketByDue } from "./buckets";
import { TaskRow } from "./task-row";

const DISCS = 6;
const weekday = (iso: string) => new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

/** La semana como pilas de discos: se ve qué día pesa más y, al tocarlo, quedan solo sus tareas. */
export function TaskWeek({ tasks, team, today, empty }: { tasks: Task[]; team: Profile[]; today: string; empty: string }) {
  const [day, setDay] = useState<string | null>(null);
  const b = bucketByDue(tasks, today, addDaysISO(today, 6));
  const days = [
    ...(b.vencidas.length ? [{ key: "vencidas", label: "Vencidas", tasks: b.vencidas }] : []),
    ...Array.from({ length: 7 }, (_, i) => { const d = addDaysISO(today, i); return { key: d, label: i === 0 ? "Hoy" : weekday(d), tasks: tasks.filter((t) => t.due_date === d) }; }),
  ];
  const chosen = days.find((d) => d.key === day);
  const groups = chosen
    ? [{ title: chosen.key === "vencidas" ? "Vencidas" : dayLabel(chosen.key, today), tasks: chosen.tasks, late: chosen.key === "vencidas" }]
    : [
      { title: "Vencidas", tasks: b.vencidas, late: true }, { title: "Hoy", tasks: b.hoy }, { title: "Esta semana", tasks: b.semana },
      { title: "Más adelante", tasks: b.despues }, { title: "Sin fecha", tasks: b.sinFecha },
    ].filter((g) => g.tasks.length);

  if (!tasks.length) return <p className="rounded-3xl border border-dashed border-line p-10 text-center text-fg-soft">{empty}</p>;
  return (
    <div className="space-y-6">
      <div className="flex gap-1 rounded-3xl border border-line bg-panel p-2 md:gap-2 md:p-3">
        {days.map((d, i) => (
          <button key={d.key} type="button" aria-pressed={day === d.key} aria-label={`${d.label}: ${d.tasks.length} ${d.tasks.length === 1 ? "tarea" : "tareas"}`}
            onClick={() => setDay(day === d.key ? null : d.key)}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-2xl px-0.5 py-2.5 ${day === d.key ? "bg-brand/40" : "hover:bg-muted"}`}>
            <span className={`text-lg font-semibold ${d.key === "vencidas" ? "text-danger" : d.tasks.length ? "" : "text-fg-soft/60"}`}><Num value={d.tasks.length} /></span>
            <span className="flex h-14 w-full max-w-16 flex-col-reverse items-center gap-0.5" aria-hidden>
              {d.tasks.slice(0, DISCS).map((t, j) => (
                <span key={t.id} style={{ "--i": i + j, width: `${100 - j * 9}%` } as React.CSSProperties}
                  className={`disc h-2 rounded-full ${d.key === "vencidas" ? "bg-danger" : i === (b.vencidas.length ? 1 : 0) ? "bg-brand" : "bg-deep"}`} />
              ))}
              {!d.tasks.length && <span className="h-0.5 w-1/2 rounded-full bg-line" />}
            </span>
            <span className={`w-full truncate text-center text-xs capitalize md:text-sm ${d.label === "Hoy" ? "font-semibold" : "text-fg-soft"}`}>{d.label}</span>
          </button>
        ))}
      </div>
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className={`mb-2 text-lg font-semibold first-letter:uppercase ${g.late ? "text-danger" : ""}`}>{g.title}</h2>
          {g.tasks.length
            ? <ul className="divide-y divide-line overflow-clip rounded-3xl border border-line bg-panel">{g.tasks.map((t) => <TaskRow key={t.id} task={t} team={team} today={today} />)}</ul>
            : <p className="rounded-3xl border border-dashed border-line p-8 text-center text-fg-soft">Ese día está libre.</p>}
        </section>
      ))}
      {chosen && <button type="button" onClick={() => setDay(null)} className="text-sm font-medium text-brand-ink hover:underline">Ver todas las fechas</button>}
    </div>
  );
}
