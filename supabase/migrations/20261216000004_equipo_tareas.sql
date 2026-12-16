-- Fase 2 (parte sin integraciones): Equipo, procesos y ficha de tarea.
-- Mismo modelo que el resto: acceso completo para el equipo, auditoría y borrado lógico.

-- ---------------------------------------------------------------------------
-- Perfiles: responsabilidades de cada persona (texto libre).
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column responsibilities text check (responsibilities is null or char_length(responsibilities) <= 4000);

-- ---------------------------------------------------------------------------
-- Biblioteca de procesos: "cómo hacemos X" en Pulleys.
-- ---------------------------------------------------------------------------
create type public.process_status as enum ('borrador', 'vigente', 'obsoleto');

create table public.processes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  summary text check (summary is null or char_length(summary) <= 500),
  body text not null default '' check (char_length(body) <= 50000),
  status public.process_status not null default 'borrador',
  area_id uuid references public.org_areas (id) on delete set null,
  owner_id uuid references public.profiles (id) on delete set null,
  reviewed_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index processes_area_idx on public.processes (area_id);
create index processes_owner_idx on public.processes (owner_id);
create index processes_created_by_idx on public.processes (created_by);
create index processes_updated_by_idx on public.processes (updated_by);
select public.setup_business_table('processes');

-- ---------------------------------------------------------------------------
-- Tareas: la notificación de asignación apunta a la ficha nueva (/tareas/<id>).
-- ---------------------------------------------------------------------------
create or replace function public.notify_task_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assignee_id is not null
     and new.assignee_id is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id) then
    insert into public.notifications (recipient_id, kind, title, link, actor_id)
    values (new.assignee_id, 'task_assigned', 'Te asignaron: ' || new.title, '/tareas/' || new.id, auth.uid());
  end if;
  return new;
end;
$$;

-- Comentario en una tarea: avisa al responsable y a quien la creó (menos al autor).
create or replace function public.notify_task_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t record;
begin
  if new.entity_type <> 'task' then
    return new;
  end if;
  select id, title, assignee_id, created_by into t from public.tasks where id = new.entity_id;
  if not found then
    return new;
  end if;
  insert into public.notifications (recipient_id, kind, title, body, link, actor_id)
  select distinct r, 'task_comment', 'Comentario en: ' || t.title, left(new.body, 200), '/tareas/' || t.id, auth.uid()
    from unnest(array[t.assignee_id, t.created_by]) as r
   where r is not null and r is distinct from auth.uid();
  return new;
end;
$$;

create trigger notify_task_comment after insert on public.comments
  for each row execute function public.notify_task_comment();

revoke execute on function public.notify_task_assignment() from public, anon, authenticated;
revoke execute on function public.notify_task_comment() from public, anon, authenticated;
