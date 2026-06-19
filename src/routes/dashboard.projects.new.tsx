import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ProjectForm, EMPTY_PROJECT, type ProjectFormValues } from "@/components/ProjectForm";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { requireCompany } from "@/lib/route-guards";

export const Route = createFileRoute("/dashboard/projects/new")({
  beforeLoad: async ({ context }) => {
    await requireCompany(context.queryClient);
  },
  head: () => ({ meta: [{ title: "Новый проект — freelancermap" }] }),
  component: NewProjectPage,
});

function NewProjectPage() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);

  const save = async (values: ProjectFormValues) => {
    if (!user) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("projects")
      .insert({ ...values, owner_id: user.id })
      .select("id")
      .single();
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(values.status === "open" ? "Проект опубликован" : "Проект сохранён");
    nav({ to: "/projects/$id", params: { id: data.id } });
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы создать проект.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Link to="/dashboard" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4 mr-1" /> Назад в кабинет
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Новый проект</h1>
      <div className="mt-6">
        <ProjectForm initial={EMPTY_PROJECT} busy={busy} onSubmit={save} submitLabel="Создать проект" />
      </div>
    </div>
  );
}
