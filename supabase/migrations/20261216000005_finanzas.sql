-- Fase Finanzas, etapa 1: cuentas, categorías, clientes/proveedores, movimientos,
-- transferencias entre cuentas y comprobantes. Moneda de reporte: pesos (ARS).
--
-- Criterios:
-- * Resultado (devengado): se agrupa por `period` (mes al que corresponde el movimiento).
-- * Caja (percibido): se agrupa por `paid_on` (día en que la plata se movió de verdad).
-- * Inversiones, préstamos y retiros del dueño no forman parte del resultado operativo.
-- * Tarjeta de crédito: es una cuenta "pasivo". La compra cuenta como gasto en su período,
--   pero la caja recién baja cuando se paga el resumen (transferencia a la tarjeta).
-- * USD: cada movimiento en dólares guarda el tipo de cambio que se usó para pasarlo a pesos.

create type public.fin_account_kind as enum ('billetera', 'banco', 'efectivo', 'tarjeta_credito', 'otra');
create type public.fin_currency as enum ('ARS', 'USD');
create type public.fin_movement_type as enum
  ('ingreso', 'costo_directo', 'gasto_operativo', 'inversion', 'prestamo', 'impuesto', 'retiro');
create type public.fin_direction as enum ('entrada', 'salida');
create type public.fin_status as enum ('pendiente', 'pagado', 'cobrado');
create type public.fin_cost_behavior as enum ('fijo', 'variable');
create type public.fin_payment_method as enum
  ('transferencia', 'mercado_pago', 'efectivo', 'tarjeta_credito', 'tarjeta_debito', 'otro');
create type public.fin_party_kind as enum ('cliente', 'proveedor', 'ambos');

-- ---------------------------------------------------------------------------
-- Cuentas
-- ---------------------------------------------------------------------------
create table public.fin_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  kind public.fin_account_kind not null,
  currency public.fin_currency not null default 'ARS',
  opening_balance numeric(16, 2) not null default 0,
  opening_date date not null default current_date,
  is_active boolean not null default true,
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index fin_accounts_created_by_idx on public.fin_accounts (created_by);
create index fin_accounts_updated_by_idx on public.fin_accounts (updated_by);
select public.setup_business_table('fin_accounts');

-- Las tres cuentas que usa Pulleys hoy (saldo inicial en 0: se carga desde la app).
insert into public.fin_accounts (name, kind, currency) values
  ('Mercado Pago', 'billetera', 'ARS'),
  ('Dólares', 'otra', 'USD'),
  ('Tarjeta de crédito', 'tarjeta_credito', 'ARS');

-- ---------------------------------------------------------------------------
-- Categorías (editables). cost_behavior separa fijos de variables para margen y equilibrio.
-- ---------------------------------------------------------------------------
create table public.fin_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  type public.fin_movement_type not null,
  cost_behavior public.fin_cost_behavior,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz,
  unique (type, name)
);
create index fin_categories_created_by_idx on public.fin_categories (created_by);
create index fin_categories_updated_by_idx on public.fin_categories (updated_by);
select public.setup_business_table('fin_categories');

-- Punto de partida editable: nombres genéricos, sin montos.
insert into public.fin_categories (name, type, cost_behavior) values
  ('Abonos de gimnasios', 'ingreso', null),
  ('Implementación / setup', 'ingreso', null),
  ('Otros ingresos', 'ingreso', null),
  ('Comisiones de cobro', 'costo_directo', 'variable'),
  ('Infraestructura por cliente', 'costo_directo', 'variable'),
  ('Sueldos y honorarios', 'gasto_operativo', 'fijo'),
  ('Software y herramientas', 'gasto_operativo', 'fijo'),
  ('Publicidad', 'gasto_operativo', 'variable'),
  ('Contador y legales', 'gasto_operativo', 'fijo'),
  ('Otros gastos', 'gasto_operativo', 'fijo'),
  ('Equipamiento', 'inversion', null),
  ('Desarrollo de producto', 'inversion', null),
  ('Préstamo recibido', 'prestamo', null),
  ('Cuota de préstamo', 'prestamo', null),
  ('Monotributo / IVA / Ganancias', 'impuesto', null),
  ('Ingresos Brutos', 'impuesto', null),
  ('Retiro de socios', 'retiro', null);

-- ---------------------------------------------------------------------------
-- Clientes y proveedores (opcionalmente vinculados a un gimnasio del CRM)
-- ---------------------------------------------------------------------------
create table public.fin_parties (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160),
  kind public.fin_party_kind not null default 'cliente',
  tax_id text check (tax_id is null or char_length(tax_id) <= 20),
  gym_id uuid unique references public.crm_gyms (id) on delete set null,
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz
);
create index fin_parties_created_by_idx on public.fin_parties (created_by);
create index fin_parties_updated_by_idx on public.fin_parties (updated_by);
select public.setup_business_table('fin_parties');

-- ---------------------------------------------------------------------------
-- Movimientos
-- ---------------------------------------------------------------------------
create table public.fin_movements (
  id uuid primary key default gen_random_uuid(),
  type public.fin_movement_type not null,
  direction public.fin_direction not null,
  occurred_on date not null default current_date,
  period date not null,
  due_date date,
  status public.fin_status not null default 'pendiente',
  paid_on date,
  category_id uuid references public.fin_categories (id) on delete set null,
  description text not null check (char_length(description) between 1 and 300),
  amount numeric(16, 2) not null check (amount > 0),
  currency public.fin_currency not null default 'ARS',
  fx_rate numeric(14, 4) check (fx_rate is null or fx_rate > 0),
  amount_ars numeric(18, 2) generated always as (round(amount * coalesce(fx_rate, 1), 2)) stored,
  account_id uuid references public.fin_accounts (id) on delete restrict,
  payment_method public.fin_payment_method,
  party_id uuid references public.fin_parties (id) on delete set null,
  receipt_path text check (receipt_path is null or char_length(receipt_path) <= 300),
  receipt_name text check (receipt_name is null or char_length(receipt_name) <= 255),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz,
  constraint fin_movements_period_first_day check (extract(day from period) = 1),
  constraint fin_movements_paid_consistent check ((status = 'pendiente') = (paid_on is null)),
  constraint fin_movements_status_direction check (
    status = 'pendiente' or (direction = 'entrada' and status = 'cobrado') or (direction = 'salida' and status = 'pagado')),
  constraint fin_movements_usd_needs_rate check (currency = 'ARS' or fx_rate is not null),
  constraint fin_movements_paid_needs_account check (status = 'pendiente' or account_id is not null),
  constraint fin_movements_direction_by_type check (
    type in ('prestamo', 'inversion')
    or (type = 'ingreso' and direction = 'entrada')
    or (type in ('costo_directo', 'gasto_operativo', 'impuesto', 'retiro') and direction = 'salida'))
);
create index fin_movements_period_idx on public.fin_movements (period) where deleted_at is null;
create index fin_movements_paid_idx on public.fin_movements (paid_on) where deleted_at is null;
create index fin_movements_pending_idx on public.fin_movements (due_date) where deleted_at is null and status = 'pendiente';
create index fin_movements_category_idx on public.fin_movements (category_id);
create index fin_movements_account_idx on public.fin_movements (account_id);
create index fin_movements_party_idx on public.fin_movements (party_id);
create index fin_movements_created_by_idx on public.fin_movements (created_by);
create index fin_movements_updated_by_idx on public.fin_movements (updated_by);
select public.setup_business_table('fin_movements');

-- La moneda del movimiento tiene que coincidir con la de la cuenta; ARS no lleva tipo de cambio.
create or replace function public.fin_movement_checks()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_currency public.fin_currency;
begin
  if new.currency = 'ARS' then
    new.fx_rate := null;
  end if;
  if new.account_id is not null then
    select currency into v_currency from public.fin_accounts where id = new.account_id;
    if v_currency is distinct from new.currency then
      raise exception 'La moneda del movimiento (%) no coincide con la de la cuenta (%)', new.currency, v_currency
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;
create trigger fin_movement_checks before insert or update on public.fin_movements
  for each row execute function public.fin_movement_checks();
revoke execute on function public.fin_movement_checks() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Transferencias entre cuentas (no son ingreso ni gasto): pago de tarjeta, compra de USD…
-- ---------------------------------------------------------------------------
create table public.fin_transfers (
  id uuid primary key default gen_random_uuid(),
  occurred_on date not null default current_date,
  from_account_id uuid not null references public.fin_accounts (id) on delete restrict,
  to_account_id uuid not null references public.fin_accounts (id) on delete restrict,
  amount_from numeric(16, 2) not null check (amount_from > 0),
  amount_to numeric(16, 2) not null check (amount_to > 0),
  description text check (description is null or char_length(description) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz,
  constraint fin_transfers_distinct check (from_account_id <> to_account_id)
);
create index fin_transfers_from_idx on public.fin_transfers (from_account_id);
create index fin_transfers_to_idx on public.fin_transfers (to_account_id);
create index fin_transfers_date_idx on public.fin_transfers (occurred_on) where deleted_at is null;
create index fin_transfers_created_by_idx on public.fin_transfers (created_by);
create index fin_transfers_updated_by_idx on public.fin_transfers (updated_by);
select public.setup_business_table('fin_transfers');

-- ---------------------------------------------------------------------------
-- Comprobantes: bucket privado, solo el equipo puede leer y subir.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes', 'comprobantes', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "comprobantes: team reads" on storage.objects
  for select to authenticated using (bucket_id = 'comprobantes' and (select public.is_team_member()));
create policy "comprobantes: team uploads" on storage.objects
  for insert to authenticated with check (bucket_id = 'comprobantes' and (select public.is_team_member()));
create policy "comprobantes: team deletes" on storage.objects
  for delete to authenticated using (bucket_id = 'comprobantes' and (select public.is_team_member()));
