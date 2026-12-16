-- Pulleys Business OS · Fase 0: núcleo compartido.
-- Modelo de acceso: los miembros activos del equipo (profiles.is_active) tienen acceso
-- completo a todo; cualquier otro usuario, anónimo o no, no ve nada.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Perfiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  short_name text check (short_name is null or char_length(short_name) <= 40),
  email text,
  phone text check (phone is null or char_length(phone) <= 40),
  title text check (title is null or char_length(title) <= 120),
  avatar_path text,
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Crea el perfil al dar de alta un usuario en Auth (las altas se hacen por invitación;
-- el registro público está desactivado).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Regla de acceso única para todo el sistema.
create or replace function public.is_team_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and is_active
  );
$$;

revoke execute on function public.is_team_member() from public, anon;
grant execute on function public.is_team_member() to authenticated;

-- ---------------------------------------------------------------------------
-- Utilidades: timestamps, autoría y auditoría
-- ---------------------------------------------------------------------------
create or replace function public.set_row_meta()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := coalesce(new.created_at, now());
    new.created_by := coalesce(new.created_by, auth.uid());
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('insert', 'update', 'delete', 'soft_delete', 'restore')),
  table_name text not null,
  row_id uuid,
  summary text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_created_idx on public.audit_log (created_at desc);
create index audit_log_row_idx on public.audit_log (table_name, row_id);
create index audit_log_actor_idx on public.audit_log (actor_id);

-- Trigger genérico: registra altas, cambios y bajas. Solo guarda las columnas que cambiaron.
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
       and o.key not in ('updated_at', 'updated_by');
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

-- Aplica RLS de equipo, metadatos y auditoría a una tabla de negocio.
create or replace function public.setup_business_table(p_table text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format('alter table public.%I enable row level security', p_table);
  execute format(
    'create policy "team full access" on public.%I for all to authenticated
       using ((select public.is_team_member())) with check ((select public.is_team_member()))',
    p_table);
  execute format(
    'create trigger set_row_meta before insert or update on public.%I
       for each row execute function public.set_row_meta()', p_table);
  execute format(
    'create trigger audit_row after insert or update or delete on public.%I
       for each row execute function public.audit_row()', p_table);
end;
$$;

revoke execute on function public.setup_business_table(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Profiles: RLS propio (sin created_by) y auditoría
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

create policy "profiles: team reads" on public.profiles
  for select to authenticated using ((select public.is_team_member()));

create policy "profiles: team updates" on public.profiles
  for update to authenticated
  using ((select public.is_team_member()))
  with check ((select public.is_team_member()));

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger touch_updated_at before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger audit_row after update on public.profiles
  for each row execute function public.audit_row();

-- audit_log: se lee, nunca se edita ni se borra desde la app.
alter table public.audit_log enable row level security;
create policy "audit_log: team reads" on public.audit_log
  for select to authenticated using ((select public.is_team_member()));

-- ---------------------------------------------------------------------------
-- Organización
-- ---------------------------------------------------------------------------
create table public.org_areas (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  description text check (description is null or char_length(description) <= 2000),
  parent_id uuid references public.org_areas (id) on delete set null,
  lead_id uuid references public.profiles (id) on delete set null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index org_areas_parent_idx on public.org_areas (parent_id);
create index org_areas_lead_idx on public.org_areas (lead_id);
create index org_areas_created_by_idx on public.org_areas (created_by);
create index org_areas_updated_by_idx on public.org_areas (updated_by);
select public.setup_business_table('org_areas');

-- ---------------------------------------------------------------------------
-- Tareas
-- ---------------------------------------------------------------------------
create type public.task_status as enum ('pendiente', 'en_curso', 'bloqueada', 'en_revision', 'hecha', 'cancelada');
create type public.task_priority as enum ('baja', 'media', 'alta', 'urgente');

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  description text check (description is null or char_length(description) <= 10000),
  status public.task_status not null default 'pendiente',
  priority public.task_priority not null default 'media',
  assignee_id uuid references public.profiles (id) on delete set null,
  area_id uuid references public.org_areas (id) on delete set null,
  due_date date,
  completed_at timestamptz,
  -- Vínculo opcional con una entidad de otro módulo (gimnasio, contenido, conversación...).
  entity_type text check (entity_type is null or char_length(entity_type) <= 40),
  entity_id uuid,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index tasks_open_idx on public.tasks (status, due_date) where deleted_at is null;
create index tasks_assignee_idx on public.tasks (assignee_id) where deleted_at is null;
create index tasks_assignee_fk_idx on public.tasks (assignee_id);
create index tasks_area_idx on public.tasks (area_id);
create index tasks_entity_idx on public.tasks (entity_type, entity_id);
create index tasks_created_by_idx on public.tasks (created_by);
create index tasks_updated_by_idx on public.tasks (updated_by);

create or replace function public.tasks_completed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'hecha' and (tg_op = 'INSERT' or old.status is distinct from 'hecha') then
    new.completed_at := now();
  elsif new.status <> 'hecha' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create trigger tasks_completed_at before insert or update of status on public.tasks
  for each row execute function public.tasks_completed_at();
select public.setup_business_table('tasks');

-- ---------------------------------------------------------------------------
-- Comentarios, adjuntos y etiquetas (polimórficos)
-- ---------------------------------------------------------------------------
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (char_length(entity_type) <= 40),
  entity_id uuid not null,
  body text not null check (char_length(body) between 1 and 10000),
  is_internal_note boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index comments_entity_idx on public.comments (entity_type, entity_id, created_at);
create index comments_created_by_idx on public.comments (created_by);
create index comments_updated_by_idx on public.comments (updated_by);
select public.setup_business_table('comments');

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (char_length(entity_type) <= 40),
  entity_id uuid not null,
  storage_path text not null,
  file_name text not null check (char_length(file_name) <= 255),
  mime_type text,
  size_bytes bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index attachments_entity_idx on public.attachments (entity_type, entity_id);
create index attachments_created_by_idx on public.attachments (created_by);
create index attachments_updated_by_idx on public.attachments (updated_by);
select public.setup_business_table('attachments');

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 40),
  color text check (color is null or char_length(color) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null
);
create index tags_created_by_idx on public.tags (created_by);
create index tags_updated_by_idx on public.tags (updated_by);
select public.setup_business_table('tags');

create table public.entity_tags (
  id uuid primary key default gen_random_uuid(),
  tag_id uuid not null references public.tags (id) on delete cascade,
  entity_type text not null check (char_length(entity_type) <= 40),
  entity_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  unique (tag_id, entity_type, entity_id)
);
create index entity_tags_entity_idx on public.entity_tags (entity_type, entity_id);
create index entity_tags_created_by_idx on public.entity_tags (created_by);
create index entity_tags_updated_by_idx on public.entity_tags (updated_by);
select public.setup_business_table('entity_tags');

-- ---------------------------------------------------------------------------
-- Notificaciones (cada persona ve las suyas) y lectura del feed de Novedades
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (char_length(kind) <= 40),
  title text not null check (char_length(title) <= 200),
  body text check (body is null or char_length(body) <= 1000),
  link text check (link is null or char_length(link) <= 500),
  actor_id uuid references public.profiles (id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_actor_idx on public.notifications (actor_id);

alter table public.notifications enable row level security;
create policy "notifications: team reads all" on public.notifications
  for select to authenticated using ((select public.is_team_member()));
create policy "notifications: team creates" on public.notifications
  for insert to authenticated with check ((select public.is_team_member()));
create policy "notifications: recipient marks read" on public.notifications
  for update to authenticated
  using ((select public.is_team_member()) and recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));
create policy "notifications: recipient deletes" on public.notifications
  for delete to authenticated
  using ((select public.is_team_member()) and recipient_id = (select auth.uid()));

-- Notifica al responsable cuando le asignan una tarea (si no se la asignó a sí mismo).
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
    values (new.assignee_id, 'task_assigned', 'Te asignaron: ' || new.title, '/tareas?id=' || new.id, auth.uid());
  end if;
  return new;
end;
$$;

create trigger notify_task_assignment after insert or update of assignee_id on public.tasks
  for each row execute function public.notify_task_assignment();

create table public.feed_reads (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now()
);
alter table public.feed_reads enable row level security;
create policy "feed_reads: own row" on public.feed_reads
  for all to authenticated
  using ((select public.is_team_member()) and user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Sesiones: listar y revocar (Configuración > Sesiones)
-- ---------------------------------------------------------------------------
create or replace function public.list_team_sessions()
returns table (
  session_id uuid,
  user_id uuid,
  full_name text,
  user_agent text,
  ip text,
  created_at timestamptz,
  refreshed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_team_member() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select s.id, s.user_id, p.full_name, s.user_agent, host(s.ip), s.created_at,
           coalesce(s.refreshed_at::timestamptz, s.updated_at)
      from auth.sessions s
      join public.profiles p on p.id = s.user_id
     order by coalesce(s.refreshed_at::timestamptz, s.updated_at) desc nulls last;
end;
$$;

-- Revoca una sesión (o todas las de un usuario si p_session_id es null). El refresh token
-- queda inválido; el access token vigente vence en minutos y la app vuelve al login.
create or replace function public.revoke_sessions(p_user_id uuid, p_session_id uuid default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare v_count int;
begin
  if not public.is_team_member() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from auth.sessions
   where user_id = p_user_id
     and (p_session_id is null or id = p_session_id);
  get diagnostics v_count = row_count;
  insert into public.audit_log (actor_id, action, table_name, row_id, summary)
  values (auth.uid(), 'delete', 'auth.sessions', p_user_id,
          case when p_session_id is null then 'revocó todas las sesiones' else 'revocó una sesión' end);
  return v_count;
end;
$$;

revoke execute on function public.list_team_sessions() from public, anon;
revoke execute on function public.revoke_sessions(uuid, uuid) from public, anon;
grant execute on function public.list_team_sessions() to authenticated;
grant execute on function public.revoke_sessions(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Novedades: vista del feed sobre audit_log (respeta RLS de quien consulta)
-- ---------------------------------------------------------------------------
create view public.activity_feed
with (security_invoker = true) as
  select a.id, a.created_at, a.action, a.table_name, a.row_id, a.summary,
         a.actor_id, p.full_name as actor_name, a.after, a.before
    from public.audit_log a
    left join public.profiles p on p.id = a.actor_id
   where a.table_name not in ('feed_reads');

-- Realtime para la campana de notificaciones.
alter publication supabase_realtime add table public.notifications;
