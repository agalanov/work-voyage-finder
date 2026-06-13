import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, MapPin, Wifi, Clock, Building2, Calendar, ArrowLeft } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { Project } from "@/lib/types";
import { WORK_TYPE_LABEL } from "@/lib/types";

export const Route = createFileRoute("/projects/$id")({
  component: ProjectPage,
});

function ProjectPage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: project, isLoading } = useQuery({
    queryKey: ["project", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("*").eq("id", id).single();
      if (error) throw error;
      return data as Project;
    },
  });

  const [cover, setCover] = useState("");
  const [rate, setRate] = useState<string>("");

  const apply = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Войдите, чтобы откликаться");
      const { error } = await supabase.from("applications").insert({
        project_id: id,
        applicant_id: user.id,
        cover_letter: cover.trim(),
        hourly_rate: rate ? Number(rate) : null,
      });
      if (error) {
        if (error.code === "23505") throw new Error("Вы уже отправили отклик на этот проект");
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("Отклик отправлен");
      setCover(""); setRate("");
      qc.invalidateQueries({ queryKey: ["my-applications"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!project) return <div className="mx-auto max-w-3xl px-4 py-10 text-center text-muted-foreground">Проект не найден.</div>;

  const rateLabel =
    project.hourly_rate_min && project.hourly_rate_max
      ? `${project.hourly_rate_min}–${project.hourly_rate_max} ${project.currency}/ч`
      : "По договорённости";

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> К списку проектов
      </Link>

      <article className="mt-4 rounded-lg border bg-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{project.title}</h1>
            <div className="mt-1 text-sm text-muted-foreground inline-flex items-center gap-1.5">
              <Building2 className="h-4 w-4" /> {project.company_name}
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-semibold text-brand">{rateLabel}</div>
            <Badge variant="outline" className="mt-1 font-normal">{WORK_TYPE_LABEL[project.work_type]}</Badge>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
          <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-muted-foreground" /> {project.location || "—"}</div>
          <div className="flex items-center gap-2"><Wifi className="h-4 w-4 text-muted-foreground" /> Удалённо {project.remote_percent}%</div>
          <div className="flex items-center gap-2"><Calendar className="h-4 w-4 text-muted-foreground" /> {project.starts_at ?? "Старт сразу"}</div>
          <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-muted-foreground" /> {project.duration_months ? `${project.duration_months} мес` : "—"}</div>
        </div>

        <div className="mt-6 flex flex-wrap gap-1.5">
          {(project.skills ?? []).map((s) => (
            <Badge key={s} variant="secondary" className="font-normal">{s}</Badge>
          ))}
        </div>

        <div className="mt-6 prose prose-sm max-w-none whitespace-pre-line text-foreground">
          {project.description}
        </div>

        {project.reference_code && (
          <div className="mt-6 text-xs text-muted-foreground">Реф: {project.reference_code}</div>
        )}
      </article>

      <section className="mt-6 rounded-lg border bg-card p-6">
        <h2 className="text-lg font-semibold">Откликнуться</h2>
        {!user ? (
          <p className="mt-2 text-sm text-muted-foreground">
            <Link to="/login" className="text-brand hover:underline">Войдите</Link> или{" "}
            <Link to="/signup" className="text-brand hover:underline">зарегистрируйтесь</Link>, чтобы отправить отклик.
          </p>
        ) : (
          <form
            className="mt-3 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (apply.isPending) return;
              if (!cover.trim()) { toast.error("Заполните сопроводительное письмо"); return; }
              apply.mutate();
            }}
          >
            <fieldset disabled={apply.isPending} className="space-y-3">
              <div>
                <Label htmlFor="cover">Сопроводительное письмо</Label>
                <Textarea id="cover" rows={5} value={cover} onChange={(e) => setCover(e.target.value)} placeholder="Расскажите про релевантный опыт…" />
              </div>
              <div className="max-w-[180px]">
                <Label htmlFor="rate">Ставка ({project.currency}/ч)</Label>
                <Input id="rate" type="number" min={0} value={rate} onChange={(e) => setRate(e.target.value)} />
              </div>
              <Button type="submit" disabled={apply.isPending} aria-busy={apply.isPending}>
                {apply.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                {apply.isPending ? "Отправка…" : "Отправить отклик"}
              </Button>
            </fieldset>
          </form>
        )}
      </section>
    </div>
  );
}
