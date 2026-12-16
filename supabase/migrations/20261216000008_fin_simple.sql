-- Finanzas simple (pedido de Ro): abono y costo mensual por gimnasio, y costos fijos del mes.
-- Las tablas anteriores (movimientos, presupuesto, etc.) se conservan; la inversión usa fin_movements.
alter table public.fin_parties
  add column monthly_fee numeric(16, 2) not null default 0 check (monthly_fee >= 0),
  add column monthly_cost numeric(16, 2) not null default 0 check (monthly_cost >= 0),
  add column is_active boolean not null default true,
  add column started_on date;

create table public.fin_fixed_costs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  amount numeric(16, 2) not null check (amount >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index fin_fixed_costs_created_by_idx on public.fin_fixed_costs (created_by);
create index fin_fixed_costs_updated_by_idx on public.fin_fixed_costs (updated_by);
select public.setup_business_table('fin_fixed_costs');
