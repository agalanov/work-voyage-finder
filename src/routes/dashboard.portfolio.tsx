import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Loader2, Plus, Pencil, Trash2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { requireFreelancer } from "@/lib/route-guards";

export const Route = createFileRoute("/dashboard/portfolio")({
  beforeLoad: async ({ context }) => {
    await requireFreelancer(context.queryClient);
  },
  head: () => ({ meta: [{ title: "Моё портфолио — freelancermap" }] }),
  component: PortfolioPage,
});

type Item = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  tech_stack: string[];
  project_url: string | null;
  image_url: string | null;
  completed_at: string | null;
  sort_order: number;
};

type FormState = {
  id?: string;
  title: string;
  description: string;
  tech_stack: string;
  project_url: string;
  image_url: string;
  completed_at: string;
};

const EMPTY: FormState = {
  title: "", description: "", tech_stack: "", project_url: "", image_url: "", completed_at: "",
};

function PortfolioPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);

  const { data: items, isLoading } = useQuery({
    queryKey: ["my-portfolio", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("portfolio_items")
        .select("*")
        .eq("user_id", user!.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Item[];
    },
  });

  const openCreate = () => { setForm(EMPTY); setOpen(true); };
  const openEdit = (i: Item) => {
    setForm({
      id: i.id,
      title: i.title,
      description: i.description ?? "",
      tech_stack: (i.tech_stack ?? []).join(", "),
      project_url: i.project_url ?? "",
      image_url: i.image_url ?? "",
      completed_at: i.completed_at ?? "",
    });
    setOpen(true);
  };

  const save = async () => {
    if (!user) return;
    if (!form.title.trim()) return toast.error("Укажите название");
    setSaving(true);
    const payload = {
      user_id: user.id,
      title: form.title.trim(),
      description: form.description.trim() || null,
      tech_stack: form.tech_stack.split(",").map((s) => s.trim()).filter(Boolean),
      project_url: form.project_url.trim() || null,
      image_url: form.image_url.trim() || null,
      completed_at: form.completed_at || null,
    };
    const { error } = form.id
      ? await supabase.from("portfolio_items").update(payload).eq("id", form.id)
      : await supabase.from("portfolio_items").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(form.id ? "Обновлено" : "Добавлено");
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["my-portfolio"] });
  };

  const remove = async (i: Item) => {
    if (!confirm(`Удалить «${i.title}»?`)) return;
    const { error } = await supabase.from("portfolio_items").delete().eq("id", i.id);
    if (error) return toast.error(error.message);
    toast.success("Удалено");
    qc.invalidateQueries({ queryKey: ["my-portfolio"] });
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы управлять портфолио.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Портфолио</h1>
          <p className="mt-1 text-sm text-muted-foreground">Покажите свои лучшие работы будущим клиентам.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreate}><Plus className="h-4 w-4 mr-1" /> Добавить работу</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{form.id ? "Изменить работу" : "Новая работа"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Field label="Название *">
                <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </Field>
              <Field label="Описание">
                <Textarea rows={4} value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </Field>
              <Field label="Технологии (через запятую)">
                <Input placeholder="React, TypeScript, Node.js" value={form.tech_stack}
                  onChange={(e) => setForm({ ...form, tech_stack: e.target.value })} />
              </Field>
              <Field label="Ссылка на проект">
                <Input type="url" placeholder="https://…" value={form.project_url}
                  onChange={(e) => setForm({ ...form, project_url: e.target.value })} />
              </Field>
              <Field label="Ссылка на обложку (изображение)">
                <Input type="url" placeholder="https://…/cover.jpg" value={form.image_url}
                  onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
              </Field>
              <Field label="Дата завершения">
                <Input type="date" value={form.completed_at}
                  onChange={(e) => setForm({ ...form, completed_at: e.target.value })} />
              </Field>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Отмена</Button>
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Сохранить
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {isLoading ? (
          <div className="col-span-full flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items && items.length > 0 ? (
          items.map((i) => (
            <div key={i.id} className="rounded-lg border bg-card overflow-hidden flex flex-col">
              {i.image_url && (
                <div className="aspect-video bg-muted overflow-hidden">
                  <img src={i.image_url} alt="" className="h-full w-full object-cover" />
                </div>
              )}
              <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-medium leading-tight">{i.title}</h3>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(i)} aria-label="Изменить">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => remove(i)} aria-label="Удалить"
                      className="text-destructive hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {i.description && (
                  <p className="mt-1 text-sm text-muted-foreground line-clamp-3">{i.description}</p>
                )}
                {i.tech_stack.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {i.tech_stack.map((t) => (
                      <Badge key={t} variant="secondary" className="font-normal">{t}</Badge>
                    ))}
                  </div>
                )}
                <div className="mt-auto pt-3 flex items-center justify-between text-xs text-muted-foreground">
                  {i.completed_at ? new Date(i.completed_at).toLocaleDateString("ru-RU") : ""}
                  {i.project_url && (
                    <a href={i.project_url} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 text-brand hover:underline">
                      <ExternalLink className="h-3 w-3" /> Открыть
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
            Пока нет работ. Добавьте первую — она появится в вашем публичном профиле.
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
