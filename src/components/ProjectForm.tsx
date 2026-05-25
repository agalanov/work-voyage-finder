import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import type { Category, Project } from "@/lib/types";

export type ProjectFormValues = {
  title: string;
  description: string;
  category_id: number | null;
  company_name: string;
  location: string;
  country_code: string;
  remote_percent: number;
  work_type: "contract" | "permanent" | "freelance";
  hourly_rate_min: number | null;
  hourly_rate_max: number | null;
  currency: string;
  starts_at: string | null;
  duration_months: number | null;
  skills: string[];
  status: "open" | "closed" | "archived";
};

export const EMPTY_PROJECT: ProjectFormValues = {
  title: "",
  description: "",
  category_id: null,
  company_name: "",
  location: "",
  country_code: "DE",
  remote_percent: 100,
  work_type: "contract",
  hourly_rate_min: null,
  hourly_rate_max: null,
  currency: "EUR",
  starts_at: null,
  duration_months: null,
  skills: [],
  status: "open",
};

export function projectToForm(p: Project): ProjectFormValues {
  return {
    title: p.title,
    description: p.description,
    category_id: p.category_id,
    company_name: p.company_name,
    location: p.location,
    country_code: p.country_code ?? "DE",
    remote_percent: p.remote_percent,
    work_type: p.work_type,
    hourly_rate_min: p.hourly_rate_min,
    hourly_rate_max: p.hourly_rate_max,
    currency: p.currency ?? "EUR",
    starts_at: p.starts_at,
    duration_months: p.duration_months,
    skills: p.skills ?? [],
    status: (p as unknown as { status: ProjectFormValues["status"] }).status ?? "open",
  };
}

export function ProjectForm({
  initial,
  busy,
  onSubmit,
  submitLabel = "Сохранить",
}: {
  initial: ProjectFormValues;
  busy?: boolean;
  onSubmit: (values: ProjectFormValues) => void | Promise<void>;
  submitLabel?: string;
}) {
  const [v, setV] = useState<ProjectFormValues>(initial);
  const [skillsRaw, setSkillsRaw] = useState(initial.skills.join(", "));

  useEffect(() => {
    setV(initial);
    setSkillsRaw(initial.skills.join(", "));
  }, [initial]);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("sort_order");
      if (error) throw error;
      return data as Category[];
    },
  });

  const update = <K extends keyof ProjectFormValues>(k: K, val: ProjectFormValues[K]) =>
    setV((s) => ({ ...s, [k]: val }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const skills = skillsRaw.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30);
    onSubmit({ ...v, skills });
  };

  return (
    <form onSubmit={submit} className="space-y-5 rounded-lg border bg-card p-6">
      <div>
        <Label htmlFor="title">Название проекта *</Label>
        <Input id="title" required maxLength={200} value={v.title} onChange={(e) => update("title", e.target.value)} />
      </div>
      <div>
        <Label htmlFor="description">Описание *</Label>
        <Textarea id="description" required maxLength={5000} rows={6} value={v.description} onChange={(e) => update("description", e.target.value)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="company">Компания *</Label>
          <Input id="company" required maxLength={200} value={v.company_name} onChange={(e) => update("company_name", e.target.value)} />
        </div>
        <div>
          <Label>Категория</Label>
          <Select value={v.category_id?.toString() ?? "none"} onValueChange={(val) => update("category_id", val === "none" ? null : Number(val))}>
            <SelectTrigger><SelectValue placeholder="Без категории" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Без категории</SelectItem>
              {categories.map((c) => <SelectItem key={c.id} value={c.id.toString()}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="loc">Локация</Label>
          <Input id="loc" maxLength={120} placeholder="Berlin" value={v.location} onChange={(e) => update("location", e.target.value)} />
        </div>
        <div>
          <Label htmlFor="cc">Страна (код)</Label>
          <Input id="cc" maxLength={2} placeholder="DE" value={v.country_code} onChange={(e) => update("country_code", e.target.value.toUpperCase())} />
        </div>
        <div>
          <Label htmlFor="remote">Удалённо, %</Label>
          <Input id="remote" type="number" min={0} max={100} value={v.remote_percent} onChange={(e) => update("remote_percent", Math.max(0, Math.min(100, Number(e.target.value) || 0)))} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label>Тип занятости</Label>
          <Select value={v.work_type} onValueChange={(val) => update("work_type", val as ProjectFormValues["work_type"])}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="contract">Контракт</SelectItem>
              <SelectItem value="freelance">Фриланс</SelectItem>
              <SelectItem value="permanent">Постоянный</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="min">Ставка от</Label>
          <Input id="min" type="number" min={0} value={v.hourly_rate_min ?? ""} onChange={(e) => update("hourly_rate_min", e.target.value ? Number(e.target.value) : null)} />
        </div>
        <div>
          <Label htmlFor="max">Ставка до</Label>
          <Input id="max" type="number" min={0} value={v.hourly_rate_max ?? ""} onChange={(e) => update("hourly_rate_max", e.target.value ? Number(e.target.value) : null)} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="cur">Валюта</Label>
          <Input id="cur" maxLength={3} value={v.currency} onChange={(e) => update("currency", e.target.value.toUpperCase())} />
        </div>
        <div>
          <Label htmlFor="start">Старт</Label>
          <Input id="start" type="date" value={v.starts_at ?? ""} onChange={(e) => update("starts_at", e.target.value || null)} />
        </div>
        <div>
          <Label htmlFor="dur">Длительность (мес.)</Label>
          <Input id="dur" type="number" min={1} value={v.duration_months ?? ""} onChange={(e) => update("duration_months", e.target.value ? Number(e.target.value) : null)} />
        </div>
      </div>
      <div>
        <Label htmlFor="skills">Навыки (через запятую)</Label>
        <Input id="skills" placeholder="React, TypeScript, AWS" value={skillsRaw} onChange={(e) => setSkillsRaw(e.target.value)} />
      </div>
      <div>
        <Label>Статус</Label>
        <Select value={v.status} onValueChange={(val) => update("status", val as ProjectFormValues["status"])}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="open">Открыт (опубликован)</SelectItem>
            <SelectItem value="closed">Закрыт</SelectItem>
            <SelectItem value="archived">В архиве (черновик)</SelectItem>
          </SelectContent>
        </Select>
        <p className="mt-1 text-xs text-muted-foreground">«В архиве» виден только вам. «Открыт» — виден всем.</p>
      </div>
      <Button type="submit" disabled={busy} className="w-full">
        {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} {submitLabel}
      </Button>
    </form>
  );
}
