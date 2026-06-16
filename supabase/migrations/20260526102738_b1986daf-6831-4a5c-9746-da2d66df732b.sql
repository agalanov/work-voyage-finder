-- 1) Restrict user_roles public exposure to freelancer rows only
DROP POLICY IF EXISTS "user_roles_select_public" ON public.user_roles;

CREATE POLICY "user_roles_select_freelancers_public"
ON public.user_roles
FOR SELECT
USING (role = 'freelancer'::app_role);

-- 2) Управление правами на has_role
-- Запрещаем вызов анонимам и PUBLIC (но не authenticated!)
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon;

-- Разрешаем authenticated — это критично для RLS-политик!
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;