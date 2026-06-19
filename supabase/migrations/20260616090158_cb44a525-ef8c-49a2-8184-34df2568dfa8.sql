-- 1) Добавляем столбцы (idempotent — можно запускать несколько раз)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_blocked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS blocked_reason text,
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hidden_reason text;

-- 2) Обновляем политику для видимости проектов
-- Пояснение: скрытые проекты видны только владельцу или админу
DROP POLICY IF EXISTS projects_select_all ON public.projects;

CREATE POLICY projects_select_all ON public.projects
  FOR SELECT USING (
    ((status <> 'archived'::project_status) AND (is_hidden = false))
    OR (auth.uid() IS NOT NULL AND auth.uid() = owner_id)
    OR (auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'))
  );

-- 3) Администраторские политики — полный доступ админам ко всем таблицам
-- Важно: эти политики не конфликтуют с others, так как проверяют has_role(auth.uid(), 'admin')
CREATE POLICY profiles_admin_all ON public.profiles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY projects_admin_all ON public.projects
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY applications_admin_all ON public.applications
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY contracts_admin_all ON public.contracts
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY reviews_admin_all ON public.reviews
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY user_roles_admin_all ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY categories_admin_all ON public.categories
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY skills_admin_all ON public.skills
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 4) Управление правами на функцию has_role — КРИТИЧНО ВАЖНО
-- 🔒 НЕ отменяем выполнение для authenticated! Это ломает RLS-политики.
-- 🚫 Отменяем выполнение только у PUBLIC и anon (не для authenticated!)
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon;

-- ✅ Разрешаем authenticated вызывать has_role() — иначе RLS-политики упадут с 42501
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;

-- 5) Гранты на справочники: authenticated может читать/изменять
-- (админы уже имеют доступ через политики, но гранты дают базовую безопасность)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.skills TO authenticated;

-- 6) service_role получает полный доступ (для бэкенд-сценариев)
GRANT ALL ON public.categories TO service_role;
GRANT ALL ON public.skills TO service_role;

-- 📌 Дополнительно: гранты на остальные таблицы для service_role (опционально, но рекомендуется)
-- (если они ещё не выданы)
GRANT ALL ON public.profiles TO service_role;
GRANT ALL ON public.projects TO service_role;
GRANT ALL ON public.applications TO service_role;
GRANT ALL ON public.contracts TO service_role;
GRANT ALL ON public.reviews TO service_role;
GRANT ALL ON public.user_roles TO service_role;