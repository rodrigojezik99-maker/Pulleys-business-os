-- Objetivos (pedido de Ro): objetivos a 1 año, 6 meses, 3 meses y 1 mes.
-- Un objetivo puede aportar a otro de mayor horizonte (por ejemplo, uno de 1 mes al del año).
-- La meta medible es opcional: si tiene meta, el avance es actual/meta; si no, sale de los que le aportan.
create type public.goal_horizon as enum ('anual', 'semestral', 'trimestral', 'mensual');
create type public.goal_status as enum ('en_curso', 'logrado', 'no_logrado');

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  horizon public.goal_horizon not null,
  due_date date not null,
  parent_id uuid references public.goals (id) on delete set null,
  target numeric check (target is null or target > 0),
  current numeric not null default 0,
  unit text check (unit is null or char_length(unit) <= 40),
  status public.goal_status not null default 'en_curso',
  notes text check (notes is null or char_length(notes) <= 5000),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz,
  check (parent_id is null or parent_id <> id)
);
create index goals_open_idx on public.goals (horizon, due_date) where deleted_at is null;
create index goals_parent_idx on public.goals (parent_id);
create index goals_created_by_idx on public.goals (created_by);
create index goals_updated_by_idx on public.goals (updated_by);
select public.setup_business_table('goals');

-- Solo se puede aportar a un objetivo de mayor horizonte (mensual → trimestral/semestral/anual, etc.).
create or replace function public.goals_check_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_parent public.goal_horizon;
begin
  if new.parent_id is not null then
    select horizon into v_parent from public.goals where id = new.parent_id and deleted_at is null;
    if v_parent is null then
      raise exception 'El objetivo al que aporta no existe';
    end if;
    -- El enum va de mayor a menor horizonte: el padre tiene que estar antes.
    if v_parent >= new.horizon then
      raise exception 'Solo se puede enlazar a un objetivo de mayor plazo';
    end if;
  end if;
  return new;
end;
$$;

create trigger goals_check_parent before insert or update of parent_id, horizon on public.goals
  for each row execute function public.goals_check_parent();
revoke execute on function public.goals_check_parent() from public, anon, authenticated;
