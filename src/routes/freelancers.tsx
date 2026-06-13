import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, MapPin, Search, User as UserIcon, X } from "lucide-react";

export const Route = createFileRoute("/freelancers")({
  head: () => ({
    meta: [
      { title: "Фрилансеры — freelancermap" },
      { name: "description", content: "Каталог IT-фрилансеров: поиск по навыкам, локации, языкам и ставке." },
    ],
  }),
  component: FreelancersPage,
});

type FreelancerRow = {
  id: string;
  display_name: string;
  title: string | null;
  bio: string | null;
  location: string | null;
  avatar_url: string | null;
  skills: string[] | null;
  languages: string[] | null;
  hourly_rate: number | null;
  currency: string | null;
  availability: string | null;
  experience_years: number | null;
};

function FreelancersPage() {
  const [q, setQ] = useState("");
  const [skill, setSkill] = useState("");
  const [language, setLanguage] = useState("");
  const [maxRate, setMaxRate] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["freelancers"],
    queryFn: async () => {
      const { data: roles, error: e1 } = await supabase
        .from("user_roles").select("user_id").eq("role", "freelancer");
      if (e1) throw e1;
      const ids = Array.from(new Set((roles ?? []).map((r) => r.user_id as string)));
      if (!ids.length) return [] as FreelancerRow[];
      const { data: profiles, error: e2 } = await supabase
        .from("profiles")
        .select("id, display_name, title, bio, location, avatar_url, skills, languages, hourly_rate, currency, availability, experience_years, is_public")
        .in("id", ids)
        .eq("is_public", true);
      if (e2) throw e2;
      return (profiles ?? []) as (FreelancerRow & { is_public: boolean })[];
    },
  });

  const allSkills = useMemo(() => {
    const s = new Set<string>();
    (data ?? []).forEach((f) => (f.skills ?? []).forEach((x) => s.add(x)));
    return Array.from(s).sort();
  }, [data]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const sk = skill.trim().toLowerCase();
    const lang = language.trim().toLowerCase();
    const rate = maxRate ? Number(maxRate) : null;
    return (data ?? []).filter((f) => {
      if (needle) {
        const hay = [f.display_name, f.title, f.bio, f.location, ...(f.skills ?? [])]
          .filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (sk && !(f.skills ?? []).some((x) => x.toLowerCase().includes(sk))) return false;
      if (lang && !(f.languages ?? []).some((x) => x.toLowerCase().includes(lang))) return false;
      if (rate !== null && f.hourly_rate !== null && f.hourly_rate > rate) return false;
      return true;
    });
  }, [data, q, skill, language, maxRate]);

  const reset = () => { setQ(""); setSkill(""); setLanguage(""); setMaxRate(""); };
  const hasFilters = q || skill || language || maxRate;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-2xl font-semibold tracking-tight">Фрилансеры</h1>
      <p className="mt-1 text-sm text-muted-foreground">Найдено: {filtered.length}</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Имя, навык, локация" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
        <Input placeholder="Навык (React)" value={skill} onChange={(e) => setSkill(e.target.value)} list="skills-list" />
        <datalist id="skills-list">
          {allSkills.map((s) => <option key={s} value={s} />)}
        </datalist>
        <Input placeholder="Язык (English)" value={language} onChange={(e) => setLanguage(e.target.value)} />
        <Input type="number" min={0} placeholder="Макс. ставка / час" value={maxRate} onChange={(e) => setMaxRate(e.target.value)} />
      </div>
      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={reset} className="mt-2 h-7 text-xs">
          <X className="h-3 w-3 mr-1" /> Сбросить фильтры
        </Button>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {isLoading ? (
          <div className="col-span-full flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
            Никого не нашли. Попробуйте другой запрос.
          </div>
        ) : (
          filtered.map((f) => (
            <Link
              key={f.id}
              to="/freelancers/$id"
              params={{ id: f.id }}
              className="rounded-lg border bg-card p-4 hover:border-brand transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className="h-14 w-14 rounded-full bg-muted overflow-hidden flex items-center justify-center text-muted-foreground shrink-0">
                  {f.avatar_url ? (
                    <img src={f.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : <UserIcon className="h-6 w-6" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{f.display_name || "Без имени"}</div>
                  {f.title && <div className="text-sm text-muted-foreground truncate">{f.title}</div>}
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {f.location && (
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {f.location}</span>
                    )}
                    {f.experience_years != null && <span>Опыт: {f.experience_years} лет</span>}
                    {f.hourly_rate != null && (
                      <span className="text-foreground font-medium">
                        {f.hourly_rate} {f.currency ?? "EUR"}/ч
                      </span>
                    )}
                  </div>
                  {(f.skills ?? []).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {(f.skills ?? []).slice(0, 6).map((s) => (
                        <Badge key={s} variant="secondary" className="font-normal">{s}</Badge>
                      ))}
                      {(f.skills ?? []).length > 6 && (
                        <Badge variant="outline" className="font-normal">+{(f.skills ?? []).length - 6}</Badge>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
