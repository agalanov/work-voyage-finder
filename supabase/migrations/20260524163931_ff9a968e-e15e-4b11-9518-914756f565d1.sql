
-- fix search_path
create or replace function public.touch_updated_at()
returns trigger language plpgsql security definer set search_path = public as $$
begin new.updated_at = now(); return new; end; $$;

-- revoke public execute on SECURITY DEFINER funcs
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.has_role(uuid, app_role) from public, anon;
-- keep has_role callable by authenticated (needed for RLS via policies if used)
grant execute on function public.has_role(uuid, app_role) to authenticated;
