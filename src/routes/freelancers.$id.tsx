import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft, Briefcase, Calendar, Clock, ExternalLink, Github, Globe, Linkedin,
  Loader2, Mail, MapPin, MessageCircle, Pencil, Star, User as UserIcon,
} from "lucide-react";

type PortfolioItem = {
  id: string;
  title: string;
  description: string | null;
  tech_stack: string[];
  project_url: string | null;
  image_url: string | null;
  completed_at: string | null;
};

type Review = {
  id: string;
  author_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

export const Route = createFileRoute("/freelancers/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `Профиль фрилансера — freelancermap` },
      { property: "og:title", content: `Профиль фрилансера #${params.id.slice(0, 8)}` },
    ],
  }),
  component: FreelancerProfilePage,
});

function FreelancerProfilePage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const isOwner = user?.id === id;

  const { data, isLoading, error } = useQuery({
    queryKey: ["freelancer", id],
    queryFn: async () => {
      const { data: profile, error: e } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (e) throw e;
      if (!profile) throw notFound();
      const [{ data: roles }, { data: portfolio }, { data: reviews }] = await Promise.all([
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", id)
          .in("role", ["freelancer", "company"]),
        supabase
          .from("portfolio_items")
          .select("id,title,description,tech_stack,project_url,image_url,completed_at")
          .eq("user_id", id)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: false }),
        supabase
          .from("reviews")
          .select("id,author_id,rating,comment,created_at")
          .eq("subject_id", id)
          .order("created_at", { ascending: false }),
      ]);
      const reviewList = (reviews ?? []) as Review[];
      const authorIds = Array.from(new Set(reviewList.map((r) => r.author_id)));
      const { data: authors } = authorIds.length
        ? await supabase.from("profiles").select("id, display_name, avatar_url").in("id", authorIds)
        : { data: [] as Array<{ id: string; display_name: string; avatar_url: string | null }> };
      const authorsMap = new Map((authors ?? []).map((a) => [a.id, a]));
      const allowed = new Set(["freelancer", "company"]);
      return {
        profile,
        roles: (roles ?? []).map((r) => r.role as string).filter((r) => allowed.has(r)),
        portfolio: (portfolio ?? []) as PortfolioItem[],
        reviews: reviewList,
        authors: authorsMap,
      };
    },
  });

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (error || !data) {
    return <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted-foreground">Профиль не найден.</div>;
  }

  const { profile, roles, portfolio, reviews, authors } = data;
  const avgRating = reviews.length
    ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
    : null;

  if (profile.is_public === false && !isOwner) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted-foreground">
        Профиль скрыт владельцем.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link to="/freelancers" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4 mr-1" /> Все фрилансеры
        </Link>
        {isOwner ? (
          <Link to="/dashboard/profile">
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
              <div className="h-20 w-20 rounded-full bg-muted overflow-hidden flex items-center justify-center text-muted-foreground shrink-0">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : <UserIcon className="h-8 w-8" />}
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-semibold leading-tight">{profile.display_name || "Без имени"}</h1>
                {profile.title && <p className="mt-1 text-base text-muted-foreground">{profile.title}</p>}
                {avgRating != null && (
                  <div className="mt-2 inline-flex items-center gap-1 text-sm">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span className="font-medium">{avgRating.toFixed(1)}</span>
                    <span className="text-muted-foreground">· {reviews.length} {reviews.length === 1 ? "отзыв" : "отзывов"}</span>
                  </div>
                )}
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {roles.map((r) => (
                    <Badge key={r} variant="secondary" className="font-normal">
                      {r === "freelancer" ? "Фрилансер" : "Компания"}
                    </Badge>
                  ))}
                  {profile.is_public === false && (
                    <Badge variant="outline" className="font-normal text-amber-700 border-amber-300">Скрыт</Badge>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  {profile.location && (
                    <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" /> {profile.location}</span>
                  )}
                  {profile.experience_years != null && (
                    <span className="inline-flex items-center gap-1"><Briefcase className="h-4 w-4" /> {profile.experience_years} лет опыта</span>
                  )}
                  {profile.availability && (
                    <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" /> {profile.availability}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {profile.bio && (
            <Section title="О себе">
              <p className="whitespace-pre-line text-sm leading-relaxed">{profile.bio}</p>
            </Section>
          )}

          {(profile.skills ?? []).length > 0 && (
            <Section title="Навыки">
              <div className="flex flex-wrap gap-1.5">
                {(profile.skills as string[]).map((s) => (
                  <Badge key={s} variant="secondary" className="font-normal">{s}</Badge>
                ))}
              </div>
            </Section>
          )}

          {(profile.languages ?? []).length > 0 && (
            <Section title="Языки">
              <div className="flex flex-wrap gap-1.5">
                {(profile.languages as string[]).map((s) => (
                  <Badge key={s} variant="outline" className="font-normal">{s}</Badge>
                ))}
              </div>
            </Section>
          )}

          {portfolio.length > 0 && (
            <Section title="Портфолио">
              <div className="grid gap-4 sm:grid-cols-2">
                {portfolio.map((it) => (
                  <div key={it.id} className="rounded-md border overflow-hidden bg-background flex flex-col">
                    {it.image_url && (
                      <div className="aspect-video bg-muted overflow-hidden">
                        <img src={it.image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                      </div>
                    )}
                    <div className="p-3 flex-1 flex flex-col">
                      <div className="font-medium text-sm">{it.title}</div>
                      {it.description && (
                        <p className="mt-1 text-xs text-muted-foreground line-clamp-3">{it.description}</p>
                      )}
                      {it.tech_stack.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {it.tech_stack.map((t) => (
                            <Badge key={t} variant="secondary" className="font-normal text-[10px]">{t}</Badge>
                          ))}
                        </div>
                      )}
                      <div className="mt-auto pt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        {it.completed_at ? new Date(it.completed_at).toLocaleDateString("ru-RU") : ""}
                        {it.project_url && (
                          <a href={it.project_url} target="_blank" rel="noreferrer"
                            className="inline-flex items-center gap-1 text-brand hover:underline">
                            <ExternalLink className="h-3 w-3" /> Открыть
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {reviews.length > 0 && (
            <Section title={`Отзывы (${reviews.length})`}>
              <div className="space-y-4">
                {reviews.map((r) => {
                  const a = authors.get(r.author_id);
                  return (
                    <div key={r.id} className="border-b last:border-0 pb-4 last:pb-0">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-muted overflow-hidden flex items-center justify-center text-muted-foreground shrink-0">
                          {a?.avatar_url ? <img src={a.avatar_url} alt="" className="h-full w-full object-cover" /> : <UserIcon className="h-4 w-4" />}
                        </div>
                        <div className="text-sm font-medium">{a?.display_name ?? "Пользователь"}</div>
                        <div className="ml-auto flex items-center gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} className={`h-3.5 w-3.5 ${i < r.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40"}`} />
                          ))}
                        </div>
                      </div>
                      {r.comment && <p className="mt-2 text-sm whitespace-pre-line">{r.comment}</p>}
                      <div className="mt-1 text-xs text-muted-foreground">
                        {new Date(r.created_at).toLocaleDateString("ru-RU")}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>
          )}
        </div>



        <aside className="space-y-6">
          {profile.hourly_rate != null && (
            <div className="rounded-lg border bg-card p-5">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Ставка</div>
              <div className="mt-1 text-2xl font-semibold">
                {profile.hourly_rate} <span className="text-base text-muted-foreground font-normal">{profile.currency ?? "EUR"} / час</span>
              </div>
            </div>
          )}

          <div className="rounded-lg border bg-card p-5">
            <div className="text-xs uppercase tracking-wide text-muted-foreground mb-3">Контакты</div>
            <div className="space-y-2 text-sm">
              {profile.contact_email && (
                <a href={`mailto:${profile.contact_email}`} className="flex items-center gap-2 text-brand hover:underline break-all">
                  <Mail className="h-4 w-4 shrink-0" /> {profile.contact_email}
                </a>
              )}
              {profile.telegram && (
                <a href={`https://t.me/${profile.telegram.replace(/^@/, "")}`} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 text-brand hover:underline">
                  <MessageCircle className="h-4 w-4 shrink-0" /> {profile.telegram}
                </a>
              )}
              {profile.website && (
                <a href={profile.website} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 text-brand hover:underline break-all">
                  <Globe className="h-4 w-4 shrink-0" /> {hostOf(profile.website)}
                </a>
              )}
              {profile.github_url && (
                <a href={profile.github_url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 text-brand hover:underline break-all">
                  <Github className="h-4 w-4 shrink-0" /> GitHub
                </a>
              )}
              {profile.linkedin_url && (
                <a href={profile.linkedin_url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 text-brand hover:underline break-all">
                  <Linkedin className="h-4 w-4 shrink-0" /> LinkedIn
                </a>
              )}
              {!profile.contact_email && !profile.telegram && !profile.website && !profile.github_url && !profile.linkedin_url && (
                <p className="text-muted-foreground text-xs">Контакты не указаны.</p>
              )}
            </div>
          </div>

          {profile.company_name && (
            <div className="rounded-lg border bg-card p-5">
              <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Компания</div>
              <div className="text-sm flex items-center gap-2">
                <ExternalLink className="h-4 w-4 text-muted-foreground" /> {profile.company_name}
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
