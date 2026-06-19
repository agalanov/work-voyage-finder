import { Link, useNavigate } from "@tanstack/react-router";
import { Briefcase, Heart, LogOut, MessageSquare, User as UserIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export function Header() {
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const navigate = useNavigate();

  const { data: unread = 0 } = useQuery({
    queryKey: ["unread-count", user?.id],
    enabled: !!user,
    refetchInterval: 15000,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .is("read_at", null)
        .neq("sender_id", user!.id);
      if (error) return 0;
      return count ?? 0;
    },
  });

  const onLogout = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/75">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4">
        <Link to="/" className="flex items-center gap-2 font-semibold text-brand">
          <Briefcase className="h-5 w-5" />
          <span className="text-base tracking-tight">freelancermap</span>
        </Link>
        <nav className="hidden md:flex items-center gap-5 text-sm text-muted-foreground">
          <Link to="/" className="hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
            Проекты
          </Link>
          <Link to="/freelancers" className="hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
            Фрилансеры
          </Link>
          <Link to="/companies" className="hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
            Компании
          </Link>
          {user && (
            <>
              <Link to="/favorites" className="hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
                Избранное
              </Link>
              <Link to="/dashboard" className="hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
                Кабинет
              </Link>
              <Link to="/dashboard/applications" className="hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
                Отклики
              </Link>
              <Link to="/dashboard/contracts" className="hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
                Контракты
              </Link>
              <Link to="/dashboard/profile" className="hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
                Профиль
              </Link>
              <Link to="/dashboard/portfolio" className="hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
                Портфолио
              </Link>
              <Link to="/dashboard/finance" className="hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
                Финансы
              </Link>
              <Link to="/dashboard/company" className="hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
                Компания
              </Link>
              <Link to="/dashboard/messages" className="hover:text-foreground inline-flex items-center gap-1" activeProps={{ className: "text-foreground font-medium" }}>
                <MessageSquare className="h-3.5 w-3.5" /> Сообщения
                {unread > 0 && <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-brand text-brand-foreground text-[10px] font-medium">{unread}</span>}
              </Link>
              {isAdmin && (
                <Link to="/dashboard/admin" className="hover:text-foreground text-brand" activeProps={{ className: "text-foreground font-medium" }}>
                  Админ
                </Link>
              )}
            </>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <Link to="/favorites" className="md:hidden">
                <Button variant="ghost" size="icon" aria-label="Избранное"><Heart className="h-4 w-4" /></Button>
              </Link>
              <span className="hidden sm:inline-flex items-center gap-2 text-sm text-muted-foreground">
                <UserIcon className="h-4 w-4" /> {user.email}
              </span>
              <Button variant="ghost" size="sm" onClick={onLogout}>
                <LogOut className="h-4 w-4 mr-1" /> Выйти
              </Button>
            </>
          ) : (
            <>
              <Link to="/login"><Button variant="ghost" size="sm">Войти</Button></Link>
              <Link to="/signup"><Button size="sm">Регистрация</Button></Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
