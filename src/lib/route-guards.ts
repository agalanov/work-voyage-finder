import { redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import type { QueryClient } from "@tanstack/react-query";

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
 */
export async function requireRole(
  allowedRoles: string[],
  queryClient: QueryClient,
) {
  const user = await requireAuth();

  const roles = await queryClient.fetchQuery<string[]>({
    queryKey: ["user-roles", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      if (error) throw error;
      return (data ?? []).map((r) => r.role as string);
    },
  });

  const hasRole = roles.some((r) => allowedRoles.includes(r));
  if (!hasRole) {
    throw redirect({ to: "/" });
  }

  return { user, roles };
}

/**
 * Guard для фрилансера.
 */
export function requireFreelancer(queryClient: QueryClient) {
  return requireRole(["freelancer"], queryClient);
}

/**
 * Guard для компании.
 */
export function requireCompany(queryClient: QueryClient) {
  return requireRole(["company"], queryClient);
}

/**
 * Guard для администратора.
 */
export function requireAdmin(queryClient: QueryClient) {
  return requireRole(["admin"], queryClient);
}