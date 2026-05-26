-- 1) Restrict user_roles public exposure to freelancer rows only
DROP POLICY IF EXISTS "user_roles_select_public" ON public.user_roles;

CREATE POLICY "user_roles_select_freelancers_public"
ON public.user_roles
FOR SELECT
USING (role = 'freelancer'::app_role);

-- 2) Revoke execute on SECURITY DEFINER has_role from authenticated (not used in policies)
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon;