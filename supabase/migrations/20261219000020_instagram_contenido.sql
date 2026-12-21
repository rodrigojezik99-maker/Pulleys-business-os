-- Pedido de Ro: motor de Instagram de Pulleys. Primer paso, sin conectar Meta todavía:
-- el calendario de contenido. Cada fila es una pieza (idea, post, carrusel, reel o historia)
-- que pasa por idea -> en preparación -> para aprobar -> aprobada -> publicada.
-- Las columnas ig_* quedan listas para cuando se conecte la API de Instagram y se publique
-- con un tick; hasta entonces se completan a mano (el link) o quedan vacías.
-- Solo agrega una tabla nueva; no toca las existentes.
create table public.ig_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  format text not null default 'post'
    check (format in ('post', 'carrusel', 'reel', 'historia')),
  status text not null default 'idea'
    check (status in ('idea', 'preparacion', 'revision', 'aprobado', 'publicado', 'descartado')),
  pillar text check (pillar is null or char_length(pillar) <= 80),
  brief text check (brief is null or char_length(brief) <= 5000),
  caption text check (caption is null or char_length(caption) <= 2200),
  scheduled_for timestamptz,
  owner_id uuid references public.profiles (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  published_at timestamptz,
  ig_permalink text check (ig_permalink is null or char_length(ig_permalink) <= 500),
  ig_media_id text check (ig_media_id is null or char_length(ig_media_id) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index ig_posts_scheduled_idx on public.ig_posts (scheduled_for) where deleted_at is null;
create index ig_posts_owner_idx on public.ig_posts (owner_id);
create index ig_posts_approved_by_idx on public.ig_posts (approved_by);
create index ig_posts_created_by_idx on public.ig_posts (created_by);
create index ig_posts_updated_by_idx on public.ig_posts (updated_by);
select public.setup_business_table('ig_posts');
