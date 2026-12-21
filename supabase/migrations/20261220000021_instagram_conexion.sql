-- Motor de Instagram, paso 2: conectar la cuenta de Pulleys (Instagram API con inicio de sesión unificado:
-- Facebook Login for Business con una configuración que da un token de usuario del sistema).
-- ig_connection: una sola fila con la cuenta conectada. El token de Meta se guarda CIFRADO
-- (AES-256-GCM) con la clave IG_TOKEN_KEY, que vive solo en el servidor (Vercel). Aunque alguien
-- del equipo lea la fila, sin esa clave el token no sirve.
-- ig_followers_daily: una foto por día de seguidores, seguidos y publicaciones, para ver la evolución.
-- Solo agrega tablas nuevas; no toca las existentes.
create table public.ig_connection (
  id uuid primary key default gen_random_uuid(),
  slot smallint not null default 1 unique check (slot = 1),
  ig_user_id text not null check (char_length(ig_user_id) <= 100),
  username text check (username is null or char_length(username) <= 100),
  token_cipher text not null check (char_length(token_cipher) <= 4000),
  token_expires_at timestamptz, -- null: el token no vence (usuario del sistema)
  token_refreshed_at timestamptz not null default now(),
  scopes text check (scopes is null or char_length(scopes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index ig_connection_created_by_idx on public.ig_connection (created_by);
create index ig_connection_updated_by_idx on public.ig_connection (updated_by);
select public.setup_business_table('ig_connection');

create table public.ig_followers_daily (
  id uuid primary key default gen_random_uuid(),
  day date not null unique,
  followers_count integer not null check (followers_count >= 0),
  follows_count integer check (follows_count is null or follows_count >= 0),
  media_count integer check (media_count is null or media_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index ig_followers_daily_created_by_idx on public.ig_followers_daily (created_by);
create index ig_followers_daily_updated_by_idx on public.ig_followers_daily (updated_by);
select public.setup_business_table('ig_followers_daily');
