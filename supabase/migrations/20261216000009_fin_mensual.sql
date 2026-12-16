-- Finanzas mes a mes (pedido de Ro): un gimnasio o costo fijo, una vez cargado, se repite todos los meses.
-- Cada cambio (alta, nuevo monto, pausa, reactivación) se guarda como una fila "desde tal mes".
-- El estado de un mes es la última fila con from_month <= ese mes; así los meses anteriores no cambian.
-- Las tablas estaban vacías, así que los montos se sacan de las tablas padre (una sola fuente de verdad).

alter table public.fin_parties
  drop column monthly_fee,
  drop column monthly_cost,
  drop column is_active,
  drop column started_on;

alter table public.fin_fixed_costs
  drop column amount,
  drop column is_active;

create table public.fin_party_rates (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.fin_parties (id) on delete cascade,
  from_month date not null check (extract(day from from_month) = 1),
  monthly_fee numeric(16, 2) not null default 0 check (monthly_fee >= 0),
  monthly_cost numeric(16, 2) not null default 0 check (monthly_cost >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  unique (party_id, from_month)
);
create index fin_party_rates_created_by_idx on public.fin_party_rates (created_by);
create index fin_party_rates_updated_by_idx on public.fin_party_rates (updated_by);
select public.setup_business_table('fin_party_rates');

create table public.fin_fixed_cost_rates (
  id uuid primary key default gen_random_uuid(),
  fixed_cost_id uuid not null references public.fin_fixed_costs (id) on delete cascade,
  from_month date not null check (extract(day from from_month) = 1),
  amount numeric(16, 2) not null default 0 check (amount >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  unique (fixed_cost_id, from_month)
);
create index fin_fixed_cost_rates_created_by_idx on public.fin_fixed_cost_rates (created_by);
create index fin_fixed_cost_rates_updated_by_idx on public.fin_fixed_cost_rates (updated_by);
select public.setup_business_table('fin_fixed_cost_rates');
