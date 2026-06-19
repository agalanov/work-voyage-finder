import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Lock,
  Unlock,
  EyeOff,
  Eye,
  Trash2,
  Plus,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { requireAdmin } from "@/lib/route-guards";

export const Route = createFileRoute("/dashboard/admin")({
  beforeLoad: async ({ context }) => {
    await requireAdmin(context.queryClient);
  },
  head: () => ({ meta: [{ title: "Админ-панель — freelancermap" }] }),
  component: AdminPage,
});

type AdminProfile = {
  id: string;
  display_name: string;
  company_name: string | null;
  contact_email: string | null;
  is_blocked: boolean;
  blocked_reason: string | null;
  is_verified: boolean;
  created_at: string;
};

type AdminProject = {
  id: string;
  title: string;
  company_name: string;
  owner_id: string | null;
  status: string;
  is_hidden: boolean;
  hidden_reason: string | null;
  created_at: string;
};

function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading: roleLoading } = useIsAdmin();

  if (authLoading || roleLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Админ-панель</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы продолжить.
        </p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
        <h1 className="mt-3 text-xl font-semibold">Нет доступа</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Этот раздел доступен только администраторам платформы.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-6 w-6 text-brand" />
        <h1 className="text-2xl font-semibold tracking-tight">Админ-панель</h1>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Модерация пользователей, проектов и справочников платформы.
      </p>

      <Tabs defaultValue="stats" className="mt-6">
        <TabsList>
          <TabsTrigger value="stats">Сводка</TabsTrigger>
          <TabsTrigger value="users">Пользователи</TabsTrigger>
          <TabsTrigger value="projects">Проекты</TabsTrigger>
          <TabsTrigger value="catalog">Справочники</TabsTrigger>
        </TabsList>

        <TabsContent value="stats" className="mt-4">
          <StatsTab />
        </TabsContent>
        <TabsContent value="users" className="mt-4">
          <UsersTab />
        </TabsContent>
        <TabsContent value="projects" className="mt-4">
          <ProjectsTab />
        </TabsContent>
        <TabsContent value="catalog" className="mt-4">
          <CatalogTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}

function StatsTab() {
  const [period, setPeriod] = useState<number | null>(7);
  const [projectStatus, setProjectStatus] = useState<string>("");
  const [contractStatus, setContractStatus] = useState<string>("");

  const since = period ? new Date(Date.now() - period * 24 * 60 * 60 * 1000).toISOString() : null;

  const { data, isLoading } = useQuery({
    queryKey: ["admin-stats", period, projectStatus, contractStatus],
    queryFn: async () => {
      const p = supabase.from("profiles").select("id", { count: "exact", head: true });

      let pr = supabase.from("projects").select("id", { count: "exact", head: true });
      if (projectStatus) pr = pr.eq("status", projectStatus as never);

      const ap = supabase.from("applications").select("id", { count: "exact", head: true });

      let co = supabase.from("contracts").select("id", { count: "exact", head: true });
      if (contractStatus) co = co.eq("status", contractStatus as never);

      const bl = supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_blocked", true);
      const hi = supabase.from("projects").select("id", { count: "exact", head: true }).eq("is_hidden", true);
      const ver = supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_verified", true);

      let prNew = supabase.from("projects").select("id", { count: "exact", head: true });
      if (since) prNew = prNew.gte("created_at", since);
      if (projectStatus) prNew = prNew.eq("status", projectStatus as never);

      let usNew = supabase.from("profiles").select("id", { count: "exact", head: true });
      if (since) usNew = usNew.gte("created_at", since);

      let apNew = supabase.from("applications").select("id", { count: "exact", head: true });
      if (since) apNew = apNew.gte("created_at", since);

      let coNew = supabase.from("contracts").select("id", { count: "exact", head: true });
      if (since) coNew = coNew.gte("created_at", since);
      if (contractStatus) coNew = coNew.eq("status", contractStatus as never);

      const [pR, prR, apR, coR, blR, hiR, verR, prNewR, usNewR, apNewR, coNewR] = await Promise.all([
        p, pr, ap, co, bl, hi, ver, prNew, usNew, apNew, coNew,
      ]);

      return {
        profiles: pR.count ?? 0,
        projects: prR.count ?? 0,
        applications: apR.count ?? 0,
        contracts: coR.count ?? 0,
        blocked: blR.count ?? 0,
        hidden: hiR.count ?? 0,
        verified: verR.count ?? 0,
        newProjects: prNewR.count ?? 0,
        newUsers: usNewR.count ?? 0,
        newApplications: apNewR.count ?? 0,
        newContracts: coNewR.count ?? 0,
      };
    },
  });

  const { data: recentUsers } = useQuery({
    queryKey: ["admin-recent-users", period],
    queryFn: async () => {
      let query = supabase
        .from("profiles")
        .select("id, display_name, company_name, contact_email, created_at, is_blocked, is_verified")
        .order("created_at", { ascending: false })
        .limit(5);
      if (since) query = query.gte("created_at", since);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const { data: recentProjects } = useQuery({
    queryKey: ["admin-recent-projects", period, projectStatus],
    queryFn: async () => {
      let query = supabase
        .from("projects")
        .select("id, title, company_name, status, is_hidden, created_at")
        .order("created_at", { ascending: false })
        .limit(5);
      if (since) query = query.gte("created_at", since);
      if (projectStatus) query = query.eq("status", projectStatus as never);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  if (isLoading || !data) {
    return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }

  const needsAttention = data.blocked + data.hidden;
  const periodLabel = period ? `за последние ${period} дней` : "за всё время";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-end">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Период</Label>
          <Select value={String(period ?? "all")} onValueChange={(v) => setPeriod(v === "all" ? null : Number(v))}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Период" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">За всё время</SelectItem>
              <SelectItem value="7">Последние 7 дней</SelectItem>
              <SelectItem value="30">Последние 30 дней</SelectItem>
              <SelectItem value="90">Последние 90 дней</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Статус проектов</Label>
          <Select value={projectStatus || "all"} onValueChange={(v) => setProjectStatus(v === "all" ? "" : v)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Все статусы" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все статусы</SelectItem>
              <SelectItem value="open">Открытые</SelectItem>
              <SelectItem value="in_progress">В работе</SelectItem>
              <SelectItem value="completed">Завершённые</SelectItem>
              <SelectItem value="cancelled">Отменённые</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Статус контрактов</Label>
          <Select value={contractStatus || "all"} onValueChange={(v) => setContractStatus(v === "all" ? "" : v)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Все статусы" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все статусы</SelectItem>
              <SelectItem value="active">Активные</SelectItem>
              <SelectItem value="completed">Завершённые</SelectItem>
              <SelectItem value="cancelled">Отменённые</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {needsAttention > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
          <div className="flex-1 text-sm">
            <div className="font-medium text-amber-900">Требует внимания</div>
            <div className="text-amber-800 mt-0.5">
              {data.blocked > 0 && <>Заблокированных пользователей: <b>{data.blocked}</b>. </>}
              {data.hidden > 0 && <>Скрытых проектов: <b>{data.hidden}</b>.</>}
            </div>
          </div>
        </div>
      )}

      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">Ключевые метрики</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard label="Пользователей" value={data.profiles} />
          <StatCard label="Проектов" value={data.projects} />
          <StatCard label="Откликов" value={data.applications} />
          <StatCard label="Контрактов" value={data.contracts} />
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">
          {period ? `Новые за ${period} дней` : "Всего за всё время"}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard label="Новых пользователей" value={data.newUsers} />
          <StatCard label="Новых проектов" value={data.newProjects} />
          <StatCard label="Новых откликов" value={data.newApplications} />
          <StatCard label="Новых контрактов" value={data.newContracts} />
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">Модерация</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <StatCard label="Верифицированных" value={data.verified} />
          <StatCard label="Заблокировано" value={data.blocked} />
          <StatCard label="Скрытых проектов" value={data.hidden} />
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">Быстрые действия</h2>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/projects/new">Новый проект</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/freelancers">Каталог фрилансеров</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/companies">Компании</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/projects">Все проекты</Link>
          </Button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium">Пользователи</h3>
            <span className="text-xs text-muted-foreground">{periodLabel} · последние 5</span>
          </div>
          <div className="space-y-2">
            {recentUsers && recentUsers.length ? recentUsers.map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate flex items-center gap-1.5">
                    {u.display_name || "Без имени"}
                    {u.is_verified && <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0" />}
                    {u.is_blocked && <Lock className="h-3 w-3 text-destructive shrink-0" />}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {u.company_name || u.contact_email || "—"}
                  </div>
                </div>
                <span className="text-xs text-muted-foreground shrink-0">
                  {new Date(u.created_at).toLocaleDateString()}
                </span>
              </div>
            )) : (
              <p className="text-sm text-muted-foreground">Пока пусто.</p>
            )}
          </div>
        </div>

        <div className="rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium">Проекты</h3>
            <span className="text-xs text-muted-foreground">{periodLabel} · последние 5</span>
          </div>
          <div className="space-y-2">
            {recentProjects && recentProjects.length ? recentProjects.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0 flex-1">
                  <Link
                    to="/projects/$id"
                    params={{ id: p.id }}
                    className="font-medium truncate hover:text-brand block"
                  >
                    {p.title}
                  </Link>
                  <div className="text-xs text-muted-foreground truncate">
                    {p.company_name} · {p.status}
                    {p.is_hidden && " · скрыт"}
                  </div>
                </div>
                <span className="text-xs text-muted-foreground shrink-0">
                  {new Date(p.created_at).toLocaleDateString()}
                </span>
              </div>
            )) : (
              <p className="text-sm text-muted-foreground">Пока пусто.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function UsersTab() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [blockTarget, setBlockTarget] = useState<AdminProfile | null>(null);
  const [reason, setReason] = useState("");

  const { data: profiles, isLoading } = useQuery({
    queryKey: ["admin-profiles", q],
    queryFn: async () => {
      let query = supabase
        .from("profiles")
        .select("id, display_name, company_name, contact_email, is_blocked, blocked_reason, is_verified, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (q.trim()) {
        const term = `%${q.trim()}%`;
        query = query.or(`display_name.ilike.${term},company_name.ilike.${term},contact_email.ilike.${term}`);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data as AdminProfile[];
    },
  });

  const { data: roles } = useQuery({
    queryKey: ["admin-all-roles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("user_id, role");
      if (error) throw error;
      const map = new Map<string, string[]>();
      for (const r of data) {
        const arr = map.get(r.user_id) ?? [];
        arr.push(r.role);
        map.set(r.user_id, arr);
      }
      return map;
    },
  });

  const submitBlock = async () => {
    if (!blockTarget) return;
    const { error } = await supabase
      .from("profiles")
      .update({ is_blocked: true, blocked_reason: reason || null })
      .eq("id", blockTarget.id);
    if (error) return toast.error(error.message);
    toast.success("Пользователь заблокирован");
    setBlockTarget(null);
    setReason("");
    qc.invalidateQueries({ queryKey: ["admin-profiles"] });
    qc.invalidateQueries({ queryKey: ["admin-stats"] });
  };

  const unblock = async (p: AdminProfile) => {
    const { error } = await supabase
      .from("profiles")
      .update({ is_blocked: false, blocked_reason: null })
      .eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success("Блокировка снята");
    qc.invalidateQueries({ queryKey: ["admin-profiles"] });
    qc.invalidateQueries({ queryKey: ["admin-stats"] });
  };

  const toggleVerify = async (p: AdminProfile) => {
    const { error } = await supabase
      .from("profiles")
      .update({ is_verified: !p.is_verified })
      .eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success(p.is_verified ? "Верификация снята" : "Профиль верифицирован");
    qc.invalidateQueries({ queryKey: ["admin-profiles"] });
  };

  return (
    <div>
      <div className="flex gap-2">
        <Input
          placeholder="Поиск по имени, компании или email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="max-w-md"
        />
      </div>
      <div className="mt-4 space-y-2">
        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : profiles && profiles.length ? (
          profiles.map((p) => {
            const userRoles = roles?.get(p.id) ?? [];
            return (
              <div key={p.id} className="rounded-lg border bg-card p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{p.display_name || "Без имени"}</span>
                    {userRoles.map((r) => (
                      <Badge key={r} variant="secondary" className="text-xs">{r}</Badge>
                    ))}
                    {p.is_verified && (
                      <Badge className="text-xs bg-emerald-100 text-emerald-700 border-emerald-200">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Верифицирован
                      </Badge>
                    )}
                    {p.is_blocked && (
                      <Badge variant="destructive" className="text-xs">Заблокирован</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground truncate">
                    {p.company_name ? `${p.company_name} · ` : ""}{p.contact_email || "—"} · ID: {p.id.slice(0, 8)}
                  </p>
                  {p.is_blocked && p.blocked_reason && (
                    <p className="mt-1 text-xs text-destructive">Причина: {p.blocked_reason}</p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => toggleVerify(p)}>
                    <ShieldCheck className="h-4 w-4 mr-1" />
                    {p.is_verified ? "Снять верификацию" : "Верифицировать"}
                  </Button>
                  {p.is_blocked ? (
                    <Button variant="ghost" size="sm" onClick={() => unblock(p)}>
                      <Unlock className="h-4 w-4 mr-1" /> Разблокировать
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => { setBlockTarget(p); setReason(""); }}
                    >
                      <Lock className="h-4 w-4 mr-1" /> Заблокировать
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
            Пользователи не найдены.
          </div>
        )}
      </div>

      <Dialog open={!!blockTarget} onOpenChange={(o) => !o && setBlockTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Заблокировать пользователя</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {blockTarget?.display_name}
          </p>
          <Label htmlFor="reason">Причина (видна только админам)</Label>
          <Textarea
            id="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Спам, мошенничество, нарушение правил…"
            rows={3}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setBlockTarget(null)}>Отмена</Button>
            <Button variant="destructive" onClick={submitBlock}>Заблокировать</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProjectsTab() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [hideTarget, setHideTarget] = useState<AdminProject | null>(null);
  const [reason, setReason] = useState("");

  const { data: projects, isLoading } = useQuery({
    queryKey: ["admin-projects", q],
    queryFn: async () => {
      let query = supabase
        .from("projects")
        .select("id, title, company_name, owner_id, status, is_hidden, hidden_reason, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (q.trim()) {
        const term = `%${q.trim()}%`;
        query = query.or(`title.ilike.${term},company_name.ilike.${term}`);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data as AdminProject[];
    },
  });

  const submitHide = async () => {
    if (!hideTarget) return;
    const { error } = await supabase
      .from("projects")
      .update({ is_hidden: true, hidden_reason: reason || null })
      .eq("id", hideTarget.id);
    if (error) return toast.error(error.message);
    toast.success("Проект скрыт");
    setHideTarget(null);
    setReason("");
    qc.invalidateQueries({ queryKey: ["admin-projects"] });
    qc.invalidateQueries({ queryKey: ["admin-stats"] });
  };

  const unhide = async (p: AdminProject) => {
    const { error } = await supabase
      .from("projects")
      .update({ is_hidden: false, hidden_reason: null })
      .eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success("Проект восстановлен");
    qc.invalidateQueries({ queryKey: ["admin-projects"] });
    qc.invalidateQueries({ queryKey: ["admin-stats"] });
  };

  const remove = async (p: AdminProject) => {
    if (!confirm(`Удалить проект «${p.title}»? Действие необратимо.`)) return;
    const { error } = await supabase.from("projects").delete().eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success("Проект удалён");
    qc.invalidateQueries({ queryKey: ["admin-projects"] });
    qc.invalidateQueries({ queryKey: ["admin-stats"] });
  };

  return (
    <div>
      <Input
        placeholder="Поиск по названию или компании"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="max-w-md"
      />
      <div className="mt-4 space-y-2">
        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : projects && projects.length ? (
          projects.map((p) => (
            <div key={p.id} className="rounded-lg border bg-card p-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Link to="/projects/$id" params={{ id: p.id }} className="font-medium hover:text-brand truncate">
                    {p.title}
                  </Link>
                  <Badge variant="outline" className="text-xs">{p.status}</Badge>
                  {p.is_hidden && <Badge variant="destructive" className="text-xs">Скрыт</Badge>}
                </div>
                <p className="mt-1 text-xs text-muted-foreground truncate">
                  {p.company_name} · {new Date(p.created_at).toLocaleDateString()}
                </p>
                {p.is_hidden && p.hidden_reason && (
                  <p className="mt-1 text-xs text-destructive">Причина: {p.hidden_reason}</p>
                )}
              </div>
              <div className="flex items-center gap-1">
                {p.is_hidden ? (
                  <Button variant="ghost" size="sm" onClick={() => unhide(p)}>
                    <Eye className="h-4 w-4 mr-1" /> Вернуть
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => { setHideTarget(p); setReason(""); }}>
                    <EyeOff className="h-4 w-4 mr-1" /> Скрыть
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => remove(p)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
            Проекты не найдены.
          </div>
        )}
      </div>

      <Dialog open={!!hideTarget} onOpenChange={(o) => !o && setHideTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Скрыть проект</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{hideTarget?.title}</p>
          <Label htmlFor="hreason">Причина (видна владельцу проекта)</Label>
          <Textarea
            id="hreason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setHideTarget(null)}>Отмена</Button>
            <Button variant="destructive" onClick={submitHide}>Скрыть</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CatalogTab() {
  const qc = useQueryClient();
  const [newCat, setNewCat] = useState("");
  const [newCatSlug, setNewCatSlug] = useState("");
  const [newSkill, setNewSkill] = useState("");

  const { data: categories } = useQuery({
    queryKey: ["admin-categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("name");
      if (error) throw error;
      return data as { id: number; name: string; slug: string }[];
    },
  });

  const { data: skills } = useQuery({
    queryKey: ["admin-skills"],
    queryFn: async () => {
      const { data, error } = await supabase.from("skills").select("*").order("name");
      if (error) throw error;
      return data as { id: number; name: string }[];
    },
  });

  const addCategory = async () => {
    if (!newCat.trim() || !newCatSlug.trim()) return;
    const { error } = await supabase.from("categories").insert({ name: newCat.trim(), slug: newCatSlug.trim() });
    if (error) return toast.error(error.message);
    setNewCat(""); setNewCatSlug("");
    qc.invalidateQueries({ queryKey: ["admin-categories"] });
    toast.success("Категория добавлена");
  };

  const removeCategory = async (id: number) => {
    if (!confirm("Удалить категорию?")) return;
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["admin-categories"] });
    toast.success("Удалено");
  };

  const addSkill = async () => {
    if (!newSkill.trim()) return;
    const { error } = await supabase.from("skills").insert({ name: newSkill.trim() });
    if (error) return toast.error(error.message);
    setNewSkill("");
    qc.invalidateQueries({ queryKey: ["admin-skills"] });
    toast.success("Навык добавлен");
  };

  const removeSkill = async (id: number) => {
    const { error } = await supabase.from("skills").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["admin-skills"] });
  };

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <section className="rounded-lg border bg-card p-4">
        <h3 className="font-medium">Категории</h3>
        <div className="mt-3 flex gap-2 flex-wrap">
          <Input
            placeholder="Название"
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            className="flex-1 min-w-[140px]"
          />
          <Input
            placeholder="slug"
            value={newCatSlug}
            onChange={(e) => setNewCatSlug(e.target.value)}
            className="w-32"
          />
          <Button size="sm" onClick={addCategory}><Plus className="h-4 w-4 mr-1" />Добавить</Button>
        </div>
        <ul className="mt-3 divide-y">
          {categories?.map((c) => (
            <li key={c.id} className="flex items-center justify-between py-2 text-sm">
              <span>{c.name} <span className="text-muted-foreground">({c.slug})</span></span>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => removeCategory(c.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h3 className="font-medium">Навыки</h3>
        <div className="mt-3 flex gap-2">
          <Input
            placeholder="Например, React"
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
          />
          <Button size="sm" onClick={addSkill}><Plus className="h-4 w-4 mr-1" />Добавить</Button>
        </div>
        <ul className="mt-3 divide-y max-h-96 overflow-y-auto">
          {skills?.map((s) => (
            <li key={s.id} className="flex items-center justify-between py-2 text-sm">
              <span>{s.name}</span>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => removeSkill(s.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
