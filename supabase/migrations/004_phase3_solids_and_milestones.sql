-- Maka Baby — Phase 3 Migration: Solid Foods & Developmental Milestones
-- Выполните в Supabase SQL Editor после 001, 002 и 003 миграций.

-- 1. Прикорм (введённые продукты и реакции)
create table if not exists public.solid_foods (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  baby_id uuid not null references public.babies(id) on delete cascade,
  food_name text not null,
  category text not null check (category in ('vegetable', 'fruit', 'grain', 'protein', 'dairy', 'other')) default 'vegetable',
  tried_at date not null,
  reaction text not null check (reaction in ('none', 'liked', 'disliked', 'mild_rash', 'allergy')) default 'none',
  portion text,
  notes text,
  updated_at timestamptz not null default now()
);

-- 2. Вехи развития (Milestones / «Умелки»)
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  baby_id uuid not null references public.babies(id) on delete cascade,
  milestone_code text not null,
  title text not null,
  expected_month integer not null default 1,
  achieved_at date,
  notes text,
  updated_at timestamptz not null default now(),
  unique (baby_id, milestone_code)
);

alter table public.solid_foods enable row level security;
alter table public.milestones enable row level security;

create policy "Family members manage solid foods"
  on public.solid_foods for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy "Family members manage milestones"
  on public.milestones for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

grant select, insert, update, delete on
  public.solid_foods,
  public.milestones
to authenticated;

alter publication supabase_realtime add table public.solid_foods;
alter publication supabase_realtime add table public.milestones;
