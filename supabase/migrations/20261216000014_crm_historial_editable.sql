-- Permite corregir la fecha o borrar entradas del historial de etapas.
create policy "team updates history dates" on public.crm_stage_history
  for update to authenticated
  using ((select public.is_team_member()))
  with check ((select public.is_team_member()) and changed_at <= now());

create policy "team deletes history" on public.crm_stage_history
  for delete to authenticated
  using ((select public.is_team_member()));
