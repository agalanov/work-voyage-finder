import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Building2, Loader2, MapPin, Search, X } from "lucide-react";

export const Route = createFileRoute("/companies")({
  head: () => ({
    meta: [
      { title: "Компании — freelancermap" },
      { name: "description", content: "Каталог компаний-заказчиков: индустрии, размер, локация." },
      { property: "og:title", content: "Компании — freelancermap" },
      { property: "og:description", content: "Каталог компаний-заказчиков." },
    ],
  }),
  component: CompaniesPage,
});

type CompanyRow = {
  id: string;
  display_name: string;
  company_name: string | null;
  industry: string | null;
  bio: string | null;
  location: string | null;
  avatar_url: string | null;
  website: string | null;
  company_size: string | null;
  founded_year: number | null;
};

function CompaniesPage() {
  const [q, setQ] = useState("");
  const [industry, setIndustry] = useState("");
  const [location, setLocation] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["companies"],
    queryFn: async () => {
      const { data: roles, error: e1 } = await supabase
        .from("user_roles").select("user_id").eq("role", "company");
      if (e1) throw e1;
      const ids = Array.from(new Set((roles ?? []).map((r) => r.user_id as string)));
      if (!ids.length) return [] as CompanyRow[];
      const { data: profiles, error: e2 } = await supabase
        .from("profiles")
        .select("id, display_name, company_name, industry, bio, location, avatar_url, website, company_size, founded_year, is_public")
        .in("id", ids)
        .eq("is_public", true);
      if (e2) throw e2;
      return (profiles ?? []) as (CompanyRow & { is_public: boolean })[];
    },
  });

  const industries = useMemo(() => {
    const s = new Set<string>();
    (data ?? []).forEach((c) => c.industry && s.add(c.industry));
    return Array.from(s).sort();
  }, [data]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const ind = industry.trim().toLowerCase();
    const loc = location.trim().toLowerCase();
    return (data ?? []).filter((c) => {
      if (needle) {
        const hay = [c.display_name, c.company_name, c.industry, c.bio, c.location]
          .filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (ind && !(c.industry ?? "").toLowerCase().includes(ind)) return false;
      if (loc && !(c.location ?? "").toLowerCase().includes(loc)) return false;
      return true;
    });
  }, [data, q, industry, location]);

  const reset = () => { setQ(""); setIndustry(""); setLocation(""); };
  const hasFilters = q || industry || location;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-2xl font-semibold tracking-tight">Компании</h1>
      <p className="mt-1 text-sm text-muted-foreground">Найдено: {filtered.length}</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Название, описание" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
        <Input placeholder="Индустрия" value={industry} onChange={(e) => setIndustry(e.target.value)} list="industries-list" />
        <datalist id="industries-list">
          {industries.map((s) => <option key={s} value={s} />)}
        </datalist>
        <Input placeholder="Локация" value={location} onChange={(e) => setLocation(e.target.value)} />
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
            Компаний пока нет.
          </div>
        ) : (
          filtered.map((c) => (
            <Link
              key={c.id}
              to="/companies/$id"
              params={{ id: c.id }}
              className="rounded-lg border bg-card p-4 hover:border-brand transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className="h-14 w-14 rounded-md bg-muted overflow-hidden flex items-center justify-center text-muted-foreground shrink-0">
                  {c.avatar_url ? (
                    <img src={c.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : <Building2 className="h-6 w-6" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{c.company_name || c.display_name || "Компания"}</div>
                  {c.industry && <div className="text-sm text-muted-foreground truncate">{c.industry}</div>}
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {c.location && (
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {c.location}</span>
                    )}
                    {c.company_size && <span>{c.company_size}</span>}
                    {c.founded_year && <span>с {c.founded_year}</span>}
                  </div>
                  {c.bio && <p className="mt-2 text-xs text-muted-foreground line-clamp-2">{c.bio}</p>}
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
