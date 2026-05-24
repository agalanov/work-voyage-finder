import { Link } from "@tanstack/react-router";
import { Heart, MapPin, Clock, Wifi } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { Project } from "@/lib/types";
import { WORK_TYPE_LABEL } from "@/lib/types";

function timeAgo(iso: string) {
  const d = Date.now() - new Date(iso).getTime();
  const h = Math.floor(d / 3600000);
  if (h < 1) return "только что";
  if (h < 24) return `${h} ч назад`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days} дн назад`;
  const w = Math.floor(days / 7);
  return `${w} нед назад`;
}

export function ProjectCard({ project, favoritedInitial = false }: { project: Project; favoritedInitial?: boolean }) {
  const { user } = useAuth();
  const [fav, setFav] = useState(favoritedInitial);
  const [busy, setBusy] = useState(false);

  useEffect(() => setFav(favoritedInitial), [favoritedInitial]);

  const toggleFav = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Войдите, чтобы сохранять проекты");
      return;
    }
    setBusy(true);
    if (fav) {
      const { error } = await supabase.from("favorites").delete().eq("project_id", project.id).eq("user_id", user.id);
      if (!error) setFav(false);
    } else {
      const { error } = await supabase.from("favorites").insert({ project_id: project.id, user_id: user.id });
      if (!error) setFav(true);
    }
    setBusy(false);
  };

  const rate =
    project.hourly_rate_min && project.hourly_rate_max
      ? `${project.hourly_rate_min}–${project.hourly_rate_max} ${project.currency}/ч`
      : null;

  return (
    <Link
      to="/projects/$id"
      params={{ id: project.id }}
      className="block rounded-lg border bg-card p-5 transition hover:border-brand/40 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-base font-semibold text-foreground group-hover:text-brand">
            {project.title}
          </h3>
          <div className="mt-1 text-sm text-muted-foreground">{project.company_name}</div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="В избранное"
          onClick={toggleFav}
          disabled={busy}
          className={fav ? "text-destructive" : "text-muted-foreground"}
        >
          <Heart className={`h-4 w-4 ${fav ? "fill-current" : ""}`} />
        </Button>
      </div>

      <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{project.description}</p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(project.skills ?? []).slice(0, 5).map((s) => (
          <Badge key={s} variant="secondary" className="font-normal">
            {s}
          </Badge>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5" /> {project.location || "—"}
        </span>
        <span className="inline-flex items-center gap-1">
          <Wifi className="h-3.5 w-3.5" /> Удалённо {project.remote_percent}%
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" /> {timeAgo(project.created_at)}
        </span>
        <span className="ml-auto inline-flex items-center gap-2">
          <Badge variant="outline" className="font-normal">{WORK_TYPE_LABEL[project.work_type]}</Badge>
          {rate && <span className="font-medium text-foreground">{rate}</span>}
        </span>
      </div>
    </Link>
  );
}
