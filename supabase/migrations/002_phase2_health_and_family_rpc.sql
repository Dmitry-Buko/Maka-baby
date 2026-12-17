-- Maka Baby — Phase 2 Migration: Vaccinations, Teeth, Grants & Family Join RPC
-- Выполните этот скрипт в Supabase SQL Editor после 001_initial_schema.sql

-- 1. Прививки
create table if not exists public.vaccinations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  baby_id uuid not null references public.babies(id) on delete cascade,
  vaccine_code text not null,
  title text not null,
  recommended_age_label text not null,
  recommended_month integer not null default 0,
  status text not null check (status in ('pending', 'done', 'skipped')) default 'pending',
  administered_at timestamptz,
  brand text,
  notes text,
  updated_at timestamptz not null default now()
);

-- 2. Прорезывание зубов
create table if not exists public.teeth (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  baby_id uuid not null references public.babies(id) on delete cascade,
  tooth_code text not null,
  erupted_at date not null,
  notes text,
  updated_at timestamptz not null default now(),
  unique (baby_id, tooth_code)
);

-- Обновляем measurements (добавляем updated_at, если ещё нет)
alter table public.measurements
  add column if not exists updated_at timestamptz not null default now();

-- Включаем RLS
alter table public.vaccinations enable row level security;
alter table public.teeth enable row level security;

create policy "Family members manage vaccinations"
  on public.vaccinations for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy "Family members manage teeth"
  on public.teeth for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

-- Права для авторизованных пользователей (RLS фильтрует строки по family_id)
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.families,
  public.family_members,
  public.babies,
  public.care_events,
  public.reminders,
  public.push_subscriptions,
  public.measurements,
  public.vaccinations,
  public.teeth
to authenticated;

-- 3. Атомарное создание семьи и добавление создателя (обходим RLS-гонку при первом входе)
create or replace function public.create_family_with_member(
  p_family_id uuid,
  p_family_name text,
  p_invite_code text,
  p_role text default 'mom',
  p_display_name text default 'Родитель'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Необходима авторизация';
  end if;

  insert into public.families (id, name, invite_code)
  values (p_family_id, p_family_name, upper(trim(p_invite_code)))
  on conflict (id) do update set name = excluded.name;

  insert into public.family_members (family_id, user_id, role, display_name)
  values (p_family_id, v_user_id, p_role, p_display_name)
  on conflict (family_id, user_id) do update
    set role = excluded.role, display_name = excluded.display_name;

  return jsonb_build_object('family_id', p_family_id, 'invite_code', upper(trim(p_invite_code)));
end;
$$;

-- 4. Безопасное присоединение второго родителя по коду приглашения (MAKA-XXXX)
create or replace function public.join_family_by_code(
  p_invite_code text,
  p_role text default 'dad',
  p_display_name text default 'Папа'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_family record;
begin
  if v_user_id is null then
    raise exception 'Необходима авторизация';
  end if;

  select id, name, invite_code into v_family
  from public.families
  where upper(invite_code) = upper(trim(p_invite_code))
  limit 1;

  if not found then
    raise exception 'Семья с таким кодом не найдена';
  end if;

  insert into public.family_members (family_id, user_id, role, display_name)
  values (v_family.id, v_user_id, p_role, p_display_name)
  on conflict (family_id, user_id) do update
    set role = excluded.role, display_name = excluded.display_name;

  return jsonb_build_object(
    'family_id', v_family.id,
    'family_name', v_family.name,
    'invite_code', v_family.invite_code
  );
end;
$$;

grant execute on function public.create_family_with_member(uuid, text, text, text, text) to authenticated;
grant execute on function public.join_family_by_code(text, text, text) to authenticated;

-- Включаем Realtime для новых таблиц
alter publication supabase_realtime add table public.measurements;
alter publication supabase_realtime add table public.vaccinations;
alter publication supabase_realtime add table public.teeth;
