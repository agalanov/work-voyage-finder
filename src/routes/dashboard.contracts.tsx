import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { ArrowLeft, CheckCircle2, Loader2, Star, XCircle } from "lucide-react";
import { toast } from "sonner";
import { requireAuth } from "@/lib/route-guards";

export const Route = createFileRoute("/dashboard/contracts")({
  beforeLoad: async () => {
    await requireAuth();
  },
  head: () => ({ meta: [{ title: "Контракты — freelancermap" }] }),
  component: ContractsPage,
});

type Contract = {
  id: string;
  project_id: string;
  application_id: string;
  company_id: string;
  freelancer_id: string;
  status: "active" | "completed" | "cancelled";
  hourly_rate: number | null;
  started_at: string;
  completed_at: string | null;
};

type Review = {
  id: string;
  contract_id: string;
  author_id: string;
  subject_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

const STATUS_LABEL: Record<Contract["status"], string> = {
  active: "Активный",
  completed: "Завершён",
  cancelled: "Отменён",
};

function ContractsPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const [reviewFor, setReviewFor] = useState<Contract | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["contracts", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: contracts, error } = await supabase
        .from("contracts")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const rows = (contracts ?? []) as Contract[];

      const projectIds = Array.from(new Set(rows.map((r) => r.project_id)));
      const userIds = Array.from(new Set(rows.flatMap((r) => [r.company_id, r.freelancer_id])));

      const [projectsRes, profilesRes, reviewsRes] = await Promise.all([
        projectIds.length
          ? supabase.from("projects").select("id, title").in("id", projectIds)
          : Promise.resolve({ data: [] as Array<{ id: string; title: string }>, error: null }),
        userIds.length
          ? supabase.from("profiles").select("id, display_name, avatar_url").in("id", userIds)
          : Promise.resolve({ data: [] as Array<{ id: string; display_name: string; avatar_url: string | null }>, error: null }),
        rows.length
          ? supabase.from("reviews").select("*").in("contract_id", rows.map((r) => r.id))
          : Promise.resolve({ data: [] as Review[], error: null }),
      ]);
      if (projectsRes.error) throw projectsRes.error;
      if (profilesRes.error) throw profilesRes.error;
      if (reviewsRes.error) throw reviewsRes.error;

      return {
        rows,
        projects: new Map((projectsRes.data ?? []).map((p) => [p.id, p])),
        profiles: new Map((profilesRes.data ?? []).map((p) => [p.id, p])),
        reviews: (reviewsRes.data ?? []) as Review[],
      };
    },
  });

  const updateStatus = async (c: Contract, status: Contract["status"]) => {
    const patch: Partial<Contract> = { status };
    if (status === "completed") patch.completed_at = new Date().toISOString();
    const { error } = await supabase.from("contracts").update(patch).eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success(status === "completed" ? "Контракт завершён" : status === "cancelled" ? "Контракт отменён" : "Обновлено");
    qc.invalidateQueries({ queryKey: ["contracts"] });
  };

  const openReview = (c: Contract) => {
    setReviewFor(c);
    setRating(5);
    setComment("");
  };

  const submitReview = async () => {
    if (!reviewFor || !user) return;
    const subject = reviewFor.company_id === user.id ? reviewFor.freelancer_id : reviewFor.company_id;
    setSaving(true);
    const { error } = await supabase.from("reviews").insert({
      contract_id: reviewFor.id,
      author_id: user.id,
      subject_id: subject,
      rating,
      comment: comment.trim() || null,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Отзыв оставлен");
    setReviewFor(null);
    qc.invalidateQueries({ queryKey: ["contracts"] });
    qc.invalidateQueries({ queryKey: ["freelancer"] });
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы видеть контракты.
        </p>
      </div>
    );
  }

  const active = data?.rows.filter((r) => r.status === "active") ?? [];
  const finished = data?.rows.filter((r) => r.status !== "active") ?? [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Link to="/dashboard" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4 mr-1" /> Назад в кабинет
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Контракты</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Контракт создаётся автоматически, когда отклик принят.
      </p>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : (
        <>
          <Section title={`Активные — ${active.length}`}>
            {active.length === 0 ? (
              <Empty text="Нет активных контрактов." />
            ) : active.map((c) => (
              <ContractRow key={c.id} c={c} data={data!} userId={user.id}
                onComplete={() => updateStatus(c, "completed")}
                onCancel={() => updateStatus(c, "cancelled")}
                onReview={() => openReview(c)} />
            ))}
          </Section>

          <Section title={`Завершённые и отменённые — ${finished.length}`}>
            {finished.length === 0 ? (
              <Empty text="Здесь пока пусто." />
            ) : finished.map((c) => (
              <ContractRow key={c.id} c={c} data={data!} userId={user.id}
                onComplete={() => updateStatus(c, "completed")}
                onCancel={() => updateStatus(c, "cancelled")}
                onReview={() => openReview(c)} />
            ))}
          </Section>
        </>
      )}

      <Dialog open={!!reviewFor} onOpenChange={(o) => !o && setReviewFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Оставить отзыв</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Оценка</div>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} звёзд`}>
                    <Star className={`h-7 w-7 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Комментарий</div>
              <Textarea rows={4} value={comment} onChange={(e) => setComment(e.target.value)}
                placeholder="Опыт сотрудничества, качество работы…" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setReviewFor(null)}>Отмена</Button>
            <Button onClick={submitReview} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Отправить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ContractRow({
  c, data, userId, onComplete, onCancel, onReview,
}: {
  c: Contract;
  data: { projects: Map<string, { id: string; title: string }>;
    profiles: Map<string, { id: string; display_name: string; avatar_url: string | null }>;
    reviews: Review[]; };
  userId: string;
  onComplete: () => void; onCancel: () => void; onReview: () => void;
}) {
  const project = data.projects.get(c.project_id);
  const counterpartId = c.company_id === userId ? c.freelancer_id : c.company_id;
  const counterpart = data.profiles.get(counterpartId);
  const role = c.company_id === userId ? "Исполнитель" : "Заказчик";
  const myReview = data.reviews.find((r) => r.contract_id === c.id && r.author_id === userId);
  const canReview = c.status === "completed" && !myReview;

  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/projects/$id" params={{ id: c.project_id }} className="font-medium hover:text-brand">
            {project?.title ?? "Проект"}
          </Link>
          <Badge variant={c.status === "active" ? "default" : c.status === "completed" ? "outline" : "destructive"}
            className="font-normal">{STATUS_LABEL[c.status]}</Badge>
          {c.hourly_rate != null && <span className="text-xs text-muted-foreground">{c.hourly_rate} €/ч</span>}
        </div>
        <span className="text-xs text-muted-foreground">
          {new Date(c.started_at).toLocaleDateString("ru-RU")}
          {c.completed_at && ` → ${new Date(c.completed_at).toLocaleDateString("ru-RU")}`}
        </span>
      </div>
      <div className="mt-2 text-sm text-muted-foreground">
        {role}:{" "}
        <Link to="/freelancers/$id" params={{ id: counterpartId }} className="text-brand hover:underline">
          {counterpart?.display_name ?? "—"}
        </Link>
      </div>
      {myReview && (
        <div className="mt-3 rounded border bg-muted/30 p-2 text-xs">
          <div className="flex items-center gap-1">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> Ваша оценка: {myReview.rating}/5
          </div>
          {myReview.comment && <p className="mt-1 text-muted-foreground">{myReview.comment}</p>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {c.status === "active" && (
          <>
            <Button size="sm" variant="outline" onClick={onComplete}>
              <CheckCircle2 className="h-4 w-4 mr-1" /> Завершить
            </Button>
            <Button size="sm" variant="ghost" onClick={onCancel} className="text-destructive hover:text-destructive">
              <XCircle className="h-4 w-4 mr-1" /> Отменить
            </Button>
          </>
        )}
        {canReview && (
          <Button size="sm" onClick={onReview}>
            <Star className="h-4 w-4 mr-1" /> Оставить отзыв
          </Button>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">{text}</div>;
}
