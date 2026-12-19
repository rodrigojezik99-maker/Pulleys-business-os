-- Pedido de Ro: sección de Prompts. Un lugar compartido para anotar los prompts que dieron buen
-- resultado trabajando (Ro, Miguel o Felicitas), para reusarlos. Quién lo anotó queda en created_by.
-- Solo agrega una tabla nueva; no toca las existentes.
create table public.prompts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  body text not null check (char_length(body) between 1 and 20000),
  use_case text check (use_case is null or char_length(use_case) <= 2000),
  category text not null default 'otro'
    check (category in ('ventas', 'marketing', 'contenido', 'atencion', 'producto', 'operaciones', 'otro')),
  tool text check (tool is null or char_length(tool) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index prompts_open_idx on public.prompts (created_at desc) where deleted_at is null;
create index prompts_created_by_idx on public.prompts (created_by);
create index prompts_updated_by_idx on public.prompts (updated_by);
select public.setup_business_table('prompts');
