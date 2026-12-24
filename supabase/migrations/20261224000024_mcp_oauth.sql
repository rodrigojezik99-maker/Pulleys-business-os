-- Conector de Claude (MCP). Cada integrante autoriza a Claude con su propio usuario, y el token que recibe
-- Claude es un token de Supabase. Para que ese token no sirva para más de lo que ofrece el MCP, la base
-- lo limita por su cuenta: todo cerrado, salvo leer tareas, ideas, CRM y calendario de Instagram, y crear tareas e ideas.
-- Las sesiones normales de la app no traen client_id y siguen igual que siempre.

create or replace function public.is_oauth_client()
returns boolean
language sql
stable
set search_path = ''
as $$
  select (select auth.jwt()) ->> 'client_id' is not null;
$$;
revoke execute on function public.is_oauth_client() from public, anon;
grant execute on function public.is_oauth_client() to authenticated;

-- Políticas restrictivas: se suman (AND) a las que ya existen. p_ops son las operaciones permitidas a Claude.
create or replace function public.limit_oauth_access(p_table text, p_ops text[] default '{}')
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_op text;
begin
  foreach v_op in array array['select', 'insert', 'update', 'delete'] loop
    execute format('drop policy if exists %I on public.%I', 'oauth: ' || v_op, p_table);
    if not v_op = any (p_ops) then
      execute format(
        'create policy %I on public.%I as restrictive for %s to authenticated %s (not (select public.is_oauth_client()))',
        'oauth: ' || v_op, p_table, v_op, case when v_op = 'insert' then 'with check' else 'using' end);
    end if;
  end loop;
end;
$$;
revoke execute on function public.limit_oauth_access(text, text[]) from public, anon, authenticated;

-- Todas las tablas cerradas…
do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    perform public.limit_oauth_access(t);
  end loop;
end;
$$;

-- …y se abre solo lo que usan las herramientas.
select public.limit_oauth_access('profiles', '{select}');
select public.limit_oauth_access('tasks', '{select,insert}');
select public.limit_oauth_access('inbox_items', '{select,insert}');
select public.limit_oauth_access('crm_gyms', '{select}');
select public.limit_oauth_access('crm_contacts', '{select}');
select public.limit_oauth_access('crm_deals', '{select}');
select public.limit_oauth_access('crm_activities', '{select}');
select public.limit_oauth_access('ig_posts', '{select}');

create policy "oauth: sin archivos" on storage.objects as restrictive
  for all to authenticated
  using (not (select public.is_oauth_client())) with check (not (select public.is_oauth_client()));

-- Las tablas nuevas nacen cerradas para Claude.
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
  perform public.limit_oauth_access(p_table);
  execute format(
    'create trigger set_row_meta before insert or update on public.%I
       for each row execute function public.set_row_meta()', p_table);
  execute format(
    'create trigger audit_row after insert or update or delete on public.%I
       for each row execute function public.audit_row()', p_table);
end;
$$;
revoke execute on function public.setup_business_table(text) from public, anon, authenticated;

-- Sesiones: Claude no puede verlas ni cerrarlas. La lista marca cuáles son de Claude.
drop function public.list_team_sessions();
create function public.list_team_sessions()
returns table (
  session_id uuid,
  user_id uuid,
  full_name text,
  user_agent text,
  ip text,
  created_at timestamptz,
  refreshed_at timestamptz,
  oauth_client text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_team_member() or public.is_oauth_client() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select s.id, s.user_id, p.full_name, s.user_agent, host(s.ip), s.created_at,
           coalesce(s.refreshed_at::timestamptz, s.updated_at),
           case when s.oauth_client_id is not null then coalesce(c.client_name, 'Claude') end
      from auth.sessions s
      join public.profiles p on p.id = s.user_id
      left join auth.oauth_clients c on c.id = s.oauth_client_id
     order by coalesce(s.refreshed_at::timestamptz, s.updated_at) desc nulls last;
end;
$$;

create or replace function public.revoke_sessions(p_user_id uuid, p_session_id uuid default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare v_count int;
begin
  if not public.is_team_member() or public.is_oauth_client() then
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
