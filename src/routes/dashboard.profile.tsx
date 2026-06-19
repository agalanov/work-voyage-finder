import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, ExternalLink, Save } from "lucide-react";
import { toast } from "sonner";
import { requireFreelancer } from "@/lib/route-guards";

export const Route = createFileRoute("/dashboard/profile")({
  beforeLoad: async ({ context }) => {
    await requireFreelancer(context.queryClient);
  },
  head: () => ({ meta: [{ title: "Мой профиль — freelancermap" }] }),
  component: ProfileEditPage,
});

type Form = {
  display_name: string;
  title: string;
  bio: string;
  location: string;
  avatar_url: string;
  website: string;
  company_name: string;
  hourly_rate: string;
  currency: string;
  experience_years: string;
  availability: string;
  contact_email: string;
  github_url: string;
  linkedin_url: string;
  telegram: string;
  skills: string;
  languages: string;
  is_public: boolean;
};

const EMPTY: Form = {
  display_name: "", title: "", bio: "", location: "", avatar_url: "",
  website: "", company_name: "", hourly_rate: "", currency: "EUR",
  experience_years: "", availability: "", contact_email: "",
  github_url: "", linkedin_url: "", telegram: "",
  skills: "", languages: "", is_public: true,
};

function ProfileEditPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState<Form>(EMPTY);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles").select("*").eq("id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!data) return;
    setForm({
      display_name: data.display_name ?? "",
      title: data.title ?? "",
      bio: data.bio ?? "",
      location: data.location ?? "",
      avatar_url: data.avatar_url ?? "",
      website: data.website ?? "",
      company_name: data.company_name ?? "",
      hourly_rate: data.hourly_rate?.toString() ?? "",
      currency: data.currency ?? "EUR",
      experience_years: data.experience_years?.toString() ?? "",
      availability: data.availability ?? "",
      contact_email: data.contact_email ?? "",
      github_url: data.github_url ?? "",
      linkedin_url: data.linkedin_url ?? "",
      telegram: data.telegram ?? "",
      skills: (data.skills ?? []).join(", "),
      languages: (data.languages ?? []).join(", "),
      is_public: data.is_public ?? true,
    });
  }, [data]);

  if (loading || isLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы редактировать профиль.
        </p>
      </div>
    );
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((p) => ({ ...p, [k]: v }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    const payload = {
      display_name: form.display_name.trim() || "Без имени",
      title: form.title.trim() || null,
      bio: form.bio.trim() || null,
      location: form.location.trim() || null,
      avatar_url: form.avatar_url.trim() || null,
      website: form.website.trim() || null,
      company_name: form.company_name.trim() || null,
      hourly_rate: form.hourly_rate ? Number(form.hourly_rate) : null,
      currency: form.currency.trim() || "EUR",
      experience_years: form.experience_years ? Number(form.experience_years) : null,
      availability: form.availability.trim() || null,
      contact_email: form.contact_email.trim() || null,
      github_url: form.github_url.trim() || null,
      linkedin_url: form.linkedin_url.trim() || null,
      telegram: form.telegram.trim() || null,
      skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
      languages: form.languages.split(",").map((s) => s.trim()).filter(Boolean),
      is_public: form.is_public,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from("profiles").update(payload).eq("id", user.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Профиль сохранён");
    qc.invalidateQueries({ queryKey: ["profile", user.id] });
    qc.invalidateQueries({ queryKey: ["freelancers"] });
    qc.invalidateQueries({ queryKey: ["freelancer", user.id] });
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Мой профиль</h1>
          <p className="mt-1 text-sm text-muted-foreground">Эти данные видны на вашей публичной странице.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate({ to: "/freelancers/$id", params: { id: user.id } })}>
          <ExternalLink className="h-4 w-4 mr-1" /> Открыть публичную страницу
        </Button>
      </div>

      <form onSubmit={onSubmit} className="mt-6 space-y-6">
        <fieldset disabled={saving} className="space-y-6">
          <section className="rounded-lg border bg-card p-5 space-y-4">
            <h2 className="font-medium">Основное</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Имя и фамилия">
                <Input value={form.display_name} onChange={(e) => set("display_name", e.target.value)} required maxLength={120} />
              </Field>
              <Field label="Заголовок (специализация)">
                <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Senior React Developer" maxLength={160} />
              </Field>
              <Field label="Локация">
                <Input value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="Berlin, Germany" maxLength={120} />
              </Field>
              <Field label="Аватар (URL)">
                <Input value={form.avatar_url} onChange={(e) => set("avatar_url", e.target.value)} placeholder="https://…" />
              </Field>
            </div>
            <Field label="О себе">
              <Textarea value={form.bio} onChange={(e) => set("bio", e.target.value)} rows={6} maxLength={4000}
                placeholder="Опыт, ключевые проекты, подход к работе" />
            </Field>
          </section>

          <section className="rounded-lg border bg-card p-5 space-y-4">
            <h2 className="font-medium">Профессиональные данные</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Ставка / час">
                <Input type="number" min={0} step="1" value={form.hourly_rate} onChange={(e) => set("hourly_rate", e.target.value)} />
              </Field>
              <Field label="Валюта">
                <Input value={form.currency} onChange={(e) => set("currency", e.target.value)} maxLength={8} />
              </Field>
              <Field label="Опыт (лет)">
                <Input type="number" min={0} max={70} step="1" value={form.experience_years} onChange={(e) => set("experience_years", e.target.value)} />
              </Field>
            </div>
            <Field label="Доступность">
              <Input value={form.availability} onChange={(e) => set("availability", e.target.value)}
                placeholder="Полная занятость / 20 ч в неделю / с июля" maxLength={120} />
            </Field>
            <Field label="Навыки (через запятую)">
              <Input value={form.skills} onChange={(e) => set("skills", e.target.value)}
                placeholder="React, TypeScript, Node.js, PostgreSQL" />
            </Field>
            <Field label="Языки (через запятую)">
              <Input value={form.languages} onChange={(e) => set("languages", e.target.value)}
                placeholder="Русский, English (C1), Deutsch (B2)" />
            </Field>
          </section>

          <section className="rounded-lg border bg-card p-5 space-y-4">
            <h2 className="font-medium">Контакты и ссылки</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Контактный email">
                <Input type="email" value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} />
              </Field>
              <Field label="Telegram">
                <Input value={form.telegram} onChange={(e) => set("telegram", e.target.value)} placeholder="@username" maxLength={64} />
              </Field>
              <Field label="Сайт / портфолио">
                <Input value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://…" />
              </Field>
              <Field label="GitHub">
                <Input value={form.github_url} onChange={(e) => set("github_url", e.target.value)} placeholder="https://github.com/…" />
              </Field>
              <Field label="LinkedIn">
                <Input value={form.linkedin_url} onChange={(e) => set("linkedin_url", e.target.value)} placeholder="https://linkedin.com/in/…" />
              </Field>
              <Field label="Компания (для компаний)">
                <Input value={form.company_name} onChange={(e) => set("company_name", e.target.value)} />
              </Field>
            </div>
          </section>

          <section className="rounded-lg border bg-card p-5">
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" className="mt-1 h-4 w-4" checked={form.is_public}
                onChange={(e) => set("is_public", e.target.checked)} />
              <span>
                <span className="font-medium">Показывать профиль в каталоге</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  Если выключено — публичная страница и поиск не показывают ваш профиль.
                </span>
              </span>
            </label>
          </section>

          <div className="flex justify-end">
            <Button type="submit" aria-busy={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
              {saving ? "Сохранение…" : "Сохранить"}
            </Button>
          </div>
        </fieldset>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
