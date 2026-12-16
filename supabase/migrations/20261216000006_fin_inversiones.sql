-- Finanzas etapa 2: inversiones y recupero.
-- Una inversión agrupa los movimientos que se le atribuyen (aportes, costos asociados y cobros).
-- Los indicadores (recupero, VAN, TIR) se calculan en la app a partir de esos flujos fechados.
create type public.fin_investment_status as enum ('activa', 'cerrada');

create table public.fin_investments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  started_on date not null,
  description text check (description is null or char_length(description) <= 2000),
  discount_rate numeric(6, 2) check (discount_rate is null or (discount_rate > -100 and discount_rate < 1000)),
  residual_value numeric(16, 2) check (residual_value is null or residual_value >= 0),
  residual_on date,
  status public.fin_investment_status not null default 'activa',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index fin_investments_created_by_idx on public.fin_investments (created_by);
create index fin_investments_updated_by_idx on public.fin_investments (updated_by);
select public.setup_business_table('fin_investments');

alter table public.fin_movements
  add column investment_id uuid references public.fin_investments (id) on delete set null;
create index fin_movements_investment_idx on public.fin_movements (investment_id);
