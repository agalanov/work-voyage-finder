import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, ExternalLink, Loader2, MapPin, User as UserIcon } from "lucide-react";

export const Route = createFileRoute("/freelancers/$id")({
  head: () => ({ meta: [{ title: "Профиль фрилансера — freelancermap" }] }),
  component: FreelancerProfilePage,
});

function FreelancerProfilePage() {
  const { id } = Route.useParams();

  const { data, isLoading, error } = useQuery({
    queryKey: ["freelancer", id],
    queryFn: async () => {
      const { data: profile, error: e } = await supabase
        .from("profiles")
        .select("id, display_name, bio, location, avatar_url, website, company_name, created_at")
        .eq("id", id)
        .maybeSingle();
      if (e) throw e;
      if (!profile) throw notFound();
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", id)
        .in("role", ["freelancer", "company"]);
      const allowed = new Set(["freelancer", "company"]);
      return {
        profile,
        roles: (roles ?? []).map((r) => r.role as string).filter((r) => allowed.has(r)),
      };

    },
  });

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (error || !data) {
    return <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted-foreground">Профиль не найден.</div>;
  }

  const { profile, roles } = data;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Link to="/freelancers" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4 mr-1" /> Все фрилансеры
      </Link>

      <div className="mt-4 rounded-lg border bg-card p-6">
        <div className="flex items-start gap-4">
          <div className="h-20 w-20 rounded-full bg-muted overflow-hidden flex items-center justify-center text-muted-foreground shrink-0">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              <UserIcon className="h-8 w-8" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold">{profile.display_name || "Без имени"}</h1>
            <div className="mt-1 flex flex-wrap gap-2 text-xs">
              {roles.map((r) => (
                <span key={r} className="rounded-full border bg-secondary px-2 py-0.5 text-secondary-foreground">
                  {r === "freelancer" ? "Фрилансер" : "Компания"}
                </span>
              ))}
            </div>
            {profile.location && (
              <div className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4" /> {profile.location}
              </div>
            )}
            {profile.company_name && (
              <div className="mt-1 text-sm text-muted-foreground">{profile.company_name}</div>
            )}
            {profile.website && (
              <a href={profile.website} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-brand hover:underline">
                <ExternalLink className="h-4 w-4" /> {profile.website}
              </a>
            )}
          </div>
        </div>

        {profile.bio && (
          <div className="mt-6">
            <h2 className="text-sm font-medium text-muted-foreground">О себе</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{profile.bio}</p>
          </div>
        )}

        <p className="mt-6 text-xs text-muted-foreground">
          На платформе с {new Date(profile.created_at).toLocaleDateString("ru-RU")}
        </p>
      </div>
    </div>
  );
}
