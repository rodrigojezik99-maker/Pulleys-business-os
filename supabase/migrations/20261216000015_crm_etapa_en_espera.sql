-- Etapa "En espera": el gimnasio no se perdió, pero tiene que resolver cosas antes de avanzar.
-- Se retoma en la fecha del próximo paso; mientras tanto no manda avisos de "sin actividad".
alter type public.crm_stage add value if not exists 'en_espera' after 'periodo_prueba';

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
    elsif r.stage::text not in ('ganado', 'en_espera') and coalesce(r.last_activity_at, r.created_at) < now() - make_interval(days => p_stale_days) then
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
