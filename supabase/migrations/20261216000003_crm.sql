-- Pulleys Business OS · Fase 1: CRM comercial.
-- Un gimnasio (crm_gyms) puede tener contactos, oportunidades (crm_deals) e interacciones.
-- Toda tabla de negocio pasa por setup_business_table(): RLS de equipo, autoría y auditoría.

create type public.crm_stage as enum (
  'nuevo', 'primer_contacto', 'contactado', 'calificado', 'demo_pendiente',
  'demo_realizada', 'propuesta_enviada', 'negociacion', 'ganado', 'perdido'
);

create type public.crm_activity_type as enum (
  'llamada', 'reunion', 'demo', 'propuesta', 'mensaje', 'email', 'nota'
);

-- La auditoría ignora los campos que se recalculan solos (último contacto, fecha de etapa),
-- para que Novedades no se llene de ruido.
create or replace function public.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text;
  v_before jsonb;
  v_after jsonb;
  v_id uuid;
begin
  if tg_op = 'INSERT' then
    v_action := 'insert';
    v_after := to_jsonb(new);
    v_id := (to_jsonb(new) ->> 'id')::uuid;
  elsif tg_op = 'DELETE' then
    v_action := 'delete';
    v_before := to_jsonb(old);
    v_id := (to_jsonb(old) ->> 'id')::uuid;
  else
    v_id := (to_jsonb(new) ->> 'id')::uuid;
    select coalesce(jsonb_object_agg(o.key, o.value), '{}'::jsonb),
           coalesce(jsonb_object_agg(n.key, n.value), '{}'::jsonb)
      into v_before, v_after
      from jsonb_each(to_jsonb(old)) o
      join jsonb_each(to_jsonb(new)) n using (key)
     where o.value is distinct from n.value
       and o.key not in ('updated_at', 'updated_by', 'last_activity_at', 'stage_changed_at');
    if v_after = '{}'::jsonb then
      return new;
    end if;
    v_action := case
      when (v_after ? 'deleted_at') and (v_after ->> 'deleted_at') is not null then 'soft_delete'
      when (v_after ? 'deleted_at') and (v_after ->> 'deleted_at') is null then 'restore'
      else 'update'
    end;
  end if;

  insert into public.audit_log (actor_id, action, table_name, row_id, before, after)
  values (auth.uid(), v_action, tg_table_name, v_id, v_before, v_after);

  return coalesce(new, old);
end;
$$;
revoke execute on function public.audit_row() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Catálogos editables
-- ---------------------------------------------------------------------------
create table public.crm_lead_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null
);
create index crm_lead_sources_created_by_idx on public.crm_lead_sources (created_by);
create index crm_lead_sources_updated_by_idx on public.crm_lead_sources (updated_by);
select public.setup_business_table('crm_lead_sources');

create table public.crm_lost_reasons (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null
);
create index crm_lost_reasons_created_by_idx on public.crm_lost_reasons (created_by);
create index crm_lost_reasons_updated_by_idx on public.crm_lost_reasons (updated_by);
select public.setup_business_table('crm_lost_reasons');

create table public.pulleys_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  monthly_price numeric(14, 2) check (monthly_price is null or monthly_price >= 0),
  currency text not null default 'ARS' check (currency in ('ARS', 'USD')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null
);
create index pulleys_plans_created_by_idx on public.pulleys_plans (created_by);
create index pulleys_plans_updated_by_idx on public.pulleys_plans (updated_by);
select public.setup_business_table('pulleys_plans');

insert into public.crm_lead_sources (name, sort_order) values
  ('Instagram', 1), ('Meta Ads', 2), ('Referido', 3), ('Prospección en frío', 4),
  ('WhatsApp', 5), ('Sitio web', 6), ('Evento', 7), ('Otro', 99);

insert into public.crm_lost_reasons (name, sort_order) values
  ('Precio', 1), ('Eligió a la competencia', 2), ('No es el momento', 3),
  ('Sin respuesta', 4), ('No califica', 5), ('Sigue con su sistema actual', 6), ('Otro', 99);

-- ---------------------------------------------------------------------------
-- Gimnasios
-- ---------------------------------------------------------------------------
create table public.crm_gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160),
  city text check (city is null or char_length(city) <= 120),
  address text check (address is null or char_length(address) <= 240),
  instagram text check (instagram is null or char_length(instagram) <= 80),
  website text check (website is null or char_length(website) <= 240),
  estimated_members int check (estimated_members is null or estimated_members >= 0),
  current_system text check (current_system is null or char_length(current_system) <= 160),
  needs text check (needs is null or char_length(needs) <= 4000),
  source_id uuid references public.crm_lead_sources (id) on delete set null,
  owner_id uuid references public.profiles (id) on delete set null,
  entered_on date not null default current_date,
  notes text check (notes is null or char_length(notes) <= 8000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index crm_gyms_owner_idx on public.crm_gyms (owner_id);
create index crm_gyms_source_idx on public.crm_gyms (source_id);
create index crm_gyms_created_by_idx on public.crm_gyms (created_by);
create index crm_gyms_updated_by_idx on public.crm_gyms (updated_by);
create index crm_gyms_name_trgm_idx on public.crm_gyms using gin (name extensions.gin_trgm_ops);
-- Evita duplicados obvios por Instagram.
create unique index crm_gyms_instagram_uidx on public.crm_gyms (lower(instagram))
  where instagram is not null and deleted_at is null;
select public.setup_business_table('crm_gyms');

create table public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.crm_gyms (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  role text check (role is null or char_length(role) <= 80),
  phone text check (phone is null or char_length(phone) <= 40),
  email text check (email is null or char_length(email) <= 160),
  instagram text check (instagram is null or char_length(instagram) <= 80),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index crm_contacts_gym_idx on public.crm_contacts (gym_id);
create index crm_contacts_created_by_idx on public.crm_contacts (created_by);
create index crm_contacts_updated_by_idx on public.crm_contacts (updated_by);
select public.setup_business_table('crm_contacts');

-- ---------------------------------------------------------------------------
-- Oportunidades
-- ---------------------------------------------------------------------------
create table public.crm_deals (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.crm_gyms (id) on delete cascade,
  title text check (title is null or char_length(title) <= 160),
  stage public.crm_stage not null default 'nuevo',
  owner_id uuid references public.profiles (id) on delete set null,
  plan_id uuid references public.pulleys_plans (id) on delete set null,
  expected_mrr numeric(14, 2) check (expected_mrr is null or expected_mrr >= 0),
  currency text not null default 'ARS' check (currency in ('ARS', 'USD')),
  expected_close date,
  next_follow_up date,
  last_activity_at timestamptz,
  stage_changed_at timestamptz not null default now(),
  won_at timestamptz,
  lost_at timestamptz,
  lost_reason_id uuid references public.crm_lost_reasons (id) on delete set null,
  lost_notes text check (lost_notes is null or char_length(lost_notes) <= 2000),
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index crm_deals_stage_idx on public.crm_deals (stage, sort_order) where deleted_at is null;
create index crm_deals_gym_idx on public.crm_deals (gym_id);
create index crm_deals_owner_idx on public.crm_deals (owner_id);
create index crm_deals_plan_idx on public.crm_deals (plan_id);
create index crm_deals_lost_reason_idx on public.crm_deals (lost_reason_id);
create index crm_deals_follow_up_idx on public.crm_deals (next_follow_up) where deleted_at is null;
create index crm_deals_created_by_idx on public.crm_deals (created_by);
create index crm_deals_updated_by_idx on public.crm_deals (updated_by);

create table public.crm_stage_history (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.crm_deals (id) on delete cascade,
  from_stage public.crm_stage,
  to_stage public.crm_stage not null,
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now()
);
create index crm_stage_history_deal_idx on public.crm_stage_history (deal_id, changed_at);
create index crm_stage_history_changed_by_idx on public.crm_stage_history (changed_by);
alter table public.crm_stage_history enable row level security;
create policy "team reads" on public.crm_stage_history
  for select to authenticated using ((select public.is_team_member()));

-- Mantiene fechas de etapa, ganado/perdido y el historial.
create or replace function public.crm_deal_stage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    new.stage_changed_at := now();
    new.won_at := case when new.stage = 'ganado' then coalesce(new.won_at, now()) else null end;
    new.lost_at := case when new.stage = 'perdido' then coalesce(new.lost_at, now()) else null end;
    if new.stage <> 'perdido' then
      new.lost_reason_id := null;
      new.lost_notes := null;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.crm_deal_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    insert into public.crm_stage_history (deal_id, from_stage, to_stage, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.stage end, new.stage, auth.uid());
  end if;
  return new;
end;
$$;

create trigger crm_deal_stage before insert or update of stage on public.crm_deals
  for each row execute function public.crm_deal_stage();
create trigger crm_deal_history after insert or update of stage on public.crm_deals
  for each row execute function public.crm_deal_history();
select public.setup_business_table('crm_deals');

-- ---------------------------------------------------------------------------
-- Interacciones (llamadas, reuniones, demos, propuestas, notas...)
-- ---------------------------------------------------------------------------
create table public.crm_activities (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.crm_gyms (id) on delete cascade,
  deal_id uuid references public.crm_deals (id) on delete set null,
  type public.crm_activity_type not null,
  occurred_at timestamptz not null default now(),
  summary text not null check (char_length(summary) between 1 and 8000),
  outcome text check (outcome is null or char_length(outcome) <= 2000),
  next_follow_up date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index crm_activities_gym_idx on public.crm_activities (gym_id, occurred_at desc);
create index crm_activities_deal_idx on public.crm_activities (deal_id);
create index crm_activities_created_by_idx on public.crm_activities (created_by);
create index crm_activities_updated_by_idx on public.crm_activities (updated_by);

-- Al registrar una interacción se actualiza el último contacto y, si se indicó,
-- el próximo seguimiento de las oportunidades abiertas del gimnasio.
create or replace function public.crm_activity_touch_deal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null then
    return new;
  end if;
  update public.crm_deals d
     set last_activity_at = greatest(coalesce(d.last_activity_at, new.occurred_at), new.occurred_at),
         next_follow_up = coalesce(new.next_follow_up, d.next_follow_up)
   where d.deleted_at is null
     and d.stage not in ('ganado', 'perdido')
     and (d.id = new.deal_id or (new.deal_id is null and d.gym_id = new.gym_id));
  return new;
end;
$$;

create trigger crm_activity_touch_deal after insert on public.crm_activities
  for each row execute function public.crm_activity_touch_deal();
select public.setup_business_table('crm_activities');

revoke execute on function public.crm_deal_stage() from public, anon, authenticated;
revoke execute on function public.crm_deal_history() from public, anon, authenticated;
revoke execute on function public.crm_activity_touch_deal() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Alertas diarias: seguimientos vencidos y oportunidades sin actividad
-- ---------------------------------------------------------------------------
create or replace function public.crm_daily_alerts(p_stale_days int default 7)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int := 0;
  v_today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  r record;
begin
  for r in
    select d.id, d.owner_id, g.name, d.next_follow_up, d.last_activity_at, d.created_at
      from public.crm_deals d
      join public.crm_gyms g on g.id = d.gym_id
     where d.deleted_at is null and g.deleted_at is null
       and d.stage not in ('ganado', 'perdido')
       and d.owner_id is not null
  loop
    if r.next_follow_up is not null and r.next_follow_up <= v_today then
      if not exists (select 1 from public.notifications n
                      where n.recipient_id = r.owner_id and n.kind = 'crm_follow_up'
                        and n.link = '/crm/oportunidades/' || r.id
                        and n.created_at >= v_today::timestamptz) then
        insert into public.notifications (recipient_id, kind, title, link)
        values (r.owner_id, 'crm_follow_up',
                case when r.next_follow_up < v_today then 'Seguimiento vencido: ' else 'Seguimiento para hoy: ' end || r.name,
                '/crm/oportunidades/' || r.id);
        v_count := v_count + 1;
      end if;
    elsif coalesce(r.last_activity_at, r.created_at) < now() - make_interval(days => p_stale_days) then
      if not exists (select 1 from public.notifications n
                      where n.recipient_id = r.owner_id and n.kind = 'crm_stale'
                        and n.link = '/crm/oportunidades/' || r.id
                        and n.created_at >= now() - make_interval(days => p_stale_days)) then
        insert into public.notifications (recipient_id, kind, title, link)
        values (r.owner_id, 'crm_stale', 'Sin actividad hace más de ' || p_stale_days || ' días: ' || r.name,
                '/crm/oportunidades/' || r.id);
        v_count := v_count + 1;
      end if;
    end if;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.crm_daily_alerts(int) from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('crm-daily-alerts', '0 11 * * *', 'select public.crm_daily_alerts()'); -- 08:00 en Buenos Aires
