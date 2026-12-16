-- Las funciones de trigger no deben poder llamarse por la API (/rest/v1/rpc).
-- Los triggers siguen funcionando: no dependen del permiso EXECUTE del rol que escribe.
revoke execute on function public.audit_row() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.notify_task_assignment() from public, anon, authenticated;
revoke execute on function public.set_row_meta() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.tasks_completed_at() from public, anon, authenticated;
