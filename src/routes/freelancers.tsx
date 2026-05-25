import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Loader2, MapPin, Search, User as UserIcon } from "lucide-react";

export const Route = createFileRoute("/freelancers")({
  head: () => ({
    meta: [
      { title: "Фрилансеры — freelancermap" },
      { name: "description", content: "Каталог IT-фрилансеров: поиск по имени, локации и навыкам." },
    ],
  }),
  component: FreelancersPage,
});

type FreelancerRow = {
  id: string;
  display_name: string;
  bio: string | null;
  location: string | null;
  avatar_url: string | null;
  website: string | null;
  created_at: string;
};

function FreelancersPage() {
  const [q, setQ] = useState("");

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
        .select("id, display_name, bio, location, avatar_url, website, created_at")
        .in("id", ids);
      if (e2) throw e2;
      return (profiles ?? []) as FreelancerRow[];
    },
  });

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = data ?? [];
    if (!needle) return list;
    return list.filter((f) =>
      f.display_name.toLowerCase().includes(needle) ||
      (f.location ?? "").toLowerCase().includes(needle) ||
      (f.bio ?? "").toLowerCase().includes(needle)
    );
  }, [data, q]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="text-2xl font-semibold tracking-tight">Фрилансеры</h1>
      <p className="mt-1 text-sm text-muted-foreground">Найдено: {filtered.length}</p>

      <div className="mt-4 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Поиск по имени, локации, био"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="pl-9"
        />
      </div>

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
                <div className="h-12 w-12 rounded-full bg-muted overflow-hidden flex items-center justify-center text-muted-foreground shrink-0">
                  {f.avatar_url ? (
                    <img src={f.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <UserIcon className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{f.display_name || "Без имени"}</div>
                  {f.location && (
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3" /> {f.location}
                    </div>
                  )}
                  {f.bio && <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{f.bio}</p>}
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
