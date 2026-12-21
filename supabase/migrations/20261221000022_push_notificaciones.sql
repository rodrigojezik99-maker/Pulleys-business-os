-- Notificaciones push al celular (pedido de Ro): cada persona activa las notificaciones
-- en su dispositivo (la app agregada a inicio) y todos los días a las 10:00 de Buenos Aires
-- le llega un resumen con sus pendientes del día.
--
-- Flujo diario: pg_cron -> pg_net llama a /api/push/diario con un secreto -> la ruta pide el
-- resumen a push_daily_digest(secreto) y manda los push con web-push.
-- El secreto y la URL de la app viven en Supabase Vault (no en el repositorio):
--   select vault.create_secret('<mismo valor que CRON_SECRET en Vercel>', 'push_cron_secret');
--   select vault.create_secret('https://<dominio de la app>', 'push_app_url');

create extension if not exists pg_net;

-- ---------------------------------------------------------------------------
-- Suscripciones: una por dispositivo (celular, compu). Cada persona ve y maneja las suyas.
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  device text check (device is null or char_length(device) <= 300),
  created_at timestamptz not null default now(),
  last_sent_at timestamptz
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy "push_subscriptions: own" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_team_member()))
  with check (user_id = (select auth.uid()) and (select public.is_team_member()));

-- ---------------------------------------------------------------------------
-- Resumen del día: una fila por dispositivo suscripto, con las tareas y los seguimientos
-- del CRM de esa persona que vencen hoy o están atrasados. Solo responde con el secreto.
-- ---------------------------------------------------------------------------
create or replace function public.push_daily_digest(p_secret text)
returns table (
  subscription_id uuid,
  endpoint text,
  p256dh text,
  auth text,
  user_name text,
  tasks jsonb,
  follow_ups jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_secret text;
  v_today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'push_cron_secret';
  if v_secret is null or p_secret is distinct from v_secret then
    raise exception 'no autorizado' using errcode = '42501';
  end if;

  return query
  select ps.id, ps.endpoint, ps.p256dh, ps.auth,
         coalesce(nullif(p.short_name, ''), split_part(p.full_name, ' ', 1)),
         coalesce((
           select jsonb_agg(jsonb_build_object('title', t.title, 'due', t.due_date, 'priority', t.priority)
                            order by t.due_date, t.created_at)
             from public.tasks t
            where t.assignee_id = p.id and t.deleted_at is null
              and t.status not in ('hecha', 'cancelada')
              and t.due_date <= v_today
         ), '[]'::jsonb),
         coalesce((
           select jsonb_agg(jsonb_build_object('gym', g.name, 'step', d.next_step, 'due', d.next_follow_up)
                            order by d.next_follow_up)
             from public.crm_deals d
             join public.crm_gyms g on g.id = d.gym_id
            where d.owner_id = p.id and d.deleted_at is null and g.deleted_at is null
              and d.stage <> 'perdido'
              and d.next_follow_up <= v_today
         ), '[]'::jsonb)
    from public.push_subscriptions ps
    join public.profiles p on p.id = ps.user_id
   where p.is_active;
end;
$$;

-- Después del envío: marca los dispositivos que recibieron y borra los que ya no existen
-- (el navegador dio de baja la suscripción o se desinstaló la app).
create or replace function public.push_report_delivery(p_secret text, p_sent uuid[], p_gone uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'push_cron_secret';
  if v_secret is null or p_secret is distinct from v_secret then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  update public.push_subscriptions set last_sent_at = now() where id = any (coalesce(p_sent, '{}'));
  delete from public.push_subscriptions where id = any (coalesce(p_gone, '{}'));
end;
$$;

revoke execute on function public.push_daily_digest(text) from public, authenticated;
revoke execute on function public.push_report_delivery(text, uuid[], uuid[]) from public, authenticated;
-- La ruta no tiene sesión: entra con la clave publicable (rol anon) y el secreto.
grant execute on function public.push_daily_digest(text) to anon;
grant execute on function public.push_report_delivery(text, uuid[], uuid[]) to anon;

-- ---------------------------------------------------------------------------
-- Disparo diario: 13:00 UTC = 10:00 en Buenos Aires.
-- ---------------------------------------------------------------------------
create or replace function public.push_trigger_daily()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'push_app_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'push_cron_secret';
  if v_url is null or v_secret is null then
    raise notice 'Push diario sin configurar: faltan push_app_url o push_cron_secret en Vault';
    return null;
  end if;
  return net.http_post(
    url := rtrim(v_url, '/') || '/api/push/diario',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
end;
$$;
revoke execute on function public.push_trigger_daily() from public, anon, authenticated;

select cron.schedule('push-daily-digest', '0 13 * * *', 'select public.push_trigger_daily()');
