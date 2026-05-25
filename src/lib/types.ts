export type Category = {
  id: number;
  slug: string;
  name: string;
  sort_order: number | null;
};

export type Project = {
  id: string;
  owner_id: string | null;
  status: "open" | "closed" | "archived";
  title: string;
  description: string;
  category_id: number | null;
  company_name: string;
  location: string;
  country_code: string | null;
  remote_percent: number;
  work_type: "contract" | "permanent" | "freelance";
  hourly_rate_min: number | null;
  hourly_rate_max: number | null;
  currency: string | null;
  starts_at: string | null;
  duration_months: number | null;
  skills: string[] | null;
  reference_code: string | null;
  views: number;
  created_at: string;
};

export const WORK_TYPE_LABEL: Record<Project["work_type"], string> = {
  contract: "Контракт",
  permanent: "Постоянный",
  freelance: "Фриланс",
};
