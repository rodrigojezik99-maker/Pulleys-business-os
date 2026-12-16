-- Inbox (pedido de Ro): reemplaza la pantalla de Novedades. Un lugar compartido para anotar ideas
-- o lo que sea, y convertirlas después en algo accionable (por ahora tarea o proceso).
-- El historial de cambios (audit_log, activity_feed) y feed_reads se conservan: el historial sigue
-- visible en el detalle de cada tarea y de cada persona.
create type public.inbox_status as enum ('nueva', 'convertida', 'archivada');

create table public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(body) between 1 and 5000),
  status public.inbox_status not null default 'nueva',
  converted_type text check (converted_type is null or converted_type in ('task', 'process')),
  converted_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz,
  check ((status = 'convertida') = (converted_type is not null and converted_id is not null))
);
create index inbox_items_open_idx on public.inbox_items (status, created_at desc) where deleted_at is null;
create index inbox_items_created_by_idx on public.inbox_items (created_by);
create index inbox_items_updated_by_idx on public.inbox_items (updated_by);
select public.setup_business_table('inbox_items');
