import { redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

/**
 * Проверяет, авторизован ли пользователь.
 * Если нет — редирект на /login.
 */
export async function requireAuth() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    throw redirect({ to: "/login" });
  }
  return data.session.user;
}

/**
 * Проверяет, что у пользователя есть одна из указанных ролей.
 * Используется в beforeLoad маршрутов.
 * Делает прямой запрос к Supabase (без queryClient).
 */
export async function requireRole(allowedRoles: string[]) {
  const user = await requireAuth();

  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  if (error) throw error;

  const roles = (data ?? []).map((r) => r.role as string);
  const hasRole = roles.some((r) => allowedRoles.includes(r));

  if (!hasRole) {
    throw redirect({ to: "/" });
  }

  return { user, roles };
}

/**
 * Guard для фрилансера.
 */
export function requireFreelancer() {
  return requireRole(["freelancer"]);
}

/**
 * Guard для компании.
 */
export function requireCompany() {
  return requireRole(["company"]);
}

/**
 * Guard для администратора.
 */
export function requireAdmin() {
  return requireRole(["admin"]);
}