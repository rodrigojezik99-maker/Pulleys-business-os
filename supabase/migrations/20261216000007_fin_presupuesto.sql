-- Finanzas etapa 3: presupuesto mensual por categoría (en pesos).
create table public.fin_budgets (
  id uuid primary key default gen_random_uuid(),
  period date not null check (extract(day from period) = 1),
  category_id uuid not null references public.fin_categories (id) on delete cascade,
  amount_ars numeric(16, 2) not null check (amount_ars >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz,
  unique (period, category_id)
);
create index fin_budgets_category_idx on public.fin_budgets (category_id);
create index fin_budgets_created_by_idx on public.fin_budgets (created_by);
create index fin_budgets_updated_by_idx on public.fin_budgets (updated_by);
select public.setup_business_table('fin_budgets');
