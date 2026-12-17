-- Pedido de Ro: Identidad, Decisiones y personalizaciones por gimnasio.
-- Solo agrega tablas nuevas; no toca las existentes.

-- ---------------------------------------------------------------------------
-- Identidad: la visión (una sola, el norte) y uno o más nichos con su oferta y cliente ideal.
-- ---------------------------------------------------------------------------
create table public.org_identity (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),  -- una sola fila
  vision text check (vision is null or char_length(vision) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null
);
create index org_identity_created_by_idx on public.org_identity (created_by);
create index org_identity_updated_by_idx on public.org_identity (updated_by);
select public.setup_business_table('org_identity');

create table public.identity_niches (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  specific_niche text check (specific_niche is null or char_length(specific_niche) <= 1000),
  ideal_client text check (ideal_client is null or char_length(ideal_client) <= 2000),
  offer text check (offer is null or char_length(offer) <= 2000),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index identity_niches_open_idx on public.identity_niches (sort_order, created_at) where deleted_at is null;
create index identity_niches_created_by_idx on public.identity_niches (created_by);
create index identity_niches_updated_by_idx on public.identity_niches (updated_by);
select public.setup_business_table('identity_niches');

-- ---------------------------------------------------------------------------
-- Decisiones: ideas o temas que hay que decidir, con responsable.
-- abierta = para charlar; pendiente = esperando algo (un dato, una persona); decidida / descartada = cerrada.
-- ---------------------------------------------------------------------------
create type public.decision_status as enum ('abierta', 'pendiente', 'decidida', 'descartada');

create table public.decisions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  details text check (details is null or char_length(details) <= 5000),
  status public.decision_status not null default 'abierta',
  owner_id uuid references public.profiles (id) on delete set null,
  due_date date,
  resolution text check (resolution is null or char_length(resolution) <= 5000),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index decisions_open_idx on public.decisions (status, created_at desc) where deleted_at is null;
create index decisions_owner_idx on public.decisions (owner_id);
create index decisions_created_by_idx on public.decisions (created_by);
create index decisions_updated_by_idx on public.decisions (updated_by);
select public.setup_business_table('decisions');

-- ---------------------------------------------------------------------------
-- Personalizaciones por gimnasio: qué se le cambió (precio, condiciones, funcionalidad…).
-- ---------------------------------------------------------------------------
create table public.crm_gym_customizations (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.crm_gyms (id) on delete cascade,
  kind text not null check (kind in ('precio', 'condiciones', 'funcionalidad', 'otro')),
  detail text not null check (char_length(detail) between 1 and 2000),
  effective_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index crm_gym_customizations_gym_idx on public.crm_gym_customizations (gym_id, effective_on desc) where deleted_at is null;
create index crm_gym_customizations_created_by_idx on public.crm_gym_customizations (created_by);
create index crm_gym_customizations_updated_by_idx on public.crm_gym_customizations (updated_by);
select public.setup_business_table('crm_gym_customizations');
