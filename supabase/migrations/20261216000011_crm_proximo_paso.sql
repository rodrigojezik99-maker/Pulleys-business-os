-- CRM mínimo (pedido de Ro): cada oportunidad abierta tiene un próximo paso escrito y una fecha.
-- Los clientes (ganados) también reciben seguimiento después de la venta.
-- Las etiquetas del gimnasio (rubro, zona, tipo) usan las tablas genéricas tags / entity_tags.

alter table public.crm_deals
  add column next_step text check (next_step is null or char_length(next_step) <= 300);

-- Orígenes: "Referido" pasa a llamarse "Recomendación" y se suma "Local" (pasó por el lugar).
update public.crm_lead_sources set name = 'Recomendación' where name = 'Referido';
insert into public.crm_lead_sources (name, sort_order) values ('Local (pasó por el lugar)', 8)
  on conflict (name) do nothing;

-- Al registrar una interacción también se actualiza el cliente ganado (no solo las abiertas).
create or replace function public.crm_activity_touch_deal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null then
    return new;
  end if;
  update public.crm_deals d
     set last_activity_at = greatest(coalesce(d.last_activity_at, new.occurred_at), new.occurred_at),
         next_follow_up = coalesce(new.next_follow_up, d.next_follow_up)
   where d.deleted_at is null
     and d.stage <> 'perdido'
     and (d.id = new.deal_id or (new.deal_id is null and d.gym_id = new.gym_id));
  return new;
end;
$$;
revoke execute on function public.crm_activity_touch_deal() from public, anon, authenticated;

-- Avisos diarios: los clientes con próximo paso vencido también avisan (sin el aviso de "sin actividad").
create or replace function public.crm_daily_alerts(p_stale_days int default 7)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int := 0;
  v_today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  r record;
begin
  for r in
    select d.id, d.stage, d.owner_id, g.name, d.next_follow_up, d.next_step, d.last_activity_at, d.created_at
      from public.crm_deals d
      join public.crm_gyms g on g.id = d.gym_id
     where d.deleted_at is null and g.deleted_at is null
       and d.stage <> 'perdido'
       and d.owner_id is not null
  loop
    if r.next_follow_up is not null and r.next_follow_up <= v_today then
      if not exists (select 1 from public.notifications n
                      where n.recipient_id = r.owner_id and n.kind = 'crm_follow_up'
                        and n.link = '/crm/oportunidades/' || r.id
                        and n.created_at >= v_today::timestamptz) then
        insert into public.notifications (recipient_id, kind, title, link)
        values (r.owner_id, 'crm_follow_up',
                left(case when r.next_follow_up < v_today then 'Próximo paso atrasado: ' else 'Próximo paso para hoy: ' end
                     || r.name || coalesce(' · ' || r.next_step, ''), 200),
                '/crm/oportunidades/' || r.id);
        v_count := v_count + 1;
      end if;
    elsif r.stage <> 'ganado' and coalesce(r.last_activity_at, r.created_at) < now() - make_interval(days => p_stale_days) then
      if not exists (select 1 from public.notifications n
                      where n.recipient_id = r.owner_id and n.kind = 'crm_stale'
                        and n.link = '/crm/oportunidades/' || r.id
                        and n.created_at >= now() - make_interval(days => p_stale_days)) then
        insert into public.notifications (recipient_id, kind, title, link)
        values (r.owner_id, 'crm_stale', 'Sin actividad hace más de ' || p_stale_days || ' días: ' || r.name,
                '/crm/oportunidades/' || r.id);
        v_count := v_count + 1;
      end if;
    end if;
  end loop;
  return v_count;
end;
$$;
revoke execute on function public.crm_daily_alerts(int) from public, anon, authenticated;
