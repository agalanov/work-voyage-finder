import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ArrowLeft, Loader2, User as UserIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { requireAuth } from "@/lib/route-guards";

export const Route = createFileRoute("/dashboard/applications")({
  beforeLoad: async () => {
    await requireAuth();
  },
  head: () => ({ meta: [{ title: "Отклики — freelancermap" }] }),
  component: ApplicationsPage,
});

type AppStatus = "new" | "viewed" | "accepted" | "rejected";

type AppRow = {
  id: string;
  project_id: string;
  applicant_id: string;
  cover_letter: string;
  hourly_rate: number | null;
  created_at: string;
  status: AppStatus;
};

const STATUS_LABEL: Record<AppStatus, string> = {
  new: "Новый",
  viewed: "Просмотрен",
  accepted: "Принят",
  rejected: "Отклонён",
};

const STATUS_VARIANT: Record<AppStatus, "default" | "secondary" | "outline" | "destructive"> = {
  new: "default",
  viewed: "secondary",
  accepted: "outline",
  rejected: "destructive",
};

function ApplicationsPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["applications", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: apps, error } = await supabase
        .from("applications")
        .select("id, project_id, applicant_id, cover_letter, hourly_rate, created_at, status")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const rows = (apps ?? []) as AppRow[];

      const projectIds = Array.from(new Set(rows.map((r) => r.project_id)));
      const applicantIds = Array.from(new Set(rows.map((r) => r.applicant_id)));

      const [projectsRes, profilesRes] = await Promise.all([
        projectIds.length
          ? supabase.from("projects").select("id, title, owner_id, company_name").in("id", projectIds)
          : Promise.resolve({ data: [] as Array<{ id: string; title: string; owner_id: string | null; company_name: string }>, error: null }),
        applicantIds.length
          ? supabase.from("profiles").select("id, display_name, avatar_url, location").in("id", applicantIds)
          : Promise.resolve({ data: [] as Array<{ id: string; display_name: string; avatar_url: string | null; location: string | null }>, error: null }),
      ]);
      if (projectsRes.error) throw projectsRes.error;
      if (profilesRes.error) throw profilesRes.error;

      const projects = new Map((projectsRes.data ?? []).map((p) => [p.id, p]));
      const profiles = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));

      const incoming = rows.filter((r) => projects.get(r.project_id)?.owner_id === user!.id);
      const outgoing = rows.filter((r) => r.applicant_id === user!.id);
      return { incoming, outgoing, projects, profiles };
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AppStatus }) => {
      const { error } = await supabase.from("applications").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Статус обновлён");
      qc.invalidateQueries({ queryKey: ["applications", user?.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Отклики</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы видеть отклики.
        </p>
      </div>
    );
  }

  const newCount = data?.incoming.filter((a) => a.status === "new").length ?? 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Link to="/dashboard" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4 mr-1" /> Назад в кабинет
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Отклики</h1>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : (
        <>
          <section className="mt-6">
            <h2 className="text-sm font-medium text-muted-foreground">
              Входящие (на ваши проекты) — {data?.incoming.length ?? 0}
              {newCount > 0 && <span className="ml-2 inline-flex h-5 items-center rounded-full bg-brand px-2 text-xs font-medium text-brand-foreground">{newCount} новых</span>}
            </h2>
            <div className="mt-3 space-y-3">
              {(data?.incoming.length ?? 0) === 0 ? (
                <div className="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">Пока нет входящих откликов.</div>
              ) : (
                data!.incoming.map((a) => {
                  const project = data!.projects.get(a.project_id);
                  const profile = data!.profiles.get(a.applicant_id);
                  return (
                    <div key={a.id} className="rounded-lg border bg-card p-4">
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 rounded-full bg-muted overflow-hidden flex items-center justify-center text-muted-foreground shrink-0">
                          {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" /> : <UserIcon className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Link to="/freelancers/$id" params={{ id: a.applicant_id }} className="font-medium hover:text-brand">
                                {profile?.display_name || "Фрилансер"}
                              </Link>
                              <Badge variant={STATUS_VARIANT[a.status]} className="font-normal">{STATUS_LABEL[a.status]}</Badge>
                              {profile?.location && <span className="text-xs text-muted-foreground">{profile.location}</span>}
                            </div>
                            <span className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString("ru-RU")}</span>
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            На проект:{" "}
                            <Link to="/projects/$id" params={{ id: a.project_id }} className="text-brand hover:underline">
                              {project?.title ?? "проект"}
                            </Link>
                            {a.hourly_rate != null && <span> · {a.hourly_rate} €/ч</span>}
                          </div>
                          <p className="mt-3 whitespace-pre-line text-sm">{a.cover_letter}</p>
                          <div className="mt-3 flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">Статус:</span>
                            <Select
                              value={a.status}
                              onValueChange={(v) => updateStatus.mutate({ id: a.id, status: v as AppStatus })}
                              disabled={updateStatus.isPending}
                            >
                              <SelectTrigger className="h-8 w-[180px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="new">Новый</SelectItem>
                                <SelectItem value="viewed">Просмотрен</SelectItem>
                                <SelectItem value="accepted">Принят</SelectItem>
                                <SelectItem value="rejected">Отклонён</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="mt-10">
            <h2 className="text-sm font-medium text-muted-foreground">Мои отклики — {data?.outgoing.length ?? 0}</h2>
            <div className="mt-3 space-y-3">
              {(data?.outgoing.length ?? 0) === 0 ? (
                <div className="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">Вы пока никуда не откликались.</div>
              ) : (
                data!.outgoing.map((a) => {
                  const project = data!.projects.get(a.project_id);
                  return (
                    <div key={a.id} className="rounded-lg border bg-card p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Link to="/projects/$id" params={{ id: a.project_id }} className="font-medium hover:text-brand">
                            {project?.title ?? "Проект"}
                          </Link>
                          <Badge variant={STATUS_VARIANT[a.status]} className="font-normal">{STATUS_LABEL[a.status]}</Badge>
                        </div>
                        <span className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString("ru-RU")}</span>
                      </div>
                      {project?.company_name && <div className="mt-0.5 text-xs text-muted-foreground">{project.company_name}</div>}
                      {a.hourly_rate != null && <div className="mt-1 text-xs text-muted-foreground">Ставка: {a.hourly_rate} €/ч</div>}
                      <p className="mt-3 whitespace-pre-line text-sm">{a.cover_letter}</p>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
