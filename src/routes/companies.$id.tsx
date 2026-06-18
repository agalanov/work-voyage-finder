import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft, Building2, Calendar, ExternalLink, Facebook, Globe, Linkedin,
  Loader2, Mail, MapPin, MessageCircle, Pencil, Phone, Twitter, Users,
} from "lucide-react";

export const Route = createFileRoute("/companies/$id")({
  head: ({ params }) => ({
    meta: [
      { title: "Компания — freelancermap" },
      { property: "og:title", content: `Компания #${params.id.slice(0, 8)}` },
    ],
  }),
  component: CompanyPage,
});

function CompanyPage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const isOwner = user?.id === id;

  const { data, isLoading, error } = useQuery({
    queryKey: ["company", id],
    queryFn: async () => {
      const { data: profile, error: e } = await supabase
        .from("profiles").select("*").eq("id", id).maybeSingle();
      if (e) throw e;
      if (!profile) throw notFound();
      const [{ data: roles }, { count: projectsCount }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", id).in("role", ["freelancer", "company"]),
        supabase.from("projects").select("*", { count: "exact", head: true }).eq("owner_id", id),
      ]);
      return {
        profile,
        roles: (roles ?? []).map((r) => r.role as string),
        projectsCount: projectsCount ?? 0,
      };
    },
  });

  const { data: projects } = useQuery({
    queryKey: ["company-projects", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("id, title, status, work_type, location, created_at")
        .eq("owner_id", id)
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (error || !data) {
    return <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted-foreground">Компания не найдена.</div>;
  }

  const { profile, roles, projectsCount } = data;

  if (profile.is_public === false && !isOwner) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted-foreground">
        Профиль скрыт владельцем.
      </div>
    );
  }

  const showContacts = !!user; // телефон/email видны только авторизованным
  const name = profile.company_name || profile.display_name || "Компания";

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link to="/companies" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4 mr-1" /> Все компании
        </Link>
        {isOwner ? (
          <Link to="/dashboard/company">
            <Button variant="outline" size="sm"><Pencil className="h-4 w-4 mr-1" /> Редактировать</Button>
          </Link>
        ) : user ? (
          <Link to="/dashboard/messages" search={{ with: id }}>
            <Button size="sm"><MessageCircle className="h-4 w-4 mr-1" /> Написать</Button>
          </Link>
        ) : null}
      </div>

      <div className="mt-4 grid gap-6 md:grid-cols-[1fr_280px]">
        <div className="space-y-6">
          <div className="rounded-lg border bg-card p-6">
            <div className="flex items-start gap-4">
              <div className="h-20 w-20 rounded-md bg-muted overflow-hidden flex items-center justify-center text-muted-foreground shrink-0">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : <Building2 className="h-8 w-8" />}
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-semibold leading-tight">{name}</h1>
                {profile.industry && <p className="mt-1 text-base text-muted-foreground">{profile.industry}</p>}
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {roles.includes("company") && <Badge variant="secondary" className="font-normal">Заказчик</Badge>}
                  {profile.is_public === false && (
                    <Badge variant="outline" className="font-normal text-amber-700 border-amber-300">Скрыт</Badge>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  {profile.location && (
                    <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" /> {profile.location}</span>
                  )}
                  {profile.company_size && (
                    <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" /> {profile.company_size}</span>
                  )}
                  {profile.founded_year && (
                    <span className="inline-flex items-center gap-1"><Calendar className="h-4 w-4" /> с {profile.founded_year}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {profile.bio && (
            <Section title="О компании">
              <p className="whitespace-pre-line text-sm leading-relaxed">{profile.bio}</p>
            </Section>
          )}

          <Section title={`Открытые проекты (${projectsCount})`}>
            {(projects ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Активных проектов сейчас нет.</p>
            ) : (
              <ul className="divide-y">
                {(projects ?? []).map((p) => (
                  <li key={p.id} className="py-2">
                    <Link to="/projects/$id" params={{ id: p.id }} className="text-sm hover:text-brand">
                      {p.title}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {p.work_type} · {p.location} · {new Date(p.created_at).toLocaleDateString("ru-RU")}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <aside className="space-y-6">
          <div className="rounded-lg border bg-card p-5">
            <div className="text-xs uppercase tracking-wide text-muted-foreground mb-3">Контакты</div>
            <div className="space-y-2 text-sm">
              {profile.website && (
                <a href={profile.website} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 text-brand hover:underline break-all">
                  <Globe className="h-4 w-4 shrink-0" /> {hostOf(profile.website)}
                </a>
              )}
              {showContacts && profile.contact_email && (
                <a href={`mailto:${profile.contact_email}`} className="flex items-center gap-2 text-brand hover:underline break-all">
                  <Mail className="h-4 w-4 shrink-0" /> {profile.contact_email}
                </a>
              )}
              {showContacts && profile.phone && (
                <a href={`tel:${profile.phone}`} className="flex items-center gap-2 text-brand hover:underline">
                  <Phone className="h-4 w-4 shrink-0" /> {profile.phone}
                </a>
              )}
              {profile.linkedin_url && (
                <a href={profile.linkedin_url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 text-brand hover:underline">
                  <Linkedin className="h-4 w-4 shrink-0" /> LinkedIn
                </a>
              )}
              {profile.twitter_url && (
                <a href={profile.twitter_url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 text-brand hover:underline">
                  <Twitter className="h-4 w-4 shrink-0" /> Twitter
                </a>
              )}
              {profile.facebook_url && (
                <a href={profile.facebook_url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 text-brand hover:underline">
                  <Facebook className="h-4 w-4 shrink-0" /> Facebook
                </a>
              )}
              {!showContacts && (profile.contact_email || profile.phone) && (
                <p className="text-xs text-muted-foreground">
                  <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы увидеть email и телефон.
                </p>
              )}
              {!profile.website && !profile.linkedin_url && !profile.twitter_url && !profile.facebook_url && !showContacts && (
                <p className="text-muted-foreground text-xs">Контакты не указаны.</p>
              )}
            </div>
          </div>

          {profile.tax_id && isOwner && (
            <div className="rounded-lg border bg-card p-5">
              <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">ИНН (виден только вам)</div>
              <div className="text-sm flex items-center gap-2">
                <ExternalLink className="h-4 w-4 text-muted-foreground" /> {profile.tax_id}
              </div>
            </div>
          )}

          <div className="text-xs text-muted-foreground inline-flex items-center gap-1">
            <Calendar className="h-3 w-3" /> На платформе с {new Date(profile.created_at).toLocaleDateString("ru-RU")}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <h2 className="text-sm font-medium text-muted-foreground mb-3">{title}</h2>
      {children}
    </div>
  );
}

function hostOf(url: string) {
  try { return new URL(url).host; } catch { return url; }
}
