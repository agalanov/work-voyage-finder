import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, Pencil, Trash2, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import type { Project } from "@/lib/types";
import { requireCompany } from "@/lib/route-guards";

type DashProject = Project & { status: "open" | "closed" | "archived" };

export const Route = createFileRoute("/dashboard")({
  beforeLoad: async ({ context }) => {
    await requireCompany(context.queryClient);
  },
  head: () => ({ meta: [{ title: "Кабинет — freelancermap" }] }),
  component: DashboardPage,
});

const STATUS_LABEL: Record<DashProject["status"], string> = {
  open: "Опубликован",
  closed: "Закрыт",
  archived: "Черновик",
};

const STATUS_CLS: Record<DashProject["status"], string> = {
  open: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-slate-100 text-slate-700 border-slate-200",
  archived: "bg-amber-50 text-amber-700 border-amber-200",
};

function DashboardPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();

  const { data: projects, isLoading } = useQuery({
    queryKey: ["my-projects", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("owner_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as DashProject[];
    },
  });

  const togglePublish = async (p: DashProject) => {
    const next = p.status === "open" ? "archived" : "open";
    const { error } = await supabase.from("projects").update({ status: next }).eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success(next === "open" ? "Проект опубликован" : "Снят с публикации");
    qc.invalidateQueries({ queryKey: ["my-projects"] });
  };

  const remove = async (p: DashProject) => {
    if (!confirm(`Удалить проект «${p.title}»? Действие необратимо.`)) return;
    const { error } = await supabase.from("projects").delete().eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success("Проект удалён");
    qc.invalidateQueries({ queryKey: ["my-projects"] });
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Кабинет компании</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы публиковать проекты.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Мои проекты</h1>
          <p className="mt-1 text-sm text-muted-foreground">Создавайте, редактируйте и публикуйте проекты.</p>
        </div>
        <Link to="/dashboard/projects/new">
          <Button><Plus className="h-4 w-4 mr-1" /> Новый проект</Button>
        </Link>
      </div>

      <div className="mt-6 space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : projects && projects.length > 0 ? (
          projects.map((p) => (
            <div key={p.id} className="rounded-lg border bg-card p-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Link to="/projects/$id" params={{ id: p.id }} className="font-medium hover:text-brand truncate">
                    {p.title}
                  </Link>
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_CLS[p.status]}`}>
                    {STATUS_LABEL[p.status]}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {p.company_name} · {p.location || "—"} · {p.remote_percent}% удалённо · {p.views} просмотров
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={() => togglePublish(p)}>
                  {p.status === "open" ? <><EyeOff className="h-4 w-4 mr-1" />Снять</> : <><Eye className="h-4 w-4 mr-1" />Опубликовать</>}
                </Button>
                <Link to="/dashboard/projects/$id/edit" params={{ id: p.id }}>
                  <Button variant="ghost" size="sm"><Pencil className="h-4 w-4 mr-1" />Изменить</Button>
                </Link>
                <Button variant="ghost" size="sm" onClick={() => remove(p)} className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
            У вас пока нет проектов. <Link to="/dashboard/projects/new" className="text-brand hover:underline">Создать первый</Link>.
          </div>
        )}
      </div>
    </div>
  );
}
