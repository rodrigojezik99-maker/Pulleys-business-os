"use client";
import { useRef, useState, useTransition } from "react";
import { CalendarDays, Flame, Plus } from "lucide-react";
import { toast, toastError } from "@/components/toast";
import { Avatar, darkChip, darkField } from "@/components/ui";
import { addDaysISO, dayLabel } from "@/lib/dates";
import type { Profile } from "@/lib/types";
import { createTask } from "./actions";

/** Alta de tareas: se escribe qué, se toca cuándo y quién, y queda lista para cargar otra. */
export function TaskForm({ team, defaultAssignee, today }: { team: Profile[]; defaultAssignee: string; today: string }) {
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const [due, setDue] = useState<string>(today);
  const [who, setWho] = useState(defaultAssignee);
  const [urgent, setUrgent] = useState(false);
  const days = [{ v: today, l: "Hoy" }, { v: addDaysISO(today, 1), l: "Mañana" }, { v: addDaysISO(today, 7), l: "En una semana" }, { v: "", l: "Sin fecha" }];
  const custom = !days.some((d) => d.v === due);

  function save() {
    const title = input.current!.value.trim();
    if (!title) return;
    const f = new FormData();
    f.set("title", title); f.set("due_date", due); f.set("assignee_id", who); f.set("priority", urgent ? "urgente" : "media");
    start(async () => {
      const r = await createTask({}, f).catch(() => ({ error: "No se pudo crear. Revisá la conexión." }));
      if (r.error) return toastError(r.error);
      input.current!.value = "";
      setUrgent(false);
      const person = team.find((p) => p.id === who);
      toast(`Tarea creada${person ? ` para ${person.id === defaultAssignee ? "vos" : person.short_name || person.full_name}` : ""}`);
      input.current!.focus();
    });
  }

  return (
    <form className="mt-5 space-y-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div className="flex gap-2">
        <input ref={input} aria-label="Nueva tarea" placeholder="¿Qué hay que hacer?" required maxLength={200} autoComplete="off" enterKeyHint="done" className={darkField} />
        <button disabled={pending} aria-label="Crear tarea" className="group grid size-[3.125rem] shrink-0 place-items-center rounded-full bg-brand text-brand-fg disabled:opacity-60">
          <Plus className={`size-6 transition-transform duration-300 ${pending ? "animate-spin" : "group-hover:rotate-90"}`} />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {days.map((d) => <button key={d.l} type="button" data-on={due === d.v || undefined} aria-pressed={due === d.v} onClick={() => setDue(d.v)} className={darkChip}>{d.l}</button>)}
        <label className={`${darkChip} relative cursor-pointer`} data-on={custom || undefined}>
          <CalendarDays className="size-4" />{custom ? dayLabel(due, today) : "Otro día"}
          <input type="date" aria-label="Elegir otro día" value={due} onChange={(e) => setDue(e.target.value)} onClick={(e) => e.currentTarget.showPicker?.()}
            className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
        <button type="button" data-on={urgent || undefined} aria-pressed={urgent} onClick={() => setUrgent(!urgent)} className={darkChip}><Flame className="size-4" />Urgente</button>
        <span className="flex items-center gap-1.5 md:ml-auto" role="group" aria-label="Responsable">
          {team.map((p) => {
            const name = p.short_name || p.full_name;
            return (
              <button key={p.id} type="button" aria-pressed={who === p.id} aria-label={`Para ${name}`} title={name} onClick={() => setWho(who === p.id ? "" : p.id)}
                className={`flex items-center gap-2 rounded-full p-1 text-sm font-medium ${who === p.id ? "bg-brand pr-3.5 text-brand-fg" : "bg-white/10 text-white/80 hover:bg-white/20"}`}>
                <Avatar name={name} className="size-7 text-xs" />{who === p.id && name}
              </button>
            );
          })}
        </span>
      </div>
    </form>
  );
}
