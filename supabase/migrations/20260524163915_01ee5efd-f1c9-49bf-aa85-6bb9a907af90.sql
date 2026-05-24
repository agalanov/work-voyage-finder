
-- ENUMS
create type public.app_role as enum ('admin', 'company', 'freelancer');
create type public.work_type as enum ('contract', 'permanent', 'freelance');
create type public.project_status as enum ('open', 'closed', 'archived');

-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  bio text default '',
  avatar_url text,
  company_name text,
  website text,
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles_select_all" on public.profiles for select using (true);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);

-- user_roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique(user_id, role)
);
alter table public.user_roles enable row level security;
create policy "user_roles_select_own" on public.user_roles for select using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- categories
create table public.categories (
  id serial primary key,
  slug text unique not null,
  name text not null,
  sort_order int default 0
);
alter table public.categories enable row level security;
create policy "categories_select_all" on public.categories for select using (true);

-- skills (tags)
create table public.skills (
  id serial primary key,
  name text unique not null
);
alter table public.skills enable row level security;
create policy "skills_select_all" on public.skills for select using (true);

-- projects
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  category_id int references public.categories(id),
  company_name text not null default '',
  location text not null default '',
  country_code text default 'DE',
  remote_percent int not null default 100 check (remote_percent between 0 and 100),
  work_type work_type not null default 'contract',
  hourly_rate_min int,
  hourly_rate_max int,
  currency text default 'EUR',
  starts_at date,
  duration_months int,
  status project_status not null default 'open',
  skills text[] default '{}',
  reference_code text,
  views int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_created_at_idx on public.projects(created_at desc);
create index projects_category_idx on public.projects(category_id);
create index projects_remote_idx on public.projects(remote_percent);
alter table public.projects enable row level security;
create policy "projects_select_all" on public.projects for select using (status <> 'archived' or auth.uid() = owner_id);
create policy "projects_insert_own" on public.projects for insert with check (auth.uid() = owner_id);
create policy "projects_update_own" on public.projects for update using (auth.uid() = owner_id);
create policy "projects_delete_own" on public.projects for delete using (auth.uid() = owner_id);

-- favorites
create table public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
alter table public.favorites enable row level security;
create policy "favorites_select_own" on public.favorites for select using (auth.uid() = user_id);
create policy "favorites_insert_own" on public.favorites for insert with check (auth.uid() = user_id);
create policy "favorites_delete_own" on public.favorites for delete using (auth.uid() = user_id);

-- applications
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  cover_letter text not null,
  hourly_rate int,
  created_at timestamptz not null default now(),
  unique(project_id, applicant_id)
);
alter table public.applications enable row level security;
create policy "applications_select_applicant" on public.applications for select using (auth.uid() = applicant_id);
create policy "applications_select_owner" on public.applications for select using (
  exists(select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
);
create policy "applications_insert_own" on public.applications for insert with check (auth.uid() = applicant_id);

-- trigger: auto-create profile + freelancer role on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  insert into public.user_roles (user_id, role)
  values (new.id, coalesce((new.raw_user_meta_data->>'role')::app_role, 'freelancer'));
  return new;
end;
$$;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- updated_at trigger
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
create trigger projects_touch before update on public.projects for each row execute function public.touch_updated_at();
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
