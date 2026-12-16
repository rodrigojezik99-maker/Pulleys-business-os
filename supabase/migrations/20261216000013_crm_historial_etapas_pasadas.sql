-- Pedido de Ro: poder registrar una etapa por la que el gimnasio pasó pero no se cargó a tiempo
-- (ej.: se cargó directo en Demo y faltó la Primera reunión). Solo se pueden agregar filas propias,
-- con fecha pasada; el historial existente no se edita ni se borra.
create policy "team adds past stages" on public.crm_stage_history
  for insert to authenticated
  with check (
    (select public.is_team_member())
    and changed_by = (select auth.uid())
    and changed_at <= now()
  );
