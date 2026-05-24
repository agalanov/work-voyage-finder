import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Category } from "@/lib/types";

export type FilterState = {
  q: string;
  categoryIds: number[];
  remoteMin: number;
  workTypes: ("contract" | "permanent" | "freelance")[];
  country: string;
};

export const DEFAULT_FILTERS: FilterState = {
  q: "",
  categoryIds: [],
  remoteMin: 0,
  workTypes: [],
  country: "",
};

const WORK_TYPES: { value: FilterState["workTypes"][number]; label: string }[] = [
  { value: "contract", label: "Контракт" },
  { value: "freelance", label: "Фриланс" },
  { value: "permanent", label: "Постоянный" },
];

export function Filters({
  categories,
  value,
  onChange,
  onReset,
}: {
  categories: Category[];
  value: FilterState;
  onChange: (v: FilterState) => void;
  onReset: () => void;
}) {
  const toggleCat = (id: number) => {
    onChange({
      ...value,
      categoryIds: value.categoryIds.includes(id)
        ? value.categoryIds.filter((x) => x !== id)
        : [...value.categoryIds, id],
    });
  };
  const toggleWT = (wt: FilterState["workTypes"][number]) => {
    onChange({
      ...value,
      workTypes: value.workTypes.includes(wt) ? value.workTypes.filter((x) => x !== wt) : [...value.workTypes, wt],
    });
  };

  return (
    <aside className="rounded-lg border bg-card p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Фильтры</h2>
        <Button variant="ghost" size="sm" onClick={onReset}>Сбросить</Button>
      </div>

      <div className="mt-4 space-y-5">
        <div>
          <Label htmlFor="q" className="text-xs uppercase text-muted-foreground">Поиск</Label>
          <Input
            id="q"
            placeholder="React, SAP, дизайн…"
            value={value.q}
            onChange={(e) => onChange({ ...value, q: e.target.value })}
            className="mt-1.5"
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <Label className="text-xs uppercase text-muted-foreground">Удалённо</Label>
            <span className="text-xs font-medium">от {value.remoteMin}%</span>
          </div>
          <Slider
            className="mt-3"
            min={0}
            max={100}
            step={10}
            value={[value.remoteMin]}
            onValueChange={(v) => onChange({ ...value, remoteMin: v[0] ?? 0 })}
          />
        </div>

        <div>
          <Label className="text-xs uppercase text-muted-foreground">Тип занятости</Label>
          <div className="mt-2 space-y-2">
            {WORK_TYPES.map((w) => (
              <label key={w.value} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={value.workTypes.includes(w.value)}
                  onCheckedChange={() => toggleWT(w.value)}
                />
                {w.label}
              </label>
            ))}
          </div>
        </div>

        <div>
          <Label htmlFor="country" className="text-xs uppercase text-muted-foreground">Страна (ISO)</Label>
          <Input
            id="country"
            placeholder="DE, NL, GB…"
            value={value.country}
            onChange={(e) => onChange({ ...value, country: e.target.value.toUpperCase().slice(0, 2) })}
            className="mt-1.5"
            maxLength={2}
          />
        </div>

        <div>
          <Label className="text-xs uppercase text-muted-foreground">Категории</Label>
          <div className="mt-2 space-y-2 max-h-72 overflow-auto pr-1">
            {categories.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={value.categoryIds.includes(c.id)}
                  onCheckedChange={() => toggleCat(c.id)}
                />
                {c.name}
              </label>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
