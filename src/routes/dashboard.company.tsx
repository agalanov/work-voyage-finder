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
import { requireCompany } from "@/lib/route-guards";

export const Route = createFileRoute("/dashboard/company")({
  beforeLoad: async ({ context }) => {
    await requireCompany(context.queryClient);
  },
  head: () => ({ meta: [{ title: "Профиль компании — freelancermap" }] }),
  component: CompanyEditPage,
});

type Form = {
  company_name: string;
  display_name: string;
  industry: string;
  bio: string;
  location: string;
  avatar_url: string;
  website: string;
  company_size: string;
  founded_year: string;
  tax_id: string;
  contact_email: string;
  phone: string;
  linkedin_url: string;
  twitter_url: string;
  facebook_url: string;
  is_public: boolean;
};

const EMPTY: Form = {
  company_name: "", display_name: "", industry: "", bio: "", location: "",
  avatar_url: "", website: "", company_size: "", founded_year: "", tax_id: "",
  contact_email: "", phone: "", linkedin_url: "", twitter_url: "", facebook_url: "",
  is_public: true,
};

function CompanyEditPage() {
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
      company_name: data.company_name ?? "",
      display_name: data.display_name ?? "",
      industry: data.industry ?? "",
      bio: data.bio ?? "",
      location: data.location ?? "",
      avatar_url: data.avatar_url ?? "",
      website: data.website ?? "",
      company_size: data.company_size ?? "",
      founded_year: data.founded_year?.toString() ?? "",
      tax_id: data.tax_id ?? "",
      contact_email: data.contact_email ?? "",
      phone: data.phone ?? "",
      linkedin_url: data.linkedin_url ?? "",
      twitter_url: data.twitter_url ?? "",
      facebook_url: data.facebook_url ?? "",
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
      company_name: form.company_name.trim() || null,
      display_name: form.display_name.trim() || form.company_name.trim() || "Компания",
      industry: form.industry.trim() || null,
      bio: form.bio.trim() || null,
      location: form.location.trim() || null,
      avatar_url: form.avatar_url.trim() || null,
      website: form.website.trim() || null,
      company_size: form.company_size.trim() || null,
      founded_year: form.founded_year ? Number(form.founded_year) : null,
      tax_id: form.tax_id.trim() || null,
      contact_email: form.contact_email.trim() || null,
      phone: form.phone.trim() || null,
      linkedin_url: form.linkedin_url.trim() || null,
      twitter_url: form.twitter_url.trim() || null,
      facebook_url: form.facebook_url.trim() || null,
      is_public: form.is_public,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from("profiles").update(payload).eq("id", user.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Профиль компании сохранён");
    qc.invalidateQueries({ queryKey: ["profile", user.id] });
    qc.invalidateQueries({ queryKey: ["companies"] });
    qc.invalidateQueries({ queryKey: ["company", user.id] });
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Профиль компании</h1>
          <p className="mt-1 text-sm text-muted-foreground">Эти данные видны фрилансерам в каталоге компаний.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate({ to: "/companies/$id", params: { id: user.id } })}>
          <ExternalLink className="h-4 w-4 mr-1" /> Открыть публичную страницу
        </Button>
      </div>

      <form onSubmit={onSubmit} className="mt-6 space-y-6">
        <fieldset disabled={saving} className="space-y-6">
          <section className="rounded-lg border bg-card p-5 space-y-4">
            <h2 className="font-medium">Основное</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Название компании">
                <Input value={form.company_name} onChange={(e) => set("company_name", e.target.value)} required maxLength={160} />
              </Field>
              <Field label="Контактное лицо">
                <Input value={form.display_name} onChange={(e) => set("display_name", e.target.value)} maxLength={120} />
              </Field>
              <Field label="Индустрия / сфера">
                <Input value={form.industry} onChange={(e) => set("industry", e.target.value)} placeholder="FinTech, EdTech, SaaS" maxLength={120} />
              </Field>
              <Field label="Локация">
                <Input value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="Berlin, Germany" maxLength={120} />
              </Field>
              <Field label="Размер команды">
                <Input value={form.company_size} onChange={(e) => set("company_size", e.target.value)} placeholder="1–10, 11–50, 51–200" maxLength={40} />
              </Field>
              <Field label="Год основания">
                <Input type="number" min={1800} max={new Date().getFullYear()} value={form.founded_year}
                  onChange={(e) => set("founded_year", e.target.value)} />
              </Field>
              <Field label="Логотип (URL)">
                <Input value={form.avatar_url} onChange={(e) => set("avatar_url", e.target.value)} placeholder="https://…" />
              </Field>
              <Field label="ИНН / Tax ID (скрыто)">
                <Input value={form.tax_id} onChange={(e) => set("tax_id", e.target.value)} maxLength={40} />
              </Field>
            </div>
            <Field label="Описание деятельности">
              <Textarea value={form.bio} onChange={(e) => set("bio", e.target.value)} rows={6} maxLength={4000}
                placeholder="Чем занимается компания, технологии, продукты" />
            </Field>
          </section>

          <section className="rounded-lg border bg-card p-5 space-y-4">
            <h2 className="font-medium">Контакты</h2>
            <p className="text-xs text-muted-foreground">
              Email и телефон видны только авторизованным пользователям. Полный контакт открывается после старта контракта.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Контактный email">
                <Input type="email" value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} />
              </Field>
              <Field label="Телефон">
                <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+49 …" maxLength={40} />
              </Field>
              <Field label="Сайт">
                <Input value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://…" />
              </Field>
              <Field label="LinkedIn">
                <Input value={form.linkedin_url} onChange={(e) => set("linkedin_url", e.target.value)} placeholder="https://linkedin.com/company/…" />
              </Field>
              <Field label="Twitter / X">
                <Input value={form.twitter_url} onChange={(e) => set("twitter_url", e.target.value)} placeholder="https://x.com/…" />
              </Field>
              <Field label="Facebook">
                <Input value={form.facebook_url} onChange={(e) => set("facebook_url", e.target.value)} placeholder="https://facebook.com/…" />
              </Field>
            </div>
          </section>

          <section className="rounded-lg border bg-card p-5">
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" className="mt-1 h-4 w-4" checked={form.is_public}
                onChange={(e) => set("is_public", e.target.checked)} />
              <span>
                <span className="font-medium">Показывать в каталоге компаний</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  Если выключено — публичная страница и поиск не показывают вашу компанию.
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
