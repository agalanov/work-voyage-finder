import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ProjectCard } from "@/components/ProjectCard";
import { Loader2 } from "lucide-react";
import type { Project } from "@/lib/types";
import { requireAuth } from "@/lib/route-guards";

export const Route = createFileRoute("/favorites")({
  beforeLoad: async () => {
    await requireAuth();
  },
  head: () => ({ meta: [{ title: "Избранное — freelancermap" }] }),
  component: FavoritesPage,
});

function FavoritesPage() {
  const { user, loading } = useAuth();

  const { data: projects, isLoading } = useQuery({
    queryKey: ["favorites-list", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: favs, error } = await supabase.from("favorites").select("project_id").eq("user_id", user!.id);
      if (error) throw error;
      const ids = favs.map((f) => f.project_id as string);
      if (!ids.length) return [];
      const { data, error: e2 } = await supabase.from("projects").select("*").in("id", ids).order("created_at", { ascending: false });
      if (e2) throw e2;
      return data as Project[];
    },
  });

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Избранное</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы видеть сохранённые проекты.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="text-2xl font-semibold tracking-tight">Избранное</h1>
      <p className="mt-1 text-sm text-muted-foreground">Сохранённые проекты — {projects?.length ?? 0}</p>
      <div className="mt-6 space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : projects && projects.length > 0 ? (
          projects.map((p) => <ProjectCard key={p.id} project={p} favoritedInitial />)
        ) : (
          <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
            Пока пусто. Откройте <Link to="/" className="text-brand hover:underline">список проектов</Link> и нажмите ♥.
          </div>
        )}
      </div>
    </div>
  );
}
