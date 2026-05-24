import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ProjectCard } from "@/components/ProjectCard";
import { DEFAULT_FILTERS, Filters, type FilterState } from "@/components/Filters";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, SlidersHorizontal } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import type { Category, Project } from "@/lib/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Удалённые IT-проекты — freelancermap" },
      { name: "description", content: "Свежие удалённые IT-контракты в Европе. Фильтруйте по категории, ставке, локации." },
      { property: "og:title", content: "Удалённые IT-проекты" },
      { property: "og:description", content: "Свежие удалённые IT-контракты в Европе." },
    ],
  }),
  component: ProjectsPage,
});

const PAGE_SIZE = 10;

function ProjectsPage() {
  const { user } = useAuth();
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [sort, setSort] = useState<"newest" | "rate_desc" | "remote_desc">("newest");
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [filters, sort]);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("sort_order");
      if (error) throw error;
      return data as Category[];
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["projects", filters, sort, page],
    queryFn: async () => {
      let q = supabase
        .from("projects")
        .select("*", { count: "exact" })
        .eq("status", "open")
        .gte("remote_percent", filters.remoteMin);

      if (filters.q.trim()) q = q.or(`title.ilike.%${filters.q}%,description.ilike.%${filters.q}%,company_name.ilike.%${filters.q}%`);
      if (filters.categoryIds.length) q = q.in("category_id", filters.categoryIds);
      if (filters.workTypes.length) q = q.in("work_type", filters.workTypes);
      if (filters.country) q = q.eq("country_code", filters.country);

      if (sort === "newest") q = q.order("created_at", { ascending: false });
      if (sort === "rate_desc") q = q.order("hourly_rate_max", { ascending: false, nullsFirst: false });
      if (sort === "remote_desc") q = q.order("remote_percent", { ascending: false });

      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const { data, error, count } = await q.range(from, to);
      if (error) throw error;
      return { rows: data as Project[], count: count ?? 0 };
    },
  });

  const { data: favIds = [] } = useQuery({
    queryKey: ["favorites", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("favorites").select("project_id").eq("user_id", user!.id);
      if (error) throw error;
      return data.map((r) => r.project_id as string);
    },
  });

  const totalPages = useMemo(() => Math.max(1, Math.ceil((data?.count ?? 0) / PAGE_SIZE)), [data?.count]);

  const FiltersBlock = (
    <Filters
      categories={categories}
      value={filters}
      onChange={setFilters}
      onReset={() => setFilters(DEFAULT_FILTERS)}
    />
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-6 flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Удалённые IT-проекты</h1>
        <p className="text-sm text-muted-foreground">
          {data?.count ?? 0} проектов · обновляется в реальном времени
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="hidden lg:block">{FiltersBlock}</div>

        <div>
          <div className="mb-4 flex items-center gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="lg:hidden">
                  <SlidersHorizontal className="h-4 w-4 mr-1" /> Фильтры
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[320px] p-4 overflow-y-auto">
                <SheetTitle className="sr-only">Фильтры</SheetTitle>
                {FiltersBlock}
              </SheetContent>
            </Sheet>

            <div className="ml-auto flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Сортировка:</span>
              <Select value={sort} onValueChange={(v) => setSort(v as typeof sort)}>
                <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Новые</SelectItem>
                  <SelectItem value="rate_desc">Высокая ставка</SelectItem>
                  <SelectItem value="remote_desc">Больше удалёнки</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : data && data.rows.length > 0 ? (
            <div className="space-y-3">
              {data.rows.map((p) => (
                <ProjectCard key={p.id} project={p} favoritedInitial={favIds.includes(p.id)} />
              ))}
            </div>
          ) : (
            <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
              Ничего не найдено. Попробуйте смягчить фильтры.
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                Назад
              </Button>
              <span className="text-sm text-muted-foreground">Страница {page} из {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>
                Вперёд
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
