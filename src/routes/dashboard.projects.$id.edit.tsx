import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ProjectForm, projectToForm, type ProjectFormValues } from "@/components/ProjectForm";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { Project } from "@/lib/types";
import { requireCompany } from "@/lib/route-guards";

export const Route = createFileRoute("/dashboard/projects/$id/edit")({
  beforeLoad: async ({ context }) => {
    await requireCompany(context.queryClient);
  },
  head: () => ({ meta: [{ title: "Редактирование проекта — freelancermap" }] }),
  component: EditProjectPage,
});

function EditProjectPage() {
  const { id } = Route.useParams();
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const { data: project, isLoading } = useQuery({
    queryKey: ["project-edit", id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("*").eq("id", id).single();
      if (error) throw error;
      return data as Project;
    },
  });

  const save = async (values: ProjectFormValues) => {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase.from("projects").update(values).eq("id", id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Изменения сохранены");
    qc.invalidateQueries({ queryKey: ["my-projects"] });
    qc.invalidateQueries({ queryKey: ["project", id] });
    nav({ to: "/dashboard" });
  };

  if (loading || isLoading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы редактировать.
        </p>
      </div>
    );
  }
  if (!project) {
    return <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted-foreground">Проект не найден.</div>;
  }
  if (project.owner_id !== user.id) {
    return <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted-foreground">Нет доступа к этому проекту.</div>;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Link to="/dashboard" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4 mr-1" /> Назад в кабинет
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Редактирование проекта</h1>
      <p className="mt-1 text-sm text-muted-foreground">{project.title}</p>
      <div className="mt-6">
        <ProjectForm initial={projectToForm(project)} busy={busy} onSubmit={save} submitLabel="Сохранить изменения" />
      </div>
    </div>
  );
}
