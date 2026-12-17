-- Maka Baby — Initial Schema (Supabase PostgreSQL)
-- Поддержка семейной комнаты (мама + папа + близкие), единого журнала событий,
-- напоминаний, Web Push и задела под антропометрию (Этап 2).

create extension if not exists "pgcrypto";

-- 1. Семьи
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Наша семья',
  invite_code text unique not null,
  created_at timestamptz not null default now()
);

-- 2. Участники семьи
create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('mom', 'dad', 'caregiver')) default 'mom',
  display_name text not null,
  created_at timestamptz not null default now(),
  unique (family_id, user_id)
);

-- 3. Профиль малыша
create table if not exists public.babies (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null,
  gender text not null check (gender in ('boy', 'girl')) default 'boy',
  birth_date timestamptz not null,
  birth_weight_g integer,
  birth_height_cm numeric(5, 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Единый журнал событий ухода
create table if not exists public.care_events (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  baby_id uuid not null references public.babies(id) on delete cascade,
  created_by uuid references auth.users(id),
  author_name text,
  type text not null check (type in (
    'feeding', 'diaper', 'sleep', 'pumping',
    'vitamin', 'bath', 'walk', 'temperature', 'medicine', 'note'
  )),
  started_at timestamptz not null,
  ended_at timestamptz,
  is_active boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  notes text,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_care_events_baby_started
  on public.care_events (baby_id, started_at desc)
  where deleted_at is null;

create index if not exists idx_care_events_family_updated
  on public.care_events (family_id, updated_at desc);

-- 5. Напоминания
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  baby_id uuid not null references public.babies(id) on delete cascade,
  type text not null check (type in ('feeding', 'vitamin', 'sleep', 'diaper', 'custom')),
  title text not null,
  interval_minutes integer,
  daily_time text,
  enabled boolean not null default true,
  notify_push boolean not null default true,
  notify_telegram boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 6. Подписки Web Push
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- 7. Задел под Этап 2: Антропометрия (вес, рост, окружность головы)
create table if not exists public.measurements (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  baby_id uuid not null references public.babies(id) on delete cascade,
  measured_at timestamptz not null default now(),
  weight_g integer,
  height_cm numeric(5, 1),
  head_cm numeric(4, 1),
  notes text,
  created_at timestamptz not null default now()
);

-- Включаем Row Level Security
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.babies enable row level security;
alter table public.care_events enable row level security;
alter table public.reminders enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.measurements enable row level security;

-- Вспомогательная функция проверки принадлежности к семье
create or replace function public.is_family_member(target_family_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.family_members
    where family_id = target_family_id
      and user_id = auth.uid()
  );
$$;

-- Политики доступа
create policy "Family members can view their family"
  on public.families for select
  using (public.is_family_member(id));

create policy "Authenticated users can create a family"
  on public.families for insert
  with check (auth.uid() is not null);

create policy "Family members can view members"
  on public.family_members for select
  using (public.is_family_member(family_id));

create policy "Users can join family"
  on public.family_members for insert
  with check (user_id = auth.uid());

create policy "Family members manage babies"
  on public.babies for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy "Family members manage care events"
  on public.care_events for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy "Family members manage reminders"
  on public.reminders for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy "Family members manage push subscriptions"
  on public.push_subscriptions for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy "Family members manage measurements"
  on public.measurements for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

-- Включаем Realtime для мгновенной синхронизации между мамой и папой
alter publication supabase_realtime add table public.care_events;
alter publication supabase_realtime add table public.babies;
alter publication supabase_realtime add table public.reminders;
