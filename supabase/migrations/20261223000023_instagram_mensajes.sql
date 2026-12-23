-- Mensajes directos de Instagram en el Inbox (pedido de Ro).
--
-- Flujo: Meta llama a /api/instagram/webhook -> la ruta valida la firma con META_APP_SECRET ->
-- guarda con ig_store_messages(). La ruta no tiene sesión (entra como anon), así que la función
-- exige una clave derivada de IG_TOKEN_KEY; acá solo se guarda su hash (ig_connection.webhook_key_hash),
-- que se carga al tocar "Activar mensajes".
-- No usan setup_business_table a propósito: copiaría conversaciones privadas en audit_log.
-- Solo agrega tablas y columnas nuevas; no toca datos existentes.
alter table public.ig_connection
  add column webhook_key_hash text check (webhook_key_hash is null or char_length(webhook_key_hash) = 64),
  add column webhook_enabled_at timestamptz;

create table public.ig_threads (
  id uuid primary key default gen_random_uuid(),
  ig_account_id text not null check (char_length(ig_account_id) <= 100),
  contact_id text not null check (char_length(contact_id) <= 100), -- ID de la persona para esta cuenta (IGSID)
  username text check (username is null or char_length(username) <= 100),
  name text check (name is null or char_length(name) <= 200),
  profile_checked_at timestamptz,
  pending boolean not null default false, -- true: hay un mensaje de la persona sin atender
  last_mid text,
  last_text text,
  last_from_us boolean not null default false,
  last_message_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (ig_account_id, contact_id)
);
create index ig_threads_recent_idx on public.ig_threads (pending, last_message_at desc);

create table public.ig_messages (
  mid text primary key check (char_length(mid) <= 1000),
  thread_id uuid not null references public.ig_threads (id) on delete cascade,
  from_us boolean not null,
  body text check (body is null or char_length(body) <= 5000),
  kinds text[] not null default '{}', -- adjuntos: image, video, audio, share, story_mention...
  sent_at timestamptz not null,
  deleted_at timestamptz, -- la persona lo borró en Instagram: se elimina el contenido
  created_at timestamptz not null default now()
);
create index ig_messages_thread_idx on public.ig_messages (thread_id, sent_at desc);

alter table public.ig_threads enable row level security;
create policy "ig_threads: team reads" on public.ig_threads
  for select to authenticated using ((select public.is_team_member()));
create policy "ig_threads: team updates" on public.ig_threads
  for update to authenticated using ((select public.is_team_member())) with check ((select public.is_team_member()));
alter table public.ig_messages enable row level security;
create policy "ig_messages: team reads" on public.ig_messages
  for select to authenticated using ((select public.is_team_member()));

-- p_events: [{contact, mid, from_us, text, kinds, sent_at, deleted}]. Devuelve cuántos mensajes nuevos guardó.
-- Meta puede repetir o desordenar avisos: el mid evita duplicados y la conversación solo avanza en el tiempo.
create or replace function public.ig_store_messages(p_key text, p_account text, p_events jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event jsonb;
  v_thread uuid;
  v_sent timestamptz;
  v_from_us boolean;
  v_text text;
  v_new integer := 0;
begin
  if p_key is null or not exists (
    select 1 from public.ig_connection c
     where c.deleted_at is null and c.ig_user_id = p_account
       and c.webhook_key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
  ) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;

  for v_event in select value from jsonb_array_elements(p_events) loop
    if (v_event ->> 'deleted')::boolean then
      update public.ig_messages set body = null, kinds = '{}', deleted_at = now()
       where mid = v_event ->> 'mid' and deleted_at is null;
      update public.ig_threads set last_text = null where last_mid = v_event ->> 'mid';
      continue;
    end if;

    v_sent := (v_event ->> 'sent_at')::timestamptz;
    v_from_us := (v_event ->> 'from_us')::boolean;
    v_text := left(v_event ->> 'text', 5000);

    insert into public.ig_threads (ig_account_id, contact_id, last_message_at)
    values (p_account, v_event ->> 'contact', '-infinity')
    on conflict (ig_account_id, contact_id) do nothing;
    select t.id into v_thread from public.ig_threads t
     where t.ig_account_id = p_account and t.contact_id = v_event ->> 'contact'
     for update;

    insert into public.ig_messages (mid, thread_id, from_us, body, kinds, sent_at)
    values (v_event ->> 'mid', v_thread, v_from_us, v_text,
            array(select jsonb_array_elements_text(v_event -> 'kinds')), v_sent)
    on conflict (mid) do nothing;
    if not found then continue; end if;
    v_new := v_new + 1;

    -- Si responden desde Instagram, la conversación queda atendida sola.
    update public.ig_threads
       set last_mid = v_event ->> 'mid', last_text = left(v_text, 300), last_from_us = v_from_us,
           last_message_at = v_sent, pending = not v_from_us
     where id = v_thread and last_message_at <= v_sent;
  end loop;
  return v_new;
end;
$$;
revoke execute on function public.ig_store_messages(text, text, jsonb) from public, authenticated;
grant execute on function public.ig_store_messages(text, text, jsonb) to anon;
